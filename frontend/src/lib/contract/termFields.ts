// The fields of the additional terms, in the three groups a buyer reviews, and how two versions differ.
import { dataLabel, t, translated } from "@/i18n";
import { formatCalendarDate } from "@/lib/format";
import { COST_BEARER_LABEL, DELIVERY_METHOD_LABEL } from "./labels";
import type { AdditionalTerms } from "./types";

export type TermGroup = "delivery" | "quality" | "payment";

export type TermField = {
  path: string;
  group: TermGroup;
  label: string;
  value: (terms: AdditionalTerms) => string;
  /** Extended fields are folded away unless they changed. */
  extended?: boolean;
};

export const TERM_GROUPS: { key: TermGroup; label: string }[] = translated(() => [
  { key: "delivery", label: t("termSheet.review.delivery") },
  { key: "quality", label: t("termSheet.review.quality") },
  { key: "payment", label: t("termSheet.review.payment") },
]);

const text = (value: string | null | undefined) => value?.trim() || "—";
const day = (value: string | null | undefined) => (value ? formatCalendarDate(value) : "—");

export function deliveryWindow(terms: AdditionalTerms) {
  const { deliveryFrom, deliveryTo } = terms.transportation;
  if (!deliveryFrom && !deliveryTo) return "—";
  return deliveryFrom === deliveryTo ? day(deliveryFrom) : `${day(deliveryFrom)} – ${day(deliveryTo)}`;
}

export const schedule = (terms: AdditionalTerms) =>
  terms.settlement.instalments.map((item) => t("termSheet.review.instalment", { label: item.label, percent: item.percent, days: item.dueDays })).join("\n") || "—";

export const tolerance = (terms: AdditionalTerms) => (terms.acceptance.tolerancePercent == null ? "—" : `${terms.acceptance.tolerancePercent}%`);

export const method = (terms: AdditionalTerms) => DELIVERY_METHOD_LABEL[terms.transportation.deliveryMethod] ?? "—";

export const paidBy = (terms: AdditionalTerms) => COST_BEARER_LABEL[terms.transportation.transportCostBy] ?? "—";

export const TERM_FIELDS: TermField[] = translated(() => [
  { path: "transportation.window", group: "delivery", label: t("common.window"), value: deliveryWindow },
  { path: "transportation.deliveryLocation", group: "delivery", label: t("common.deliveryLocation"), value: (x) => text(x.transportation.deliveryLocation) },
  { path: "transportation.deliveryMethod", group: "delivery", label: t("common.method"), value: method },
  { path: "transportation.transportCostBy", group: "delivery", label: t("termSheet.transportPaidBy"), value: paidBy },
  { path: "packaging.specification", group: "delivery", label: t("common.specification"), value: (x) => text(x.packaging.specification) },
  { path: "transportation.vehicleAndLoading", group: "delivery", label: t("termSheet.vehicleLoading"), value: (x) => text(x.transportation.vehicleAndLoading), extended: true },
  { path: "packaging.material", group: "delivery", label: t("common.material"), value: (x) => text(x.packaging.material), extended: true },
  { path: "packaging.unitWeight", group: "delivery", label: t("common.unitWeight"), value: (x) => text(x.packaging.unitWeight), extended: true },
  { path: "packaging.labelling", group: "delivery", label: t("common.labelling"), value: (x) => text(x.packaging.labelling), extended: true },
  { path: "storage.temperature", group: "delivery", label: t("common.temperature"), value: (x) => text(x.storage.temperature), extended: true },
  { path: "storage.humidityAndVentilation", group: "delivery", label: t("common.humidityVentilation"), value: (x) => text(x.storage.humidityAndVentilation), extended: true },
  { path: "storage.preHandoverRequirement", group: "delivery", label: t("common.preHandover"), value: (x) => text(x.storage.preHandoverRequirement), extended: true },
  { path: "acceptance.criteria", group: "quality", label: t("common.acceptanceCriteria"), value: (x) => x.acceptance.criteria.map(dataLabel).join("\n") || "—" },
  { path: "acceptance.tolerancePercent", group: "quality", label: t("common.tolerance"), value: tolerance },
  { path: "acceptance.acceptanceWindow", group: "quality", label: t("termSheet.review.acceptanceWindow"), value: (x) => text(x.acceptance.acceptanceWindow) },
  { path: "inspection.method", group: "quality", label: t("common.inspection"), value: (x) => text(x.inspection.method), extended: true },
  { path: "inspection.timingAndLocation", group: "quality", label: t("termSheet.timingLocation"), value: (x) => text(x.inspection.timingAndLocation), extended: true },
  { path: "inspection.evaluationNotes", group: "quality", label: t("termSheet.review.evaluationNotes"), value: (x) => text(x.inspection.evaluationNotes), extended: true },
  { path: "rejection.conditions", group: "quality", label: t("common.rejection"), value: (x) => text(x.rejection.conditions), extended: true },
  { path: "rejection.handlingProcedure", group: "quality", label: t("termSheet.handling"), value: (x) => text(x.rejection.handlingProcedure), extended: true },
  { path: "settlement.paymentMethod", group: "payment", label: t("termSheet.review.paymentMethod"), value: (x) => text(x.settlement.paymentMethod) },
  { path: "settlement.instalments", group: "payment", label: t("common.instalments"), value: schedule },
  { path: "settlement.requiredDocuments", group: "payment", label: t("common.documents"), value: (x) => text(x.settlement.requiredDocuments), extended: true },
  { path: "otherTerms.penalties", group: "payment", label: t("common.penalties"), value: (x) => text(x.otherTerms.penalties), extended: true },
  { path: "otherTerms.disputeResolution", group: "payment", label: t("common.disputeResolution"), value: (x) => text(x.otherTerms.disputeResolution), extended: true },
  { path: "otherTerms.notes", group: "payment", label: t("common.notes"), value: (x) => text(x.otherTerms.notes), extended: true },
]);

export const changedFields = (current: AdditionalTerms, previous: AdditionalTerms) =>
  TERM_FIELDS.filter((field) => field.value(current) !== field.value(previous)).map((field) => field.path);
