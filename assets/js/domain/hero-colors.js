// @ts-check
/* Safe hero backgrounds: the selected text color must stay readable across every gradient stop. */

import { contrastRatio } from "./themes.js";

export const HERO_PRESETS = [
  {
    id: "night",
    bg: "linear-gradient(145deg,#160f3d 0%,#24145b 46%,#361c75 100%)",
    dark: true,
    ar: "ليلي",
    fr: "Nuit"
  },
  {
    id: "blue",
    bg: "linear-gradient(135deg,#102a63 0%,#173f8a 55%,#1e4fa3 100%)",
    dark: true,
    ar: "أزرق",
    fr: "Bleu"
  },
  {
    id: "sky",
    bg: "linear-gradient(135deg,#eef3ff 0%,#d9e5ff 45%,#f7c7ff 100%)",
    dark: false,
    ar: "سماوي",
    fr: "Ciel"
  },
  {
    id: "sea",
    bg: "linear-gradient(135deg,#064e3b 0%,#0b5e4c 50%,#0f766e 100%)",
    dark: true,
    ar: "بحري",
    fr: "Mer"
  },
  { id: "black", bg: "linear-gradient(135deg,#111111 0%,#444444 100%)", dark: true, ar: "أسود", fr: "Noir" },
  { id: "white", bg: "linear-gradient(135deg,#ffffff 0%,#ececec 100%)", dark: false, ar: "أبيض", fr: "Blanc" },
  {
    id: "violet",
    bg: "linear-gradient(145deg,#281050 0%,#3b176f 50%,#4c1d95 100%)",
    dark: true,
    ar: "بنفسجي",
    fr: "Violet"
  }
];

const DEFAULT_HERO = HERO_PRESETS[0];
const CUSTOM_GRADIENT_RE =
  /^linear-gradient\(\s*(?:(?:\d+(?:\.\d+)?(?:deg|rad|turn))\s*,\s*)?#[\da-f]{6}(?:\s+\d+(?:\.\d+)?%)?(?:\s*,\s*#[\da-f]{6}(?:\s+\d+(?:\.\d+)?%)?)+\s*\)$/i;
const norm = (value) =>
  String(value || "")
    .replace(/\s+/g, "")
    .toLowerCase();

export function heroPresetFor(bg) {
  return HERO_PRESETS.find((preset) => norm(preset.bg) === norm(bg)) || null;
}

/** Corrects a custom slide's text mode, or replaces an unsafe/unknown gradient with a safe preset.
 * @param {Record<string, any>} [slide]
 */
export function normalizeHeroSlide(slide = {}) {
  const source = slide && typeof slide === "object" ? slide : {};
  const bg = String(source.bg || "");
  const preset = heroPresetFor(bg);
  if (preset) return { ...source, bg: preset.bg, dark: preset.dark };

  if (CUSTOM_GRADIENT_RE.test(bg)) {
    const stops = [...bg.matchAll(/#[\da-f]{6}/gi)].map(([hex]) => hex);
    const whiteReadable = stops.every((color) => contrastRatio("#FFFFFF", color) >= 4.5);
    const darkReadable = stops.every((color) => contrastRatio("#0F172A", color) >= 4.5);
    if (whiteReadable || darkReadable) {
      const dark = whiteReadable && darkReadable ? source.dark !== false : whiteReadable;
      return { ...source, bg, dark };
    }
  }

  return { ...source, bg: DEFAULT_HERO.bg, dark: DEFAULT_HERO.dark };
}

export function normalizeHeroSlides(slides) {
  return Array.isArray(slides) ? slides.map(normalizeHeroSlide) : [];
}
