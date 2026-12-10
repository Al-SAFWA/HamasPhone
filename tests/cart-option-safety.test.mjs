import test from "node:test";
import assert from "node:assert/strict";
import { install } from "../assets/js/ui/storefront/02-cart.js";

function setup(product, variantId) {
  let raw = JSON.stringify([{ handle: product.handle, variantId, qty: 1 }]);
  const previous = globalThis.localStorage;
  globalThis.localStorage = {
    getItem: () => raw,
    setItem: (_key, value) => {
      raw = value;
    }
  };
  const ctx = {
    CART_KEY: "cart",
    BY_HANDLE: new Map([[product.handle, product]]),
    MAX_QTY: 20,
    syncBadges: () => {},
    renderCart: () => {},
    toast: () => {},
    t: (v) => v
  };
  install(ctx);
  return {
    ctx,
    restore: () => {
      globalThis.localStorage = previous;
    }
  };
}

test("stale option ID is not silently substituted by first option", () => {
  const t = setup({ handle: "phone", price: 100, stock: 5, variants: [{ id: "new", price: 200, stock: 5 }] }, "old");
  try {
    const item = t.ctx.cartDetails()[0];
    assert.equal(item.variant.id, "old");
    assert.equal(item.variant.invalid, true);
    assert.equal(t.ctx.maxOrderable("phone", "old"), 0);
  } finally {
    t.restore();
  }
});

test("simple product has explicit base marker for checkout", () => {
  const t = setup({ handle: "case", price: 20, stock: 4, variants: [] }, "case");
  try {
    assert.equal(t.ctx.cartDetails()[0].variant.isBase, true);
  } finally {
    t.restore();
  }
});
