import { describe, expect, test } from "vitest";
import { CONSEQUENTIAL } from "@/components/chatbot/agent/runner";
import { CODE_SECTION, DATA_SECTION, SERVER_SECTION } from "./config";
import { toMessageKey } from "./labels";
import en from "./locales/en.json";
import vi from "./locales/vi.json";
import type { MessageId } from "./messages";

type Messages = { [key: string]: string | Messages };

const sources = Object.values(import.meta.glob<string>(["/src/**/*.{ts,tsx}", "!/src/**/*.test.*", "!/src/i18n/**"], { query: "?raw", import: "default", eager: true }));

/** Flattens nested messages into a map from message id to text. */
function flatten(messages: Messages, prefix = ""): Map<string, string> {
  return new Map(Object.entries(messages).flatMap(([key, value]) => (typeof value === "string" ? [[prefix + key, value] as const] : [...flatten(value, `${prefix}${key}.`)])));
}

/** Returns the names of the placeholders in a message. */
const placeholders = (text: string) => [...text.matchAll(/\{\{(\w+)\}\}/g)].map((match) => match[1]);

const english = flatten(en);
const vietnamese = flatten(vi);

describe("message files", () => {
  test("have the same ids in every language", () => {
    expect([...vietnamese.keys()]).toEqual([...english.keys()]);
  });

  test("have no empty message", () => {
    expect([...english, ...vietnamese].filter(([, text]) => !text.trim())).toEqual([]);
  });

  test("use only the placeholders of the English message", () => {
    const wrong = [...vietnamese].filter(([id, text]) => placeholders(text).some((name) => !placeholders(english.get(id)!).includes(name)));
    expect(wrong).toEqual([]);
  });

  test("have no message that the code does not use", () => {
    const code = sources.join("\n");
    const lookedUpByValue = [DATA_SECTION, CODE_SECTION, SERVER_SECTION];
    expect([...english.keys()].filter((id) => !lookedUpByValue.includes(id.split(".")[0]) && !code.includes(`"${id}"`))).toEqual([]);
  });

  test("key data names and codes by their English text", () => {
    const wrong = [DATA_SECTION, CODE_SECTION].flatMap((section) => Object.entries((en as Messages)[section]).filter(([key, text]) => key !== toMessageKey(text as string)));
    expect(wrong).toEqual([]);
  });
});

const CONSEQUENTIAL_LABELS: MessageId[] = [
  "common.placeBuyOrder",
  "common.confirmAward",
  "fulfilment.confirmAmount",
  "common.submitBid",
  "buyer.auctionDetail.withdrawBid",
  "common.accept",
  "common.reject",
  "common.decline",
  "common.send",
  "common.sendRequest",
  "common.save",
  "common.saveDraft",
  "common.publish",
  "fulfilment.declareAmount",
  "fulfilment.declarePayment",
  "fulfilment.recordAcceptance",
  "supplier.auctions.deleteDraft",
  "profile.removeAvatar",
  "buyer.buyOrderDetail.cancelOrder",
  "coordinator.operations.cancelTransaction",
  "buyer.demandDetail.reopen",
  "fulfilment.askForChanges",
  "coordinator.review.askForMore",
  "buyer.demandDetail.award",
  "buyer.common.yesConfirm",
  "fulfilment.agreeWithTheResult",
  "fulfilment.escalateToCoordinator",
  "buyer.demandDetail.startChoosing",
  "buyer.demandDetail.withdrawTerms",
  "buyer.demandForm.publish",
  "buyer.buyOrders.matchNowDemo",
  "profile.logOut",
];

test.each(CONSEQUENTIAL_LABELS)("the assistant leaves the %s button to the user in every language", (id) => {
  expect([english, vietnamese].map((messages) => CONSEQUENTIAL.test(messages.get(id)!))).toEqual([true, true]);
});
