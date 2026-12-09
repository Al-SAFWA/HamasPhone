// @ts-check
/* Writes a resolved store theme onto the document (storefront only). */

import { THEME_CACHE_KEY, applyVisitorMode, themeVars } from "../domain/themes.js";

export function cacheTheme(theme) {
  const vars = themeVars(theme);
  try {
    localStorage.setItem(THEME_CACHE_KEY, JSON.stringify({ id: theme.id, mode: theme.mode, ...vars }));
  } catch {
    /* private mode */
  }
  return vars;
}

function isDashboard() {
  if (document.body?.dataset.page === "dashboard") return true;
  return /dashboard\.html(?:$|\?)/.test(location.pathname);
}

/**
 * @param {import("../domain/themes.js").StoreTheme} theme
 * @param {{ persist?: boolean, visitorMode?: "dark" | "light" }} [opts]
 */
export function applyTheme(theme, { persist = true, visitorMode } = {}) {
  if (isDashboard()) return theme;
  const painted = visitorMode ? applyVisitorMode(theme, visitorMode) : theme;
  const html = document.documentElement;
  const vars = persist ? cacheTheme(painted) : themeVars(painted);
  html.dataset.theme = painted.mode;
  html.dataset.storeTheme = theme.id;
  for (const [name, value] of Object.entries(vars)) html.style.setProperty(name, value);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", painted.mode === "light" ? painted.bg1 : painted.bg3);
  return painted;
}
