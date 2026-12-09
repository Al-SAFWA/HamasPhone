import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { install } from "../assets/js/services/04b-session-store.js";

for (const expired of [false, true]) {
  test(`staff handoff is single-use and ${expired ? "rejects expired tokens" : "restores valid tokens"}`, () => {
    const dom = new JSDOM("", { url: "https://example.com/dashboard.html" });
    const previous = {
      window: globalThis.window,
      sessionStorage: globalThis.sessionStorage,
      localStorage: globalThis.localStorage,
      BroadcastChannel: globalThis.BroadcastChannel
    };
    globalThis.window = dom.window;
    globalThis.sessionStorage = dom.window.sessionStorage;
    globalThis.localStorage = dom.window.localStorage;
    globalThis.BroadcastChannel = undefined;
    try {
      const meta = { mode: "supabase", role: "owner", expiresAt: Date.now() + 3600000 };
      const ctx = {
        readSessionMeta: () => meta,
        REMOTE: true,
        tokenVault: {},
        LS_REMEMBER: "remember",
        SESSION_CHANNEL: "test",
        writeSessionMeta: () => {},
        sessionMetaOf: (x) => x
      };
      sessionStorage.setItem(
        "restore_staff_handoff_v1",
        JSON.stringify({
          accessToken: "access",
          refreshToken: "refresh",
          createdAt: Date.now() - (expired ? 31000 : 10)
        })
      );
      install(ctx);
      ctx.restoreRememberedSession();
      assert.equal(sessionStorage.getItem("restore_staff_handoff_v1"), null);
      assert.equal(ctx.session?.accessToken || null, expired ? null : "access");
      assert.equal(ctx.tokenVault.refreshToken || null, expired ? null : "refresh");
      assert.equal(localStorage.length, 0);
    } finally {
      Object.assign(globalThis, previous);
      dom.window.close();
    }
  });
}
