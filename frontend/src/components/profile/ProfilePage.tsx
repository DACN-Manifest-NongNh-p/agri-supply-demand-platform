// The signed-in user's profile, in three groups that follow who may change what:
//   1. Account (User): name, login email, phone and password live in Keycloak and change there, no review.
//   2. Business identity (SupplierProfile / BuyerProfile): what the coordinator verified. Read-only here;
//      a change goes through the verification page and is checked again (passed in as `identity`).
//   3. Operating details: contact phone and email, products, volume, about… changed directly here.
import { useRef, useState, type ReactNode } from "react";
import { ArrowLeft, Camera, Check, Eye, EyeOff, KeyRound, Mail, Pencil, Phone, ShieldCheck, UserRound, X } from "lucide-react";
import { Link } from "react-router-dom";
import { usePartyParam } from "@/components/parties/usePartyParam";
import { SELF_BUYER_ID, SELF_SUPPLIER_ID } from "@/lib/parties";
import { NotificationSettings } from "@/components/notifications/NotificationSettings";
import { getKeycloakIdentity, getKeycloakUsername, isKeycloakAuthenticated, openAccountConsole } from "@/lib/keycloak";
import { Avatar } from "./Avatar";
import { PROFILE_FIELD_LABEL, saveProfile, squarePhoto, useProfile, type Profile, type ProfileArea, type ProfileField } from "./profileStore";
import "./profile.css";
import { t } from "@/i18n";

type Props = {
  area: Exclude<ProfileArea, "coordinator">;
  roleLabel: string;
  /** The verified business identity card (group 2). */
  identity: ReactNode;
  /** Shown under the name in the header: the verification state. */
  badge?: ReactNode;
  /** Extra cards in the side column (production areas, delivery points). */
  aside?: ReactNode;
  /**
   * Also writes the operating details that the verification record holds (contact phone and email…).
   * Resolves to a note when the record could not be updated now, null when it was.
   */
  onSaveOperating?: (profile: Profile) => Promise<string | null>;
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^(0|\+84)[0-9 ]{9,13}$/;

function problems(profile: Profile) {
  const list: string[] = [];
  if (profile.email.trim() && !EMAIL.test(profile.email.trim())) list.push(t("profile.enterValidContactEmail"));
  if (profile.phone.trim() && !PHONE.test(profile.phone.trim())) list.push(t("profile.enterVietnamesePhoneNumber084"));
  return list;
}

/** Who may change a group, shown next to its title. */
export function Policy({ review }: { review: boolean }) {
  return review ? (
    <span className="pf-policy pf-policy--review">
      <ShieldCheck size={12} /> {t("common.coordinatorReview")}
    </span>
  ) : (
    <span className="pf-policy">
      <Pencil size={12} /> {t("profile.editAnytime")}
    </span>
  );
}

function Tags({ items, placeholder, onChange }: { items: string[]; placeholder: string; onChange: (items: string[]) => void }) {
  const [text, setText] = useState("");
  const add = () => {
    const value = text.trim();
    if (value && !items.some((item) => item.toLowerCase() === value.toLowerCase())) onChange([...items, value]);
    setText("");
  };
  return (
    <div className="pf-tags">
      {items.map((item) => (
        <span key={item} className="pf-tag">
          {item}
          <button type="button" aria-label={t("common.removeItem", { item })} onClick={() => onChange(items.filter((other) => other !== item))}>
            <X size={12} />
          </button>
        </span>
      ))}
      <input
        value={text}
        placeholder={placeholder}
        aria-label={placeholder}
        onChange={(event) => setText(event.target.value)}
        onBlur={add}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === ",") {
            event.preventDefault();
            add();
          } else if (event.key === "Backspace" && !text && items.length > 0) {
            onChange(items.slice(0, -1));
          }
        }}
      />
    </div>
  );
}

