// @ts-check
/* Dashboard-controlled storefront copy: one row per key (value + is_visible).
   Lives in settings.siteSettings and, when migrated, in public.site_settings. */

/** @typedef {{ ar: string, fr: string }} I18n */

export const SITE_SETTINGS_TABLE = "site_settings";

/**
 * Benefits with an on/off switch in the dashboard. Each switch is its own row, `<key>_enabled`, holding a boolean.
 * A missing row means "enabled", so stores saved before the switch existed keep their current behaviour.
 * Off = the benefit is not shown anywhere on the storefront, whatever its show/hide flag says.
 */
export const TOGGLEABLE_FEATURES = ["free_delivery", "warranty_label", "return_days", "checked_experts"];

/** @type {Array<{ key: string, kind: "number" | "i18n", defaultValue: any, defaultVisible: boolean, ar: string, fr: string, hintAr?: string, hintFr?: string }>} */
export const SITE_SETTING_DEFS = [
  {
    key: "return_days",
    kind: "number",
    defaultValue: 10,
    defaultVisible: true,
    ar: "مدة الإرجاع (أيام)",
    fr: "Délai de retour (jours)",
    hintAr: "الافتراضي 10. غيّر الرقم ثم احفظ المسودة واضغط نشر. يظهر في شريط الثقة، صفحة المنتج، والدفع.",
    hintFr: "Défaut 10. Enregistrez puis publiez. Lu sur la barre de confiance, la fiche produit et le paiement."
  },
  {
    key: "no_risk",
    kind: "i18n",
    defaultValue: { ar: "بدون مخاطرة", fr: "Sans risque" },
    defaultVisible: true,
    ar: "شارة بدون مخاطرة",
    fr: "Badge « Sans risque »"
  },
  {
    key: "no_risk_text",
    kind: "i18n",
    defaultValue: {
      ar: "{returnDays} أيام لإرجاع الجهاز عند وجود أي مشكلة",
      fr: "{returnDays} jours pour retourner l’appareil en cas de problème"
    },
    defaultVisible: true,
    ar: "وصف بدون مخاطرة",
    fr: "Texte sous « Sans risque »"
  },
  {
    key: "refurbished_label",
    kind: "i18n",
    defaultValue: { ar: "مفحوص", fr: "contrôlé" },
    defaultVisible: false,
    ar: "شريط الجودة",
    fr: "Bandeau qualité",
    hintAr: "مخفي افتراضياً. إن أظهرته يظهر شريط تحت شريط الثقة.",
    hintFr: "Masqué par défaut. S’il est visible, un bandeau s’affiche sous la barre de confiance."
  },
  {
    key: "offers_label",
    kind: "i18n",
    defaultValue: { ar: "عروض", fr: "Offres" },
    defaultVisible: true,
    ar: "عنوان العروض (بدل Anniversary)",
    fr: "Titre des offres (ex-Anniversary)",
    hintAr: "الرابط القديم restore-anniversary يبقى ويعرض هذه التسمية.",
    hintFr: "L’ancien slug restore-anniversary affiche ce libellé."
  },
  {
    key: "trusted_by",
    kind: "i18n",
    defaultValue: { ar: "آلاف العملاء يثقون بنا", fr: "Des milliers de clients nous font confiance" },
    defaultVisible: false,
    ar: "عنوان ثقة العملاء",
    fr: "Titre « clients nous font confiance »",
    hintAr: "مخفي افتراضياً. لا تضع رقماً إن لم ترد إظهار عدد.",
    hintFr: "Masqué par défaut. N’indiquez un chiffre que si vous le souhaitez."
  },
  {
    key: "announcement",
    kind: "i18n",
    defaultValue: {
      ar: "توصيل مجاني داخل نواكشوط • الدفع عند الاستلام أو عبر بنكيلي",
      fr: "Livraison gratuite à Nouakchott • Paiement à la livraison ou Bankily"
    },
    defaultVisible: true,
    ar: "شريط الإعلان العلوي",
    fr: "Barre d’annonce"
  },
  {
    key: "categories_title",
    kind: "i18n",
    defaultValue: { ar: "تسوق الإلكترونيات", fr: "Électronique" },
    defaultVisible: true,
    ar: "عنوان شريط الفئات",
    fr: "Titre du ruban catégories"
  },
  {
    key: "service_title",
    kind: "i18n",
    defaultValue: {
      ar: "كل أجهزتنا أصلية ومفحوصة من طرف خبراء",
      fr: "Tous nos appareils sont originaux et vérifiés par des experts"
    },
    defaultVisible: true,
    ar: "عنوان قسم الخدمات",
    fr: "Titre de la section services"
  },
  {
    key: "warranty_label",
    kind: "i18n",
    defaultValue: { ar: "ضمان المتجر", fr: "Garantie boutique" },
    defaultVisible: false,
    ar: "شارة الضمان",
    fr: "Badge garantie",
    hintAr: "مخفية افتراضياً. اكتب المدة التي تضمنها فعلاً ثم أظهر الشارة.",
    hintFr: "Masqué par défaut. Saisissez la durée réelle, puis affichez le badge."
  },
  {
    key: "free_delivery",
    kind: "i18n",
    defaultValue: { ar: "توصيل مجاني داخل نواكشوط", fr: "Livraison gratuite à Nouakchott" },
    defaultVisible: true,
    ar: "شارة التوصيل المجاني",
    fr: "Badge livraison gratuite"
  },
  {
    key: "checked_experts",
    kind: "i18n",
    defaultValue: { ar: "فحص بواسطة خبراء", fr: "Vérifié par des experts" },
    defaultVisible: true,
    ar: "شارة الفحص",
    fr: "Badge contrôle"
  }
];

