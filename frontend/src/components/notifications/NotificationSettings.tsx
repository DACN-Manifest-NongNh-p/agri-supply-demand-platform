import { useState } from "react";
import { BellRing, Check } from "lucide-react";
import {
  AREA_EVENTS,
  CHANNEL_LABEL,
  clearOutbox,
  EVENT_LABEL,
  savePrefs,
  usePrefs,
  useOutbox,
  type NotifyArea,
  type NotifyChannel,
  type NotifyPrefs,
} from "@/lib/notificationPrefs";
import "@/components/parties/parties.css";
import { localeFormat, t } from "@/i18n";

const CHANNELS: NotifyChannel[] = ["in_app", "email", "sms", "zalo"];
const time = localeFormat((locale) => new Intl.DateTimeFormat(locale, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }));

/**
 * Which events reach the user, on which channels, how often and when not. In-app notices follow it
 * right away; email, SMS and Zalo go to the outbox below until the backend sends them.
 */
export function NotificationSettings({ area, contact }: { area: NotifyArea; contact: { email: string; phone: string } }) {
  const saved = usePrefs(area);
  const [draft, setDraft] = useState<NotifyPrefs>(saved);
  const [justSaved, setJustSaved] = useState(false);
  const outbox = useOutbox().filter((entry) => entry.area === area);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const events = AREA_EVENTS[area];

  const toggle = (event: (typeof events)[number], channel: NotifyChannel) => {
    setJustSaved(false);
    setDraft((current) => {
      const list = current.channels[event] ?? [];
      return { ...current, channels: { ...current.channels, [event]: list.includes(channel) ? list.filter((item) => item !== channel) : [...list, channel] } };
    });
  };

  return (
    <section className="ph-card pf-section" aria-labelledby="ns-title">
      <h2 id="ns-title">
        <BellRing size={18} /> {t("common.notifications")}
      </h2>
      <p className="ph-muted pf-hint">{t("notifications.chooseHowHearAboutEachKind")}</p>

      <div className="ph-table-scroll">
        <table className="ns-table">
          <thead>
            <tr>
              <th scope="col">{t("notifications.event")}</th>
              {CHANNELS.map((channel) => (
                <th key={channel} scope="col">
                  {CHANNEL_LABEL[channel]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {events.map((event) => (
              <tr key={event}>
                <td>
                  {EVENT_LABEL[event].label}
                  <small>{EVENT_LABEL[event].hint}</small>
                </td>
                {CHANNELS.map((channel) => (
                  <td key={channel}>
                    <input
                      type="checkbox"
                      checked={draft.channels[event]?.includes(channel) ?? false}
                      onChange={() => toggle(event, channel)}
                      aria-label={t("notifications.labelByChannel", { label: EVENT_LABEL[event].label, channel: CHANNEL_LABEL[channel] })}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="ns-options">
        <label className="ph-field">
          <span>{t("notifications.emailAndSms")}</span>
          <select
            value={draft.frequency}
            onChange={(event) => {
              setJustSaved(false);
              setDraft({ ...draft, frequency: event.target.value as NotifyPrefs["frequency"] });
            }}
          >
            <option value="instant">{t("notifications.sendEachOneRightAway")}</option>
            <option value="digest">{t("notifications.oneDailySummary1800")}</option>
          </select>
        </label>
        <div className="ph-field">
          <label className="ns-inline">
            <input
              type="checkbox"
              checked={draft.quietHours.enabled}
              onChange={(event) => {
                setJustSaved(false);
                setDraft({ ...draft, quietHours: { ...draft.quietHours, enabled: event.target.checked } });
              }}
            />
            {t("notifications.quietHoursNoSmsZaloEmail")}
          </label>
          <span className="ns-inline">
            <input
              type="time"
              value={draft.quietHours.from}
              disabled={!draft.quietHours.enabled}
              onChange={(event) => setDraft({ ...draft, quietHours: { ...draft.quietHours, from: event.target.value } })}
              aria-label={t("notifications.quietFrom")}
            />
            {t("common.toInline")}
            <input
              type="time"
              value={draft.quietHours.to}
              disabled={!draft.quietHours.enabled}
              onChange={(event) => setDraft({ ...draft, quietHours: { ...draft.quietHours, to: event.target.value } })}
              aria-label={t("notifications.quietUntil")}
            />
          </span>
        </div>
        <label className="ph-field">
          <span>{t("notifications.sendEmailTo")}</span>
          <input type="email" value={draft.email} placeholder={contact.email || t("notifications.yourEmail")} onChange={(event) => setDraft({ ...draft, email: event.target.value })} />
        </label>
        <label className="ph-field">
          <span>{t("notifications.sendSmsZaloTo")}</span>
          <input type="tel" value={draft.phone} placeholder={contact.phone || "0912 345 678"} onChange={(event) => setDraft({ ...draft, phone: event.target.value })} />
        </label>
      </div>

      <div className="pf-actions">
        {justSaved && !dirty && (
          <span className="pf-saved" role="status">
            <Check size={15} /> {t("common.saved")}
          </span>
        )}
        <button type="button" className="ph-btn" disabled={!dirty} onClick={() => setDraft(saved)}>
          {t("common.cancel")}
        </button>
        <button
          type="button"
          className="ph-btn ph-btn--primary"
          disabled={!dirty}
          onClick={() => {
            savePrefs(area, draft);
            setJustSaved(true);
          }}
        >
          {t("notifications.saveNotificationSettings")}
        </button>
      </div>

      <details>
        <summary className="ph-link-btn">{t("notifications.sentOutsideTheApp", { outbox: outbox.length })}</summary>
        <p className="ph-muted pf-hint">{t("notifications.demoFarmoraDoesNotSendEmail")}</p>
        {outbox.length === 0 ? (
          <p className="ph-muted">{t("notifications.nothingYet")}</p>
        ) : (
          <>
            <ul className="ns-outbox">
              {outbox.map((entry) => (
                <li key={entry.id}>
                  <span>
                    <strong>{CHANNEL_LABEL[entry.channel]}</strong> {t("notifications.toTitle", { to: entry.to, title: entry.title })}
                  </span>
                  <span className="ph-muted">
                    {time.format(entry.at)}
                    {entry.queued === "quiet_hours" && t("notifications.heldForQuietHours")}
                    {entry.queued === "digest" && t("notifications.inTodaysSummary")}
                  </span>
                </li>
              ))}
            </ul>
            <button type="button" className="ph-link-btn" onClick={clearOutbox}>
              {t("notifications.clearTheList")}
            </button>
          </>
        )}
      </details>
    </section>
  );
}