/** Public / private switch next to a field label. */
function Shown({ field, profile, onChange }: { field: ProfileField; profile: Profile; onChange: (field: ProfileField, value: boolean) => void }) {
  const on = profile.visibility[field];
  return (
    <button
      type="button"
      className={on ? "pf-vis is-public" : "pf-vis"}
      // Said with the field it belongs to: there are a dozen of these on the page.
      aria-label={`${PROFILE_FIELD_LABEL[field]}: ${on ? t("profile.public") : t("profile.private")}`}
      aria-pressed={on}
      title={on ? t("profile.buyersSuppliersSeeClickKeepPrivate") : t("profile.onlyFarmoraCoordinatorsSeeClickPublish")}
      onClick={() => onChange(field, !on)}
    >
      {on ? <Eye size={12} /> : <EyeOff size={12} />} {on ? t("profile.public") : t("profile.private")}
    </button>
  );
}

function Label({ text, field, profile, onChange }: { text: string; field: ProfileField; profile: Profile; onChange: (field: ProfileField, value: boolean) => void }) {
  return (
    <span className="pf-label">
      {text} <Shown field={field} profile={profile} onChange={onChange} />
    </span>
  );
}

export function ProfilePage({ area, roleLabel, identity, badge, aside, onSaveOperating }: Props) {
  const saved = useProfile(area);
  const [draft, setDraft] = useState<Profile>(saved);
  const [errors, setErrors] = useState<string[]>([]);
  const [status, setStatus] = useState<{ tone: "ok" | "note"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const authenticated = isKeycloakAuthenticated();
  const account = getKeycloakIdentity();
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const supplier = area === "supplier";

  // The profile changes under the form when the verification record syncs; follow it while nothing is edited.
  const [seen, setSeen] = useState(saved);
  if (seen !== saved) {
    setSeen(saved);
    if (!dirty) setDraft(saved);
  }

  const edit = (patch: Partial<Profile>) => {
    setDraft((current) => ({ ...current, ...patch }));
    setStatus(null);
  };
  const editOrg = (patch: Partial<Profile["org"]>) => edit({ org: { ...draft.org, ...patch } });
  const setShown = (field: ProfileField, value: boolean) => edit({ visibility: { ...draft.visibility, [field]: value } });
  const { open: openParty } = usePartyParam();
  const fields = (Object.keys(draft.visibility) as ProfileField[]).filter((field) => supplier || (field !== "hectares" && field !== "certifications"));
  const publicCount = fields.filter((field) => draft.visibility[field]).length;

  const pickPhoto = async (file: File | undefined) => {
    if (!file) return;
    setPhotoError("");
    try {
      edit({ photo: await squarePhoto(file) });
    } catch (cause) {
      setPhotoError(cause instanceof Error ? cause.message : t("profile.couldNotReadImage"));
    }
  };

  const save = async () => {
    const found = problems(draft);
    setErrors(found);
    if (found.length > 0) return;
    const clean: Profile = {
      ...draft,
      title: draft.title.trim(),
      email: draft.email.trim(),
      phone: draft.phone.trim(),
      org: { ...draft.org, about: draft.org.about.trim(), website: draft.org.website.trim(), volume: draft.org.volume.trim() },
    };
    setBusy(true);
    try {
      const note = onSaveOperating ? await onSaveOperating(clean) : null;
      saveProfile(area, clean);
      setDraft(clean);
      setStatus(note ? { tone: "note", text: note } : { tone: "ok", text: t("common.saved") });
    } catch (cause) {
      setErrors([cause instanceof Error ? cause.message : t("profile.couldNotSaveDetails")]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="ph-main pf-page">
      <Link to={`/${area}`} className="ph-back">
        <ArrowLeft size={16} /> {t("common.backToHome")}
      </Link>

      <section className="ph-card pf-hero">
        <div className="pf-photo">
          <Avatar name={draft.name || "?"} photo={draft.photo} size={92} />
          <button type="button" className="pf-photo-btn" aria-label={t("profile.changePhoto")} title={t("profile.changePhoto")} onClick={() => fileRef.current?.click()}>
            <Camera size={15} />
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(event) => {
              void pickPhoto(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
        </div>
        <div className="pf-hero-text">
          <p className="ph-eyebrow">{roleLabel}</p>
          <h1>{draft.name || t("profile.yourName")}</h1>
          {(draft.title || draft.org.name) && <p className="pf-hero-sub">{[draft.title, draft.org.name].filter(Boolean).join(" · ")}</p>}
          {badge}
          {draft.photo && (
            <button type="button" className="ph-link-btn pf-remove-photo" onClick={() => edit({ photo: null })}>
              {t("profile.removePhoto")}
            </button>
          )}
          {photoError && <p className="ph-field-error">{photoError}</p>}
        </div>
      </section>

      <div className="pf-columns">
        <div className="pf-main-col">
          {/* 1. Account */}
          <section className="ph-card pf-section" aria-labelledby="pf-account">
            <div className="pf-section-head">
              <h2 id="pf-account">
                <UserRound size={18} /> {t("common.account")}
              </h2>
              <Policy review={false} />
            </div>
            <p className="ph-muted pf-hint">{t("profile.howSignFarmoraYoursNotChange", { owner: supplier ? t("profile.farms") : t("profile.companys") })}</p>
            <dl className="pf-grid">
              <div>
                <dt>{t("common.fullName")}</dt>
                <dd>{account.name || draft.name || "—"}</dd>
              </div>
              <div>
                <dt>{t("profile.username")}</dt>
                <dd>{getKeycloakUsername() || t("profile.demoAccount")}</dd>
              </div>
              <div>
                <dt>
                  <Mail size={12} /> {t("profile.signInEmail")}
                </dt>
                <dd>{account.email || "—"}</dd>
              </div>
              <div>
                <dt>
                  <Phone size={12} /> {t("profile.accountPhone")}
                </dt>
                <dd>{account.phone || "—"}</dd>
              </div>
            </dl>
            {authenticated && (
              <button type="button" className="ph-btn" onClick={() => void openAccountConsole()}>
                <KeyRound size={15} /> {t("profile.changeNameEmailPhonePassword")}
              </button>
            )}
          </section>

          {/* 2. Business identity */}
          {identity}

          {/* 3. Operating details */}
          <form
            className="ph-card pf-section"
            aria-labelledby="pf-operating"
            onSubmit={(event) => {
              event.preventDefault();
              void save();
            }}
          >
            <div className="pf-section-head">
              <h2 id="pf-operating">
                <Pencil size={18} /> {t("profile.operatingDetails")}
              </h2>
              <Policy review={false} />
            </div>
            <p className="ph-muted pf-hint">
              {t("profile.howBuyersSuppliersReachUse", { activity: supplier ? t("profile.grow") : t("profile.buy") })} <strong>{t("profile.public")}</strong> / <strong>{t("profile.private")}</strong> {t("profile.chooseAppearsCardPrivateDetailsShared")}
            </p>
            <div className="ph-field-row">
              <label className="ph-field">
                <Label text={t("profile.yourJobTitle")} field="contact" profile={draft} onChange={setShown} />
                <input value={draft.title} placeholder={supplier ? t("profile.eGFarmOwner") : t("profile.eGPurchasingManager")} onChange={(event) => edit({ title: event.target.value })} autoComplete="organization-title" />
              </label>
              <label className="ph-field">
                <Label text={t("common.website")} field="website" profile={draft} onChange={setShown} />
                <input value={draft.org.website} placeholder={supplier ? t("profile.eGHoaphatCoop") : t("profile.eGGreenbasketVn")} onChange={(event) => editOrg({ website: event.target.value })} autoComplete="url" />
              </label>
            </div>
            <div className="ph-field-row">
              <label className="ph-field">
                <Label text={t("profile.businessContactPhone")} field="phone" profile={draft} onChange={setShown} />
                <input type="tel" value={draft.phone} placeholder="e.g. 0912 345 678" onChange={(event) => edit({ phone: event.target.value })} autoComplete="tel" />
              </label>
              <label className="ph-field">
                <Label text={t("profile.businessContactEmail")} field="email" profile={draft} onChange={setShown} />
                <input type="email" value={draft.email} placeholder={t("profile.eGSalesHoaphatCoop")} onChange={(event) => edit({ email: event.target.value })} autoComplete="email" />
              </label>
            </div>
            <div className="ph-field">
              <Label text={supplier ? t("profile.whatYouGrow") : t("profile.whatYouUsuallyBuy")} field="products" profile={draft} onChange={setShown} />
              <Tags items={draft.org.products} placeholder={t("profile.addAProduct")} onChange={(products) => editOrg({ products })} />
            </div>
            <div className={supplier ? "ph-field-row" : "ph-field-row pf-row-single"}>
              <label className="ph-field">
                <Label text={supplier ? t("profile.typicalHarvestVolume") : t("profile.typicalOrderVolume")} field="volume" profile={draft} onChange={setShown} />
                <input value={draft.org.volume} placeholder={supplier ? t("profile.eGAbout25TMonth") : t("profile.eG4060TMonth")} onChange={(event) => editOrg({ volume: event.target.value })} />
              </label>
              {supplier && (
                <div className="ph-field">
                  <Label text={t("common.certifications")} field="certifications" profile={draft} onChange={setShown} />
                  <Tags items={draft.org.certifications} placeholder={t("profile.vietGAPGlobalGAP")} onChange={(certifications) => editOrg({ certifications })} />
                </div>
              )}
            </div>
            <label className="ph-field">
              <Label text={t("common.about")} field="about" profile={draft} onChange={setShown} />
              <textarea rows={3} value={draft.org.about} placeholder={t("profile.lineTwoAboutDo")} onChange={(event) => editOrg({ about: event.target.value })} />
            </label>

            {errors.length > 0 && (
              <ul className="ph-form-errors" role="alert">
                {errors.map((error) => (
                  <li key={error}>{error}</li>
                ))}
              </ul>
            )}

            <div className="pf-actions">
              {status && !dirty && (
                <span className={status.tone === "ok" ? "pf-saved" : "pf-saved pf-saved--note"} role="status">
                  <Check size={15} /> {status.text}
                </span>
              )}
              <button
                type="button"
                className="ph-btn"
                disabled={!dirty || busy}
                onClick={() => {
                  setDraft(saved);
                  setErrors([]);
                }}
              >
                {t("common.cancel")}
              </button>
              <button type="submit" className="ph-btn ph-btn--primary" disabled={!dirty || busy}>
                {busy ? t("common.saving") : t("common.saveChanges")}
              </button>
            </div>
          </form>

          <NotificationSettings area={area} contact={{ email: saved.email || account.email, phone: saved.phone || account.phone }} />
        </div>

        <aside className="pf-aside">
          {aside}
          <section className="ph-card pf-section" aria-labelledby="pf-visibility">
            <h2 id="pf-visibility">{t("profile.whatOthersSee")}</h2>
            <p className="ph-muted">
              {t("profile.ofDetailsArePublic", { publicCount, fields: fields.length })}
            </p>
            <ul className="pf-vis-list">
              {fields.map((field) => (
                <li key={field}>
                  {PROFILE_FIELD_LABEL[field]} <Shown field={field} profile={draft} onChange={setShown} />
                </li>
              ))}
            </ul>
            <button type="button" className="ph-btn pf-wide" disabled={dirty} title={dirty ? t("profile.saveYourChangesFirst") : undefined} onClick={() => openParty(supplier ? SELF_SUPPLIER_ID : SELF_BUYER_ID, area)}>
              <Eye size={15} /> {t("profile.previewMyCard")}
            </button>
          </section>
        </aside>
      </div>
    </main>
  );
}
