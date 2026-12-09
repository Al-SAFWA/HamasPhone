import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  inspectState,
  collectAssetUrls,
  isStoreError,
  errorVerdict,
  shopperHandle
} from "../assets/js/domain/site-test.js";
import { concealSeedDemos, isSeedDemo } from "../assets/js/domain/seed-demo.js";
import { pageShell, reportModel, reportText } from "../assets/js/domain/site-test-report.js";

const overview = readFileSync(new URL("../assets/js/ui/dashboard/03-overview.js", import.meta.url), "utf8");
const actions = readFileSync(new URL("../assets/js/ui/dashboard/22c-actions-forms.js", import.meta.url), "utf8");
const dash = readFileSync(new URL("../assets/js/dashboard.js", import.meta.url), "utf8");

function sample(over = {}) {
  return {
    products: [
      {
        handle: "phone-1",
        title: { ar: "هاتف", fr: "Téléphone" },
        price: 9000,
        stock: 4,
        available: true,
        active: true,
        image: "assets/img/cats/phones.jpg",
        collections: ["phones"]
      }
    ],
    collections: [{ handle: "phones", title: "Phones", visible: true }],
    settings: {
      payments: [{ id: "cod", active: true, image: "assets/img/payments/cod.svg" }],
      cities: [{ id: "nkc", active: true, fee: 100 }],
      whatsapp: "22212345678",
      themeId: "hamas-violet",
      coupons: [],
      heroSlides: [{ id: "h1", visible: true, image: "assets/img/hero-1.svg" }],
      social: [],
      fakeData: false,
      autoHideOutOfStock: true
    },
    ...over
  };
}

test("overview exposes a Test button wired to run-site-test", () => {
  assert.match(overview, /data-action="run-site-test"/);
  assert.match(overview, /Test<\/button>/);
  assert.match(actions, /"run-site-test"/);
  assert.match(actions, /"copy-site-test"/);
  assert.match(dash, /25-site-test\.js/);
});

test("inspectState: a healthy demo catalog mostly passes", () => {
  const rows = inspectState(sample());
  assert.equal(rows.filter((row) => row.status === "fail").length, 0);
  assert.ok(rows.some((row) => row.id === "products" && row.status === "pass"));
  assert.ok(rows.some((row) => row.id === "whatsapp" && row.status === "pass"));
  assert.ok(rows.some((row) => row.id === "totals" && row.status === "pass"));
  assert.ok(rows.some((row) => row.id === "journey" && row.status === "pass"));
  assert.ok(!rows.some((row) => row.id === "product-images"));
});

test("inspectState: empty catalog fails and sold-out listings are lies", () => {
  const empty = inspectState({ products: [], collections: [], settings: {} });
  assert.ok(empty.some((row) => row.id === "products" && row.status === "fail"));
  const ghost = sample({
    products: [
      {
        handle: "phone-1",
        title: "Phone",
        price: 100,
        stock: 3,
        available: true,
        image: "assets/img/cats/phones.jpg",
        collections: ["phones"]
      },
      {
        handle: "phone-2",
        title: "Ghost",
        price: 100,
        stock: 0,
        available: true,
        image: "assets/img/cats/phones.jpg",
        collections: ["phones"]
      }
    ],
    settings: { ...sample().settings, autoHideOutOfStock: false }
  });
  const rows = inspectState(ghost);
  assert.ok(rows.some((row) => row.id === "sold-out-listed" && row.status === "lie"));
});

test("inspectState: auto-hide means sold-out products are not a storefront lie", () => {
  const rows = inspectState(
    sample({
      products: [
        {
          handle: "phone-1",
          title: "Phone",
          price: 100,
          stock: 3,
          available: true,
          image: "assets/img/cats/phones.jpg",
          collections: ["phones"]
        },
        {
          handle: "android-flagship-256",
          title: "Android Flagship 256 GB",
          vendor: "Demo Android",
          price: 100,
          stock: 0,
          available: true,
          image: "assets/img/cats/phones.jpg",
          collections: ["phones"]
        }
      ]
    })
  );
  assert.ok(!rows.some((row) => row.id === "sold-out-listed"));
  assert.ok(rows.some((row) => row.id === "sellable" && row.status === "pass"));
});

test("concealSeedDemos unlists seed SKUs on remote so shoppers and Test no longer see them", () => {
  const seed = {
    handle: "smartphone-pro-128",
    title: "Smartphone Pro 128 GB",
    vendor: "Demo Mobile",
    price: 9000,
    stock: 4,
    available: true,
    active: true,
    image: "assets/img/cats/phones.jpg",
    collections: ["phones"]
  };
  const state = sample({ products: [seed, sample().products[0]] });
  assert.equal(isSeedDemo(seed), true);
  concealSeedDemos(state.products, true);
  assert.equal(seed.active, false);
  const rows = inspectState(state, { remote: true });
  assert.ok(!rows.some((row) => row.id === "fake-data"));
  concealSeedDemos([seed], false);
  seed.active = true;
  concealSeedDemos(null, true);
});

