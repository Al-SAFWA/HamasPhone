import test from "node:test";
import assert from "node:assert/strict";
import { defaultSiteSettings } from "../assets/js/domain/site-settings.js";
import { renderStoreThemes } from "../assets/js/ui/dashboard/11b-theme-ui.js";
import { install as installAppearance } from "../assets/js/ui/dashboard/11-appearance.js";
import { install as installContent } from "../assets/js/ui/dashboard/09-content-nav.js";

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function dashboardContext() {
  return {
    dt: (ar) => ar,
    esc: escapeHtml,
    icon: () => '<svg aria-hidden="true"></svg>',
    lng: (value) => (typeof value === "string" ? value : value?.ar || ""),
    directImageEditor: (label, path) => `<input data-path="${path}" aria-label="${label}">`,
    field: (label, path) => `<input data-path="${path}" aria-label="${label}">`,
    directToggle: (label, path, checked) =>
      `<label><input type="checkbox" data-path="${path}" data-type="bool" ${checked ? "checked" : ""}>${label}</label>`,
    model: {
      settings: {
        themeId: "hamas-violet",
        customTheme: null,
        logo: "",
        logoWhite: "",
        favicon: "",
        font: "Tajawal",
        colors: { primary: "#F85830", purple: "#6848D8", ink: "#1C1917", lavender: "#F5F3FF" },
        storeName: { ar: "متجري", fr: "Ma boutique" },
        tagline: { ar: "أهلاً بك", fr: "Bienvenue" },
        darkMode: true,
        animations: true,
        pwa: true,
        trustBar: [
          { icon: "truck", label: { ar: "توصيل مجاني", fr: "Livraison gratuite" } },
          { icon: "shield", label: { ar: "ضمان المتجر", fr: "Garantie boutique" } },
          { icon: "return", label: { ar: "إرجاع خلال 10 أيام", fr: "Retour sous 10 jours" } },
          { icon: "badgeCheck", label: { ar: "فحص بواسطة خبراء", fr: "Vérifié par des experts" } }
        ],
        siteSettings: defaultSiteSettings(),
        navigation: [],
        footerColumns: []
      }
    }
  };
}

test("custom theme editor uses clearer controls and the violet preset has no brand suffix", () => {
  const ctx = dashboardContext();
  ctx.themeUi = {
    filter: "all",
    builder: true,
    selectedId: "custom",
    custom: { mode: "dark", bg1: "#6848D8", bg3: "#3B2A8C", accent: "#F85830", highlight: "#FCDE67" }
  };
  const html = renderStoreThemes(ctx);
  assert.match(html, /اختر لوحة ألوان/);
  assert.match(html, /الأزرار والشارات/);
  assert.match(html, /خصص ألوان متجرك/);
  assert.match(html, />بنفسجي</);
  assert.doesNotMatch(html, /بنفسجي حماس/);
});

test("appearance screen removes the confusing corner-radius input", () => {
  const ctx = dashboardContext();
  installAppearance(ctx);
  const html = ctx.viewAppearance();
  assert.doesNotMatch(html, /الانحناء|settings\.radius/);
  assert.match(html, /خط الواجهة/);
});

test("store benefits editor uses friendly labels and edits the displayed site settings", () => {
  const ctx = dashboardContext();
  installContent(ctx);
  const html = ctx.trustTabHTML();
  assert.match(html, /المزايا التي يراها الزبون/);
  assert.match(html, /التوصيل المجاني/);
  assert.match(html, /settings\.siteSettings\.free_delivery\.value\.ar/);
  assert.match(html, /settings\.siteSettings\.return_days\.value/);
  assert.doesNotMatch(html, /settings\.trustBar\.0\.icon/);
});
