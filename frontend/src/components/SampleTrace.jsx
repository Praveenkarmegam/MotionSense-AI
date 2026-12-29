import { useState } from "react";
import { ActivityIcon, names, Loading, ErrorBox } from "./common";
import { useData } from "../services/api";

function Trace({ id }) {
  const { data, error, retry } = useData("/samples/" + id);
  if (error) return <ErrorBox text={error} retry={retry} />;
  if (!data) return <Loading>Loading recording…</Loading>;
  const values = data.window[0];
  const extent = Math.max(1, ...values.map(Math.abs));
  const step = 1000 / values.length;
  const path = values
    .map((v, i) => [i * step, 75 - (69 * v) / extent].join(","))
    .join(" ");
  return (
    <figure className="trace">
      <figcaption>
        <span>Body acceleration · X-axis (g)</span>
        <span>UCI HAR · #{id}</span>
      </figcaption>
      <svg
        viewBox="0 0 1000 150"
        preserveAspectRatio="none"
        role="img"
        aria-label={
          names[data.activity] + " body acceleration over 2.56 seconds"
        }
      >
        <defs>
          <linearGradient id="signal-fill" x1="0" y1="0" x2="0" y2="1">
            <stop stopColor="currentColor" stopOpacity=".2" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M0 75H1000 M250 0V150 M500 0V150 M750 0V150"
          stroke="currentColor"
          strokeOpacity=".26"
          strokeDasharray="4 4"
          vectorEffect="non-scaling-stroke"
        />
        <polygon
          points={`0,150 ${path} ${1000 - step},150`}
          fill="url(#signal-fill)"
        />
        <polyline
          points={path}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.3"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div className="trace-time">
        {["0 s", "0.64 s", "1.28 s", "1.92 s", "2.56 s"].map((t) => (
          <span key={t}>{t}</span>
        ))}
      </div>
    </figure>
  );
}

export default function SampleTrace() {
  const { data, error, retry } = useData("/samples");
  const [activity, setActivity] = useState("WALKING");
  const sample = data?.find((item) => item.activity === activity) || data?.[0];
  return (
    <section className="about-samples about-width">
      <h2>What does movement look like?</h2>
      <p>
        Choose an activity to compare real phone recordings. Each trace shows
        128 readings from one accelerometer axis at 50 Hz.
      </p>
      <div
        className="trace-options"
        role="group"
        aria-label="Explore recorded activities"
      >
        {Object.entries(names).map(([key, label]) => (
          <button
            key={key}
            disabled={!data?.some((item) => item.activity === key)}
            aria-pressed={key === sample?.activity}
            onClick={() => setActivity(key)}
          >
            <ActivityIcon name={key} size={19} />
            {label}
          </button>
        ))}
      </div>
      <div className="trace-view" aria-live="polite">
        {error ? (
          <ErrorBox text={error} retry={retry} />
        ) : !data ? (
          <Loading />
        ) : sample ? (
          <Trace key={sample.id} id={sample.id} />
        ) : (
          <p>
            Example recordings are not installed. You can still upload a
            compatible CSV on Activity analysis.
          </p>
        )}
      </div>
    </section>
  );
}
