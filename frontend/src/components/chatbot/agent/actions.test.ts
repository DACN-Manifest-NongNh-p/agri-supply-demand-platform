// @vitest-environment happy-dom
// Typing into a field the way the agent does: dates, times and numbers are entered in the form the browser
// stores, and a field that ends up empty is an error, not "typed".
import { afterEach, describe, expect, it } from "vitest";
import { fieldText, typeInto } from "./actions";

describe("fieldText", () => {
  it.each([
    ["25/12/2026", "2026-12-25"],
    ["5/1/2027", "2027-01-05"],
    ["25-12-2026", "2026-12-25"],
    ["25.12.2026", "2026-12-25"],
    ["2026-12-25", "2026-12-25"],
    ["2026/12/25", "2026-12-25"],
    ["ngày 25/12/2026", "2026-12-25"],
  ])("reads the date %j as %j", (text, stored) => {
    expect(fieldText("date", text)).toBe(stored);
  });

  it("leaves a date that does not exist or cannot be read for the field to refuse", () => {
    expect(fieldText("date", "31/02/2026")).toBe("31/02/2026");
    expect(fieldText("date", "next Friday")).toBe("next Friday");
  });

  it.each([
    ["14:30", "14:30"],
    ["9:05", "09:05"],
    ["14:30:00", "14:30"],
    ["14h30", "14:30"],
    ["14h", "14:00"],
    ["14g30", "14:30"],
    ["14 giờ 30", "14:30"],
    ["7 giờ 30 phút sáng", "07:30"],
    ["2:30 PM", "14:30"],
    ["12:15 AM", "00:15"],
    ["12 PM", "12:00"],
    ["2 giờ chiều", "14:00"],
    ["8 giờ tối", "20:00"],
  ])("reads the time %j as %j", (text, stored) => {
    expect(fieldText("time", text)).toBe(stored);
  });

  it("does not guess a time from a bare number or an impossible one", () => {
    expect(fieldText("time", "14")).toBe("14");
    expect(fieldText("time", "1430")).toBe("1430");
    expect(fieldText("time", "25:00")).toBe("25:00");
  });

  it.each([
    ["25/12/2026 10:00", "2026-12-25T10:00"],
    ["2026-12-25 10:00", "2026-12-25T10:00"],
    ["2026-12-25T10:00", "2026-12-25T10:00"],
    ["10:00 25/12/2026", "2026-12-25T10:00"],
    ["14h30 ngày 25/12/2026", "2026-12-25T14:30"],
    ["25/12/2026 2:30 PM", "2026-12-25T14:30"],
  ])("reads the date and time %j as %j", (text, stored) => {
    expect(fieldText("datetime-local", text)).toBe(stored);
  });

  it("does not make up a time that was not given", () => {
    expect(fieldText("datetime-local", "25/12/2026")).toBe("25/12/2026");
  });

  it.each([
    ["3.000", "3000"],
    ["1.200.000", "1200000"],
    ["26,000", "26000"],
    ["3 000", "3000"],
    ["3.000 kg", "3000"],
    ["26.000 ₫/kg", "26000"],
    ["2,5", "2.5"],
    ["2.5", "2.5"],
    ["1.234,5", "1234.5"],
    ["1,234.5", "1234.5"],
    ["3000", "3000"],
    ["-5", "-5"],
  ])("reads the number %j as %j", (text, stored) => {
    expect(fieldText("number", text)).toBe(stored);
  });

  it("leaves what is not one number for the field to refuse", () => {
    expect(fieldText("number", "2-3")).toBe("2-3");
    expect(fieldText("number", "ba nghìn")).toBe("ba nghìn");
    expect(fieldText("number", "1.2.3")).toBe("1.2.3");
  });

  it("does not touch text fields", () => {
    expect(fieldText("text", "3.000")).toBe("3.000");
    expect(fieldText("textarea", "25/12/2026")).toBe("25/12/2026");
  });
});

