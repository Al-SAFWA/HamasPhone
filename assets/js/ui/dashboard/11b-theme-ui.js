// @ts-check
/* Dashboard storefront-theme picker (markup only). */

import {
  CUSTOM_THEME_ID,
  DEFAULT_THEME_ID,
  THEMES,
  resolveTheme,
  swatchVars,
  themeIssues
} from "../../domain/themes.js";

export function ensureThemeUi(ctx) {
  if (ctx.themeUi) return ctx.themeUi;
  const savedId = ctx.model?.settings?.themeId || DEFAULT_THEME_ID;
  const savedCustom = ctx.model?.settings?.customTheme;
  const custom = resolveTheme(CUSTOM_THEME_ID, savedCustom);
  ctx.themeUi = {
    filter: "all",
    builder: savedId === CUSTOM_THEME_ID,
    selectedId: savedId,
    custom: {
      mode: custom.mode,
      bg1: custom.bg1,
      bg3: custom.bg3,
      accent: custom.accent,
      highlight: custom.highlight
    }
  };
  return ctx.themeUi;
}

function previewTheme(ctx) {
  const ui = ensureThemeUi(ctx);
  if (ui.selectedId === CUSTOM_THEME_ID) return resolveTheme(CUSTOM_THEME_ID, ui.custom);
  return resolveTheme(ui.selectedId);
}

function liveMock(ctx, theme) {
  const light = theme.mode === "light" ? " is-light" : "";
  return `<div class="theme-live${light}" data-sv="${ctx.esc(swatchVars(theme))}">
    <div class="theme-live-head"><span></span><span></span><span></span></div>
    <div class="theme-live-card">
      <span class="theme-live-badge">${ctx.esc(ctx.dt("جديد", "Nouveau"))}</span>
      <strong class="theme-live-title">${ctx.esc(ctx.dt("هاتف للتجربة", "Téléphone démo"))}</strong>
      <span class="theme-live-price">12 000</span>
      <span class="theme-live-btn">${ctx.esc(ctx.dt("أضف للسلة", "Ajouter"))}</span>
    </div>
  </div>`;
}

function themeCard(ctx, theme, activeId) {
  const on = theme.id === activeId ? " is-on" : "";
  return `<button type="button" class="theme-pick${on}" data-action="pick-theme" data-id="${ctx.esc(theme.id)}">
    <span class="theme-pick-grad" data-sv="${ctx.esc(swatchVars(theme))}"></span>
    <span class="theme-pick-meta">
      <span class="theme-pick-name">${ctx.esc(theme.name)}</span>
      <span class="theme-pick-dot" data-sv="accent:${ctx.esc(theme.accent)}"></span>
    </span>
    ${on ? `<span class="theme-pick-check" aria-hidden="true">✓</span>` : ""}
  </button>`;
}

function filterBar(ctx, filter) {
  const btn = (id, ar, fr) =>
    `<button type="button" class="theme-filter${filter === id ? " is-on" : ""}" data-action="theme-filter" data-id="${id}">${ctx.esc(ctx.dt(ar, fr))}</button>`;
  return `<div class="theme-filters">${btn("all", "الكل", "Tous")}${btn("dark", "داكن", "Sombre")}${btn("light", "فاتح", "Clair")}</div>`;
}

const CUSTOM_COLORS = [
  {
    key: "bg1",
    ar: "الخلفية من الأعلى",
    fr: "Fond en haut",
    helpAr: "اللون الذي يبدأ به تدرّج خلفية المتجر.",
    helpFr: "Première couleur du fond dégradé de la boutique."
  },
  {
    key: "bg3",
    ar: "الخلفية من الأسفل",
    fr: "Fond en bas",
    helpAr: "اللون الذي ينتهي به تدرّج الخلفية.",
    helpFr: "Dernière couleur du fond dégradé."
  },
  {
    key: "accent",
    ar: "الأزرار والشارات",
    fr: "Boutons et badges",
    helpAr: "يظهر على الأزرار والعلامات المهمة.",
    helpFr: "Utilisé sur les boutons et les badges importants."
  },
  {
    key: "highlight",
    ar: "لون التمييز",
    fr: "Couleur de mise en valeur",
    helpAr: "لإبراز الأسعار والعناصر المهمة.",
    helpFr: "Pour mettre en valeur les prix et éléments importants."
  }
];

