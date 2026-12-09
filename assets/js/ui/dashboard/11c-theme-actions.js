// @ts-check
/* Dashboard storefront-theme actions (save, pick, custom builder). */

import { applyStyleVars } from "../style-vars.js";
import {
  CUSTOM_THEME_ID,
  DEFAULT_THEME_ID,
  HEX_RE,
  autoFixCustom,
  isHex,
  isMode,
  resolveTheme,
  themeById,
  themeIssues
} from "../../domain/themes.js";
import { cacheTheme } from "../../services/02b-apply-theme.js";
import { ensureThemeUi } from "./11b-theme-ui.js";

function writeTheme(settings, id, custom) {
  if (!settings) return;
  settings.themeId = id;
  settings.customTheme = custom;
  settings.siteSettings = settings.siteSettings || {};
  settings.siteSettings.theme_id = { value: id, is_visible: true };
  settings.siteSettings.custom_theme = { value: custom || {}, is_visible: true };
}

function persistLocal(ctx, id, custom) {
  writeTheme(ctx.model.settings, id, custom);
  writeTheme(ctx.R.state.settings, id, custom);
  if (ctx.R.draft?.settings) writeTheme(ctx.R.draft.settings, id, custom);
  ctx.R.writeJSON(ctx.R.LS_STATE, ctx.R.state);
  if (ctx.R.draft) ctx.R.writeJSON(ctx.R.LS_DRAFT, ctx.R.draft);
  cacheTheme(resolveTheme(id, custom));
  ctx.R.channel?.postMessage({ type: "state", updatedAt: ctx.R.state.updatedAt });
  window.dispatchEvent(new CustomEvent("restore:changed", { detail: { source: "theme" } }));
}

async function pushRemote(ctx, id, custom) {
  if (!ctx.R.REMOTE || !ctx.R.supa) return true;
  try {
    await ctx.R.supa(
      `/rest/v1/${ctx.R.CFG.siteSettingsTable || "site_settings"}`,
      {
        method: "POST",
        body: JSON.stringify([
          { key: "theme_id", value: id, is_visible: true },
          { key: "custom_theme", value: custom || {}, is_visible: true }
        ]),
        headers: { Prefer: "resolution=merge-duplicates,return=minimal" }
      },
      true
    );
    return true;
  } catch (error) {
    console.warn("Restore: theme sync skipped", error);
    return false;
  }
}

function refreshAppearance(ctx) {
  ctx.renderRoute();
}

function readCustom(ui) {
  return {
    mode: isMode(ui.custom.mode) ? ui.custom.mode : "dark",
    bg1: isHex(ui.custom.bg1) ? ui.custom.bg1 : "#6848D8",
    bg3: isHex(ui.custom.bg3) ? ui.custom.bg3 : "#3B2A8C",
    accent: isHex(ui.custom.accent) ? ui.custom.accent : "#F85830",
    highlight: isHex(ui.custom.highlight) ? ui.custom.highlight : "#FACC15"
  };
}

