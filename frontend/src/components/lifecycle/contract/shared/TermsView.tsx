// The additional terms in three groups. Against an earlier version, what changed is marked and the old value kept.
import { DetailList, SectionCard } from "@/components/farmora/display";
import { ToneBadge } from "@/components/farmora/status-badge";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { changedFields, TERM_FIELDS, TERM_GROUPS, type TermField } from "@/lib/contract/termFields";
import type { AdditionalTerms } from "@/lib/contract/types";
import { t } from "@/i18n";

export function TermsView({ terms, previous }: { terms: AdditionalTerms; previous?: AdditionalTerms }) {
  const changed = new Set(previous ? changedFields(terms, previous) : []);
  const items = (fields: TermField[]) =>
    fields.map((field): [string, React.ReactNode] => [
      field.label,
      <span className={changed.has(field.path) ? "-mx-1.5 block rounded-md bg-warning-soft px-1.5 py-0.5 whitespace-pre-line" : "block whitespace-pre-line"}>
        {field.value(terms)}
        {previous && changed.has(field.path) && <span className="block text-sm font-normal text-muted-foreground">{t("termSheet.review.previousValue", { value: field.value(previous) })}</span>}
      </span>,
    ]);

  return (
    <div className="flex flex-col gap-4">
      {TERM_GROUPS.map((group) => {
        const fields = TERM_FIELDS.filter((field) => field.group === group.key);
        const core = fields.filter((field) => !field.extended);
        const extended = fields.filter((field) => field.extended);
        const count = fields.filter((field) => changed.has(field.path)).length;
        return (
          <SectionCard key={group.key} title={group.label} action={count > 0 ? <ToneBadge tone="warning">{t("termSheet.review.changeCount", { count })}</ToneBadge> : undefined}>
            <DetailList items={items(core)} />
            <Accordion type="single" collapsible defaultValue={extended.some((field) => changed.has(field.path)) ? "more" : undefined}>
              <AccordionItem value="more" className="border-b-0">
                <AccordionTrigger>{t("termSheet.review.moreTerms")}</AccordionTrigger>
                <AccordionContent>
                  <DetailList items={items(extended)} />
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </SectionCard>
        );
      })}
    </div>
  );
}
