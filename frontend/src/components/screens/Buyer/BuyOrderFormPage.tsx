// B3.3.1: place a buy order, or change one that is not locked for a session. A four-step form that
// explains how every choice affects matching, with a live plain-language summary on the side.
// Every field still comes from the Farmora catalogs so the engine can compare it (§7.5.1).
import { useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, CalendarClock, Check, Info, TriangleAlert } from "lucide-react";
import { useNow } from "@/components/orders/useNow";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { CERTIFICATIONS, GRADE_LABEL, GRADES, SESSION_TYPE_LABEL, varietiesOf, zoneForProvince, zoneLabel, ZONES } from "./model/catalog";
import { compatibleLots, orderLocked, placeBuyOrder, upcomingSlot, updateBuyOrder, useBuyerData } from "./model/store";
import { addedAddressId, addWarehousePath, dropDraft, keepDraft, keptDraft } from "./model/formDraft";
import { addDays, formatDate, formatDateRange, formatTime, todayIso } from "./model/time";
import type { QualityGrade, TimeInForce } from "./model/types";
import { validateBuyOrder, type BuyOrderDraft, type Errors } from "./model/validation";
import { latestPrices } from "./model/prices";
import { formatAddress } from "./data/mockBuyer";
import { AddressPicker } from "./ui/AddressPicker";
import { ProductPicker } from "./sections/ProductPicker";
import { FormError, GateNote, PageHead } from "./ui/parts";
import { kg, perKg, useVerified, vnd } from "./ui/format";
import { dataLabel, LOCALE, t, translated } from "@/i18n";

const STEPS: { title: string; hint: string; fields: (keyof BuyOrderDraft)[] }[] = translated(() => [
  { title: t("common.product"), hint: t("buyer.buyOrderForm.wantBuy"), fields: ["crop", "variety"] },
  { title: t("buyer.buyOrderForm.quantityPrice"), hint: t("buyer.buyOrderForm.howMuchMostPay"), fields: ["requested", "maxPrice"] },
  { title: t("common.delivery"), hint: t("buyer.buyOrderForm.whereWhenReceive"), fields: ["deliveryLocation", "zone", "deliveryStart", "deliveryEnd"] },
  { title: t("common.review"), hint: t("buyer.buyOrderForm.howLongStaysPlace"), fields: ["validUntil"] },
]);

const GRADE_HELP: Record<QualityGrade, string> = translated(() => ({
  A: t("buyer.buyOrderForm.topQualityFewerLotsUsuallyHigher"),
  B: t("buyer.buyOrderForm.standardRetailShelvesMostLotsB"),
  C: t("buyer.buyOrderForm.fineProcessingJuiceCateringWidestChoice"),
}));

const QUANTITY_CHIPS = [500, 1000, 2000, 5000];

function Hint({ children }: { children: ReactNode }) {
  return (
    <p className="bw-hint">
      <Info size={14} aria-hidden="true" /> <span>{children}</span>
    </p>
  );
}

function Missing({ children }: { children: ReactNode }) {
  return <em className="bw-missing">{children}</em>;
}

