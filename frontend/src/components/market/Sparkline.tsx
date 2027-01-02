import { cn } from "@/lib/utils";

const WIDTH = 96;
const HEIGHT = 30;
/** A rise costs the buyer more, so it takes the colour of caution. */
const TONE = { up: "text-destructive", down: "text-success", flat: "text-muted-foreground" };

/** The small line of the last sessions' prices; a single session has no line. */
export function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return <span className="text-muted-foreground">—</span>;
  const min = Math.min(...values);
  const span = Math.max(...values) - min || 1;
  const points = values.map((value, index) => [(index / (values.length - 1)) * WIDTH, HEIGHT - 4 - ((value - min) / span) * (HEIGHT - 8)]);
  const line = points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const [lastX, lastY] = points[points.length - 1];
  const change = values[values.length - 1] - values[values.length - 2];
  return (
    <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} width={WIDTH} height={HEIGHT} aria-hidden="true" className={cn("inline-block overflow-visible", TONE[change > 0 ? "up" : change < 0 ? "down" : "flat"])}>
      <polygon points={`0,${HEIGHT} ${line} ${WIDTH},${HEIGHT}`} fill="currentColor" opacity="0.12" />
      <polyline points={line} fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx={lastX} cy={lastY} r="3" fill="currentColor" />
    </svg>
  );
}
