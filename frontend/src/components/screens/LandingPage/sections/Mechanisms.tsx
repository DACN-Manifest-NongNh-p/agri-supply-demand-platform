// The three ways to trade, one tab each. The address holds the open tab, so a link can open any of them.
import type { ComponentType } from "react";
import { Check } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSite } from "@/lib/site";
import { AuctionDemo, MatchingDemo, ProcurementDemo } from "./Demos";
import { LandingSection } from "./Section";
import { mechanismOf, type MechanismId } from "./mechanismHash";
import { t } from "@/i18n";

type Mechanism = { id: MechanismId; label: string; title: string; intro: string; points: string[]; Demo: ComponentType };

const mechanisms = (cutoffMinutes: number): Mechanism[] => [
  {
    id: "order-matching",
    label: t("landing.mechanisms.matching"),
    title: t("landing.showcase.buySellMarketPriceThreeTimes"),
    intro: t("landing.showcase.buyersPlaceBuyOrdersMaximumPrice"),
    points: [
      t("landing.mechanisms.sessions", { minutes: cutoffMinutes }),
      t("landing.showcase.oneClearingPricePerProductGrade"),
      t("landing.showcase.priceFirstTimePartialFillsSeveral"),
      t("landing.showcase.limitPriceStaysPrivateOnlyClearing"),
    ],
    Demo: MatchingDemo,
  },
  {
    id: "procurement",
    label: t("landing.mechanisms.procurement"),
    title: t("landing.showcase.tellSuppliersNeedPickBestOffer"),
    intro: t("landing.showcase.buyerPublishesDemandDeadlineVerifiedSuppliers"),
    points: [
      t("landing.showcase.deadlineSupplierScopeWeightedCriteriaSet"),
      t("landing.showcase.proposalsCloseAutomaticallySuppliersNeverSee"),
      t("landing.showcase.sideSideComparisonScoresAdviceNot"),
      t("landing.showcase.negotiatePerProposalEachAwardedSupplier"),
    ],
    Demo: ProcurementDemo,
  },
  {
    id: "auction",
    label: t("landing.mechanisms.auction"),
    title: t("landing.showcase.bidSuppliersHarvest"),
    intro: t("landing.showcase.supplierOpensAuctionPublishedLotStarting"),
    points: [
      t("landing.showcase.oneBidPerBuyerChangeableWithdrawable"),
      t("landing.showcase.quantityHeldAuctionNeverSoldTwice"),
      t("landing.showcase.supplierMaySplitLotAcrossSeveral"),
      t("landing.showcase.chosenBuyerConfirmsWithinDeadline"),
    ],
    Demo: AuctionDemo,
  },
];

export function MechanismsSection() {
  const { hash } = useLocation();
  const navigate = useNavigate();
  const { rules } = useSite();
  const cutoff = rules.find((rule) => rule.key === "sessionCutoffMinutes")?.value ?? 10;
  const items = mechanisms(cutoff);
  return (
    <LandingSection id="mechanisms" eyebrow={t("landing.navigation.waysToTrade")} title={t("landing.mechanisms.title")} muted>
      <Tabs value={mechanismOf(hash) ?? "order-matching"} onValueChange={(id) => void navigate({ hash: id }, { replace: true, state: { keepScroll: true } })} className="gap-8">
        <div className="-mx-4 overflow-x-auto px-4 pb-1">
          <TabsList aria-label={t("landing.mechanisms.title")} className="bg-card ring-1 ring-border">
            {items.map(({ id, label }) => (
              <TabsTrigger key={id} value={id} className="data-active:bg-secondary">
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        {/* Only the open tab is mounted, so only its demo plays. */}
        {items.map(({ id, title, intro, points, Demo }) => (
          <TabsContent key={id} value={id} className="grid items-start gap-8 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-14">
            <div>
              <h3 className="text-2xl font-semibold text-balance">{title}</h3>
              <p className="mt-3 text-muted-foreground">{intro}</p>
              <ul className="mt-6 grid gap-3">
                {points.map((point) => (
                  <li key={point} className="flex gap-3">
                    <Check aria-hidden="true" className="mt-0.5 size-4.5 shrink-0 text-primary" /> {point}
                  </li>
                ))}
              </ul>
            </div>
            <div className="min-w-0">
              <Demo />
            </div>
          </TabsContent>
        ))}
      </Tabs>
    </LandingSection>
  );
}
