// @ts-check
/* Dashboard Test: walk like a shopper, prove every claim, punch-list what to fix. Read-only. */

import { collectAssetUrls, inspectState, shopperHandle, errorVerdict } from "../../domain/site-test.js";
import { pageShell, reportModel, reportText } from "../../domain/site-test-report.js";
import { validateCheckout } from "../storefront/12b-checkout-flow.js";

/** @param {DashboardCtx} ctx */
export function install(ctx) {
  Object.assign(ctx, { runSiteTest, copySiteTestReport });

  const PAGES = [
    ["index.html", "home"],
    ["collection.html", "collection"],
    ["product.html", "product"],
    ["checkout.html", "checkout"],
    ["account.html", "account"],
    ["wishlist.html", "wishlist"],
    ["page.html", "page"],
    ["dashboard.html", "dashboard"]
  ];
  const SHELLS = [
    "assets/js/app.js",
    "assets/js/dashboard.js",
    "assets/js/theme-init.js",
    "assets/css/styles.css",
    "assets/css/restore.css",
    "assets/css/themes.css",
    "assets/css/dashboard.css"
  ];
  const VIEWS = [
    ["overview", "viewOverview"],
    ["orders", "viewOrders"],
    ["products", "viewProducts"],
    ["categories", "viewCategories"],
    ["reviews", "viewReviews"],
    ["homepage", "viewHomepage"],
    ["appearance", "viewAppearance"],
    ["marketing", "viewMarketing"],
    ["pages", "viewPages"],
    ["payments", "viewPayments"],
    ["store-info", "viewStoreInfo"],
    ["texts", "viewSiteTexts"],
    ["team", "viewTeam"],
    ["settings", "viewSettings"],
    ["audit", "viewAudit"],
    ["profile", "viewProfile"]
  ];

  function finding(status, id, ar, fr, detail = "", fixAr = "", fixFr = "") {
    return { status, id, ar, fr, detail: String(detail || ""), fixAr, fixFr };
  }

  async function probe(url, timeout = 8000) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeout);
    try {
      const res = await fetch(url, { signal: ctrl.signal, cache: "no-store" });
      const kind = `${res.headers.get("content-type") || ""} ${url}`;
      const asText = /html|javascript|css|json|xml|text|\.html|\.js|\.css/i.test(kind);
      const text = asText ? await res.text() : "";
      if (!asText && res.ok) await res.body?.cancel?.().catch(() => null);
      return { url, ok: res.ok, status: res.status, size: text.length, text };
    } catch (error) {
      const aborted = /** @type {any} */ (error)?.name === "AbortError";
      return {
        url,
        ok: false,
        status: 0,
        size: 0,
        text: "",
        error: aborted ? "timeout" : String(error?.message || error)
      };
    } finally {
      clearTimeout(timer);
    }
  }

  async function mapPool(items, limit, fn) {
    const out = new Array(items.length);
    let index = 0;
    async function worker() {
      while (index < items.length) {
        const current = index;
        index += 1;
        out[current] = await fn(items[current]);
      }
    }
    await Promise.all(Array.from({ length: Math.min(limit, items.length) || 1 }, worker));
    return out;
  }

  function pageFinding(id, url, hit) {
    if (!hit.ok) {
      return finding(
        "fail",
        `page-${id}`,
        `صفحة ${id} لا تُفتح`,
        `Page ${id} injoignable`,
        `${url} → ${hit.status || hit.error}`,
        "أعد رفع ملف الصفحة أو أصلِح الاستضافة",
        "Rechargez le fichier de page / corrigez l’hébergement"
      );
    }
    const proof = pageShell(id, hit.text);
    if (!proof.ok) {
      return finding(
        "lie",
        `page-${id}`,
        `صفحة ${id} تُفتح لكنها ليست صفحة المتجر`,
        `Page ${id} s’ouvre mais ce n’est pas la boutique`,
        `GET ${hit.status} missing ${proof.missing.join(", ")}`,
        "لا تستبدل HTML بقالب فارغ — أعد ملف المتجر",
        "Ne remplacez pas le HTML par un gabarit vide"
      );
    }
    return finding(
      "pass",
      `page-${id}`,
      `صفحة ${id} تُفتح بالمعالم`,
      `Page ${id} + landmarks`,
      `${hit.status} · ${proof.script}`
    );
  }

  async function probePages(handle) {
    const rows = [];
    for (const [url, id] of PAGES) {
      const href = id === "product" && handle ? `product.html?handle=${encodeURIComponent(handle)}` : url;
      rows.push(pageFinding(id, href, await probe(href)));
    }
    return rows;
  }

  async function probeFiles(urls) {
    const all = [...new Set(urls)];
    const unique = all.slice(0, 48);
    const hits = await mapPool(unique, 6, (url) => probe(url));
    const missing = hits.filter((hit) => !hit.ok).map((hit) => `${hit.url} (${hit.status || hit.error})`);
    if (!unique.length) return [finding("pass", "assets-none", "لا ملفات إضافية للفحص", "Pas de fichiers extra")];
    if (missing.length) {
      return [
        finding(
          "lie",
          "assets",
          `${missing.length} ملف/صورة يشير لها الكتالوج لكنها لا تُحمَّل`,
          `${missing.length} fichiers catalogués introuvables`,
          missing.slice(0, 10).join(" · "),
          "ارفع الملف أو صحّح الرابط من المنتج/الإعدادات",
          "Téléversez le fichier ou corrigez l’URL"
        )
      ];
    }
    return [
      finding(
        "pass",
        "assets",
        `${unique.length}/${all.length} ملف وصل GET 200`,
        `${unique.length}/${all.length} GET 200`,
        `sampled ${unique.length}`
      )
    ];
  }

  function probeViews() {
    const broken = [];
    const empty = [];
    const html = [];
    for (const [id, name] of VIEWS) {
      const fn = ctx[name];
      if (typeof fn !== "function") {
        broken.push(id);
        continue;
      }
      try {
        const markup = String(fn.call(ctx) || "");
        html.push(markup);
        if (markup.length < 40) empty.push(id);
      } catch (error) {
        broken.push(`${id}:${error?.message || error}`);
      }
    }
    const rows = [];
    if (broken.length)
      rows.push(
        finding(
          "fail",
          "dash-views",
          "شاشات الداشبورد ترمي خطأ",
          "Écrans dashboard en erreur",
          broken.join(" · "),
          "أعد تحميل اللوحة؛ إن تكرر أرسل التقرير",
          "Rechargez le dashboard ; renvoyez le rapport s’il revient"
        )
      );
    if (empty.length)
      rows.push(
        finding(
          "lie",
          "dash-empty",
          "شاشات تُرسم فارغة",
          "Écrans dashboard vides",
          empty.join(", "),
          "افتح الشاشة المذكورة وتأكد أن فيها محتوى",
          "Ouvrez l’écran cité et vérifiez le contenu"
        )
      );
    if (!broken.length) {
      rows.push(
        finding("pass", "dash-views", `${VIEWS.length} شاشة تُرسم بلا خطأ`, `${VIEWS.length} écrans sans exception`)
      );
    }
    return { rows, html };
  }

  function probeActions(htmlChunks) {
    const names = new Set();
    for (const html of htmlChunks) {
      for (const match of String(html).matchAll(/data-action="([^"]+)"/g)) names.add(match[1]);
    }
    const table = { ...(ctx.formActions || {}), ...(ctx.settingsActions || {}) };
    const missing = [...names].filter((name) => typeof table[name] !== "function");
    if (missing.length) {
      return [
        finding(
          "fail",
          "actions",
          "أزرار ظاهرة بلا معالج — الضغط لا يفعل شيئاً",
          "Boutons visibles sans handler",
          missing.join(", "),
          "هذا عطل في القالب — أعد التحديث",
          "Bug de template — mettez à jour"
        )
      ];
    }
    return [finding("pass", "actions", `${names.size} زر مربوط بمعالج`, `${names.size} boutons câblés`)];
  }

  function probeCheckoutEngine() {
    const bug = "هذا عطل في قواعد الطلب — أعد تحديث القالب";
    const bugFr = "Bug des règles commande — mettez à jour le modèle";
    const rows = [];
    const closed = validateCheckout({ form: { name: "A", phone: "12345678", address: "NKC" }, open: false });
    if (closed.ok)
      rows.push(
        finding(
          "lie",
          "co-closed",
          "التحقق يقول الطلب مسموح والمتجر مغلق",
          "Checkout OK alors que fermé",
          "",
          bug,
          bugFr
        )
      );
    else rows.push(finding("pass", "co-closed", "المتجر المغلق يرفض الطلب", "Boutique fermée refuse la commande"));

    const missing = validateCheckout({ form: { name: "", phone: "", address: "" }, open: true });
    if (missing.ok)
      rows.push(finding("lie", "co-empty", "نموذج فارغ يُقبل كطلب صالح", "Formulaire vide accepté", "", bug, bugFr));
    else rows.push(finding("pass", "co-empty", "النموذج الفارغ يُرفض", "Formulaire vide refusé"));

    const ok = validateCheckout({ form: { name: "اختبار", phone: "12345678", address: "نواكشوط" }, open: true });
    if (!ok.ok)
      rows.push(
        finding(
          "fail",
          "co-valid",
          "طلب مكتمل يُرفض بالخطأ",
          "Commande complète refusée à tort",
          ok.code || "",
          bug,
          bugFr
        )
      );
    else
      rows.push(
        finding("pass", "co-valid", "طلب مكتمل يمر على قواعد التحقق", "Commande complète acceptée par les règles")
      );
    return rows;
  }

  async function pingSupabase(url, key, table) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    try {
      const res = await fetch(`${url}/rest/v1/${table}?select=id&limit=1`, {
        signal: ctrl.signal,
        headers: { apikey: key, Authorization: `Bearer ${key}` }
      });
      if (res.ok)
        return finding("pass", "remote", "Supabase يرد على الكتالوج", "Supabase catalogue OK", String(res.status));
      return finding(
        "fail",
        "remote",
        "Supabase لا يرد على الكتالوج",
        "Supabase catalogue injoignable",
        String(res.status),
        "راجع URL ومفتاح anon في config.js",
        "Vérifiez URL et clé anon dans config.js"
      );
    } catch (error) {
      return finding(
        "fail",
        "remote",
        "فشل الاتصال بـ Supabase",
        "Échec réseau Supabase",
        String(error?.message || error),
        "تحقق من الشبكة ورابط Supabase",
        "Vérifiez le réseau et l’URL Supabase"
      );
    } finally {
      clearTimeout(timer);
    }
  }

  async function probeRemote() {
    if (!ctx.R.remote) return [];
    const url = String(ctx.R.config?.supabaseUrl || ctx.CFG?.supabaseUrl || "").replace(/\/$/, "");
    const key = ctx.R.config?.supabaseAnonKey || ctx.CFG?.supabaseAnonKey || "";
    if (!url || !key) {
      return [
        finding(
          "lie",
          "remote-cfg",
          "الوضع بعيد بلا عنوان Supabase",
          "Mode distant sans URL Supabase",
          "",
          "املأ supabaseUrl و supabaseAnonKey في config.js",
          "Renseignez supabaseUrl et supabaseAnonKey"
        )
      ];
    }
    return [await pingSupabase(url, key, ctx.R.CFG?.productsTable || "restore_products")];
  }

  function probeErrors(since) {
    const rows = typeof ctx.R.readErrors === "function" ? ctx.R.readErrors() : [];
    const verdict = errorVerdict(rows, since);
    if (verdict.status === "fail") {
      return [
        finding(
          "fail",
          "errors",
          `${verdict.rows.length} خطأ من المتجر أثناء هذا الفحص`,
          `${verdict.rows.length} erreurs boutique pendant le test`,
          verdict.rows[0]?.message || "",
          "أصلح الملف الظاهر في الإعدادات → متقدم",
          "Corrigez le fichier (Réglages → Avancé)"
        )
      ];
    }
    if (verdict.status === "lie") {
      return [
        finding(
          "lie",
          "errors-stale",
          "أخطاء قديمة على الجهاز لم تتكرر في هذا الفحص",
          "Erreurs anciennes non reproduites",
          verdict.rows[0]?.message || "",
          "من الإعدادات → متقدم: امسح سجل الأخطاء",
          "Réglages → Avancé : effacez le journal"
        )
      ];
    }
    return [finding("pass", "errors", "لا أخطاء من المتجر في هذا الفحص", "Aucune erreur boutique sur ce passage")];
  }

  function labelOf(row) {
    return ctx.dashLang === "fr" ? row.fr : row.ar;
  }

  function fixOf(row) {
    return ctx.dashLang === "fr" ? row.fixFr || "" : row.fixAr || "";
  }

  function rowHTML(row, index, numbered) {
    const detail = row.detail ? `<small dir="ltr">${ctx.esc(row.detail)}</small>` : "";
    const fix = fixOf(row) ? `<span class="site-test-do">${ctx.esc(fixOf(row))}</span>` : "";
    const num = numbered ? `<span class="site-test-n">${index + 1}.</span> ` : "";
    return `<div class="site-test-row is-${row.status}">${num}<strong>${ctx.esc(labelOf(row))}</strong>${detail}${fix}</div>`;
  }

  function groupHTML(title, rows, numbered) {
    if (!rows.length) return "";
    const items = rows.map((row, index) => rowHTML(row, index, numbered)).join("");
    return `<section class="site-test-group"><h4>${ctx.esc(title)} (${rows.length})</h4>${items}</section>`;
  }

  function verdictCopy(verdict) {
    if (verdict === "ready") return ctx.dt("جاهز — كل بند ثبت بدليل", "Prêt — chaque point a une preuve");
    if (verdict === "lying") return ctx.dt("في أشياء تظهر جاهزة وهي متعطلة", "Des choses ont l’air OK mais non");
    return ctx.dt("في أعطال لازم تتصلح قبل ما يشتري زبون", "Des pannes à corriger avant un achat");
  }

  function reportHTML(model) {
    return `
      <div class="site-test-sum">
        <div class="site-test-stat fail"><small>${ctx.dt("لا يعمل", "Cassé")}</small><strong>${model.fail.length}</strong></div>
        <div class="site-test-stat lie"><small>${ctx.dt("يظهر شغال", "Semble OK")}</small><strong>${model.lie.length}</strong></div>
        <div class="site-test-stat pass"><small>${ctx.dt("ثبت بالدليل", "Prouvé")}</small><strong>${model.pass.length}</strong></div>
      </div>
      <p class="site-test-verdict is-${model.verdict}">${ctx.esc(verdictCopy(model.verdict))}</p>
      <p class="form-note">${ctx.dt("يمشي مسار زبون ثم تاجر: لا ينشر ولا يرسل طلبات. ما يمرّر بند بلا دليل (حالة أو جلب أو محاكاة).", "Parcours client puis marchand. Lecture seule. Rien n’est marqué OK sans preuve.")}</p>
      ${groupHTML(ctx.dt("يجب إصلاحه — بالترتيب", "À corriger — dans l’ordre"), model.fix, true)}
      <details class="site-test-ok"${model.fix.length ? "" : " open"}>
        <summary>${ctx.esc(ctx.dt(`تم التحقق (${model.pass.length})`, `Vérifié (${model.pass.length})`))}</summary>
        ${groupHTML(ctx.dt("ثبت بالدليل", "Prouvé"), model.pass, false)}
      </details>`;
  }

  async function runAll() {
    const since = Date.now();
    const state = ctx.model || {};
    const handle = shopperHandle(state);
    const extras = { remote: Boolean(ctx.R.remote), sessionMode: ctx.session?.mode || "" };
    const views = probeViews();
    const findings = [
      ...inspectState(state, extras),
      ...views.rows,
      ...probeActions(views.html),
      ...probeCheckoutEngine(),
      ...(await probePages(handle)),
      ...(await probeFiles([...SHELLS, ...collectAssetUrls(state)])),
      ...(await probeRemote()),
      ...probeErrors(since)
    ];
    const rank = { fail: 0, lie: 1, pass: 2 };
    findings.sort((a, b) => rank[a.status] - rank[b.status] || a.id.localeCompare(b.id));
    return reportModel(findings);
  }

  async function runSiteTest() {
    if (ctx.siteTestRunning) return;
    ctx.siteTestRunning = true;
    const footer = `<button type="button" class="btn btn-soft" data-action="copy-site-test">${ctx.dt("نسخ التقرير", "Copier le rapport")}</button><button type="button" class="btn btn-primary" data-action="close-modal">${ctx.dt("إغلاق", "Fermer")}</button>`;
    ctx.openModal(
      ctx.dt("Test", "Test"),
      `<p class="site-test-wait">${ctx.dt("يمشي مسار الزبون والصفحات والقواعد…", "Parcours client, pages et règles…")}</p>`,
      { wide: true, footer }
    );
    try {
      const model = await runAll();
      ctx.siteTestReport = reportText(model, labelOf, fixOf);
      const body = ctx.modalRoot.querySelector(".dash-modal-body");
      const html = reportHTML(model);
      if (body) body.innerHTML = html;
      else ctx.openModal(ctx.dt("Test", "Test"), html, { wide: true, footer });
    } catch (error) {
      ctx.siteTestReport = String(error?.message || error);
      const body = ctx.modalRoot.querySelector(".dash-modal-body");
      const html = `<p class="site-test-row is-fail"><strong>${ctx.esc(ctx.siteTestReport)}</strong></p>`;
      if (body) body.innerHTML = html;
      ctx.toast(ctx.dt("فشل تشغيل Test", "Échec du Test"), "error");
    } finally {
      ctx.siteTestRunning = false;
    }
  }

  async function copySiteTestReport(node) {
    const text = ctx.siteTestReport || "";
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.className = "site-test-clip";
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    if (node) node.textContent = ctx.dt("تم النسخ", "Copié");
    ctx.toast(ctx.dt("تم نسخ التقرير", "Rapport copié"), "good");
  }
}
