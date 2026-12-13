// @ts-check
/* dashboard.js → Appearance
   Extracted mechanically from the former monolith; shared state lives on `ctx` (see dashboard.js). */

import { logoVariants } from "../../domain/brand-logo.js";
import { renderStoreThemes } from "./11b-theme-ui.js";

/** @param {DashboardCtx} ctx */
export function install(ctx) {
  Object.assign(ctx, { viewAppearance });
  /** One brand image: preview, label and an upload button. The stored path is set by the upload, not typed. */
  function logoTile(label, path, value = "") {
    return `<div class="logo-tile">
      <span class="logo-tile-label">${ctx.esc(label)}</span>
      <span class="logo-tile-preview"><img data-preview-for="${ctx.esc(path)}" src="${ctx.esc(value || "assets/img/favicon.svg")}" alt=""></span>
      <label class="upload-btn logo-tile-upload">${ctx.icon("upload")} ${ctx.dt("رفع صورة", "Téléverser")}<input type="file" accept="image/*" data-upload-path="${ctx.esc(path)}" data-upload-target="direct"></label>
    </div>`;
  }

  function viewAppearance() {
    const logos = logoVariants(ctx.model.settings);
    const fonts = ["Montserrat", "Tajawal", "Cairo", "Inter", "Poppins", "DM Sans"];
    return `
      <div class="dash-view-head"><div><h2>${ctx.dt("الهوية والألوان", "Identité & couleurs")}</h2><p>${ctx.dt("غيّر الشعار والألوان والخط. تظهر التغييرات في المتجر بعد النشر.", "Changez logo, couleurs et police. Les changements sont publiés sur la boutique.")}</p></div><div class="dash-view-actions"><button class="btn btn-soft" data-action="preview">${ctx.icon("preview")} ${ctx.dt("معاينة مباشرة", "Aperçu")}</button></div></div>
      <div class="dash-grid cols-2">
        <article class="dash-card"><div class="dash-card-head"><h3>${ctx.dt("الشعار والأيقونات", "Logo & icônes")}</h3></div><div class="dash-card-body dash-form">
          <div class="logo-tiles">
            ${logoTile(ctx.dt("الشعار الأساسي", "Logo principal"), "settings.logo", logos.primary || ctx.model.settings.logo)}
            ${logoTile(ctx.dt("الشعار الأبيض", "Logo blanc"), "settings.logoWhite", logos.white || logos.primary || ctx.model.settings.logoWhite)}
            ${logoTile(ctx.dt("أيقونة الموقع", "Favicon"), "settings.favicon", ctx.model.settings.favicon)}
          </div>
          <div class="field"><label>${ctx.dt("خط الواجهة", "Police")}</label><select data-path="settings.font">${fonts.map((font) => `<option value="${font}" ${ctx.model.settings.font === font ? "selected" : ""}>${font}</option>`).join("")}</select></div>
        </div></article>
        <article class="dash-card"><div class="dash-card-head"><h3>${ctx.dt("ألوان العلامة", "Couleurs de marque")}</h3></div><div class="dash-card-body dash-form">
          <div class="form-grid">
            ${ctx.field(ctx.dt("اللون الأساسي", "Couleur principale"), "settings.colors.primary", { type: "color" })}
            ${ctx.field(ctx.dt("لون الأزرار", "Couleur des boutons"), "settings.colors.button", { type: "color", value: ctx.model.settings.colors?.button || ctx.model.settings.colors?.primary })}
            ${ctx.field(ctx.dt("اللون الثانوي", "Couleur secondaire"), "settings.colors.purple", { type: "color" })}
            ${ctx.field(ctx.dt("لون النص", "Couleur texte"), "settings.colors.ink", { type: "color" })}
            ${ctx.field(ctx.dt("الخلفية الفاتحة", "Fond clair"), "settings.colors.lavender", { type: "color" })}
          </div>
          <div class="u-r-12 u-p-18 u-surface-2 u-border u-mt-4">
            <span class="eyebrow">${ctx.dt("معاينة", "Aperçu")}</span>
            <h3 class="u-fs-22 u-my-6">${ctx.esc(ctx.lng(ctx.model.settings.storeName))}</h3>
            <p class="u-fs-11 u-muted u-mb-12">${ctx.esc(ctx.lng(ctx.model.settings.tagline))}</p>
            <button class="btn btn-primary btn-sm" type="button">${ctx.dt("تسوق الآن", "Découvrir")}</button>
            <button class="btn btn-soft btn-sm u-ms-5" type="button">${ctx.dt("معرفة المزيد", "En savoir plus")}</button>
          </div>
          <p class="form-note">${ctx.dt("يوفر المتجر الوضع الفاتح والداكن تلقائيًا. الألوان تُطبّق على الأزرار، الشريط العلوي والعروض.", "Le mode clair/sombre est automatique. Les couleurs s’appliquent aux boutons, au header et aux offres.")}</p>
        </div></article>
      </div>
      <article class="dash-card u-mt-14"><div class="dash-card-head"><h3>${ctx.dt("الوضع الليلي والحركات", "Mode sombre et animations")}</h3></div><div class="dash-card-body"><div class="form-grid">${ctx.directToggle(ctx.dt("تفعيل الوضع الليلي للزوار", "Activer le mode sombre"), "settings.darkMode", ctx.model.settings.darkMode !== false)}${ctx.directToggle(ctx.dt("تفعيل الحركات", "Activer les animations"), "settings.animations", ctx.model.settings.animations !== false)}${ctx.directToggle(ctx.dt("تفعيل PWA", "Activer la PWA"), "settings.pwa", ctx.model.settings.pwa !== false)}</div></div></article>
      ${renderStoreThemes(ctx)}`;
  }
}
