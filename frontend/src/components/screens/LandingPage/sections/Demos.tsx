// The five demos on the landing page, one per part of the Farmora flow. Every figure is example data
// and every step follows the BRDs: verification gate, sealed limit prices, both sides confirm, no
// payment on the platform. Each demo has its own accent, each step its own name and spotlight.
import { Check, CheckCircle2, Clock, FileText, Gavel, ListOrdered, Lock, Megaphone, ShieldCheck, Truck, Upload } from "lucide-react";
import { Countdown, DemoPlayer, Typed, type DemoStep } from "./DemoPlayer";
import { ACCENT, focus } from "./demoFocus";
import { t } from "@/i18n";

const on = (step: number, from: number) => step >= from;

// ── 1. Verification (B0) ───────────────────────────────────────────────────

const VERIFY: DemoStep[] = [
  { title: t("landing.demos.businessDetails"), ms: 2800, caption: t("landing.demos.buyerDeclaresBusinessBehindAccount"), cursor: [46, 30] },
  { title: t("landing.demos.uploadDocument"), ms: 2400, caption: t("landing.demos.uploadsBusinessRegistrationCertificate"), cursor: [30, 62], click: true },
  { title: t("common.submit"), ms: 2000, caption: t("landing.demos.submitsProfileReview"), cursor: [80, 86], click: true },
  { title: t("common.coordinatorReview"), ms: 2800, caption: t("landing.demos.farmoraCoordinatorChecksBusinessRepresentative"), cursor: [86, 50] },
  { title: t("common.verified"), ms: 2800, caption: t("landing.demos.verifiedPublishingBiddingOrderingConfirmingUnlocked"), cursor: [70, 22] },
];

export function VerifyDemo() {
  return (
    <DemoPlayer
      name={t("common.verification")}
      icon={ShieldCheck}
      accent={ACCENT.verify}
      label={t("landing.demos.demoVerifyingBuyerBusiness")}
      url="/buyer/company"
      steps={VERIFY}
      render={(s) => (
        <div className="dm-split">
          <div className="dm-card dm-grow">
            <p className="dm-kicker">{t("landing.demos.aBusiness")}</p>
            <div className="dm-field">
              <small>{t("common.businessName")}</small>
              <div className={focus(s === 0, "dm-input")}>
                <Typed text={t("landing.demos.greenBasketSupermarkets")} active={s === 0} done={s > 0} />
              </div>
            </div>
            <div className="dm-row2">
              <div className="dm-field">
                <small>{t("common.type")}</small>
                <div className="dm-input">{t("common.retailer")}</div>
              </div>
              <div className="dm-field">
                <small>{t("common.taxCode")}</small>
                <div className="dm-input">0314552908</div>
              </div>
            </div>
            <p className="dm-kicker">{t("landing.demos.eDocuments")}</p>
            {on(s, 1) ? (
              <div className={focus(s === 1, "dm-file is-in")}>
                <FileText size={14} /> {t("landing.demos.businessRegistrationPdf")} <Check size={14} className="dm-ok" />
              </div>
            ) : (
              <div className="dm-upload">
                <Upload size={14} /> {t("common.uploadFile")}
              </div>
            )}
            <div className="dm-actions">
              <span className={focus(s === 2, s === 2 ? "dm-btn dm-btn--primary is-pressed" : "dm-btn dm-btn--primary")}>{on(s, 2) ? t("common.submitted") : t("common.submitForVerification")}</span>
            </div>
          </div>
          <div className={focus(s === 3, "dm-card dm-side")}>
            <p className="dm-kicker">{t("common.status")}</p>
            <ol className="dm-steps">
              <li className={on(s, 2) ? "is-done" : "is-now"}>{t("landing.demos.profile")}</li>
              <li className={on(s, 3) ? "is-done" : on(s, 2) ? "is-now" : ""}>{t("common.submitted")}</li>
              <li className={on(s, 4) ? "is-done" : on(s, 3) ? "is-now" : ""}>{t("landing.demos.businessChecked")}</li>
              <li className={on(s, 4) ? "is-done" : ""}>{t("landing.demos.representativeChecked")}</li>
            </ol>
            {on(s, 4) ? (
              <span className={focus(true, "dm-pill dm-pill--good dm-pop dm-pill--big")}>
                <ShieldCheck size={16} /> {t("common.verifiedBuyer")}
              </span>
            ) : (
              <span className="dm-pill dm-pill--warn">
                <Lock size={13} /> {t("landing.demos.tradingLocked")}
              </span>
            )}
          </div>
        </div>
      )}
    />
  );
}

