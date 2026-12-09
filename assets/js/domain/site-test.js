// @ts-check
/** Read-only catalog/settings inspection for the dashboard Test button.
   Classifies findings as pass / lie (looks ready, shopper would bounce) / fail. */

import { validateCoupon, validateProduct } from "./catalog-mappers.js";
import { computeTotals, couponDiscount } from "./pricing.js";
import { socialFromChannels, whatsappDigits } from "./channels.js";
import { paymentIcon } from "./payments.js";
import { displayImage, isBrokenProductImage } from "./category-images.js";
import { resolveTheme, themeIssues } from "./themes.js";
import { productInCollection } from "./collection-aliases.js";
import { isSeedDemo } from "./seed-demo.js";

/**
 * @typedef {{ status: "pass"|"lie"|"fail", id: string, ar: string, fr: string, detail?: string, fixAr?: string, fixFr?: string }} Finding
 */

function productStock(product) {
  const variants = Array.isArray(product?.variants) ? product.variants : [];
  if (!variants.length) return Math.max(0, Number(product?.stock || 0));
  const stocks = variants.map((row) => row?.stock).filter((value) => value != null);
  if (!stocks.length) return Math.max(0, Number(product?.stock || 0));
  return stocks.reduce((sum, value) => sum + Math.max(0, Number(value) || 0), 0);
}

function listed(product, settings) {
  if (!product || product.active === false || product.available === false) return false;
  if (settings?.autoHideOutOfStock !== false && productStock(product) <= 0) return false;
  return true;
}

/** First-party script errors only. Extension executors (200.js) and chrome-extension:// are noise. */
export function isStoreError(row) {
  const src = String(row?.source || "");
  if (/^(chrome|moz|safari|edge)-extension:/i.test(src)) return false;
  const file = src.split(":")[0].split("/").pop();
  if (!file || /^\d+\.js$/i.test(file)) return false;
  return /\.js$/i.test(file);
}

/** Fail only if a first-party error happened during this run; older logs are unreproduced. */
export function errorVerdict(rows, since) {
  const ours = (Array.isArray(rows) ? rows : []).filter(isStoreError);
  const fresh = ours.filter((row) => Date.parse(row.at || 0) >= Number(since) - 1000);
  if (fresh.length) return { status: "fail", rows: fresh };
  if (ours.length) return { status: "lie", rows: ours };
  return { status: "pass", rows: [] };
}

/** Handle a shopper would actually open (in-stock, listed). */
export function shopperHandle(state) {
  const products = Array.isArray(state?.products) ? state.products : [];
  const live = products.find((row) => listed(row, state?.settings) && productStock(row) > 0);
  return String(live?.handle || products.find((row) => row?.handle)?.handle || "");
}

function titleOf(product) {
  const title = product?.title;
  if (title && typeof title === "object") return String(title.ar || title.fr || product.handle || "");
  return String(title || product?.handle || "");
}

function add(findings, status, id, ar, fr, detail = "", fixAr = "", fixFr = "") {
  findings.push({
    status,
    id,
    ar,
    fr,
    detail: String(detail || ""),
    fixAr: String(fixAr || ""),
    fixFr: String(fixFr || "")
  });
}

function scanProduct(product, seen, settings) {
  const handle = String(product?.handle || "");
  const errors = validateProduct(product);
  const dup = Boolean(handle && seen.has(handle));
  if (handle) seen.add(handle);
  const on = listed(product, settings);
  return {
    handle,
    errors,
    dup,
    ghost: on && productStock(product) <= 0,
    noImage: on && isBrokenProductImage(displayImage(product)),
    sellable: on && productStock(product) > 0,
    label: titleOf(product) || handle
  };
}

