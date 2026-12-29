// @vitest-environment happy-dom
// The shared dialogs and the date field, and what the page assistant sees and does with them.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { runAction } from "@/components/chatbot/agent/actions";
import { findByLabel, formatSnapshot, takeSnapshot } from "@/components/chatbot/agent/snapshot";
import { FilterButton } from "@/components/datagrid/FilterModal";
import type { FilterDef, FilterValues } from "@/components/datagrid/filters";
import { SideDrawer } from "@/components/datagrid/SideDrawer";
import { ReasonDialog } from "@/components/screens/Buyer/ui/parts";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let host: HTMLElement;

beforeEach(() => {
  // happy-dom does no layout: everything has a size.
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ width: 20, height: 20, top: 0, left: 0, right: 20, bottom: 20, x: 0, y: 0, toJSON: () => ({}) } as DOMRect);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
});

const button = (label: string) => Array.from(document.querySelectorAll("button")).find((item) => item.textContent?.trim() === label)!;
const defs: FilterDef[] = [{ kind: "date-range", key: "made", label: "Made between" }];

function openFilters(values: FilterValues) {
  const onApply = vi.fn();
  act(() =>
    root.render(
      <div className="producer-home">
        <button type="button">Behind</button>
        <FilterButton title="Orders" defs={defs} values={values} onApply={onApply} />
      </div>,
    ),
  );
  act(() => document.querySelector<HTMLElement>(".dg-filter-btn")!.click());
  return onApply;
}

describe("dialogs", () => {
  it("shows the assistant only the open dialog, with each date as one input", () => {
    openFilters({ madeFrom: "2026-12-01", madeTo: "" });
    const text = formatSnapshot(takeSnapshot());
    expect(text).toContain(`Dialog open: "Filter Orders"`);
    expect(text).toContain(`input:date "From" = "2026-12-01"`);
    expect(text).toContain(`input:date "To"`);
    expect(text).not.toContain("Behind");
    expect(text).not.toContain("spinbutton");
  });

  it("lets the assistant type a date over an old one, and clear it", async () => {
    const onApply = openFilters({ madeFrom: "2026-12-01", madeTo: "" });
    const type = async (label: string, value: string) => {
      const ref = findByLabel(takeSnapshot(), label)!.ref;
      await act(async () => {
        await runAction({ type: "type", ref, text: value }, { navigate: () => {}, signal: new AbortController().signal, captionMs: 0 });
      });
    };
    await type("From", "2025-02-28");
    await type("To", "2026-10-31");
    expect(formatSnapshot(takeSnapshot())).toContain(`input:date "From" = "2025-02-28"`);
    await type("From", "");
    act(() => button("Apply filters").click());
    expect(onApply).toHaveBeenCalledWith({ madeFrom: "", madeTo: "2026-10-31" });
  }, 20_000);

  it("does not apply a range that ends before it starts", () => {
    const onApply = openFilters({ madeFrom: "2026-12-10", madeTo: "2026-12-01" });
    act(() => button("Apply filters").click());
    expect(onApply).not.toHaveBeenCalled();
    act(() => button("Any time").click());
    act(() => button("Apply filters").click());
    expect(onApply).toHaveBeenCalledWith({ madeFrom: "", madeTo: "" });
  });

  it("opens inside its area even when it is open from the first render", () => {
    act(() =>
      root.render(
        <div className="producer-home">
          <SideDrawer open title="TX-1" onClose={() => {}}>
            Details
          </SideDrawer>
        </div>,
      ),
    );
    expect(document.querySelector(".dg-drawer")?.closest(".producer-home")).not.toBeNull();
  });

  it("asks for a reason again from empty each time, and shows what is wrong", async () => {
    const onConfirm = vi.fn((reason: string) => (reason ? null : { reason: "Give a reason" }));
    const show = (open: boolean) => act(() => root.render(<ReasonDialog open={open} title="Cancel?" text="" confirmLabel="Yes" onConfirm={onConfirm} onClose={() => {}} />));
    show(true);
    expect(document.activeElement?.tagName).toBe("TEXTAREA");
    await act(async () => button("Yes").click());
    expect(document.body.textContent).toContain("Give a reason");
    show(false);
    expect(document.querySelector("textarea")).toBeNull();
    show(true);
    expect(document.body.textContent).not.toContain("Give a reason");
  });
});
