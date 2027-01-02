// The footer of every page: the brand and its promise, the main pages, and one closing line.
import { Link } from "react-router-dom";
import { Sprig } from "@/components/farmora/crop-art";
import { cn } from "@/lib/utils";
import { Brand } from "./Brand";
import { t } from "@/i18n";

type Props = {
  home: string;
  /** Page addresses; "#section" for a part of the current page. */
  links: { label: string; to: string }[];
  /** The area has a menu at the bottom of a phone's screen: leave room for it. */
  bottomMenu?: boolean;
};

export function SiteFooter({ home, links, bottomMenu }: Props) {
  const link = "rounded-sm text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/60";
  return (
    <footer data-nav-chrome className={cn("soft relative mt-auto overflow-hidden border-t pt-10 text-base md:pt-12 md:pb-6", bottomMenu ? "pb-36" : "pb-24")}>
      <Sprig className="absolute -bottom-10 left-[38%] size-60 text-primary/5 max-md:hidden" />
      <div className="relative mx-auto max-w-[78rem] px-4 md:max-[86rem]:pr-20">
        <div className="grid gap-8 md:grid-cols-[minmax(15rem,1fr)_fit-content(36rem)] md:gap-16">
          <div className="max-w-sm">
            <Brand to={home} label={t("common.farmora")} />
            <p className="mt-3 text-muted-foreground">{t("workspace.marketAgriculturalProduceWhereVerifiedBuyers")}</p>
          </div>
          <nav aria-label={t("workspace.footer")} className="flex flex-wrap content-start gap-x-8 gap-y-3 md:justify-end md:pt-1">
            {links.map(({ label, to }) =>
              to.startsWith("#") ? (
                <a key={to} href={to} className={link}>
                  {label}
                </a>
              ) : (
                <Link key={to} to={to} className={link}>
                  {label}
                </Link>
              ),
            )}
          </nav>
        </div>
        <div className="mt-8 flex flex-wrap justify-between gap-x-6 gap-y-1 border-t pt-4 text-sm text-muted-foreground">
          <span>{t("common.yearFarmora", { year: new Date().getFullYear() })}</span>
          <span>{t("workspace.verifyTradeConfirmDeliver")}</span>
        </div>
      </div>
    </footer>
  );
}