describe("typeInto", () => {
  const signal = new AbortController().signal;

  function field(html: string) {
    const host = document.createElement("div");
    host.innerHTML = html.trim();
    document.body.append(host);
    return host.firstElementChild as HTMLInputElement;
  }

  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("types text and returns what the field holds", async () => {
    const input = field(`<input type="text" />`);
    await expect(typeInto(input, "Mango", signal)).resolves.toBe("Mango");
    expect(input.value).toBe("Mango");
  });

  it("stores a day-first date the way a date field needs it", async () => {
    const input = field(`<input type="date" />`);
    await expect(typeInto(input, "25/12/2026", signal)).resolves.toBe("2026-12-25");
    expect(input.value).toBe("2026-12-25");
  });

  it("enters 3.000 as three thousand, not three", async () => {
    const input = field(`<input type="number" />`);
    await expect(typeInto(input, "3.000", signal)).resolves.toBe("3000");
  });

  it("fails instead of reporting success when the field stays empty", async () => {
    const input = field(`<input type="text" />`);
    // Like a page that refuses the text it is given.
    input.addEventListener("input", () => {
      input.value = "";
    });
    await expect(typeInto(input, "abc", signal)).rejects.toThrow('The field did not take "abc".');
  });

  it("tells the format a date field needs when the date cannot be read", async () => {
    const input = field(`<input type="date" />`);
    // A browser empties a date field given anything but YYYY-MM-DD.
    input.addEventListener("input", () => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(input.value)) input.value = "";
    });
    await expect(typeInto(input, "next Friday", signal)).rejects.toThrow("type it as YYYY-MM-DD");
  });

  it("refuses a file picker and says the user has to choose the file", async () => {
    const input = field(`<input type="file" />`);
    await expect(typeInto(input, "giay-chung-nhan.pdf", signal)).rejects.toThrow("only the user can choose the file");
  });

  it("can still clear a field", async () => {
    const input = field(`<input type="text" value="old" />`);
    await expect(typeInto(input, "", signal)).resolves.toBe("");
  });
});

describe("Combobox, set_checked and press_key actions", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("picks an option from a custom Combobox in one select action (accent-insensitive)", async () => {
    const { createRoot } = await import("react-dom/client");
    const { act, createElement } = await import("react");
    const { Combobox } = await import("@/components/ui/Combobox");
    const { takeSnapshot } = await import("./snapshot");
    const { runAction } = await import("./actions");

    let picked = "";
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

    act(() => {
      root.render(
        createElement(Combobox, {
          ariaLabel: "Giống xoài",
          value: "",
          options: [
            { value: "cat_chu", label: "Xoài Cát Chu" },
            { value: "hoa_loc", label: "Xoài Cát Hòa Lộc" },
          ],
          onChange: (val: string) => {
            picked = val;
          },
        }),
      );
    });

    // Give elements a non-zero bounding box in happy-dom.
    const origRect = HTMLElement.prototype.getBoundingClientRect;
    HTMLElement.prototype.getBoundingClientRect = () =>
      ({ width: 40, height: 24, top: 20, left: 20, right: 60, bottom: 44, x: 20, y: 20, toJSON: () => ({}) }) as DOMRect;
    try {
      takeSnapshot();
      await act(async () => {
        await runAction(
          { type: "select", ref: 1, option: "xoai cat hoa loc" },
          { navigate: () => {}, signal: new AbortController().signal, captionMs: 0, speed: "instant" },
        );
      });
      expect(picked).toBe("hoa_loc");
    } finally {
      HTMLElement.prototype.getBoundingClientRect = origRect;
      act(() => root.unmount());
      host.remove();
    }
  });

  it("toggles checkboxes idempotently with set_checked", async () => {
    const { takeSnapshot } = await import("./snapshot");
    const { runAction } = await import("./actions");
    const origRect = HTMLElement.prototype.getBoundingClientRect;
    HTMLElement.prototype.getBoundingClientRect = () =>
      ({ width: 20, height: 20, top: 10, left: 10, right: 30, bottom: 30, x: 10, y: 10, toJSON: () => ({}) }) as DOMRect;
    try {
      document.body.innerHTML = `<label><input type="checkbox" checked /> Allow partial supply</label>`;
      const box = document.querySelector("input")!;
      takeSnapshot();
      const ctx = { navigate: () => {}, signal: new AbortController().signal, captionMs: 0, speed: "instant" as const };
      // Already checked -> stays checked!
      await runAction({ type: "set_checked", ref: 1, checked: true }, ctx);
      expect(box.checked).toBe(true);
      // Uncheck -> becomes false!
      await runAction({ type: "set_checked", ref: 1, checked: false }, ctx);
      expect(box.checked).toBe(false);
    } finally {
      HTMLElement.prototype.getBoundingClientRect = origRect;
    }
  });
});
