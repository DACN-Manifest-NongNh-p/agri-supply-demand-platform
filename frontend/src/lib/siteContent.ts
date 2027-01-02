// The text of the public home page, by key. A line break ("\n") in a title starts its second line.
import { useSite } from "@/lib/site";
import { t, translated } from "@/i18n";

const DEFAULTS: Record<string, string> = translated(() => ({
  "landing.hero.eyebrow": t("landing.content.onlineMarketFreshProduce"),
  "landing.hero.title": t("landing.content.farmsSellBusinessesBuyFarmoraConnects"),
  "landing.hero.description": t("landing.content.farmsCooperativesListProduceHarvestedSupermarkets"),
  "landing.hero.primaryCta": t("landing.content.exploreFarmora"),
  "landing.hero.secondaryCta": t("common.howItWorks"),
  "landing.hero.asideTitle": t("landing.content.whoUsesFarmora"),
  "landing.hero.asideText": t("landing.content.suppliersFarmsCooperativesGrowersGroupsBuyers"),
  "landing.howItWorks.title": t("landing.content.verifiedPartiesDeliveredGoodsOneConnected"),
  "landing.cta.title": t("landing.content.startTradingVerifiedPartners"),
  "landing.cta.intro": t("landing.content.registerVerifyBusinessTradeThroughChannel"),
  "landing.cta.primary": t("landing.content.getStarted"),
  "landing.cta.secondary": t("landing.content.seeTheChannels"),
}));

export function contentDefault(key: string) {
  return DEFAULTS[key] ?? "";
}

/** Text for a content key: the version stored on the server if there is one, else the default. */
export function useContent() {
  const { content } = useSite();
  return (key: string) => content[key] ?? contentDefault(key);
}
