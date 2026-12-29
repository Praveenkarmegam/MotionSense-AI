import {
  Footprints,
  StairsArrowUpRight,
  StairsArrowDownLeft,
  Armchair,
  PersonStanding,
  BedSingle,
  RotateCcw,
  LoaderCircle,
} from "lucide-react";

export const names = {
  WALKING: "Walking",
  WALKING_UPSTAIRS: "Walking upstairs",
  WALKING_DOWNSTAIRS: "Walking downstairs",
  SITTING: "Sitting",
  STANDING: "Standing",
  LAYING: "Lying down",
};
const icons = {
  WALKING: Footprints,
  WALKING_UPSTAIRS: StairsArrowUpRight,
  WALKING_DOWNSTAIRS: StairsArrowDownLeft,
  SITTING: Armchair,
  STANDING: PersonStanding,
  LAYING: BedSingle,
};
export function ActivityIcon({ name, size = 20 }) {
  const Icon = icons[name];
  return <Icon size={size} aria-hidden />;
}
export const percent = (value, digits = 2) =>
  (value * 100).toFixed(digits) + "%";
export function Title({ icon: Icon, children }) {
  return (
    <h2>
      <Icon size={20} className="accent" aria-hidden />
      {children}
    </h2>
  );
}
export function Loading({ children = "Loading…" }) {
  return (
    <span role="status" className="inline-flex items-center gap-2">
      <LoaderCircle
        size={18}
        className="animate-spin motion-reduce:animate-none"
      />
      {children}
    </span>
  );
}
export function ErrorBox({ text, retry }) {
  return (
    <div role="alert" className="error">
      {text}
      {retry && (
        <button onClick={retry}>
          <RotateCcw size={15} /> Retry
        </button>
      )}
    </div>
  );
}
export function Stats({ items }) {
  return (
    <div className="stats">
      {items.map(([Icon, label, value]) => (
        <div className="stat" key={label}>
          <span className="glyph">
            <Icon size={23} aria-hidden />
          </span>
          <div>
            <div className="muted">{label}</div>
            <strong>{value}</strong>
          </div>
        </div>
      ))}
    </div>
  );
}
export function Architecture({ info }) {
  return (
    <div className="space-y-3">
      <p>
        A 1D convolutional neural network learns patterns across time in nine
        synchronized signals.
      </p>
      <ul className="list-disc pl-5 space-y-2">
        <li>32 filters, kernel 7 → ReLU → max pooling ×2</li>
        <li>64 filters, kernel 5 → ReLU → max pooling ×2</li>
        <li>
          Global average pooling → dropout (30% during training) → six logits
        </li>
      </ul>
      <p>
        {info?.parameters
          ? info.parameters.toLocaleString("en-US") + " parameters"
          : "Parameter count unavailable"}{" "}
        · CPU inference · PyTorch
      </p>
    </div>
  );
}
