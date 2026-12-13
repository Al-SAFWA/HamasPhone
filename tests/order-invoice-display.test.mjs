import { test } from "node:test";
import assert from "node:assert/strict";
import { install } from "../assets/js/ui/dashboard/05-orders.js";

test("order modal and invoice show order-time color, capacity and store name", () => {
  let modal = "";
  let payload = "";
  globalThis.location = { origin: "https://example.test", pathname: "/dashboard.html" };
  globalThis.sessionStorage = {
    setItem(_key, value) {
      payload = value;
    },
    removeItem() {}
  };
  globalThis.window = {
    open() {
      return {};
    }
  };
  const item = {
    handle: "phone",
    variantId: "v1",
    variantColor: "Pink",
    variantStorage: "128 GB",
    title: "Phone",
    qty: 1,
    line: 100,
    price: 100
  };
  const order = { id: "test", items: [item], status: "new", createdAt: "2024-01-01", customer: {}, total: 100 };
  const ctx = {
    model: {
      products: [{ handle: "phone", variants: [{ id: "v1", color: "Blue", storage: "256 GB" }] }],
      settings: { storeName: { ar: "حماس فون" }, address: { ar: "" } }
    },
    dashLang: "ar",
    R: { getOrders: () => [order], statusMeta: () => ({ label: "new", color: "green" }) },
    dt: (ar) => ar,
    lng: (v) => (typeof v === "object" ? v?.ar || "" : v || ""),
    esc: (v) => String(v || "").replaceAll("<", "&lt;"),
    money: (n) => String(n || 0),
    icon: () => "",
    statusOptions: () => "",
    orderActionBar: () => "",
    orderWhatsAppLink: () => "",
    openModal: (_title, body) => {
      modal = body;
    },
    fmtDate: () => "",
    digits: () => ""
  };
  install(ctx);
  ctx.viewOrderModal("test");
  assert.match(modal, /اللون: Pink/);
  assert.match(modal, /السعة: 128 GB/);
  assert.doesNotMatch(modal, /Blue/);
  ctx.printOrder(order, "invoice");
  const body = JSON.parse(payload).body;
  assert.match(body, /حماس فون/);
  assert.match(body, /brand-invoice-icon\.svg/);
  assert.doesNotMatch(body, /brand-logo\.svg/);
  assert.match(body, /اللون: Pink/);
  assert.match(body, /السعة: 128 GB/);
  ctx.model.settings.logo = "assets/img/custom-logo.svg";
  ctx.printOrder(order, "invoice");
  assert.match(JSON.parse(payload).body, /custom-logo\.svg/);
  delete ctx.model.settings.logo;
  ctx.printOrder(order, "label");
  assert.match(JSON.parse(payload).body, /brand-logo\.svg/);
  delete item.variantColor;
  delete item.variantStorage;
  ctx.viewOrderModal("test");
  assert.match(modal, /اللون: Blue/);
  delete globalThis.location;
  delete globalThis.window;
});
