import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/* Regression test for the stray </div> that broke .header-actions (storetemplatenum3 → 1.1.0).
   We check the template literal of renderHeader() in ui/storefront/04-header-footer.js without a browser. */
const src = readFileSync(new URL("../assets/js/ui/storefront/04-header-footer.js", import.meta.url), "utf8");
const start = src.indexOf("function renderHeader()");
const tpl = src.slice(
  src.indexOf("el.innerHTML = `", start) + 16,
  src.indexOf("`;", src.indexOf("el.innerHTML = `", start))
);

test("renderHeader: .header-actions keeps its 5 children (no stray </div>)", () => {
  const open = tpl.indexOf('<div class="header-actions">');
  assert.ok(open > -1);
  // walk divs to find the matching close of header-actions
  let depth = 0,
    close = -1;
  const re = /<div\b|<\/div>/g;
  re.lastIndex = open;
  let m;
  while ((m = re.exec(tpl))) {
    depth += m[0] === "</div>" ? -1 : 1;
    if (depth === 0) {
      close = m.index;
      break;
    }
  }
  assert.ok(close > -1, "header-actions never closes");
  const inner = tpl.slice(open, close);
  for (const marker of [
    'id="customer-account"',
    'class="lang-current"',
    "theme-btn",
    'href="wishlist.html"',
    "data-open-cart"
  ]) {
    assert.ok(inner.includes(marker), `${marker} must be inside .header-actions`);
  }
  assert.ok(!inner.includes('href="account.html"'), "avoid duplicate account icon");
  assert.ok(!inner.includes("<nav"), "nav must not be inside header-actions");
});

test("renderHeader: announcement interpolation closes once before header-top", () => {
  assert.match(tpl, /: \"\"\s*\}\s*<div class="container header-top">/);
});

test("renderHeader: anniversary nav uses offers_label", () => {
  assert.ok(src.includes("offers_label"));
  assert.ok(src.includes("navLabel"));
});

test("renderHeader: announcement is a single span (no duplicated marquee)", () => {
  assert.equal(tpl.includes("announce-track"), false);
  assert.doesNotMatch(tpl, /announcement"[^`]{0,500}<span[^>]*>[^<]*<\/span>\s*<span/);
});

test("pdpSpecsHTML: extra specs are chips, not the boxed grid", () => {
  const pdp = readFileSync(new URL("../assets/js/ui/storefront/11-product-page.js", import.meta.url), "utf8");
  const start = pdp.indexOf("function pdpSpecsHTML");
  assert.ok(start > -1);
  const fn = pdp.slice(start, pdp.indexOf("function withVariantAxes", start));
  assert.equal(fn.includes("specs-section"), false);
  assert.equal(fn.includes("<select"), false);
  assert.ok(fn.includes("opt-btn"));
  assert.ok(fn.includes("data-spec"));
});

test("renderHeader: balanced <div> tags in the whole template", () => {
  const opens = (tpl.match(/<div\b/g) || []).length;
  const closes = (tpl.match(/<\/div>/g) || []).length;
  assert.equal(opens, closes, `unbalanced divs: ${opens} open vs ${closes} close`);
});

test("mobile guest account icon stays visible and directs to unified login", () => {
  const css = readFileSync(new URL("../assets/css/restore.css", import.meta.url), "utf8");
  assert.match(src, /class="btn btn-outline btn-sm account-login-link" href="account.html" aria-label=/);
  assert.match(src, /class="account-login-label"/);
  assert.match(css, /\.header-actions \.account-login-link \{ display: inline-flex/);
  assert.match(css, /\.account-login-link \.account-login-label \{ display: none/);
  assert.ok(!src.includes('<a href="dashboard.html">${ctx.R.lang'));
  assert.ok(tpl.includes("data-theme-toggle"));
});