test("inspectState: remote seed catalog is a lie; custom catalog is not", () => {
  const seed = inspectState(
    sample({
      products: [
        {
          handle: "android-flagship-256",
          title: "Android Flagship 256 GB",
          vendor: "Demo Android",
          price: 9000,
          stock: 4,
          available: true,
          image: "assets/img/cats/phones.jpg",
          collections: ["phones"]
        }
      ]
    }),
    { remote: true }
  );
  assert.ok(seed.some((row) => row.id === "fake-data" && row.status === "lie"));
  const custom = inspectState(sample({ settings: { ...sample().settings, fakeData: true } }), { remote: true });
  assert.ok(!custom.some((row) => row.id === "fake-data"));
});

test("isStoreError ignores extension executors and keeps first-party scripts", () => {
  assert.equal(
    isStoreError({ source: "200.js:1", message: "Cannot read properties of undefined (reading 'M_ID')" }),
    false
  );
  assert.equal(isStoreError({ source: "chrome-extension://abc/executors/200.js:1" }), false);
  assert.equal(isStoreError({ source: "25-site-test.js:12" }), true);
  assert.equal(isStoreError({ source: "" }), false);
});

test("inspectState: missing WhatsApp while products exist is a lie", () => {
  const rows = inspectState(sample({ settings: { ...sample().settings, whatsapp: "" } }));
  assert.ok(rows.some((row) => row.id === "whatsapp" && row.status === "lie"));
});

test("inspectState: expired active coupon is a lie", () => {
  const rows = inspectState(
    sample({
      settings: {
        ...sample().settings,
        coupons: [{ code: "OLD10", type: "percent", value: 10, active: true, expiresAt: "2020-01-01T00:00:00.000Z" }]
      }
    })
  );
  assert.ok(rows.some((row) => row.id === "coupon-stale" && row.status === "lie"));
});

test("collectAssetUrls gathers product and payment files", () => {
  const urls = collectAssetUrls(sample());
  assert.ok(urls.includes("assets/img/cats/phones.jpg"));
  assert.ok(urls.some((url) => url.includes("payments")));
});

test("empty catalog fail includes a concrete fix, not just a label", () => {
  const empty = inspectState({ products: [], collections: [], settings: {} });
  const row = empty.find((item) => item.id === "products");
  assert.equal(row.status, "fail");
  assert.match(row.fixAr, /منتج/);
  assert.match(row.fixFr, /Produit/i);
});

test("shopperHandle prefers an in-stock listed product", () => {
  const state = sample({
    products: [
      {
        handle: "ghost",
        title: "Ghost",
        price: 100,
        stock: 0,
        available: true,
        image: "assets/img/cats/phones.jpg",
        collections: ["phones"]
      },
      {
        handle: "live-phone",
        title: "Live",
        price: 100,
        stock: 4,
        available: true,
        image: "assets/img/cats/phones.jpg",
        collections: ["phones"]
      }
    ]
  });
  assert.equal(shopperHandle(state), "live-phone");
});

test("pageShell requires data-page, root, and app script — 200 is not enough", () => {
  const ok = pageShell(
    "home",
    `<body data-page="home"><div id="home-root"></div><script src="assets/js/app.js"></script>`
  );
  assert.equal(ok.ok, true);
  const blank = pageShell("home", "<html><body>ok</body></html>");
  assert.equal(blank.ok, false);
  assert.ok(blank.missing.includes('data-page="home"'));
  const dash = pageShell(
    "dashboard",
    `<body data-page="dashboard"><div id="dash-app"></div><script src="assets/js/dashboard.js">`
  );
  assert.equal(dash.ok, true);
});

test("errorVerdict: extension noise is ignored; only this-run store errors fail", () => {
  const now = Date.now();
  const ext = errorVerdict([{ source: "200.js:1", message: "M_ID", at: new Date(now).toISOString() }], now);
  assert.equal(ext.status, "pass");
  const fresh = errorVerdict([{ source: "app.js:12", message: "boom", at: new Date(now).toISOString() }], now - 2000);
  assert.equal(fresh.status, "fail");
  const stale = errorVerdict([{ source: "app.js:12", message: "old", at: new Date(now - 60_000).toISOString() }], now);
  assert.equal(stale.status, "lie");
});

test("reportModel punch list puts fails first and names a verdict", () => {
  const model = reportModel([
    { status: "pass", id: "a", ar: "ok", fr: "ok" },
    { status: "lie", id: "b", ar: "lie", fr: "lie", fixAr: "أصلح", fixFr: "fix" },
    { status: "fail", id: "c", ar: "fail", fr: "fail", fixAr: "أصلح", fixFr: "fix" }
  ]);
  assert.equal(model.verdict, "broken");
  assert.deepEqual(
    model.fix.map((row) => row.id),
    ["c", "b"]
  );
  const text = reportText(
    model,
    (row) => row.ar,
    (row) => row.fixAr
  );
  assert.match(text, /MUST FIX/);
  assert.match(text, /1\. \[FAIL\] c/);
  assert.match(text, /do   أصلح/);
  assert.equal(reportModel([]).verdict, "ready");
});
