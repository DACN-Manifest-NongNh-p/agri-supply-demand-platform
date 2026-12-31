import { ArrowRight } from "lucide-react";
import { Reveal } from "./Reveal";
import { SiteFooter } from "@/components/workspace/SiteFooter";
import { registerWithKeycloak } from "@/lib/keycloak";
import "../styles/Closing.css";
import { useContent } from "@/lib/siteContent";
import { t } from "@/i18n";

export function FinalCTA() {
  const c = useContent();
  return (
    <section id="cta" className="cta-section">
      <div className="cta-container">
        <Reveal>
          <h2 className="editorial cta-title">{c("landing.cta.title")}</h2>
          <p className="cta-intro">{c("landing.cta.intro")}</p>
          <div className="cta-actions">
            <button type="button" onClick={() => void registerWithKeycloak().catch(console.error)} className="cta-primary">
              {c("landing.cta.primary")}
              <ArrowRight className="cta-primary-icon" />
            </button>
            <a href="#order-matching" className="cta-secondary">{c("landing.cta.secondary")}</a>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

const FOOTER_LINKS = [
  { label: t("common.home"), to: "#top" },
  { label: t("common.howItWorks"), to: "#how-it-works" },
  { label: t("common.orderMatching"), to: "#order-matching" },
  { label: t("common.procurement"), to: "#procurement" },
  { label: t("common.auctions"), to: "#auction" },
];

export const Footer = () => <SiteFooter home="/" links={FOOTER_LINKS} />;
