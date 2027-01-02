import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { getRoleHomePath } from "@/lib/keycloak";
import { useContent } from "@/lib/siteContent";
import { Reveal } from "./Reveal";

/** The last invitation: sign up, or go to the workspace for a signed-in user. */
export function FinalCTA() {
  const c = useContent();
  return (
    <section id="cta" className="pb-14 md:pb-20">
      <Reveal className="mx-auto max-w-[78rem] px-4">
        <div className="band flex flex-wrap items-center justify-between gap-6 rounded-xl p-6 md:p-8">
          <div className="max-w-xl">
            <h2 className="text-2xl font-semibold">{c("landing.cta.title")}</h2>
            <p className="mt-1.5 text-muted-foreground">{c("landing.cta.intro")}</p>
          </div>
          <div className="flex flex-wrap gap-2 max-sm:w-full max-sm:*:flex-1">
            <Button variant="outline" asChild>
              <Link to="#order-matching">{c("landing.cta.secondary")}</Link>
            </Button>
            <Button asChild>
              <Link to={getRoleHomePath() ?? "/signup"}>
                {c("landing.cta.primary")} <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
