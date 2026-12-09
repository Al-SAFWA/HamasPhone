import test from "node:test";
import assert from "node:assert/strict";
import { install as installContent } from "../assets/js/ui/dashboard/09-content-nav.js";
import { install as installPages } from "../assets/js/ui/dashboard/13-pages.js";

const bi = (ar, fr = ar) => ({ ar, fr });

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function pagesContext() {
  const ctx = {
    dt: (ar) => ar,
    esc: escapeHtml,
    icon: () => '<svg aria-hidden="true"></svg>',
    lng: (value) => (typeof value === "string" ? value : value?.ar || ""),
    clone: (value) => JSON.parse(JSON.stringify(value)),
    directToggle: (label, path, checked) =>
      `<label><input type="checkbox" data-path="${path}" data-type="bool" ${checked ? "checked" : ""}>${label}</label>`,
    editBi: (label, path) => `<input data-edit-path="${path}.ar"><input data-edit-path="${path}.fr">`,
    editInput: (label, path) => `<input data-edit-path="${path}">`,
    editToggle: (label, path, checked) =>
      `<input type="checkbox" data-edit-path="${path}" ${checked ? "checked" : ""}>`,
    editorFooter: (canDelete, deleteAction) => `<button data-action="${deleteAction}">delete</button>`,
    openModal: (title, body, options) => {
      ctx.modal = { title, body, options };
    },
    closeModal: () => {
      ctx.modal = null;
    },
    toast: (message, kind) => {
      ctx.toasts.push({ message, kind });
    },
    saveDraftNow: () => {
      ctx.saved = (ctx.saved || 0) + 1;
    },
    renderRoute: () => {},
    toasts: [],
    model: {
      pages: [
        {
          slug: "contact",
          title: bi("تواصل معنا", "Contact"),
          body: bi(""),
          visible: true,
          seoTitle: bi(""),
          seoDescription: bi("")
        },
        { slug: "terms", title: bi("الشروط"), body: bi(""), visible: true, seoTitle: bi(""), seoDescription: bi("") },
        { slug: "about-us", title: bi("من نحن"), body: bi(""), visible: true, seoTitle: bi(""), seoDescription: bi("") }
      ],
      faqs: [],
      settings: {
        navigation: [
          { id: "help", label: bi("تواصل", "Contact"), href: "page.html?slug=contact", visible: true, sub: [] },
          {
            id: "anniversary",
            label: bi("عروض"),
            href: "collection.html?handle=special-offers",
            visible: true,
            sub: []
          }
        ],
        footerColumns: [
          { title: bi("من نحن", "À propos"), links: [{ label: bi("من نحن"), href: "page.html?slug=about-us" }] },
          { title: bi("معلومات", "Informations"), links: [{ label: bi("حساب"), href: "account.html" }] }
        ],
        trustBar: [],
        siteSettings: {}
      }
    }
  };
  installPages(ctx);
  installContent(ctx);
  return ctx;
}

test("the content screen no longer has the menu and footer tabs; trust benefits stay", () => {
  const ctx = pagesContext();
  const html = ctx.trustTabHTML();
  assert.doesNotMatch(html, /data-dash-tab="content-nav"|data-dash-tab="content-footer"/);
  assert.doesNotMatch(html, /data-action="add-nav"|data-action="add-footer-column"|data-lines-path/);
  assert.match(html, /المزايا التي يراها الزبون/);
  assert.match(html, /تُدار من قسم الصفحات/);
});

test("the pages screen shows each page's menu and footer placement with its edit button", () => {
  const ctx = pagesContext();
  const html = ctx.viewPages();
  assert.match(html, /data-action="edit-page" data-index="0"/);
  assert.match(html, /في القائمة/);
  assert.match(html, /التذييل: من نحن/);
  assert.match(html, /خارج التذييل/);
});

test("the pages screen manages non-page links and footer titles in one place", () => {
  const ctx = pagesContext();
  const html = ctx.viewPages();
  assert.match(html, /روابط أخرى وأعمدة التذييل/);
  assert.match(html, /data-action="add-link" data-target="menu"/);
  assert.match(html, /data-action="edit-link" data-kind="menu" data-index="1"/);
  assert.match(html, /data-action="edit-link" data-kind="footer" data-column="1" data-index="0"/);
  assert.match(html, /data-path="settings\.footerColumns\.0\.title\.ar"/);
  assert.match(html, /data-action="add-footer-column"/);
  assert.doesNotMatch(
    html,
    /data-action="edit-link" data-kind="menu" data-index="0"/,
    "page links are not edited here"
  );
});

test("the page editor writes the menu and footer placement, and nothing extra is stored on the page", () => {
  const ctx = pagesContext();
  ctx.pageEditor(1);
  assert.deepEqual(ctx.editBuffer.placement, { menu: false, footerColumn: -1 });
  ctx.editBuffer.placement.menu = true;
  ctx.editBuffer.placement.footerColumn = 1;
  ctx.savePageEditor();
  const page = ctx.model.pages[1];
  assert.equal("placement" in page, false);
  const menu = ctx.model.settings.navigation.filter((item) => item.href === "page.html?slug=terms");
  assert.equal(menu.length, 1);
  assert.equal(menu[0].label.ar, "الشروط");
  assert.equal(
    ctx.model.settings.footerColumns[1].links.filter((link) => link.href === "page.html?slug=terms").length,
    1
  );
  assert.equal(ctx.saved, 1);
});

test("the page editor keeps an existing page's data and does not duplicate its links on a second save", () => {
  const ctx = pagesContext();
  ctx.pageEditor(0);
  ctx.editBuffer.placement.footerColumn = 1;
  ctx.savePageEditor();
  ctx.pageEditor(0);
  ctx.savePageEditor();
  const contactMenu = ctx.model.settings.navigation.filter((item) => item.href === "page.html?slug=contact");
  assert.equal(contactMenu.length, 1);
  assert.equal(contactMenu[0].label.ar, "تواصل");
  assert.equal(
    ctx.model.settings.footerColumns[1].links.filter((link) => link.href === "page.html?slug=contact").length,
    1
  );
  assert.equal(ctx.model.pages[0].title.ar, "تواصل معنا");
});

test("a custom link can not point at a page, so the page is not listed twice", () => {
  const ctx = pagesContext();
  ctx.linkEditor(null, "menu");
  ctx.editBuffer.label = bi("حواس");
  ctx.editBuffer.href = "page.html?slug=terms";
  const before = ctx.model.settings.navigation.length;
  ctx.saveLinkEditor();
  assert.equal(ctx.model.settings.navigation.length, before);
  assert.match(ctx.toasts.at(-1).message, /رابط صفحة/);
});

test("a custom link can not repeat an existing link, and a valid one is saved to the chosen place", () => {
  const ctx = pagesContext();
  ctx.linkEditor(null, "menu");
  ctx.editBuffer.label = bi("عروض");
  ctx.editBuffer.href = "collection.html?handle=special-offers";
  ctx.saveLinkEditor();
  assert.equal(ctx.model.settings.navigation.length, 2);
  assert.match(ctx.toasts.at(-1).message, /موجود بالفعل/);

  ctx.linkEditor(null, "1");
  ctx.editBuffer.label = bi("حواسيب");
  ctx.editBuffer.href = "collection.html?handle=laptops";
  ctx.saveLinkEditor();
  assert.equal(ctx.model.settings.footerColumns[1].links.at(-1).href, "collection.html?handle=laptops");
  assert.equal(ctx.model.settings.navigation.length, 2);
});
