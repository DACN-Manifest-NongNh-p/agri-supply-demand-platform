/*
 * Arranges Keycloak's own forms as in the Farmora design (PUB-02 sign-up, PUB-03 log-in). The server does every
 * check again, and the forms still work without this script. All texts come from #farmora-copy (footer.ftl).
 */
(() => {
  const PHONE = /^(0|\+84)[0-9]{9,10}$/;
  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  const svg = (paths) =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
  const ICONS = {
    SUPPLIER: svg('<path d="M7 20h10"/><path d="M10 20c5.5-2.5.8-6.4 3-10"/><path d="M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8z"/><path d="M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2z"/>'),
    BUYER: svg('<path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"/><path d="M2 7h20v3a2 2 0 0 1-4 1.5 2.5 2.5 0 0 1-4 0 2.5 2.5 0 0 1-4 0 2.5 2.5 0 0 1-4 0A2 2 0 0 1 2 10z"/>'),
  };

  const byId = (id) => document.getElementById(id);
  const groupOf = (node) => node?.closest(".pf-v5-c-form__group");

  const element = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  };

  /** "Home" on the left and "VI | EN" on the right, above the title. */
  const buildTopRow = (copy) => {
    const top = element("div", "farmora-top");
    const home = byId("farmora-home");
    if (home) top.append(home);

    const select = byId("login-select-toggle");
    if (select) {
      const languages = element("nav", "farmora-languages");
      languages.setAttribute("aria-label", copy.language);
      [...select.options]
        .map((option) => ({ url: option.value, name: option.text.trim(), current: option.selected, id: new URL(option.value, location.href).searchParams.get("kc_locale") ?? "" }))
        .sort((a, b) => b.id.localeCompare(a.id))
        .forEach(({ url, name, current, id }) => {
          const link = element("a", "", id.toUpperCase());
          link.href = url;
          link.lang = id;
          link.setAttribute("aria-label", name);
          if (current) link.setAttribute("aria-current", "true");
          languages.append(link);
        });
      select.closest(".pf-v5-c-login__main-header-utilities").remove();
      top.append(languages);
    }
    document.querySelector(".pf-v5-c-login__main-header").prepend(top);
  };

  const addLead = (text) => byId("kc-page-title").after(element("p", "farmora-lead", text));

  /** Shows an error under a field (or removes it) in the place Keycloak uses for its own. */
  const setError = (id, message) => {
    const input = byId(id);
    const container = byId(`input-error-container-${id}`);
    if (input) {
      if (message) input.setAttribute("aria-invalid", "true");
      else input.removeAttribute("aria-invalid");
    }
    container?.replaceChildren(...(message ? [element("p", "farmora-error", message)] : []));
  };

  /**
   * Checks the fields before sending. `rules` maps a field id to a function that returns its error, or "".
   * The button is locked while sending, so a second click cannot send the form twice.
   */
  const validateOnSubmit = (form, rules) => {
    const ids = Object.keys(rules).filter(byId);
    const button = form.querySelector('[type="submit"]');
    ids.forEach((id) => {
      const input = byId(id);
      const describedBy = [input.getAttribute("aria-describedby"), `input-error-container-${id}`].filter(Boolean).join(" ");
      input.setAttribute("aria-describedby", describedBy);
      const recheck = () => {
        if (input.getAttribute("aria-invalid") === "true") setError(id, rules[id]());
      };
      input.addEventListener("input", recheck);
      input.addEventListener("change", recheck);
    });
    form.addEventListener("submit", (event) => {
      const failed = ids.filter((id) => {
        const message = rules[id]();
        setError(id, message);
        return message;
      });
      if (failed.length) {
        event.preventDefault();
        const first = byId(failed[0]);
        (first.matches(".farmora-roles") ? first.querySelector("input") : first).focus();
      }
      button.disabled = failed.length === 0;
    });
    // Coming back with the browser's Back button must not leave the button locked.
    window.addEventListener("pageshow", () => {
      button.disabled = false;
    });
  };

  const value = (id) => byId(id).value.trim();

  /** One password field: the repeat field is hidden and sent with the same text. */
  const setUpNewPassword = (form, id, copy) => {
    const input = byId(id);
    const confirm = byId("password-confirm");
    const hint = element("p", "farmora-hint", copy.passwordHint);
    hint.id = `${id}-hint`;
    input.setAttribute("aria-describedby", hint.id);
    input.closest(".pf-v5-c-input-group").after(hint);
    groupOf(confirm).hidden = true;
    form.addEventListener("submit", () => {
      confirm.value = input.value;
    });
    return () => (input.value ? (input.value.length < 8 ? copy.shortPassword : "") : copy.missingPassword);
  };

  const buildRoleCards = (copy) => {
    const radios = ["SUPPLIER", "BUYER"].map((role) => byId(`account_type-${role}`));
    if (radios.some((radio) => !radio)) return null;
    const group = groupOf(radios[0]);
    const question = group.querySelector(".pf-v5-c-form__label");
    const title = element("span", "pf-v5-c-form__label", copy.roleQuestion);
    title.id = "farmora-role-question";
    question.replaceWith(title);

    const roles = element("div", "farmora-roles");
    roles.id = "account_type";
    roles.setAttribute("role", "radiogroup");
    roles.setAttribute("aria-labelledby", title.id);
    if (byId("input-error-account_type")) roles.setAttribute("aria-invalid", "true");
    const oldOptions = radios[0].closest(".pf-v5-c-form__group > div");
    radios.forEach((radio) => {
      const role = radio.value.toLowerCase();
      const card = element("label", "farmora-role");
      const text = element("span");
      text.append(element("strong", "", copy[`${role}Title`]), element("small", "", copy[`${role}Text`]));
      radio.className = "";
      radio.removeAttribute("aria-invalid");
      card.innerHTML = ICONS[radio.value];
      card.append(text, element("span", "farmora-role-mark"), radio);
      roles.append(card);
    });
    oldOptions.replaceWith(roles);
    return { chosen: () => radios.some((radio) => radio.checked) };
  };

  const setUpSignUp = (form, copy) => {
    const roles = buildRoleCards(copy);
    const inputTypes = { firstName: ["text", "name"], email: ["email", "email"], phone: ["tel", "tel"] };
    Object.entries(inputTypes).forEach(([id, [type, autocomplete]]) => {
      const input = byId(id);
      if (!input) return;
      input.type = type;
      input.inputMode = type;
      input.autocomplete = autocomplete;
    });
    const passwordRule = setUpNewPassword(form, "password", copy);
    // Keycloak puts the password right after the email; the design has it last.
    form.prepend(...["account_type", "firstName", "lastName", "username", "email", "phone", "password"].map((id) => groupOf(byId(id))).filter(Boolean));

    const required = (id) => groupOf(byId(id))?.querySelector(".pf-v5-c-form__label-required");
    const phone = () => byId("phone").value.replace(/\s/g, "");
    const rules = {
      account_type: () => (roles.chosen() ? "" : copy.missingRole),
      firstName: () => (value("firstName") ? "" : copy.missingFirstName),
      lastName: () => (value("lastName") || !required("lastName") ? "" : copy.missingLastName),
      username: () => (value("username") ? "" : copy.missingUsername),
      email: () => (EMAIL.test(value("email")) ? "" : value("email") ? copy.invalidEmail : copy.missingEmail),
      phone: () => (PHONE.test(phone()) ? "" : copy.invalidPhone),
      password: passwordRule,
      termsAccepted: () => (byId("termsAccepted").checked ? "" : copy.missingTerms),
    };
    form.addEventListener("submit", () => {
      byId("phone").value = phone();
    });
    validateOnSubmit(form, rules);

    const logIn = form.querySelector("#kc-form-options a");
    if (logIn) {
      logIn.textContent = copy.logIn;
      logIn.parentElement.className = "farmora-switch";
      logIn.before(`${copy.haveAccount} `);
    }
    focusFirstError(form);
  };

  const focusFirstError = (form) => {
    const first = form.querySelector('[aria-invalid="true"]');
    (first?.matches(".farmora-roles") ? first.querySelector("input") : first)?.focus();
  };

  const setUpLogin = (form, copy) => {
    addLead(copy.loginLead);
    byId("username").type = "text";
    const signUp = document.querySelector("#kc-registration a");
    if (signUp) signUp.textContent = copy.signUp;

    // One message for a wrong email and a wrong password, above the form instead of under the email.
    const serverError = byId("input-error-username");
    if (serverError) {
      const alert = element("p", "farmora-alert", serverError.textContent.trim());
      alert.setAttribute("role", "alert");
      form.before(alert);
      setError("username", "");
    }
    validateOnSubmit(form, {
      username: () => (value("username") ? "" : copy.missingEmail),
      password: () => (byId("password").value ? "" : copy.missingPassword),
    });
    if (serverError) byId("password").focus();
  };

  const setUpReset = (form, copy) => {
    const info = byId("kc-info");
    addLead(info.textContent.trim());
    info.remove();
    form.noValidate = true;
    const button = form.querySelector('[type="submit"]');
    button.textContent = copy.resetSubmit;
    byId("username").autocomplete = "username";
    validateOnSubmit(form, { username: () => (value("username") ? "" : copy.missingEmail) });
  };

  const setUpUpdatePassword = (form, copy) => {
    form.querySelector('[type="submit"]').textContent = copy.passwordSubmit;
    validateOnSubmit(form, { "password-new": setUpNewPassword(form, "password-new", copy) });
  };

  const initialize = () => {
    const copyNode = byId("farmora-copy");
    if (!copyNode) return;
    const copy = { ...copyNode.dataset };
    buildTopRow(copy);
    document.querySelectorAll(".pf-v5-c-alert").forEach((node) => {
      node.setAttribute("role", node.matches(".pf-m-danger") ? "alert" : "status");
    });
    const pages = {
      "kc-register-form": setUpSignUp,
      "kc-form-login": setUpLogin,
      "kc-reset-password-form": setUpReset,
      "kc-passwd-update-form": setUpUpdatePassword,
    };
    Object.entries(pages).forEach(([id, setUp]) => {
      const form = byId(id);
      if (form) setUp(form, copy);
    });
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initialize, { once: true });
  else initialize();
})();
