import { localeFormat } from "@/i18n"
const clock = localeFormat((locale) => new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }))
const dayAndTime = localeFormat((locale) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }))
/** Today as a time only, older as a day and time. */
export const messageTime = (at: number) => (new Date(at).toDateString() === new Date().toDateString() ? clock : dayAndTime).format(at)
