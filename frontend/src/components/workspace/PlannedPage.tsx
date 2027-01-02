import { EmptyState } from "@/components/farmora/display";
import { t } from "@/i18n";

/** Stands in for a page the menus already point to. */
export function PlannedPage() {
  return (
    <main className="mx-auto w-full max-w-[78rem] px-4 py-10">
      <EmptyState title={t("workspace.pageNotReady")} description={t("workspace.pageNotReadyHint")} />
    </main>
  );
}
