import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  defaultSiteSettings,
  featureEnabled,
  featureSwitchKey,
  mergeSiteSettings,
  rowsToSiteSettings,
  siteSettingsToRows,
  siteSettingVisible,
  siteText,
  TOGGLEABLE_FEATURES
} from "../assets/js/domain/site-settings.js";
import { isUploadedLogo, logoVariants } from "../assets/js/domain/brand-logo.js";
import { install as installContent } from "../assets/js/ui/dashboard/09-content-nav.js";

const settingsWith = (rows) => ({ siteSettings: mergeSiteSettings(rows) });

test("every benefit with a switch is on by default and shown", () => {
  const settings = settingsWith(undefined);
  for (const key of TOGGLEABLE_FEATURES) {
    assert.equal(featureEnabled(settings, key), true, key);
    assert.ok(defaultSiteSettings()[featureSwitchKey(key)], `${key} switch row exists`);
  }
  assert.equal(siteSettingVisible(settings, "free_delivery"), true);
  assert.match(siteText(settings, "free_delivery", "fr"), /Livraison gratuite/);
});

test("turning a benefit switch off hides it, even when its show flag is on", () => {
  const settings = settingsWith({ free_delivery_enabled: { value: false, is_visible: true } });
  assert.equal(featureEnabled(settings, "free_delivery"), false);
  assert.equal(siteSettingVisible(settings, "free_delivery"), false);
  assert.equal(siteText(settings, "free_delivery", "ar"), "");
  assert.equal(siteSettingVisible(settings, "warranty_label"), false, "warranty stays hidden by default");
});

test("the return period switch hides the return text on the storefront", () => {
  const settings = settingsWith({
    return_days: { value: 14, is_visible: true },
    return_days_enabled: { value: false, is_visible: true }
  });
  assert.equal(siteSettingVisible(settings, "return_days"), false);
  assert.equal(siteText(settings, "return_days", "ar"), "");
});

test("a store saved before the switches existed keeps its benefits on", () => {
  const legacyRows = [{ key: "free_delivery", value: { ar: "توصيل", fr: "Livraison" }, is_visible: true }];
  const settings = { siteSettings: rowsToSiteSettings(legacyRows) };
  assert.equal(featureEnabled(settings, "free_delivery"), true);
  assert.equal(siteSettingVisible(settings, "free_delivery"), true);
});

test("switch state survives publish: rows written to the database and read back", () => {
  const settings = settingsWith({ checked_experts_enabled: { value: false, is_visible: true } });
  const rows = siteSettingsToRows(settings);
  const switchRow = rows.find((row) => row.key === "checked_experts_enabled");
  assert.deepEqual(switchRow, { key: "checked_experts_enabled", value: false, is_visible: true });
  const reloaded = { siteSettings: rowsToSiteSettings(rows) };
  assert.equal(featureEnabled(reloaded, "checked_experts"), false);
  assert.equal(siteSettingVisible(reloaded, "checked_experts"), false);
});

function trustContext(siteSettings) {
  const ctx = {
    dt: (ar) => ar,
    esc: (value) => String(value ?? ""),
    icon: () => "",
    lng: (value) => (typeof value === "string" ? value : value?.ar || ""),
    directImageEditor: () => "",
    directToggle: (label, path, checked) =>
      `<label data-path="${path}" data-type="bool">${label}${checked ? " on" : " off"}</label>`,
    model: {
      settings: {
        trustBar: [{ icon: "truck", label: { ar: "توصيل", fr: "Livraison" } }],
        siteSettings
      }
    }
  };
  installContent(ctx);
  return ctx;
}

test("the dashboard trust card has a feature switch bound to its own row, next to the show switch", () => {
  const ctx = trustContext(settingsWith({ free_delivery_enabled: { value: false, is_visible: true } }).siteSettings);
  const html = ctx.trustTabHTML();
  assert.match(html, /data-path="settings\.siteSettings\.free_delivery_enabled\.value"/);
  assert.match(html, /data-path="settings\.siteSettings\.free_delivery\.is_visible"/);
  assert.match(html, /الميزة مفعّلة[^<]*off/, "the switch shows the saved off state");
});

test("the logo helpers use only uploaded files and never the built-in brand files", () => {
  assert.equal(isUploadedLogo("assets/img/brand-logo.svg"), false);
  assert.equal(isUploadedLogo("assets/img/brand-logo-white.svg"), false);
  assert.equal(isUploadedLogo(""), false);
  assert.equal(isUploadedLogo("assets/img/uploads/logo.png"), true);
  assert.deepEqual(logoVariants({ logo: "assets/img/brand-logo.svg", logoWhite: "" }), { primary: "", white: "" });
  assert.deepEqual(logoVariants({ logo: "u/dark.png", logoWhite: "u/white.png" }), {
    primary: "u/dark.png",
    white: "u/white.png"
  });
});

test("dark mode swaps in the white logo, and light mode never shows it", () => {
  const css = readFileSync(new URL("../assets/css/restore.css", import.meta.url), "utf8");
  assert.match(css, /html\[data-theme="dark"\] \.logo \.logo-on-light \{ display: none; \}/);
  assert.match(css, /html:not\(\[data-theme="dark"\]\) \.logo \.logo-on-dark \{ display: none; \}/);
  const header = readFileSync(new URL("../assets/js/ui/storefront/04-header-footer.js", import.meta.url), "utf8");
  assert.match(header, /logo-on-dark/);
  assert.match(header, /logoVariants\(ctx\.SET\)/);
});
