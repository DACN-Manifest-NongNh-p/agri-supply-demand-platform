import type { SupplyLot } from "../model/types";
import { Pill } from "./parts";
import { dataLabel, t } from "@/i18n";

export function LotEvidence({ lot }: { lot: Pick<SupplyLot, "qualityEvidence" | "certifications" | "puc"> }) {
  return (
    <span className="bf-evidence">
      <Pill tone={lot.qualityEvidence === "DOCUMENT_VERIFIED" ? "good" : "neutral"}>{lot.qualityEvidence === "DOCUMENT_VERIFIED" ? t("buyer.market.qualityDocumentVerified") : t("buyer.market.qualitySelfDeclared")}</Pill>
      {lot.certifications.map((cert) => (
        <Pill key={cert} tone="info">
          {dataLabel(cert)}
        </Pill>
      ))}
      {lot.puc && <Pill tone="muted">{lot.puc}</Pill>}
    </span>
  );
}