function inspectProducts(state, findings) {
  const products = Array.isArray(state.products) ? state.products : [];
  if (!products.length) {
    add(
      findings,
      "fail",
      "products",
      "لا توجد منتجات في الكتالوج",
      "Aucun produit dans le catalogue",
      "",
      "من لوحة التحكم → منتجات: أضف منتجاً بعنوان وسعر ومخزون",
      "Dashboard → Produits : ajoutez un produit (titre, prix, stock)"
    );
    return [];
  }
  add(
    findings,
    "pass",
    "products",
    `الكتالوج فيه ${products.length} منتج`,
    `Catalogue : ${products.length} produits`,
    String(products.length)
  );
  const seen = new Set();
  const scanned = products.map((product) => scanProduct(product, seen, state.settings));
  const bad = scanned.filter((row) => row.errors.length).map((row) => `${row.handle || "?"}:${row.errors.join(",")}`);
  const dup = scanned.filter((row) => row.dup).map((row) => row.handle);
  const ghost = scanned.filter((row) => row.ghost).map((row) => row.label);
  const noImage = scanned.filter((row) => row.noImage).map((row) => row.handle || row.label);
  const sellable = scanned.filter((row) => row.sellable);
  if (dup.length)
    add(
      findings,
      "fail",
      "dup-handles",
      "مقابض منتجات مكررة",
      "Handles produit en double",
      dup.slice(0, 8).join(", "),
      "غيّر المقبض المكرر من تعديل المنتج",
      "Changez le handle dupliqué dans le produit"
    );
  if (bad.length)
    add(
      findings,
      "fail",
      "invalid-products",
      "منتجات غير صالحة (مقبض/سعر/عنوان)",
      "Produits invalides (handle/prix/titre)",
      bad.slice(0, 8).join(" · "),
      "أصلح المقبض (لاتيني) والسعر والعنوان",
      "Corrigez handle (latin), prix et titre"
    );
  else add(findings, "pass", "valid-products", "بيانات المنتجات صالحة", "Données produit valides");
  if (!sellable.length)
    add(
      findings,
      "fail",
      "no-stock",
      "لا يوجد منتج قابل للبيع (المخزون 0)",
      "Aucun produit vendable (stock 0)",
      "",
      "أدخل مخزوناً أكبر من 0 على منتج واحد على الأقل",
      "Mettez un stock > 0 sur au moins un produit"
    );
  else add(findings, "pass", "sellable", `${sellable.length} منتج قابل للبيع`, `${sellable.length} produits vendables`);
  if (ghost.length && sellable.length) {
    add(
      findings,
      "lie",
      "sold-out-listed",
      "منتجات ظاهرة للبيع ومخزونها 0",
      "Produits affichés alors que le stock est 0",
      ghost.slice(0, 8).join(" · "),
      "فعّل إخفاء المنتهية، أو زِد المخزون، أو عطّل المنتج",
      "Masquez les ruptures, augmentez le stock, ou désactivez"
    );
  }
  if (noImage.length) {
    add(
      findings,
      "lie",
      "dead-images",
      "منتجات بصور مكسورة أو من شبكة قديمة",
      "Images produit mortes ou CDN mort",
      noImage.slice(0, 8).join(", "),
      "ارفع صورة جديدة من تعديل المنتج",
      "Téléversez une nouvelle image dans le produit"
    );
  }
  return products;
}

function inspectCollections(state, products, findings) {
  const collections = (state.collections || []).filter((row) => row && row.visible !== false);
  if (!collections.length) {
    add(
      findings,
      "fail",
      "collections",
      "لا توجد فئات ظاهرة",
      "Aucune catégorie visible",
      "",
      "من الفئات: أظهر فئة واحدة على الأقل",
      "Catégories : rendez-en une visible"
    );
    return;
  }
  add(findings, "pass", "collections", `${collections.length} فئة ظاهرة`, `${collections.length} catégories visibles`);
  const empty = collections
    .map((collection) => collection.handle)
    .filter((handle) => handle && handle !== "all" && handle !== "special-offers")
    .filter(
      (handle) => !products.some((product) => listed(product, state.settings) && productInCollection(product, handle))
    );
  if (empty.length) {
    add(
      findings,
      "lie",
      "empty-collections",
      "فئات ظاهرة بلا منتجات",
      "Catégories visibles sans produits",
      empty.slice(0, 8).join(", "),
      "أخفِ الفئة الفارغة أو انسب لها منتجاً",
      "Masquez la catégorie vide ou rattachez un produit"
    );
  }
}

