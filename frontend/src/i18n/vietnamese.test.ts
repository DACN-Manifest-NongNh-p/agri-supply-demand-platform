import { afterAll, beforeAll, expect, test, vi } from "vitest";

let i18n: typeof import("./index");

beforeAll(async () => {
  vi.stubEnv("VITE_DEFAULT_LANGUAGE", "vi");
  vi.resetModules();
  i18n = await import("./index");
  await i18n.loadMessages();
});

afterAll(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

test("a message is translated and its placeholders are filled", () => {
  expect(i18n.t("common.quantityInKg", { value: 20 })).toBe("20 kg");
  expect(i18n.t("common.quantity")).toBe("Số lượng");
});

test("names and codes in the data are translated, unknown ones are kept", () => {
  expect(i18n.dataLabel("Dragon fruit")).toBe("Thanh long");
  expect(i18n.dataLabel("Unknown name")).toBe("Unknown name");
  expect(i18n.codeLabel("PENDING_CONFIRMATION")).toBe("chờ xác nhận");
  expect(i18n.codeLabel("NEW_CODE")).toBe("new code");
});

test("a name added by an admin is translated", () => {
  i18n.addDataLabels("vi", [["Star apple", "Vú sữa"]]);
  expect(i18n.dataLabel("Star apple")).toBe("Vú sữa");
  expect(i18n.dataLabel("Dragon fruit")).toBe("Thanh long");
  expect(i18n.localizedName({ en: "Guava", vi: "Ổi" })).toBe("Ổi");
  expect(i18n.localizedName({ en: "Mango", vi: null })).toBe("Xoài");
});

test("a sentence from the API is translated with its values, an unknown one is kept", () => {
  const translated = i18n.serverText("Only 300 kg of this lot is free");
  expect(translated).toContain("300");
  expect(translated).not.toContain("Only");
  expect(i18n.serverText("Not a known sentence")).toBe("Not a known sentence");
  expect(i18n.serverText(null)).toBeNull();
});
