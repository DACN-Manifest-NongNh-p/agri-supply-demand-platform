// Which blurred landing-page photo sits behind a workspace page (styles/scenes.css), by path. One photo per
// part of the work: people for verification and profiles, fields for production, the floating market for
// trading, the port for transactions, the truck for messages and logistics.
export type Scene = "harvest" | "people" | "fields" | "greens" | "market" | "produce" | "port" | "transport";

const RULES: [RegExp, Scene][] = [
  [/^\/supplier\/(verification|profile)/, "people"],
  [/^\/supplier\/(areas|plans)/, "fields"],
  [/^\/supplier\/lots/, "greens"],
  [/^\/supplier\/(demands|auctions|sell-orders)/, "market"],
  [/^\/supplier\/(transactions|term-sheets|contracts)/, "port"],
  [/^\/supplier\/messages/, "transport"],

  [/^\/buyer\/(company|profile|delivery-points)/, "people"],
  [/^\/buyer\/(market|prices)/, "market"],
  [/^\/buyer\/(orders|demands|auctions)/, "produce"],
  [/^\/buyer\/(transactions|term-sheets|contracts)/, "port"],
  [/^\/buyer\/messages/, "transport"],

  [/^\/coordinator\/verification\/areas/, "fields"],
  [/^\/coordinator\/verification/, "people"],
  [/^\/coordinator\/sessions/, "market"],
  [/^\/coordinator\/transactions/, "port"],
  [/^\/coordinator\/cases/, "greens"],
  [/^\/coordinator\/logistics/, "transport"],
];

export function sceneOf(path: string): Scene {
  return RULES.find(([pattern]) => pattern.test(path))?.[1] ?? "harvest";
}