function inspectPayments(settings, findings) {
  const payments = (settings.payments || []).filter((row) => row && row.active !== false);
  if (!payments.length) {
    add(
      findings,
      "fail",
      "payments",
      "لا توجد وسيلة دفع مفعّلة — لا يمكن إتمام طلب",
      "Aucun paiement actif — commande impossible",
      "",
      "من المدفوعات: فعّل وسيلة واحدة على الأقل",
      "Paiements : activez au moins un moyen"
    );
    return [];
  }
  add(findings, "pass", "payments", `${payments.length} وسيلة دفع مفعّلة`, `${payments.length} paiements actifs`);
  const noIcon = payments.filter((row) => !paymentIcon(row)).map((row) => row.id || row.name || "?");
  if (noIcon.length)
    add(
      findings,
      "lie",
      "payment-icons",
      "دفع مفعّل بلا أيقونة",
      "Paiement actif sans icône",
      noIcon.join(", "),
      "أضف أيقونة لوسيلة الدفع من المدفوعات",
      "Ajoutez une icône au moyen de paiement"
    );
  return payments;
}

function inspectWhatsapp(settings, findings) {
  const wa = whatsappDigits(settings);
  if (!wa) {
    add(
      findings,
      "lie",
      "whatsapp",
      "المتجر يبدو جاهزاً لكن رقم واتساب الطلب فارغ",
      "Boutique prête mais WhatsApp commande vide",
      "",
      "من الإعدادات: ضع رقم واتساب الطلب 222XXXXXXXX",
      "Réglages : numéro WhatsApp 222XXXXXXXX"
    );
    return;
  }
  if (wa.length < 11)
    add(
      findings,
      "fail",
      "whatsapp-format",
      "رقم واتساب الطلب غير مكتمل",
      "Numéro WhatsApp incomplet",
      wa,
      "أكمل الرقم: 222 ثم 8 أرقام",
      "Complétez : 222 + 8 chiffres"
    );
  else add(findings, "pass", "whatsapp", "رقم واتساب الطلب موجود", "Numéro WhatsApp présent", wa);
}

function inspectCheckoutSetup(state, findings) {
  const settings = state.settings || {};
  const payments = inspectPayments(settings, findings);
  const cities = (settings.cities || []).filter((row) => row && row.active !== false);
  if (!cities.length)
    add(
      findings,
      "lie",
      "cities",
      "لا توجد مدينة توصيل مفعّلة — نموذج الطلب ناقص",
      "Aucune ville de livraison active",
      "",
      "من التوصيل: فعّل مدينة واحدة على الأقل",
      "Livraison : activez au moins une ville"
    );
  else add(findings, "pass", "cities", `${cities.length} مدينة توصيل`, `${cities.length} villes de livraison`);
  inspectWhatsapp(settings, findings);
  const product = (state.products || []).find((row) => listed(row, state.settings) && productStock(row) > 0);
  if (!product) return;
  const price = Math.max(0, Number(product.price || 0));
  const totals = computeTotals({
    subtotal: price,
    city: cities[0] || { fee: 0 },
    freeOver: Number(settings.freeShippingOver || 0),
    payment: payments[0] || null
  });
  if (!(totals.total >= 0) || totals.subtotal !== price) {
    add(
      findings,
      "fail",
      "totals",
      "حساب المجموع أعطى نتيجة خاطئة",
      "Le calcul du total est faux",
      JSON.stringify(totals),
      "راجع سعر المنتج ورسوم المدينة — هذا عطل حساب",
      "Vérifiez prix et frais — bug de calcul"
    );
    return;
  }
  add(findings, "pass", "totals", "حساب السلة والمجموع يعمل", "Calcul panier / total OK", String(totals.total));
}

function couponProblems(coupon, now) {
  const errors = validateCoupon(coupon);
  const code = String(coupon?.code || "").toUpperCase();
  const expired = Boolean(coupon?.expiresAt && Date.parse(coupon.expiresAt) < now);
  const dead = couponDiscount(100000, coupon, now);
  const unusable = coupon?.active !== false && (expired || (dead.amount <= 0 && Number(coupon.minTotal || 0) > 100000));
  return { errors, code, unusable };
}

