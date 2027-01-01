// COO-03: one profile with its papers on the left, what its owner declared on the right, and one button to decide.
import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { ListSkeleton, LoadError, SectionCard } from "@/components/farmora/display";
import { PageHeader } from "@/components/farmora/page-header";
import { StatusBadge } from "@/components/farmora/status-badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ReviewTimeline } from "@/components/verification/ReviewTimeline";
import { nextWaiting, waits } from "@/lib/coordinator/queue";
import { formatCalendarDate, formatNumber } from "@/lib/format";
import { statusOf } from "@/lib/status";
import { coordinatorApi, useResource } from "@/lib/verification/api";
import { addressLine, localAddress } from "@/lib/verification/forms";
import { BUSINESS_TYPE_LABEL, SUPPLIER_TYPE_LABEL } from "@/lib/verification/labels";
import type { AreaData, BusinessType, ProfileDetail, SupplierType } from "@/lib/verification/types";
import { dataLabel, t } from "@/i18n";
import { DecisionDialog } from "./DecisionDialog";
import { EvidenceViewer } from "./EvidenceViewer";
import { refreshQueue, useQueue } from "./openQueue";

type Fact = [label: string, value: ReactNode];

/** What the owner declared, in the order of the papers. What this kind of owner is not asked for is left out. */
function declared({ profile, supplier, buyer }: ProfileDetail): Fact[] {
  const own: [string, string | null | undefined][] = supplier
    ? [
        [t("verification.kind"), SUPPLIER_TYPE_LABEL[supplier.supplierType as SupplierType]],
        [t("common.taxCode"), supplier.taxCode],
        [t("common.representative"), supplier.representative],
        [t("verification.citizenIdNumber"), supplier.identityDocNo],
        [t("common.phone"), supplier.contactPhone],
        [t("common.address"), localAddress(supplier.address)],
      ]
    : [
        [t("verification.kind"), BUSINESS_TYPE_LABEL[buyer?.businessType as BusinessType]],
        [t("common.taxCode"), buyer?.taxCode || buyer?.businessRegNo],
        [t("common.representative"), buyer?.repName],
        [t("common.phone"), buyer?.businessPhone],
        [t("common.address"), buyer && addressLine(buyer.streetAddress, buyer.ward, buyer.province)],
      ];
  return [
    [t("verification.profileName"), profile.name],
    [t("coordinator.queue.userName"), profile.ownerName],
    ...own.filter(([, value]) => value),
    [t("coordinator.queue.submittedOn"), formatCalendarDate(profile.submittedAt)],
    [t("coordinator.queue.version"), profile.version],
  ];
}

const garden = (area: AreaData, landPaper: boolean): Fact[] => [
  [t("coordinator.review.areaName"), area.areaName || "—"],
  [t("verification.province"), area.province ? dataLabel(area.province) : "—"],
  [t("verification.ward"), area.ward || "—"],
  [t("verification.detailAddress"), area.detailAddress && area.detailAddress !== area.ward ? area.detailAddress : "—"],
  [t("supplier.verification.hectares"), area.totalAreaHa === null ? "—" : `${formatNumber(area.totalAreaHa)} ha`],
  [t("supplier.verification.puc"), area.puc || "—"],
  [t("coordinator.review.landPaper"), landPaper ? t("coordinator.review.attached") : t("coordinator.review.notAttached")],
];

function Facts({ items }: { items: Fact[] }) {
  return (
    <dl className="divide-y">
      {items.map(([label, value]) => (
        <div key={label} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4 py-2.5">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="tabular font-medium wrap-break-word">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function VerificationReviewPage() {
  const { id = "" } = useParams();
  const page = useResource(() => coordinatorApi.profile(id), [id]);
  const queue = useQueue();
  const detail = page.data?.profile.id === id ? page.data : null;

  if (!detail) {
    return <main className="ph-main bf-page pt-6">{page.error && !page.loading ? <LoadError onRetry={() => void page.reload()} /> : <ListSkeleton />}</main>;
  }

  const { profile, area, documents, history } = detail;
  const next = nextWaiting(queue.items ?? [], profile);
  const tabs: { key: string; label: string; facts: Fact[] }[] = [
    { key: "profile", label: t("coordinator.review.profileTab"), facts: declared(detail) },
    ...(area ? [{ key: "area", label: t("coordinator.review.areaTab"), facts: garden(area, documents.some((doc) => doc.documentType === "LAND_USE_PROOF")) }] : []),
  ];

  return (
    <main className="ph-main bf-page">
      <PageHeader
        crumbs={[{ label: t("coordinator.queue.title"), to: profile.role === "BUYER" ? "/coordinator/verification?role=BUYER" : "/coordinator/verification" }]}
        title={profile.name}
        badge={<StatusBadge group="profile" code={profile.status} />}
        actions={
          <>
            {next && (
              <Button asChild variant="outline">
                <Link to={`/coordinator/verification/${next.id}`}>
                  {t("coordinator.review.nextProfile")} <ChevronRight />
                </Link>
              </Button>
            )}
            {waits(profile) && (
              <DecisionDialog
                detail={detail}
                onDecided={(decided) => {
                  page.replace(decided);
                  void refreshQueue();
                }}
              />
            )}
          </>
        }
      />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,17fr)_minmax(0,13fr)]">
        <EvidenceViewer key={id} documents={documents} load={(docId) => coordinatorApi.file(id, docId)} />
        <div className="flex min-w-0 flex-col gap-4">
          <section className="rounded-xl border bg-card px-4 py-3 md:px-6">
            <Tabs key={id} defaultValue="profile">
              <TabsList variant="line" className="-ml-3.5">
                {tabs.map(({ key, label }) => (
                  <TabsTrigger key={key} value={key}>
                    {label}
                  </TabsTrigger>
                ))}
              </TabsList>
              {tabs.map(({ key, facts }) => (
                <TabsContent key={key} value={key} className="-mx-4 border-t px-4 pt-1 md:-mx-6 md:px-6">
                  <Facts items={facts} />
                </TabsContent>
              ))}
            </Tabs>
          </section>
          {history.length > 0 && (
            <SectionCard title={t("coordinator.review.history")}>
              <ReviewTimeline
                items={history.map(({ status, reviewerName, decidedAt, ...item }) => ({
                  ...item,
                  line: t("coordinator.review.decidedBy", { result: statusOf("profile", status).label, reviewer: reviewerName ?? t("common.coordinator"), date: formatCalendarDate(decidedAt) }),
                }))}
              />
            </SectionCard>
          )}
        </div>
      </div>
    </main>
  );
}
