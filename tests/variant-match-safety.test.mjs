import test from "node:test";
import assert from "node:assert/strict";
import { install } from "../assets/js/ui/storefront/11-product-page.js";

test("missing combination does not silently select another color or capacity", () => {
  const ctx = {};
  install(ctx);
  ctx.PDP.p = {
    options: [
      { name: "Color", values: ["Black", "Blue"] },
      { name: "Storage", values: ["128 GB", "256 GB"] }
    ],
    variants: [{ id: "black-128", o1: "Black", o2: "128 GB", available: true }]
  };
  ctx.PDP.sel = { Color: "Blue", Storage: "256 GB" };
  assert.equal(ctx.pdpVariant(), null);
  ctx.PDP.sel = { Color: "Black", Storage: "128 GB" };
  assert.equal(ctx.pdpVariant().id, "black-128");
});

test("a relational variant with an absent axis cannot match any color", () => {
  const ctx = {};
  install(ctx);
  ctx.PDP.p = {
    _source: "restore_products",
    options: [{ name: "Color", values: ["Blue"] }],
    variants: [{ id: "missing-color", o1: null, available: true }]
  };
  ctx.PDP.sel = { Color: "Blue" };
  assert.equal(ctx.pdpVariant(), null);
});