const DEF_BY_KEY = Object.fromEntries(SITE_SETTING_DEFS.map((row) => [row.key, row]));

/** Row key of a benefit's on/off switch. @param {string} key */
export function featureSwitchKey(key) {
  return `${key}_enabled`;
}

/** False only when the benefit's switch is turned off. @param {any} settings @param {string} key */
export function featureEnabled(settings, key) {
  const row = settings?.siteSettings?.[featureSwitchKey(key)];
  return !(row && row.value === false);
}

export function defaultSiteSettings() {
  /** @type {Record<string, { value: any, is_visible: boolean }>} */
  const out = {};
  for (const def of SITE_SETTING_DEFS) {
    out[def.key] = {
      value: typeof def.defaultValue === "object" ? { ...def.defaultValue } : def.defaultValue,
      is_visible: def.defaultVisible
    };
  }
  for (const key of TOGGLEABLE_FEATURES) {
    out[featureSwitchKey(key)] = { value: true, is_visible: true };
  }
  return out;
}

function cloneValue(value) {
  if (value && typeof value === "object") return { ...value };
  return value;
}

function i18nText(value) {
  if (!value || typeof value !== "object") return { ar: String(value || ""), fr: String(value || "") };
  return { ar: String(value.ar || ""), fr: String(value.fr || "") };
}

function i18nEq(a, b) {
  const left = i18nText(a);
  const right = i18nText(b);
  return left.ar === right.ar && left.fr === right.fr;
}

function keepLegacyI18n(def, savedValue, currentValue) {
  return (
    def?.kind === "i18n" &&
    currentValue &&
    i18nEq(savedValue, def.defaultValue) &&
    !i18nEq(currentValue, def.defaultValue)
  );
}

function overlaySiteRow(prev, row, def) {
  const fallback = prev || { value: row.value, is_visible: true };
  const next = {
    value: row.value != null ? cloneValue(row.value) : fallback.value,
    is_visible: row.is_visible !== false && row.visible !== false
  };
  if (def?.kind === "number") next.value = Number(next.value);
  if (keepLegacyI18n(def, next.value, fallback.value)) next.value = cloneValue(fallback.value);
  return next;
}

/** Seed defaults from the older settings.returnDays / noRisk / announcement fields. */
function applyLegacy(out, legacy) {
  if (!legacy || typeof legacy !== "object") return;
  if (legacy.returnDays != null) out.return_days.value = Number(legacy.returnDays);
  if (legacy.returnEnabled === false) out.return_days.is_visible = false;
  if (legacy.noRisk) {
    if (legacy.noRisk.title) out.no_risk.value = { ...out.no_risk.value, ...legacy.noRisk.title };
    if (legacy.noRisk.text) out.no_risk_text.value = { ...out.no_risk_text.value, ...legacy.noRisk.text };
    if (legacy.noRisk.visible === false) out.no_risk.is_visible = false;
  }
  if (legacy.announcement) out.announcement.value = legacy.announcement;
  if (legacy.categoriesTitle) out.categories_title.value = legacy.categoriesTitle;
  if (legacy.serviceTitle) out.service_title.value = legacy.serviceTitle;
  if (legacy.trustTitle) out.trusted_by.value = legacy.trustTitle;
}

/** Merge saved rows over defaults. Unknown keys are kept. */
export function mergeSiteSettings(saved, legacy) {
  const out = defaultSiteSettings();
  applyLegacy(out, legacy);
  if (!saved || typeof saved !== "object") return out;
  for (const [key, row] of Object.entries(saved)) {
    if (!row || typeof row !== "object") continue;
    out[key] = overlaySiteRow(out[key], row, DEF_BY_KEY[key]);
  }
  return out;
}

export function siteRow(settings, key) {
  const def = DEF_BY_KEY[key];
  const row = settings?.siteSettings?.[key];
  if (row && typeof row === "object") return row;
  if (!def) return { value: "", is_visible: true };
  return { value: def.defaultValue, is_visible: def.defaultVisible };
}

export function siteSettingVisible(settings, key) {
  return siteRow(settings, key).is_visible !== false && featureEnabled(settings, key);
}

/** Localised string (or number as string) when visible, else "". */
export function siteText(settings, key, lang) {
  if (!siteSettingVisible(settings, key)) return "";
  const value = siteRow(settings, key).value;
  if (value == null) return "";
  if (typeof value === "number") return String(value);
  if (typeof value === "string") return value;
  const code = lang === "fr" ? "fr" : "ar";
  return String(value[code] || value.ar || value.fr || "");
}

