import { CheckCircle2, ListOrdered, ShieldCheck, Truck } from "lucide-react";
import { LandingSection, Steps } from "./Section";
import { t, translated } from "@/i18n";

const STEPS = translated(() => [
  { icon: ShieldCheck, title: t("common.verify"), body: t("landing.howItWorks.registerGetBusinessChecked") },
  { icon: ListOrdered, title: t("common.trade"), body: t("landing.howItWorks.pickWayFitsDeal") },
  { icon: CheckCircle2, title: t("common.confirm"), body: t("landing.howItWorks.buyerSupplierBothSayYesOnly") },
  { icon: Truck, title: t("landing.howItWorks.deliver"), body: t("landing.howItWorks.contractShipmentProofDeliveryAllTracked") },
].map((step, index) => ({ ...step, title: `${index + 1}. ${step.title}` })));

/** The way from sign-up to delivery in four steps. */
export function HowItWorks() {
  return (
    <LandingSection id="how-it-works" eyebrow={t("common.howItWorks")} title={t("landing.howItWorks.fourSteps")} muted>
      <Steps items={STEPS} />
    </LandingSection>
  );
}
