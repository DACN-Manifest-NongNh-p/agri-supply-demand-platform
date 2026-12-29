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
  if (profile.email.trim() && !EMAIL.test(profile.email.trim())) list.push("Enter a valid contact email.");
  if (profile.phone.trim() && !PHONE.test(profile.phone.trim())) list.push("Enter a Vietnamese phone number (0 or +84 followed by 9-10 digits).");
  return list;
}

/** Who may change a group, shown next to its title. */
export function Policy({ review }: { review: boolean }) {
  return review ? (
    <span className="pf-policy pf-policy--review">
      <ShieldCheck size={12} /> Coordinator review
    </span>
  ) : (
    <span className="pf-policy">
      <Pencil size={12} /> Edit anytime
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
          <button type="button" aria-label={`Remove ${item}`} onClick={() => onChange(items.filter((other) => other !== item))}>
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
      aria-label={`${PROFILE_FIELD_LABEL[field]}: ${on ? "Public" : "Private"}`}
      aria-pressed={on}
      title={on ? "Buyers and suppliers can see this. Click to keep it private." : "Only you and Farmora coordinators see this. Click to publish it."}
      onClick={() => onChange(field, !on)}
    >
      {on ? <Eye size={12} /> : <EyeOff size={12} />} {on ? "Public" : "Private"}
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
      setPhotoError(cause instanceof Error ? cause.message : "Could not read that image.");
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
      setStatus(note ? { tone: "note", text: note } : { tone: "ok", text: "Saved" });
    } catch (cause) {
      setErrors([cause instanceof Error ? cause.message : "Could not save your details."]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="ph-main pf-page">
      <Link to={`/${area}`} className="ph-back">
        <ArrowLeft size={16} /> Back to home
      </Link>

      <section className="ph-card pf-hero">
        <div className="pf-photo">
          <Avatar name={draft.name || "?"} photo={draft.photo} size={92} />
          <button type="button" className="pf-photo-btn" aria-label="Change photo" title="Change photo" onClick={() => fileRef.current?.click()}>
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
          <h1>{draft.name || "Your name"}</h1>
          {(draft.title || draft.org.name) && <p className="pf-hero-sub">{[draft.title, draft.org.name].filter(Boolean).join(" · ")}</p>}
          {badge}
          {draft.photo && (
            <button type="button" className="ph-link-btn pf-remove-photo" onClick={() => edit({ photo: null })}>
              Remove photo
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
                <UserRound size={18} /> Account
              </h2>
              <Policy review={false} />
            </div>
            <p className="ph-muted pf-hint">How you sign in to Farmora. These are yours, not your {supplier ? "farm's" : "company's"}, and change in your account settings.</p>
            <dl className="pf-grid">
              <div>
                <dt>Full name</dt>
                <dd>{account.name || draft.name || "—"}</dd>
              </div>
              <div>
                <dt>Username</dt>
                <dd>{getKeycloakUsername() || "Demo account"}</dd>
              </div>
              <div>
                <dt>
                  <Mail size={12} /> Sign-in email
                </dt>
                <dd>{account.email || "—"}</dd>
              </div>
              <div>
                <dt>
                  <Phone size={12} /> Account phone
                </dt>
                <dd>{account.phone || "—"}</dd>
              </div>
            </dl>
            {authenticated && (
              <button type="button" className="ph-btn" onClick={() => void openAccountConsole()}>
                <KeyRound size={15} /> Change name, email, phone or password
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
                <Pencil size={18} /> Operating details
              </h2>
              <Policy review={false} />
            </div>
            <p className="ph-muted pf-hint">
              How buyers and suppliers reach you and what you {supplier ? "grow" : "buy"}. Use <strong>Public</strong> / <strong>Private</strong> to choose what
              appears on your card; private details are shared only once you have a confirmed trade together.
            </p>
            <div className="ph-field-row">
              <label className="ph-field">
                <Label text="Your job title" field="contact" profile={draft} onChange={setShown} />
                <input value={draft.title} placeholder={supplier ? "e.g. Farm owner" : "e.g. Purchasing manager"} onChange={(event) => edit({ title: event.target.value })} autoComplete="organization-title" />
              </label>
              <label className="ph-field">
                <Label text="Website" field="website" profile={draft} onChange={setShown} />
                <input value={draft.org.website} placeholder={supplier ? "e.g. hoaphat.coop" : "e.g. greenbasket.vn"} onChange={(event) => editOrg({ website: event.target.value })} autoComplete="url" />
              </label>
            </div>
            <div className="ph-field-row">
              <label className="ph-field">
                <Label text="Business contact phone" field="phone" profile={draft} onChange={setShown} />
                <input type="tel" value={draft.phone} placeholder="e.g. 0912 345 678" onChange={(event) => edit({ phone: event.target.value })} autoComplete="tel" />
              </label>
              <label className="ph-field">
                <Label text="Business contact email" field="email" profile={draft} onChange={setShown} />
                <input type="email" value={draft.email} placeholder="e.g. sales@hoaphat.coop" onChange={(event) => edit({ email: event.target.value })} autoComplete="email" />
              </label>
            </div>
            <div className="ph-field">
              <Label text={supplier ? "What you grow" : "What you usually buy"} field="products" profile={draft} onChange={setShown} />
              <Tags items={draft.org.products} placeholder="Add a product…" onChange={(products) => editOrg({ products })} />
            </div>
            <div className={supplier ? "ph-field-row" : "ph-field-row pf-row-single"}>
              <label className="ph-field">
                <Label text={supplier ? "Typical harvest volume" : "Typical order volume"} field="volume" profile={draft} onChange={setShown} />
                <input value={draft.org.volume} placeholder={supplier ? "e.g. about 25 t a month in season" : "e.g. 40–60 t a month"} onChange={(event) => editOrg({ volume: event.target.value })} />
              </label>
              {supplier && (
                <div className="ph-field">
                  <Label text="Certifications" field="certifications" profile={draft} onChange={setShown} />
                  <Tags items={draft.org.certifications} placeholder="VietGAP, GlobalGAP…" onChange={(certifications) => editOrg({ certifications })} />
                </div>
              )}
            </div>
            <label className="ph-field">
              <Label text="About" field="about" profile={draft} onChange={setShown} />
              <textarea rows={3} value={draft.org.about} placeholder="A line or two about what you do." onChange={(event) => editOrg({ about: event.target.value })} />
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
                Cancel
              </button>
              <button type="submit" className="ph-btn ph-btn--primary" disabled={!dirty || busy}>
                {busy ? "Saving…" : "Save changes"}
              </button>
            </div>
          </form>

          <NotificationSettings area={area} contact={{ email: saved.email || account.email, phone: saved.phone || account.phone }} />
        </div>

        <aside className="pf-aside">
          {aside}
          <section className="ph-card pf-section" aria-labelledby="pf-visibility">
            <h2 id="pf-visibility">What others see</h2>
            <p className="ph-muted">
              {publicCount} of {fields.length} details are public.
            </p>
            <ul className="pf-vis-list">
              {fields.map((field) => (
                <li key={field}>
                  {PROFILE_FIELD_LABEL[field]} <Shown field={field} profile={draft} onChange={setShown} />
                </li>
              ))}
            </ul>
            <button type="button" className="ph-btn pf-wide" disabled={dirty} title={dirty ? "Save your changes first" : undefined} onClick={() => openParty(supplier ? SELF_SUPPLIER_ID : SELF_BUYER_ID, area)}>
              <Eye size={15} /> Preview my card
            </button>
          </section>
        </aside>
      </div>
    </main>
  );
}
