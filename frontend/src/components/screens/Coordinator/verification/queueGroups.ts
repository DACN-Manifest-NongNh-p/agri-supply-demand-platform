// The two verification queues (profiles, production areas) and how a request is labelled in them.
import { BUSINESS_TYPE_LABEL, SUPPLIER_TYPE_LABEL } from "@/lib/verification/labels";
import type { BusinessType, QueueItem, SubjectType, SupplierType } from "@/lib/verification/types";

export type QueueGroup = "profiles" | "areas";
export const inGroup = (group: QueueGroup) => (item: Pick<QueueItem, "subjectType">) => (group === "areas") === (item.subjectType === "PRODUCTION_AREA");
export const groupOf = (type: SubjectType): QueueGroup => (type === "PRODUCTION_AREA" ? "areas" : "profiles");

export const kindLabel = (item: Pick<QueueItem, "subjectType" | "kind">) =>
  item.subjectType === "SUPPLIER_IDENTITY"
    ? SUPPLIER_TYPE_LABEL[item.kind as SupplierType] ?? item.kind
    : item.subjectType === "BUYER"
      ? BUSINESS_TYPE_LABEL[item.kind as BusinessType] ?? item.kind
      : item.kind;
