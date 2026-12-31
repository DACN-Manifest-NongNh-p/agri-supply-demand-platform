// A date control that looks the same in every browser: typed day/month/year segments and a calendar pop-up.
// Values are ISO days ("2026-12-25"), or "" for none, as with <input type="date">. A day outside min/max shows an
// error at once but, unlike the native input, does not stop the form: the form checks its own values on submit.
import { parseDate, type CalendarDate } from "@internationalized/date";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import {
  Button,
  Calendar,
  CalendarCell,
  CalendarGrid,
  DateInput,
  DatePicker,
  DateSegment,
  Dialog,
  FieldError,
  Group,
  Heading,
  I18nProvider,
  Label,
  Popover,
} from "react-aria-components";
import "./date-field.css";
import { LOCALE, t } from "@/i18n";

type Props = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
};

/** Null for an empty or malformed day: values can come from the page address. */
function toDate(iso: string | undefined): CalendarDate | null {
  if (!iso) return null;
  try {
    return parseDate(iso);
  } catch {
    return null;
  }
}

const shown = (date: CalendarDate) => date.toDate("UTC").toLocaleDateString(LOCALE, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export function DateField({ label, value, onChange, min, max }: Props) {
  const earliest = toDate(min);
  const latest = toDate(max);
  return (
    <I18nProvider locale={LOCALE}>
      <DatePicker
        className="df"
        // How the assistant sees the control: one date input, not three number parts and a button.
        data-agent={label}
        data-date={value}
        value={toDate(value)}
        onChange={(date) => onChange(date?.toString() ?? "")}
        minValue={earliest ?? undefined}
        maxValue={latest ?? undefined}
        shouldForceLeadingZeros
        validationBehavior="aria"
      >
        <Label className="df-label">{label}</Label>
        {/* Takes a whole ISO day from the assistant (chatbot/agent/actions.ts); people use the parts below. */}
        <input type="date" hidden value={value} onChange={(event) => onChange(event.target.value)} />
        <Group className="df-box">
          <DateInput className="df-input">{(segment) => <DateSegment className="df-segment" segment={segment} />}</DateInput>
          <Button className="df-open">
            <CalendarDays size={16} aria-hidden="true" />
          </Button>
        </Group>
        {/* The library's own messages write the limit month first, unlike the field. */}
        <FieldError className="df-error">
          {({ validationDetails, defaultChildren }) => {
            if (validationDetails.rangeOverflow && latest) return t("controls.chooseOrEarlier", { latest: shown(latest) });
            if (validationDetails.rangeUnderflow && earliest) return t("controls.chooseOrLater", { earliest: shown(earliest) });
            return defaultChildren;
          }}
        </FieldError>
        <Popover className="df-pop">
          <Dialog className="df-dialog">
            <Calendar>
              <header className="df-cal-head">
                <Button slot="previous">
                  <ChevronLeft size={16} aria-hidden="true" />
                </Button>
                <Heading />
                <Button slot="next">
                  <ChevronRight size={16} aria-hidden="true" />
                </Button>
              </header>
              <CalendarGrid>{(date) => <CalendarCell className="df-day" date={date} />}</CalendarGrid>
            </Calendar>
          </Dialog>
        </Popover>
      </DatePicker>
    </I18nProvider>
  );
}
