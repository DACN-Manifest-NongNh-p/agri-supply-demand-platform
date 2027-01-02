import { FileSignature, FileText, Handshake, Scale, Truck } from "lucide-react";
import { LandingSection, Steps } from "./Section";
import { t, translated } from "@/i18n";

const STEPS = translated(() => [
  { icon: Handshake, title: t("common.confirm"), body: t("landing.dealSteps.confirm") },
  { icon: FileText, title: t("common.termSheet"), body: t("landing.dealSteps.termSheet") },
  { icon: FileSignature, title: t("common.contract"), body: t("landing.dealSteps.contract") },
  { icon: Truck, title: t("common.delivery"), body: t("landing.dealSteps.delivery") },
  { icon: Scale, title: t("landing.dealSteps.settlementName"), body: t("landing.dealSteps.settlement") },
]);

/** What follows a confirmed deal, the same for all three ways to trade. */
export function DealStepsSection() {
  return (
    <LandingSection id="transactions" eyebrow={t("landing.showcase.fromDealToDelivery")} title={t("landing.showcase.followEveryDealUntilGoodsArrive")}>
      <Steps items={STEPS} center />
    </LandingSection>
  );
}
