import type { Figure } from "@/lib/drills/generators/figureSeries";

const RING: [number, number][] = [
  [14, 14],
  [50, 14],
  [86, 14],
  [86, 50],
  [86, 86],
  [50, 86],
  [14, 86],
  [14, 50],
];

function Centre({ f }: { f: Figure }) {
  const common = { fill: f.filled ? "currentColor" : "none", stroke: "currentColor", strokeWidth: 2.5 };
  switch (f.centre) {
    case "circle":
      return <circle cx={50} cy={50} r={17} {...common} />;
    case "square":
      return <rect x={34} y={34} width={32} height={32} {...common} />;
    case "triangle":
      return <polygon points="50,30 70,66 30,66" {...common} />;
    case "diamond":
      return <polygon points="50,30 70,50 50,70 30,50" {...common} />;
  }
}

/** One panel of a figure series. Drawn in currentColor so it follows light and dark mode. */
export function FigureView({ figure, size = 96, label }: { figure: Figure; size?: number; label?: string }) {
  const [mx, my] = RING[figure.marker];
  const rad = (figure.angle * Math.PI) / 180;
  const needle = f2(50 + 15 * Math.sin(rad), 50 - 15 * Math.cos(rad));
  const dotsW = (figure.dots - 1) * 10;
  return (
    <svg viewBox="0 0 100 116" width={size} height={(size * 116) / 100} role="img" aria-label={label ?? describeFigure(figure)} className="text-fg">
      <rect x={1} y={1} width={98} height={114} rx={6} fill="none" stroke="var(--line)" strokeWidth={1.5} />
      <rect x={mx - 5} y={my - 5} width={10} height={10} fill="currentColor" />
      <Centre f={figure} />
      <line x1={50} y1={50} x2={needle[0]} y2={needle[1]} stroke={figure.filled ? "var(--surface)" : "currentColor"} strokeWidth={3} strokeLinecap="round" />
      <circle cx={50} cy={50} r={2.5} fill={figure.filled ? "var(--surface)" : "currentColor"} />
      {Array.from({ length: figure.dots }, (_, i) => (
        <circle key={i} cx={50 - dotsW / 2 + i * 10} cy={104} r={3} fill="currentColor" />
      ))}
    </svg>
  );
}

const f2 = (x: number, y: number): [number, number] => [Math.round(x * 100) / 100, Math.round(y * 100) / 100];

const SPOTS = ["top left", "top", "top right", "right", "bottom right", "bottom", "bottom left", "left"];
export function describeFigure(f: Figure): string {
  return `${f.filled ? "Filled" : "Hollow"} ${f.centre}, needle at ${f.angle}°, square at ${SPOTS[f.marker]}, ${f.dots} dot${f.dots === 1 ? "" : "s"}`;
}
