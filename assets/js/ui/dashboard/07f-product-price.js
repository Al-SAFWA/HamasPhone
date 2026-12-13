// @ts-check
/** @param {any} row @param {string} color */
export function finalChoicePrice(row, color) {
  if (row.value === row.originalValue && row.price === row.originalPrice && Object.hasOwn(row.colorPrices || {}, color))
    return row.colorPrices[color];
  return row.price;
}