function colorField(ctx, field, value) {
  const hex = ctx.esc(value);
  const label = ctx.esc(ctx.dt(field.ar, field.fr));
  return `<div class="theme-color-card">
    <div class="theme-color-copy">
      <span class="theme-color-label">${label}</span>
      <span class="theme-color-help">${ctx.esc(ctx.dt(field.helpAr, field.helpFr))}</span>
    </div>
    <div class="theme-color-row">
      <input type="color" data-theme-field="${field.key}" value="${hex}" aria-label="${label}">
      <input type="text" data-theme-field="${field.key}" dir="ltr" maxlength="7" value="${hex}" aria-label="${ctx.esc(ctx.dt(`رمز ${field.ar}`, `${field.fr} — code couleur`))}">
    </div>
  </div>`;
}

function builder(ctx, ui, theme) {
  const issues = themeIssues(theme);
  const notes = [];
  if (!issues.textOk) notes.push(`<p class="theme-warn is-block">${ctx.esc(issues.textMsg)}</p>`);
  if (!issues.buttonOk) notes.push(`<p class="theme-warn">${ctx.esc(issues.buttonMsg)}</p>`);
  if (!issues.highlightOk) notes.push(`<p class="theme-warn">${ctx.esc(issues.highlightMsg)}</p>`);
  const options = THEMES.map((item) => `<option value="${ctx.esc(item.id)}">${ctx.esc(item.name)}</option>`).join("");
  return `<section class="theme-builder" aria-labelledby="theme-builder-title">
    <header class="theme-builder-head">
      <span class="theme-builder-mark" aria-hidden="true">✦</span>
      <div>
        <h4 id="theme-builder-title">${ctx.esc(ctx.dt("خصص ألوان متجرك", "Personnalisez les couleurs"))}</h4>
        <p>${ctx.esc(ctx.dt("اختر مظهراً فاتحاً أو داكناً، ثم عدّل الألوان وشاهد النتيجة مباشرة.", "Choisissez un mode clair ou sombre, puis ajustez les couleurs avec un aperçu immédiat."))}</p>
      </div>
    </header>

    <div class="theme-builder-section theme-start-section">
      <div class="theme-section-heading">
        <span class="theme-step">1</span>
        <div><h5>${ctx.esc(ctx.dt("ابدأ بلون جاهز (اختياري)", "Choisir une palette (facultatif)"))}</h5>
          <p>${ctx.esc(ctx.dt("اختر لوحة لتعبئة الألوان تلقائياً، ويمكنك تعديلها بعدها.", "Une palette remplit les couleurs ; vous pourrez ensuite les modifier."))}</p>
        </div>
      </div>
      <select class="theme-preset-select" data-action="theme-from-preset" aria-label="${ctx.esc(ctx.dt("اختر لوحة ألوان جاهزة", "Choisir une palette"))}">
        <option value="" disabled selected>${ctx.esc(ctx.dt("اختر لوحة ألوان…", "Choisir une palette…"))}</option>
        ${options}
      </select>
    </div>

    <div class="theme-builder-section">
      <div class="theme-section-heading">
        <span class="theme-step">2</span>
        <div><h5>${ctx.esc(ctx.dt("اختر وضع الألوان", "Choisir le mode de couleur"))}</h5>
          <p>${ctx.esc(ctx.dt("يمكنك تغييره متى شئت.", "Vous pourrez le changer à tout moment."))}</p>
        </div>
      </div>
      <div class="theme-mode-options" role="radiogroup" aria-label="${ctx.esc(ctx.dt("وضع الألوان", "Mode de couleur"))}">
        <label class="theme-mode-option${ui.custom.mode === "light" ? " is-selected" : ""}">
          <input type="radio" name="custom-theme-mode" data-theme-field="mode" value="light" ${ui.custom.mode === "light" ? "checked" : ""}>
          <span class="theme-mode-icon" aria-hidden="true">☀</span>
          <span class="theme-mode-copy"><strong>${ctx.esc(ctx.dt("فاتح", "Clair"))}</strong><small>${ctx.esc(ctx.dt("خلفية مضيئة", "Fond lumineux"))}</small></span>
        </label>
        <label class="theme-mode-option${ui.custom.mode === "dark" ? " is-selected" : ""}">
          <input type="radio" name="custom-theme-mode" data-theme-field="mode" value="dark" ${ui.custom.mode === "dark" ? "checked" : ""}>
          <span class="theme-mode-icon" aria-hidden="true">☾</span>
          <span class="theme-mode-copy"><strong>${ctx.esc(ctx.dt("داكن", "Sombre"))}</strong><small>${ctx.esc(ctx.dt("خلفية داكنة", "Fond sombre"))}</small></span>
        </label>
      </div>
    </div>

    <div class="theme-builder-section">
      <div class="theme-section-heading">
        <span class="theme-step">3</span>
        <div><h5>${ctx.esc(ctx.dt("عدّل ألوان المتجر", "Ajuster les couleurs"))}</h5>
          <p>${ctx.esc(ctx.dt("اضغط على مربع اللون أو أدخل رمزه إذا كنت تعرفه.", "Cliquez sur le carré ou saisissez un code couleur si vous le connaissez."))}</p>
        </div>
      </div>
      <div class="theme-color-grid">${CUSTOM_COLORS.map((field) => colorField(ctx, field, ui.custom[field.key])).join("")}</div>
    </div>

    ${notes.length ? `<div class="theme-builder-notes">${notes.join("")}</div>` : ""}
    <p class="theme-builder-tip"><span aria-hidden="true">✓</span>${ctx.esc(ctx.dt("نحافظ تلقائياً على وضوح النصوص عند حفظ الألوان.", "Le contraste est ajusté automatiquement pour garder les textes lisibles."))}</p>
    <div class="theme-builder-actions">
      <button type="button" class="btn btn-soft" data-action="autofix-theme">${ctx.esc(ctx.dt("تحسين وضوح الألوان", "Améliorer la lisibilité"))}</button>
      <button type="button" class="btn btn-soft" data-action="reset-custom-theme">${ctx.esc(ctx.dt("استعادة ألوان البداية", "Réinitialiser les couleurs"))}</button>
    </div>
  </section>`;
}

