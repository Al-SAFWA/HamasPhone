// @ts-check
/* dashboard.js → Storefront content and navigation
   Extracted mechanically from the former monolith; shared state lives on `ctx` (see dashboard.js). */

import {
  featureEnabled,
  featureSwitchKey,
  mergeSiteSettings,
  TOGGLEABLE_FEATURES
} from "../../domain/site-settings.js";

const TRUST_EDITOR_ITEMS = {
  truck: {
    key: "free_delivery",
    icon: "🚚",
    ar: "التوصيل المجاني",
    fr: "Livraison gratuite",
    descriptionAr: "اكتب أين أو متى يكون التوصيل مجانياً.",
    descriptionFr: "Précisez où ou quand la livraison est gratuite."
  },
  shield: {
    key: "warranty_label",
    icon: "🛡️",
    ar: "الضمان",
    fr: "Garantie",
    descriptionAr: "اكتب مدة الضمان التي تقدمها فعلاً.",
    descriptionFr: "Indiquez la durée de garantie réellement proposée."
  },
  return: {
    key: "return_days",
    icon: "↩",
    ar: "الإرجاع",
    fr: "Retours",
    descriptionAr: "تظهر مدة الإرجاع تلقائياً في المتجر.",
    descriptionFr: "Le délai de retour s’affiche automatiquement."
  },
  badgeCheck: {
    key: "checked_experts",
    icon: "✓",
    ar: "فحص المنتجات",
    fr: "Vérification des produits",
    descriptionAr: "أخبر الزبون كيف يتم فحص المنتجات.",
    descriptionFr: "Expliquez comment les produits sont vérifiés."
  }
};