function inspectCoupons(state, findings) {
  const coupons = Array.isArray(state.settings?.coupons) ? state.settings.coupons : [];
  if (!coupons.length) {
    add(findings, "pass", "coupons-none", "لا كوبونات — هذا اختياري", "Pas de coupons (facultatif)");
    return;
  }
  const scanned = coupons.map((coupon) => couponProblems(coupon, Date.now()));
  const invalid = scanned.filter((row) => row.errors.length).map((row) => `${row.code || "?"}:${row.errors.join(",")}`);
  const stale = scanned.filter((row) => row.unusable).map((row) => row.code);
  if (invalid.length)
    add(
      findings,
      "fail",
      "coupon-invalid",
      "كوبونات بياناتها غير صالحة",
      "Coupons invalides",
      invalid.slice(0, 6).join(" · "),
      "من التسويق: أصلح رمز/نوع/قيمة الكوبون",
      "Marketing : corrigez code / type / valeur"
    );
  if (stale.length) {
    add(
      findings,
      "lie",
      "coupon-stale",
      "كوبونات ظاهرة كنشطة لكنها منتهية أو لا تُطبَّق",
      "Coupons affichés actifs mais périmés / inapplicables",
      stale.join(", "),
      "عطّل الكوبون أو حدّث تاريخه/الحد الأدنى",
      "Désactivez le coupon ou mettez à jour date / minimum"
    );
  } else if (!invalid.length) {
    add(findings, "pass", "coupons", `${coupons.length} كوبون ببيانات مقبولة`, `${coupons.length} coupons lisibles`);
  }
}

function inspectTheme(settings, extras, findings) {
  const theme = resolveTheme(settings.themeId, settings.customTheme);
  const issues = themeIssues(theme);
  if (!issues.buttonOk)
    add(
      findings,
      "fail",
      "theme-button",
      issues.buttonMsg,
      issues.buttonMsg,
      theme.id,
      "من المظهر: غيّر لون الزر حتى يصير النص مقروءاً",
      "Apparence : contraste du bouton"
    );
  else if (!issues.textOk)
    add(
      findings,
      "lie",
      "theme-text",
      issues.textMsg,
      issues.textMsg,
      issues.textFail.join(","),
      "من المظهر: غيّر ألوان النص أو الخلفية",
      "Apparence : contraste du texte"
    );
  else add(findings, "pass", "theme", `الثيم ${theme.id} مقروء`, `Thème ${theme.id} lisible`, theme.id);
  if (extras.remote && extras.sessionMode === "local") {
    add(
      findings,
      "lie",
      "local-on-remote",
      "دخول محلي على متجر Supabase: يبدو أنك داخل لكن النشر والطلبات لا يعملان",
      "Compte local sur Supabase : connecté en apparence, publish/commandes bloqués",
      extras.sessionMode,
      "اخرج وادخل بحساب الموظفين من قاعدة البيانات",
      "Reconnectez-vous avec un compte staff Supabase"
    );
  }
  if (extras.remote) add(findings, "pass", "mode-remote", "البيانات من Supabase", "Données via Supabase");
  else add(findings, "pass", "mode-local", "وضع تجريبي محلي", "Mode démo local");
}

function inspectChrome(state, extras, findings) {
  const settings = state.settings || {};
  const slides = (settings.heroSlides || []).filter((row) => row && row.visible !== false);
  const missingHero = slides.filter((row) => !row.image).map((row) => row.id || row.alt || "?");
  if (slides.length && missingHero.length) {
    add(
      findings,
      "lie",
      "hero",
      "شرائح هيرو ظاهرة بلا صورة",
      "Slides hero visibles sans image",
      missingHero.join(", "),
      "من الصفحة الرئيسية: أضف صورة للشرائح أو أخفِها",
      "Accueil : image de slide, ou masquez-la"
    );
  } else if (slides.length) {
    add(findings, "pass", "hero", `${slides.length} شريحة هيرو`, `${slides.length} slides hero`);
  }
  const socials = socialFromChannels(settings);
  const hollow = (settings.social || []).filter(
    (row) => row && (row.platform || row.id) && !String(row.href || "").trim()
  );
  if (hollow.length) {
    add(
      findings,
      "lie",
      "social-empty",
      "روابط تواصل ظاهرة بلا عنوان",
      "Réseaux affichés sans URL",
      hollow.map((row) => row.platform || row.id).join(", "),
      "أضف رابط الشبكة أو احذف الصف الفارغ",
      "Ajoutez l’URL ou supprimez la ligne vide"
    );
  } else if (socials.length) {
    add(findings, "pass", "socials", `${socials.length} شبكة ظاهرة برابط`, `${socials.length} réseaux avec URL`);
  }
  inspectTheme(settings, extras, findings);
}