export default function BuyOrderFormPage() {
  const { code } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const path = location.pathname + location.search;
  const data = useBuyerData();
  const verified = useVerified();
  const now = useNow(5000);
  const editing = code ? data.buyOrders.find((item) => item.code === code) : undefined;
  const home = data.addresses[0];

  const [kept] = useState(() => keptDraft<{ draft: BuyOrderDraft; step: number; reached: number }>(path, location.state));
  const [draft, setDraft] = useState<BuyOrderDraft>(() => {
    const added = data.addresses.find((item) => item.id === addedAddressId(location.state));
    if (kept) return added ? { ...kept.draft, deliveryLocation: formatAddress(added), zone: zoneForProvince(added.province) ?? "" } : kept.draft;
    return editing
      ? {
          crop: editing.crop,
          variety: editing.variety,
          grade: editing.grade,
          requested: editing.requested,
          unit: "kg",
          maxPrice: editing.maxPrice,
          qualityRequirements: editing.qualityRequirements,
          certifications: editing.certifications,
          deliveryLocation: editing.deliveryLocation,
          zone: editing.zone,
          deliveryStart: editing.deliveryStart,
          deliveryEnd: editing.deliveryEnd,
          deliveryConditions: editing.deliveryConditions,
          additionalConditions: editing.additionalConditions,
          timeInForce: editing.timeInForce,
          validUntil: editing.validUntil,
        }
      : {
          crop: params.get("crop") ?? "",
          variety: params.get("variety") ?? undefined,
          grade: (params.get("grade") as QualityGrade) ?? "B",
          requested: Number(params.get("qty")) || 0,
          unit: "kg",
          maxPrice: Number(params.get("price")) || 0,
          certifications: [],
          deliveryLocation: home ? formatAddress(home) : "",
          zone: (home && zoneForProvince(home.province)) ?? "",
          deliveryStart: addDays(todayIso(), 1),
          deliveryEnd: addDays(todayIso(), 3),
          timeInForce: "DAY",
        };
  });
  const [step, setStep] = useState(kept?.step ?? 0);
  const [reached, setReached] = useState(kept?.reached ?? (editing ? STEPS.length - 1 : 0));
  const [errors, setErrors] = useState<Errors>({});
  const [showZone, setShowZone] = useState(false);

  if (code && !editing) {
    return (
      <main className="ph-main">
        <Link to="/buyer/orders" className="ph-back">
          <ArrowLeft size={16} /> {t("common.buyOrders")}
        </Link>
        <p className="ph-empty">{t("buyer.buyOrderForm.buyOrderNotFound", { code })}</p>
      </main>
    );
  }

  const set = <K extends keyof BuyOrderDraft>(key: K, value: BuyOrderDraft[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setErrors((current) => (current[key as string] ? { ...current, [key]: "" } : current));
  };
  const filled = editing ? editing.requested - editing.remaining : 0;
  const slot = upcomingSlot(now, data);
  const locked = editing ? orderLocked(editing, now) : false;
  const prices = latestPrices(data.prices);
  const marketPrice = prices.find((price) => price.crop === draft.crop && price.grade === draft.grade && price.zone === draft.zone)?.price ?? prices.find((price) => price.crop === draft.crop)?.price;
  const lotsFor = (change: Partial<BuyOrderDraft>) => (draft.crop || change.crop ? compatibleLots({ ...draft, ...change }) : []);
  const lots = lotsFor({});
  const supply = lots.reduce((sum, lot) => sum + lot.available, 0);
  const address = data.addresses.find((item) => formatAddress(item) === draft.deliveryLocation);
  const belowMarket = marketPrice !== undefined && draft.maxPrice > 0 && draft.maxPrice < marketPrice * 0.97;

  /** Errors of the fields of one step only, so the buyer is not told about steps still ahead. */
  const stepErrors = (index: number) => {
    const all = validateBuyOrder(draft, filled);
    return Object.fromEntries(Object.entries(all).filter(([field]) => STEPS[index].fields.includes(field as keyof BuyOrderDraft)));
  };

  const goTo = (target: number) => {
    if (target > step) {
      for (let index = step; index < target; index += 1) {
        const found = stepErrors(index);
        if (Object.keys(found).length) {
          setStep(index);
          setErrors(found);
          return;
        }
      }
    }
    setErrors({});
    setStep(target);
    setReached((current) => Math.max(current, target));
  };

  const submit = () => {
    const result = editing ? updateBuyOrder(editing.code, draft) : placeBuyOrder(draft);
    if (!result.ok) {
      const first = STEPS.findIndex((item) => item.fields.some((field) => result.errors[field]));
      if (first >= 0 && first !== step) setStep(first);
      setErrors(result.errors);
      return;
    }
    dropDraft(path);
    navigate(`/buyer/orders/${editing ? editing.code : result.value}`);
  };

  return (
    <main className="ph-main bf-page">
      <Link to={editing ? `/buyer/orders/${editing.code}` : "/buyer/orders"} className="ph-back">
        <ArrowLeft size={16} /> {editing ? editing.code : t("common.buyOrders")}
      </Link>
      <PageHead
        eyebrow={editing ? t("buyer.buyOrderForm.changeCode", { code: editing.code }) : t("common.buyOrder")}
        title={editing ? t("buyer.buyOrderForm.changeYourBuyOrder") : t("buyer.buyOrderForm.doWantBuy")}
        summary={t("buyer.buyOrderForm.fourShortSteps")}
      />

      <ol className="bw-steps" aria-label={t("common.steps")}>
        {STEPS.map((item, index) => (
          <li key={item.title} className={index === step ? "is-now" : index < step || index <= reached ? "is-done" : undefined}>
            <button type="button" onClick={() => goTo(index)} disabled={index > reached + 1 && !editing}>
              <span className="bw-step-n">{index < step ? <Check size={14} /> : index + 1}</span>
              <span>
                <strong>{item.title}</strong>
                <small>{item.hint}</small>
              </span>
            </button>
          </li>
        ))}
      </ol>

      <div className="bf-columns">
        <form
          className="ph-card bw-card"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            if (step < STEPS.length - 1) goTo(step + 1);
            else submit();
          }}
        >
          {step === 0 && (
            <>
              <section className="bw-block">
                <h2>{t("common.product")}</h2>
                <ProductPicker
                  value={draft.crop}
                  usual={data.profile.procurementCategories}
                  stats={(name) => ({ lots: lotsFor({ crop: name, variety: undefined }).length, price: prices.find((item) => item.crop === name)?.price })}
                  onChange={(name) => {
                    setDraft((current) => ({ ...current, crop: name, variety: undefined }));
                    setErrors((current) => ({ ...current, crop: "" }));
                  }}
                />
                {errors.crop && <p className="bf-error">{errors.crop}</p>}
              </section>

              {draft.crop && (
                <>
                  <section className="bw-block">
                    <h3>{t("common.variety")}</h3>
                    <div className="bw-chips">
                      {[undefined, ...varietiesOf(draft.crop)].map((variety) => {
                        const count = lotsFor({ variety }).length;
                        return (
                          <button key={variety ?? "any"} type="button" className={draft.variety === variety ? "bw-chip is-on" : "bw-chip"} onClick={() => set("variety", variety)}>
                            {variety ? dataLabel(variety) : t("buyer.common.anyVariety")} <small>{count}</small>
                          </button>
                        );
                      })}
                    </div>
                    <Hint>{t("buyer.buyOrderForm.anyVarietyLetsMoreSuppliersMatch")}</Hint>
                  </section>

                  <section className="bw-block">
                    <h3>{t("buyer.buyOrderForm.minimumGrade")}</h3>
                    <div className="bw-options">
                      {GRADES.map((grade) => {
                        const count = lotsFor({ grade }).length;
                        return (
                          <button key={grade} type="button" className={draft.grade === grade ? "bw-option is-on" : "bw-option"} onClick={() => set("grade", grade)}>
                            <span className="bw-radio" aria-hidden="true" />
                            <span>
                              <strong>
                                {t("buyer.common.orBetter", { grade: GRADE_LABEL[grade] })} <small>{t("buyer.buyOrderForm.countLots", { count: count })}</small>
                              </strong>
                              <small>{GRADE_HELP[grade]}</small>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  <section className="bw-block">
                    <h3>
                      {t("buyer.buyOrderForm.certificates")} <span className="bw-optional">{t("buyer.buyOrderForm.optional")}</span>
                    </h3>
                    <div className="bw-chips">
                      {CERTIFICATIONS.map((cert) => {
                        const onIt = draft.certifications.includes(cert);
                        const next = onIt ? draft.certifications.filter((item) => item !== cert) : [...draft.certifications, cert];
                        return (
                          <button key={cert} type="button" className={onIt ? "bw-chip is-on" : "bw-chip"} onClick={() => set("certifications", next)}>
                            {onIt && <Check size={13} />} {dataLabel(cert)} <small>{lotsFor({ certifications: onIt ? draft.certifications : next }).length}</small>
                          </button>
                        );
                      })}
                    </div>
                    <Hint>{t("buyer.buyOrderForm.eachCertificateRequireLeavesOutLots")}</Hint>
                  </section>
                </>
              )}
            </>
          )}

          {step === 1 && (
            <>
              <section className="bw-block">
                <h2>{t("buyer.buyOrderForm.howMuch")}</h2>
                <label className="bw-big-input">
                  <input
                    type="number"
                    min={1}
                    inputMode="numeric"
                    placeholder="e.g. 2,000"
                    value={draft.requested || ""}
                    onChange={(event) => set("requested", Number(event.target.value))}
                    aria-label={t("buyer.buyOrderForm.quantityInKilograms")}
                  />
                  <span>{t("common.kg")}</span>
                </label>
                <div className="bw-chips">
                  {QUANTITY_CHIPS.map((value) => (
                    <button key={value} type="button" className={draft.requested === value ? "bw-chip is-on" : "bw-chip"} onClick={() => set("requested", value)}>
                      {kg(value)}
                    </button>
                  ))}
                </div>
                {errors.requested && <p className="bf-error">{errors.requested}</p>}
                <Hint>
                  {t("buyer.buyOrderForm.mayReceiveSeveralSuppliersParts", { supplyNote: supply > 0 ? t("buyer.buyOrderForm.matchingSupplyPublishedRightNow", { supply: kg(supply) }) : "", matchedNote: filled ? t("buyer.buyOrderForm.alreadyMatchedCannotRemoved", { filled: kg(filled) }) : "" })}
                </Hint>
              </section>

              <section className="bw-block">
                <h2>{t("buyer.buyOrderForm.mostPay")}</h2>
                <label className="bw-big-input">
                  <input
                    type="number"
                    min={1}
                    step={100}
                    inputMode="numeric"
                    placeholder={marketPrice ? `e.g. ${marketPrice.toLocaleString(LOCALE)}` : "e.g. 30,000"}
                    value={draft.maxPrice || ""}
                    onChange={(event) => set("maxPrice", Number(event.target.value))}
                    aria-label={t("buyer.buyOrderForm.maximumPriceDongPerKilogram")}
                  />
                  <span>{t("common.dongPerKg")}</span>
                </label>
                {marketPrice && (
                  <div className="bw-chips">
                    <button type="button" className={draft.maxPrice === marketPrice ? "bw-chip is-on" : "bw-chip"} onClick={() => set("maxPrice", marketPrice)}>
                      {t("buyer.buyOrderForm.marketPrice", { marketPrice: marketPrice.toLocaleString(LOCALE) })}
                    </button>
                    <button type="button" className="bw-chip" onClick={() => set("maxPrice", Math.round((marketPrice * 1.05) / 100) * 100)}>
                      {t("buyer.buyOrderForm.plus5ToMatchSooner")}
                    </button>
                  </div>
                )}
                {errors.maxPrice && <p className="bf-error">{errors.maxPrice}</p>}
                {belowMarket ? (
                  <p className="bw-warn">
                    <TriangleAlert size={15} aria-hidden="true" /> {t("buyer.buyOrderForm.belowLastMarketPriceOrderMay", { marketPrice: perKg(marketPrice!) })}
                  </p>
                ) : (
                  <Hint>{t("buyer.buyOrderForm.neverPayMoreEveryoneSessionPays")}</Hint>
                )}
                {editing && draft.maxPrice !== editing.maxPrice && <p className="bw-warn">{t("buyer.buyOrderForm.changingPricePutsOrderBehindOthers")}</p>}
              </section>
            </>
          )}

          {step === 2 && (
            <>
              <section className="bw-block">
                <h2>{t("buyer.common.deliverTo")}</h2>
                <AddressPicker
                  value={draft.deliveryLocation}
                  invalid={!!errors.deliveryLocation}
                  onChange={(address) => {
                    set("deliveryLocation", formatAddress(address));
                    set("zone", zoneForProvince(address.province) ?? "");
                  }}
                  onAdd={() => {
                    keepDraft(path, { draft, step, reached });
                    navigate(addWarehousePath(path));
                  }}
                />
                {errors.deliveryLocation && <p className="bf-error">{errors.deliveryLocation}</p>}
                {errors.zone && <p className="bf-error">{errors.zone}</p>}
                <p className="bw-zone">
                  {t("buyer.buyOrderForm.deliveryZone")} <strong>{draft.zone ? zoneLabel(draft.zone) : t("buyer.deliveryPoints.noZone")}</strong>{" "}
                  <button type="button" className="ph-link-btn" onClick={() => setShowZone(!showZone)}>
                    {showZone ? t("buyer.common.done") : t("common.change")}
                  </button>
                </p>
                {(showZone || !draft.zone) && (
                  <select value={draft.zone} onChange={(event) => set("zone", event.target.value)} className="bw-select" aria-label={t("common.deliveryZone")}>
                    {!draft.zone && <option value="">{t("common.choose")}</option>}
                    {ZONES.map((zone) => (
                      <option key={zone.code} value={zone.code}>
                        {zone.label}
                      </option>
                    ))}
                  </select>
                )}
                <Hint>{t("buyer.buyOrderForm.onlyLotsShipZoneMatchedSet")}</Hint>
              </section>

              <section className="bw-block">
                <h2>{t("buyer.buyOrderForm.whenReceive")}</h2>
                <div className="bw-chips">
                  {[
                    [t("buyer.buyOrderForm.next3Days"), 1, 3],
                    [t("buyer.common.thisWeek"), 1, 7],
                    [t("buyer.buyOrderForm.next2Weeks"), 1, 14],
                  ].map(([label, from, to]) => {
                    const start = addDays(todayIso(), from as number);
                    const end = addDays(todayIso(), to as number);
                    return (
                      <button
                        key={label}
                        type="button"
                        className={draft.deliveryStart === start && draft.deliveryEnd === end ? "bw-chip is-on" : "bw-chip"}
                        onClick={() => setDraft((current) => ({ ...current, deliveryStart: start, deliveryEnd: end }))}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
                <div className="bw-dates">
                  <label>
                    <small>{t("common.from")}</small>
                    <input type="date" min={todayIso()} value={draft.deliveryStart} onChange={(event) => set("deliveryStart", event.target.value)} />
                  </label>
                  <span aria-hidden="true">→</span>
                  <label>
                    <small>{t("common.until")}</small>
                    <input type="date" min={draft.deliveryStart || todayIso()} value={draft.deliveryEnd} onChange={(event) => set("deliveryEnd", event.target.value)} />
                  </label>
                </div>
                {(errors.deliveryStart || errors.deliveryEnd) && <p className="bf-error">{errors.deliveryStart ?? errors.deliveryEnd}</p>}
                <Hint>{t("buyer.buyOrderForm.widerWindowLetsMoreLotsMatch")}</Hint>
              </section>
            </>
          )}

          {step === 3 && (
            <>
              <section className="bw-block">
                <h2>{t("buyer.buyOrderForm.howLongShouldOrderStay")}</h2>
                <div className="bw-options bw-options--2">
                  {(["DAY", "GTC"] as TimeInForce[]).map((tif) => (
                    <button key={tif} type="button" className={draft.timeInForce === tif ? "bw-option is-on" : "bw-option"} onClick={() => set("timeInForce", tif)}>
                      <span className="bw-radio" aria-hidden="true" />
                      <span>
                        <strong>{tif === "DAY" ? t("buyer.buyOrderForm.todayOnly") : t("common.untilADate")}</strong>
                        <small>
                          {tif === "DAY"
                            ? t("buyer.buyOrderForm.joinsTodaysRemainingSessionsExpiresTonight")
                            : t("buyer.buyOrderForm.carriesOverSessionSessionUntilFilled")}
                        </small>
                      </span>
                    </button>
                  ))}
                </div>
                {draft.timeInForce === "GTC" && (
                  <label className="bw-dates">
                    <span>
                      <small>{t("common.validUntil")}</small>
                      <input type="date" min={addDays(todayIso(), 1)} value={draft.validUntil ?? ""} onChange={(event) => set("validUntil", event.target.value)} />
                    </span>
                  </label>
                )}
                {errors.validUntil && <p className="bf-error">{errors.validUntil}</p>}
              </section>

              <details className="bw-block bw-notes">
                <summary>{t("buyer.buyOrderForm.addNotesSuppliersOptional")}</summary>
                <label>
                  <small>{t("buyer.common.sizeRipenessPacking")}</small>
                  <input value={draft.qualityRequirements ?? ""} placeholder={t("buyer.buyOrderForm.eG350GUpExport")} onChange={(event) => set("qualityRequirements", event.target.value || undefined)} />
                </label>
                <label>
                  <small>{t("buyer.common.deliveryConditions")}</small>
                  <input value={draft.deliveryConditions ?? ""} placeholder={t("buyer.buyOrderForm.eGRefrigeratedTruckUnloadDock")} onChange={(event) => set("deliveryConditions", event.target.value || undefined)} />
                </label>
                <label>
                  <small>{t("buyer.buyOrderForm.anythingElse")}</small>
                  <input value={draft.additionalConditions ?? ""} onChange={(event) => set("additionalConditions", event.target.value || undefined)} />
                </label>
              </details>

              <section className="bw-block bw-confirm">
                <h2>{t("buyer.buyOrderForm.checkYourOrder")}</h2>
                <dl>
                  {[
                    [0, t("common.product"), t("buyer.buyOrderForm.orBetter", { crop: dataLabel(draft.crop), variety: draft.variety ? ` · ${dataLabel(draft.variety)}` : t("buyer.common.anyVarietySuffix"), grade: GRADE_LABEL[draft.grade], certifications: draft.certifications.length ? `, ${draft.certifications.join(" + ")}` : "" })],
                    [1, t("common.quantity"), kg(draft.requested)],
                    [1, t("buyer.buyOrderForm.mostYouPay"), t("buyer.buyOrderForm.upToInTotal", { maxPrice: perKg(draft.maxPrice), requested: vnd(draft.requested * draft.maxPrice) })],
                    [2, t("common.delivery"), `${address?.label ?? draft.deliveryLocation} · ${formatDate(draft.deliveryStart)} – ${formatDate(draft.deliveryEnd)}`],
                  ].map(([target, label, value]) => (
                    <div key={label as string}>
                      <dt>{label}</dt>
                      <dd>{value}</dd>
                      <button type="button" className="ph-link-btn" onClick={() => setStep(target as number)}>
                        {t("common.edit")}
                      </button>
                    </div>
                  ))}
                </dl>
              </section>
            </>
          )}

          {locked && <p className="bw-warn">{t("buyer.buyOrderForm.orderLockedWhileSessionRunsChanges")}</p>}
          {step === STEPS.length - 1 && <GateNote />}
          <FormError errors={errors} />

          <div className="bw-nav">
            {step > 0 ? (
              <button type="button" className="ph-btn" onClick={() => goTo(step - 1)}>
                <ArrowLeft size={15} /> {t("common.back")}
              </button>
            ) : (
              <span />
            )}
            <span className="bw-count">
              {t("buyer.buyOrderForm.stepOf", { step: step + 1, steps: STEPS.length })}
            </span>
            {step < STEPS.length - 1 ? (
              <button type="submit" className="ph-btn ph-btn--primary">
                {t("buyer.buyOrderForm.nextTitle", { title: STEPS[step + 1].title })} <ArrowRight size={15} />
              </button>
            ) : (
              <button type="submit" className="ph-btn ph-btn--primary" disabled={!verified || locked}>
                {editing ? t("common.saveChanges") : t("common.placeBuyOrder")}
              </button>
            )}
          </div>
        </form>

        <aside className="bf-col-side">
          <div className="ph-card bf-sticky bw-summary">
            <p className="ph-eyebrow">{t("buyer.buyOrderForm.yourOrder")}</p>
            <dl className="bw-receipt">
              <div>
                <dt>{t("common.product")}</dt>
                <dd>{draft.crop ? `${dataLabel(draft.crop)}${draft.variety ? ` · ${dataLabel(draft.variety)}` : ""}` : <Missing>{t("buyer.buyOrderForm.notChosen")}</Missing>}</dd>
              </div>
              <div>
                <dt>{t("common.quality")}</dt>
                <dd>{t("buyer.common.orBetter", { grade: GRADE_LABEL[draft.grade] })}</dd>
              </div>
              <div>
                <dt>{t("common.quantity")}</dt>
                <dd>{draft.requested > 0 ? t("buyer.buyOrderForm.upTo", { requested: kg(draft.requested) }) : <Missing>{t("common.notSet")}</Missing>}</dd>
              </div>
              <div>
                <dt>{t("common.maxPrice")}</dt>
                <dd>{draft.maxPrice > 0 ? perKg(draft.maxPrice) : <Missing>{t("common.notSet")}</Missing>}</dd>
              </div>
              <div>
                <dt>{t("buyer.common.deliverTo")}</dt>
                <dd>{address?.label ?? <Missing>{t("buyer.buyOrderForm.notChosen")}</Missing>}</dd>
              </div>
              <div>
                <dt>{t("common.delivery")}</dt>
                <dd>{formatDateRange(draft.deliveryStart, draft.deliveryEnd)}</dd>
              </div>
            </dl>

            <div className="bw-total">
              <span>{t("buyer.buyOrderForm.mostYouPay")}</span>
              <strong>{draft.requested > 0 && draft.maxPrice > 0 ? vnd(draft.requested * draft.maxPrice) : "—"}</strong>
            </div>
            <div className="bw-outlook">
              <span>
                <small>{t("common.onTheMarket")}</small>
                <strong>{draft.crop ? t("buyer.buyOrderForm.lotsSupply", { lots: lots.length, pluralSuffix: lots.length === 1 ? "" : "s", supply: kg(supply) }) : "—"}</strong>
              </span>
              <span>
                <small>{t("buyer.buyOrderForm.lastPrice")}</small>
                <strong>{marketPrice ? perKg(marketPrice) : "—"}</strong>
              </span>
            </div>
            <p className="bw-session">
              <CalendarClock size={15} aria-hidden="true" />
              <span>
              {t("buyer.buyOrderForm.joinsThe")} <strong>{t("buyer.buyOrderForm.sessionAt", { sessionType: SESSION_TYPE_LABEL[slot.type].toLowerCase(), scheduled: formatTime(slot.scheduled) })}</strong>
              {t("buyer.buyOrderForm.ordersCloseAt", { day: slot.date !== todayIso() ? t("common.tomorrowSuffix") : "", cutoff: formatTime(slot.cutoff) })}
              </span>
            </p>
          </div>
        </aside>
      </div>
    </main>
  );
}
