import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import heroImage from "@/assets/hero-harvest.jpg";
import "../styles/Hero.css";
import { getRoleHome } from "@/lib/keycloak";
import { useContent } from "@/lib/siteContent";
import { Lines } from "./ContentText";
import { t } from "@/i18n";

export function Hero() {
  const c = useContent();
  // Signed in with a role: the first button leads into the workspace and takes the place of "How it works".
  const home = getRoleHome();
  return (
    <section data-under-bar className="hero-section">
      <img
        src={heroImage}
        alt={t("landing.hero.farmersHarvestingFreshVegetablesSunrise")}
        width={1920}
        height={1280}
        className="hero-bg"
      />
      <div className="hero-overlay-1" />
      <div className="hero-overlay-2" />

      <div className="hero-content">
        <div>
          <div className="hero-content-text">
            <p className="hero-eyebrow">{c("landing.hero.eyebrow")}</p>
            <h1>
              <Lines text={c("landing.hero.title")} />
            </h1>
            <p className="hero-description">{c("landing.hero.description")}</p>
            <div className="hero-buttons">
              {home && (
                <Link to={home.path} className="hero-button hero-button-primary">
                  {t("landing.navigation.openWorkspace")}
                  <ArrowRight size={16} />
                </Link>
              )}
              <a href="#what" className={`hero-button ${home ? "hero-button-secondary" : "hero-button-primary"}`}>
                {c("landing.hero.primaryCta")}
                {!home && <ArrowRight size={16} />}
              </a>
              {!home && <a href="#how-it-works" className="hero-button hero-button-secondary">{c("landing.hero.secondaryCta")}</a>}
            </div>
          </div>

          <aside className="hero-aside">
            <p className="hero-aside-title">{c("landing.hero.asideTitle")}</p>
            <p className="hero-aside-text">{c("landing.hero.asideText")}</p>
            <a href="#what" className="hero-aside-link">
              {t("landing.hero.learnMore")} <ArrowRight size={14} />
            </a>
          </aside>
        </div>
      </div>
    </section>
  );
}
