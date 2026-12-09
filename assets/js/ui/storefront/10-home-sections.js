// @ts-check
/* app.js → Home sections
   Extracted mechanically from the former monolith; shared state lives on `ctx` (see app.js). */

import { productInCollection, resolveCollectionHandle, visibleBarEntries } from "../../domain/collection-aliases.js";
import { categoryPhoto, FALLBACK_PHOTO, pickCategoryImage } from "../../domain/category-images.js";
import { siteSettingVisible, siteText } from "../../domain/site-settings.js";
import { cleanSectionTitle } from "../../domain/section-titles.js";
import { applyReturnDays, isNoRiskVisible, trustItemText } from "../../domain/store-policies.js";

/** @param {StorefrontCtx} ctx */
export function install(ctx) {
  Object.assign(ctx, {
    heroHTML,
    trustBarHTML,
    renewedHTML,
    categoriesHTML,
    offerHTML,
    productSectionHTML,
    productSectionsHTML,
    sustainHTML,
    serviceHTML,
    videoHTML,
    starsHTML,
    reviewsHTML,
    pressHTML,
    renderCollection,
    drawCollectionGrid,
    bindCollectionOnce
  });
  // 1.13 — stores created before 1.13 still reference the placeholder SVGs; show the real photos instead.
  const LEGACY_HERO = {
    "assets/img/hero-iphone.svg": "assets/img/hero-1.webp",
    "assets/img/hero-macbook.svg": "assets/img/hero-2.webp"
  };
  function heroHTML() {
    const slides = (ctx.SET.heroSlides || []).filter((s) => s.visible !== false);
    if (!slides.length) return "";
    return `<section class="hero" id="hero" aria-label="${ctx.esc(ctx.L(ctx.SET.tagline))}">
      ${slides
        .map((slide, i) => {
          const image = LEGACY_HERO[slide.image] || slide.image || "assets/products/smartphone-pro-128.svg";
          const light = slide.dark === false;
          return `<div class="hero-slide hero-banner ${light ? "hero-light" : "hero-dark"}${i === 0 ? " active" : ""} u-tint" data-sv="bg:${ctx.esc(slide.bg || "linear-gradient(135deg,#1e3a8a,#2563eb)")}">
          <div class="container hero-inner">
            <div class="hero-visual">
              <div class="hero-glow"></div>
              <img class="${slide.imageStyle === "card" ? "hero-img-card" : ""}" src="${ctx.esc(image)}" alt="${ctx.esc(ctx.L(slide.title))}" width="514" height="300" loading="${i === 0 ? "eager" : "lazy"}" decoding="async">
            </div>
            <div class="hero-copy">
              <span class="hero-eyebrow">${ctx.esc(ctx.L(ctx.SET.storeName))} · ${ctx.esc(ctx.L(ctx.SET.city))}</span>
              <h1>${ctx.esc(ctx.L(slide.title))}</h1>
              <p>${ctx.esc(ctx.L(slide.subtitle))}</p>
              <a class="btn ${light ? "btn-dark" : "btn-primary"}" href="${ctx.esc(ctx.R.safeHref(slide.href || "collection.html?handle=all"))}">${ctx.esc(ctx.L(slide.cta) || ctx.t("shopNow"))} ${ctx.ICON.arrowRight}</a>
              ${heroPillsHTML()}
            </div>
          </div>
        </div>`;
        })
        .join("")}
      ${
        slides.length > 1
          ? `<button class="hero-arrow prev" type="button" aria-label="Previous">${ctx.ICON.chevronLeft}</button>
        <button class="hero-arrow next" type="button" aria-label="Next">${ctx.ICON.chevronRight}</button>
        <div class="hero-dots">${slides.map((_, i) => `<button type="button" class="${i === 0 ? "active" : ""}" aria-label="Slide ${i + 1}"></button>`).join("")}</div>`
          : ""
      }
    </section>`;
  }

  function policy(text) {
    return applyReturnDays(text, ctx.SET.returnDays);
  }

  function heroPillsHTML() {
    const pills = [];
    const add = (key, icon, fallback) => {
      if (!siteSettingVisible(ctx.SET, key)) return;
      const label = siteText(ctx.SET, key, ctx.R.lang) || fallback;
      if (label) pills.push(`<span>${icon} ${ctx.esc(label)}</span>`);
    };
    add("warranty_label", ctx.ICON.shield, ctx.t("warranty"));
    add("free_delivery", ctx.ICON.truck, ctx.t("freeDelivery"));
    add("checked_experts", ctx.ICON.badgeCheck, ctx.t("checked"));
    return pills.length ? `<div class="hero-pills">${pills.join("")}</div>` : "";
  }

  function trustItemLabel(item) {
    return trustItemText(ctx.SET, item, ctx.R.lang, ctx.L(item.label));
  }

  function trustBarHTML() {
    const items = (ctx.SET.trustBar || []).filter((item) => trustItemLabel(item));
    return `<div class="trust-bar home-trust reveal">
      <div class="container trust-inner">
        <ul class="trust-list">
          ${items
            .map((item) => {
              const label = trustItemLabel(item);
              return `<li><span class="trust-ico" data-icon="${ctx.esc(item.icon)}"></span>${ctx.esc(label)}</li>`;
            })
            .join("")}
        </ul>
        ${ctx.hasPaymentOffer() ? `<a class="bnpl" href="checkout.html">${ctx.ICON.bolt} ${ctx.esc(ctx.L(ctx.SET.paymentOffer))}</a>` : ""}
      </div>
    </div>`;
  }

  function renewedHTML() {
    return "";
  }

  function categoryCount(handle) {
    return ctx.PRODUCTS.filter((product) => productInCollection(product, handle)).length;
  }

  function categoryLabel(handle, collection, entry) {
    if (handle === "special-offers")
      return siteText(ctx.SET, "offers_label", ctx.R.lang) || collection?.title || entry.label;
    return collection?.title || entry.label;
  }

  function visibleCategoryCards() {
    return visibleBarEntries(ctx.S.theme?.categories, ctx.S.collections).map(({ handle, entry, collection }) => ({
      handle,
      label: categoryLabel(handle, collection, entry),
      image: pickCategoryImage(entry.image, collection?.image, categoryPhoto(handle)) || FALLBACK_PHOTO,
      count: categoryCount(handle)
    }));
  }

  function categoriesHTML() {
    const cards = visibleCategoryCards();
    if (!cards.length) return "";
    const heading = siteSettingVisible(ctx.SET, "categories_title")
      ? siteText(ctx.SET, "categories_title", ctx.R.lang) || ctx.L(ctx.SET.categoriesTitle)
      : "";
    return `<section class="categories"${heading ? ` aria-labelledby="cat-heading"` : ""}>
      <div class="container">
        ${heading ? `<h2 id="cat-heading">${ctx.esc(heading)}</h2>` : ""}
        <div class="cat-wrap">
          <div class="cat-track" id="cat-track">
            ${cards
              .map(
                (card) => `
              <a class="cat-card" href="collection.html?handle=${encodeURIComponent(card.handle)}">
                <img src="${ctx.esc(card.image)}" alt="${ctx.esc(ctx.L(card.label))}" width="150" height="150" loading="lazy" decoding="async" data-fb="${ctx.esc(categoryPhoto(card.handle) || FALLBACK_PHOTO)}"><span>${ctx.esc(ctx.L(card.label))}</span><small class="cat-count">${card.count} ${ctx.esc(card.count === 1 ? ctx.t("product") : ctx.t("products"))}</small>
              </a>`
              )
              .join("")}
          </div>
          <button class="cat-arrow" type="button" aria-label="${ctx.esc(ctx.t("seeAll"))}"><span data-icon="chevronRight"></span></button>
          <div class="cat-indicator" aria-hidden="true"><span></span></div>
        </div>
      </div>
    </section>`;
  }

  /** 1.17.2 — "-10 % avec Bankily" is no longer a fixed string: it reads the real payment discount, else nothing. */
  function offerTagHTML() {
    const best = ctx.bestPaymentOffer();
    if (!best) return "";
    const text = ctx.R.lang === "ar" ? `خصم ${best.pct}% مع ${best.name}` : `-${best.pct} % avec ${best.name}`;
    return `<span class="offer-tag">${ctx.ICON.bolt} ${ctx.esc(text)}</span>`;
  }

  function offerHTML() {
    const offer = (ctx.SET.offers || []).find((o) => o.active !== false);
    if (!offer) return "";
    const ends = offer.endsAt ? Date.parse(offer.endsAt) : 0;
    return `<section class="offer-banner reveal">
      <div class="container">
        <div class="offer-card">
          <div class="offer-copy">
            ${offerTagHTML()}
            <h2>${ctx.esc(ctx.L(offer.title))}</h2>
            <p>${ctx.esc(ctx.L(offer.subtitle))}</p>
            ${ends ? `<div class="countdown" data-countdown="${ctx.esc(offer.endsAt)}"></div>` : ""}
          </div>
          <div class="offer-side">
            <div class="offer-code"><small>${ctx.R.lang === "ar" ? "استخدم الكود" : "Code"}</small><strong>${ctx.esc(offer.code || "BANKILY10")}</strong></div>
            <a class="btn btn-primary" href="${ctx.esc(ctx.R.safeHref(offer.href || "collection.html?handle=all"))}">${ctx.esc(ctx.t("shopNow"))} ${ctx.ICON.arrowRight}</a>
          </div>
        </div>
      </div>
    </section>`;
  }

  function sectionItems(section) {
    const colHandle = resolveCollectionHandle(section.collection || "all");
    const seen = new Set();
    const items = [];
    for (const handle of section.handles || []) {
      const product = ctx.BY_HANDLE.get(handle);
      if (!product || !ctx.PRODUCTS.includes(product) || seen.has(product.handle)) continue;
      seen.add(product.handle);
      items.push(product);
    }
    for (const product of ctx.PRODUCTS) {
      if (items.length >= 5) break;
      if (seen.has(product.handle) || !productInCollection(product, colHandle)) continue;
      seen.add(product.handle);
      items.push(product);
    }
    return { items, colHandle };
  }

  function productSectionHTML(section) {
    const { items, colHandle } = sectionItems(section);
    if (!items.length) return "";
    const cards = items.slice(0, 12).map(ctx.cardHTML).join("");
    const colHref = `collection.html?handle=${encodeURIComponent(colHandle)}`;
    const head = `
      <div class="section-head">
        <h2>${ctx.esc(cleanSectionTitle(ctx.L(section.title)))}${section.flame ? '<span class="flame" data-icon="flame" aria-hidden="true"></span>' : ""}</h2>
        <a class="see-all" href="${colHref}">${ctx.esc(ctx.t("seeAll"))}</a>
      </div>`;
    if (section.layout === "plain") {
      return `<section class="product-section reveal"><div class="container">${head}
        <div class="carousel-wrap">
          <div class="track-clip"><div class="track">${cards}</div></div>
          <button class="carousel-arrow next" type="button" data-scroll="next" aria-label="${ctx.esc(ctx.t("seeAll"))}">${ctx.ICON.chevronRight}</button>
        </div></div></section>`;
    }
    const promo = section.promo
      ? `<a class="promo" href="${colHref}"><img src="${ctx.esc(section.promo)}" alt="${ctx.esc(cleanSectionTitle(ctx.L(section.title)))}" width="200" height="150" loading="lazy" decoding="async"></a>`
      : "";
    const panel = `<div class="carousel-wrap"><div class="carousel-panel"><div class="track">${cards}</div></div>
      <button class="carousel-arrow next" type="button" data-scroll="next" aria-label="${ctx.esc(ctx.t("seeAll"))}">${ctx.ICON.chevronRight}</button></div>`;
    return `<section class="product-section reveal"><div class="container">${head}
      <div class="blocks with-${section.layout || "left"}">${section.layout === "right" ? panel + promo : promo + panel}</div></div></section>`;
  }

  function productSectionsHTML() {
    return (ctx.SET.homeSections || [])
      .filter((s) => s.visible !== false)
      .sort((a, b) => Number(a.order || 0) - Number(b.order || 0))
      .map(productSectionHTML)
      .join("");
  }

  const SUSTAIN_CARDS = [
    {
      id: "green",
      icon: "recycle",
      title: { ar: "تقنية تدوم أطول", fr: "Une tech qui dure plus longtemps" },
      text: {
        ar: "كل جهاز نبيعه يُفحص ليعيش أطول ويؤخر الحاجة إلى جهاز جديد.",
        fr: "Chaque appareil vendu est contrôlé pour durer plus longtemps et retarder un nouvel achat."
      }
    },
    {
      id: "orange",
      icon: "leaf",
      title: { ar: "أثر بيئي أقل", fr: "Moins d’impact environnemental" },
      text: {
        ar: "نستخدم تغليفًا بسيطًا ونقلل الموارد المستهلكة في كل شحنة.",
        fr: "Nous utilisons un emballage simple et réduisons les ressources consommées à chaque envoi."
      }
    },
    {
      id: "purple",
      icon: "shield",
      title: { ar: "قيمة حقيقية", fr: "Une vraie valeur" },
      text: {
        ar: "أجهزة موثوقة بأسعار عادلة، مع ضمان واضح ودعم محلي في موريتانيا.",
        fr: "Des appareils fiables à prix juste, avec une garantie claire et un support local en Mauritanie."
      }
    }
  ];
  function sustainHTML() {
    return `<section class="sustain reveal" aria-label="${ctx.R.lang === "ar" ? "الاستدامة" : "Durabilité"}">
      <div class="container">
        <div class="sustain-track">
          ${SUSTAIN_CARDS.map(
            (card) => `<article class="sustain-card sustain-${card.id}">
            <span class="sustain-ico" data-icon="${card.icon}"></span>
            <h3>${ctx.esc(ctx.L(card.title))}</h3>
            <p>${ctx.esc(ctx.L(card.text))}</p>
          </article>`
          ).join("")}
        </div>
        <div class="sustain-dots" aria-hidden="true">
          ${SUSTAIN_CARDS.map((_, i) => `<button class="${i === 0 ? "active" : ""}" type="button"></button>`).join("")}
        </div>
      </div>
    </section>`;
  }

  function serviceHTML() {
    const items = [...(ctx.SET.serviceItems || [])];
    if (items[0]) {
      if (!isNoRiskVisible(ctx.SET)) items.shift();
      else {
        const badge = ctx.SET.noRisk || {};
        items[0] = {
          ...items[0],
          title: badge.title || items[0].title,
          text: badge.text || items[0].text
        };
      }
    }
    const feature = (item) => `<div class="feature">
      <span class="ico" data-icon="${ctx.esc(item.icon)}" aria-hidden="true"></span>
      <h3>${ctx.esc(ctx.L(item.title))}</h3>
      <p>${ctx.esc(policy(ctx.L(item.text)))}</p>
    </div>`;
    return `<div class="container">
      <section class="service reveal" aria-labelledby="service-heading">
        ${
          siteSettingVisible(ctx.SET, "service_title")
            ? `<h2 id="service-heading">${ctx.esc(siteText(ctx.SET, "service_title", ctx.R.lang) || ctx.L(ctx.SET.serviceTitle))}</h2>`
            : ""
        }
        <div class="service-grid">
          <div>${items.slice(0, 2).map(feature).join("")}</div>
          <img class="service-img" src="assets/img/service-phones.svg" alt="${ctx.esc(ctx.L(ctx.SET.storeName))}" width="150" height="150" loading="lazy" decoding="async">
          <div>${items.slice(2, 4).map(feature).join("")}</div>
        </div>
      </section>
    </div>`;
  }

  function videoHTML() {
    const socials = (ctx.SET.social || [])
      .filter((s) => s.href)
      .map(
        (s) =>
          `<a href="${ctx.esc(ctx.R.safeHref(s.href, ""))}" target="_blank" rel="noopener noreferrer" aria-label="${ctx.esc(s.id)}">${ctx.ICON[s.icon] || ctx.ICON.instagram}</a>`
      )
      .join("");
    const images = [
      "assets/img/restore/video-1.svg",
      "assets/img/restore/video-2.svg",
      "assets/img/restore/video-3.svg",
      "assets/img/restore/video-4.svg",
      "assets/img/restore/video-5.svg"
    ];
    return `<section class="video-section reveal" aria-labelledby="video-heading">
      <div class="container">
        ${siteSettingVisible(ctx.SET, "trusted_by") ? `<h2 id="video-heading">${ctx.esc(siteText(ctx.SET, "trusted_by", ctx.R.lang) || ctx.L(ctx.SET.trustTitle))}</h2>` : ""}
        <div class="video-panel">
          <div class="community">
            <h3>${ctx.esc(ctx.L(ctx.SET.communityTitle))}</h3>
            <div class="socials">${socials}</div>
          </div>
          ${images
            .map(
              (
                src
              ) => `<a class="video-card" href="#" data-video aria-label="${ctx.R.lang === "ar" ? "قصة عميل" : "Témoignage client"}">
            <img src="${src}" alt="" width="300" height="533" loading="lazy" decoding="async"><span class="play" data-icon="play" aria-hidden="true"></span>
          </a>`
            )
            .join("")}
          <button class="carousel-arrow" type="button" data-scroll="next" aria-label="${ctx.esc(ctx.t("seeAll"))}"><span data-icon="chevronRight"></span></button>
        </div>
      </div>
    </section>`;
  }

  function starsHTML(rating, className = "review-stars") {
    return `<div class="${className}" aria-label="${rating} / 5">${[1, 2, 3, 4, 5].map((n) => `<span class="tp-star${n > rating ? " off" : ""}" data-icon="star"></span>`).join("")}</div>`;
  }

  function reviewsHTML() {
    const reviews = ctx.R.getApprovedCustomerReviews();
    if (!reviews.length) return "";
    const visible = reviews.slice(0, 8);
    const average = reviews.reduce((sum, review) => sum + (Number(review.rating) || 5), 0) / reviews.length;
    return `<section class="reviews reveal" aria-labelledby="reviews-heading">
      <div class="container">
        <div class="reviews-head">
          <h2 id="reviews-heading">${ctx.esc(ctx.L(ctx.SET.reviewsTitle))}</h2>
          <div class="reviews-meta">
            ${starsHTML(average, "tp-stars")}
            <strong>${average.toFixed(1)} / 5</strong>
            <span>${reviews.length} ${ctx.esc(ctx.t("reviews"))}</span>
          </div>
        </div>
        <div class="reviews-track">
          ${visible
            .map(
              (review) => `<article class="review-card">
            <span class="review-avatar u-tint" data-sv="bg:#6848D8">${ctx.esc((review.customerName || "R").slice(0, 1))}</span>
            <div class="review-name">${ctx.esc(review.customerName || "")}${review.verified ? ` <i>${ctx.esc(ctx.t("verifiedBuyer"))}</i>` : ""}</div>
            ${starsHTML(Number(review.rating) || 5)}
            <div class="review-title">${ctx.esc(ctx.L(review.title))}</div>
            <p class="review-body">${ctx.esc(ctx.L(review.body))}</p>
          </article>`
            )
            .join("")}
        </div>
        <div class="reviews-dots" aria-hidden="true">${visible.map((_, i) => `<button class="${i === 0 ? "active" : ""}" type="button"></button>`).join("")}</div>
      </div>
    </section>`;
  }

  function pressHTML() {
    const items = ctx.S.press || [];
    return `<section class="press reveal" aria-label="${ctx.esc(ctx.L(ctx.SET.pressTitle))}">
      <div class="container">
        <h2 class="press-title">${ctx.esc(ctx.L(ctx.SET.pressTitle))}</h2>
        <div class="press-grid">
          ${items
            .map(
              (item) => `<div>
            <div class="press-outlet">${ctx.esc(ctx.L(item.outlet))}</div>
            <p>“${ctx.esc(ctx.L(item.quote))}”</p>
          </div>`
            )
            .join("")}
        </div>
        <div class="press-dots" aria-hidden="true"><button class="active" type="button"></button><button type="button"></button></div>
      </div>
    </section>`;
  }

  const COL = { handle: "all", q: "", brand: "all", sale: false, sort: "featured", shown: 10, items: [] };

  function collectionProducts(col) {
    if (col && col.visible === false) return [];
    if (COL.handle === "all") return ctx.PRODUCTS.slice();
    return ctx.PRODUCTS.filter((p) => productInCollection(p, COL.handle));
  }

  function collectionTitle(col) {
    if (COL.q) return `${ctx.t("searchResults")}: “${COL.q}”`;
    const offersTitle = COL.handle === "special-offers" ? siteText(ctx.SET, "offers_label", ctx.R.lang) : "";
    if (offersTitle) return offersTitle;
    if (col) return ctx.L(col.title);
    return COL.handle === "all" ? ctx.t("allProducts") : ctx.t("collection");
  }

  function renderCollection() {
    const params = new URLSearchParams(location.search);
    COL.handle = resolveCollectionHandle(params.get("handle") || "all");
    COL.q = (params.get("q") || "").trim();
    const col = ctx.S.collections.find((c) => resolveCollectionHandle(c.handle) === COL.handle);
    const list = collectionProducts(col);
    COL.items = COL.q ? list.filter((p) => ctx.R.matchesQuery(p, COL.q)) : list;
    const title = collectionTitle(col);
    document.title = `${title} | ${ctx.L(ctx.SET.storeName)}`;
    document.getElementById("col-title").textContent = title;
    document.getElementById("col-count").textContent =
      `${COL.items.length} ${COL.items.length === 1 ? ctx.t("product") : ctx.t("products")}`;
    const sortLabel = document.querySelector(".sort-wrap label");
    if (sortLabel) sortLabel.textContent = ctx.t("sortBy");

    const crumb = document.getElementById("col-crumb");
    if (crumb)
      crumb.innerHTML = `<a href="index.html">${ctx.esc(ctx.t("homeCrumb"))}</a><span>/</span><span>${ctx.esc(title)}</span>`;

    const vendorLabel = (vendor) =>
      String(vendor || "")
        .replace(/^Demo\s+/i, "")
        .trim() || vendor;
    const vendors = [...new Set(COL.items.map((p) => p.vendor).filter(Boolean))].sort();
    const filters = document.getElementById("col-filters");
    filters.innerHTML = `
      <button class="chip ${COL.brand === "all" && !COL.sale ? "active" : ""}" type="button" data-brand="all">${ctx.esc(ctx.t("all"))}</button>
      ${vendors.map((v) => `<button class="chip ${COL.brand === v ? "active" : ""}" type="button" data-brand="${ctx.esc(v)}">${ctx.esc(vendorLabel(v))}</button>`).join("")}
      <button class="chip ${COL.sale ? "active" : ""}" type="button" data-sale="1">${ctx.esc(ctx.t("onSale"))}</button>`;

    const sort = document.getElementById("col-sort");
    if (sort) {
      const labels = [
        ["featured", "featured"],
        ["price-asc", "priceLow"],
        ["price-desc", "priceHigh"],
        ["discount", "biggestDiscount"],
        ["title", "nameAZ"]
      ];
      sort.innerHTML = labels
        .map(([value, key]) => `<option value="${value}">${ctx.esc(ctx.t(key))}</option>`)
        .join("");
      /** @type {HTMLSelectElement} */ (sort).value = COL.sort;
    }
    drawCollectionGrid();
    bindCollectionOnce();
  }

  function drawCollectionGrid() {
    let items = COL.items.slice();
    if (COL.brand !== "all") items = items.filter((p) => p.vendor === COL.brand);
    if (COL.sale) items = items.filter((p) => p.discount > 0);
    if (COL.sort === "price-asc") items.sort((a, b) => ctx.R.effectivePrice(a) - ctx.R.effectivePrice(b));
    else if (COL.sort === "price-desc") items.sort((a, b) => ctx.R.effectivePrice(b) - ctx.R.effectivePrice(a));
    else if (COL.sort === "discount") items.sort((a, b) => b.discount - a.discount);
    else if (COL.sort === "title") {
      const locale = ctx.R.lang === "ar" ? "ar" : "fr";
      items.sort((a, b) => String(ctx.L(a.title)).localeCompare(String(ctx.L(b.title)), locale));
    }

    const grid = document.getElementById("col-grid");
    const shown = items.slice(0, COL.shown);
    grid.innerHTML = shown.length
      ? shown.map(ctx.cardHTML).join("")
      : `<div class="empty-state u-span-full"><h2>${ctx.esc(ctx.t("noProducts"))}</h2><p>${ctx.esc(ctx.t("tryFilter"))}</p><a class="btn btn-primary" href="collection.html?handle=all">${ctx.esc(ctx.t("browseAll"))}</a></div>`;
    const count = document.querySelector(".collection-head .count");
    if (count) count.textContent = `${items.length} ${items.length === 1 ? ctx.t("product") : ctx.t("products")}`;
    const more = document.getElementById("load-more");
    if (more) {
      more.style.display = items.length > COL.shown ? "" : "none";
      more.textContent = ctx.t("loadMore");
    }
    ctx.observeReveals();
    ctx.hydrateIcons(grid);
  }

  ctx.collectionBound = false;
  function bindCollectionOnce() {
    if (ctx.collectionBound) return;
    ctx.collectionBound = true;
    document.getElementById("col-sort")?.addEventListener("change", (event) => {
      COL.sort = /** @type {HTMLSelectElement} */ (event.target).value;
      COL.shown = 10;
      drawCollectionGrid();
    });
    document.getElementById("load-more")?.addEventListener("click", () => {
      COL.shown += 10;
      drawCollectionGrid();
    });
    document.addEventListener("click", (event) => {
      const e = /** @type {any} */ (event);
      const b = e.target.closest("[data-brand]");
      if (b) {
        COL.brand = b.dataset.brand;
        COL.shown = 10;
        document.querySelectorAll("[data-brand]").forEach((x) => x.classList.toggle("active", x === b));
        drawCollectionGrid();
      }
      const s = e.target.closest("[data-sale]");
      if (s) {
        COL.sale = !COL.sale;
        s.classList.toggle("active", COL.sale);
        COL.shown = 10;
        drawCollectionGrid();
      }
    });
  }
  Object.assign(ctx, { SUSTAIN_CARDS, COL });
}
