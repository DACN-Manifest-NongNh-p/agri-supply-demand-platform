// What one user sees of a supplier or buyer (USR-02). The server decides which details are open to the viewer.
import type { ReactNode } from "react";
import { ArrowLeft, Lock, ShieldCheck } from "lucide-react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { CellPair, DataTable } from "@/components/farmora/data-table";
import { DetailList, EmptyState, ListSkeleton, LoadError, Notice, SectionCard } from "@/components/farmora/display";
import { PageHeader } from "@/components/farmora/page-header";
import { StatusBadge, ToneBadge } from "@/components/farmora/status-badge";
import { OriginBadge } from "@/components/farmora/trust-labels";
import { Avatar } from "@/components/profile/Avatar";
import { demandWeight, produceName } from "@/components/screens/Buyer/model/demandText";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api";
import { formatIsoDate, perKg } from "@/lib/contract/labels";
import { formatNumber } from "@/lib/format";
import { dayText, profileApi, type PublicProfile } from "@/lib/profile/api";
import { useResource } from "@/lib/verification/api";
import { dataLabel, LOCALE, t } from "@/i18n";
import { monthText, roleName, typeName } from "./partyLabels";

const amount = (quantity: number, unit: string | null) => (!unit || unit.toLowerCase() === "kg" ? demandWeight(quantity) : `${formatNumber(quantity)} ${unit}`);
const dash = (value: string | null | undefined) => value || "—";

export default function UserPublicProfilePage() {
  const { userId = "" } = useParams();
  const area = useLocation().pathname.split("/")[1];
  const record = useResource(
    () =>
      profileApi.publicProfile(userId).catch((cause) => {
        if (cause instanceof ApiError && cause.status === 404) return "missing" as const;
        throw cause;
      }),
    [userId],
  );
  // Data of the person shown before is not shown for the next one.
  const data = record.data;
  const current = data && data !== "missing" && data.card.userId === userId ? data : null;

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pb-10">
      {data === "missing" ? (
        <div className="pt-6">
          <EmptyState title={t("publicProfile.notFound")} description={t("publicProfile.notFoundBody")} action={<BackButton />} />
        </div>
      ) : current ? (
        <Profile data={current} area={area} />
      ) : (
        <div className="pt-6">{record.error ? <LoadError onRetry={() => void record.reload()} /> : <ListSkeleton rows={3} />}</div>
      )}
    </main>
  );
}

function BackButton() {
  const navigate = useNavigate();
  return (
    <Button type="button" variant="ghost" size="sm" className="self-start max-sm:h-11" onClick={() => navigate(-1)}>
      <ArrowLeft /> {t("common.back")}
    </Button>
  );
}

