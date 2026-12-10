import test from "node:test";
import assert from "node:assert/strict";
import { legacyProductToRow } from "../assets/js/domain/catalog-mappers.js";

test("legacy import never copies aggregate inventory into unknown option stocks", () => {
  const product = {
    id: "phone",
    handle: "phone",
    title: "Phone",
    price: 100,
    stock: 13,
    variants: [{ id: "a" }, { id: "b", stock: 4 }, { id: "c", stock: 0 }]
  };
  const result = legacyProductToRow(product);
  assert.equal(result.row.stock, 13);
  assert.deepEqual(
    result.variants.map((v) => v.stock),
    [0, 4, 0]
  );
  assert.equal(product.variants[0].stock, undefined);
});

test("legacy wildcard palette becomes separate color and capacity rows without guessed inventory", () => {
  const product = {
    id: "phone",
    handle: "phone",
    title: "Phone",
    price: 100,
    stock: 13,
    colors: [{ name: "Black" }, { name: "Pink" }],
    options: [{ name: "Storage", values: ["128 GB", "256 GB"] }],
    variants: [
      { id: "a", o1: "128 GB", price: 100 },
      { id: "b", o1: "256 GB", price: 150 }
    ]
  };
  const result = legacyProductToRow(product);
  assert.deepEqual(
    result.variants.map((v) => [v.color, v.storage, v.stock, v.price_delta]),
    [
      ["Black", "128 GB", 0, 0],
      ["Pink", "128 GB", 0, 0],
      ["Black", "256 GB", 0, 50],
      ["Pink", "256 GB", 0, 50]
    ]
  );
  assert.equal(new Set(result.variants.map((v) => v.id)).size, 4);
});

test("explicit color option is not multiplied again", () => {
  const product = {
    id: "earbuds",
    handle: "earbuds",
    title: "Earbuds",
    price: 100,
    stock: 2,
    colors: [{ name: "White" }, { name: "Black" }],
    options: [{ name: "Color", values: ["White", "Black"] }],
    variants: [
      { id: "w", o1: "White", stock: 1 },
      { id: "b", o1: "Black", stock: 1 }
    ]
  };
  const rows = legacyProductToRow(product).variants;
  assert.deepEqual(
    rows.map((v) => [v.color, v.stock]),
    [
      ["White", 1],
      ["Black", 1]
    ]
  );
});

test("three-axis legacy products preserve all color, storage and condition prices in relational round trip", async () => {
  const { rowToProduct } = await import("../assets/js/domain/catalog-mappers.js");
  const product = {
    handle: "phone-pro",
    title: "Phone Pro",
    price: 100,
    stock: 10,
    colors: [{ name: "Black" }, { name: "Blue" }],
    options: [
      { name: "Storage", values: ["128 GB", "256 GB"] },
      { name: "Condition", values: ["New", "Good"] }
    ],
    variants: [
      { id: "a", o1: "128 GB", o2: "New", price: 100 },
      { id: "b", o1: "128 GB", o2: "Good", price: 90 },
      { id: "c", o1: "256 GB", o2: "New", price: 120 },
      { id: "d", o1: "256 GB", o2: "Good", price: 110 }
    ]
  };
  const saved = legacyProductToRow(product);
  const restored = rowToProduct(saved.row, saved.variants, saved.collectionHandles);
  assert.deepEqual(
    restored.options.map((o) => o.name),
    ["Color", "Storage", "Condition"]
  );
  assert.equal(restored.variants.length, 8);
  for (const original of product.variants) {
    for (const color of ["Black", "Blue"]) {
      const item = restored.variants.find((v) => v.o1 === color && v.o2 === original.o1 && v.o3 === original.o2);
      assert.ok(item, `${color}/${original.o1}/${original.o2}`);
      assert.equal(item.price, original.price);
      assert.equal(item.stock, 0);
    }
  }
});
