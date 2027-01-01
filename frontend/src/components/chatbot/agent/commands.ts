// Typed commands for trying the page actions directly in the chat box, e.g.
// `go /supplier/lots; click New supply lot; type 3 Mango; check 5; key Enter`.
import { runAction, type ActionContext, type AgentAction, type AllowedKey } from "./actions";
import { elementForRef, findByLabel, formatSnapshot, takeSnapshot } from "./snapshot";
import { showBadges } from "./cursor";

export const HELP = [
  "Commands (separate several with ; or new lines):",
  "• read — list what's on the page, with [ref] numbers",
  "• click <number | text> — e.g. click 4, click Orders",
  "• type <number | \"text\"> <what to type> — e.g. type 3 Mango",
  "• select <number | \"text\"> <option> — works on <select> and Combobox",
  "• check / uncheck <number | \"text\">",
  "• key <Enter | Escape | Tab | ArrowDown | ArrowUp>",
  "• go <path> — e.g. go /supplier/lots",
  "• scroll up | down | top | bottom",
].join("\n");

type Log = (role: "assistant" | "action", text: string) => void;

/** `4` → ref 4; `Orders` or `"Search products"` → the element with that name on the page now. */
function resolveRef(target: string) {
  const unquoted = target.replace(/^"(.*)"$/, "$1");
  if (/^\d+$/.test(unquoted)) {
    if (!elementForRef(Number(unquoted))) takeSnapshot();
    return Number(unquoted);
  }
  const match = findByLabel(takeSnapshot(), unquoted);
  if (!match) throw new Error(`Nothing called "${unquoted}" on this page. Try "read".`);
  return match.ref;
}

/** Splits `"Search products" mango` or `3 mango` into the target and the rest. */
function splitTarget(rest: string) {
  const quoted = rest.match(/^"([^"]+)"\s+(.+)$/);
  if (quoted) return [quoted[1], quoted[2]] as const;
  const plain = rest.match(/^(\S+)\s+(.+)$/);
  if (!plain) throw new Error("Say what to use and what to enter, e.g. type 3 Mango.");
  return [plain[1], plain[2]] as const;
}

function parse(line: string): AgentAction | "help" {
  const [, verb = "", rest = ""] = line.trim().match(/^(\S+)\s*(.*)$/) ?? [];
  switch (verb.toLowerCase()) {
    case "help":
      return "help";
    case "read":
      return { type: "read_page" };
    case "click":
      return { type: "click", ref: resolveRef(rest) };
    case "type": {
      const [targetText, text] = splitTarget(rest);
      return { type: "type", ref: resolveRef(targetText), text };
    }
    case "select": {
      const [targetText, option] = splitTarget(rest);
      return { type: "select", ref: resolveRef(targetText), option };
    }
    case "check":
      return { type: "set_checked", ref: resolveRef(rest), checked: true };
    case "uncheck":
      return { type: "set_checked", ref: resolveRef(rest), checked: false };
    case "key": {
      const k = rest.trim() as AllowedKey;
      if (!["Enter", "Escape", "Tab", "ArrowDown", "ArrowUp"].includes(k)) {
        throw new Error("Key must be Enter, Escape, Tab, ArrowDown or ArrowUp.");
      }
      return { type: "press_key", key: k };
    }
    case "go":
      return { type: "navigate", path: rest.trim() };
    case "scroll": {
      const direction = rest.trim().toLowerCase();
      if (direction !== "up" && direction !== "down" && direction !== "top" && direction !== "bottom") {
        throw new Error("Scroll up, down, top or bottom.");
      }
      return { type: "scroll", direction };
    }
    default:
      throw new Error(`Unknown command "${verb}". Type "help" for commands.`);
  }
}

export function looksLikeCommand(text: string) {
  return /^(help|read|click|type|select|check|uncheck|key|go|scroll)\b/i.test(text.trim());
}

/** Runs each command in turn; stops at the first one that fails. */
export async function runCommands(input: string, context: ActionContext, log: Log) {
  const lines = input.split(/[;\n]/).map((line) => line.trim()).filter(Boolean);
  for (const line of lines) {
    const action = parse(line);
    if (action === "help") {
      log("assistant", HELP);
      continue;
    }
    const result = await runAction(action, context);
    log("action", result.summary);
    if (action.type === "read_page") {
      const snapshot = result.snapshot ?? takeSnapshot();
      log("assistant", formatSnapshot(snapshot));
      showBadges(
        snapshot.elements.flatMap(({ ref }) => {
          const element = elementForRef(ref);
          return element ? [{ ref, element }] : [];
        }),
      );
    }
  }
}
