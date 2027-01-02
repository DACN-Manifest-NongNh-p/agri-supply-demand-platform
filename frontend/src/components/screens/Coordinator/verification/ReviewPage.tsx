// COO-03: one profile with its papers on the left, what its owner declared on the right, and one button to decide.
import type { ReactNode } from "react";
import { ChevronRight, ExternalLink } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { ListSkeleton, LoadError, SectionCard } from "@/components/farmora/display";
import { PageHeader } from "@/components/farmora/page-header";
import { StatusBadge } from "@/components/farmora/status-badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ReviewTimeline } from "@/components/verification/ReviewTimeline";
import { nextWaiting, waits } from "@/lib/coordinator/queue";
import { formatCalendarDate, formatNumber } from "@/lib/format";
import { statusOf } from "@/lib/status";
import { coordinatorApi, toProblem, useResource } from "@/lib/verification/api";
import { addressLine, localAddress } from "@/lib/verification/forms";
import { BUSINESS_TYPE_LABEL, SUPPLIER_TYPE_LABEL } from "@/lib/verification/labels";
import type { AreaData, BusinessType, Doc, ProfileDetail, SupplierType } from "@/lib/verification/types";
import { dataLabel, t } from "@/i18n";
import { DecisionDialog } from "./DecisionDialog";
import { EvidenceViewer } from "./EvidenceViewer";
import { refreshQueue, useQueue } from "./openQueue";
import { PartyLink } from "@/components/parties/PartyLink";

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
    [t("coordinator.queue.userName"), <PartyLink userId={profile.ownerId} name={profile.ownerName} className="font-semibold" />],
    ...own.filter(([, value]) => value),
    [t("coordinator.queue.submittedOn"), formatCalendarDate(profile.submittedAt)],
    [t("coordinator.queue.version"), profile.version],
  ];
}

/** The land papers by file name, each opening in a new tab; one declared without a file only says it is there. */
function landPapers(profileId: string, papers: Doc[]): ReactNode {
  if (papers.length === 0) return t("coordinator.review.notAttached");
  const files = papers.filter((paper) => paper.fileName);
  if (files.length === 0) return t("coordinator.review.attached");
  return (
    <span className="flex flex-col items-start gap-1">
      {files.map((paper) => (
        <Button
          key={paper.id}
          type="button"
          variant="link"
          className="h-auto max-w-full justify-start p-0 text-left whitespace-normal"
          onClick={() => void coordinatorApi.openFile(profileId, paper.id).catch((error) => toast.error(toProblem(error).message))}
        >
          <span className="min-w-0 break-all">{paper.fileName}</span> <ExternalLink />
        </Button>
      ))}
    </span>
  );
}

const garden = (area: AreaData, landPaper: ReactNode): Fact[] => [
  [t("coordinator.review.areaName"), area.areaName || "—"],
  [t("verification.province"), area.province ? dataLabel(area.province) : "—"],
  [t("verification.ward"), area.ward || "—"],
  [t("verification.detailAddress"), area.detailAddress && area.detailAddress !== area.ward ? area.detailAddress : "—"],
  [t("supplier.verification.hectares"), area.totalAreaHa === null ? "—" : `${formatNumber(area.totalAreaHa)} ha`],
  [t("supplier.verification.puc"), area.puc || t("coordinator.review.noPuc")],
  [t("coordinator.review.landPaper"), landPaper],
];

function Facts({ items }: { items: Fact[] }) {
  return (
    <dl className="divide-y">
      {items.map(([label, value]) => (
        <div key={label} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4 py-2.5">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="tabular font-semibold wrap-break-word">{value}</dd>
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
    ...(area ? [{ key: "area", label: t("coordinator.review.areaTab"), facts: garden(area, landPapers(id, documents.filter((doc) => doc.documentType === "LAND_USE_PROOF"))) }] : []),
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
                onTaken={() => {
                  void page.reload();
                  void refreshQueue();
                }}
              />
            )}
          </>
        }
      />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,17fr)_minmax(0,13fr)]">
        <EvidenceViewer key={id} documents={documents} load={(docId) => coordinatorApi.file(id, docId)} />
        {/* The last card takes what is left, so both columns end on one line. */}
        <div className="flex min-w-0 flex-col gap-4 *:last:grow">
          <section className="rounded-xl border bg-card px-4 py-3 md:px-6">
            <Tabs key={id} defaultValue="profile">
              <TabsList variant="line" className="-ml-3.5">
                {tabs.map(({ key, label }) => (
                  <TabsTrigger key={key} value={key}>
                    {label}
                  </TabsTrigger>
                ))}
              </TabsList>
              {/* The tabs share one cell, so the card keeps its height when the other one is chosen. */}
              <div className="-mx-4 grid grid-cols-1 border-t px-4 pt-1 md:-mx-6 md:px-6">
                {tabs.map(({ key, facts }) => (
                  <TabsContent key={key} value={key} forceMount className="col-start-1 row-start-1 min-w-0 data-[state=inactive]:invisible">
                    <Facts items={facts} />
                  </TabsContent>
                ))}
              </div>
            </Tabs>
          </section>
          {history.length > 0 && (
            <SectionCard title={t("coordinator.review.history")}>
              <ReviewTimeline
                strong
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