/** @param {DashboardCtx} ctx */
export function install(ctx) {
  Object.assign(ctx, { isoLocal, directImageEditor, trustTabHTML });
  function isoLocal(value) {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    const pad = (number) => String(number).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }

  function directImageEditor(label, path, value = "") {
    return `<div class="field"><label>${ctx.esc(label)}</label><div class="image-field">
      <span class="image-preview"><img data-preview-for="${ctx.esc(path)}" src="${ctx.esc(value || "assets/img/favicon.svg")}" alt=""></span>
      <div class="grow">
        <input data-path="${ctx.esc(path)}" value="${ctx.esc(value)}" placeholder="assets/img/...">
        <label class="upload-btn">${ctx.icon("upload")} ${ctx.dt("رفع صورة", "Téléverser")}<input type="file" accept="image/*" data-upload-path="${ctx.esc(path)}" data-upload-target="direct"></label>
      </div>
    </div></div>`;
  }

  function trustEditorItem(item, index, siteSettings) {
    const definition = TRUST_EDITOR_ITEMS[item.icon];
    if (!definition) {
      const labelPath = `settings.trustBar.${index}.label`;
      return `<article class="trust-editor-card trust-editor-custom">
        <header class="trust-editor-head">
          <span class="trust-editor-icon" aria-hidden="true">✦</span>
          <div class="trust-editor-title"><strong>${ctx.esc(ctx.lng(item.label) || ctx.dt("ميزة إضافية", "Avantage supplémentaire"))}</strong><small>${ctx.dt("يمكنك تعديل العبارة أو حذفها.", "Modifiez le texte ou supprimez cet élément.")}</small></div>
          <button type="button" class="btn btn-sm btn-danger" data-action="remove-trust" data-index="${index}" aria-label="${ctx.dt("حذف الميزة", "Supprimer l’avantage")}" title="${ctx.dt("حذف", "Supprimer")}">${ctx.icon("trash")}</button>
        </header>
        <div class="trust-editor-fields">
          <label class="trust-language-field"><span>${ctx.dt("النص بالعربية", "Texte en arabe")}</span><input data-path="${labelPath}.ar" value="${ctx.esc(item.label?.ar || "")}" dir="rtl"></label>
          <label class="trust-language-field"><span>Français</span><input data-path="${labelPath}.fr" value="${ctx.esc(item.label?.fr || "")}" dir="ltr"></label>
        </div>
      </article>`;
    }

    const base = `settings.siteSettings.${definition.key}`;
    const row = siteSettings[definition.key] || { value: {}, is_visible: true };
    const toggle = ctx.directToggle(
      ctx.dt("إظهار في المتجر", "Afficher sur la boutique"),
      `${base}.is_visible`,
      row.is_visible !== false
    );
    const enabledToggle = TOGGLEABLE_FEATURES.includes(definition.key)
      ? ctx.directToggle(
          ctx.dt("الميزة مفعّلة", "Fonction activée"),
          `settings.siteSettings.${featureSwitchKey(definition.key)}.value`,
          featureEnabled({ siteSettings }, definition.key)
        )
      : "";
    const fields =
      definition.key === "return_days"
        ? `<label class="trust-days-field"><span>${ctx.dt("مدة الإرجاع", "Délai de retour")}</span><span class="trust-days-control"><input type="number" min="1" max="90" step="1" inputmode="numeric" data-path="${base}.value" value="${ctx.esc(row.value ?? 10)}"><span>${ctx.dt("أيام", "jours")}</span></span><small>${ctx.dt("تُكتب العبارة للزبون تلقائياً حسب هذا الرقم.", "Le texte affiché au client est généré automatiquement selon ce nombre.")}</small></label>`
        : `<div class="trust-editor-fields">
            <label class="trust-language-field"><span>${ctx.dt("النص بالعربية", "Texte en arabe")}</span><input data-path="${base}.value.ar" value="${ctx.esc(row.value?.ar || "")}" dir="rtl"></label>
            <label class="trust-language-field"><span>Français</span><input data-path="${base}.value.fr" value="${ctx.esc(row.value?.fr || "")}" dir="ltr"></label>
          </div>`;

    return `<article class="trust-editor-card">
      <header class="trust-editor-head">
        <span class="trust-editor-icon" aria-hidden="true">${definition.icon}</span>
        <div class="trust-editor-title"><strong>${ctx.esc(ctx.dt(definition.ar, definition.fr))}</strong><small>${ctx.esc(ctx.dt(definition.descriptionAr, definition.descriptionFr))}</small></div>
        <div class="trust-editor-toggle">${enabledToggle}${toggle}</div>
      </header>
      ${fields}
    </article>`;
  }

  /** The "شريط الثقة" tab of the homepage: trust-strip items with their switches and AR/FR texts. */
  function trustTabHTML() {
    const settings = ctx.model.settings;
    settings.siteSettings = mergeSiteSettings(settings.siteSettings, settings);
    const trustItems = (settings.trustBar || []).map((item, index) =>
      trustEditorItem(item, index, settings.siteSettings)
    );
    return `
      <div class="dash-view-actions u-mb-12"><button class="btn btn-primary" data-action="save-draft">${ctx.icon("check")} ${ctx.dt("حفظ المسودة", "Enregistrer")}</button></div>
      <p class="form-note u-mb-12">${ctx.dt("عدّل المزايا التي تظهر للزبون. روابط القائمة والتذييل تُدار من قسم الصفحات.", "Modifiez les avantages visibles par les clients. Les liens du menu et du pied de page se gèrent dans Pages.")}</p>
      <article class="dash-card"><div class="dash-card-head"><h3>${ctx.dt("المزايا التي يراها الزبون", "Avantages visibles par les clients")}</h3><button type="button" data-action="add-trust">${ctx.icon("plus")} ${ctx.dt("إضافة ميزة", "Ajouter un avantage")}</button></div><div class="dash-card-body">
        <div class="trust-editor-intro"><span aria-hidden="true">ℹ</span><p>${ctx.dt("أوقف المفتاح لإخفاء ميزة. اكتب النص بالعربية والفرنسية؛ لا تحتاج إلى تغيير أيقونة أو رمز.", "Désactivez l’interrupteur pour masquer un avantage. Écrivez le texte en arabe et en français ; aucun code d’icône n’est nécessaire.")}</p></div>
        <div class="trust-editor-grid">${trustItems.length ? trustItems.join("") : `<div class="empty-dash">${ctx.dt("لا توجد مزايا معروضة حالياً.", "Aucun avantage configuré pour le moment.")}</div>`}</div>
      </div></article>
    `;
  }
}