export function siteNumber(settings, key, fallback = 0) {
  const n = Number(siteRow(settings, key).value);
  return Number.isFinite(n) ? n : fallback;
}

function copyVisibleI18n(settings, ss, key, field) {
  const row = ss[key];
  if (row?.is_visible === false || !row?.value) return;
  const def = DEF_BY_KEY[key]?.defaultValue;
  const current = settings[field];
  if (current && def && keepLegacyI18n(DEF_BY_KEY[key], row.value, current)) return;
  settings[field] = row.value;
}

function copyRenewal(settings) {
  settings.renewalText = { ar: "", fr: "" };
}

function copyOffersTitle(settings, ss) {
  const offers = ss.offers_label?.value;
  if (!offers || ss.offers_label?.is_visible === false) return;
  const anniversary = (settings.homeSections || []).find(
    (section) => section.id === "anniversary" || section.collection === "special-offers"
  );
  if (anniversary) anniversary.title = offers;
}

/** Old demos claimed “12 months” in the badge. Hide that claim until the merchant writes a real policy. */
function scrubLegacyWarranty(ss) {
  const row = ss?.warranty_label;
  if (!row?.value) return;
  const ar = String(row.value.ar || "");
  const fr = String(row.value.fr || "");
  if (ar !== "ضمان 12 شهرًا" && fr !== "Garantie 12 mois") return;
  row.is_visible = false;
  row.value = { ar: "ضمان المتجر", fr: "Garantie boutique" };
}

const LEGACY_I18N = [
  ["announcement", "announcement"],
  ["categoriesTitle", "categories_title"],
  ["serviceTitle", "service_title"],
  ["trustTitle", "trusted_by"]
];

/** Keep settings.announcement (marketing page) and siteSettings.announcement (texts page) in sync.
    Hydrate used to copy siteSettings LAST, so a saved banner snapped back to the default copy. */
export function alignLegacySiteSettings(settings) {
  if (!settings) return settings;
  const ss = mergeSiteSettings(settings.siteSettings, settings);
  for (const [legacyKey, ssKey] of LEGACY_I18N) {
    const def = DEF_BY_KEY[ssKey]?.defaultValue;
    const row = ss[ssKey] || { value: def, is_visible: true };
    const legacy = settings[legacyKey];
    if (!legacy) continue;
    if (i18nEq(legacy, row.value)) continue;
    if (!i18nEq(legacy, def)) {
      row.value = i18nText(legacy);
      ss[ssKey] = { ...row, value: row.value };
    } else if (!i18nEq(row.value, def)) {
      settings[legacyKey] = i18nText(row.value);
    }
  }
  settings.siteSettings = ss;
  return settings;
}

/** Copy siteSettings onto the legacy fields the rest of the app already reads. */
export function applySiteSettingsToState(settings, _lang) {
  if (!settings) return settings;
  alignLegacySiteSettings(settings);
  const ss = settings.siteSettings;
  const days = Number(ss.return_days?.value);
  if (Number.isFinite(days) && days > 0) settings.returnDays = Math.min(90, Math.round(days));
  settings.returnEnabled = ss.return_days?.is_visible !== false;
  settings.noRisk = {
    visible: ss.no_risk?.is_visible !== false,
    title: ss.no_risk?.value || { ar: "بدون مخاطرة", fr: "Sans risque" },
    text: ss.no_risk_text?.value || settings.noRisk?.text || { ar: "", fr: "" }
  };
  copyVisibleI18n(settings, ss, "announcement", "announcement");
  copyVisibleI18n(settings, ss, "categories_title", "categoriesTitle");
  copyVisibleI18n(settings, ss, "service_title", "serviceTitle");
  if (ss.trusted_by?.value) settings.trustTitle = ss.trusted_by.value;
  copyRenewal(settings);
  copyOffersTitle(settings, ss);
  scrubLegacyWarranty(ss);
  copyThemeSettings(settings, ss);
  return settings;
}

function copyThemeSettings(settings, ss) {
  const themeId = ss.theme_id?.value;
  if (typeof themeId === "string" && themeId) settings.themeId = themeId;
  else if (!settings.themeId) settings.themeId = "hamas-violet";
  const custom = ss.custom_theme?.value;
  if (custom && typeof custom === "object" && !Array.isArray(custom)) settings.customTheme = custom;
}

export function siteSettingsToRows(settings) {
  const ss = mergeSiteSettings(settings?.siteSettings, settings);
  return Object.entries(ss).map(([key, row]) => ({
    key,
    value: row.value,
    is_visible: row.is_visible !== false
  }));
}

export function rowsToSiteSettings(rows) {
  /** @type {Record<string, { value: any, is_visible: boolean }>} */
  const saved = {};
  for (const row of rows || []) {
    if (!row?.key) continue;
    saved[row.key] = { value: row.value, is_visible: row.is_visible !== false };
  }
  return mergeSiteSettings(saved);
}