// ── 2. Order matching (B3.3) ───────────────────────────────────────────────

const MATCHING: DemoStep[] = [
  { title: t("common.quantity"), ms: 2800, caption: t("landing.demos.buyerPlacesBuyOrderProductMinimum"), cursor: [30, 42] },
  { title: t("common.maxPrice"), ms: 2400, caption: t("landing.demos.highestPriceAcceptNobodyElseSees"), cursor: [30, 62] },
  { title: t("landing.demos.joinTheBook"), ms: 2200, caption: t("landing.demos.orderJoinsBookNextSession11"), cursor: [26, 84], click: true },
  { title: t("landing.demos.sessionMatch"), ms: 3200, caption: t("landing.demos.engineSetsClearingPrice"), cursor: [74, 40] },
  { title: t("common.matchResult"), ms: 2600, caption: t("landing.demos.matchResult1500Kg31800Per"), cursor: [74, 60] },
  { title: t("landing.common.bothConfirm"), ms: 2600, caption: t("landing.demos.bothSidesConfirmTransactionCreated"), cursor: [86, 86], click: true },
];

const BOOK = [
  { side: t("common.buy"), who: t("common.you"), qty: t("landing.demos.quantity2000Kg"), price: "33,000", mine: true },
  { side: t("common.buy"), who: t("common.buyer"), qty: t("landing.demos.quantity800Kg"), price: "•••" },
  { side: t("landing.demos.sell"), who: t("common.supplier"), qty: t("landing.common.quantity1500Kg"), price: "•••" },
  { side: t("landing.demos.sell"), who: t("common.supplier"), qty: t("landing.demos.quantity900Kg"), price: "•••" },
];

