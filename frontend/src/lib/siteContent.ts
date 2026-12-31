// Page text an admin can change in /admin/content. Each field has a key, where it shows, and the
// default text; the server only stores changed values, so clearing a field restores its default.
// A line break ("\n") in a title starts its second line.
import { useSite } from "@/lib/site";
import { t } from "@/i18n";

export type ContentField = {
  key: string;
  group: string;
  label: string;
  defaultValue: string;
  multiline?: boolean;
  /** Shown under the field in the editor. */
  hint?: string;
  maxLength: number;
};

const TITLE_HINT = t("landing.content.pressEnterStartSecondLine");

export const CONTENT_FIELDS: ContentField[] = [
  { group: t("landing.content.hero"), key: "landing.hero.eyebrow", label: t("landing.content.smallHeading"), defaultValue: t("landing.content.onlineMarketFreshProduce"), maxLength: 60 },
  { group: t("landing.content.hero"), key: "landing.hero.title", label: t("landing.content.title"), defaultValue: t("landing.content.farmsSellBusinessesBuyFarmoraConnects"), multiline: true, hint: TITLE_HINT, maxLength: 90 },
  {
    group: t("landing.content.hero"),
    key: "landing.hero.description",
    label: t("common.description"),
    defaultValue:
      t("landing.content.farmsCooperativesListProduceHarvestedSupermarkets"),
    multiline: true,
    maxLength: 320,
  },
  { group: t("landing.content.hero"), key: "landing.hero.primaryCta", label: t("landing.content.mainButton"), defaultValue: t("landing.content.see30Seconds"), maxLength: 30 },
  { group: t("landing.content.hero"), key: "landing.hero.secondaryCta", label: t("landing.content.secondButton"), defaultValue: t("common.howItWorks"), maxLength: 30 },
  { group: t("landing.content.hero"), key: "landing.hero.asideTitle", label: t("landing.content.sideNoteTitle"), defaultValue: t("landing.content.whoUsesFarmora"), maxLength: 40 },
  {
    group: t("landing.content.hero"),
    key: "landing.hero.asideText",
    label: t("landing.content.sideNoteText"),
    defaultValue: t("landing.content.suppliersFarmsCooperativesGrowersGroupsBuyers"),
    multiline: true,
    maxLength: 220,
  },
  { group: t("landing.content.sections"), key: "landing.howItWorks.title", label: t("landing.content.howItWorksTitle"), defaultValue: t("landing.content.verifiedPartiesDeliveredGoodsOneConnected"), multiline: true, hint: TITLE_HINT, maxLength: 100 },
  { group: t("landing.content.callToAction"), key: "landing.cta.title", label: t("landing.content.title"), defaultValue: t("landing.content.startTradingVerifiedPartners"), maxLength: 80 },
  { group: t("landing.content.callToAction"), key: "landing.cta.intro", label: t("landing.content.text"), defaultValue: t("landing.content.registerVerifyBusinessTradeThroughChannel"), multiline: true, maxLength: 200 },
  { group: t("landing.content.callToAction"), key: "landing.cta.primary", label: t("landing.content.mainButton"), defaultValue: t("landing.content.getStarted"), maxLength: 30 },
  { group: t("landing.content.callToAction"), key: "landing.cta.secondary", label: t("landing.content.secondButton"), defaultValue: t("landing.content.seeTheChannels"), maxLength: 30 },
];

const DEFAULTS = new Map(CONTENT_FIELDS.map((field) => [field.key, field.defaultValue]));

export function contentDefault(key: string) {
  return DEFAULTS.get(key) ?? "";
}

/** Text for a content key: the admin's version if there is one, else the default. */
export function useContent() {
  const { content } = useSite();
  return (key: string) => content[key] ?? contentDefault(key);
}
