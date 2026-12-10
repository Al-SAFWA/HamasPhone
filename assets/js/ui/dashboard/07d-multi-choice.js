// @ts-check
/* Preserve legacy products with more than one non-colour option. */
import { legacyProductToRow, rowToProduct } from "../../domain/catalog-mappers.js";

const colorAxis = (name) => /color|colour|couleur|لون/i.test(String(name || ""));

/** Build a read-only option grid with editable stock per existing variant.
 * @param {any} product */
export function prepareMultiChoice(product) {
  const nonColors = (product.options || []).filter((o) => !colorAxis(o.name));
  if (nonColors.length < 2 || !(product.variants || []).length) return null;
  const mapped = legacyProductToRow(product);
  const normalized = rowToProduct(mapped.row, mapped.variants, mapped.collectionHandles);
  const original = new Map((product.variants || []).map((v) => [String(v.id), v]));
  const paletteWasSeparate = !(product.options || []).some((o) => colorAxis(o.name));
  const palette = (product.colors || []).map((c) => c.name).filter(Boolean);
  const expanded = paletteWasSeparate && palette.length > 1;
  const variants = normalized.variants.map((v) => {
    const rawId = expanded ? String(v.id).replace(/__legacy_color_\d+$/, "") : String(v.id);
    const old = original.get(rawId) || {};
    return { ...old, ...v };
  });
  const options = normalized.options;
  const colorIndex = options.findIndex((o) => colorAxis(o.name));
  const colorValues = colorIndex < 0 ? [""] : options[colorIndex].values;
  /** @type {Map<string, {values:string[], cells:Record<string,number>}>} */
  const grouped = new Map();
  variants.forEach((v, index) => {
    const values = options.map((o, i) => (colorAxis(o.name) ? null : v[`o${i + 1}`])).filter((v) => v != null);
    if (values.length !== nonColors.length) throw new Error("تعذر حفظ الخيارات القديمة دون فقد البيانات");
    const color = colorIndex < 0 ? "" : v[`o${colorIndex + 1}`];
    if (colorIndex >= 0 && !colorValues.includes(color)) throw new Error("تعذر تحديد لون الخيار القديم");
    const key = JSON.stringify(values);
    const group = grouped.get(key) || { values, cells: {} };
    if (Object.hasOwn(group.cells, color)) throw new Error("تكرار خيارات المنتج القديم");
    group.cells[color] = index;
    grouped.set(key, group);
  });
  return { names: nonColors.map((o) => o.name), colors: colorValues, options, variants, rows: [...grouped.values()] };
}

export function multiChoicesHTML(m, ctx, axisLabel, colorLabel) {
  const headings = m.names.map((n) => `<th>${ctx.esc(axisLabel(n))}</th>`).join("");
  const colorHead = m.colors.map((c) => `<th>${ctx.esc(c ? colorLabel(c) : ctx.dt("المخزون", "Stock"))}</th>`).join("");
  const rows = m.rows
    .map((row) => {
      const labels = row.values.map((v) => `<td dir="auto">${ctx.esc(v)}</td>`).join("");
      const prices = [...new Set(Object.values(row.cells).map((i) => m.variants[i].price))];
      const price = prices.map((p) => ctx.esc(String(p ?? ""))).join(" / ");
      const cells = m.colors
        .map((c) => {
          const i = row.cells[c];
          if (i == null) return `<td>—</td>`;
          return `<td><input type="number" min="0" step="1" inputmode="numeric" data-pe-multi="${i}" value="${ctx.esc(m.variants[i].stock)}"></td>`;
        })
        .join("");
      return `<tr>${labels}<td dir="auto">${price}</td>${cells}</tr>`;
    })
    .join("");
  return `<div class="pe-step pe-section"><div class="pe-section-head"><h4>${ctx.dt("الخيارات والمخزون", "Choix et stock")}</h4></div>
    <p class="form-note">${ctx.dt("المخزون مستقل لكل خيار ولون؛ تُحفظ الخيارات والأسعار القديمة كما هي.", "Stock par combinaison ; options et prix existants conservés.")}</p>
    <div class="pe-grid-wrap"><table class="pe-grid"><thead><tr>${headings}<th>${ctx.dt("السعر النهائي", "Prix final")}</th>${colorHead}</tr></thead><tbody>${rows}</tbody></table></div></div>`;
}

/** @param {any} item @param {HTMLElement} root @param {any} multi @param {any} ctx */
export function saveMultiChoices(item, root, multi, ctx) {
  const savedColors = multi.colors.filter(Boolean);
  const chosenColors = item.colors.map((c) => c.name);
  if (JSON.stringify([...savedColors].sort()) !== JSON.stringify([...chosenColors].sort()))
    throw new Error(
      ctx.dt(
        "لا يمكن تغيير الألوان لهذا المنتج متعدد الخيارات دون تعديل خياراته",
        "Modification des couleurs impossible pour ce produit multi-options"
      )
    );
  const variants = multi.variants.map((v) => ({ ...v }));
  root.querySelectorAll("[data-pe-multi]").forEach((node) => {
    const input = /** @type {HTMLInputElement} */ (node);
    const index = Number(input.dataset.peMulti);
    const stock = Number(input.value);
    if (!Number.isSafeInteger(stock) || stock < 0 || input.value.trim() === "")
      throw new Error(ctx.dt("أدخل مخزوناً صحيحاً لكل خيار", "Saisissez un stock entier valide"));
    variants[index].stock = stock;
    variants[index].available = stock > 0;
  });
  item.options = multi.options.map((o) => ({ ...o, values: [...o.values] }));
  item.variants = variants;
  item.stock = variants.reduce((sum, v) => sum + v.stock, 0);
}
