import test from "node:test";
import assert from "node:assert/strict";
import { productToRow, rowToProduct } from "../assets/js/domain/catalog-mappers.js";
import { mapRepoProduct } from "../assets/js/ui/storefront/11a-product-mappers.js";

test("final prices survive the database delta format and the product page mapping", () => {
  const product = {
    handle: "example-phone",
    title: { ar: "هاتف", fr: "Téléphone" },
    price: 90000,
    compare: 120000,
    stock: 7,
    options: [{ name: "Storage", values: ["128 GB", "256 GB"] }],
    variants: [
      { id: "v128", storage: "128 GB", o1: "128 GB", price: 90000, price_delta: 0, stock: 4 },
      { id: "v256", storage: "256 GB", o1: "256 GB", price: 110000, price_delta: 20000, stock: 3 }
    ]
  };
  const mapped = productToRow(product);
  assert.equal(mapped.row.price, 90000);
  assert.deepEqual(
    mapped.variants.map((v) => v.price_delta),
    [0, 20000]
  );
  const read = rowToProduct(mapped.row, mapped.variants);
  assert.deepEqual(
    read.variants.map((v) => v.price),
    [90000, 110000]
  );
  const page = mapRepoProduct({ ...mapped.row, restore_product_variants: mapped.variants }, read);
  assert.deepEqual(
    page.variants.map((v) => v.price),
    [90000, 110000]
  );
  assert.equal(page.price, 90000);
});

test("a removed remote discount cannot be resurrected from cached product data", () => {
  const row = { handle: "phone", price: 90000, compare_at: null, stock: 1, restore_product_variants: [] };
  const product = mapRepoProduct(row, { compare: 120000, compareAt: 120000, options: [] });
  assert.equal(product.price, 90000);
  assert.equal(product.compare, 0);
  assert.equal(product.compareAt, 0);
});
