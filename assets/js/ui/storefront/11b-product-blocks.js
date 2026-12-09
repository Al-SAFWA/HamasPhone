// @ts-check
/* app.js → Product page markup blocks (extracted verbatim from renderProduct)
   Pure template builders: each takes the data it needs and returns an HTML string. No DOM access. */
import { FALLBACK_PHOTO } from "../../domain/category-images.js";
import { applyReturnDays } from "../../domain/store-policies.js";

/**
 * Gallery: main image, colour tint layer and the thumbnail strip.
 * `makeInfo` is the product-info builder, injected so this module stays free of page state.
 * @param {any} ctx @param {any} p @param {string[]} images @param {string} initialImage @param {() => string} makeInfo
 */
export function galleryHTML(ctx, p, images, initialImage, makeInfo) {
  return `
      <div class="gallery">
        <div class="gallery-main">
          <img id="gallery-main-img" src="${initialImage}" alt="${ctx.esc(ctx.L(p.title))}" width="600" height="600" decoding="async" data-fb="${FALLBACK_PHOTO}">
          <span class="color-tint" id="gallery-tint" aria-hidden="true"></span>
        </div>
        <div class="thumbs">
          ${images.map((src, i) => `<button type="button" class="${src === initialImage ? "active" : ""}" data-thumb="${src}" aria-label="${ctx.esc(ctx.L(p.title))} ${i + 1}"><img src="${src}" alt="" width="150" height="150" loading="lazy" decoding="async"></button>`).join("")}
        </div>
      </div>
      ${makeInfo()}`;
}

/** Frequently asked questions shown above the moderated customer reviews.
 * @param {any} ctx
 */
export function productExtraHTML(ctx) {
  return `<div class="container">
        <section class="product-faq reveal" aria-labelledby="faq-heading">
          <div class="section-head"><h2 id="faq-heading">${ctx.esc(ctx.t("faqs"))}</h2></div>
          <div class="accordion faq-accordion">
            ${(ctx.S.faqs || ctx.SET.faqs || []).map((faq) => `<details><summary>${ctx.esc(ctx.L(faq.q))}</summary><div class="acc-body"><p>${ctx.esc(applyReturnDays(ctx.L(faq.a), ctx.SET.returnDays))}</p></div></details>`).join("")}
          </div>
        </section>
      </div>`;
}

/**
 * Related products strip.
 * @param {any} ctx @param {any[]} items
 */
export function relatedHTML(ctx, items) {
  return `<div class="container"><section class="related reveal"><h2>${ctx.esc(ctx.t("related"))}</h2><div class="grid">${items.map(ctx.cardHTML).join("")}</div></section></div>`;
}

/** Empty state when the handle does not resolve to a product. */
export function productNotFoundHTML(ctx) {
  return `<div class="empty-state u-span-full">
        <h2>${ctx.esc(ctx.t("productNotFound"))}</h2>
        <p>${ctx.esc(ctx.t("productNotFoundText"))}</p>
        <a class="btn btn-primary" href="collection.html?handle=all">${ctx.esc(ctx.t("browseAll"))}</a>
      </div>`;
}
