import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { install } from "../assets/js/ui/dashboard/07b-product-editor.js";
import { logoVariants } from "../assets/js/domain/brand-logo.js";

test("laptop editor converts legacy options without touching price and pictures", () => {
  const dom = new JSDOM('<div id="root"></div>');
  const old = { window: globalThis.window, document: globalThis.document, HTMLElement: globalThis.HTMLElement };
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement });
  try {
    const item = {
      handle: "laptop",
      type: "Smartphone",
      collections: ["cat-mxi9t7qx"],
      title: { ar: "حاسوب" },
      price: 6500,
      stock: 1000,
      compare: 0,
      image: "picture1.webp",
      images: ["picture1.webp", "picture2.webp"],
      specs: { ram: { value: "8GB" } },
      colors: [{ name: "Black" }],
      options: [
        { name: "Color", values: ["Black"] },
        { name: "Storage", values: ["128"] }
      ],
      variants: [{ id: "old", color: "Black", storage: "128", stock: 1000 }]
    };
    const ctx = {
      model: { collections: [] },
      editBuffer: item,
      dt: (a) => a,
      esc: (s) => String(s ?? ""),
      icon: () => "",
      editToggle: () => "",
      R: { remote: false }
    };
    install(ctx);
    const root = document.querySelector("#root");
    root.innerHTML = ctx.productEditorMarkup(item, "");
    ctx.mountProductEditor(root);
    assert.equal(root.querySelector("[data-pe-laptop-fields]").hidden, false);
    assert.equal(root.querySelector("[data-pe-normal-colors]").hidden, true);
    assert.equal(root.querySelector("[data-pe-normal-choices]").hidden, true);
    assert.equal(root.querySelector('[data-edit-path="specs.ram.value"]').value, "8GB");
    assert.equal(root.querySelector('[data-edit-path="stock"]').value, "1000");
    ctx.readProductEditor(item, root);
    assert.equal(item.price, 6500);
    assert.deepEqual(item.images, ["picture1.webp", "picture2.webp"]);
    assert.deepEqual(item.variants, []);
    assert.deepEqual(item.options, []);
    assert.equal(item.stock, 1000);
    assert.equal(item.type, "Laptop");
  } finally {
    Object.assign(globalThis, old);
    dom.window.close();
  }
});

test("favicon is fallback only for built-in logo and uploaded logo wins", () => {
  const favicon = "https://example.com/logo.webp";
  assert.equal(logoVariants({ logo: "assets/img/brand-logo.svg", favicon }).primary, favicon);
  assert.equal(logoVariants({ logo: "https://example.com/new.png", favicon }).primary, "https://example.com/new.png");
});
