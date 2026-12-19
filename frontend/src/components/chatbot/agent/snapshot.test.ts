// @vitest-environment happy-dom
// What the agent sees of a page: elements it can act on, their states, and the text around them.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { elementForRef, formatSnapshot, takeSnapshot } from "./snapshot";

// happy-dom does no layout: give every element a size unless it is marked as hidden.
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    const size = this.closest("[data-test-hidden]") ? 0 : 20;
    return { width: size, height: size, top: 0, left: 0, right: size, bottom: size, x: 0, y: 0, toJSON: () => ({}) } as DOMRect;
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

function page(html: string) {
  document.body.innerHTML = html;
  return formatSnapshot(takeSnapshot());
}

describe("takeSnapshot", () => {
  it("lists the options of a custom product picker with its open state, so the agent can pick one", () => {
    const text = page(`
      <h1>What do you need?</h1>
      <input role="combobox" aria-label="Product" aria-expanded="true" value="thanh long" />
      <ul role="listbox" aria-label="Products">
        <li role="option" aria-selected="false">Dragon fruit Thanh long</li>
      </ul>`);

    expect(text).toContain(`[1] combobox "Product" = "thanh long" (expanded)`);
    expect(text).toContain(`[2] option "Dragon fruit Thanh long"`);
    expect(elementForRef(2)?.textContent).toBe("Dragon fruit Thanh long");
  });

  it("shows label–value summaries and headings in page order, so the result of an action can be checked", () => {
    const text = page(`
      <h1>What do you need?</h1>
      <input aria-label="Quantity needed (kg)" value="500" />
      <h2>Draft</h2>
      <dl><div><dt>Product</dt><dd>—</dd></div><div><dt>Quantity</dt><dd>500 kg</dd></div></dl>
      <button>Save draft</button>`);

    expect(text.split("\n")).toEqual([
      "Page: /",
      "# What do you need?",
      `[1] input:text "Quantity needed (kg)" = "500"`,
      "## Draft",
      "  Product: —",
      "  Quantity: 500 kg",
      `[2] button "Save draft"`,
    ]);
  });

  it("reports form errors and field states", () => {
    const text = page(`
      <input aria-label="Price" aria-invalid="true" aria-describedby="price-error" required />
      <small id="price-error">Enter a price above 0</small>
      <p role="alert">Fix the 1 problem below.</p>
      <div role="tab" aria-selected="true">Open</div>
      <button aria-pressed="true">Grade A</button>
      <a href="/buyer" aria-current="page">Home</a>
      <div role="switch" aria-checked="true" aria-label="Email alerts"></div>`);

    expect(text).toContain(`[1] input:text "Price" (invalid, required) hint: "Enter a price above 0"`);
    expect(text).toContain("ALERT: Fix the 1 problem below.");
    expect(text).toContain(`tab "Open" (selected)`);
    expect(text).toContain(`button "Grade A" (pressed)`);
    expect(text).toContain(`link "Home" (current)`);
    expect(text).toContain(`switch "Email alerts" = "checked"`);
  });

  it("keeps a radio whose input is hidden but whose label is shown", () => {
    const text = page(`
      <label><input type="radio" name="grade" data-test-hidden checked /> Grade A</label>
      <button data-test-hidden>Hidden</button>`);

    expect(text).toContain(`[1] input:radio "Grade A" = "checked"`);
    expect(text).not.toContain("Hidden");
  });

  it("lists only the open modal dialog, because the page behind it cannot be used", () => {
    const text = page(`
      <button>Delete lot</button>
      <div role="dialog" aria-modal="true" aria-label="Delete lot SL-1?">
        <p role="status">This cannot be undone.</p>
        <button>Cancel</button><button>Delete</button>
      </div>`);

    expect(text).toContain(`Dialog open: "Delete lot SL-1?"`);
    expect(text).toContain(`[1] button "Cancel"`);
    expect(text).toContain("STATUS: This cannot be undone.");
    expect(text).not.toContain(`"Delete lot"`);
  });

  it("does not repeat text that is already the label of a button or link", () => {
    const text = page(`<a href="/x"><h3>Mango from Thuan Nam</h3></a>`);
    expect(text.split("\n")).toEqual(["Page: /", `[1] link "Mango from Thuan Nam"`]);
  });
});
