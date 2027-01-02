// How a demand is written: its name, weight, dates, and the title and description suppliers read.
import type { ProposalView } from "@/lib/procurement/api";
import { dayOf, formatCalendarDate, formatDayMonth, formatKg, formatNumber, plain } from "@/lib/format";
import type { CatalogGrade } from "@/lib/supply/types";
import { formatAddress, type DeliveryAddress } from "../data/mockBuyer";
import { dataLabel, localizedName, serverText, t } from "@/i18n";
import { addDays, HOUR, vnInstant } from "./time";

/** "Xoài Cát Hòa Lộc": the produce followed by its variety, unless the variety's name already starts with it. */
export function produceName(product: string, productVi: string | null | undefined, variety: string | null | undefined) {
  const name = localizedName({ en: product, vi: productVi });
  if (!variety) return name;
  const label = dataLabel(variety);
  return plain(label).startsWith(plain(name)) ? label : `${name} ${label}`;
}

/** "8 tấn" from a tonne up when two decimals hold it exactly, otherwise "800 kg". */
export const demandWeight = (kg: number) => (kg >= 1000 && kg % 10 === 0 ? t("buyer.demands.tonnes", { value: formatNumber(kg / 1000) }) : formatKg(kg));

export const demandName = (quantity: number, produce: string) => t("buyer.demandForm.titleTemplate", { quantity: demandWeight(quantity), product: produce });

export const deliveryPeriod = (from: string, to: string) => `${formatDayMonth(dayOf(from))} – ${formatCalendarDate(dayOf(to))}`;

/** The saved name of the warehouse behind an address line, or the line itself. */
export const warehouseName = (addresses: DeliveryAddress[], line: string) => addresses.find((item) => formatAddress(item) === line)?.label ?? line;

/** The catalog's name of a grade code; a code the catalog does not hold is shown as it is. */
export function gradeName(grades: CatalogGrade[], product: string, code: string | null | undefined) {
  if (!code) return t("buyer.demandForm.anyGrade");
  const grade = grades.find((item) => item.crop === product && item.code === code);
  return grade ? dataLabel(grade.name) : code;
}

/** The description suppliers read; `grade` is left out when any grade will do. */
export const demandDescription = (quantity: number, produce: string, grade: string | null, notes: string | null | undefined) =>
  [t("buyer.demandForm.descriptionNeed", { quantity: demandWeight(quantity), product: produce }), grade && t("buyer.demandForm.descriptionGrade", { grade }), notes?.trim()].filter(Boolean).join("\n");

/** 18:00 two days before delivery starts; two hours from now once that has passed. */
export function defaultDeadline(deliveryFrom: string, now = Date.now()) {
  const at = vnInstant(addDays(deliveryFrom, -2), 18);
  return at > now ? at : now + 2 * HOUR;
}

/** Why a proposal cannot be ticked, or nothing when it can. */
export function blockedReason(proposal: ProposalView) {
  if (proposal.status === "INVALID") return serverText(proposal.invalidReason) ?? t("buyer.demandDetail.proposalInvalid");
  const round = proposal.rounds.find((item) => item.status === "PENDING");
  if (!round) return undefined;
  return round.by === "BUYER" ? t("buyer.demandDetail.waitingForSupplier") : t("buyer.demandDetail.supplierAwaitsAnswer");
}
