import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { categoryType } from "../assets/js/ui/dashboard/07c-product-category.js";
import { install } from "../assets/js/ui/dashboard/07b-product-editor.js";

for (const width of [390, 1440])
  test(`options switch works for accessory and phone at viewport ${width}`, () => {
    const dom = new JSDOM('<div id="root"></div>');
    Object.defineProperty(dom.window, "innerWidth", { value: width });
    const previous = { window: globalThis.window, document: globalThis.document, HTMLElement: globalThis.HTMLElement };
    Object.assign(globalThis, {
      window: dom.window,
      document: dom.window.document,
      HTMLElement: dom.window.HTMLElement
    });
    try {
      const item = {
        type: "Smartphone",
        collections: [],
        title: {},
        price: 0,
        stock: 1,
        colors: [],
        options: [],
        variants: [],
        images: []
      };
      const ctx = {
        model: {
          collections: [
            { handle: "cat-custom", title: { ar: "شواحن" } },
            { handle: "phones", title: { ar: "هواتف" } }
          ]
        },
        editBuffer: item,
        dt: (ar) => ar,
        esc: (s) => String(s ?? ""),
        icon: () => "",
        editToggle: () => "",
        R: { remote: false }
      };
      install(ctx);
      const root = document.querySelector("#root");
      root.innerHTML = ctx.productEditorMarkup(
        item,
        '<option value="cat-custom">شواحن</option><option value="phones">هواتف</option>'
      );
      ctx.mountProductEditor(root);
      const category = root.querySelector('[data-edit-path="collections.0"]');
      const select = (value) => {
        category.value = value;
        category.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
        item.collections = [value];
      };
      select("cat-custom");
      assert.equal(item.type, "Other");
      let toggle = root.querySelector("[data-pe-has-choices]");
      assert.equal(toggle.disabled, false);
      assert.equal(toggle.checked, false);
      assert.equal(root.querySelector("[data-pe-value]"), null);
      assert.equal(root.querySelector("[data-pe-base-field]").hidden, false);
      assert.doesNotThrow(() => ctx.readProductEditor(item, root));
      toggle.click();
      assert.ok(root.querySelector("[data-pe-value]"));
      toggle = root.querySelector("[data-pe-has-choices]");
      toggle.click();
      assert.equal(root.querySelector("[data-pe-value]"), null);
      select("phones");
      assert.equal(item.type, "Smartphone");
      let phoneToggle = root.querySelector("[data-pe-has-choices]");
      assert.equal(phoneToggle.disabled, false);
      assert.equal(phoneToggle.checked, false);
      phoneToggle.click();
      assert.ok(root.querySelector("[data-pe-value]"));
      phoneToggle = root.querySelector("[data-pe-has-choices]");
      phoneToggle.click();
      assert.equal(root.querySelector("[data-pe-value]"), null);
      assert.doesNotThrow(() => ctx.readProductEditor(item, root));
      root.innerHTML = ctx.productEditorMarkup(item, '<option value="phones" selected>هواتف</option>');
      assert.equal(root.querySelector("[data-pe-has-choices]").checked, false);
    } finally {
      Object.assign(globalThis, previous);
      dom.window.close();
    }
  });

test("existing Honor and Redmi phone categories remain classified as phones", () => {
  assert.equal(categoryType("cat-mxi8k8fv"), "Smartphone");
  assert.equal(categoryType("cat-mxi8km4t"), "Smartphone");
});
