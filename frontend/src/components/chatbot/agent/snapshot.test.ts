// @vitest-environment happy-dom
// What the agent sees of a page: elements it can act on, their states, and the text around them.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { anchorForRef, elementForRef, formatSnapshot, takeSnapshot } from "./snapshot";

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
      `[2] button "Save draft" (commit)`,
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

  it("puts each table row's cells, named by their columns, before the row's controls", () => {
    const text = page(`
      <table>
        <thead><tr><th>Seller</th><th>Product</th><th>Ask ₫/kg</th><th>Buy</th></tr></thead>
        <tbody>
          <tr><th><button>Cho Gao Co-op</button></th><td>Dragon fruit <small>Grade A</small></td><td>22,000</td><td><a href="/buy?crop=dragon">Buy</a></td></tr>
          <tr><th><button>Thuan Nam Growers</button></th><td>Mango <small>Grade B</small></td><td>31,500</td><td><a href="/buy?crop=mango">Buy</a></td></tr>
        </tbody>
      </table>`);

    expect(text.split("\n")).toEqual([
      "Page: /",
      "- Product: Dragon fruit Grade A · Ask ₫/kg: 22,000",
      `[1] button "Cho Gao Co-op"`,
      `[2] link "Buy"`,
      "- Product: Mango Grade B · Ask ₫/kg: 31,500",
      `[3] button "Thuan Nam Growers"`,
      `[4] link "Buy"`,
    ]);
  });

  it("puts a list item's text before its buttons, so two \"Resolve\" buttons can be told apart", () => {
    const text = page(`
      <ul>
        <li><div>Truck broke down near Phan Thiet</div><div>SouthLine · logistics</div><button>Resolve</button></li>
        <li><div>Buyer asks for a later delivery</div><div>Mekong Export · buyer</div><button>Resolve</button></li>
      </ul>`);

    expect(text.split("\n")).toEqual([
      "Page: /",
      "- Truck broke down near Phan Thiet · SouthLine · logistics",
      `[1] button "Resolve"`,
      "- Buyer asks for a later delivery · Mekong Export · buyer",
      `[2] button "Resolve"`,
    ]);
  });

  it("adds no line where a link or a heading already says what the item is, nor for menus", () => {
    const text = page(`
      <ul><li><a href="/buyer/transactions/TX-1">700 kg mango · 31,500 ₫/kg</a></li></ul>
      <article><h3>Ham Thuan Nam → District 7</h3><button>Accept</button></article>
      <nav><ul><li><a href="/buyer">Home</a> <span>3 new</span></li></ul></nav>`);

    expect(text).not.toMatch(/^- /m);
    expect(text).toContain("### Ham Thuan Nam → District 7");
  });

  it("leaves out what a closed details element hides, but keeps its summary", () => {
    const closed = page(`<details><summary>Reopen submissions</summary><button>Reopen</button></details>`);
    expect(closed).toContain(`[1] summary "Reopen submissions"`);
    expect(closed).not.toContain(`"Reopen"`);

    const open = page(`<details open><summary>Reopen submissions</summary><button>Reopen</button></details>`);
    expect(open).toContain(`[2] button "Reopen"`);
  });

  it("names a field by the label around it, without the switch or the options inside that label", () => {
    const text = page(`
      <label><span>Full name <button aria-pressed="true">Public</button></span><input value="Nguyen Van Hoa" /></label>
      <label>Offer valid for <select><option>6 hours</option><option selected>24 hours</option></select></label>`);

    expect(text).toContain(`[1] button "Public" (pressed)`);
    expect(text).toContain(`[2] input:text "Full name" = "Nguyen Van Hoa"`);
    expect(text).toContain(`[3] select "Offer valid for" = "24 hours" options: 6 hours | 24 hours`);
  });

  it("reads a field's tooltip as its hint, such as having to press Enter", () => {
    const text = page(`<input aria-label="Add a product" title="Type a product, then press Enter to add it" />`);
    expect(text).toContain(`[1] input:text "Add a product" hint: "Type a product, then press Enter to add it"`);
  });

  it("extracts clean labels, required/invalid states and hints from <Field> wrappers without polluting the label", () => {
    const text = page(`
      <label class="ph-field bf-field">
        <span>Asking price<b class="bf-req" aria-hidden="true">*</b></span>
        <input type="number" value="" />
        <small class="bf-error" role="alert">Enter a price above 0</small>
      </label>
      <label class="ph-field bf-field">
        <span>Province<b class="bf-req" aria-hidden="true">*</b></span>
        <div class="fm-combo">
          <button type="button" role="combobox" aria-expanded="false">
            <span class="fm-combo-value">Bình Thuận</span>
          </button>
        </div>
      </label>`);

    expect(text).toContain(`[1] input:number "Asking price" (invalid, required) hint: "Enter a price above 0"`);
    // The field's inline error is attached to the field hint rather than repeated as an orphan ALERT line.
    expect(text).not.toContain("ALERT: Enter a price above 0");
    expect(text).toContain(`[2] combobox "Province" = "Bình Thuận" (collapsed, required)`);
  });

  it("captures clickable DataTable rows (tr.is-clickable) and read-only data tables", () => {
    const text = page(`
      <table class="dg-table">
        <thead><tr><th>Code</th><th>Crop</th><th>Status</th></tr></thead>
        <tbody>
          <tr class="is-clickable is-selected" tabindex="0"><td>SL-01</td><td>Mango</td><td>Published</td></tr>
          <tr class="is-clickable" tabindex="0"><td>SL-02</td><td>Dragon fruit</td><td>Draft</td></tr>
        </tbody>
      </table>
      <table>
        <thead><tr><th>Instalment</th><th>Share</th></tr></thead>
        <tbody>
          <tr><td>Deposit</td><td>30%</td></tr>
        </tbody>
      </table>`);

    expect(text).toContain(`[1] row "Code: SL-01 · Crop: Mango · Status: Published" (selected)`);
    expect(text).toContain(`[2] row "Code: SL-02 · Crop: Dragon fruit · Status: Draft"`);
    expect(text).toContain(`- Instalment: Deposit · Share: 30%`);
  });

  it("points anchorForRef at the visible label for hidden inputs and prioritises <main> ahead of <header.ws-header>", () => {
    const text = page(`
      <header class="ws-header"><a href="/">Farmora</a><button aria-expanded="false">Supply</button></header>
      <main class="ph-main">
        <h1>Verification</h1>
        <label id="vis-lbl"><input type="radio" name="kind" data-test-hidden checked /> Cooperative</label>
      </main>`);

    const lines = text.split("\n");
    expect(lines[1]).toBe("# Verification");
    expect(lines[2]).toBe(`[1] input:radio "Cooperative" = "checked"`);
    expect(text).toContain("## Navigation");
    expect(anchorForRef(1)?.id).toBe("vis-lbl");
  });

  it("recovers an element by fingerprint when React re-mounts the input mid-batch", () => {
    document.body.innerHTML = `<h2>Basics</h2><label>Lot name <input name="lotName" value="Old" /></label>`;
    takeSnapshot();
    // Simulate React unmounting and mounting a fresh DOM subtree before the next action in the batch.
    document.body.innerHTML = `<h2>Basics</h2><label>Lot name <input name="lotName" value="Re-rendered" /></label>`;
    expect((elementForRef(1) as HTMLInputElement | null)?.value).toBe("Re-rendered");
  });
});
