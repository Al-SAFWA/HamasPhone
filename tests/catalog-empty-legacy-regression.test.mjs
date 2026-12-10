import test from "node:test";
import assert from "node:assert/strict";
import { install } from "../assets/js/services/08-catalog.js";

function catalogContext(version) {
  return {
    REMOTE: true,
    CFG: {},
    LS_STATE: "state",
    state: {
      products: [{ handle: "legacy" }],
      collections: [{ handle: "legacy-category" }],
      settings: { coupons: [{ code: "OLD" }] }
    },
    supa: async (path) => (path.includes("restore_catalog_meta") ? [{ version }] : []),
    hydrate: (data) => data,
    writeJSON: () => true
  };
}

test("a pristine legacy store continues to display its existing demo data", async () => {
  const ctx = catalogContext(0);
  install(ctx);
  assert.equal(await ctx.loadCatalogNow({ silent: true }), false);
  assert.equal(ctx.catalogInfo.source, "state");
  assert.equal(ctx.state.products[0].handle, "legacy");
});

test("after migration an empty catalog stays empty and does not resurrect legacy products", async () => {
  const ctx = catalogContext(1);
  install(ctx);
  assert.equal(await ctx.loadCatalogNow({ silent: true }), true);
  assert.equal(ctx.catalogInfo.source, "tables");
  assert.deepEqual(ctx.state.products, []);
  assert.deepEqual(ctx.state.collections, []);
  assert.deepEqual(ctx.state.settings.coupons, []);
});
