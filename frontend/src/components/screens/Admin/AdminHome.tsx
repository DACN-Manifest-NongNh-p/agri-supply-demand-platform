// ADM-01, the administrator's home page: the apps in the order a platform is set up, then what needs attention.
import { useEffect, useState, type ReactNode } from "react";
import { Award, BookOpen, Bot, LockKeyhole, Ruler, ScrollText, Sprout, UserCog, Users } from "lucide-react";
import { DashCard, DashEmpty, DashHero, DashPage, SplitBars, StageColumns } from "@/components/dashboard/Dashboard";
import { CellPair, DataTable } from "@/components/farmora/data-table";
import { ListSkeleton, LoadError, Notice } from "@/components/farmora/display";
import { JourneyNav, type JourneySegment } from "@/components/farmora/journey-nav";
import { ToneBadge } from "@/components/farmora/status-badge";
import { adminBadges, documentPath, documentsToShow, type AdminHomeView, type AssistantState } from "@/lib/admin/home";
import { getPublic } from "@/lib/api";
import { formatCalendarDate, formatDateTime } from "@/lib/format";
import { getKeycloakUsername, isKeycloakAuthenticated } from "@/lib/keycloak";
import type { Tone } from "@/lib/status";
import { useResource } from "@/lib/verification/api";
import { adminHome } from "./data/adminApi";
import { dataLabel, localeFormat, t, translated } from "@/i18n";

type State = { tone: Tone; label: string };

const CHECKING: State = translated(() => ({ tone: "neutral", label: t("admin.home.checking") }));
const RUNNING: State = translated(() => ({ tone: "success", label: t("admin.home.running") }));
const UNKNOWN: State = translated(() => ({ tone: "neutral", label: t("admin.home.unknown") }));
const ASSISTANT: Record<AssistantState, State> = translated(() => ({
  READY: { tone: "success", label: t("admin.home.assistantCurrent") },
  OUTDATED: { tone: "warning", label: t("admin.home.needsRefresh") },
  RUNNING: { tone: "info", label: t("admin.home.refreshing") },
  UNAVAILABLE: { tone: "danger", label: t("admin.home.unreachable") },
}));

const monthName = localeFormat((locale) => new Intl.DateTimeFormat(locale, { month: "short" }));
const monthLabel = (month: string) => {
  const [year, index] = month.split("-").map(Number);
  return monthName.format(new Date(year, index - 1, 1));
};

function journey(home: AdminHomeView | null): JourneySegment[] {
  const badges = adminBadges(home);
  return [
    {
      kind: "line",
      apps: [
        { icon: Ruler, name: t("admin.navigation.units"), to: "/admin/units" },
        { icon: Sprout, name: t("admin.navigation.products"), to: "/admin/products" },
        { icon: Award, name: t("admin.navigation.quality"), to: "/admin/quality" },
        { icon: UserCog, name: t("admin.home.staffAccounts"), to: "/admin/staff" },
        { icon: Users, name: t("admin.home.customerAccounts"), to: "/admin/users" },
        { icon: BookOpen, name: t("admin.navigation.guides"), label: t("admin.home.guidesShort"), to: "/admin/guides", count: badges.guides },
        { icon: ScrollText, name: t("admin.navigation.termsRules"), label: t("admin.home.termsShort"), to: "/admin/terms", count: badges.terms },
        { icon: LockKeyhole, name: t("admin.navigation.privacy"), to: "/admin/privacy", count: badges.privacy },
        { icon: Bot, name: t("admin.navigation.knowledge"), to: "/admin/knowledge", count: badges.knowledge },
      ],
    },
  ];
}

/** Asked only when the home page could not be loaded, to tell a server that is off from a database that fails. */
function useHealth(failed: boolean) {
  const [health, setHealth] = useState<"checking" | "up" | "down">("checking");
  useEffect(() => {
    if (!failed) return;
    let live = true;
    getPublic<{ status: string }>("api/health")
      .then((result) => live && setHealth(result.status === "UP" ? "up" : "down"))
      .catch(() => live && setHealth("down"));
    return () => {
      live = false;
      setHealth("checking");
    };
  }, [failed]);
  return health;
}

function systemRows(home: AdminHomeView | null, failed: boolean, health: ReturnType<typeof useHealth>) {
  const waiting = !home && (!failed || health === "checking");
  const [api, database, assistant]: State[] = waiting
    ? [CHECKING, CHECKING, CHECKING]
    : home && !failed
      ? [RUNNING, RUNNING, ASSISTANT[home.assistant]]
      : health === "down"
        ? [{ tone: "danger", label: t("admin.home.notResponding") }, UNKNOWN, UNKNOWN]
        : [RUNNING, { tone: "danger", label: t("admin.home.problem") }, UNKNOWN];
  const indexedAt = home?.indexedAt;
  return [
    { key: "api", name: t("admin.home.api"), note: t("admin.home.apiNote"), state: api, to: undefined },
    { key: "database", name: t("admin.home.database"), note: t("admin.home.databaseNote"), state: database, to: undefined },
    { key: "assistant", name: t("admin.home.assistant"), note: indexedAt ? t("admin.home.indexedAt", { time: formatDateTime(indexedAt) }) : t("admin.home.assistantNote"), state: assistant, to: "/admin/knowledge" },
  ];
}