function Profile({ data, area }: { data: PublicProfile; area: string }) {
  const { card } = data;
  const name = card.displayName ?? roleName(card);
  const staff = area === "coordinator" || area === "admin";
  const own = data.selfPreview;
  // The server sends nothing but the name of an unverified partner, except to staff. Empty sections would read as "has none".
  const closed = !card.identityVerified && !staff;
  const action = own
    ? { to: `/${area}/profile`, label: t("publicProfile.editMine") }
    : area === "coordinator"
      ? { to: "/coordinator/verification", label: t("publicProfile.openQueue") }
      : area === "admin"
        ? { to: "/admin/users", label: t("publicProfile.manageAccounts") }
        : null;

  return (
    <>
      <div className="flex flex-col gap-1 pt-4">
        <BackButton />
        <div className="flex items-start gap-4">
          <div className="pt-6">
            <Avatar name={name} photo={card.avatarUrl} size={72} />
          </div>
          <div className="min-w-0 flex-1">
            <PageHeader
              title={name}
              badge={
                <>
                  {card.identityVerified ? (
                    <ToneBadge tone="success" icon={ShieldCheck}>
                      {t("publicProfile.identityVerified")}
                    </ToneBadge>
                  ) : (
                    <ToneBadge tone="neutral">{t("publicProfile.identityNotVerified")}</ToneBadge>
                  )}
                  {staff && data.accountEnabled === false && <ToneBadge tone="danger">{t("publicProfile.accountLocked")}</ToneBadge>}
                </>
              }
              description={[roleName(card), typeName(card), card.province && dataLabel(card.province), card.memberSince && t("publicProfile.memberSince", { month: monthText(card.memberSince) })]
                .filter(Boolean)
                .join(" · ")}
              actions={
                action && (
                  <Button variant="outline" asChild className="max-sm:h-11">
                    <Link to={action.to}>{action.label}</Link>
                  </Button>
                )
              }
            />
          </div>
        </div>
      </div>

      {own && (
        <div className="mb-5">
          <Notice title={t("publicProfile.selfPreviewTitle")}>{t("publicProfile.selfPreviewBody")}</Notice>
        </div>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-5 lg:col-span-2">
          {closed ? (
            <Notice tone="neutral" title={t("publicProfile.unverifiedTitle")}>
              {t("publicProfile.unverifiedBody")}
            </Notice>
          ) : card.role === "SUPPLIER" ? (
            <SupplierSections data={data} area={area} />
          ) : (
            <BuyerSections data={data} area={area} />
          )}
          {data.sharedTrades.length > 0 && <SharedTrades data={data} area={area} />}
        </div>
        <aside className="flex min-w-0 flex-col gap-5">
          {!closed && <Trust data={data} />}
          <Contact data={data} />
        </aside>
      </div>
    </>
  );
}

function Trust({ data }: { data: PublicProfile }) {
  const { card } = data;
  const verified = card.identityVerified
    ? data.verifiedAt
      ? t("publicProfile.passedOn", { date: dayText(data.verifiedAt) })
      : t("publicProfile.passed")
    : t("publicProfile.notYet");
  const facts: [string, ReactNode][] = [[t("publicProfile.identityCheck"), verified]];
  if (card.role === "SUPPLIER") {
    facts.push([t("publicProfile.areasCheckedLabel"), `${card.verifiedAreaCount}/${card.totalAreaCount}`], [t("publicProfile.openLots"), card.openLotCount]);
  } else {
    facts.push([t("publicProfile.openDemands"), card.openDemandCount]);
  }
  facts.push([t("publicProfile.confirmedTrades"), card.confirmedTradeCount]);
  return (
    <SectionCard tone="soft" title={t("publicProfile.trustAndActivity")}>
      <DetailList columns={1} items={facts} />
    </SectionCard>
  );
}

function Contact({ data }: { data: PublicProfile }) {
  const { contact } = data;
  return (
    <SectionCard title={t("publicProfile.directContact")}>
      {contact ? (
        <DetailList
          columns={1}
          items={[
            [t("common.contactPerson"), dash(contact.contactName)],
            [t("publicProfile.phone"), dash(contact.contactPhone)],
            [t("common.email"), <span className="break-all">{dash(contact.contactEmail)}</span>],
            [t("common.taxCode"), dash(contact.taxCode)],
            [t("common.address"), dash(contact.address)],
          ]}
        />
      ) : (
        <p className="flex items-start gap-2 rounded-lg bg-muted p-3 text-sm text-muted-foreground">
          <Lock className="mt-0.5 size-4 shrink-0" /> {t("publicProfile.contactLockedNotice")}
        </p>
      )}
    </SectionCard>
  );
}

const Empty = ({ children }: { children: string }) => <p className="px-4 pb-4 text-sm text-muted-foreground">{children}</p>;

function SupplierSections({ data, area }: { data: PublicProfile; area: string }) {
  const lotPage = (code: string) => (area === "buyer" ? `/buyer/market/${code}` : area === "supplier" ? `/supplier/${data.selfPreview ? "lots" : "market"}/${code}` : null);
  return (
    <>
      <SectionCard flush title={t("publicProfile.declaredAreas", { count: data.areas.length })}>
        {data.areas.length === 0 ? (
          <Empty>{t("publicProfile.noAreas")}</Empty>
        ) : (
          <DataTable
            bare
            caption={t("publicProfile.declaredAreas", { count: data.areas.length })}
            rows={data.areas}
            rowKey={(item) => item.areaCode}
            columns={[
              { key: "area", header: t("publicProfile.areaColumn"), mobile: "title", cell: (row) => <CellPair main={row.name ?? row.areaCode} sub={row.areaCode} /> },
              { key: "where", header: t("common.zone"), cell: (row) => dash([row.ward, row.province].filter(Boolean).map((part) => dataLabel(part!)).join(", ")) },
              { key: "ha", header: t("publicProfile.hectares"), align: "right", sort: (row) => Number(row.totalAreaHa ?? 0), cell: (row) => (row.totalAreaHa === null ? "—" : Number(row.totalAreaHa).toLocaleString(LOCALE)) },
              {
                key: "origin",
                header: t("publicProfile.originColumn"),
                mobile: "corner",
                cell: (row) => (
                  <>
                    <OriginBadge checked={row.originVerified} />
                    {row.verifiedPuc && <span className="tabular mt-1 block text-sm text-muted-foreground">{t("publicProfile.puc", { puc: row.verifiedPuc })}</span>}
                  </>
                ),
              },
            ]}
          />
        )}
      </SectionCard>

      <SectionCard flush title={t("publicProfile.lotsOnSale")}>
        {data.openLots.length === 0 ? (
          <Empty>{t("publicProfile.noLots")}</Empty>
        ) : (
          <DataTable
            bare
            caption={t("publicProfile.lotsOnSale")}
            rows={data.openLots}
            rowKey={(lot) => lot.lotCode}
            columns={[
              {
                key: "lot",
                header: t("publicProfile.lotColumn"),
                mobile: "title",
                cell: (row) => (
                  <>
                    <CellPair main={produceName(row.productName, row.productNameVi, row.varietyName)} sub={row.lotCode} />
                    <span className="mt-1 block">
                      <OriginBadge checked={row.originVerified} />
                    </span>
                  </>
                ),
              },
              { key: "grade", header: t("publicProfile.grade"), cell: (row) => (row.gradeName ? dataLabel(row.gradeName) : "—") },
              { key: "left", header: t("publicProfile.available"), align: "right", sort: (row) => row.availableQuantity, cell: (row) => amount(row.availableQuantity, row.unit) },
              { key: "dates", header: t("common.delivery"), cell: (row) => [row.availableFrom, row.availableTo].filter(Boolean).map((day) => dayText(day)).join(" – ") || "—" },
              ...(lotPage("")
                ? [
                    {
                      key: "open",
                      header: t("publicProfile.action"),
                      mobile: "action" as const,
                      cell: (row: PublicProfile["openLots"][number]) => (
                        <Button variant="outline" size="sm" asChild>
                          <Link to={lotPage(row.lotCode)!}>{t("publicProfile.viewLot")}</Link>
                        </Button>
                      ),
                    },
                  ]
                : []),
            ]}
          />
        )}
      </SectionCard>
    </>
  );
}

function BuyerSections({ data, area }: { data: PublicProfile; area: string }) {
  const demandPage = (code: string) => (area === "supplier" ? `/supplier/demands/${code}` : area === "buyer" && data.selfPreview ? `/buyer/demands/${code}` : null);
  const about: [string, ReactNode][] = [];
  if (data.industry) about.push([t("profile.industry"), data.industry]);
  if (data.expectedPurchaseVolume) about.push([t("profile.purchaseVolume"), data.expectedPurchaseVolume]);
  if (data.website) {
    const href = /^https?:\/\//i.test(data.website) ? data.website : `https://${data.website}`;
    about.push([
      t("common.website"),
      <a href={href} target="_blank" rel="noreferrer noopener" className="break-all text-primary underline underline-offset-4">
        {data.website}
      </a>,
    ]);
  }
  return (
    <>
      <SectionCard title={t("publicProfile.buyerAbout")}>
        {data.businessDescription && <p className="mb-3 whitespace-pre-line">{data.businessDescription}</p>}
        {about.length > 0 && <DetailList items={about} />}
        {!data.businessDescription && about.length === 0 && <p className="text-sm text-muted-foreground">{t("publicProfile.noIntroduction")}</p>}
      </SectionCard>

      <SectionCard flush title={t("publicProfile.openDemands")}>
        {data.openDemands.length === 0 ? (
          <Empty>{t("publicProfile.noDemands")}</Empty>
        ) : (
          <DataTable
            bare
            caption={t("publicProfile.openDemands")}
            rows={data.openDemands}
            rowKey={(demand) => demand.demandCode}
            columns={[
              {
                key: "demand",
                header: t("publicProfile.demandColumn"),
                mobile: "title",
                cell: (row) => <CellPair main={row.title ?? produceName(row.productName, row.productNameVi, row.varietyName)} sub={row.demandCode} />,
              },
              {
                key: "goods",
                header: t("publicProfile.goodsColumn"),
                cell: (row) => (
                  <CellPair
                    plain
                    main={`${produceName(row.productName, row.productNameVi, row.varietyName)} · ${amount(row.quantity, row.unit)}`}
                    sub={row.itemCount > 1 ? t("publicProfile.moreItems", { count: row.itemCount - 1 }) : ""}
                  />
                ),
              },
              { key: "due", header: t("publicProfile.offerDeadline"), sort: (row) => row.submissionDueAt ?? "", cell: (row) => dash(dayText(row.submissionDueAt)) },
              ...(demandPage("")
                ? [
                    {
                      key: "open",
                      header: t("publicProfile.action"),
                      mobile: "action" as const,
                      cell: (row: PublicProfile["openDemands"][number]) => (
                        <Button variant="outline" size="sm" asChild>
                          <Link to={demandPage(row.demandCode)!}>{t("publicProfile.viewDemand")}</Link>
                        </Button>
                      ),
                    },
                  ]
                : []),
            ]}
          />
        )}
      </SectionCard>
    </>
  );
}

function SharedTrades({ data, area }: { data: PublicProfile; area: string }) {
  return (
    <SectionCard flush title={t("publicProfile.sharedTrades")}>
      <DataTable
        bare
        caption={t("publicProfile.sharedTrades")}
        rows={data.sharedTrades}
        rowKey={(trade) => trade.transactionCode}
        columns={[
          {
            key: "trade",
            header: t("publicProfile.tradeColumn"),
            mobile: "title",
            cell: (row) => <CellPair main={produceName(row.productName, row.productNameVi, null)} sub={`${row.transactionCode} · ${formatIsoDate(row.confirmedAt ?? undefined)}`} />,
          },
          { key: "quantity", header: t("common.weight"), align: "right", cell: (row) => (row.quantity === null ? "—" : amount(row.quantity, row.unit)) },
          { key: "price", header: t("publicProfile.unitPrice"), align: "right", cell: (row) => (row.agreedPrice === null ? "—" : perKg(row.agreedPrice)) },
          { key: "status", header: t("common.contract"), mobile: "corner", cell: (row) => (row.contractStatus ? <StatusBadge group="contract" code={row.contractStatus} /> : "—") },
          {
            key: "open",
            header: t("publicProfile.action"),
            mobile: "action",
            cell: (row) => (
              <Button variant="outline" size="sm" asChild>
                <Link to={`/${area}/transactions/${row.transactionCode}`}>{t("publicProfile.openOrder")}</Link>
              </Button>
            ),
          },
        ]}
      />
    </SectionCard>
  );
}
