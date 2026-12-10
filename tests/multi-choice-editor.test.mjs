import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { install } from "../assets/js/ui/dashboard/07b-product-editor.js";

function scenario(colors) {
  const dom = new JSDOM('<html><body><div id="root"></div></body></html>');
  const previous = { window: globalThis.window, document: globalThis.document, HTMLElement: globalThis.HTMLElement };
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement });
  const item = {
    handle: "test-phone",
    type: "Smartphone",
    title: { ar: "هاتف", fr: "phone" },
    collections: ["phones"],
    price: 100,
    stock: 20,
    colors: colors
      ? [
          { name: "Black", hex: "#111111" },
          { name: "Blue", hex: "#222222" }
        ]
      : [],
    options: [
      { name: "Storage", values: ["128 GB", "256 GB"] },
      { name: "Condition", values: ["New", "Good"] }
    ],
    variants: [
      { id: "a", o1: "128 GB", o2: "New", price: 100, compare: 180, battery: 95 },
      { id: "b", o1: "128 GB", o2: "Good", price: 90, compare: 160, battery: 90 },
      { id: "c", o1: "256 GB", o2: "New", price: 120, compare: 200, battery: 95 },
      { id: "d", o1: "256 GB", o2: "Good", price: 110, compare: 180, battery: 90 }
    ],
    images: []
  };
  const ctx = {
    model: { collections: [] },
    editBuffer: item,
    dt: (ar) => ar,
    esc: (s) => String(s ?? ""),
    icon: () => "",
    editToggle: () => "",
    R: { remote: false }
  };
  install(ctx);
  const root = document.querySelector("#root");
  const open = () => {
    root.innerHTML = ctx.productEditorMarkup(item, "");
    ctx.mountProductEditor(root);
  };
  open();
  return { dom, previous, item, ctx, root, open };
}

test("multi-option editor retains all combinations and individual stocks on save/reopen", () => {
  const t = scenario(true);
  try {
    const inputs = [...t.root.querySelectorAll("[data-pe-multi]")];
    assert.equal(inputs.length, 8);
    inputs.forEach((n, i) => (n.value = String(i + 1)));
    t.ctx.readProductEditor(t.item, t.root);
    assert.equal(t.item.stock, 36);
    assert.equal(t.item.variants.length, 8);
    assert.deepEqual(
      t.item.options.map((o) => o.name),
      ["Color", "Storage", "Condition"]
    );
    assert.deepEqual(
      t.item.variants.map((v) => v.price).sort((a, b) => a - b),
      [90, 90, 100, 100, 110, 110, 120, 120]
    );
    assert.equal(t.item.variants.filter((v) => v.battery === 95).length, 4);
    t.open();
    assert.equal(t.root.querySelectorAll("[data-pe-multi]").length, 8);
    assert.deepEqual(
      [...t.root.querySelectorAll("[data-pe-multi]")].map((n) => Number(n.value)).sort((a, b) => a - b),
      [1, 2, 3, 4, 5, 6, 7, 8]
    );
  } finally {
    Object.assign(globalThis, t.previous);
    t.dom.window.close();
  }
});

test("multi-option editor works without colors", () => {
  const t = scenario(false);
  try {
    assert.equal(t.root.querySelectorAll("[data-pe-multi]").length, 4);
    t.ctx.readProductEditor(t.item, t.root);
    assert.equal(t.item.variants.length, 4);
    assert.deepEqual(
      t.item.options.map((o) => o.name),
      ["Storage", "Condition"]
    );
  } finally {
    Object.assign(globalThis, t.previous);
    t.dom.window.close();
  }
});
