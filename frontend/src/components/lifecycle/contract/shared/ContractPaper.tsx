// The contract written out as a Vietnamese sales contract: national heading, legal grounds, both parties, numbered
// articles and two signature blocks, over the Farmora mark. Side A sells, side B buys.
import type { ReactNode } from "react";
import logo from "@/assets/logo.png";
import type { Amendment, ContractParty, ContractView } from "@/lib/contract/api";
import { deliveryWindow, method, paidBy, tolerance } from "@/lib/contract/termFields";
import { dongInWords } from "@/lib/contract/words";
import { formatDateTime, formatNumber } from "@/lib/format";
import { dataLabel, LOCALE, t } from "@/i18n";
import "./contract-paper.css";

const dateParts = (value: string) => {
  const date = new Date(value);
  const two = (number: number) => String(number).padStart(2, "0");
  return { day: two(date.getDate()), month: two(date.getMonth() + 1), year: date.getFullYear() };
};

const blank = "……………………………………";
const filled = (value: string | null | undefined) => value?.trim() || blank;
const place = (address: string | null) => (address ? address.split(", ").map(dataLabel).join(", ") : blank);

function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="line">
      <span>{label}:</span>
      <span>{children}</span>
    </div>
  );
}

function Party({ title, party }: { title: string; party: ContractParty }) {
  return (
    <div className="party">
      <p className="party-name">
        {title}: {party.name}
      </p>
      <Line label={t("contract.paper.representative")}>{filled(party.representative)}</Line>
      <Line label={t("contract.paper.position")}>{filled(party.position)}</Line>
      <Line label={t("contract.paper.taxCode")}>{filled(party.taxCode)}</Line>
      <Line label={t("contract.paper.address")}>{place(party.address)}</Line>
      <Line label={t("contract.paper.phone")}>{filled(party.phone)}</Line>
      <Line label={t("contract.paper.email")}>{filled(party.email)}</Line>
    </div>
  );
}

function Article({ number, title, children }: { number: number; title: string; children: ReactNode }) {
  return (
    <section>
      <h3>
        {t("contract.paper.article", { number })}. {title}
      </h3>
      {children}
    </section>
  );
}

function Signature({ title, party }: { title: string; party: ContractParty }) {
  return (
    <div>
      <p className="nation">{title}</p>
      <p>
        <em>{t("contract.paper.signHint")}</em>
      </p>
      <div className="signature-box">
        {party.signing === "SIGNED" && party.signedAt && (
          <span className="stamp">
            {t("contract.paper.confirmedOnline")}
            <small>{party.name}</small>
            <small>{formatDateTime(party.signedAt)}</small>
          </span>
        )}
        {party.signing === "REJECTED" && <em>{t("contract.paper.turnedDown")}</em>}
      </div>
      <p>
        <strong>{filled(party.representative)}</strong>
      </p>
    </div>
  );
}

