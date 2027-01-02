// SUP-03: the supplier's production areas, one card each. Every area can sell; papers add the "origin checked" label.
// One area opens in a side sheet, by its address.
import { useEffect } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { Plus } from "lucide-react";
import { DetailList, EmptyState, ListSkeleton, LoadError, SectionCard } from "@/components/farmora/display";
import { PageHeader } from "@/components/farmora/page-header";
import { StatusBadge } from "@/components/farmora/status-badge";
import { Button } from "@/components/ui/button";
import { ReviewNote } from "@/components/verification/profileParts";
import { formatNumber } from "@/lib/format";
import { ownProfiles, refreshSummary, supplierApi, useResource } from "@/lib/verification/api";
import { addressLine } from "@/lib/verification/forms";
import type { Area, OwnProfile, SupplierProfile } from "@/lib/verification/types";
import { t, translated } from "@/i18n";
import { syncVerification } from "./model/store";
import { AreaSheet } from "./verification/AreaSheet";

type Page = { profile: SupplierProfile; areas: Area[]; sent: OwnProfile[] };

/** Areas that wait for the supplier come first. */
const waitsForSupplier = (area: Area) => area.review.status === "NEEDS_ADDITIONAL_INFORMATION" || area.review.status === "REJECTED";

const OPEN_LABEL: Record<Area["review"]["status"], string> = translated(() => ({
  NOT_SUBMITTED: t("supplier.areas.uploadPapers"),
  PENDING_VERIFICATION: t("supplier.areas.viewRequest"),
  UNDER_REVIEW: t("supplier.areas.viewRequest"),
  NEEDS_ADDITIONAL_INFORMATION: t("supplier.areas.addPapers"),
  VERIFIED: t("supplier.areas.view"),
  REJECTED: t("supplier.areas.view"),
}));

export default function AreasPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const page = useResource<Page>(async () => {
    const [profile, areas, sent] = await Promise.all([supplierApi.profile(), supplierApi.areas(), ownProfiles()]);
    return { profile, areas, sent };
  });
  const areas = page.data?.areas;

  useEffect(() => {
    if (areas) syncVerification(null, areas);
  }, [areas]);

  if (!page.data || !areas) {
    return <main className="ph-main bf-page pt-6">{page.error ? <LoadError onRetry={() => void page.reload()} /> : <ListSkeleton />}</main>;
  }

  const { profile, sent } = page.data;
  // An area belongs to a kind of supplier, chosen on SUP-02.
  const started = !!profile.supplierType;
  const area = areas.find((item) => item.id === id);
  if (id === "new" && !started) return <Navigate to="/supplier/verification" replace />;

  const onChange = (next: Area) =>
    page.replace((current) => current && { ...current, areas: [...current.areas.filter((item) => item.id !== next.id), next].sort((a, b) => a.areaCode.localeCompare(b.areaCode)) });
  const close = () => navigate("/supplier/areas");
  const sorted = [...areas].sort((a, b) => Number(waitsForSupplier(b)) - Number(waitsForSupplier(a)));
  const add = (
    <>
      <Plus /> {t("supplier.areas.add")}
    </>
  );
  const addTo = started ? "/supplier/areas/new" : "/supplier/verification";

  return (
    <main className="ph-main bf-page">
      <PageHeader
        title={t("common.productionAreas")}
        accent={t("supplier.areas.accent")}
        description={t("supplier.areas.intro")}
        actions={
          <Button asChild>
            <Link to={addTo}>{add}</Link>
          </Button>
        }
      />

      {sorted.length === 0 ? (
        <EmptyState
          title={t("supplier.areas.noProductionAreasYet")}
          description={t("supplier.areas.emptyHint")}
          action={
            <Button asChild variant="outline">
              <Link to={addTo}>{add}</Link>
            </Button>
          }
        />
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          {sorted.map((item) => (
            <SectionCard key={item.id} title={item.areaName} description={item.areaCode}>
              <div className="flex flex-col gap-4">
                <div>
                  <StatusBadge group="production_area" code={item.review.status} />
                </div>
                <DetailList
                  items={[
                    [t("common.zone"), addressLine(null, item.ward, item.province)],
                    [t("supplier.verification.hectares"), `${formatNumber(Number(item.totalAreaHa))} ha`],
                    ["PUC", item.puc || t("supplier.areas.noPuc")],
                  ]}
                />
                <ReviewNote review={item.review} />
                <div className="flex flex-wrap gap-2 max-sm:*:flex-1">
                  <Button asChild variant={item.review.status === "NEEDS_ADDITIONAL_INFORMATION" ? "default" : "outline"}>
                    <Link to={`/supplier/areas/${item.id}`}>{OPEN_LABEL[item.review.status]}</Link>
                  </Button>
                  {item.review.status !== "REJECTED" && (
                    <Button asChild variant="outline">
                      <Link to={`/supplier/plans/new?area=${item.id}`}>{t("buyer.transactions.makePlan")}</Link>
                    </Button>
                  )}
                </div>
              </div>
            </SectionCard>
          ))}
        </div>
      )}

      {(area || (id === "new" && started)) && (
        <AreaSheet
          key={id}
          area={area}
          identityVerified={profile.review.status === "VERIFIED"}
          waiting={sent.find((item) => item.status === "PENDING_VERIFICATION")}
          onChange={onChange}
          onDone={() => {
            void refreshSummary();
            void page.reload();
            close();
          }}
          onClose={close}
        />
      )}
    </main>
  );
}
