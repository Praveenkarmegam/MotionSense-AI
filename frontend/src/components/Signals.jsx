import { useState } from "react";
import { ChartSpline } from "lucide-react";
import {
  LineChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import { Title } from "./common";

export const tooltip = {
  contentStyle: {
    background: "white",
    border: "1px solid var(--edge)",
    borderRadius: 9,
    color: "var(--ink)",
  },
  labelStyle: { color: "var(--ink)" },
};
const options = {
  "Body acceleration": "body_acc",
  "Body gyroscope": "body_gyro",
  "Total acceleration": "total_acc",
};
const colors = ["var(--series-x)", "var(--series-y)", "var(--series-z)"];
const dashes = [undefined, "7 3", "2 3"];
const axes = ["X", "Y", "Z"];
export default function Signals({ result, info }) {
  const [selected, select] = useState("Body acceleration");
  const group = options[selected];
  const unit = group === "body_gyro" ? "rad/s" : "g";
  const start = info?.channels.indexOf(group + "_x");
  const points =
    result && info
      ? Array.from({ length: info.steps }, (_, i) => ({
          time: i / info.hz,
          X: result.window[start][i],
          Y: result.window[start + 1][i],
          Z: result.window[start + 2][i],
        }))
      : [];
  return (
    <section className="panel signals">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Title icon={ChartSpline}>Sensor signals</Title>
        <div className="switch">
          {Object.keys(options).map((label) => (
            <button
              key={label}
              aria-pressed={label === selected}
              onClick={() => select(label)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {points.length ? (
        <>
          <div className="legend">
            <span>
              {unit === "g" ? "Acceleration" : "Angular velocity"} ({unit})
            </span>
            {axes.map((axis, i) => (
              <b key={axis}>
                <svg width="20" height="8" aria-hidden="true">
                  <path
                    d="M0 4H20"
                    stroke={colors[i]}
                    strokeWidth={2.5}
                    strokeDasharray={dashes[i]}
                  />
                </svg>
                {axis}-axis
              </b>
            ))}
          </div>
          <div className="chart" aria-label={selected + " over time"}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={points}
                margin={{ top: 8, right: 15, bottom: 0, left: 0 }}
              >
                <CartesianGrid
                  vertical={false}
                  stroke="var(--line)"
                  strokeDasharray="4 4"
                />
                <XAxis
                  stroke="var(--soft)"
                  dataKey="time"
                  type="number"
                  domain={[0, "dataMax"]}
                  ticks={[0, 0.5, 1, 1.5, 2, 2.5]}
                  tickFormatter={(n) => n + "s"}
                  tickLine={false}
                  axisLine={false}
                  dy={6}
                />
                <YAxis
                  stroke="var(--soft)"
                  width={44}
                  domain={["auto", "auto"]}
                  tickFormatter={(n) => Number(n.toPrecision(3))}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  itemStyle={{ color: "var(--ink)" }}
                  {...tooltip}
                  labelFormatter={(n) => n + " s"}
                  formatter={(v) => Number(v).toPrecision(4) + " " + unit}
                />
                {axes.map((axis, i) => (
                  <Line
                    key={axis}
                    dataKey={axis}
                    stroke={colors[i]}
                    strokeDasharray={dashes[i]}
                    strokeWidth={2}
                    dot={false}
                    isAnimationActive={false}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </>
      ) : (
        <div className="empty">Signals will appear after analysis.</div>
      )}
    </section>
  );
}
