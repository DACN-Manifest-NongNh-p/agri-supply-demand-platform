(() => {
  const COPY = {
    signin: {
      label: "Welcome to Farmora",
      heading: "Welcome back.",
      description: "Sign in and keep bringing supply, demand, and delivery into sync.",
    },
    signup: {
      label: "Join Farmora",
      heading: "Good things grow together.",
      description: "Join the network connecting verified suppliers and buyers of agricultural produce.",
    },
    reset: {
      label: "Reset your Farmora password",
      heading: "A fresh start is close.",
      description: "We will help you get back to coordinating your harvest.",
    },
  };

  // Replaces the native Keycloak switch link text with "<prompt> <link>" under the form.
  const rewriteSwitchLink = (link, prompt, text) => {
    if (!link) return;
    const line = link.parentElement;
    link.textContent = text;
    line.classList.add("farmora-switch-line");
    line.replaceChildren(...(prompt ? [`${prompt} `, link] : [link]));
  };

  const buildPanel = (container, mode) => {
    const copy = COPY[mode];
    const panel = document.createElement("aside");
    panel.className = "farmora-switch-panel";
    panel.setAttribute("aria-label", copy.label);

    const brand = document.createElement("div");
    brand.className = "farmora-switch-brand";

    const logo = document.createElement("img");
    const themeScript = [...document.scripts].find((script) =>
      script.src.includes("/farmora/js/auth-panel.js"),
    );
    if (themeScript) logo.src = new URL("../img/logo.png", themeScript.src).href;
    logo.alt = "";

    const brandName = document.createElement("span");
    brandName.textContent = "Farmora";
    brand.append(logo, brandName);

    const eyebrow = document.createElement("p");
    eyebrow.className = "farmora-switch-eyebrow";
    eyebrow.textContent = "GROW TOGETHER";

    const heading = document.createElement("h2");
    heading.textContent = copy.heading;

    const description = document.createElement("p");
    description.className = "farmora-switch-description";
    description.textContent = copy.description;

    panel.append(brand, eyebrow, heading, description);
    container.append(panel);
    container.classList.add(`auth-mode-${mode}`);
  };

  const initialize = () => {
    const container = document.querySelector(".pf-v5-c-login__container");
    const registrationForm = document.querySelector("#kc-register-form");
    const loginForm = document.querySelector("#kc-form-login");
    const resetForm = document.querySelector("#kc-reset-password-form");

    if (!container || (!registrationForm && !loginForm && !resetForm)) return;

    const mode = registrationForm ? "signup" : resetForm ? "reset" : "signin";
    buildPanel(container, mode);

    const findLink = (pattern) =>
      [...container.querySelectorAll(".pf-v5-c-login__main a[href]")].find((link) =>
        pattern.test(link.href),
      );

    if (registrationForm) setUpRegistration(registrationForm);
    if (loginForm) setUpLogin(loginForm);

    if (mode === "signin") {
      rewriteSwitchLink(findLink(/login-actions\/registration/), "Don't have an account?", "Create an account");
    } else if (mode === "signup") {
      rewriteSwitchLink(findLink(/login-actions\/authenticate/), "Already have an account?", "Sign in");
    } else {
      rewriteSwitchLink(findLink(/login-actions\/authenticate/), "", "Back to sign in");
    }
  };

  // ── Registration: floating labels, then a second step to choose how the account is used ────────────────

  const svg = (paths) =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

  const ICONS = {
    SUPPLIER: svg('<path d="M7 20h10"/><path d="M10 20c5.5-2.5.8-6.4 3-10"/><path d="M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8z"/><path d="M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2z"/>'),
    BUYER: svg('<path d="M3 9h18l-1.5 10.5a1.5 1.5 0 0 1-1.5 1.5H6a1.5 1.5 0 0 1-1.5-1.5z"/><path d="M8 9V7a4 4 0 0 1 8 0v2"/><path d="M9 13v3"/><path d="M15 13v3"/>'),
    CHECK: svg('<path d="M20 6 9 17l-5-5"/>'),
    BACK: svg('<path d="m15 18-6-6 6-6"/>'),
    NEXT: svg('<path d="m9 18 6-6-6-6"/>'),
  };

  const ROLES = {
    SUPPLIER: {
      title: "I sell produce",
      tag: "Supplier",
      text: "Farms, cooperatives and growers' groups.",
      points: ["Register production areas and plans", "List harvested lots for buyers", "Bid on demands and run auctions"],
    },
    BUYER: {
      title: "I buy produce",
      tag: "Buyer",
      text: "Retailers, wholesalers, processors, exporters.",
      points: ["Browse verified supply lots", "Post demands and place buy orders", "Track contracts through delivery"],
    },
  };

  const FIELDS = ["firstName", "lastName", "username", "phone", "email", "password", "password-confirm"];
  const LABELS = { "password-confirm": "Confirm password", phone: "Phone number" };

  const group = (form, id) => form.querySelector(`#${CSS.escape(id)}`)?.closest(".pf-v5-c-form__group");

  /** Puts the field's name inside the box: it sits in the middle while empty and moves up when typed in. */
  const floatLabel = (form, id) => {
    const input = form.querySelector(`#${CSS.escape(id)}`);
    const box = input?.closest(".pf-v5-c-form-control");
    const fieldGroup = group(form, id);
    if (!input || !box || !fieldGroup) return;
    const original = fieldGroup.querySelector(".pf-v5-c-form__label-text");
    const label = document.createElement("label");
    label.className = "farmora-float-label";
    label.htmlFor = id;
    label.textContent = LABELS[id] ?? original?.textContent.trim() ?? id;
    input.placeholder = " ";
    input.after(label);
    fieldGroup.classList.add("farmora-float", `farmora-field-${id}`);
    fieldGroup.querySelector(".pf-v5-c-form__group-label")?.remove();
    fieldGroup.querySelectorAll('[id^="form-help-text"], .pf-v5-c-form__helper-text:not([id]):empty').forEach((node) => node.remove());
  };

  const setError = (form, id, message) => {
    const container = form.querySelector(`#input-error-container-${CSS.escape(id)}`);
    const input = form.querySelector(`#${CSS.escape(id)}`);
    if (!container) return;
    container.querySelector(".farmora-field-error")?.remove();
    if (input) input.setAttribute("aria-invalid", message ? "true" : "false");
    container.querySelectorAll(".pf-v5-c-form__helper-text").forEach((node) => node.remove());
    if (!message) return;
    const line = document.createElement("p");
    line.className = "farmora-field-error";
    line.textContent = message;
    container.append(line);
  };

  const RULES = {
    firstName: (v) => (v ? "" : "Enter your first name."),
    lastName: (v) => (v ? "" : "Enter your last name."),
    username: (v) => (v.length >= 3 ? "" : "At least 3 characters."),
    phone: (v) => (/^(0|\+84)[0-9]{9,10}$/.test(v) ? "" : "0 or +84 followed by 9-10 digits."),
    email: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? "" : "Enter a valid email address."),
    password: (v) => (v ? "" : "Choose a password."),
    "password-confirm": (v, form) => (v && v === form.querySelector("#password")?.value ? "" : "The passwords do not match."),
  };

  const validate = (form) => {
    let first = null;
    FIELDS.forEach((id) => {
      const input = form.querySelector(`#${CSS.escape(id)}`);
      if (!input) return;
      const message = RULES[id](input.value.trim(), form);
      setError(form, id, message);
      if (message && !first) first = input;
    });
    first?.focus();
    return !first;
  };

  const roleCards = (form, roleGroup) => {
    const choices = document.createElement("div");
    choices.className = "farmora-roles";
    choices.setAttribute("role", "radiogroup");
    choices.setAttribute("aria-label", "How will you use Farmora?");
    ["SUPPLIER", "BUYER"].forEach((value) => {
      const radio = form.querySelector(`#account_type-${value}`);
      if (!radio) return;
      const role = ROLES[value];
      const card = document.createElement("label");
      card.className = "farmora-role";
      card.htmlFor = radio.id;
      card.innerHTML = `
        <span class="farmora-role-icon">${ICONS[value]}</span>
        <span class="farmora-role-body">
          <span class="farmora-role-tag">${role.tag}</span>
          <strong>${role.title}</strong>
          <span class="farmora-role-text">${role.text}</span>
          <ul>${role.points.map((point) => `<li>${ICONS.CHECK}${point}</li>`).join("")}</ul>
        </span>
        <span class="farmora-role-mark">${ICONS.CHECK}</span>`;
      radio.classList.add("farmora-role-input");
      choices.append(radio, card);
    });
    roleGroup.querySelector(".pf-v5-c-form__group-label")?.remove();
    [...roleGroup.children].filter((node) => !node.id).forEach((node) => node.remove());
    roleGroup.prepend(choices);
  };

  /** Sign in: the same floating labels as registration, and no "Remember me". */
  const setUpLogin = (form) => {
    ["username", "password"].forEach((id) => floatLabel(form, id));
    form.querySelector("#rememberMe")?.closest(".pf-v5-c-check:not(label)")?.remove();
    form.querySelector("#rememberMe")?.closest("label")?.remove();
  };

  const setUpRegistration = (form) => {
    const main = document.querySelector(".pf-v5-c-login__main");
    const title = document.querySelector("#kc-page-title");
    const submit = form.querySelector('#kc-form-buttons [type="submit"]');
    const roleGroup = form.querySelector('input[name="account_type"]')?.closest(".pf-v5-c-form__group");
    if (!submit || !roleGroup) return;

    document.querySelectorAll(".pf-v5-c-login__main-body .subtitle").forEach((node) => node.closest("div[class]")?.remove());
    FIELDS.forEach((id) => floatLabel(form, id));

    const detailsStep = document.createElement("div");
    detailsStep.className = "farmora-step farmora-step-details";
    FIELDS.map((id) => group(form, id)).filter(Boolean).forEach((node) => detailsStep.append(node));
    const next = document.createElement("button");
    next.type = "button";
    next.className = "pf-v5-c-button pf-m-primary pf-m-block farmora-next";
    next.innerHTML = `Continue ${ICONS.NEXT}`;
    detailsStep.append(next);

    const roleStep = document.createElement("div");
    roleStep.className = "farmora-step farmora-step-role";
    roleCards(form, roleGroup);
    const lead = document.createElement("p");
    lead.className = "farmora-step-lead";
    lead.innerHTML = "<strong>Choose your role.</strong> Your workspace is set up for it, and a coordinator verifies your business before you trade.";
    const actions = document.createElement("div");
    actions.className = "farmora-step-actions";
    const back = document.createElement("button");
    back.type = "button";
    back.className = "pf-v5-c-button farmora-back";
    back.innerHTML = `${ICONS.BACK} Back`;
    submit.value = "Create account";
    actions.append(back, submit);
    roleStep.append(lead, roleGroup, actions);

    const progress = document.createElement("ol");
    progress.className = "farmora-progress";
    progress.innerHTML = "<li>Your details</li><li>Your role</li>";

    form.querySelector("#kc-form-buttons")?.remove();
    form.prepend(progress, detailsStep, roleStep);

    const radios = [...form.querySelectorAll('input[name="account_type"]')];
    const sync = () => {
      submit.disabled = !radios.some((radio) => radio.checked);
    };
    radios.forEach((radio) => radio.addEventListener("change", () => {
      sync();
      setError(form, "account_type", "");
      form.querySelector("#input-error-container-account_type")?.replaceChildren();
    }));

    if (title) title.textContent = "Create your account";
    const show = (step, animate = true) => {
      if (animate) form.dataset.dir = step === "role" ? "forward" : "back";
      form.dataset.step = step;
      main?.scrollTo({ top: 0 });
      if (step === "role") (radios.find((radio) => radio.checked) ?? radios[0])?.focus();
      else form.querySelector("#firstName")?.focus({ preventScroll: true });
    };

    next.addEventListener("click", () => {
      if (validate(form)) show("role");
    });
    back.addEventListener("click", () => show("details"));
    form.addEventListener("submit", (event) => {
      if (form.dataset.step !== "role") {
        event.preventDefault();
        if (validate(form)) show("role");
      } else if (submit.disabled) {
        event.preventDefault();
      }
    });
    FIELDS.forEach((id) => form.querySelector(`#${CSS.escape(id)}`)?.addEventListener("input", (event) => {
      if (event.target.getAttribute("aria-invalid") === "true") setError(form, id, RULES[id](event.target.value.trim(), form));
    }));

    sync();
    // Keycloak sends the page back with errors (and empty passwords): start again from the details.
    show("details", false);
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialize, { once: true });
  } else {
    initialize();
  }
})();
