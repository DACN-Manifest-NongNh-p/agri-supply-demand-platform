// The versions of the terms that were sent, each opened beside the page.
import { useState } from "react";
import { SectionCard } from "@/components/farmora/display";
import { RecordSheet } from "@/components/farmora/record-sheet";
import { Button } from "@/components/ui/button";
import type { TermVersion } from "@/lib/contract/api";
import type { PartySide } from "@/lib/contract/types";
import { formatDateTime } from "@/lib/format";
import { statusOf } from "@/lib/status";
import { t } from "@/i18n";
import { SIDES } from "./sides";
import { TermsView } from "./TermsView";

export function VersionList({ versions, side }: { versions: TermVersion[]; side: PartySide }) {
  const [openVersion, setOpenVersion] = useState<number | null>(null);
  const shown = versions.find((version) => version.versionNo === openVersion);
  if (versions.length === 0) return null;

  return (
    <>
      <SectionCard title={t("termSheet.review.versions")}>
        <ul className="flex flex-col divide-y">
          {[...versions].reverse().map((version) => (
            <li key={version.versionNo} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span>
                <span className="font-medium">{t("termSheet.review.versionNumber", { version: version.versionNo })}</span>
                <span className="block text-sm text-muted-foreground">
                  {formatDateTime(version.submittedAt)}
                  {version.reviewComment && ` · ${version.reviewComment}`}
                </span>
              </span>
              <Button variant="outline" size="sm" onClick={() => setOpenVersion(version.versionNo)}>
                {t("termSheet.review.openVersion")}
              </Button>
            </li>
          ))}
        </ul>
      </SectionCard>

      <RecordSheet
        open={!!shown}
        onOpenChange={(open) => !open && setOpenVersion(null)}
        title={t("termSheet.review.versionNumber", { version: shown?.versionNo ?? 0 })}
        description={shown ? formatDateTime(shown.submittedAt) : ""}
        badge={shown?.reviewResult ? <span className="text-sm text-muted-foreground">{statusOf(SIDES[side].states, shown.reviewResult === "CONFIRMED" ? "CONFIRMED" : "REVISION_REQUESTED").label}</span> : undefined}
      >
        {shown?.changeReason && <p>{shown.changeReason}</p>}
        {shown && <TermsView terms={shown.terms} />}
      </RecordSheet>
    </>
  );
}
