import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { install } from "../assets/js/services/02-state-hydration.js";
import { contrastRatio } from "../assets/js/domain/themes.js";

test("published brand colors override the theme, while dark text remains readable", () => {
  const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "https://example.test/" });
  const old = {
    window: globalThis.window,
    document: globalThis.document,
    location: globalThis.location,
    localStorage: globalThis.localStorage
  };
  Object.assign(globalThis, {
    window: dom.window,
    document: dom.window.document,
    location: dom.window.location,
    localStorage: dom.window.localStorage
  });
  try {
    const colors = { primary: "#123456", button: "#ffee00", purple: "#aa22bb", ink: "#112233", lavender: "#eeeeee" };
    const state = { settings: { colors, themeId: "ocean-blue", darkMode: true }, updatedAt: "" };
    const ctx = {
      state,
      theme: "light",
      lang: "ar",
      LS_STATE: "state",
      LS_DRAFT: "draft",
      LOCAL_DEV: false,
      REMOTE: false,
      readJSON: () => null,
      hydrate: () => state,
      writeJSON: () => true
    };
    install(ctx);
    ctx.applyDocument();
    const style = document.body.style;
    assert.equal(document.documentElement.dataset.storeTheme, "ocean-blue");
    assert.equal(style.getPropertyValue("--orange"), "#123456");
    assert.equal(style.getPropertyValue("--btn"), "#ffee00");
    assert.equal(style.getPropertyValue("--purple"), "#aa22bb");
    assert.equal(style.getPropertyValue("--text-main"), "#112233");
    assert.equal(style.getPropertyValue("--lav"), "#eeeeee");
    assert.ok(contrastRatio(style.getPropertyValue("--on-button"), colors.button) >= 4.5);
    assert.ok(contrastRatio(style.getPropertyValue("--on-accent"), colors.primary) >= 4.5);
    ctx.theme = "dark";
    ctx.applyDocument();
    assert.equal(style.getPropertyValue("--text-main"), "");
    assert.equal(style.getPropertyValue("--lav"), "");
    assert.equal(style.getPropertyValue("--btn"), "#ffee00");
    ctx.state.settings.colors.button = "not-a-color";
    ctx.applyDocument();
    assert.equal(style.getPropertyValue("--btn"), "");
  } finally {
    Object.assign(globalThis, old);
    dom.window.close();
  }
});
