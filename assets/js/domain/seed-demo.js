// @ts-check
/** Seed SKUs shipped with the template. Shoppers must not see them on a live database. */

export function isSeedDemo(product) {
  const vendor = String(product?.vendor || product?.brand || "").trim();
  if (/^demo\b/i.test(vendor)) return true;
  return /^(android-flagship-256|smartphone-pro-128|smartphone-lite-64)$/.test(String(product?.handle || ""));
}

/** Unlist seed rows in memory when the catalog is coming from Supabase. Does not write the database. */
export function concealSeedDemos(products, remote) {
  if (!remote || !Array.isArray(products)) return;
  for (const product of products) {
    if (isSeedDemo(product)) product.active = false;
  }
}
