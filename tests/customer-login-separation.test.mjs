import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { install } from "../assets/js/ui/storefront/14-static-pages.js";

test("customer sign-in uses customer authentication and stays on account page", async () => {
  const dom = new JSDOM('<div id="account-root"></div>', { url: "https://example.com/account.html" });
  const oldDocument = globalThis.document;
  globalThis.document = dom.window.document;
  let customer = null;
  let staffCalls = 0;
  const ctx = {
    SET: { storeName: "Store" },
    t: (s) => s,
    L: (s) => s,
    esc: (s) => String(s),
    R: {
      getCustomer: () => customer,
      getCustomerOrders: () => [],
      customerReviews: () => [],
      login: async () => {
        staffCalls++;
        throw new Error("not staff");
      },
      customerLogin: async (email) => {
        customer = { name: "Customer", email, wishlist: [] };
      }
    },
    ICON: {},
    BY_HANDLE: new Map(),
    toast: () => {},
    renderCustomerAccount: () => {}
  };
  try {
    install(ctx);
    ctx.renderAccount();
    document.querySelector("#login-email").value = "test@example.com";
    document.querySelector("#login-password").value = "password123";
    document
      .querySelector("#login-form")
      .dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true }));
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(staffCalls, 1);
    assert.equal(dom.window.location.pathname, "/account.html");
    assert.equal(document.querySelector(".account-profile h1").textContent, "Customer");
  } finally {
    globalThis.document = oldDocument;
    dom.window.close();
  }
});
