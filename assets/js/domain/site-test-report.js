// @ts-check
/** Evidence-first report: punch list of what to fix, then what was actually checked. */

/** Static HTML landmarks a real storefront page must contain (JS-rendered roots + data-page). */
export const PAGE_MARKS = {
  home: ['data-page="home"', 'id="home-root"'],
  collection: ['data-page="collection"', 'id="col-grid"'],
  product: ['data-page="product"', 'id="product-root"'],
  checkout: ['data-page="checkout"', 'id="checkout-root"'],
  account: ['data-page="account"', 'id="account-root"'],
  wishlist: ['data-page="wishlist"', 'id="wishlist-grid"'],
  page: ['data-page="page"', 'id="page-root"'],
  dashboard: ['data-page="dashboard"', 'id="dash-app"']
};

/** Prove a fetched HTML file is the store page, not a 200 empty host. */
export function pageShell(id, text) {
  const html = String(text || "");
  const script = id === "dashboard" ? "assets/js/dashboard.js" : "assets/js/app.js";
  const need = [...(PAGE_MARKS[id] || []), script];
  const missing = need.filter((mark) => !html.includes(mark));
  return { ok: !missing.length, missing, script };
}

/**
 * @param {{ status: string, id: string, ar: string, fr: string, detail?: string, fixAr?: string, fixFr?: string }[]} findings
 */
export function reportModel(findings) {
  const list = Array.isArray(findings) ? findings : [];
  const fail = list.filter((row) => row.status === "fail");
  const lie = list.filter((row) => row.status === "lie");
  const pass = list.filter((row) => row.status === "pass");
  const verdict = fail.length ? "broken" : lie.length ? "lying" : "ready";
  return { verdict, fail, lie, pass, total: list.length, fix: fail.concat(lie) };
}

/**
 * @param {ReturnType<typeof reportModel>} model
 * @param {(row: any) => string} label
 * @param {(row: any) => string} fixOf
 */
export function reportText(model, label, fixOf) {
  const lines = [
    "SITE TEST",
    `time ${new Date().toISOString()}`,
    `verdict ${model.verdict}`,
    `score pass ${model.pass.length}  lie ${model.lie.length}  fail ${model.fail.length}  total ${model.total}`,
    "proof  state+render+simulate+fetch",
    ""
  ];
  if (model.fix.length) {
    lines.push("MUST FIX");
    model.fix.forEach((row, index) => {
      lines.push(`${index + 1}. [${row.status.toUpperCase()}] ${row.id}  ${label(row)}`);
      if (row.detail) lines.push(`   saw  ${row.detail}`);
      const fix = fixOf(row);
      if (fix) lines.push(`   do   ${fix}`);
    });
    lines.push("");
  } else {
    lines.push("MUST FIX  none");
    lines.push("");
  }
  lines.push(`CHECKED OK  ${model.pass.length}`);
  for (const row of model.pass) {
    lines.push(`PASS  ${row.id}  ${label(row)}  ${row.detail || ""}`.trimEnd());
  }
  return lines.join("\n");
}
