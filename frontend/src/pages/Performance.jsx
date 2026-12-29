import {
  Target,
  Gauge,
  ChartNoAxesCombined,
  Scale,
  Table2,
  Grid3X3,
  ChartBar,
  Network,
  TriangleAlert,
  ChartSpline,
} from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
} from "recharts";
import {
  Title,
  Stats,
  Loading,
  ErrorBox,
  names,
  percent,
  Architecture,
} from "../components/common";
import { tooltip } from "../components/Signals";
import { useData } from "../services/api";

function Curve({ history, metric }) {
  const accuracy = metric === "accuracy";
  return (
    <section className="panel">
      <Title icon={ChartSpline}>
        {accuracy ? "Accuracy" : "Loss"} by epoch
      </Title>
      <div className="legend">
        <b style={{ "--dot": "var(--series-x)" }}>Training</b>
        <b style={{ "--dot": "var(--series-y)" }}>Validation</b>
      </div>
      <div className="chart">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={history} margin={{ right: 14, top: 8 }}>
            <CartesianGrid vertical={false} stroke="var(--line)" />
            <XAxis
              stroke="var(--soft)"
              dataKey="epoch"
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              stroke="var(--soft)"
              width={44}
              domain={accuracy ? [0.5, 1] : [0, "auto"]}
              tickFormatter={(v) => (accuracy ? percent(v, 0) : v)}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              {...tooltip}
              labelFormatter={(n) => "Epoch " + n}
              formatter={(v) => (accuracy ? percent(v) : v)}
            />
            <Line
              name="Training"
              dataKey={"train_" + metric}
              stroke="var(--series-x)"
              strokeWidth={2}
              dot={{ r: 2 }}
              isAnimationActive={false}
            />
            <Line
              name="Validation"
              dataKey={"val_" + metric}
              stroke="var(--series-y)"
              strokeDasharray="6 3"
              strokeWidth={2}
              dot={{ r: 2 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

export default function Performance({ info }) {
  const { data: m, error, retry } = useData("/metrics");
  if (error) return <ErrorBox text={error} retry={retry} />;
  if (!m) return <Loading />;
  const keys = Object.keys(m.classes);
  const short = ["Walk", "Up", "Down", "Sit", "Stand", "Lie"];
  return (
    <>
      <div className="intro">
        <h1>Model performance</h1>
        <p>
          Evaluation on {m.macro.support.toLocaleString("en-US")} held-out UCI
          HAR windows.
        </p>
      </div>
      <Stats
        items={[
          [Target, "Test accuracy", percent(m.test_accuracy)],
          [Gauge, "Macro precision", percent(m.macro.precision)],
          [ChartNoAxesCombined, "Macro recall", percent(m.macro.recall)],
          [Scale, "Macro F1", percent(m.macro_f1)],
        ]}
      />
      <div className="pair">
        <section className="panel">
          <Title icon={ChartBar}>Test set distribution</Title>
          <p>Windows by recorded activity</p>
          <div className="space-y-6 mt-7">
            {keys.map((k) => (
              <div key={k} className="prob top">
                <span>{names[k]}</span>
                <div className="track">
                  <div
                    style={{
                      width: percent(
                        m.classes[k].support /
                          Math.max(...keys.map((n) => m.classes[n].support)),
                      ),
                    }}
                  />
                </div>
                <span>{m.classes[k].support}</span>
              </div>
            ))}
          </div>
        </section>
        <section className="panel">
          <Title icon={Grid3X3}>Confusion matrix</Title>
          <p>Rows: actual · Columns: predicted · Counts</p>
          <table className="matrix" aria-label="Confusion matrix">
            <thead>
              <tr>
                <th />
                {short.map((s, i) => (
                  <th key={s} title={names[keys[i]]}>
                    {s}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {m.matrix.map((row, i) => (
                <tr key={i}>
                  <th title={names[keys[i]]}>{short[i]}</th>
                  {row.map((v, j) => (
                    <td
                      key={j}
                      style={{
                        color: i === j ? "white" : "var(--ink)",
                        backgroundColor:
                          "rgb(28 89 205 / " +
                          (i === j
                            ? 0.64 + (0.36 * v) / m.classes[keys[i]].support
                            : 0.045 + v / m.classes[keys[i]].support) +
                          ")",
                      }}
                    >
                      {v}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
      <section className="panel">
        <div className="flex gap-3 flex-wrap justify-between">
          <Title icon={Table2}>Classification report</Title>
          <span className="muted">
            Weighted F1: <b className="accent">{percent(m.weighted_f1)}</b>
          </span>
        </div>
        <table className="report">
          <thead>
            <tr>
              {["Activity", "Precision", "Recall", "F1", "Support"].map((s) => (
                <th key={s}>{s}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Object.entries(m.classes).map(([key, row]) => (
              <tr key={key}>
                <th>{names[key]}</th>
                {["precision", "recall", "f1"].map((k) => (
                  <td key={k}>{percent(row[k])}</td>
                ))}
                <td>{row.support}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <div className="pair">
        {["accuracy", "loss"].map((metric) => (
          <Curve key={metric} metric={metric} history={m.history} />
        ))}
      </div>
      <div className="pair">
        <section className="panel">
          <Title icon={Network}>Model architecture</Title>
          <Architecture info={info} />
        </section>
        <section className="panel">
          <Title icon={TriangleAlert}>Where the model struggles</Title>
          <p>
            Of {m.classes.SITTING.support} sitting windows, {m.matrix[3][4]}{" "}
            were classified as standing. Another {m.matrix[4][3]} standing
            windows were labeled sitting.
          </p>
          <p>
            Both postures can involve little movement. A short recording from a
            waist-mounted phone may not separate them reliably. Different
            devices and placements may also change performance.
          </p>
        </section>
      </div>
    </>
  );
}
