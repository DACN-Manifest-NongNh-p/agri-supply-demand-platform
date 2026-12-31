// The flow in four stops, each one a shortcut to the demo that shows it.
import { CheckCircle2, Gavel, ListOrdered, Megaphone, PlayCircle, ShieldCheck, Truck } from "lucide-react";
import { Reveal, Eyebrow } from "./Reveal";
import "../styles/HowItWorks.css";
import { t } from "@/i18n";

const STOPS = [
  {
    n: "01",
    icon: ShieldCheck,
    title: t("common.verify"),
    body: t("landing.howItWorks.registerGetBusinessChecked"),
    links: [{ label: t("landing.howItWorks.watch"), href: "#verification" }],
  },
  {
    n: "02",
    icon: ListOrdered,
    title: t("common.trade"),
    body: t("landing.howItWorks.pickWayFitsDeal"),
    links: [
      { label: t("landing.howItWorks.marketOrders"), href: "#order-matching", icon: ListOrdered },
      { label: t("landing.howItWorks.askForOffers"), href: "#procurement", icon: Megaphone },
      { label: t("common.auctions"), href: "#auction", icon: Gavel },
    ],
  },
  {
    n: "03",
    icon: CheckCircle2,
    title: t("common.confirm"),
    body: t("landing.howItWorks.buyerSupplierBothSayYesOnly"),
    links: [{ label: t("landing.howItWorks.watch"), href: "#order-matching" }],
  },
  {
    n: "04",
    icon: Truck,
    title: t("landing.howItWorks.deliver"),
    body: t("landing.howItWorks.contractShipmentProofDeliveryAllTracked"),
    links: [{ label: t("landing.howItWorks.watch"), href: "#transactions" }],
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="how-it-works-section">
      <div className="how-it-works-container">
        <Reveal>
          <Eyebrow className="how-it-works-eyebrow">{t("common.howItWorks")}</Eyebrow>
          <h2 className="editorial how-it-works-title">
            {t("landing.howItWorks.fourSteps")} <span>{t("landing.howItWorks.clickOneWatch")}</span>
          </h2>
        </Reveal>

        <ol className="hiw-road">
          {STOPS.map((stop, index) => (
            <Reveal as="li" key={stop.n} delay={index * 80} className="hiw-stop">
              <span className="hiw-icon">
                <stop.icon size={22} />
              </span>
              <span className="hiw-n">{stop.n}</span>
              <h3 className="hiw-title">{stop.title}</h3>
              <p className="hiw-body">{stop.body}</p>
              <div className="hiw-links">
                {stop.links.map((link) => {
                  const Icon = "icon" in link && link.icon ? link.icon : PlayCircle;
                  return (
                    <a key={link.label} href={link.href} className="hiw-link">
                      <Icon size={15} /> {link.label}
                    </a>
                  );
                })}
              </div>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}
