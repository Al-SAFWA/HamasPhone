import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const settings = readFileSync(new URL("../assets/js/ui/dashboard/18-settings.js", import.meta.url), "utf8");
const dashboardEvents = readFileSync(new URL("../assets/js/ui/dashboard/22-events-forms.js", import.meta.url), "utf8");
const dashboardShell = readFileSync(new URL("../assets/js/ui/dashboard/02-shell.js", import.meta.url), "utf8");
const dashboardCss = readFileSync(new URL("../assets/css/dashboard.css", import.meta.url), "utf8");
const storefrontCss = readFileSync(new URL("../assets/css/restore.css", import.meta.url), "utf8");
const stylesCss = readFileSync(new URL("../assets/css/styles.css", import.meta.url), "utf8");
const themeInit = readFileSync(new URL("../assets/js/theme-init.js", import.meta.url), "utf8");
const serviceWorker = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
const cairoFonts = ["cairo-arabic-variable.woff2", "cairo-latin-variable.woff2", "cairo-latin-ext-variable.woff2"].map(
  (file) => readFileSync(new URL(`../assets/fonts/${file}`, import.meta.url))
);
const heroImage = readFileSync(new URL("../assets/img/hero-1.webp", import.meta.url));

test("settings are grouped into clear, accessible sections", () => {
  assert.match(settings, /class="settings-page"/);
  assert.match(settings, /إعدادات المتجر/);
  assert.match(settings, /حفظ التغييرات/);
  assert.match(settings, /settings-tabs[\s\S]*role="group"/);

  const tabs = [...settings.matchAll(/data-dash-tab="(settings-[^"]+)"/g)].map((match) => match[1]);
  const panels = [...settings.matchAll(/data-dash-panel="(settings-[^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(tabs, ["settings-seo", "settings-whatsapp", "settings-security", "settings-advanced"]);
  assert.deepEqual(panels, tabs);
  for (const id of tabs) {
    const suffix = id.replace("settings-", "");
    assert.match(settings, new RegExp(`id="settings-tab-${suffix}"[^>]*aria-controls="settings-panel-${suffix}"`));
    assert.match(settings, new RegExp(`id="settings-panel-${suffix}"[^>]*aria-labelledby="settings-tab-${suffix}"`));
  }

  for (const label of ["الظهور والتحليلات", "رسائل واتساب", "الأمان والمخزون", "البيانات والنسخ"])
    assert.ok(settings.includes(label), `missing settings category label: ${label}`);
  assert.match(dashboardEvents, /aria-pressed/);
  assert.match(dashboardEvents, /aria-hidden/);
  assert.match(dashboardShell, /aria-pressed/);
  assert.match(dashboardShell, /aria-hidden/);
  assert.match(dashboardShell, /الظهور ورسائل الطلب والأمان والنسخ الاحتياطي/);
});

test("advanced settings place similarly sized cards together to avoid empty grid rows", () => {
  const start = settings.indexOf('id="settings-panel-advanced"');
  const end = settings.indexOf("</section>`;", start);
  const panel = settings.slice(start, end);
  const order = ["التكامل والاستضافة", "نسخة احتياطية", "آخر الأخطاء على هذا الجهاز", "منطقة الخطر"].map((title) =>
    panel.indexOf(title)
  );
  assert.ok(order.every((index) => index >= 0));
  assert.deepEqual(
    order,
    [...order].sort((a, b) => a - b)
  );
  assert.match(dashboardCss, /\.settings-page \.settings-advanced-grid\s*\{\s*align-items:\s*stretch/s);
});

test("settings navigation and form controls are responsive and readable", () => {
  assert.match(dashboardCss, /\.settings-tabs\s*\{[^}]*grid-template-columns:\s*repeat\(4,/s);
  assert.match(dashboardCss, /\.settings-tab-copy strong\s*\{[^}]*font-size:\s*12px/s);
  assert.match(dashboardCss, /\.settings-page \.field label,[\s\S]*?font-size:\s*11px/s);
  assert.match(
    dashboardCss,
    /@media \(max-width:\s*420px\)[\s\S]*?\.settings-tabs\s*\{\s*grid-template-columns:\s*1fr/s
  );
});

test("product photos remain visible while scrolling and fit their frame", () => {
  assert.match(storefrontCss, /\.gallery\s*\{\s*position:\s*sticky;/);
  assert.match(storefrontCss, /\.gallery-main img\s*\{\s*width:\s*100%;\s*height:\s*100%;\s*object-fit:\s*contain;/);
  assert.match(storefrontCss, /@media \(max-width:\s*900px\)\s*\{\s*\.gallery\s*\{\s*position:\s*static;/);
  assert.match(storefrontCss, /\.product-faq\s*\{\s*padding:\s*12px 0 24px;/);
});

test("Cairo is self-hosted for Arabic and French without an external font request", () => {
  assert.doesNotMatch(themeInit, /fonts\.googleapis\.com|fonts\.gstatic\.com/);
  assert.match(stylesCss, /font-family: "Cairo"/);
  assert.match(stylesCss, /cairo-arabic-variable\.woff2/);
  assert.match(stylesCss, /cairo-latin-variable\.woff2/);
  assert.match(stylesCss, /cairo-latin-ext-variable\.woff2/);
  assert.match(serviceWorker, /const CACHE = "hamasphone-shell-v2"/);
  for (const name of ["cairo-arabic-variable.woff2", "cairo-latin-variable.woff2", "cairo-latin-ext-variable.woff2"])
    assert.ok(serviceWorker.includes(`assets/fonts/${name}`), `the offline cache should include ${name}`);
  for (const font of cairoFonts) {
    assert.equal(font.toString("ascii", 0, 4), "wOF2", "each bundled font must be a valid WOFF2 file");
    assert.ok(font.byteLength < 100_000, "keep each font subset lightweight");
  }
});

test("homepage phone artwork has a real transparent alpha channel", () => {
  assert.equal(heroImage.toString("ascii", 0, 4), "RIFF");
  assert.equal(heroImage.toString("ascii", 8, 12), "WEBP");
  const extendedHeader = heroImage.indexOf(Buffer.from("VP8X"));
  assert.ok(extendedHeader >= 0, "expected an extended WebP header for alpha support");
  assert.ok(heroImage[extendedHeader + 8] & 0x10, "the WebP alpha-channel flag must be set");
  assert.ok(heroImage.includes(Buffer.from("ALPH")), "the WebP must include its alpha data");
  assert.ok(heroImage.byteLength < 150_000, "keep the transparent hero asset lightweight");
});