export default function AdminHome() {
  const home = useResource(() => adminHome());
  const failed = !!home.error;
  const health = useHealth(failed);

  /** What a block shows while its figures are missing: a skeleton, or a way to load them again. */
  const block = (draw: (view: AdminHomeView) => ReactNode) => (home.data ? draw(home.data) : home.error && !home.loading ? <LoadError onRetry={() => void home.reload()} /> : <ListSkeleton />);

  return (
    <DashPage>
      <DashHero name={isKeycloakAuthenticated() ? getKeycloakUsername() : t("admin.navigation.farmoraAdmin")} summary={t("admin.home.title")} actions={[]} />
      <JourneyNav segments={journey(home.data)} />
      {failed && health === "down" && (
        <div className="mb-5">
          <Notice tone="danger" title={t("admin.home.offline")} />
        </div>
      )}

      <div className="db-grid">
        <DashCard title={t("admin.home.registrationsTitle")} action={{ label: t("admin.home.customerAccounts"), to: "/admin/users" }} span={7}>
          {block(({ registrations }) =>
            registrations.every(({ suppliers, buyers }) => suppliers + buyers === 0) ? (
              <DashEmpty>{t("admin.home.noRegistrations")}</DashEmpty>
            ) : (
              <StageColumns
                legend={[t("common.suppliers"), t("common.buyers")]}
                colours={["db-s2", "db-s1"]}
                columns={registrations.map(({ month, suppliers, buyers }) => ({ key: month, label: monthLabel(month), parts: [suppliers, buyers] }))}
              />
            ),
          )}
        </DashCard>

        <DashCard title={t("admin.home.statusTitle")} action={{ label: t("admin.navigation.knowledge"), to: "/admin/knowledge" }} span={5}>
          <DataTable
            bare
            caption={t("admin.home.statusTitle")}
            rows={systemRows(home.data, failed, health)}
            rowKey={(row) => row.key}
            rowHref={(row) => row.to}
            columns={[
              { key: "component", header: t("admin.home.component"), mobile: "title", cell: (row) => <CellPair main={row.name} sub={row.note} /> },
              { key: "state", header: t("admin.home.state"), align: "right", mobile: "corner", cell: (row) => <ToneBadge tone={row.state.tone}>{row.state.label}</ToneBadge> },
            ]}
          />
        </DashCard>

        <DashCard title={t("admin.home.categoriesTitle")} action={{ label: t("admin.navigation.products"), to: "/admin/products" }} span={5}>
          {block(({ categories }) =>
            categories.length === 0 ? (
              <DashEmpty>{t("admin.home.noCategories")}</DashEmpty>
            ) : (
              <SplitBars
                legend={[t("admin.home.withGrades"), t("admin.home.withoutGrades")]}
                colours={["db-s2", "db-warn"]}
                rows={categories.map(({ code, name, products, withoutGrades }) => ({
                  key: code,
                  label: dataLabel(name),
                  parts: [products - withoutGrades, withoutGrades],
                  text: t("admin.home.productCount", { count: products }),
                  to: `/admin/products?category=${encodeURIComponent(code)}&missing=grade`,
                }))}
              />
            ),
          )}
        </DashCard>

        <DashCard title={t("admin.home.documentsTitle")} action={{ label: t("admin.navigation.guides"), to: "/admin/guides" }} span={7}>
          {block(({ documents }) =>
            documents.length === 0 ? (
              <DashEmpty>{t("admin.home.noDocuments")}</DashEmpty>
            ) : (
              <DataTable
                bare
                caption={t("admin.home.documentsTitle")}
                rows={documentsToShow(documents)}
                rowKey={(document) => String(document.id)}
                rowHref={documentPath}
                columns={[
                  { key: "document", header: t("admin.home.document"), mobile: "title", cell: (document) => <span className="font-medium whitespace-normal">{document.title}</span> },
                  {
                    key: "inUse",
                    header: t("admin.home.inUse"),
                    cell: ({ publishedVersion, publishedAt }) =>
                      publishedVersion === null ? t("admin.home.notPublished") : <CellPair plain main={t("termSheet.versionVersionNumber", { versionNumber: publishedVersion })} sub={publishedAt && formatCalendarDate(publishedAt)} />,
                  },
                  { key: "draft", header: t("admin.home.draft"), cell: (document) => (document.hasDraft ? t("admin.home.hasDraft") : "–") },
                  { key: "assistant", header: t("admin.home.assistant"), cell: ({ assistantCurrent }) => (assistantCurrent === null ? "–" : assistantCurrent ? t("admin.home.assistantCurrent") : t("admin.home.assistantOutdated")) },
                ]}
              />
            ),
          )}
        </DashCard>
      </div>
    </DashPage>
  );
}