export function ContractPaper({ code, contract, amendments }: { code: string; contract: ContractView; amendments: Amendment[] }) {
  const deal = contract.transaction;
  const terms = contract.terms;
  const seller = contract.parties.find((party) => party.role === "SUPPLIER")!;
  const buyer = contract.parties.find((party) => party.role === "BUYER")!;
  const money = (value: number) => formatNumber(Math.round(value));
  const drafted = dateParts(contract.createdAt);
  const approved = [...amendments].filter((item) => item.status === "APPROVED").reverse();
  const optional = (label: string, value: string) => value?.trim() && <li>{`${label}: ${value}`}</li>;

  return (
    <article className="paper" lang={LOCALE}>
      <div className="paper-mark" aria-hidden="true">
        <img src={logo} alt="" />
      </div>
      <div className="paper-body">
        <header className="center">
          <p className="nation">{t("contract.paper.nation")}</p>
          <p>
            <span className="motto">{t("contract.paper.motto")}</span>
          </p>
          <h2>{t("contract.paper.title")}</h2>
          <p>
            <em>{t("contract.paper.number", { code: contract.code })}</em>
          </p>
        </header>

        <div className="grounds">
          <p>- {t("contract.paper.groundCivil")}</p>
          <p>- {t("contract.paper.groundCommercial")}</p>
          <p>- {t("contract.paper.groundNeed", { code })}</p>
        </div>

        <p className="justify">{t("contract.paper.today", drafted)}</p>
        <Party title={t("contract.paper.sideA")} party={seller} />
        <Party title={t("contract.paper.sideB")} party={buyer} />
        <p className="justify">{t("contract.paper.agree")}</p>

        <Article number={1} title={t("contract.paper.goods")}>
          <p className="justify">{t("contract.paper.goodsLead")}</p>
          <table>
            <thead>
              <tr>
                <th>{t("contract.paper.ordinal")}</th>
                <th>{t("contract.paper.goodsName")}</th>
                <th>{t("contract.paper.unit")}</th>
                <th>{t("common.quantity")}</th>
                <th>{t("contract.paper.unitPrice")}</th>
                <th>{t("contract.paper.lineTotal")}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="center">1</td>
                <td>
                  {dataLabel(deal.crop)} {dataLabel(deal.variety)}
                  <br />
                  <em>{t("contract.paper.lot", { code: deal.lotCode })}</em>
                </td>
                <td className="center">{t("common.kg")}</td>
                <td className="figure">{money(deal.quantity)}</td>
                <td className="figure">{money(deal.agreedPrice)}</td>
                <td className="figure">{money(deal.totalAmount)}</td>
              </tr>
              <tr>
                <td className="center" colSpan={5}>
                  <strong>{t("contract.paper.sum")}</strong>
                </td>
                <td className="figure">
                  <strong>{money(deal.totalAmount)}</strong>
                </td>
              </tr>
            </tbody>
          </table>
          {LOCALE.startsWith("vi") && (
            <p>
              <em>{t("contract.paper.inWords", { words: dongInWords(deal.totalAmount) })}</em>
            </p>
          )}
        </Article>

        <Article number={2} title={t("contract.paper.quality")}>
          <ul>
            <li>{`${t("contract.paper.qualityStandard")}: ${filled(deal.qualitySummary)}`}</li>
            <li>{`${t("common.specification")}: ${filled(terms.packaging.specification)}`}</li>
            {optional(t("common.material"), terms.packaging.material)}
            {optional(t("common.unitWeight"), terms.packaging.unitWeight)}
            {optional(t("common.labelling"), terms.packaging.labelling)}
          </ul>
        </Article>

        <Article number={3} title={t("contract.paper.storage")}>
          <ul>
            <li>{`${t("common.temperature")}: ${filled(terms.storage.temperature)}`}</li>
            {optional(t("common.humidityVentilation"), terms.storage.humidityAndVentilation)}
            {optional(t("common.preHandover"), terms.storage.preHandoverRequirement)}
          </ul>
        </Article>

        <Article number={4} title={t("contract.paper.delivery")}>
          <ul>
            <li>{`${t("contract.paper.deliveryTime")}: ${deliveryWindow(terms)}`}</li>
            <li>{`${t("common.deliveryLocation")}: ${filled(terms.transportation.deliveryLocation)}`}</li>
            <li>{`${t("contract.paper.deliveryMethod")}: ${method(terms)}`}</li>
            <li>{`${t("termSheet.transportPaidBy")}: ${paidBy(terms)}`}</li>
            {optional(t("termSheet.vehicleLoading"), terms.transportation.vehicleAndLoading)}
          </ul>
        </Article>

        <Article number={5} title={t("contract.paper.acceptance")}>
          <ul>
            <li>{`${t("common.inspection")}: ${filled(terms.inspection.method)}`}</li>
            <li>{`${t("termSheet.timingLocation")}: ${filled(terms.inspection.timingAndLocation)}`}</li>
            {optional(t("termSheet.review.evaluationNotes"), terms.inspection.evaluationNotes)}
          </ul>
          <p>{t("common.acceptanceCriteria")}:</p>
          <ol className="letters">
            {terms.acceptance.criteria.map((item) => (
              <li key={item}>{dataLabel(item)}</li>
            ))}
          </ol>
          <ul>
            <li>{`${t("common.tolerance")}: ${tolerance(terms)}`}</li>
            <li>{`${t("termSheet.review.acceptanceWindow")}: ${filled(terms.acceptance.acceptanceWindow)}`}</li>
          </ul>
        </Article>

        <Article number={6} title={t("contract.paper.rejection")}>
          <ul>
            <li>{`${t("common.conditions")}: ${filled(terms.rejection.conditions)}`}</li>
            <li>{`${t("termSheet.handling")}: ${filled(terms.rejection.handlingProcedure)}`}</li>
          </ul>
        </Article>

        <Article number={7} title={t("contract.paper.payment")}>
          <ul>
            <li>{t("contract.paper.value", { amount: money(deal.totalAmount) })}</li>
            <li>{`${t("termSheet.review.paymentMethod")}: ${filled(terms.settlement.paymentMethod)}`}</li>
          </ul>
          <table>
            <thead>
              <tr>
                <th>{t("contract.paper.instalment")}</th>
                <th>{t("contract.paper.share")}</th>
                <th>{t("contract.paper.amount")}</th>
                <th>{t("contract.paper.payWithin")}</th>
              </tr>
            </thead>
            <tbody>
              {terms.settlement.instalments.map((item, index) => (
                <tr key={`${item.label}-${index}`}>
                  <td>{item.label}</td>
                  <td className="figure">{item.percent}%</td>
                  <td className="figure">{money((deal.totalAmount * item.percent) / 100)}</td>
                  <td>{t("contract.paper.daysAfter", { days: item.dueDays })}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <ul>
            <li>{`${t("common.documents")}: ${filled(terms.settlement.requiredDocuments)}`}</li>
            <li>{t("contract.paper.paidDirectly")}</li>
          </ul>
        </Article>

        <Article number={8} title={t("contract.paper.sellerDuties")}>
          <ul>
            <li>{t("contract.paper.sellerDeliver")}</li>
            <li>{t("contract.paper.sellerOrigin")}</li>
            <li>{t("contract.paper.sellerPaid")}</li>
          </ul>
        </Article>

        <Article number={9} title={t("contract.paper.buyerDuties")}>
          <ul>
            <li>{t("contract.paper.buyerReceive")}</li>
            <li>{t("contract.paper.buyerPay")}</li>
            <li>{t("contract.paper.buyerRefuse")}</li>
          </ul>
        </Article>

        <Article number={10} title={t("contract.paper.disputes")}>
          <ul>
            <li>{`${t("common.penalties")}: ${terms.otherTerms.penalties?.trim() || t("contract.perVietnameseCommercialLaw")}`}</li>
            <li>{`${t("common.disputeResolution")}: ${terms.otherTerms.disputeResolution?.trim() || t("contract.negotiationFarmoraCoordinatorCompetentCourt")}`}</li>
            <li>{t("contract.paper.forceMajeure")}</li>
            {optional(t("common.notes"), terms.otherTerms.notes)}
          </ul>
        </Article>

        {/* The signatures never stand alone on a page: they move together with the last article. */}
        <div className="closing">
          <Article number={11} title={t("contract.paper.effect")}>
            <ul>
              <li>{contract.status === "ACTIVE" ? t("contract.paper.inForce", { from: dateText(contract.effectiveDate), to: dateText(contract.expiryDate) }) : t("contract.paper.notYetInForce", { to: dateText(contract.expiryDate) })}</li>
              <li>{t("contract.paper.amendByAppendix")}</li>
              <li>{t("contract.paper.copies")}</li>
            </ul>
            {approved.length > 0 && (
              <>
                <p>
                  <strong>{t("contract.paper.appendices")}</strong>
                </p>
                <ol>
                  {approved.map((item) => (
                    <li key={item.id}>
                      {t("contract.paper.appendix", { code: item.code, ...dateParts(item.approvedAt ?? item.createdAt) })} {item.description}
                    </li>
                  ))}
                </ol>
              </>
            )}
          </Article>

          <p className="right">
            <em>{t("contract.paper.draftedOn", drafted)}</em>
          </p>
          <div className="signatures">
            <Signature title={t("contract.paper.forSideA")} party={seller} />
            <Signature title={t("contract.paper.forSideB")} party={buyer} />
          </div>
        </div>

        <p className="platform-note">{t("contract.farmoraStandardizesTemplatesRecordsBilateralPlatform")}</p>
      </div>
    </article>
  );
}

function dateText(value: string) {
  return t("contract.paper.date", dateParts(value));
}
