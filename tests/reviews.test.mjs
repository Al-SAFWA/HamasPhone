import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { contrastRatio, pickOnAccent } from "../assets/js/domain/themes.js";
import { install as installReviews } from "../assets/js/services/10-reviews.js";
import { install as installReviewDashboard } from "../assets/js/ui/dashboard/14-reviews.js";
import { install as installHomeSections } from "../assets/js/ui/storefront/10-home-sections.js";
import { install as installProductPage } from "../assets/js/ui/storefront/11-product-page.js";
import { productExtraHTML } from "../assets/js/ui/storefront/11b-product-blocks.js";

function testEsc(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
      })[char]
  );
}

const customerRows = [
  {
    id: "pending-1",
    productHandle: "phone-1",
    customerName: "عميل جديد",
    rating: 4,
    title: { ar: "وصل بسرعة", fr: "Livré vite" },
    body: { ar: "تجربة ممتازة", fr: "Très bien" },
    status: "pending",
    createdAt: "2026-11-20T10:00:00Z"
  },
  {
    id: "approved-1",
    productHandle: "phone-1",
    customerName: "عميل مقبول",
    rating: 5,
    title: { ar: "جودة جيدة", fr: "Bonne qualité" },
    body: { ar: "أنصح به", fr: "Je recommande" },
    status: "approved",
    createdAt: "2026-11-19T10:00:00Z"
  },
  {
    id: "rejected-1",
    productHandle: "phone-2",
    customerName: "عميل مرفوض",
    rating: 2,
    title: { ar: "تقييم مرفوض", fr: "Avis refusé" },
    body: { ar: "لن يظهر", fr: "Masqué" },
    status: "rejected",
    createdAt: "2026-11-18T10:00:00Z"
  }
];

test("only approved customer submissions are public; editorial/sample reviews never leak", () => {
  const ctx = {
    state: { reviews: [{ id: "fake", handle: "phone-1", approved: true, title: "مراجعة نموذجية" }] },
    reviewCache: structuredClone(customerRows),
    clone: (value) => structuredClone(value)
  };
  installReviews(ctx);
  assert.deepEqual(
    ctx.getProductReviews("phone-1").map((review) => review.id),
    ["approved-1"]
  );
  assert.deepEqual(
    ctx.getApprovedCustomerReviews().map((review) => review.id),
    ["approved-1"]
  );
  assert.equal(ctx.getProductReviews("phone-2").length, 0);
});

test("approval publishes a customer review while rejection keeps it private", async () => {
  let stored = structuredClone(customerRows);
  const events = [];
  const previousWindow = globalThis.window;
  const previousCustomEvent = globalThis.CustomEvent;
  globalThis.window = { dispatchEvent: (event) => events.push(event.type) };
  globalThis.CustomEvent = class {
    constructor(type) {
      this.type = type;
    }
  };
  try {
    const ctx = {
      reviewCache: [],
      REMOTE: false,
      LS_REVIEWS: "reviews",
      MAX_REMOTE_REVIEWS: 100,
      readJSON: () => structuredClone(stored),
      writeJSON: (_key, rows) => {
        stored = structuredClone(rows);
      },
      normalizeEmail: (value) => String(value || "").toLowerCase(),
      uid: () => "generated-review",
      nowISO: () => "2026-11-21T10:00:00Z",
      clone: (value) => structuredClone(value)
    };
    installReviews(ctx);
    ctx.setReviewCache(stored, false);
    assert.deepEqual(
      ctx.getApprovedCustomerReviews().map((review) => review.id),
      ["approved-1"]
    );

    await ctx.moderateReview("pending-1", "approve");
    assert.deepEqual(
      ctx.getApprovedCustomerReviews().map((review) => review.id),
      ["pending-1", "approved-1"]
    );
    await ctx.moderateReview("rejected-1", "reject");
    assert.equal(
      ctx.getApprovedCustomerReviews().some((review) => review.id === "rejected-1"),
      false
    );
    await ctx.moderateReview("approved-1", "reject");
    assert.deepEqual(
      ctx.getApprovedCustomerReviews().map((review) => review.id),
      ["pending-1"]
    );
    assert.equal(events.length, 2, "each effective moderation change refreshes public review consumers");
  } finally {
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
    if (previousCustomEvent === undefined) delete globalThis.CustomEvent;
    else globalThis.CustomEvent = previousCustomEvent;
  }
});

test("dashboard reviews has one customer list with accept/reject moderation only", () => {
  const ctx = {
    model: {},
    R: {
      getAllCustomerReviews: () => structuredClone(customerRows),
      refreshReviews: () => Promise.resolve(),
      formatDate: () => "20/11/2026"
    },
    dt: (ar) => ar,
    L: (value) => value?.ar || value?.fr || String(value || ""),
    esc: testEsc,
    icon: (name) => `[${name}]`
  };
  installReviewDashboard(ctx);
  const html = ctx.viewReviews();
  assert.match(html, /تقييمات العملاء/);
  assert.match(html, /data-action="approve-customer-review" data-id="pending-1"/);
  assert.match(html, /data-action="reject-customer-review" data-id="pending-1"/);
  assert.match(html, /data-action="reject-customer-review" data-id="approved-1"/);
  assert.match(html, /data-action="approve-customer-review" data-id="rejected-1"/);
  assert.doesNotMatch(html, /reviews-home|reviews-products|add-home-review|add-product-review|delete-customer-review/);
});

test("product review colors stay readable and the approved-review list renders once", () => {
  const page = {};
  installProductPage(page);
  for (const name of ["Amina", "Ahmed", "Mamadou", "Fatimetou", "Cheikh"]) {
    const color = page.hashColor(name);
    assert.match(color, /^#[0-9a-f]{6}$/i);
    assert.ok(contrastRatio(pickOnAccent(color), color) >= 4.5, `${name}: ${color}`);
  }

  const extra = productExtraHTML({
    esc: testEsc,
    t: (key) => key,
    L: (value) => value?.ar || value?.fr || String(value || ""),
    S: { faqs: [] },
    SET: { faqs: [], returnDays: 10 }
  });
  assert.doesNotMatch(extra, /product-reviews|review-grid/);
  const source = readFileSync(new URL("../assets/js/ui/storefront/11-product-page.js", import.meta.url), "utf8");
  const reviewMarkup = "$" + "{renderProductReviews(p)}";
  assert.equal(source.split(reviewMarkup).length - 1, 1);
});

test("homepage review strip stays hidden until an actual customer review is approved", () => {
  const approved = customerRows.filter((review) => review.status === "approved");
  const ctx = {
    R: { getApprovedCustomerReviews: () => [] },
    SET: { reviewsTitle: { ar: "آراء العملاء", fr: "Avis clients" } },
    L: (value) => value?.ar || value?.fr || String(value || ""),
    t: (key) => key,
    esc: testEsc
  };
  installHomeSections(ctx);
  assert.equal(ctx.reviewsHTML(), "");
  ctx.R.getApprovedCustomerReviews = () => approved;
  const html = ctx.reviewsHTML();
  assert.match(html, /عميل مقبول/);
  assert.match(html, /أنصح به/);
  assert.doesNotMatch(html, /عميل جديد|عميل مرفوض/);
});
