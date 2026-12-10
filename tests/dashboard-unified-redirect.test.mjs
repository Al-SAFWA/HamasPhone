import test from "node:test";
import assert from "node:assert/strict";
import { install } from "../assets/js/ui/dashboard/01-auth-screens.js";

test("dashboard login redirects to unified account login", () => {
  const previous = globalThis.window;
  let destination = "";
  globalThis.window = { location: { replace: (url) => (destination = url) }, addEventListener: () => {} };
  try {
    const ctx = { session: { role: "owner" } };
    install(ctx);
    ctx.renderLogin();
    assert.equal(destination, "account.html");
    assert.equal(ctx.session, null);
  } finally {
    globalThis.window = previous;
  }
});

test("expired session keeps notice and redirects to the same unified form", () => {
  const oldWindow = globalThis.window;
  const oldStorage = globalThis.sessionStorage;
  const stored = new Map();
  let listener;
  let destination = "";
  globalThis.sessionStorage = { setItem: (k, v) => stored.set(k, v), removeItem: (k) => stored.delete(k) };
  globalThis.window = {
    location: { replace: (url) => (destination = url) },
    addEventListener: (_name, fn) => (listener = fn)
  };
  try {
    const ctx = { session: { role: "owner" }, dt: (ar) => ar, closeModal: () => {} };
    install(ctx);
    listener({ detail: { reason: "expired" } });
    assert.equal(destination, "account.html");
    assert.match(stored.get("restore_login_notice_v1"), /انتهت الجلسة/);
  } finally {
    globalThis.window = oldWindow;
    globalThis.sessionStorage = oldStorage;
  }
});
