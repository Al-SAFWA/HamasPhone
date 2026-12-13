// @ts-check
import { productIsLaptop } from "./07c-product-category.js";
const fields = [
  ["processor", "المعالج والجيل", "Processeur et génération"],
  ["ram", "الرام", "RAM"],
  ["ssd", "SSD", "SSD"],
  ["screen", "حجم الشاشة", "Taille de l’écran"],
  ["graphics", "كرت الجرافيك", "Carte graphique"]
];
/** @param {any} buffer @param {DashboardCtx} ctx */
export function laptopHTML(buffer, ctx) {
  const field = (label, body) => `<div class="pe-field"><label>${label}</label>${body}</div>`;
  return `<div data-pe-laptop-fields ${productIsLaptop(buffer) ? "" : "hidden"}><div class="pe-step"><div class="pe-two">${fields.map(([key, ar, fr]) => field(ctx.dt(ar, fr), `<input data-edit-path="specs.${key}.value" value="${ctx.esc(buffer.specs?.[key]?.value || "")}">`)).join("")}${field(ctx.dt("المخزون", "Stock"), `<input type="number" min="0" inputmode="numeric" data-edit-path="stock" value="${ctx.esc(buffer.stock ?? 0)}">`)}</div></div></div>`;
}
/** @param {any} item */
export function saveLaptop(item) {
  item.type = "Laptop";
  item.specs ||= {};
  for (const [key, ar, fr] of fields) {
    const value = String(item.specs[key]?.value || "").trim();
    if (value) item.specs[key] = { label: { ar, fr }, value, choices: [] };
    else delete item.specs[key];
  }
  item.colors = [];
  item.options = [];
  item.variants = [];
  delete item.optionComparePrices;
}
/** @param {HTMLElement} root @param {boolean} laptop */
export function toggleLaptopFields(root, laptop) {
  for (const sel of ["[data-pe-normal-choices]", "[data-pe-normal-colors]", "[data-pe-normal-more]"]) {
    const node = /** @type {HTMLElement|null} */ (root.querySelector(sel));
    if (node) node.hidden = laptop;
  }
  const node = /** @type {HTMLElement|null} */ (root.querySelector("[data-pe-laptop-fields]"));
  if (node) node.hidden = !laptop;
}