export function renderStoreThemes(ctx) {
  const ui = ensureThemeUi(ctx);
  const active = previewTheme(ctx);
  const list = THEMES.filter((theme) => ui.filter === "all" || theme.mode === ui.filter);
  const cards = list.map((theme) => themeCard(ctx, theme, ui.selectedId)).join("");
  const customOn = ui.selectedId === CUSTOM_THEME_ID ? " is-on" : "";
  const customTheme = resolveTheme(CUSTOM_THEME_ID, ui.custom);
  const customCard = `<button type="button" class="theme-pick theme-pick-custom${customOn}" data-action="open-theme-builder">
    <span class="theme-pick-grad" data-sv="${ctx.esc(swatchVars(customTheme))}"></span>
    <span class="theme-pick-meta"><span class="theme-pick-name">${ctx.esc(ctx.dt("ثيم مخصص", "Thème personnalisé"))}</span><span class="theme-pick-plus">+</span></span>
    ${customOn ? `<span class="theme-pick-check" aria-hidden="true">✓</span>` : ""}
  </button>`;
  return `<article class="dash-card u-mt-14" id="store-themes">
    <div class="dash-card-head"><h3>${ctx.esc(ctx.dt("مظهر الموقع", "Apparence du site"))}</h3></div>
    <div class="dash-card-body">
      <p class="form-note">${ctx.esc(ctx.dt("اختر مظهراً جاهزاً أو أنشئ لوحة ألوان تناسب متجرك.", "Choisissez un thème ou créez une palette adaptée à votre boutique."))}</p>
      ${filterBar(ctx, ui.filter)}
      <div class="theme-grid">${cards}${customCard}</div>
      <div class="theme-preview-wrap">
        <h4>${ctx.esc(ctx.dt("معاينة حية", "Aperçu live"))}</h4>
        ${liveMock(ctx, active)}
      </div>
      ${ui.builder ? builder(ctx, ui, active) : ""}
      <div class="theme-save-row">
        <button type="button" class="btn btn-primary" data-action="save-theme">${ctx.esc(ctx.dt("حفظ الثيم", "Enregistrer le thème"))}</button>
        <button type="button" class="btn btn-soft" data-action="reset-theme">${ctx.esc(ctx.dt("الرجوع للافتراضي", "Thème par défaut"))}</button>
      </div>
    </div>
  </article>`;
}
