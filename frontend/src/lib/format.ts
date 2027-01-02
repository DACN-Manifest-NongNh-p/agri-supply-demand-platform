import { LOCALE, localeFormat, t } from "@/i18n";
// Shared number and date formatting used by every area.
const kgFormat = localeFormat((locale) => new Intl.NumberFormat(locale));
const numberFormat = localeFormat((locale) => new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }));
const dayFormat = localeFormat((locale) => new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short" }));

export function formatKg(kg: number) {
  return t("time.kg", { kg: kgFormat.format(kg) });
}

export const formatNumber = (value: number) => numberFormat.format(value);

/** "Tran Minh Anh" → "TA"; one word gives one letter. */
export function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  return (words[0][0] + (words.length > 1 ? words[words.length - 1][0] : "")).toUpperCase();
}

/** Text without accents, to compare names typed or stored with and without them: "Cát Hòa Lộc" is "cat hoa loc". */
export const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/gi, "d").toLowerCase();

export function dateFromToday(offset: number) {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + offset);
  return date;
}

export function formatDay(offset: number) {
  if (offset === 0) return t("common.today");
  if (offset === 1) return t("common.tomorrow");
  if (offset === -1) return t("common.yesterday");
  return dayFormat.format(dateFromToday(offset));
}

const fullDateFormat = localeFormat((locale) => new Intl.DateTimeFormat(locale, { weekday: "short", day: "2-digit", month: "2-digit", year: "numeric" }));
const shortDateFormat = localeFormat((locale) => new Intl.DateTimeFormat(locale, { day: "2-digit", month: "2-digit", year: "numeric" }));
const monthFormat = localeFormat((locale) => new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }));

/** A day offset as a full date: "Sat, 07/11/2026"; without the weekday: "07/11/2026". */
export function formatDate(offset: number, options: { weekday?: boolean } = {}) {
  const date = dateFromToday(offset);
  return options.weekday === false ? shortDateFormat.format(date) : fullDateFormat.format(date);
}

/** "31/10/2026 – 27/11/2026". */
export function formatRange(from: number, to: number) {
  return `${formatDate(from, { weekday: false })} – ${formatDate(to, { weekday: false })}`;
}

/** "November 2026". */
export function formatMonth(offset: number) {
  return monthFormat.format(dateFromToday(offset));
}

/** Days between today and a yyyy-mm-dd date (negative in the past). */
export function offsetOf(isoDate: string) {
  const [year, month, day] = isoDate.split("-").map(Number);
  if (!year || !month || !day) return 0;
  const target = new Date(year, month - 1, day);
  return Math.round((target.getTime() - dateFromToday(0).getTime()) / 86_400_000);
}

/** The yyyy-mm-dd value of a day offset, for date inputs. */
export function isoOf(offset: number) {
  const date = dateFromToday(offset);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** formatDay for the middle of a sentence: "today", while dates keep their capitals ("Sat 17 Oct"). */
export function formatDayInText(offset: number) {
  const label = formatDay(offset);
  return label.includes(" ") ? label : label.toLowerCase();
}

export function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return t("time.goodMorning");
  if (hour < 18) return t("time.goodAfternoon");
  return t("time.goodEvening");
}

/** 13000000 → "13.000.000 ₫" in Vietnamese, "13,000,000 ₫" in English. */
export function formatVnd(amount: number) {
  return `${Math.round(amount).toLocaleString(LOCALE)}\u00a0₫`;
}

const dayMonthFormat = localeFormat((locale) => new Intl.DateTimeFormat(locale, { day: "2-digit", month: "2-digit" }));
const timeFormat = localeFormat((locale) => new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", hour12: false }));

/** "28/12" */
export const formatDayMonth = (value: Date | string | number) => dayMonthFormat.format(new Date(value)).replace("-", "/");

/** "28/12/2026" */
export const formatCalendarDate = (value: Date | string | number) => shortDateFormat.format(new Date(value));

/** "08:30, 28/12/2026" */
export const formatDateTime = (value: Date | string | number) => `${timeFormat.format(new Date(value))}, ${formatCalendarDate(value)}`;

/** "2 days 3 h left", "past the deadline" once gone. */
export function formatLeft(ms: number) {
  if (ms <= 0) return t("time.overdue");
  const minutes = Math.floor(ms / 60_000);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  if (days) return t("time.daysHoursLeft", { days, hours });
  return hours ? t("time.hoursMinutesLeft", { hours, minutes: minutes % 60 }) : t("time.minutesLeft", { minutes });
}

const pad = (value: number) => String(value).padStart(2, "0");
/** A calendar day as yyyy-mm-dd, and back, without moving it across time zones. */
export const isoDay = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
export const dayOf = (iso: string) => {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day);
};

