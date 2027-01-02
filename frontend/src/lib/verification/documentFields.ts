import { t, translated } from "@/i18n";
import { formatDay } from "./labels";
// What each document asks for, typed in instead of uploaded. Mirrors DocumentFields.java on the backend.
// A document asks only for what is printed on it and not already in the profile: names, the citizen ID number,
// the enterprise or tax code, the representative and the PUC code are entered once, in the profile.

export type FieldKind = "text" | "long" | "date" | "id" | "choice";
export type DocField = { key: string; label: string; kind: FieldKind; required: boolean; placeholder?: string; options?: { value: string; label: string }[] };

const req = (key: string, label: string, placeholder?: string): DocField => ({ key, label, kind: "text", required: true, placeholder });
const opt = (key: string, label: string, placeholder?: string): DocField => ({ key, label, kind: "text", required: false, placeholder });
const date = (key: string, label: string, required: boolean): DocField => ({ key, label, kind: "date", required });
const note = (key: string, label: string, required: boolean, placeholder?: string): DocField => ({ key, label, kind: "long", required, placeholder });
const id = (key: string, label: string): DocField => ({ key, label, kind: "id", required: true, placeholder: t("common.value12Digits") });
const choice = (key: string, label: string, options: Record<string, string>): DocField => ({ key, label, kind: "choice", required: true, options: Object.entries(options).map(([value, text]) => ({ value, label: text })) });

const CITIZEN_ID_CARD = translated(() => [date("dateOfBirth", t("verification.dateOfBirth"), true), date("issueDate", t("verification.idIssuedOn"), true), req("issuedBy", t("verification.idIssuedBy"), t("verification.policeDeptAdministrativeManagement")), date("expiryDate", t("verification.idValidUntil"), false)]);
const OTHER = translated(() => [req("title", t("verification.documentName")), opt("referenceNo", t("verification.number")), opt("issuedBy", t("verification.issuedBy")), date("issueDate", t("verification.issueDate"), false), note("note", t("common.details"), false)]);
const TAX = translated(() => [req("taxOffice", t("verification.taxOffice")), date("issueDate", t("verification.issueDate"), false)]);

export const DOCUMENT_FIELDS: Record<string, DocField[]> = translated(() => ({
  // Supplier identity
  IDENTITY_CARD: CITIZEN_ID_CARD,
  HOUSEHOLD_BUSINESS_CERT: [req("issuedBy", t("verification.registeredAt"), t("verification.communePeoplesCommittee")), date("firstIssueDate", t("verification.firstRegisteredOn"), true), note("businessLines", t("verification.businessLines"), true, t("verification.eGGrowingTradingFruit")), opt("capital", t("verification.businessCapitalVnd"))],
  COOPERATIVE_CERT: [req("issuedBy", t("verification.registeredAt"), t("verification.deptOfFinanceProvince")), date("firstIssueDate", t("verification.firstRegisteredOn"), true), note("businessLines", t("verification.businessLines"), true), opt("charterCapital", t("verification.charterCapitalVnd")), opt("memberCount", t("verification.members"))],
  BUSINESS_REGISTRATION_CERT: [
    choice("enterpriseType", t("verification.enterpriseType"), { SOLE_LLC: t("verification.singleMemberLlc"), MULTI_LLC: t("verification.multiMemberLlc"), JOINT_STOCK: t("verification.jointStockCompany"), PRIVATE: t("verification.privateEnterprise"), PARTNERSHIP: t("verification.partnership") }),
    req("issuedBy", t("verification.registeredAt"), t("verification.deptOfFinanceProvince")),
    date("firstIssueDate", t("verification.firstRegisteredOn"), true),
    req("charterCapital", t("verification.charterCapitalVnd")),
  ],
  TAX_DOCUMENT: TAX,
  OTHER,
  // Production area
  // What the coordinator looks up: the document's number and who holds it. The kind of proof follows the
  // area's ownership type; leases and farming contracts also end on a date.
  LAND_USE_PROOF: [req("documentNo", t("verification.documentNumber")), req("holderName", t("common.holder")), date("validUntil", t("common.validUntil"), false)],
  PUC_CERTIFICATE: [req("issuedBy", t("verification.issuedBy"), t("verification.provincialPlantProtectionSubDept")), date("issueDate", t("verification.issueDate"), true)],
  // The standard follows the crops' method.
  PRODUCTION_STANDARD_CERT: [req("certificateNo", t("common.certificateNumber")), req("certifiedBy", t("verification.certifiedBy")), date("validUntil", t("common.validUntil"), true)],
  CULTIVATION_PROOF: [req("title", t("verification.record")), opt("referenceNo", t("verification.number")), note("note", t("common.details"), true)],
  FIELD_INSPECTION_REPORT: [req("inspector", t("verification.inspector")), date("inspectionDate", t("verification.inspectionDate"), true), note("note", t("verification.findings"), true)],
  // Buyer
  BUSINESS_REGISTRATION: [req("issuedBy", t("verification.registeredAt"), t("verification.deptOfFinanceProvince")), date("firstIssueDate", t("verification.firstRegisteredOn"), true), opt("charterCapital", t("verification.charterCapitalVnd"))],
  REPRESENTATIVE_DOCUMENT: [id("idNumber", t("common.citizenIdNumber")), ...CITIZEN_ID_CARD],
  AUTHORIZATION_DOCUMENT: [req("documentNo", t("verification.documentNumber")), req("authorizedBy", t("verification.authorizedBy")), date("issueDate", t("verification.signedOn"), true), date("validUntil", t("common.validUntil"), true), note("scope", t("verification.scopeOfAuthority"), true)],
}));

export const fieldsOf = (type: string) => DOCUMENT_FIELDS[type] ?? OTHER;

/** Required fields left empty, by key. */
export function missingFields(type: string, values: Record<string, string>) {
  return fieldsOf(type).filter((field) => field.required && !values[field.key]?.trim()).map((field) => field.key);
}

/** How a value reads: the option's label for a choice. */
export function displayValue(field: DocField, value: string) {
  if (field.kind === "date") return formatDay(value);
  return field.options?.find((option) => option.value === value)?.label ?? value;
}
