/* Restore — theme initialization (inline script replacement for strict CSP).
   Sets lang/dir plus the cached storefront palette before first paint. */
(() => {
  "use strict";

  const LS_LANG = "restore_lang_v1";
  const LS_THEME = "restore_theme_v1";
  const LS_STORE = "restore_store_theme_vars_v1";
  const HEX = /^#[0-9A-Fa-f]{6}$/;
  const RGBA = /^(?:#[0-9A-Fa-f]{6}|rgba?\()/;
  const PALETTE = {
    "--bg-1": HEX,
    "--bg-2": HEX,
    "--bg-3": HEX,
    "--accent": HEX,
    "--on-accent": HEX,
    "--highlight": HEX,
    "--input-bg": HEX,
    "--input-text": HEX
  };
  const DERIVED = {
    "--text-main": HEX,
    "--text-sub": /^(?:#[0-9A-Fa-f]{6}|rgba?\(|color-mix\()/,
    "--card-bg": RGBA,
    "--card-border": RGBA,
    "--media-bg": RGBA
  };

  const lang = localStorage.getItem(LS_LANG) === "fr" ? "fr" : "ar";
  const html = document.documentElement;
  html.lang = lang;
  html.dir = lang === "ar" ? "rtl" : "ltr";
  html.dataset.lang = lang;

  const isDash = /dashboard\.html(?:$|\?)/.test(location.pathname);
  const theme =
    localStorage.getItem(LS_THEME) || (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");

  function paintKeys(raw, keys) {
    Object.keys(keys).forEach((name) => {
      const value = raw[name];
      if (typeof value === "string" && keys[name].test(value)) html.style.setProperty(name, value);
    });
  }

  function luminance(hex) {
    const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    const linear = channels.map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  }

  function contrast(a, b) {
    if (!HEX.test(String(a || "")) || !HEX.test(String(b || ""))) return 0;
    const values = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (values[0] + 0.05) / (values[1] + 0.05);
  }

  function safeCache(raw) {
    if (raw.mode !== "dark" && raw.mode !== "light") return false;
    const backgrounds = [raw["--bg-1"], raw["--bg-2"], raw["--bg-3"]];
    const main = raw["--text-main"];
    const sub = raw["--text-sub"];
    if (
      ![...backgrounds, main, sub, raw["--accent"], raw["--on-accent"], raw["--highlight"]].every((value) =>
        HEX.test(String(value || ""))
      )
    )
      return false;
    if (backgrounds.some((background) => contrast(main, background) < 4.5 || contrast(sub, background) < 4.5))
      return false;
    if (contrast(raw["--on-accent"], raw["--accent"]) < 4.5) return false;
    const highlightSurfaces = [...backgrounds, raw.mode === "dark" ? "#020617" : "#FFFFFF"];
    return highlightSurfaces.every((background) => contrast(raw["--highlight"], background) >= 4.5);
  }

  function paintCache(raw) {
    if (!raw || typeof raw !== "object" || raw.mode !== theme || !safeCache(raw)) return;
    paintKeys(raw, PALETTE);
    paintKeys(raw, DERIVED);
    const paint = theme === "light" ? raw["--bg-1"] : raw["--bg-3"];
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta && HEX.test(String(paint || ""))) meta.setAttribute("content", paint);
  }

  if (!isDash) {
    try {
      paintCache(JSON.parse(localStorage.getItem(LS_STORE) || "null"));
    } catch {
      /* ignore broken cache */
    }
  }

  html.dataset.theme = theme;
  try {
    if (sessionStorage.getItem("restore_lang_swap")) {
      html.classList.add("lang-enter");
      sessionStorage.removeItem("restore_lang_swap");
    }
  } catch {
    /* private mode */
  }

  window.RESTORE_THEME_INIT = { lang, theme };
})();
