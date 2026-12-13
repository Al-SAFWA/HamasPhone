// @ts-check
import { resolveCollectionHandle } from "../../domain/collection-aliases.js";

const CATEGORY_TYPES = {
  "cat-mxi9qs9o": "Laptop",
  "cat-mxi9t7qx": "Laptop",
  phones: "Smartphone",
  android: "Smartphone",
  laptops: "Laptop",
  macbooks: "Macbook",
  tablets: "Tablets",
  watches: "Watch",
  audio: "Audio",
  gaming: "Gaming",
  accessories: "Accessories",
  chargers: "Accessories"
};
export function categoryType(handle) {
  return CATEGORY_TYPES[resolveCollectionHandle(handle)];
}
export function productIsPhone(product, collections) {
  const handle = resolveCollectionHandle(product.collections?.[0]);
  const known = categoryType(handle);
  if (known) return known === "Smartphone";
  const category = collections.find((c) => c.handle === product.collections?.[0]);
  const title = category?.title;
  const names = [handle, typeof title === "string" ? title : title?.ar, title?.fr].map((v) =>
    String(v || "")
      .trim()
      .toLowerCase()
  );
  return (
    names.some((v) => /^(smartphones|iphone|iphones|هواتف|الهواتف|الهواتف الذكية|téléphones|telephones)$/.test(v)) ||
    product.type === "Smartphone"
  );
}

/** @param {any} product */
export function productIsLaptop(product) {
  return ["cat-mxi9qs9o", "cat-mxi9t7qx"].includes(product.collections?.[0]);
}