export function MatchingDemo() {
  return (
    <DemoPlayer
      name={t("common.orderMatching")}
      icon={ListOrdered}
      accent={ACCENT.matching}
      label={t("landing.demos.demoBuyOrderMatchedSession")}
      url="/buyer/orders/new"
      steps={MATCHING}
      render={(s) => (
        <div className="dm-split">
          <div className="dm-card dm-grow">
            <p className="dm-kicker">{t("common.buyOrder")}</p>
            <div className="dm-row2">
              <div className="dm-field">
                <small>{t("common.product")}</small>
                <div className="dm-input">{t("landing.demos.mangoGradeB")}</div>
              </div>
              <div className="dm-field">
                <small>{t("landing.demos.valid")}</small>
                <div className="dm-input">{t("landing.demos.dayOrder")}</div>
              </div>
            </div>
            <div className="dm-field">
              <small>{t("common.quantity")}</small>
              <div className={focus(s === 0, "dm-input")}>
                <Typed text={t("landing.demos.quantity2000Kg")} active={s === 0} done={s > 0} />
              </div>
            </div>
            <div className="dm-field">
              <small>{t("common.maximumPrice")}</small>
              <div className={focus(s === 1, "dm-input")}>
                <Typed text={t("landing.demos.price33000PerKg")} active={s === 1} done={s > 1} />
              </div>
            </div>
            <div className="dm-actions">
              <span className={focus(s === 2, s === 2 ? "dm-btn dm-btn--primary is-pressed" : "dm-btn dm-btn--primary")}>{on(s, 2) ? t("landing.demos.placedBo1042") : t("common.placeBuyOrder")}</span>
            </div>
          </div>

          <div className="dm-card dm-side">
            {s < 4 ? (
              <>
                <p className="dm-kicker">
                  <Clock size={12} /> {s < 3 ? t("landing.demos.orderBookNextSession1100") : t("landing.demos.at1100SessionMatching")}
                </p>
                <ul className="dm-book">
                  {BOOK.map((row, index) => (
                    <li
                      key={index}
                      className={[row.mine && on(s, 2) ? "is-mine" : "", row.mine && !on(s, 2) ? "is-hidden" : "", s === 3 && index !== 1 && index !== 3 ? "is-hit" : "", row.mine && s === 2 ? "dm-focus" : ""].join(" ")}
                    >
                      <span className={row.side === "Buy" ? "dm-tag dm-tag--buy" : "dm-tag dm-tag--sell"}>{row.side}</span>
                      <span>{row.who}</span>
                      <span>{row.qty}</span>
                      <b>{row.price}</b>
                    </li>
                  ))}
                </ul>
                {s === 3 && (
                  <div className="dm-clear dm-pop dm-focus">
                    <small>{t("common.clearingPrice")}</small>
                    <strong>{t("landing.common.price31800PerKg")}</strong>
                    <small>{t("landing.demos.mangoGradeBHcmc")}</small>
                  </div>
                )}
              </>
            ) : (
              <div className={focus(s === 4, "dm-match dm-pop")}>
                <p className="dm-kicker">{t("landing.demos.matchResultMr8840")}</p>
                <strong className="dm-big">{t("landing.demos.quantity1500Kg31800PerKg")}</strong>
                <p className="dm-muted">{t("landing.demos.thuanNamMangoGrowersLotSl")}</p>
                <ul className="dm-confirm">
                  <li className={on(s, 5) ? "is-yes" : ""}>
                    <CheckCircle2 size={14} /> {t("landing.demos.youStatus", { status: on(s, 5) ? t("common.confirmedInline") : t("landing.demos.notYet") })}
                  </li>
                  <li className="is-yes">
                    <CheckCircle2 size={14} /> {t("common.supplierConfirmed")}
                  </li>
                </ul>
                {on(s, 5) ? (
                  <span className="dm-pill dm-pill--good dm-pop dm-focus">{t("landing.demos.transactionTx3014Created")}</span>
                ) : (
                  <span className="dm-actions">
                    <span className="dm-btn">{t("common.reject")}</span>
                    <span className="dm-btn dm-btn--primary">{t("common.confirm")}</span>
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    />
  );
}

// ── 3. Buyer-led procurement (B3.1) ────────────────────────────────────────

const PROCUREMENT: DemoStep[] = [
  { title: t("common.publishDemand"), ms: 2800, caption: t("landing.demos.buyerPublishesDemandSubmissionDeadline"), cursor: [80, 20] },
  { title: t("landing.demos.proposalsArrive"), ms: 2800, caption: t("landing.demos.verifiedSuppliersSendProposalsOwnSupply"), cursor: [60, 55] },
  { title: t("landing.demos.compare"), ms: 2800, caption: t("landing.demos.deadlineSubmissionsCloseComparePriceQuality"), cursor: [86, 46] },
  { title: t("landing.demos.negotiate"), ms: 2800, caption: t("landing.demos.negotiateProposalTermsChangeOnlySupplier"), cursor: [66, 64] },
  { title: t("common.award"), ms: 2400, caption: t("landing.demos.selectOneMoreSuppliersConfirmAward"), cursor: [84, 88], click: true },
  { title: t("landing.demos.suppliersConfirm"), ms: 2600, caption: t("landing.demos.eachSupplierConfirmsOneTransactionPer"), cursor: [84, 88] },
];

const PROPOSALS = [
  { who: t("landing.demos.thuanNamMangoGrowers"), qty: t("landing.common.quantity1500Kg"), price: "38,000", quality: t("landing.demos.aVerified"), score: 86 },
  { who: t("landing.demos.greenHillsFarm"), qty: t("landing.demos.quantity1200Kg"), price: "34,500", quality: t("landing.demos.bDeclared"), score: 74 },
  { who: t("landing.demos.tanhLinhOrchard"), qty: t("landing.demos.quantity800Kg"), price: "36,000", quality: t("landing.demos.bDeclared"), score: 61 },
];

export function ProcurementDemo() {
  return (
    <DemoPlayer
      name={t("common.procurement")}
      icon={Megaphone}
      accent={ACCENT.procurement}
      label={t("landing.demos.demoDemandPublishingAward")}
      url="/buyer/demands/DM-0592"
      steps={PROCUREMENT}
      render={(s) => (
        <div className="dm-stack">
          <div className={focus(s === 0, "dm-card dm-head")}>
            <div>
              <p className="dm-kicker">{t("landing.demos.demandDm0592")}</p>
              <strong>{t("landing.demos.quantity2000KgCatHoaLocMango")}</strong>
            </div>
            {s < 2 ? (
              <span className="dm-pill dm-pill--info">
                {t("landing.demos.closesIn")} <Countdown from={7200} active={s < 2} />
              </span>
            ) : s < 5 ? (
              <span className="dm-pill dm-pill--warn">{t("common.underEvaluation")}</span>
            ) : (
              <span className="dm-pill dm-pill--good">{t("common.awarded")}</span>
            )}
          </div>

          <div className="dm-card dm-grow">
            {s === 0 && <p className="dm-muted dm-center">{t("landing.demos.publishedWaitingForProposals")}</p>}
            {s === 1 && (
              <ul className="dm-sealed">
                {PROPOSALS.map((item, index) => (
                  <li key={item.who} className="dm-slide dm-focus" style={{ animationDelay: `${index * 500}ms` }}>
                    <Lock size={13} /> {t("landing.demos.proposalFrom", { who: item.who })}
                    <span>{t("landing.demos.opensAtTheDeadline")}</span>
                  </li>
                ))}
              </ul>
            )}
            {on(s, 2) && (
              <table className={focus(s === 2, "dm-table")}>
                <thead>
                  <tr>
                    <th />
                    <th>{t("common.supplier")}</th>
                    <th>{t("landing.demos.qty")}</th>
                    <th>{t("common.dongPerKg")}</th>
                    <th>{t("common.quality")}</th>
                    <th>{t("common.score")}</th>
                  </tr>
                </thead>
                <tbody>
                  {PROPOSALS.map((item, index) => {
                    const picked = on(s, 4) && index < 2;
                    const price = index === 0 && on(s, 3) ? "37,000" : item.price;
                    return (
                      <tr key={item.who} className={picked ? "is-picked" : ""}>
                        <td>
                          <span className={picked ? "dm-check is-on" : "dm-check"}>{picked && <Check size={11} />}</span>
                        </td>
                        <td>{item.who}</td>
                        <td>{item.qty}</td>
                        <td>
                          {index === 0 && on(s, 3) && <s>38,000</s>} <b>{price}</b>
                        </td>
                        <td>{item.quality}</td>
                        <td>
                          <span className="dm-score">
                            <span style={{ width: `${item.score}%` }} />
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
            {s === 3 && (
              <div className="dm-chat dm-focus">
                <p className="dm-bubble dm-bubble--me dm-pop">{t("landing.demos.do370001500Kg")}</p>
                <p className="dm-bubble dm-pop" style={{ animationDelay: "900ms" }}>
                  {t("landing.demos.thuanNamAccepted")}
                </p>
              </div>
            )}
            {on(s, 4) && (
              <div className={focus(true, "dm-award")}>
                <span>{t("landing.demos.selectedQuantityNote")}</span>
                {s === 4 ? (
                  <span className="dm-btn dm-btn--primary is-pressed">{t("common.confirmAward")}</span>
                ) : (
                  <span className="dm-pill dm-pill--good dm-pop">
                    <CheckCircle2 size={14} /> {t("landing.demos.bothSuppliersConfirmed")}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    />
  );
}

// ── 4. Supplier-led auction (B3.2) ─────────────────────────────────────────

const AUCTION: DemoStep[] = [
  { title: t("landing.demos.auctionOpens"), ms: 2600, caption: t("landing.demos.supplierAuctionsLotStartingPriceMinimum"), cursor: [30, 30] },
  { title: t("landing.demos.placeBid"), ms: 2800, caption: t("landing.demos.buyerBidsPriceQuantityOtherBids"), cursor: [76, 40] },
  { title: t("common.updateBid"), ms: 2200, caption: t("landing.demos.bidsChangedWithdrawnUntilAuctionEnds"), cursor: [76, 70], click: true },
  { title: t("landing.demos.supplierAllocates"), ms: 3000, caption: t("landing.demos.supplierChoosesBidsAllocatesQuantityNot"), cursor: [40, 64] },
  { title: t("common.confirm"), ms: 2600, caption: t("landing.demos.buyerConfirmsAllocationTransaction"), cursor: [76, 62], click: true },
];

export function AuctionDemo() {
  return (
    <DemoPlayer
      name={t("common.auction")}
      icon={Gavel}
      accent={ACCENT.auction}
      label={t("landing.demos.demoBiddingSupplierAuction")}
      url="/buyer/auctions/AU-311"
      steps={AUCTION}
      render={(s) => (
        <div className="dm-split">
          <div className={focus(s === 0, "dm-card dm-grow")}>
            <p className="dm-kicker">{t("landing.demos.auctionAu311HoaPhatCooperative")}</p>
            <strong className="dm-big">{t("landing.demos.redFleshDragonFruit")}</strong>
            <div className="dm-facts">
              <span>
                <small>{t("common.quantity")}</small>{t("landing.common.quantity1500Kg")}
              </span>
              <span>
                <small>{t("landing.demos.startPrice")}</small>25,000 ₫
              </span>
              <span>
                <small>{t("landing.demos.minBid")}</small>{t("landing.demos.quantity200Kg")}
              </span>
            </div>
            {s < 3 ? (
              <p className="dm-pill dm-pill--info">
                {t("landing.demos.endsIn")} <Countdown from={10740} active={s < 3} />
              </p>
            ) : (
              <div className={focus(s === 3, "dm-alloc-wrap")}>
                <p className="dm-kicker">{t("landing.demos.supplierAllocates")}</p>
                <ul className="dm-alloc">
                  <li className="is-on dm-slide">
                    <span>{t("landing.demos.you27000800Kg")}</span>
                    <b>{t("landing.demos.quantity800Kg")}</b>
                  </li>
                  <li className="is-on dm-slide" style={{ animationDelay: "400ms" }}>
                    <span>{t("landing.demos.buyer262001000Kg")}</span>
                    <b>{t("landing.demos.quantity700Kg")}</b>
                  </li>
                  <li className="dm-slide" style={{ animationDelay: "800ms" }}>
                    <span>{t("landing.demos.buyer275001500Kg")}</span>
                    <b>—</b>
                  </li>
                </ul>
              </div>
            )}
          </div>

          <div className={focus(s === 1 || s === 2 || s === 4, "dm-card dm-side")}>
            <p className="dm-kicker">{s < 3 ? t("common.yourBid") : t("common.resultForYou")}</p>
            {s < 3 ? (
              <>
                <div className="dm-field">
                  <small>{t("common.price")}</small>
                  <div className="dm-input">{s === 2 ? <b className="dm-changed">{t("landing.demos.price27000PerKg")}</b> : <Typed text={t("landing.demos.price26500PerKg")} active={s === 1} done={s > 1} />}</div>
                </div>
                <div className="dm-field">
                  <small>{t("common.quantity")}</small>
                  <div className="dm-input">{on(s, 1) && t("landing.demos.quantity800Kg")}</div>
                </div>
                <span className={s === 2 ? "dm-btn dm-btn--primary is-pressed" : "dm-btn dm-btn--primary"}>{s === 2 ? t("common.updateBid") : t("common.submitBid")}</span>
                {s === 2 && <p className="dm-muted dm-pop">{t("landing.demos.value2650027000KeptHistory")}</p>}
              </>
            ) : (
              <div className="dm-pop">
                <strong className="dm-big">{t("landing.demos.quantity800Kg27000PerKg")}</strong>
                <p className="dm-muted">{t("landing.demos.confirmWithin24H")}</p>
                {s === 4 ? (
                  <span className="dm-pill dm-pill--good dm-pop">
                    <CheckCircle2 size={14} /> {t("landing.demos.confirmedTx3015")}
                  </span>
                ) : (
                  <span className="dm-actions">
                    <span className="dm-btn">{t("common.decline")}</span>
                    <span className="dm-btn dm-btn--primary">{t("common.confirm")}</span>
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    />
  );
}

// ── 5. Transaction to delivery ─────────────────────────────────────────────

const TX: DemoStep[] = [
  { title: t("common.transaction"), ms: 2400, caption: t("landing.demos.everyConfirmedResultBecomesTransactionAgreed"), cursor: [20, 70] },
  { title: t("common.termSheet"), ms: 2200, caption: t("landing.demos.termsGoTermSheet"), cursor: [38, 40] },
  { title: t("common.contract"), ms: 2200, caption: t("landing.demos.contractSignedBecomesActive"), cursor: [56, 40] },
  { title: t("common.onTheRoad"), ms: 3400, caption: t("landing.demos.shipmentTrackedBuyersDock"), cursor: [70, 72] },
  { title: t("common.delivered"), ms: 2600, caption: t("landing.demos.deliveredProofPaymentFollowsContractOutside"), cursor: [88, 40] },
];

const TX_STEPS = [t("common.confirmed"), t("common.termSheet"), t("common.contract"), t("common.onTheRoad"), t("common.delivered")];

export function TransactionDemo() {
  return (
    <DemoPlayer
      name={t("common.transaction")}
      icon={Truck}
      accent={ACCENT.transaction}
      label={t("landing.demos.demoTransactionConfirmationDelivery")}
      url="/buyer/transactions/TX-3011"
      steps={TX}
      render={(s) => (
        <div className="dm-stack">
          <div className="dm-card dm-head">
            <div>
              <p className="dm-kicker">{t("landing.demos.transactionTx3011OrderMatching")}</p>
              <strong>{t("landing.demos.quantity1000KgDaXanhPomelo34500")}</strong>
            </div>
            <span className={s === 4 ? "dm-pill dm-pill--good" : "dm-pill dm-pill--info"}>{TX_STEPS[s]}</span>
          </div>
          <div className={focus(s === 1 || s === 2, "dm-card")}>
            <ol className="dm-track">
              {TX_STEPS.map((label, index) => (
                <li key={label} className={index < s ? "is-done" : index === s ? "is-now" : ""}>
                  <i />
                  <span>{label}</span>
                </li>
              ))}
            </ol>
          </div>
          <div className={focus(s === 0 || s >= 3, "dm-card dm-grow")}>
            {s < 3 ? (
              <div className="dm-terms">
                {[
                  [t("common.quantity"), t("landing.demos.quantity1000Kg")],
                  [t("common.price"), "34,500 ₫/kg"],
                  [t("common.quality"), t("landing.demos.gradeADocumentVerified")],
                  [t("common.delivery"), t("landing.demos.greenBasketDcDistrict7")],
                ].map(([k, v]) => (
                  <span key={k}>
                    <small>{k}</small>
                    {v}
                  </span>
                ))}
              </div>
            ) : (
              <div className="dm-route">
                <span className="dm-route-end">{t("landing.demos.muongManBinhThuan")}</span>
                <span className="dm-road">
                  <span className={s === 4 ? "dm-truck is-there" : "dm-truck"}>
                    <Truck size={18} />
                  </span>
                </span>
                <span className="dm-route-end">{t("landing.demos.district7Hcmc")}</span>
                {s === 4 && <p className="dm-pill dm-pill--good dm-pop">{t("landing.demos.signedDock30542")}</p>}
              </div>
            )}
          </div>
        </div>
      )}
    />
  );
}
