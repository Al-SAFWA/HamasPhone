import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("the button colour is a real setting that falls back to the primary colour", () => {
  const appearance = read("assets/js/ui/dashboard/11-appearance.js");
  assert.match(appearance, /"settings\.colors\.button"/);
  assert.match(appearance, /colors\?\.button \|\| ctx\.model\.settings\.colors\?\.primary/);
  const hydration = read("assets/js/services/02-state-hydration.js");
  assert.match(hydration, /if \(colors\.button\) html\.style\.setProperty\("--btn", colors\.button\);/);
  assert.match(hydration, /else html\.style\.removeProperty\("--btn"\);/);
  const live = read("assets/js/ui/dashboard/21-events-nav.js");
  assert.match(live, /"settings\.colors\.button": "--btn"/);
});

test("storefront primary buttons read --btn and fall back to the theme accent", () => {
  const themes = read("assets/css/themes.css");
  assert.match(
    themes,
    /\.btn-primary,\n[^{]*\.card-buy,\n[^{]*\.search-btn \{\n  background: var\(--btn, var\(--accent\)\);/
  );
  assert.match(themes, /\.btn-whatsapp \{\n  background: var\(--accent\);/);
});

test("default colour defaults are not changed for existing stores", () => {
  const defaults = read("assets/js/services/01a-default-state.js");
  assert.doesNotMatch(defaults, /DEFAULT_COLORS = \{[^}]*button/);
});