export function buildThemeActions(ctx) {
  return {
    "theme-filter": ({ node }) => {
      const ui = ensureThemeUi(ctx);
      const id = node.dataset.id;
      ui.filter = id === "dark" || id === "light" ? id : "all";
      refreshAppearance(ctx);
    },
    "pick-theme": ({ node }) => {
      const ui = ensureThemeUi(ctx);
      ui.selectedId = node.dataset.id || DEFAULT_THEME_ID;
      ui.builder = false;
      refreshAppearance(ctx);
    },
    "open-theme-builder": () => {
      const ui = ensureThemeUi(ctx);
      ui.selectedId = CUSTOM_THEME_ID;
      ui.builder = true;
      refreshAppearance(ctx);
    },
    "theme-from-preset": ({ node }) => {
      const ui = ensureThemeUi(ctx);
      const preset = themeById(node.value);
      ui.custom = {
        mode: preset.mode,
        bg1: preset.bg1,
        bg3: preset.bg3,
        accent: preset.accent,
        highlight: preset.highlight
      };
      ui.selectedId = CUSTOM_THEME_ID;
      ui.builder = true;
      refreshAppearance(ctx);
    },
    "autofix-theme": () => {
      const ui = ensureThemeUi(ctx);
      const fixed = autoFixCustom(readCustom(ui));
      ui.custom = {
        mode: fixed.mode,
        bg1: fixed.bg1,
        bg3: fixed.bg3,
        accent: fixed.accent,
        highlight: fixed.highlight
      };
      ui.selectedId = CUSTOM_THEME_ID;
      ctx.toast(
        fixed.changed.length
          ? ctx.dt(`تم ضبط: ${fixed.changed.join("، ")}`, `Corrigé : ${fixed.changed.join(", ")}`)
          : ctx.dt("لا يحتاج إصلاحاً", "Rien à corriger"),
        "good"
      );
      refreshAppearance(ctx);
    },
    "reset-custom-theme": () => {
      const ui = ensureThemeUi(ctx);
      const preset = themeById(DEFAULT_THEME_ID);
      ui.custom = {
        mode: preset.mode,
        bg1: preset.bg1,
        bg3: preset.bg3,
        accent: preset.accent,
        highlight: preset.highlight
      };
      ui.selectedId = CUSTOM_THEME_ID;
      refreshAppearance(ctx);
    },
    "reset-theme": async () => {
      const ui = ensureThemeUi(ctx);
      ui.selectedId = DEFAULT_THEME_ID;
      ui.builder = false;
      persistLocal(ctx, DEFAULT_THEME_ID, null);
      const ok = await pushRemote(ctx, DEFAULT_THEME_ID, {});
      ctx.toast(
        ok
          ? ctx.dt("تمت استعادة الثيم البنفسجي", "Thème violet rétabli")
          : ctx.dt("حُفظ محلياً", "Enregistré en local"),
        ok ? "good" : "error"
      );
      refreshAppearance(ctx);
    },
    "save-theme": async () => {
      const ui = ensureThemeUi(ctx);
      let id = ui.selectedId || DEFAULT_THEME_ID;
      let custom = null;
      let corrected = [];
      if (id === CUSTOM_THEME_ID) {
        const fixed = autoFixCustom(readCustom(ui));
        corrected = fixed.changed;
        custom = {
          mode: fixed.mode,
          bg1: fixed.bg1,
          bg3: fixed.bg3,
          accent: fixed.accent,
          highlight: fixed.highlight
        };
        const issues = themeIssues(resolveTheme(CUSTOM_THEME_ID, custom));
        if (!issues.textOk || !issues.buttonOk || !issues.highlightOk) {
          ctx.toast(
            ctx.dt(
              "تعذر ضبط تباين الألوان؛ اختر ثيماً جاهزاً.",
              "Impossible de garantir le contraste ; choisissez un thème prédéfini."
            ),
            "error"
          );
          return;
        }
        ui.custom = { ...custom };
      } else {
        id = themeById(id).id;
      }
      persistLocal(ctx, id, custom);
      const ok = await pushRemote(ctx, id, custom || {});
      const saved = corrected.length
        ? ctx.dt("تم إصلاح التباين تلقائياً وحفظ الثيم", "Contraste corrigé automatiquement et thème enregistré")
        : ctx.dt("تم حفظ الثيم", "Thème enregistré");
      ctx.toast(ok ? saved : ctx.dt("حُفظ محلياً فقط", "Enregistré en local seulement"), ok ? "good" : "error");
      refreshAppearance(ctx);
    }
  };
}

function onThemeField(ctx, node) {
  const ui = ensureThemeUi(ctx);
  const key = node.dataset.themeField;
  const value = node.value;
  if (key === "mode") {
    if (!isMode(value)) return;
    ui.custom.mode = value;
  } else if (node.type === "color" || HEX_RE.test(value)) {
    if (!isHex(value) && node.type !== "color") return;
    ui.custom[key] = value.toUpperCase();
  } else {
    return;
  }
  ui.selectedId = CUSTOM_THEME_ID;
  ui.builder = true;
  refreshAppearance(ctx);
}

/** @param {DashboardCtx} ctx */
export function install(ctx) {
  document.addEventListener("input", (event) => {
    const node = /** @type {HTMLElement} */ (event.target);
    if (node?.dataset?.themeField) onThemeField(ctx, /** @type {HTMLInputElement} */ (node));
  });
  document.addEventListener("change", (event) => {
    const node = /** @type {HTMLElement} */ (event.target);
    if (node?.dataset?.action === "theme-from-preset") {
      buildThemeActions(ctx)["theme-from-preset"]({ node: /** @type {any} */ (node) });
    }
  });
  Object.assign(ctx, { applyStyleVars });
}
