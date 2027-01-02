// SUP-11, first half: the supplier writes the terms in three parts, keeps a draft and sends versions to the buyer.
import { LifeBuoy, Plus, TriangleAlert, X } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { DateRangePicker } from "@/components/farmora/date-picker";
import { ConfirmDialog, ReasonDialog } from "@/components/farmora/dialogs";
import { DetailList, Notice } from "@/components/farmora/display";
import { FormField, FormSection, NumberInput } from "@/components/farmora/form";
import { PageHeader } from "@/components/farmora/page-header";
import { StatusBadge } from "@/components/farmora/status-badge";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { fullTerms, termSheetApi, type TermSheetView, type TermVersion } from "@/lib/contract/api";
import { COST_BEARER_LABEL, DELIVERY_METHOD_LABEL, kg, perKg, vnd } from "@/lib/contract/labels";
import { deliveryWindow, method, TERM_GROUPS, tolerance, type TermGroup } from "@/lib/contract/termFields";
import type { AdditionalTerms, PaymentInstalment } from "@/lib/contract/types";
import { validateAdditionalTerms, type FieldErrors } from "@/lib/contract/validation";
import { formatDateTime } from "@/lib/format";
import { dataLabel, t } from "@/i18n";
import { failed } from "../shared/sides";
import { TermsView } from "../shared/TermsView";
import { VersionList } from "../shared/VersionList";
import { PartyLink } from "@/components/parties/PartyLink";

type Props = {
  code: string;
  /** The other side's account, for the link on its name. */
  partnerId: string;
  sheet: TermSheetView;
  versions: TermVersion[];
  onChanged: () => void;
  onAskCoordinator: (reason: string) => void;
};

/** Fields folded away under "more terms"; a part opens by itself when one of them is wrong. */
const EXTENDED = [
  "packaging.material",
  "storage.temperature",
  "storage.preHandoverRequirement",
  "inspection.method",
  "inspection.timingAndLocation",
  "rejection.conditions",
];

const partOf = (path: string): TermGroup | null => {
  const group = path.split(".")[0];
  if (group === "acceptance" || group === "inspection" || group === "rejection") return "quality";
  if (group === "settlement" || group === "otherTerms") return "payment";
  return group === "changeReason" ? null : "delivery";
};

const localDate = (iso: string) => {
  if (!iso) return undefined;
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day);
};

