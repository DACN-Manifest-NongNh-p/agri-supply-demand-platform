// One section per part of the Farmora flow, each with its short demo next to the explanation.
import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { Eyebrow, Reveal } from "./Reveal";
import { AuctionDemo, MatchingDemo, ProcurementDemo, TransactionDemo, VerifyDemo } from "./Demos";
import "../styles/Showcase.css";
import { t } from "@/i18n";

function Showcase({
  id,
  eyebrow,
  badge,
  title,
  intro,
  points,
  demo,
  reverse,
  tone = "light",
}: {
  id: string;
  eyebrow: string;
  badge?: string;
  title: string;
  intro: string;
  points: string[];
  demo: ReactNode;
  reverse?: boolean;
  tone?: "light" | "tint" | "dark";
}) {
  return (
    <section id={id} className={`showcase showcase--${tone}`}>
      <div className={reverse ? "showcase-grid showcase-grid--reverse" : "showcase-grid"}>
        <Reveal className="showcase-copy">
          <Eyebrow>{eyebrow}</Eyebrow>
          {badge && <span className="showcase-badge">{badge}</span>}
          <h2 className="editorial showcase-title">{title}</h2>
          <p className="showcase-intro">{intro}</p>
          <ul className="showcase-points">
            {points.map((point) => (
              <li key={point}>
                <Check size={16} aria-hidden="true" />
                {point}
              </li>
            ))}
          </ul>
        </Reveal>
        <Reveal delay={120} className="showcase-demo">
          {demo}
        </Reveal>
      </div>
    </section>
  );
}

export function VerificationSection() {
  return (
    <Showcase
      id="verification"
      eyebrow={t("landing.showcase.trustedParties")}
      title={t("landing.showcase.onlyRealVerifiedBusinessesTrade")}
      intro={t("landing.showcase.buyersSuppliersLookAroundDayOne")}
      points={[
        t("landing.showcase.businessDetailsRegisteredAddressRepresentative"),
        t("landing.showcase.registrationCertificateNeededLetterAuthorisation"),
        t("landing.showcase.coordinatorChecksBusinessFirstRepresentative"),
        t("landing.showcase.changingLegalDetailsSendsProfileBack"),
      ]}
      demo={<VerifyDemo />}
    />
  );
}

export function MatchingSection() {
  return (
    <Showcase
      id="order-matching"
      eyebrow={t("common.orderMatching")}
      badge={t("landing.showcase.mainChannel")}
      title={t("landing.showcase.buySellMarketPriceThreeTimes")}
      intro={t("landing.showcase.buyersPlaceBuyOrdersMaximumPrice")}
      points={[
        t("landing.showcase.sessions0800110014"),
        t("landing.showcase.oneClearingPricePerProductGrade"),
        t("landing.showcase.priceFirstTimePartialFillsSeveral"),
        t("landing.showcase.limitPriceStaysPrivateOnlyClearing"),
      ]}
      demo={<MatchingDemo />}
      reverse
      tone="tint"
    />
  );
}

export function ProcurementSection() {
  return (
    <Showcase
      id="procurement"
      eyebrow={t("common.procurement")}
      title={t("landing.showcase.tellSuppliersNeedPickBestOffer")}
      intro={t("landing.showcase.buyerPublishesDemandDeadlineVerifiedSuppliers")}
      points={[
        t("landing.showcase.deadlineSupplierScopeWeightedCriteriaSet"),
        t("landing.showcase.proposalsCloseAutomaticallySuppliersNeverSee"),
        t("landing.showcase.sideSideComparisonScoresAdviceNot"),
        t("landing.showcase.negotiatePerProposalEachAwardedSupplier"),
      ]}
      demo={<ProcurementDemo />}
    />
  );
}

export function AuctionSection() {
  return (
    <Showcase
      id="auction"
      eyebrow={t("common.auctions")}
      title={t("landing.showcase.bidSuppliersHarvest")}
      intro={t("landing.showcase.supplierOpensAuctionPublishedLotStarting")}
      points={[
        t("landing.showcase.oneBidPerBuyerChangeableWithdrawable"),
        t("landing.showcase.quantityHeldAuctionNeverSoldTwice"),
        t("landing.showcase.supplierMaySplitLotAcrossSeveral"),
        t("landing.showcase.chosenBuyerConfirmsWithinDeadline"),
      ]}
      demo={<AuctionDemo />}
      reverse
      tone="tint"
    />
  );
}

export function TransactionSection() {
  return (
    <Showcase
      id="transactions"
      eyebrow={t("landing.showcase.fromDealToDelivery")}
      title={t("landing.showcase.followEveryDealUntilGoodsArrive")}
      intro={t("landing.showcase.whateverChannelResultBothSidesConfirmed")}
      points={[
        t("landing.showcase.quantityPriceQualityDeliveryTermsFixed"),
        t("landing.showcase.termSheetContractFollowTransaction"),
        t("landing.showcase.shipmentsTrackedBuyersReceivingDockProof"),
        t("landing.showcase.farmoraRecordsTradePaymentSettledUnder"),
      ]}
      demo={<TransactionDemo />}
      tone="dark"
    />
  );
}
