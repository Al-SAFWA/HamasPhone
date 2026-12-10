import test from "node:test";
import assert from "node:assert/strict";
import { install } from "../assets/js/services/08-catalog.js";

function context(draft) {
  const calls = [];
  const ctx = {
    REMOTE: true,
    CFG: { stateTable: "restore_state" },
    session: { mode: "supabase" },
    draft,
    state: { products: [], collections: [], settings: { coupons: [] } },
    supa: async (path, opts = {}) => {
      calls.push({ path, opts });
      if (path.includes("restore_state?"))
        return [{ data: { products: [], collections: [], settings: { coupons: [] } } }];
      if (path.includes("restore_import_catalog_atomic")) return { products: 0, collections: 0, coupons: 0 };
      return [];
    },
    writeJSON: () => true,
    hydrate: (x) => x,
    clone: (x) => structuredClone(x),
    addAudit: () => {}
  };
  install(ctx);
  return { ctx, calls };
}

test("legacy catalog migration is blocked before network requests when a draft exists", async () => {
  const { ctx, calls } = context({ products: [{ handle: "draft" }] });
  await assert.rejects(ctx.catalog.importFromState(), /غير منشورة/);
  assert.equal(calls.length, 0);
});

test("migration reads published snapshot then calls only the atomic import RPC", async () => {
  const { ctx, calls } = context(null);
  await ctx.catalog.importFromState();
  assert.equal(calls.filter((c) => c.opts.method === "POST").length, 1);
  assert.match(calls.find((c) => c.opts.method === "POST").path, /restore_import_catalog_atomic/);
});
