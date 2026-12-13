import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { install } from "../assets/js/ui/dashboard/07b-product-editor.js";

function setup() {
  const dom = new JSDOM('<html><body><div id="root"></div></body></html>');
  const previous = { window: globalThis.window, document: globalThis.document, HTMLElement: globalThis.HTMLElement };
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement });
  const item = {
    handle: "test-phone",
    type: "Smartphone",
    title: { ar: "هاتف", fr: "phone" },
    collections: ["phones"],
    price: 90000,
    stock: 0,
    colors: [],
    options: [],
    variants: [],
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
  const input = (selector, value) => {
    const el = root.querySelector(selector);
    assert.ok(el, selector);
    el.value = value;
    el.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
  };
  open();
  root.querySelector("[data-pe-has-choices]").click();
  return { dom, previous, item, ctx, root, open, input };
}

test("colour-by-capacity grid is the only stock input with colours; values survive save and reopen", () => {
  const t = setup();
  try {
    const { root, item, ctx, input, open } = t;
    input('[data-pe-value="0"]', "256");
    input('[data-pe-price="0"]', "99000");
    assert.ok(root.querySelector('[data-pe-stock="0"]'));
    root.querySelector("[data-pe-add-row]").click();
    input('[data-pe-value="1"]', "128");
    input('[data-pe-price="1"]', "90000");
    root.querySelector('[data-pe-color="Red"]').click();
    root.querySelector('[data-pe-color="White"]').click();
    assert.equal(root.querySelector('[data-pe-stock="0"]'), null);
    assert.equal(root.querySelector("[data-pe-stock-heading]").hidden, true);
    for (const [key, value] of [
      ["Red|256", "3"],
      ["White|256", "4"],
      ["Red|128", "5"],
      ["White|128", "6"]
    ]) {
      const selector = `[data-pe-grid="${key}"]`;
      assert.equal(root.querySelector(selector).readOnly, false);
      input(selector, value);
    }
    ctx.readProductEditor(item, root);
    assert.deepEqual(
      item.variants.map((v) => [v.color, v.storage, v.price, v.stock]),
      [
        ["Red", "256", 99000, 3],
        ["White", "256", 99000, 4],
        ["Red", "128", 90000, 5],
        ["White", "128", 90000, 6]
      ]
    );
    assert.equal(item.stock, 18);
    open();
    assert.equal(root.querySelector('[data-pe-grid="Red|256"]').value, "3");
    assert.equal(root.querySelector('[data-pe-grid="White|128"]').value, "6");
    assert.equal(root.querySelector('[data-pe-stock="0"]'), null);
  } finally {
    Object.assign(globalThis, t.previous);
    t.dom.window.close();
  }
});

test("without colours the stock field remains editable for each capacity", () => {
  const t = setup();
  try {
    t.input('[data-pe-value="0"]', "256");
    t.input('[data-pe-price="0"]', "99000");
    t.input('[data-pe-stock="0"]', "7");
    t.ctx.readProductEditor(t.item, t.root);
    assert.equal(t.item.variants[0].stock, 7);
    assert.equal(t.root.querySelector("[data-pe-stock-heading]").hidden, false);
  } finally {
    Object.assign(globalThis, t.previous);
    t.dom.window.close();
  }
});