function inspectFakeData(state, extras, findings) {
  if (!extras.remote) return;
  const demo = (state.products || [])
    .filter((product) => listed(product, state.settings) && isSeedDemo(product))
    .map((product) => titleOf(product) || product.handle);
  if (!demo.length) return;
  add(
    findings,
    "lie",
    "fake-data",
    "متجر مربوط بقاعدة بيانات وما زال يعرض بيانات تجريبية",
    "Boutique distante encore en données démo",
    demo.slice(0, 8).join(" · "),
    "من المنتجات: استبدل أو عطّل وحدات Demo الظاهرة للزبون",
    "Produits : remplacez ou désactivez les fiches Demo"
  );
}

function inspectJourney(state, findings) {
  const product = (state.products || []).find((row) => listed(row, state.settings) && productStock(row) > 0);
  if (!product) return;
  const price = Math.max(0, Number(product.price || 0));
  const settings = state.settings || {};
  const city = (settings.cities || []).find((row) => row && row.active !== false) || { fee: 0 };
  const pay = (settings.payments || []).find((row) => row && row.active !== false) || null;
  const freeOver = Number(settings.freeShippingOver || 0);
  const one = computeTotals({ subtotal: price, city, freeOver, payment: pay });
  const two = computeTotals({ subtotal: price * 2, city, freeOver, payment: pay });
  const ok = one.subtotal === price && two.subtotal === price * 2 && two.total >= one.total;
  const label = titleOf(product) || product.handle;
  if (!ok) {
    add(
      findings,
      "fail",
      "journey",
      "مسار الشراء ينكسر عند قطعتين",
      "Le parcours d’achat casse à 2 pièces",
      JSON.stringify({ handle: product.handle, one, two }),
      "راجع سعر المنتج ورسوم التوصيل",
      "Vérifiez le prix et les frais de livraison"
    );
    return;
  }
  add(
    findings,
    "pass",
    "journey",
    `مسار زبون: ${label} ×2 = ${two.total}`,
    `Parcours : ${label} ×2 = ${two.total}`,
    `${product.handle} 1×${one.total} 2×${two.total}`
  );
}

function pushUrls(urls, values) {
  for (const value of values) {
    const url = String(value || "").trim();
    if (url && !url.startsWith("data:") && !url.startsWith("blob:") && !url.startsWith("javascript:")) urls.add(url);
  }
}

/** Asset URLs the live Test run should GET (relative paths and http). */
export function collectAssetUrls(state) {
  const urls = new Set();
  const settings = state.settings || {};
  pushUrls(urls, [settings.logo, settings.logoWhite, settings.favicon, settings.seo?.image]);
  for (const product of state.products || []) pushUrls(urls, [displayImage(product), ...(product.images || [])]);
  for (const collection of state.collections || []) pushUrls(urls, [collection.image]);
  for (const slide of settings.heroSlides || []) pushUrls(urls, [slide.image, slide.mobile]);
  for (const payment of settings.payments || []) pushUrls(urls, [paymentIcon(payment)]);
  return [...urls];
}

/** Inspect a cloned store state. Does not write, publish, or place orders. */
export function inspectState(state = {}, extras = {}) {
  const findings = /** @type {Finding[]} */ ([]);
  const products = inspectProducts(state, findings);
  inspectCollections(state, products, findings);
  inspectCheckoutSetup(state, findings);
  inspectCoupons(state, findings);
  inspectChrome(state, extras, findings);
  inspectFakeData(state, extras, findings);
  inspectJourney(state, findings);
  return findings;
}
