import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  CUSTOM_THEME_ID,
  DEFAULT_THEME_ID,
  THEMES,
  applyVisitorMode,
  autoFixCustom,
  contrastRatio,
  isHex,
  mixHex,
  pickOnAccent,
  resolveTheme,
  textOn,
  themeIssues
} from "../assets/js/domain/themes.js";

test("ten ready themes exist and the default is simply named violet", () => {
  assert.equal(THEMES.length, 10);
  assert.equal(THEMES[0].id, DEFAULT_THEME_ID);
  assert.equal(THEMES[0].name, "بنفسجي");
});

test("invalid custom values fall back to Hamas violet", () => {
  const bad = resolveTheme(CUSTOM_THEME_ID, { mode: "neon", bg1: "red", bg3: "#fff", accent: "nope", highlight: 3 });
  assert.equal(bad.id, DEFAULT_THEME_ID);
  assert.equal(isHex("red"), false);
  assert.equal(isHex("#F85830"), true);
});

test("custom theme mixes bg2 and picks a readable onAccent", () => {
  const theme = resolveTheme(CUSTOM_THEME_ID, {
    mode: "dark",
    bg1: "#6848D8",
    bg3: "#3B2A8C",
    accent: "#F85830",
    highlight: "#FACC15"
  });
  assert.equal(theme.id, CUSTOM_THEME_ID);
  assert.equal(theme.bg2, mixHex("#6848D8", "#3B2A8C", 0.5));
  assert.equal(theme.onAccent, pickOnAccent("#F85830"));
  assert.ok(contrastRatio(theme.onAccent, theme.accent) >= 4.5);
});

test("all ten presets meet WCAG contrast floors", () => {
  const rows = [];
  for (const theme of THEMES) {
    const text = textOn(theme);
    const issues = themeIssues(theme);
    rows.push({
      id: theme.id,
      text1: contrastRatio(text, theme.bg1),
      text2: contrastRatio(text, theme.bg2),
      text3: contrastRatio(text, theme.bg3),
      btn: contrastRatio(theme.onAccent, theme.accent),
      hi: Math.min(...[theme.bg1, theme.bg2, theme.bg3].map((background) => contrastRatio(theme.highlight, background)))
    });
    assert.equal(issues.textOk, true, `${theme.id} text`);
    assert.equal(issues.buttonOk, true, `${theme.id} button`);
    assert.equal(issues.highlightOk, true, `${theme.id} highlight`);
  }
  assert.equal(rows.length, 10);
});

test("auto-fix corrects a too-light custom dark background before saving or rendering", () => {
  const broken = { mode: "dark", bg1: "#F8FAFC", bg3: "#FFFFFF", accent: "#F85830", highlight: "#FACC15" };
  const fixed = autoFixCustom(broken);
  const issues = themeIssues(resolveTheme(CUSTOM_THEME_ID, broken));
  assert.equal(issues.textOk, true);
  assert.equal(issues.buttonOk, true);
  assert.equal(issues.highlightOk, true);
  assert.ok(fixed.changed.includes("bg1") || fixed.changed.includes("bg3"));
  assert.equal(resolveTheme(CUSTOM_THEME_ID, broken).bg1, fixed.bg1);
});

test("every arbitrary custom palette resolves to readable text, buttons, links, and visitor modes", () => {
  const colors = ["#000000", "#FFFFFF", "#FF00FF", "#777777", "#00FF00", "#FACC15"];
  for (const mode of ["dark", "light"]) {
    for (const bg1 of colors) {
      for (const bg3 of colors) {
        const custom = { mode, bg1, bg3, accent: bg3, highlight: bg1 };
        for (const theme of [
          resolveTheme(CUSTOM_THEME_ID, custom),
          applyVisitorMode(resolveTheme(CUSTOM_THEME_ID, custom), mode === "dark" ? "light" : "dark")
        ]) {
          const issues = themeIssues(theme);
          assert.equal(issues.textOk, true, `${mode} ${bg1}/${bg3} text`);
          assert.equal(issues.buttonOk, true, `${mode} ${bg1}/${bg3} button`);
          assert.equal(issues.highlightOk, true, `${mode} ${bg1}/${bg3} highlight`);
        }
      }
    }
  }
});

test("Hamas violet onAccent was darkened for button contrast", () => {
  assert.equal(THEMES[0].onAccent.toUpperCase(), "#1C1917");
});

test("visitor light mode lightens a dark store palette without dropping the accent", () => {
  const base = resolveTheme(DEFAULT_THEME_ID);
  const light = applyVisitorMode(base, "light");
  assert.equal(base.mode, "dark");
  assert.equal(light.mode, "light");
  assert.equal(light.accent, base.accent);
  assert.equal(light.id, base.id);
  assert.notEqual(light.bg1, base.bg1);
  const same = applyVisitorMode(base, "dark");
  assert.equal(same, base);
});

test("visitor dark mode darkens a light store palette", () => {
  const base = resolveTheme("classic-light");
  const dark = applyVisitorMode(base, "dark");
  assert.equal(base.mode, "light");
  assert.equal(dark.mode, "dark");
  assert.equal(dark.accent, base.accent);
  assert.notEqual(dark.bg3, base.bg3);
});

test("theme-init does not let the store cache overwrite the visitor night/day preference", () => {
  const src = readFileSync(new URL("../assets/js/theme-init.js", import.meta.url), "utf8");
  assert.equal(src.includes("theme = raw.mode"), false);
  assert.match(src, /restore_lang_swap/);
});

test("storefront pages load themes.css", () => {
  for (const name of ["index.html", "product.html", "checkout.html"]) {
    const html = readFileSync(new URL(`../${name}`, import.meta.url), "utf8");
    assert.match(html, /assets\/css\/themes\.css/);
  }
});
