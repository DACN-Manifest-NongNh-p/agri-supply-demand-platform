// "Farmora in 30 seconds": what the site is, who uses it, and one whole deal shown on both screens.
import { ArrowRight, Check, Handshake, CheckCircle2, Clock, PackagePlus, ShoppingCart, Sprout, Store, Truck } from "lucide-react";
import { DemoPlayer, Typed, type DemoStep } from "./DemoPlayer";
import { Eyebrow, Reveal } from "./Reveal";
import { ACCENT, focus } from "./demoFocus";
import "../styles/Overview.css";
import { t, translated } from "@/i18n";

const STEPS: DemoStep[] = translated(() => [
  { title: t("landing.overview.supplierLists"), ms: 2800, caption: t("landing.overview.cooperativePublishesHarvested3000KgMango"), cursor: [22, 46], click: true },
  { title: t("landing.overview.buyerOrders"), ms: 2600, caption: t("landing.overview.supermarketBuyerOrders1500KgSets"), cursor: [78, 46], click: true },
  { title: t("landing.overview.fairPrice"), ms: 2600, caption: t("landing.overview.farmoraMatchesFairMarketPrice"), cursor: [50, 40] },
  { title: t("landing.common.bothConfirm"), ms: 2400, caption: t("landing.overview.bothSidesConfirmDealDone"), cursor: [78, 78], click: true },
  { title: t("common.delivered"), ms: 3000, caption: t("landing.overview.goodsShippedTrackedSupermarketsDoor"), cursor: [50, 82] },
]);

const on = (step: number, from: number) => step >= from;

export function OverviewDemo() {
  return (
    <DemoPlayer
      name={t("landing.overview.oneDealStartFinish")}
      icon={Handshake}
      accent={ACCENT.overview}
      label={t("landing.overview.demoOneDealHarvestDelivery")}
      url="/"
      steps={STEPS}
      render={(s) => (
        <div className="ov-screen">
          <div className={focus(s === 0, "dm-card ov-side")}>
            <p className="dm-kicker">
              <Sprout size={12} /> {t("landing.overview.supplierThuanNamCooperative")}
            </p>
            <div className="dm-field">
              <small>{t("common.newSupplyLot")}</small>
              <div className="dm-input">
                <Typed text={t("landing.overview.mango3000KgGrade")} active={s === 0} done={s > 0} />
              </div>
            </div>
            <span className={s === 0 ? "dm-btn dm-btn--primary is-pressed" : "dm-btn dm-btn--primary"}>
              <PackagePlus size={14} /> {on(s, 1) ? t("common.published") : t("common.publishLot")}
            </span>
            {on(s, 3) && (
              <span className="dm-pill dm-pill--good dm-pop">
                <CheckCircle2 size={14} /> {t("landing.overview.saleConfirmed")}
              </span>
            )}
          </div>

          <div className="ov-middle">
            <span className={on(s, 2) ? "ov-hub is-on" : "ov-hub"}>{t("common.farmora")}</span>
            {on(s, 2) && (
              <span className="ov-price dm-pop dm-focus">
                {t("landing.common.quantity1500Kg")}
                <b>{t("landing.common.price31800PerKg")}</b>
              </span>
            )}
          </div>

          <div className={focus(s === 1 || s === 3, "dm-card ov-side")}>
            <p className="dm-kicker">
              <Store size={12} /> {t("landing.overview.buyerGreenBasketSupermarkets")}
            </p>
            {on(s, 1) && (
              <div className="ov-lot dm-pop">
                <span>{t("landing.overview.mangoGradeA")}</span>
                <b>{t("landing.overview.quantity3000KgAvailable")}</b>
              </div>
            )}
            <div className="dm-field">
              <small>{t("common.buyOrder")}</small>
              <div className="dm-input">
                <Typed text={t("landing.overview.quantity1500KgMost33000PerKg")} active={s === 1} done={s > 1} />
              </div>
            </div>
            {on(s, 3) ? (
              <span className="dm-pill dm-pill--good dm-pop">
                <CheckCircle2 size={14} /> {t("landing.overview.purchaseConfirmed")}
              </span>
            ) : (
              <span className={s === 1 ? "dm-btn dm-btn--primary is-pressed" : "dm-btn dm-btn--primary"}>
                <ShoppingCart size={14} /> {on(s, 2) ? t("common.confirm") : t("landing.overview.placeOrder")}
              </span>
            )}
          </div>

          <div className={focus(s === 4, "ov-road")}>
            {s === 4 ? (
              <div className="dm-route">
                <span className="dm-route-end">{t("landing.overview.binhThuanFarm")}</span>
                <span className="dm-road">
                  <span className="dm-truck">
                    <Truck size={18} />
                  </span>
                </span>
                <span className="dm-route-end">{t("landing.overview.supermarketHcmc")}</span>
              </div>
            ) : (
              <p className="dm-muted ov-wait">
                <Clock size={13} /> {on(s, 3) ? t("landing.overview.shipmentBeingArranged") : t("landing.overview.deliveryStartsOnceBothSidesConfirm")}
              </p>
            )}
          </div>
        </div>
      )}
    />
  );
}

const ROLES = translated(() => [
  {
    icon: Sprout,
    title: t("landing.overview.ifYouSell"),
    who: t("landing.overview.farmsCooperativesGrowersGroups"),
    items: [t("landing.overview.publishProduceGradeCertificates"), t("landing.overview.sellMarketPriceThreeTimesDay"), t("landing.overview.answerBuyersPostNeed"), t("landing.overview.auctionHarvestBestBuyers")],
  },
  {
    icon: Store,
    title: t("landing.overview.ifYouBuy"),
    who: t("landing.overview.supermarketsWholesalersProcessorsExporters"),
    items: [t("landing.overview.orderPriceChooseGetMatchedAutomatically"), t("landing.overview.askSuppliersOffersPickBest"), t("landing.overview.bidSuppliersHarvest"), t("landing.overview.followEveryDealThroughContractDelivery")],
  },
]);

export function Overview() {
  return (
    <section id="what" className="overview-section">
      <div className="overview-grid">
        <Reveal className="overview-copy">
          <Eyebrow>{t("landing.overview.farmoraIn30Seconds")}</Eyebrow>
          <h2 className="editorial overview-title">{t("landing.overview.onlineMarketWhereFarmsSellProduce")}</h2>
          <p className="overview-intro">
            {t("landing.overview.suppliersListHarvestedBuyersOrderNeed")}
          </p>
          <div className="overview-roles">
            {ROLES.map((role) => (
              <div key={role.title} className="overview-role">
                <p className="overview-role-head">
                  <role.icon size={18} /> <strong>{role.title}</strong>
                </p>
                <small>{role.who}</small>
                <ul>
                  {role.items.map((item) => (
                    <li key={item}>
                      <Check size={14} /> {item}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <a href="#how-it-works" className="overview-link">
            {t("landing.overview.seeTheSteps")} <ArrowRight size={14} />
          </a>
        </Reveal>
        <Reveal delay={120} className="overview-demo">
          <OverviewDemo />
        </Reveal>
      </div>
    </section>
  );
}
