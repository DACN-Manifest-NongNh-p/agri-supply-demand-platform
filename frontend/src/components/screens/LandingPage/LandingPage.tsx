// PUB-01, the public home page.
import { useEffect } from "react";
import { useLocation, useNavigationType } from "react-router-dom";
import { PublicFooter } from "@/components/workspace/PublicFooter";
import { PublicHeader } from "@/components/workspace/PublicHeader";
import { DealStepsSection } from "./sections/DealSteps";
import { FinalCTA } from "./sections/FinalCTA";
import { Hero } from "./sections/Hero";
import { HowItWorks } from "./sections/HowItWorks";
import { mechanismOf } from "./sections/mechanismHash";
import { MechanismsSection } from "./sections/Mechanisms";
import { Overview } from "./sections/Overview";
import { TrustLabelsSection } from "./sections/TrustLabels";

/** Goes to the section in the address, or to the top for a link without one. Changing a tab keeps the place. */
function useSectionScroll() {
  const { hash, key, state } = useLocation();
  const type = useNavigationType();
  useEffect(() => {
    if ((state as { keepScroll?: boolean } | null)?.keepScroll) return;
    const id = mechanismOf(hash) ? "mechanisms" : hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView();
    else if (type !== "POP") window.scrollTo({ top: 0 });
  }, [hash, key, state, type]);
}

export default function LandingPage() {
  useSectionScroll();
  return (
    <div className="landing-page">
      <PublicHeader overPhoto />
      <main>
        <Hero />
        <Overview />
        <HowItWorks />
        <TrustLabelsSection />
        <MechanismsSection />
        <DealStepsSection />
        <FinalCTA />
      </main>
      <PublicFooter />
    </div>
  );
}
