<#-- The consent box of the sign-up form. Shown when the registration flow requires the terms; the server checks it. -->
<#macro termsAcceptance>
  <#if termsAcceptanceRequired??>
    <#assign invalid = messagesPerField.existsError("termsAccepted")>
    <#assign site = (client.baseUrl)!"">
    <div class="${properties.kcFormGroupClass!} farmora-terms">
      <div class="farmora-terms-row">
        <input type="checkbox" id="termsAccepted" name="termsAccepted" aria-describedby="input-error-container-termsAccepted" <#if invalid>aria-invalid="true"</#if>>
        <#-- The links stay outside the label, so that opening one does not tick the box. -->
        <span>
          <label for="termsAccepted">${msg("farmoraTermsAgree")}</label>
          <a href="${site}/terms" target="_blank" rel="noopener">${msg("farmoraTermsLink")}</a>
          <label for="termsAccepted">${msg("farmoraTermsAnd")}</label>
          <a href="${site}/privacy" target="_blank" rel="noopener">${msg("farmoraPrivacyLink")}</a>
        </span>
      </div>
      <div id="input-error-container-termsAccepted">
        <#if invalid>
          <p class="farmora-error">${kcSanitize(messagesPerField.get("termsAccepted"))?no_esc}</p>
        </#if>
      </div>
    </div>
  </#if>
</#macro>