const isoDate = (date: Date | undefined) =>
  date ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}` : "";

function Choices({ label, value, options, error, onChange }: { label: string; value: string; options: Record<string, string>; error?: string; onChange: (value: string) => void }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      <RadioGroup value={value} onValueChange={onChange} aria-invalid={!!error}>
        {Object.entries(options).map(([key, text]) => (
          <label key={key} className="flex cursor-pointer items-center gap-2">
            <RadioGroupItem value={key} />
            {text}
          </label>
        ))}
      </RadioGroup>
      {error && <FieldError>{error}</FieldError>}
    </fieldset>
  );
}

function Editor({ code, sheet, onChanged }: Pick<Props, "code" | "sheet" | "onChanged">) {
  const [terms, setTerms] = useState(() => {
    const stored = fullTerms(sheet.terms);
    if (stored.acceptance.criteria.length === 0) stored.acceptance = { ...stored.acceptance, criteria: [""] };
    return stored;
  });
  const [reason, setReason] = useState("");
  const [part, setPart] = useState<TermGroup>("delivery");
  const [more, setMore] = useState("");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const revising = sheet.status === "REVISION_REQUESTED";

  const problems: FieldErrors = validateAdditionalTerms(terms);
  if (revising && !reason.trim()) problems.changeReason = t("contract.summarizeChangedResponseBuyersRequest");
  const errors: FieldErrors = tried ? problems : {};
  const wrong = (group: TermGroup) => Object.keys(errors).some((path) => partOf(path) === group);
  const hidden = (group: TermGroup) => Object.keys(problems).some((path) => partOf(path) === group && EXTENDED.includes(path));

  const edit = <G extends keyof AdditionalTerms>(group: G, patch: Partial<AdditionalTerms[G]>) =>
    setTerms((current) => ({ ...current, [group]: { ...current[group], ...patch } }));

  const go = (next: TermGroup, open: boolean) => {
    setPart(next);
    setMore(open ? "more" : "");
    top.current?.scrollIntoView({ block: "nearest" });
  };

  const showProblems = () => {
    setTried(true);
    const first = TERM_GROUPS.find((group) => Object.keys(problems).some((path) => partOf(path) === group.key));
    if (first) go(first.key, hidden(first.key));
    toast.error(t("termSheet.pleaseCompleteHighlightedRequiredFields"));
  };

  const save = async () => {
    setBusy(true);
    try {
      await termSheetApi.save(code, terms);
      toast.success(t("termSheet.draftSaved"));
    } catch (problem) {
      failed(problem, onChanged);
    } finally {
      setBusy(false);
    }
  };

  const send = async () => {
    setBusy(true);
    try {
      await termSheetApi.save(code, terms);
      await termSheetApi.submit(code, reason.trim());
      toast.success(t("termSheet.write.sent"));
      onChanged();
    } catch (problem) {
      failed(problem, onChanged);
    } finally {
      setBusy(false);
    }
  };

  const text = (path: string, label: string, options: { placeholder?: string; optional?: boolean; multiline?: boolean; wide?: boolean } = {}) => {
    const [group, key] = path.split(".") as [keyof AdditionalTerms, string];
    const value = (terms[group] as unknown as Record<string, string>)[key];
    return (
      <FormField label={label} error={errors[path]} optional={options.optional} className={options.wide ? "sm:col-span-2" : undefined}>
        {(control) => {
          const props = {
            ...control,
            maxLength: 1000,
            placeholder: options.placeholder,
            value,
            onChange: (event: { target: { value: string } }) => edit(group, { [key]: event.target.value } as never),
          };
          return options.multiline ? <Textarea rows={2} {...props} /> : <Input {...props} />;
        }}
      </FormField>
    );
  };

  const extended = (children: React.ReactNode) => (
    <Accordion type="single" collapsible value={more} onValueChange={setMore}>
      <AccordionItem value="more" className="rounded-xl border bg-card px-4">
        <AccordionTrigger>{t("termSheet.review.moreTerms")}</AccordionTrigger>
        <AccordionContent>
          <div className="grid gap-4 pt-1 sm:grid-cols-2">{children}</div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );

  const { criteria } = terms.acceptance;
  const setCriteria = (next: string[]) => edit("acceptance", { criteria: next });
  const { instalments } = terms.settlement;
  const setInstalments = (next: PaymentInstalment[]) => edit("settlement", { instalments: next });
  const setInstalment = (index: number, patch: Partial<PaymentInstalment>) => setInstalments(instalments.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  const total = instalments.reduce((sum, item) => sum + (Number(item.percent) || 0), 0);
  const next = TERM_GROUPS[TERM_GROUPS.findIndex((group) => group.key === part) + 1];
  const { deliveryFrom, deliveryTo } = terms.transportation;

  return (
    <>
      <div ref={top} className="scroll-mt-24">
        <Tabs value={part} onValueChange={(value) => go(value as TermGroup, tried && hidden(value as TermGroup))}>
          <div className="max-w-full overflow-x-auto pb-1.5">
            <TabsList>
              {TERM_GROUPS.map((group, index) => (
                <TabsTrigger key={group.key} value={group.key} className="flex-none">
                  {t("termSheet.write.tab", { number: index + 1, name: group.label })}
                  {wrong(group.key) && <TriangleAlert className="text-destructive" aria-label={t("termSheet.write.hasProblems")} />}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>

          <TabsContent value="delivery" className="flex flex-col gap-4 pt-2">
            <FormSection title={TERM_GROUPS[0].label}>
              {text("packaging.specification", t("common.specification"), { placeholder: t("termSheet.eG20KgLinedCrates"), wide: true })}
              {text("transportation.deliveryLocation", t("common.deliveryLocation"), { wide: true })}
              <FormField label={t("common.window")} error={errors["transportation.deliveryWindow"]} className="sm:col-span-2">
                {(control) => (
                  <DateRangePicker
                    {...control}
                    value={deliveryFrom ? { from: localDate(deliveryFrom), to: localDate(deliveryTo) } : undefined}
                    onChange={(range) => edit("transportation", { deliveryFrom: isoDate(range?.from), deliveryTo: isoDate(range?.to) })}
                  />
                )}
              </FormField>
              <Choices
                label={t("common.method")}
                value={terms.transportation.deliveryMethod}
                options={DELIVERY_METHOD_LABEL}
                error={errors["transportation.deliveryMethod"]}
                onChange={(value) => edit("transportation", { deliveryMethod: value as never })}
              />
              <Choices
                label={t("termSheet.transportPaidBy")}
                value={terms.transportation.transportCostBy}
                options={COST_BEARER_LABEL}
                error={errors["transportation.transportCostBy"]}
                onChange={(value) => edit("transportation", { transportCostBy: value as never })}
              />
            </FormSection>
            {extended(
              <>
                {text("packaging.material", t("common.material"), { placeholder: t("termSheet.eGVentilatedPlasticCrates") })}
                {text("packaging.unitWeight", t("common.unitWeight"), { optional: true })}
                {text("packaging.labelling", t("common.labelling"), { optional: true, placeholder: t("termSheet.lotCodeHarvestDateNetWeight") })}
                {text("storage.temperature", t("common.temperature"))}
                {text("storage.humidityAndVentilation", t("common.humidityVentilation"), { optional: true })}
                {text("storage.preHandoverRequirement", t("common.preHandover"), { placeholder: t("termSheet.eGPreCooledPackhouseWithin") })}
                {text("transportation.vehicleAndLoading", t("termSheet.vehicleLoading"), { optional: true, placeholder: t("termSheet.eGRefrigeratedTruckSupplierLoads"), wide: true })}
              </>,
            )}
          </TabsContent>

          <TabsContent value="quality" className="flex flex-col gap-4 pt-2">
            <FormSection title={TERM_GROUPS[1].label}>
              <fieldset className="flex flex-col gap-2 sm:col-span-2">
                <legend className="mb-2 text-sm font-medium">{t("common.acceptanceCriteria")}</legend>
                {criteria.map((line, index) => (
                  <div key={index} className="flex gap-2">
                    <Input
                      aria-label={t("termSheet.write.criterionNumber", { number: index + 1 })}
                      maxLength={1000}
                      value={line}
                      onChange={(event) => setCriteria(criteria.map((item, i) => (i === index ? event.target.value : item)))}
                    />
                    <Button type="button" variant="outline" size="icon" disabled={criteria.length === 1} aria-label={t("termSheet.write.removeCriterion", { number: index + 1 })} onClick={() => setCriteria(criteria.filter((_, i) => i !== index))}>
                      <X />
                    </Button>
                  </div>
                ))}
                <Button type="button" variant="outline" size="sm" className="self-start" onClick={() => setCriteria([...criteria, ""])}>
                  <Plus /> {t("termSheet.write.addCriterion")}
                </Button>
                {errors["acceptance.criteria"] && <FieldError>{errors["acceptance.criteria"]}</FieldError>}
              </fieldset>
              <FormField label={t("common.tolerance")} hint="0–20%" error={errors["acceptance.tolerancePercent"]}>
                {(control) => (
                  <Input
                    {...control}
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={20}
                    step="0.5"
                    className="tabular"
                    value={terms.acceptance.tolerancePercent ?? ""}
                    onChange={(event) => edit("acceptance", { tolerancePercent: (event.target.value === "" ? null : Number(event.target.value)) as number })}
                  />
                )}
              </FormField>
              {text("acceptance.acceptanceWindow", t("termSheet.review.acceptanceWindow"), { placeholder: t("termSheet.within24hOfArrival") })}
              {text("rejection.handlingProcedure", t("termSheet.write.rejectedHandling"), { multiline: true, wide: true })}
            </FormSection>
            {extended(
              <>
                {text("inspection.method", t("common.inspection"), { placeholder: t("termSheet.eGVisualCheck5Random") })}
                {text("inspection.timingAndLocation", t("termSheet.timingLocation"), { placeholder: t("termSheet.eGUponArrivalBuyersReceiving") })}
                {text("inspection.evaluationNotes", t("termSheet.review.evaluationNotes"), { optional: true, multiline: true, wide: true })}
                {text("rejection.conditions", t("common.rejection"), { placeholder: t("termSheet.whenPartialFullRejectionApplies"), multiline: true, wide: true })}
              </>,
            )}
          </TabsContent>

          <TabsContent value="payment" className="flex flex-col gap-4 pt-2">
            <FormSection title={TERM_GROUPS[2].label}>
              {text("settlement.paymentMethod", t("termSheet.review.paymentMethod"), { wide: true })}
              <fieldset className="flex flex-col gap-3 sm:col-span-2">
                <legend className="mb-2 text-sm font-medium">{t("common.instalments")}</legend>
                {instalments.map((item, index) => (
                  <div key={index} className="grid items-end gap-2 rounded-lg border p-3 sm:grid-cols-[minmax(0,1fr)_8rem_10rem_auto]">
                    <FormField label={t("termSheet.instalmentName")}>
                      {(control) => <Input {...control} maxLength={1000} value={item.label} onChange={(event) => setInstalment(index, { label: event.target.value })} />}
                    </FormField>
                    <FormField label={t("termSheet.share")}>
                      {(control) => <NumberInput {...control} unit="%" value={item.percent ?? null} onChange={(percent) => setInstalment(index, { percent: percent as number })} />}
                    </FormField>
                    <FormField label={t("termSheet.dueDays")}>
                      {(control) => <NumberInput {...control} unit={t("termSheet.write.days")} value={item.dueDays ?? null} onChange={(dueDays) => setInstalment(index, { dueDays: dueDays as number })} />}
                    </FormField>
                    <Button type="button" variant="outline" size="icon" disabled={instalments.length === 1} aria-label={t("termSheet.write.removeInstalmentNumber", { number: index + 1 })} onClick={() => setInstalments(instalments.filter((_, i) => i !== index))}>
                      <X />
                    </Button>
                  </div>
                ))}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => setInstalments([...instalments, { label: "", percent: null as never, dueDays: null as never }])}>
                    <Plus /> {t("termSheet.addInstalment")}
                  </Button>
                  <p className={total === 100 ? "tabular font-medium" : "tabular font-medium text-destructive"}>{t("termSheet.totalTotalPercent", { totalPercent: total })}</p>
                </div>
                {errors["settlement.instalments"] && <FieldError>{errors["settlement.instalments"]}</FieldError>}
              </fieldset>
            </FormSection>
            {extended(
              <>
                {text("settlement.requiredDocuments", t("common.documents"), { optional: true, wide: true })}
                {text("otherTerms.penalties", t("common.penalties"), { optional: true, multiline: true, placeholder: t("termSheet.eG01PerDay"), wide: true })}
                {text("otherTerms.disputeResolution", t("common.disputeResolution"), { optional: true, multiline: true, wide: true })}
                {text("otherTerms.notes", t("common.notes"), { optional: true, multiline: true, wide: true })}
              </>,
            )}
          </TabsContent>
        </Tabs>
      </div>

      {revising && (
        <FormField label={t("termSheet.write.whatChanged")} error={errors.changeReason}>
          {(control) => <Textarea {...control} rows={2} maxLength={1000} placeholder={t("termSheet.brieflyStateUpdated")} value={reason} onChange={(event) => setReason(event.target.value)} />}
        </FormField>
      )}

      <div className="sticky bottom-[var(--bottom-menu,0px)] z-20 -mx-4 flex flex-wrap items-center justify-between gap-3 border-t bg-card p-3 pr-20 sm:mx-0 sm:rounded-xl sm:border">
        <p className="text-sm text-muted-foreground">
          {sheet.dueAt && t("termSheet.write.dueBy", { time: formatDateTime(sheet.dueAt) })}
          {sheet.overdue && <span className="ml-2 font-medium text-destructive">{t("common.overdue")}</span>}
        </p>
        <div className="flex flex-wrap gap-2 max-sm:w-full max-sm:*:flex-1">
          <Button variant="outline" disabled={busy} onClick={() => void save()}>
            {t("common.saveDraft")}
          </Button>
          {next && (
            <Button variant="outline" onClick={() => go(next.key, tried && hidden(next.key))}>
              {t("termSheet.write.next")}
            </Button>
          )}
          {Object.keys(problems).length > 0 ? (
            <Button disabled={busy} onClick={showProblems}>
              {t("termSheet.write.send")}
            </Button>
          ) : (
            <ConfirmDialog
              trigger={<Button disabled={busy}>{t("termSheet.write.send")}</Button>}
              title={t("termSheet.write.sendTitle")}
              description={t("termSheet.write.sendHint")}
              confirmLabel={t("termSheet.write.sendConfirm")}
              facts={[
                [t("common.window"), deliveryWindow(terms)],
                [t("common.method"), method(terms)],
                [t("common.tolerance"), tolerance(terms)],
                [t("termSheet.write.instalmentCount"), instalments.length],
              ]}
              onConfirm={() => void send()}
            />
          )}
        </div>
      </div>
    </>
  );
}

export function TermsEditor({ code, partnerId, sheet, versions, onChanged, onAskCoordinator }: Props) {
  const writable = sheet.status === "PENDING_SUPPLIER_INPUT" || sheet.status === "REVISION_REQUESTED";
  const deal = sheet.transaction;
  const sent = versions.find((version) => version.versionNo === sheet.currentVersion);

  return (
    <>
      <PageHeader
        title={t("termSheet.review.title", { code })}
        crumbs={[
          { label: t("common.contracts"), to: "/supplier/contracts" },
          { label: code, to: `/supplier/transactions/${code}` },
        ]}
        badge={<StatusBadge group="supplierContract" code={sheet.status} />}
        description={writable ? t("termSheet.write.description") : t("termSheet.write.sentDescription", { version: sheet.currentVersion })}
        actions={
          <ReasonDialog
            reader={t("buyer.transactions.coordinatorReader")}
            trigger={
              <Button variant="outline">
                <LifeBuoy /> {t("buyer.transactions.askCoordinator")}
              </Button>
            }
            title={t("buyer.transactions.askCoordinatorTitle")}
            description={t("buyer.transactions.askCoordinatorHint")}
            confirmLabel={t("common.sendRequest")}
            onConfirm={onAskCoordinator}
          />
        }
      />

      <div className="flex flex-col gap-4">
        {sheet.revisionRounds >= 2 && <Notice tone="warning" title={t("termSheet.review.manyRounds")} />}
        {sheet.status === "REVISION_REQUESTED" && (
          <Notice tone="warning" title={t("termSheet.write.revisionAsked")}>
            {sheet.lastComment}
          </Notice>
        )}
        {sheet.status === "PENDING_BUYER_REVIEW" && <Notice tone="info" title={t("termSheet.write.waitingBuyer")} />}

        <Card className="band ring-0">
          <CardContent>
            <h2 className="mb-3 font-semibold">{t("termSheet.write.lockedPart")}</h2>
            <DetailList
              columns={4}
              items={[
                [t("common.buyer"), <PartyLink userId={partnerId} name={deal.buyerName} />],
                [t("common.product"), `${dataLabel(deal.crop)} · ${dataLabel(deal.variety)}`],
                [t("common.supplyLot"), deal.lotCode],
                [t("common.quantity"), kg(deal.quantity)],
                [t("contract.unitPrice"), perKg(deal.agreedPrice)],
                [t("common.totalValue"), vnd(deal.totalAmount)],
                [t("termSheet.review.orderQuality"), deal.qualitySummary || "—"],
                [t("termSheet.review.orderDelivery"), deal.basicDeliveryTerms],
              ]}
            />
          </CardContent>
        </Card>

        {writable ? (
          <Editor key={`${code}-${sheet.currentVersion}-${sheet.status}`} code={code} sheet={sheet} onChanged={onChanged} />
        ) : (
          sent && <TermsView terms={sent.terms} />
        )}
        <VersionList versions={versions} side="SUPPLIER" />
      </div>
    </>
  );
}
