import test from "node:test";
import assert from "node:assert/strict";
import { contrastRatio } from "../assets/js/domain/themes.js";
import { HERO_PRESETS, normalizeHeroSlide } from "../assets/js/domain/hero-colors.js";

const gradientStops = (gradient) => [...gradient.matchAll(/#[\da-f]{6}/gi)].map(([hex]) => hex);

test("every selectable hero background keeps its automatic text color readable", () => {
  assert.equal(HERO_PRESETS.length, 7);
  for (const preset of HERO_PRESETS) {
    const text = preset.dark ? "#FFFFFF" : "#0F172A";
    for (const stop of gradientStops(preset.bg)) {
      assert.ok(contrastRatio(text, stop) >= 4.5, `${preset.id}: ${text} on ${stop}`);
    }
    const corrected = normalizeHeroSlide({ bg: preset.bg, dark: !preset.dark });
    assert.equal(corrected.dark, preset.dark);
  }
});

test("safe imported custom gradients get a readable text mode", () => {
  const safe = normalizeHeroSlide({
    bg: "linear-gradient(90deg,#07152f 0%,#152d55 100%)",
    dark: false
  });
  assert.equal(safe.dark, true);
  assert.equal(safe.bg, "linear-gradient(90deg,#07152f 0%,#152d55 100%)");
});

test("unsafe or unrecognized imported gradients are replaced by the safe preset", () => {
  const unsafe = normalizeHeroSlide({ bg: "linear-gradient(90deg,#000000 0%,#ffffff 100%)", dark: false });
  assert.equal(unsafe.bg, HERO_PRESETS[0].bg);
  assert.equal(unsafe.dark, true);
  const unrecognized = normalizeHeroSlide({ bg: "url(javascript:alert(1))", dark: false });
  assert.equal(unrecognized.bg, HERO_PRESETS[0].bg);
  assert.equal(unrecognized.dark, true);
});
