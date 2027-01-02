import { MapPinCheck, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { LandingSection } from "./Section";
import { t, translated } from "@/i18n";

const LABELS = translated(() => [
  { icon: ShieldCheck, name: t("landing.trustLabels.identity"), means: t("landing.trustLabels.identityMeans"), not: t("landing.trustLabels.identityNot") },
  { icon: MapPinCheck, name: t("landing.trustLabels.origin"), means: t("landing.trustLabels.originMeans"), not: t("landing.trustLabels.originNot") },
]);

/** What the two labels of Farmora say, and what they do not promise. */
export function TrustLabelsSection() {
  return (
    <LandingSection id="verification" eyebrow={t("landing.showcase.trustedParties")} title={t("landing.trustLabels.title")}>
      <ul className="grid gap-4 md:grid-cols-2">
        {LABELS.map(({ icon: Icon, name, means, not }) => (
          <li key={name}>
            <Card className="h-full">
              <CardContent className="grid gap-4">
                <Badge className="h-7 bg-success-soft px-3 text-sm text-success">
                  <Icon aria-hidden="true" /> {name}
                </Badge>
                <dl className="grid gap-x-4 gap-y-1 sm:grid-cols-[7.5rem_minmax(0,1fr)] sm:gap-y-4">
                  <dt className="font-semibold">{t("landing.trustLabels.means")}</dt>
                  <dd className="max-sm:mb-2">{means}</dd>
                  <dt className="font-semibold">{t("landing.trustLabels.notMeans")}</dt>
                  <dd className="text-muted-foreground">{not}</dd>
                </dl>
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>
    </LandingSection>
  );
}
