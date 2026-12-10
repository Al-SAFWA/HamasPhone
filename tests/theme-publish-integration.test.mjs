import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { install as installPublish } from "../assets/js/services/07-publish.js";
import { applyTheme } from "../assets/js/services/02b-apply-theme.js";
import { resolveTheme } from "../assets/js/domain/themes.js";
import { buildThemeActions } from "../assets/js/ui/dashboard/11c-theme-actions.js";

test("theme selection survives save, publish and a fresh visitor loading remote data", async () => {
  const dom = new JSDOM('<!doctype html><html><head><meta name="theme-color"></head><body></body></html>', {
    url: "https://example.test/"
  });
  const old = {
    window: globalThis.window,
    document: globalThis.document,
    location: globalThis.location,
    localStorage: globalThis.localStorage,
    CustomEvent: globalThis.CustomEvent
  };
  Object.assign(globalThis, {
    window: dom.window,
    document: dom.window.document,
    location: dom.window.location,
    localStorage: dom.window.localStorage,
    CustomEvent: dom.window.CustomEvent
  });
  try {
    let stored = null;
    const settings = new Map();
    const supa = async (path, options = {}) => {
      if (path.includes("restore_state") && options.method === "POST") {
        stored = JSON.parse(options.body);
        stored.updated_at = "2026-01-02T00:00:00.000Z";
        return [{ updated_at: stored.updated_at }];
      }
      if (path.includes("restore_state")) return stored ? [stored] : [];
      if (options.method === "POST") {
        for (const row of JSON.parse(options.body)) settings.set(row.key, row);
        return [];
      }
      return [...settings.values()];
    };
    const clone = (value) => structuredClone(value);
    const state = {
      version: 1,
      settings: { themeId: "hamas-violet", siteSettings: {}, colors: {} },
      products: [],
      collections: []
    };
    const context = (initial) => ({
      REMOTE: true,
      CFG: { stateTable: "restore_state", siteSettingsTable: "site_settings" },
      state: clone(initial),
      draft: null,
      catalogInfo: { source: "state" },
      lang: "ar",
      clone,
      hydrate: clone,
      nowISO: () => "2026-01-01T00:00:00.000Z",
      supa,
      remoteSessionValid: async () => true,
      sessionLostMessage: () => "session lost",
      writeJSON: () => true,
      LS_STATE: "state",
      LS_DRAFT: "draft",
      applyDocument() {
        applyTheme(resolveTheme(this.state.settings.themeId, this.state.settings.customTheme));
      }
    });
    const service = context(state);
    installPublish(service);
    const ui = {
      model: clone(state),
      R: { remote: true, config: service.CFG, state: service.state, supa },
      saveDraftNow() {
        service.saveDraft(this.model);
      },
      toast() {},
      dt: (ar) => ar,
      renderRoute() {}
    };
    const actions = buildThemeActions(ui);
    actions["pick-theme"]({ node: { dataset: { id: "ocean-blue" } } });
    await actions["save-theme"]();
    await service.publish(ui.model);
    assert.equal(stored.data.settings.themeId, "ocean-blue");
    assert.equal(settings.get("theme_id").value, "ocean-blue");
    const visitor = context(state);
    installPublish(visitor);
    assert.equal(await visitor.loadRemoteState(), true);
    assert.equal(visitor.state.settings.themeId, "ocean-blue");
    assert.equal(document.documentElement.dataset.storeTheme, "ocean-blue");
    assert.equal(document.documentElement.style.getPropertyValue("--bg-1"), "#1D4ED8");
  } finally {
    Object.assign(globalThis, old);
    dom.window.close();
  }
});
