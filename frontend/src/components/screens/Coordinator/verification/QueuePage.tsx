// COO-02: every profile suppliers and buyers sent for review. The filters live in the address, so the back button and
// the links of the home page bring them along.
import { Search } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { DataTable } from "@/components/farmora/data-table";
import { EmptyState, ListSkeleton, LoadError } from "@/components/farmora/display";
import { FormField } from "@/components/farmora/form";
import { PageHeader } from "@/components/farmora/page-header";
import { StatusBadge } from "@/components/farmora/status-badge";
import { Button } from "@/components/ui/button";
import { DateField } from "@/components/ui/DateField";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { filterProfiles, waits } from "@/lib/coordinator/queue";
import { formatCalendarDate } from "@/lib/format";
import { statusOf } from "@/lib/status";
import type { ProfileRole, ProfileStatus } from "@/lib/verification/types";
import { t } from "@/i18n";
import { refreshQueue, useQueue } from "./openQueue";
import { PartyLink } from "@/components/parties/PartyLink";

const ALL = "ALL";
const STATUSES: ProfileStatus[] = ["PENDING_VERIFICATION", "NEEDS_ADDITIONAL_INFORMATION", "VERIFIED", "REJECTED"];

export function VerificationQueuePage() {
  const { items, problem } = useQueue();
  const [params, setParams] = useSearchParams();
  const read = (key: string) => params.get(key) ?? "";
  const role: ProfileRole = read("role") === "BUYER" ? "BUYER" : "SUPPLIER";
  const filter = { role, query: read("q"), status: read("status"), from: read("from"), to: read("to") };
  const filtered = !!(filter.query || filter.status || filter.from || filter.to);

  const set = (key: string, value: string) =>
    setParams(
      (current) => {
        if (value) current.set(key, value);
        else current.delete(key);
        return current;
      },
      { replace: true },
    );
  const clear = () => setParams(role === "BUYER" ? { role } : {}, { replace: true });

  const rows = filterProfiles(items ?? [], filter);

  return (
    <main className="ph-main bf-page">
      <PageHeader title={t("coordinator.queue.title")} />
      <Tabs value={role} onValueChange={(next) => set("role", next === "BUYER" ? next : "")} className="mb-4">
        <TabsList className="max-sm:w-full">
          <TabsTrigger value="SUPPLIER">{t("coordinator.queue.suppliers")}</TabsTrigger>
          <TabsTrigger value="BUYER">{t("coordinator.queue.buyers")}</TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="mb-4 grid grid-cols-2 items-end gap-3 [&_.df]:gap-[7px] lg:grid-cols-[minmax(0,1fr)_12rem_11rem_11rem_auto]">
        <FormField label={t("common.search")} className="max-lg:col-span-2">
          {(control) => (
            <InputGroup>
              <InputGroupAddon>
                <Search />
              </InputGroupAddon>
              <InputGroupInput {...control} type="search" placeholder={t("coordinator.queue.searchHint")} value={filter.query} onChange={(event) => set("q", event.target.value)} />
            </InputGroup>
          )}
        </FormField>
        <FormField label={t("coordinator.queue.status")} className="max-lg:col-span-2">
          {(control) => (
            <Select value={filter.status || ALL} onValueChange={(next) => set("status", next === ALL ? "" : next)}>
              <SelectTrigger {...control} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>{t("common.all")}</SelectItem>
                {STATUSES.map((status) => (
                  <SelectItem key={status} value={status}>
                    {statusOf("profile", status).label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </FormField>
        <DateField label={t("coordinator.queue.from")} value={filter.from} max={filter.to || undefined} onChange={(day) => set("from", day)} />
        <DateField label={t("coordinator.queue.to")} value={filter.to} min={filter.from || undefined} onChange={(day) => set("to", day)} />
        <Button type="button" variant="outline" className="max-lg:col-span-2" disabled={!filtered} onClick={clear}>
          {t("coordinator.queue.clear")}
        </Button>
      </div>

      {!items ? (
        problem ? <LoadError onRetry={() => void refreshQueue()} /> : <ListSkeleton rows={5} />
      ) : rows.length === 0 ? (
        <EmptyState
          title={filtered ? t("coordinator.queue.noMatch") : t("coordinator.queue.empty")}
          description={filtered ? t("coordinator.queue.noMatchHint") : t("coordinator.queue.emptyHint")}
          action={
            filtered && (
              <Button type="button" variant="outline" onClick={clear}>
                {t("coordinator.queue.clear")}
              </Button>
            )
          }
        />
      ) : (
        <DataTable
          // Another list or filter starts again on its first page.
          key={JSON.stringify(filter)}
          caption={t("coordinator.queue.title")}
          rows={rows}
          rowKey={(row) => row.id}
          columns={[
            { key: "name", header: t("verification.profileName"), mobile: "title", sort: (row) => row.name, cell: (row) => <span className="font-medium whitespace-normal">{row.name}</span> },
            { key: "owner", header: t("coordinator.queue.userName"), sort: (row) => row.ownerName, cell: (row) => <PartyLink userId={row.ownerId} name={row.ownerName} className="whitespace-normal" /> },
            { key: "submitted", header: t("coordinator.queue.submittedOn"), sort: (row) => Date.parse(row.submittedAt), cell: (row) => <span className="tabular">{formatCalendarDate(row.submittedAt)}</span> },
            { key: "version", header: t("coordinator.queue.version"), cell: (row) => <span className="tabular">{row.version}</span> },
            { key: "status", header: t("coordinator.queue.status"), mobile: "corner", sort: (row) => STATUSES.indexOf(row.status), cell: (row) => <StatusBadge group="profile" code={row.status} /> },
            {
              key: "open",
              header: t("common.view"),
              align: "right",
              mobile: "action",
              cell: (row) => (
                <Button asChild variant="outline" size="sm" className="max-md:w-full">
                  <Link to={`/coordinator/verification/${row.id}`} aria-label={t(waits(row) ? "coordinator.queue.reviewOne" : "coordinator.queue.viewOne", { name: row.name })}>
                    {waits(row) ? t("coordinator.queue.review") : t("common.view")}
                  </Link>
                </Button>
              ),
            },
          ]}
        />
      )}
    </main>
  );
}
