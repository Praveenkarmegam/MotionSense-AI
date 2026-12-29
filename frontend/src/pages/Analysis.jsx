import { lazy, Suspense, useEffect, useRef, useState } from "react";
import {
  Target,
  Layers3,
  Waves,
  Timer,
  Database,
  FileUp,
  Download,
  ChevronDown,
  RotateCcw,
  Play,
  ScanLine,
  Check,
  X,
  Zap,
  Sparkles,
  CloudUpload,
} from "lucide-react";
import { api, message, useData } from "../services/api";
import {
  ActivityIcon,
  names,
  percent,
  Title,
  Stats,
  Loading,
  ErrorBox,
} from "../components/common";
import Guide from "../components/Guide";
const Signals = lazy(() => import("../components/Signals"));

function Result({ result, busy }) {
  return (
    <section className="panel prediction" aria-live="polite">
      <div className="flex items-center justify-between">
        <Title icon={ScanLine}>Model prediction</Title>
        {result && (
          <span className="meta flex items-center gap-1">
            <Zap size={15} />
            {result.inference_ms.toFixed(2)} ms
          </span>
        )}
      </div>
      {!result ? (
        <div className="empty">
          {busy ? (
            <Loading>Analyzing activity…</Loading>
          ) : (
            <>
              <ScanLine size={40} />
              Analyze a recording to see the prediction.
            </>
          )}
        </div>
      ) : (
        <>
          <div className="outcome">
            <div className="result-label">
              <span className="glyph">
                <ActivityIcon name={result.activity} size={26} />
              </span>
              <strong>{names[result.activity]}</strong>
            </div>
            {result.sample ? (
              <div className="actual">
                Actual: {names[result.sample.activity]}
                {result.sample.activity === result.activity ? (
                  <span>
                    <Check size={15} /> Correct
                  </span>
                ) : (
                  <span className="wrong">
                    <X size={15} /> Incorrect
                  </span>
                )}
              </div>
            ) : (
              <div className="actual">
                Uploaded recording · No reference label
              </div>
            )}

            <div
              className="confidence"
              title="Softmax score, not guaranteed accuracy"
            >
              <b>{percent(result.confidence, 1)}</b>
              <span>Confidence</span>
            </div>
          </div>

          <div className="distribution">
            {Object.entries(result.probabilities)
              .sort((a, b) => b[1] - a[1])
              .map(([key, p]) => (
                <div
                  className={"prob " + (key === result.activity ? "top" : "")}
                  key={key}
                >
                  <span className="prob-label">{names[key]}</span>
                  <div className="track">
                    <div style={{ width: percent(p) }} />
                  </div>
                  <span>{p > 0 && p < 0.0005 ? "<0.1%" : percent(p, 1)}</span>
                </div>
              ))}
          </div>
        </>
      )}
    </section>
  );
}

