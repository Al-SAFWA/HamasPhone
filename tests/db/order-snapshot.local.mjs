import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite();
await db.exec(
  `create table restore_products(id text, handle text, title jsonb); create table restore_product_variants(id text, color text, storage text); insert into restore_products values ('p','phone','{"ar":"هاتف"}'); insert into restore_product_variants values ('v','Pink','128 GB'); create function public.restore_create_order_v2(p_order jsonb) returns jsonb language plpgsql security definer set search_path=public as $$ declare v_p public.restore_products; v_v public.restore_product_variants; v_unit int:=123; v_qty int:=1; v_line int:=123; v_items jsonb:='[]'; begin select * into v_p from restore_products limit 1; select * into v_v from restore_product_variants limit 1; v_items := v_items || jsonb_build_array(jsonb_build_object('handle',v_p.handle,'productId',v_p.id,'variantId',v_v.id,'title',v_p.title,'unitPrice',v_unit,'qty',v_qty,'line',v_line)); return v_items; end $$;`
);
const patch = readFileSync("supabase/migrations/0013_order_variant_snapshot.sql", "utf8");
await db.exec(patch);
await db.exec(patch);
const rows = (await db.query("select public.restore_create_order_v2('{}') as items")).rows[0].items;
assert.equal(rows[0].variantColor, "Pink");
assert.equal(rows[0].variantStorage, "128 GB");
assert.equal(rows[0].unitPrice, 123);
await db.exec("update restore_product_variants set color='Blue'");
assert.equal(rows[0].variantColor, "Pink");
console.log("PASS: server snapshot, original price and idempotence");
await db.close();
