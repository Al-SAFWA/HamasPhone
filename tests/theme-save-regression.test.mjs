import test from "node:test";
import assert from "node:assert/strict";
import { buildThemeActions } from "../assets/js/ui/dashboard/11c-theme-actions.js";

function context(request) {
  const state = { settings: { themeId: "hamas-violet", siteSettings: {} } };
  const log = [];
  const ctx = {
    model: structuredClone(state),
    R: { remote: true, config: { siteSettingsTable: "site_settings" }, state, draft: null, supa: request },
    saveDraftNow: () => log.push("draft"),
    toast: (message, type) => log.push({ message, type }),
    dt: (ar) => ar,
    renderRoute: () => log.push("render")
  };
  return { ctx, log };
}

test("theme save uses exposed API and sends selected theme to server", async () => {
  const oldWindow = globalThis.window;
  const oldCustomEvent = globalThis.CustomEvent;
  globalThis.window = { dispatchEvent: () => {} };
  globalThis.CustomEvent = class {
    constructor(type, detail) {
      this.type = type;
      this.detail = detail;
    }
  };
  try {
    const calls = [];
    const { ctx, log } = context(async (...args) => calls.push(args));
    const actions = buildThemeActions(ctx);
    actions["pick-theme"]({ node: { dataset: { id: "ocean-blue" } } });
    await actions["save-theme"]();
    assert.equal(ctx.model.settings.themeId, "ocean-blue");
    assert.equal(calls.length, 1);
    assert.equal(calls[0][0], "/rest/v1/site_settings");
    assert.equal(JSON.parse(calls[0][1].body)[0].value, "ocean-blue");
    assert.equal(calls[0][2], true);
    assert.ok(log.includes("draft"));
    assert.equal(log.find((entry) => entry.type)?.type, "good");
  } finally {
    globalThis.window = oldWindow;
    globalThis.CustomEvent = oldCustomEvent;
  }
});

test("theme save reports a remote error instead of claiming success", async () => {
  const oldWindow = globalThis.window;
  const oldCustomEvent = globalThis.CustomEvent;
  globalThis.window = { dispatchEvent: () => {} };
  globalThis.CustomEvent = class {};
  try {
    const { ctx, log } = context(async () => {
      throw new Error("offline");
    });
    const warn = console.warn;
    console.warn = () => {};
    try {
      await buildThemeActions(ctx)["save-theme"]();
    } finally {
      console.warn = warn;
    }
    assert.equal(log.find((entry) => entry.type)?.type, "error");
  } finally {
    globalThis.window = oldWindow;
    globalThis.CustomEvent = oldCustomEvent;
  }
});

test("remote theme save does not report success without a remote client", async () => {
  const oldWindow = globalThis.window;
  const oldCustomEvent = globalThis.CustomEvent;
  globalThis.window = { dispatchEvent: () => {} };
  globalThis.CustomEvent = class {};
  try {
    const { ctx, log } = context(undefined);
    await buildThemeActions(ctx)["save-theme"]();
    assert.equal(log.find((entry) => entry.type)?.type, "error");
  } finally {
    globalThis.window = oldWindow;
    globalThis.CustomEvent = oldCustomEvent;
  }
});