function Insights({ result, configured }) {
  const [insight, set] = useState(null),
    [busy, setBusy] = useState(false);
  async function explain() {
    setBusy(true);
    try {
      set(
        (await api.post("/explain", { probabilities: result.probabilities }))
          .data,
      );
    } catch {
      set({ source: "model summary", text: result.explanation });
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel insights">
      <Title icon={Sparkles}>AI insights</Title>
      <p>{insight?.text || result.explanation}</p>
      <div className="meta">
        {insight?.source === "Gemini"
          ? "Gemini summary"
          : insight
            ? "Gemini unavailable · Local summary"
            : "Local summary"}{" "}
        · Based on output scores, not internal model reasoning.
      </div>
      {configured && !insight && (
        <button className="secondary mt-4" disabled={busy} onClick={explain}>
          {busy ? <Loading /> : "Ask Gemini · sends scores only"}
        </button>
      )}
    </section>
  );
}

export default function Analysis({ info, health }) {
  const samples = useData("/samples");
  const [id, select] = useState(null),
    [file, setFile] = useState(null),
    [upload, mode] = useState(false);
  const [result, set] = useState(null),
    [busy, pending] = useState(false),
    [error, fail] = useState(""),
    [retryable, allowRetry] = useState(false);
  const initial = useRef(true);
  const [resetKey, resetChart] = useState(0);
  const current = samples.data?.find((s) => s.id === id);
  const ready = health.data?.ready;
  function clear() {
    fail("");
    set(null);
    allowRetry(false);
  }
  function reset() {
    initial.current = false;
    clear();
    select(null);
    setFile(null);
    mode(false);
    resetChart((k) => k + 1);
  }
  function choose(sample) {
    initial.current = false;
    clear();
    select(sample.id);
  }
  function changeMode(next) {
    initial.current = false;
    clear();
    mode(next);
    setFile(null);
  }
  function pick(f) {
    clear();
    setFile(null);
    if (!f) return;
    if (!/\.csv$/i.test(f.name)) return fail("Choose a .csv file.");
    if (f.size > 65536) return fail("CSV exceeds 64 KiB.");
    setFile(f);
  }
  async function analyze(sampleId) {
    clear();
    pending(true);
    try {
      const form = new FormData();
      if (upload) form.append("file", file);
      const { data } = await api.post(
        upload ? "/predict/upload" : "/predict",
        upload ? form : { sample_id: sampleId },
      );
      set(data);
    } catch (err) {
      fail(message(err));
      allowRetry(!err.response || err.response.status >= 500);
      if (!err.response || err.response.status === 503) health.retry();
    } finally {
      pending(false);
    }
  }
  useEffect(() => {
    if (initial.current && ready && samples.data?.length) {
      const first = samples.data[0];
      choose(first);
      analyze(first.id);
    }
  }, [ready, samples.data]);
  async function download() {
    try {
      const response = await api.get("/samples/template", {
        responseType: "blob",
      });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(response.data);
      a.download = "motionsense-template.csv";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } catch (err) {
      fail(message(err));
    }
  }
  return (
    <>
      <div className="intro analysis-heading">
        <div>
          <h1>Activity analysis</h1>
          <p>Try a recorded example or analyze your own sensor data.</p>
        </div>
        <Guide />
      </div>
      <section className="panel input" aria-label="Choose a recording">
        <fieldset disabled={busy}>
          <div className="source-tabs" role="group" aria-label="Input method">
            {[false, true].map((tab, i) => (
              <button
                key={i}
                aria-pressed={upload === tab}
                onClick={() => {
                  if (upload !== tab) changeMode(tab);
                }}
              >
                {tab ? (
                  <>
                    <FileUp size={17} />
                    Upload CSV
                  </>
                ) : (
                  <>
                    <Database size={17} />
                    Dataset sample
                  </>
                )}
              </button>
            ))}
          </div>
          {upload ? (
            <div className="upload">
              <label
                className="drop"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (!busy) pick(e.dataTransfer.files[0]);
                }}
              >
                <input
                  type="file"
                  aria-label="Select CSV"
                  accept=".csv"
                  onChange={(e) => {
                    pick(e.target.files[0]);
                    e.target.value = "";
                  }}
                />
                <CloudUpload size={30} />
                <b>{file?.name || "Choose a file or drop it here"}</b>
                <span>CSV · 64 KiB max</span>
              </label>
              <p>128 rows at 50 Hz · 9 columns in template order</p>
              <span>
                {samples.data?.length
                  ? "Template includes a real UCI test recording."
                  : "Fill the template with UCI-compatible readings."}
              </span>
              <details className="format-help">
                <summary>Can I use my own recording?</summary>
                <p>
                  Yes. Use one 2.56-second recording with X, Y and Z readings
                  for body acceleration (without gravity), total acceleration
                  (with gravity), and rotation. Use g for acceleration and rad/s
                  for rotation. Match the template order and remove timestamps.
                </p>
                <p>
                  Raw phone logs may need filtering and unit conversion. The
                  model was trained on waist-mounted phones and can only predict
                  the six listed activities.
                </p>
              </details>
              <button className="link" onClick={download}>
                <Download size={16} />
                Download CSV template
              </button>
            </div>
          ) : samples.error ? (
            <ErrorBox text={samples.error} retry={samples.retry} />
          ) : !samples.data ? (
            <Loading />
          ) : !samples.data.length ? (
            <ErrorBox
              text="No local samples. Run python -m backend.prepare or upload a CSV."
              retry={samples.retry}
            />
          ) : (
            <>
              <div
                className="choices"
                role="group"
                aria-label="Sample activity"
              >
                {Object.keys(names).map((name) => {
                  const first = samples.data.find((s) => s.activity === name);
                  return (
                    <button
                      key={name}
                      disabled={!first}
                      aria-pressed={current?.activity === name}
                      onClick={() => choose(first)}
                    >
                      <ActivityIcon name={name} size={25} />
                      {current?.activity === name && (
                        <Check className="picked" size={14} />
                      )}
                      {names[name]}
                    </button>
                  );
                })}
              </div>
            </>
          )}
          {error && (
            <ErrorBox
              text={error}
              retry={retryable ? () => analyze(id) : null}
            />
          )}
          {health.data && !ready && (
            <ErrorBox
              text="Model unavailable. Check the checkpoint and restart the API."
              retry={health.retry}
            />
          )}
          <div className="actions">
            {!upload && !!samples.data?.length && (
              <div className="recording">
                {" "}
                <span className="window-label">Test recording</span>
                <label className="select">
                  <select
                    aria-label="Test window"
                    disabled={!current}
                    value={id || ""}
                    onChange={(e) =>
                      choose(
                        samples.data.find(
                          (s) => s.id === Number(e.target.value),
                        ),
                      )
                    }
                  >
                    {!current && (
                      <option value="">Select an activity above</option>
                    )}
                    {samples.data
                      .filter((s) => s.activity === current?.activity)
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          #{s.id} · Subject {s.subject} · 2.56 seconds
                        </option>
                      ))}
                  </select>
                  <ChevronDown size={16} />
                </label>
              </div>
            )}
            <button className="secondary" onClick={reset}>
              <RotateCcw size={16} />
              Reset
            </button>
            <button
              className="primary"
              disabled={!ready || !(upload ? file : current)}
              onClick={() => analyze(id)}
            >
              {busy ? (
                <Loading>Analyzing…</Loading>
              ) : (
                <>
                  <Play size={17} fill="currentColor" />
                  Analyze activity
                </>
              )}
            </button>
          </div>
        </fieldset>
      </section>
      <div className="analysis-grid">
        <Result result={result} busy={busy} />
        <Suspense fallback={<Loading />}>
          <Signals key={resetKey} result={result} info={info} />
        </Suspense>
      </div>
      {info && (
        <Stats
          items={[
            [Target, "Test accuracy", percent(info.accuracy)],
            [Layers3, "Activities", info.activities.length],
            [Waves, "Sensor channels", info.channels.length],
            [Timer, "Prediction window", info.steps / info.hz + " s"],
          ]}
        />
      )}
      {result && (
        <Insights result={result} configured={health.data?.gemini_configured} />
      )}
    </>
  );
}
