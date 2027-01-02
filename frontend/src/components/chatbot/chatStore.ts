// Chat history for the assistant widget. Kept in this tab (sessionStorage) so a reload or a route
// change does not lose the conversation; a new tab starts fresh.

import { t, translated } from "@/i18n";

/** A policy passage an answer cites as [n]. */
export type ChatSource = { n: number; title: string; headingPath: string; text: string };

export type ChatMessage = {
  id: string;
  /**
   * "action" is a log line (something done on the page, or a status/error note); "plan" is the
   * assistant's step list for a task; "handover" is an interactive card pointing to the final [commit]
   * button left for the user to inspect and press. None of those three are sent back as history.
   */
  role: "user" | "assistant" | "action" | "plan" | "handover";
  text: string;
  sources?: ChatSource[];
  /** For "plan": the steps, and the one being worked on (1-based; past the end when finished). */
  plan?: { steps: string[]; current: number };
  /** For "handover": the label of the commit button highlighted on the page. */
  handoverLabel?: string;
};

const STORAGE_KEY = "agri.chat.messages";

const WELCOME: ChatMessage = translated(() => ({
  id: "welcome",
  role: "assistant",
  text: t("assistant.helloAskMeAboutFarmorasRules"),
}));

export function newMessage(role: ChatMessage["role"], text: string, sources?: ChatSource[]): ChatMessage {
  return { id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, role, text, ...(sources?.length ? { sources } : {}) };
}

// Storage can be blocked (private mode, disabled site data); the chat still works, just unsaved.
export function loadMessages(): ChatMessage[] {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "null");
    // The greeting is the assistant's own text, so it follows the language; the rest of the conversation is history.
    if (Array.isArray(saved) && saved.length > 0) return saved.map((message: ChatMessage) => (message.id === WELCOME.id ? WELCOME : message));
  } catch {
    // fall through to a fresh conversation
  }
  return [WELCOME];
}

export function saveMessages(messages: ChatMessage[]) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
  } catch {
    // not saved; nothing else to do
  }
}

export function resetMessages(): ChatMessage[] {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
  return [WELCOME];
}

/** Route-aware questions and co-browsing prompts offered under the conversation. */
const SUGGESTIONS: Record<string, string[]> = translated(() => ({
  supplier: [t("assistant.openNewSupplyLot"), t("assistant.howProductionAreaPucVerified"), t("assistant.howLongDoIConfirmMatch")],
  buyer: [t("assistant.openSupplyMarket"), t("assistant.whenShouldIUseOrderMatching"), t("assistant.howAcceptanceRecordedWhenDeliveryShort")],
  coordinator: [t("assistant.openVerificationQueue"), t("assistant.stepsVerifyBuyer"), t("assistant.howAcceptanceDisputesHandled")],
  admin: [t("assistant.openOperatingRules"), t("assistant.eachRoleFarmoraDo"), t("assistant.operatingRulesChanged")],
}));

export function suggestionsFor(pathname: string): string[] {
  if (pathname.startsWith("/supplier/verification") || pathname.startsWith("/supplier/areas")) {
    return [t("assistant.supplierDocumentsNeeded"), t("assistant.howPucChecked")];
  }
  if (pathname.startsWith("/supplier/plans") || pathname.startsWith("/supplier/lots")) {
    return [t("assistant.conditionsPublishLot"), t("assistant.howLotQuantityHeld")];
  }
  if (pathname.startsWith("/buyer/company")) {
    return [t("assistant.representativeDocuments"), t("assistant.editVerifiedProfile")];
  }
  if (pathname.includes("/term-sheet") || pathname.includes("/contract")) {
    return [t("assistant.termSheetPriceChange"), t("assistant.whenContractEffective")];
  }
  const area = pathname.split("/")[1] ?? "";
  return SUGGESTIONS[area] ?? [t("assistant.whatIsFarmora"), t("assistant.farmsLocationMadePublic")];
}

/** The conversation as the assistant API expects it: questions and answers only, newest last. */
export function historyFor(messages: ChatMessage[]) {
  return messages
    .filter((message) => message.id !== "welcome" && (message.role === "user" || message.role === "assistant"))
    .slice(-10)
    .map((message) => ({ role: message.role as "user" | "assistant", text: message.text }));
}
