// @ts-check
/* dashboard.js → Pages and FAQ (blog removed in 1.17)
   Extracted mechanically from the former monolith; shared state lives on `ctx` (see dashboard.js). */

import {
  MENU_LIMIT,
  applyPagePlacement,
  customLinks,
  hrefInUse,
  isPageLink,
  otherVisibleMenuItems,
  pagePlacement,
  saveCustomLink
} from "../../domain/page-links.js";

/** @param {DashboardCtx} ctx */
export function install(ctx) {
  Object.assign(ctx, { viewPages, pageEditor, savePageEditor, faqEditor, linkEditor, saveLinkEditor });
  /** Menu / footer placement shown under each page in the list. */
  function placementChips(slug) {
    const place = pagePlacement(ctx.model.settings, slug);
    const columns = ctx.model.settings.footerColumns || [];
    const menu = place.menu
      ? `<span class="place-chip is-on">${ctx.icon("check")} ${ctx.dt("في القائمة", "Dans le menu")}</span>`
      : `<span class="place-chip">${ctx.dt("خارج القائمة", "Hors menu")}</span>`;
    const footer =
      place.footerColumn >= 0
        ? `<span class="place-chip is-on">${ctx.icon("check")} ${ctx.dt("التذييل", "Pied de page")}: ${ctx.esc(ctx.lng(columns[place.footerColumn]?.title) || String(place.footerColumn + 1))}</span>`
        : `<span class="place-chip">${ctx.dt("خارج التذييل", "Hors pied de page")}</span>`;
    return `<span class="place-chips">${menu}${footer}</span>`;
  }

  /** Links that are not pages (collections, account page): they keep their data and are edited here. */
  function linkRow(label, href, attrs, toggle = "") {
    return `<div class="list-row"><div class="grow"><strong>${ctx.esc(ctx.lng(label))}</strong><small class="handle">${ctx.esc(href)}</small></div>${toggle}<button class="btn btn-sm btn-soft" data-action="edit-link" ${attrs}>${ctx.icon("edit")}</button><button class="btn btn-sm btn-soft" data-action="delete-link" ${attrs}>${ctx.icon("trash")}</button></div>`;
  }

  function linksCard() {
    const settings = ctx.model.settings;
    const { menu, footer } = customLinks(settings);
    const menuRows = menu
      .map(({ item, index }) =>
        linkRow(
          item.label,
          item.href,
          `data-kind="menu" data-index="${index}"`,
          ctx.directToggle("", `settings.navigation.${index}.visible`, item.visible !== false)
        )
      )
      .join("");
    const columns = (settings.footerColumns || [])
      .map((column, columnIndex) => {
        const rows = footer
          .filter((entry) => entry.column === columnIndex)
          .map((entry) =>
            linkRow(
              entry.link.label,
              entry.link.href,
              `data-kind="footer" data-column="${columnIndex}" data-index="${entry.index}"`
            )
          )
          .join("");
        return `<div class="form-section links-column"><div class="form-grid">
          <div class="field"><label>${ctx.dt("عنوان العمود بالعربية", "Titre de la colonne (AR)")}</label><input data-path="settings.footerColumns.${columnIndex}.title.ar" value="${ctx.esc(column.title?.ar || "")}" dir="rtl"></div>
          <div class="field"><label>${ctx.dt("عنوان العمود بالفرنسية", "Titre de la colonne (FR)")}</label><input data-path="settings.footerColumns.${columnIndex}.title.fr" value="${ctx.esc(column.title?.fr || "")}" dir="ltr"></div>
        </div><div class="list-editor u-mt-10">${rows || `<div class="empty-dash">${ctx.dt("لا توجد روابط أخرى في هذا العمود. روابط الصفحات تُضبط من تعديل كل صفحة.", "Aucun autre lien dans cette colonne. Les liens de pages se règlent dans Modifier de chaque page.")}</div>`}</div>
        <button class="btn btn-soft btn-sm u-mt-10" data-action="add-link" data-target="${columnIndex}">${ctx.icon("plus")} ${ctx.dt("رابط في هذا العمود", "Lien dans cette colonne")}</button></div>`;
      })
      .join("");
    return `<article class="dash-card links-card"><div class="dash-card-head"><div><h3>${ctx.dt("روابط أخرى وأعمدة التذييل", "Autres liens et colonnes du pied de page")}</h3><p class="form-note">${ctx.dt("روابط المجموعات وصفحة الحساب ليست صفحات، لذلك تُدار هنا. روابط الصفحات تُدار من زر تعديل الصفحة.", "Les liens vers les collections et le compte ne sont pas des pages : ils se gèrent ici. Les liens de pages se gèrent avec le bouton Modifier de chaque page.")}</p></div></div>
      <div class="dash-card-body">
        <h4>${ctx.dt("قائمة المتجر (روابط أخرى)", "Menu (autres liens)")}</h4>
        <div class="list-editor">${menuRows || `<div class="empty-dash">${ctx.dt("لا توجد روابط أخرى في القائمة.", "Aucun autre lien dans le menu.")}</div>`}</div>
        <button class="btn btn-soft btn-sm u-mt-10" data-action="add-link" data-target="menu">${ctx.icon("plus")} ${ctx.dt("رابط في القائمة", "Lien dans le menu")}</button>
        <h4 class="u-mt-16">${ctx.dt("أعمدة التذييل", "Colonnes du pied de page")}</h4>
        ${columns || `<div class="empty-dash">${ctx.dt("لا توجد أعمدة في التذييل.", "Aucune colonne.")}</div>`}
        <button class="btn btn-soft btn-sm u-mt-10" data-action="add-footer-column">${ctx.icon("plus")} ${ctx.dt("إضافة عمود", "Ajouter une colonne")}</button>
      </div></article>`;
  }

  function viewPages() {
    return `
      <div class="dash-view-head"><div><h2>${ctx.dt("الصفحات", "Pages")}</h2><p>${ctx.dt("الصفحات الثابتة والأسئلة الشائعة.", "Pages statiques et FAQ.")}</p></div></div>
      <div class="dash-tabs"><button class="active" data-dash-tab="pages-static">${ctx.dt("الصفحات", "Pages")}</button><button data-dash-tab="pages-faq">${ctx.dt("الأسئلة الشائعة", "FAQ")}</button></div>
      <div class="dash-panel active" data-dash-panel="pages-static">
        <article class="dash-card"><div class="dash-card-head"><h3>${ctx.dt("الصفحات الثابتة", "Pages statiques")}</h3><button data-action="add-page">${ctx.icon("plus")} ${ctx.dt("صفحة جديدة", "Nouvelle page")}</button></div><div class="dash-card-body"><div class="list-editor">
          ${(ctx.model.pages || []).map((page, index) => `<div class="list-row"><div class="grow"><strong>${ctx.esc(ctx.lng(page.title))}</strong><small class="handle">${ctx.esc(page.slug)}</small>${placementChips(page.slug)}</div>${ctx.directToggle("", `pages.${index}.visible`, page.visible !== false)}<a class="btn btn-sm btn-soft" href="page.html?slug=${encodeURIComponent(page.slug)}" target="_blank" rel="noopener" title="${ctx.dt("معاينة", "Aperçu")}">${ctx.icon("external")}</a><button class="btn btn-sm btn-soft" data-action="edit-page" data-index="${index}">${ctx.icon("edit")}</button><button class="btn btn-sm btn-soft" data-action="delete-page" data-index="${index}">${ctx.icon("trash")}</button></div>`).join("")}
        </div></div></article>
        ${linksCard()}
      </div>
      <div class="dash-panel" data-dash-panel="pages-faq">
        <article class="dash-card"><div class="dash-card-head"><h3>${ctx.dt("الأسئلة الشائعة", "FAQ")}</h3><button data-action="add-faq">${ctx.icon("plus")} ${ctx.dt("سؤال جديد", "Nouvelle question")}</button></div><div class="dash-card-body"><div class="list-editor">
          ${(ctx.model.faqs || []).map((faq, index) => `<div class="list-row"><div class="grow"><strong>${ctx.esc(ctx.lng(faq.q))}</strong><small>${ctx.esc(ctx.lng(faq.a)).slice(0, 90)}</small></div><button class="btn btn-sm btn-soft" data-action="edit-faq" data-index="${index}">${ctx.icon("edit")}</button><button class="btn btn-sm btn-soft" data-action="delete-faq" data-index="${index}">${ctx.icon("trash")}</button></div>`).join("")}
        </div></div></article>
      </div>`;
  }

  ctx.pendingPageIndex = null;
  function pageEditor(index) {
    const isNew = index == null;
    const buffer = isNew
      ? {
          slug: `page-${Date.now().toString(36)}`,
          title: { ar: "", fr: "" },
          body: { ar: "", fr: "" },
          visible: true,
          seoTitle: { ar: "", fr: "" },
          seoDescription: { ar: "", fr: "" }
        }
      : ctx.clone(ctx.model.pages[index]);
    // Menu/footer placement is kept on the editor buffer only; it is written to settings on save.
    const place = pagePlacement(ctx.model.settings, buffer.slug);
    buffer.placement = { menu: place.menu, footerColumn: place.footerColumn };
    ctx.editBuffer = buffer;
    ctx.pendingPageIndex = isNew ? null : index;
    ctx.openModal(
      isNew ? ctx.dt("صفحة جديدة", "Nouvelle page") : ctx.lng(buffer.title),
      `
      <div class="form-grid">
        ${ctx.editBi(ctx.dt("العنوان", "Titre"), "title", buffer.title)}
        <div class="field"><label>${ctx.dt("الرابط", "Slug")}</label><input data-edit-path="slug" value="${ctx.esc(buffer.slug)}" dir="ltr"></div>
        ${ctx.editBi(ctx.dt("محتوى الصفحة", "Contenu"), "body", buffer.body, { type: "textarea", rows: 12 })}
        ${ctx.editBi(ctx.dt("عنوان SEO", "Titre SEO"), "seoTitle", buffer.seoTitle)}
        ${ctx.editBi(ctx.dt("وصف SEO", "Description SEO"), "seoDescription", buffer.seoDescription, { type: "textarea", rows: 2 })}
        <p class="form-note span-2">${ctx.dt("الرابط يستخدم حروفًا إنجليزية صغيرة وأرقامًا وشرطات فقط. يظهر المحتوى في المتجر مباشرة بعد النشر.", "Le slug utilise des minuscules, chiffres et tirets. Le contenu apparaît après publication.")}</p>
        ${ctx.editToggle(ctx.dt("ظاهرة", "Visible"), "visible", buffer.visible !== false)}
        <div class="form-section span-2 page-placement-form"><h4>${ctx.dt("أين تظهر هذه الصفحة في المتجر؟", "Où cette page apparaît-elle ?")}</h4>
          ${ctx.editToggle(ctx.dt("إظهار في قائمة المتجر", "Afficher dans le menu"), "placement.menu", buffer.placement.menu)}
          ${
            otherVisibleMenuItems(ctx.model.settings, buffer.slug) >= MENU_LIMIT
              ? `<p class="form-note menu-full-note">${ctx.dt(`القائمة تعرض ${MENU_LIMIT} روابط فقط، وهي ممتلئة الآن. لتظهر هذه الصفحة في القائمة، أوقف رابطًا آخر من قسم «روابط أخرى» أو من قسم الصفحات.`, `Le menu affiche ${MENU_LIMIT} liens au maximum et il est plein. Pour afficher cette page, désactivez un autre lien.`)}</p>`
              : ""
          }
          <div class="field"><label>${ctx.dt("عمود في التذييل", "Colonne du pied de page")}</label>
            <select data-edit-path="placement.footerColumn" data-type="number">
              <option value="-1" ${buffer.placement.footerColumn < 0 ? "selected" : ""}>${ctx.dt("لا تظهر في التذييل", "Pas dans le pied de page")}</option>
              ${(ctx.model.settings.footerColumns || []).map((column, i) => `<option value="${i}" ${buffer.placement.footerColumn === i ? "selected" : ""}>${ctx.esc(ctx.lng(column.title) || `${ctx.dt("عمود", "Colonne")} ${i + 1}`)}</option>`).join("")}
            </select>
          </div>
          <p class="form-note">${ctx.dt("الرابط يظهر مرة واحدة فقط في كل مكان. تغيير الإعداد هنا هو المكان الوحيد لذلك.", "Le lien apparaît une seule fois par emplacement. Ce réglage est le seul endroit pour le modifier.")}</p>
        </div>
      </div>`,
      {
        footer: `<button class="btn btn-soft btn-sm" data-action="close-modal">${ctx.dt("إلغاء", "Annuler")}</button><button class="btn btn-primary btn-sm" data-action="save-page" data-index="${isNew ? "" : index}">${ctx.dt("حفظ", "Enregistrer")}</button>`
      }
    );
  }

  /** Returns an error message for the page editor buffer, or "" when it can be saved. */
  function pageDraftError(slug) {
    const page = ctx.editBuffer;
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 80)
      return ctx.dt(
        "الرابط: حروف إنجليزية صغيرة وأرقام وشرطات فقط",
        "Slug : minuscules, chiffres et tirets uniquement"
      );
    const duplicate = (ctx.model.pages || []).some(
      (other, index) => other.slug === slug && index !== ctx.pendingPageIndex
    );
    if (duplicate) return ctx.dt("هذا الرابط مستخدم لصفحة أخرى", "Ce slug est déjà utilisé");
    if (!String(page.title?.ar || page.title?.fr || "").trim())
      return ctx.dt("عنوان الصفحة مطلوب", "Le titre est requis");
    return "";
  }

  /** Writes the page and its menu/footer placement, both from the same editor. */
  function storePage(page, placement) {
    const slug = page.slug;
    const previous = ctx.pendingPageIndex == null ? null : ctx.model.pages[ctx.pendingPageIndex];
    if (ctx.pendingPageIndex == null) ctx.model.pages.push(page);
    else ctx.model.pages[ctx.pendingPageIndex] = page;
    applyPagePlacement(ctx.model.settings, {
      slug,
      previousSlug: previous?.slug,
      previousTitle: previous?.title,
      title: page.title,
      menu: Boolean(placement.menu),
      footerColumn: Number(placement.footerColumn ?? -1)
    });
  }

  function savePageEditor() {
    if (!ctx.editBuffer) return;
    const slug = String(ctx.editBuffer.slug || "")
      .trim()
      .toLowerCase();
    const error = pageDraftError(slug);
    if (error) return ctx.toast(error, "error");
    ctx.editBuffer.slug = slug;
    ctx.editBuffer.seoTitle = ctx.editBuffer.seoTitle || ctx.editBuffer.title;
    const placement = ctx.editBuffer.placement || { menu: false, footerColumn: -1 };
    const page = { ...ctx.editBuffer };
    delete page.placement;
    storePage(page, placement);
    ctx.saveDraftNow();
    ctx.closeModal();
    ctx.renderRoute();
    ctx.toast(
      ctx.dt(
        "تم حفظ الصفحة في المسودة. انشر لتظهر للزوار.",
        "Page enregistrée en brouillon. Publiez pour la rendre visible."
      ),
      "good"
    );
  }

  /** The stored link behind an origin (null for a new link). */
  function linkAt(settings, origin) {
    if (!origin) return null;
    if (origin.kind === "menu") return settings.navigation[origin.index];
    return settings.footerColumns[origin.column]?.links?.[origin.index];
  }

  /** Editor for a link that is not a page. origin: null for a new link, else where it is stored now. */
  function linkEditor(origin, presetTarget = "menu") {
    const settings = ctx.model.settings;
    const isNew = !origin;
    const current = linkAt(settings, origin);
    const buffer = {
      label: ctx.clone(current?.label || { ar: "", fr: "" }),
      href: current?.href || "collection.html?handle=all",
      target: origin?.kind === "footer" ? String(origin.column) : String(presetTarget)
    };
    ctx.editBuffer = buffer;
    ctx.editorKind = "link";
    ctx.pendingLinkOrigin = origin || null;
    const columns = settings.footerColumns || [];
    ctx.openModal(
      isNew ? ctx.dt("رابط جديد", "Nouveau lien") : ctx.lng(buffer.label),
      `
      <div class="form-grid">
        ${ctx.editBi(ctx.dt("الاسم", "Nom"), "label", buffer.label)}
        ${ctx.editInput(ctx.dt("الرابط", "Lien"), "href", { value: buffer.href, help: ctx.dt("مثال: collection.html?handle=phones أو account.html", "Ex. : collection.html?handle=phones ou account.html") })}
        <div class="field span-2"><label>${ctx.dt("أين يظهر الرابط؟", "Où afficher le lien ?")}</label>
          <select data-edit-path="target">
            <option value="menu" ${buffer.target === "menu" ? "selected" : ""}>${ctx.dt("قائمة المتجر", "Menu")}</option>
            ${columns.map((column, i) => `<option value="${i}" ${buffer.target === String(i) ? "selected" : ""}>${ctx.dt("التذييل", "Pied de page")}: ${ctx.esc(ctx.lng(column.title) || String(i + 1))}</option>`).join("")}
          </select>
        </div>
        <p class="form-note span-2">${ctx.dt("روابط الصفحات لا تُضاف هنا. استخدم زر تعديل الصفحة في قسم الصفحات.", "Les liens de pages ne s’ajoutent pas ici. Utilisez Modifier sur la page.")}</p>
      </div>`,
      { footer: ctx.editorFooter(!isNew, "delete-link-buffer") }
    );
  }

  function saveLinkEditor() {
    const buffer = ctx.editBuffer;
    if (!buffer) return;
    const settings = ctx.model.settings;
    const origin = ctx.pendingLinkOrigin || null;
    const label = buffer.label || {};
    const href = String(buffer.href || "").trim();
    if (!String(label.ar || label.fr || "").trim())
      return ctx.toast(ctx.dt("اسم الرابط مطلوب", "Le nom est requis"), "error");
    if (!href) return ctx.toast(ctx.dt("الرابط مطلوب", "Le lien est requis"), "error");
    if (isPageLink(href))
      return ctx.toast(
        ctx.dt(
          "هذا رابط صفحة. أضفه من قسم الصفحات بزر تعديل الصفحة.",
          "Ceci est un lien de page. Utilisez Modifier sur la page."
        ),
        "error"
      );
    if (hrefInUse(settings, href, origin))
      return ctx.toast(
        ctx.dt("هذا الرابط موجود بالفعل في القائمة أو التذييل", "Ce lien existe déjà dans le menu ou le pied de page"),
        "error"
      );
    const target = buffer.target === "menu" ? "menu" : Number(buffer.target);
    saveCustomLink(settings, { origin, label, href, target });
    ctx.saveDraftNow();
    ctx.closeModal();
    ctx.renderRoute();
    ctx.toast(ctx.dt("تم حفظ الرابط", "Lien enregistré"), "good");
  }

  function faqEditor(index) {
    const isNew = index == null;
    const buffer = isNew
      ? { id: `faq-${Date.now().toString(36)}`, q: { ar: "", fr: "" }, a: { ar: "", fr: "" } }
      : ctx.clone(ctx.model.faqs[index]);
    ctx.editBuffer = buffer;
    ctx.openModal(
      isNew ? ctx.dt("سؤال جديد", "Nouvelle question") : ctx.lng(buffer.q),
      `
      <div class="dash-form">${ctx.editBi(ctx.dt("السؤال", "Question"), "q", buffer.q)}${ctx.editBi(ctx.dt("الجواب", "Réponse"), "a", buffer.a, { type: "textarea", rows: 4 })}</div>`,
      {
        footer: `<button class="btn btn-soft btn-sm" data-action="close-modal">${ctx.dt("إلغاء", "Annuler")}</button><button class="btn btn-primary btn-sm" data-action="save-faq" data-index="${isNew ? "" : index}">${ctx.dt("حفظ", "Enregistrer")}</button>`
      }
    );
  }
}
