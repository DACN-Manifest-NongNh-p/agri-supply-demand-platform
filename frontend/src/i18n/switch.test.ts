// @vitest-environment happy-dom
// Changing the language without a reload, and the rule that makes it work.
import ts from "typescript";
import { describe, expect, test } from "vitest";
import { localeFormat, translated } from "./live";
import { t } from "./messages";
import { setLanguage } from "./switch";

const sources = import.meta.glob<string>(["/src/**/*.{ts,tsx}", "!/src/**/*.test.*", "!/src/i18n/**"], { query: "?raw", import: "default", eager: true });

describe("changing the language", () => {
  test("renews the texts and formatters kept outside components, in place", async () => {
    const labels = translated(() => ({ save: t("common.save") }));
    const list = translated(() => [t("common.cancel")]);
    const number = localeFormat((locale) => new Intl.NumberFormat(locale));
    const before = { save: labels.save, cancel: list[0] };

    await setLanguage("vi");
    expect(labels.save).not.toBe(before.save);
    expect(list[0]).not.toBe(before.cancel);
    expect(number.format(1.5)).toBe("1,5");
    expect(document.documentElement.lang).toBe("vi");

    await setLanguage("en");
    expect({ save: labels.save, cancel: list[0] }).toEqual(before);
    expect(number.format(1.5)).toBe("1.5");
  });

  // A constant built from t() keeps the language the page was opened in.
  test("no text is translated once, outside a function, without translated()", () => {
    const names = new Set(["t", "tr", "codeLabel", "dataLabel", "serverText", "localizedName"]);
    const wrong = Object.entries(sources).flatMap(([file, source]) => {
      const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
      let found = false;
      const visit = (node: ts.Node) => {
        if (ts.isFunctionLike(node)) return;
        if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && names.has(node.expression.text)) found = true;
        if (ts.isNewExpression(node) && node.arguments?.some((argument) => argument.getText(tree) === "LOCALE")) found = true;
        ts.forEachChild(node, visit);
      };
      visit(tree);
      return found ? [file] : [];
    });
    expect(wrong).toEqual([]);
  });
});
