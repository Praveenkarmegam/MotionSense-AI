// Schematic gait poses. Coordinates describe the illustration, not measured joints.
const strides = [
  {
    x: 105,
    opacity: 0.18,
    arms: [
      [28, 89, 52, 109],
      [-15, 94, -21, 128],
    ],
    legs: [
      [-27, 194, -54, 241, -42, 247],
      [32, 191, 51, 246, 68, 246],
    ],
  },
  {
    x: 180,
    opacity: 0.4,
    arms: [
      [4, 96, 13, 130],
      [11, 97, 28, 128],
    ],
    legs: [
      [27, 189, -6, 231, 10, 237],
      [-3, 198, -6, 246, 12, 246],
    ],
  },
  {
    x: 255,
    opacity: 1,
    arms: [
      [-17, 91, -25, 125],
      [27, 92, 57, 106],
    ],
    legs: [
      [32, 192, 53, 246, 69, 246],
      [-24, 195, -55, 236, -44, 246],
    ],
  },
];

function Pose({ pose }) {
  return (
    <g
      transform={`translate(${pose.x} 0)`}
      opacity={pose.opacity}
      stroke="white"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="16" cy="26" r="16" fill="white" stroke="none" />
      <path d="M12 49 L8 61 L0 139" strokeWidth="14" />
      {pose.arms.map(([x, y, u, v], i) => (
        <g key={i}>
          <path d={`M8 61 L${x} ${y} L${u} ${v}`} strokeWidth="9" />
          <circle cx={x} cy={y} r="4" fill="#2259ca" strokeWidth="2.5" />
        </g>
      ))}
      {pose.legs.map(([x, y, u, v, a, b], i) => (
        <g key={i}>
          <path
            d={`M0 139 L${x} ${y} L${u} ${v} L${a} ${b}`}
            strokeWidth="11"
          />
          <circle cx={x} cy={y} r="5" fill="#2259ca" strokeWidth="3" />
        </g>
      ))}
      <circle cx="8" cy="61" r="6" fill="#2259ca" strokeWidth="3" />
    </g>
  );
}

export default function MotionFigure() {
  return (
    <svg
      className="motion-figure"
      viewBox="0 0 440 270"
      fill="none"
      role="img"
      aria-label="Walking sequence showing a phone worn at the waist"
    >
      <g stroke="white" strokeOpacity=".19">
        <path d="M10 253H421 M255 0V270 M23 139H419" strokeDasharray="3 6" />
        <circle cx="255" cy="139" r="106" />
        <circle
          cx="255"
          cy="139"
          r="132"
          strokeDasharray="1 7"
          strokeWidth="5"
        />
      </g>
      {strides.map((pose) => (
        <Pose key={pose.x} pose={pose} />
      ))}
      <g stroke="white">
        <circle
          cx="255"
          cy="139"
          r="22"
          fill="white"
          fillOpacity=".17"
          strokeOpacity=".65"
        />
        <rect
          x="246"
          y="125"
          width="18"
          height="28"
          rx="4"
          fill="#174fbf"
          strokeWidth="2"
        />
        <path d="M253 149H257" strokeWidth="1.5" />
        <path d="M277 139H325L341 123H425" strokeOpacity=".75" />
        <circle cx="277" cy="139" r="2" fill="white" />
      </g>
      <text x="342" y="116" fill="white" fontSize="13" fontWeight="550">
        Waist sensor
      </text>
    </svg>
  );
}
