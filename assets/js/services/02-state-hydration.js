// @ts-check
/* state.js → Default content (part 2)
   Extracted mechanically from the former monolith; shared state lives on `ctx` (see state.js). */

import { applyBrandFavicon } from "../domain/brand-logo.js";
import { pickOnAccent, resolveTheme } from "../domain/themes.js";
import { applyTheme } from "./02b-apply-theme.js";

export function install(ctx) {
  Object.assign(ctx, { applyDocument });
  const FONT_STACKS = {
    Montserrat: '"Cairo", "Montserrat", "Noto Sans Arabic", system-ui, sans-serif',
    Inter: '"Inter", "Noto Sans Arabic", system-ui, sans-serif',
    Roboto: '"Roboto", "Noto Sans Arabic", system-ui, sans-serif',
    "Open Sans": '"Open Sans", "Noto Sans Arabic", system-ui, sans-serif',
    Poppins: '"Poppins", "Noto Sans Arabic", system-ui, sans-serif',
    "Noto Sans": '"Noto Sans", "Noto Sans Arabic", system-ui, sans-serif',
    Tajawal: '"Tajawal", "Noto Sans Arabic", system-ui, sans-serif',
    Cairo: '"Cairo", "Noto Sans Arabic", system-ui, sans-serif',
    Amiri: '"Amiri", "Noto Naskh Arabic", serif',
    "System UI": 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Noto Sans Arabic", sans-serif'
  };

  function resolvedColors() {
    const raw = window.BRAND && window.BRAND.colors;
    const brand = /** @type {{ primary?: string, purple?: string, lavender?: string, ink?: string }} */ (
      raw && typeof raw === "object" ? raw : {}
    );
    const saved = ctx.state.settings.colors || {};
    const primary = String(saved.primary || "").toLowerCase();
    if (primary && primary !== "#ff6400") return saved;
    return {
      primary: brand.primary || "#7c3aed",
      purple: brand.purple || "#d946ef",
      lavender: brand.lavender || "#f3e8ff",
      ink: brand.ink || "#1a1028"
    };
  }

  function visitorMode() {
    if (ctx.state.settings.darkMode === false) return "light";
    return ctx.theme === "dark" ? "dark" : "light";
  }

  function applyDashboardColors(html, colors) {
    if (colors.primary) html.style.setProperty("--orange", colors.primary);
    if (colors.button) html.style.setProperty("--btn", colors.button);
    else html.style.removeProperty("--btn");
    if (colors.purple) html.style.setProperty("--purple", colors.purple);
    if (colors.ink && ctx.theme !== "dark") html.style.setProperty("--ink", colors.ink);
    else html.style.removeProperty("--ink");
    if (colors.lavender && ctx.theme !== "dark") html.style.setProperty("--lav", colors.lavender);
    else html.style.removeProperty("--lav");
  }

  function applyStorefrontColors(colors, mode) {
    const body = document.body;
    if (!body) return;
    const set = (name, value) => {
      if (/^#[0-9a-f]{6}$/i.test(value || "")) body.style.setProperty(name, value);
      else body.style.removeProperty(name);
    };
    set("--orange", colors.primary);
    set("--accent", colors.primary);
    const button = colors.button || colors.primary;
    set("--btn", button);
    set("--on-button", /^#[0-9a-f]{6}$/i.test(button || "") ? pickOnAccent(button) : "");
    set("--on-accent", /^#[0-9a-f]{6}$/i.test(colors.primary || "") ? pickOnAccent(colors.primary) : "");
    set("--purple", colors.purple);
    set("--purple-text", colors.purple);
    // Dark text and pale surfaces from a light brand palette would make dark mode unreadable.
    set("--text-main", mode === "light" ? colors.ink : "");
    set("--text-sub", mode === "light" ? colors.ink : "");
    set("--lav", mode === "light" ? colors.lavender : "");
    set("--lav-2", mode === "light" ? colors.lavender : "");
  }

  function applyDocument() {
    applyBrandFavicon(ctx.state.settings, document);
    const html = document.documentElement;
    const dashboard = document.body?.dataset.page === "dashboard";
    if (dashboard) {
      html.dataset.theme = ctx.theme;
      applyDashboardColors(html, resolvedColors());
    } else {
      html.lang = ctx.lang;
      html.dir = ctx.lang === "ar" ? "rtl" : "ltr";
      html.dataset.lang = ctx.lang;
      const mode = visitorMode();
      applyTheme(resolveTheme(ctx.state.settings.themeId, ctx.state.settings.customTheme), {
        persist: true,
        visitorMode: mode
      });
      applyStorefrontColors(resolvedColors(), mode);
    }
    html.dataset.motion = ctx.state.settings.animations === false ? "off" : "on";
    if (ctx.state.settings.radius != null) html.style.setProperty("--radius", `${ctx.state.settings.radius}px`);
    const font = ctx.state.settings.font || "Montserrat";
    html.style.setProperty("--font-main", FONT_STACKS[font] || FONT_STACKS.Montserrat);
  }

  function isStaleRestoreDemo(saved) {
    if (!saved || !ctx.LOCAL_DEV || ctx.REMOTE) return false;
    if ((window.BRAND?.key || "") !== "demo") return false;
    const name = `${saved.settings?.storeName?.ar || ""} ${saved.settings?.storeName?.fr || ""}`;
    const legacyAr = String.fromCharCode(0x0631, 0x064a, 0x0633, 0x062a, 0x0648, 0x0631);
    return name.includes(legacyAr) || /\bRestore\b/i.test(name);
  }

  const savedState = ctx.readJSON(ctx.LS_STATE, null);
  const dropSaved = isStaleRestoreDemo(savedState);
  ctx.state = ctx.hydrate(dropSaved ? null : savedState);
  if (dropSaved) {
    ctx.writeJSON(ctx.LS_STATE, ctx.state);
    try {
      localStorage.removeItem(ctx.LS_DRAFT);
    } catch {}
  }
  ctx.draft = null;
  {
    const savedDraft = dropSaved ? null : ctx.readJSON(ctx.LS_DRAFT, null);
    if (savedDraft) ctx.draft = ctx.hydrate(savedDraft);
  }
  const startedAt = Date.now();
  const channel = "BroadcastChannel" in window ? new BroadcastChannel(ctx.SYNC_CHANNEL) : null;
  Object.assign(ctx, { FONT_STACKS, savedState, startedAt, channel });
}
