// Labels and tones of record states. Every page takes them from here.
import { CircleCheck, CircleDashed, CircleX, Clock, Info, TriangleAlert, type LucideIcon } from "lucide-react";
import { codeLabel, t } from "@/i18n";

/** A colour says what a state means to the user, not what kind of data it is. */
export type Tone = "neutral" | "info" | "success" | "warning" | "danger";

export const TONE_ICON: Record<Tone, LucideIcon> = {
  neutral: CircleDashed,
  info: Info,
  success: CircleCheck,
  warning: TriangleAlert,
  danger: CircleX,
};

export const TONE_CLASS: Record<Tone, string> = {
  neutral: "bg-muted text-muted-foreground",
  info: "bg-info-soft text-info",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-destructive-soft text-destructive",
};

type Status = { label: string; tone: Tone; icon?: LucideIcon };

const VERIFICATION = {
  NOT_SUBMITTED: { label: t("common.notSubmitted"), tone: "neutral" },
  PENDING_VERIFICATION: { label: t("verification.statusPending"), tone: "info", icon: Clock },
  UNDER_REVIEW: { label: t("verification.statusPending"), tone: "info", icon: Clock },
  NEEDS_ADDITIONAL_INFORMATION: { label: t("verification.statusNeedsMore"), tone: "warning" },
  VERIFIED: { label: t("landing.trustLabels.identity"), tone: "success" },
  REJECTED: { label: t("verification.statusRejected"), tone: "danger" },
} satisfies Record<string, Status>;

export const STATUS = {
  /** An account or a production area. */
  verification: VERIFICATION,
  /** One profile sent for review. */
  profile: { ...VERIFICATION, VERIFIED: { label: t("common.verified"), tone: "success" } },
} satisfies Record<string, Record<string, Status>>;

export type StatusGroup = keyof typeof STATUS;

/** A code without an entry is shown in plain words. */
export const statusOf = (group: StatusGroup, code: string): Status => (STATUS[group] as Record<string, Status>)[code] ?? { label: codeLabel(code), tone: "neutral" };
