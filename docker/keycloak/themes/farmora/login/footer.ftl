<#--
  The Farmora frame, on every Keycloak page: the link back to the site, the image column and the copyright line.
  css/farmora.css places them around the form. #farmora-copy carries the texts js/auth-panel.js adds, so that
  every text stays in messages/messages_{vi,en}.properties.
-->
<#macro content>
  <#switch pageId>
    <#case "register"><#assign panel = "farmoraPanelSignUp"><#break>
    <#case "login-reset-password"><#case "login-update-password"><#assign panel = "farmoraPanelReset"><#break>
    <#default><#assign panel = "farmoraPanelLogin">
  </#switch>
  <#if (client.baseUrl)?has_content>
    <a id="farmora-home" href="${client.baseUrl}">${msg("farmoraHome")}</a>
  </#if>
  <aside id="farmora-visual" aria-label="Farmora">
    <img src="${url.resourcesPath}/img/logo-full.svg" alt="Farmora">
    <div>
      <p class="farmora-eyebrow">${msg("farmoraEyebrow")}</p>
      <p class="farmora-heading">${msg(panel + "Title")}</p>
      <p>${msg(panel + "Text")}</p>
    </div>
  </aside>
  <p id="farmora-copyright">© ${.now?string("yyyy")} Farmora</p>
  <div id="farmora-copy" hidden
    data-language="${msg("languages")}"
    data-password-hint="${msg("farmoraPasswordHint")}"
    data-login-lead="${msg("farmoraLoginLead")}"
    data-reset-submit="${msg("farmoraResetSubmit")}"
    data-password-submit="${msg("farmoraPasswordSubmit")}"
    data-have-account="${msg("farmoraHaveAccount")}"
    data-log-in="${msg("doLogIn")}"
    data-sign-up="${msg("farmoraSignUp")}"
    data-role-question="${msg("farmoraAccountType")}"
    data-supplier-title="${msg("farmoraRoleSupplier")}"
    data-supplier-text="${msg("farmoraRoleSupplierText")}"
    data-buyer-title="${msg("farmoraRoleBuyer")}"
    data-buyer-text="${msg("farmoraRoleBuyerText")}"
    data-missing-role="${msg("farmoraRoleMissing")}"
    data-missing-first-name="${msg("missingFirstNameMessage")}"
    data-missing-last-name="${msg("missingLastNameMessage")}"
    data-missing-username="${msg("missingUsernameMessage")}"
    data-missing-email="${msg("missingEmailMessage")}"
    data-missing-password="${msg("missingPasswordMessage")}"
    data-invalid-email="${msg("invalidEmailMessage")}"
    data-invalid-phone="${msg("farmoraPhoneInvalid")}"
    data-short-password="${msg("farmoraPasswordShort")}"
    data-missing-terms="${msg("termsAcceptanceRequired")}"></div>
</#macro>
