import test from "node:test";
import assert from "node:assert/strict";
import {
  applyPagePlacement,
  customLinks,
  dedupePagePlacements,
  hrefInUse,
  isPageLink,
  pagePlacement,
  removePagePlacements,
  saveCustomLink
} from "../assets/js/domain/page-links.js";

const bi = (ar, fr = ar) => ({ ar, fr });

function sampleSettings() {
  return {
    navigation: [
      {
        id: "anniversary",
        label: bi("عروض"),
        href: "collection.html?handle=special-offers",
        flame: true,
        visible: true,
        sub: []
      },
      { id: "help", label: bi("تواصل", "Contact"), href: "page.html?slug=contact", visible: true, sub: [] }
    ],
    footerColumns: [
      {
        title: bi("من نحن", "À propos"),
        links: [
          { label: bi("من نحن", "À propos"), href: "page.html?slug=about-us" },
          { label: bi("تسوق الآن", "Boutique"), href: "collection.html?handle=all" }
        ]
      },
      { title: bi("معلومات", "Informations"), links: [{ label: bi("مركز المساعدة"), href: "page.html?slug=help" }] }
    ]
  };
}

const menuEntries = (settings, slug) => settings.navigation.filter((item) => item.href === `page.html?slug=${slug}`);
const footerEntries = (settings, slug) =>
  settings.footerColumns.flatMap((column, columnIndex) =>
    column.links.filter((link) => link.href === `page.html?slug=${slug}`).map(() => columnIndex)
  );

test("a page is read as menu/footer placement from the existing links", () => {
  const settings = sampleSettings();
  assert.deepEqual(pagePlacement(settings, "contact"), { menu: true, footerColumn: -1 });
  assert.deepEqual(pagePlacement(settings, "about-us"), { menu: false, footerColumn: 0 });
  assert.deepEqual(pagePlacement(settings, "terms"), { menu: false, footerColumn: -1 });
});

test("saving a page places it once in the menu and once in the footer, even when saved repeatedly", () => {
  const settings = sampleSettings();
  const choice = { slug: "terms", title: bi("الشروط", "Conditions"), menu: true, footerColumn: 1 };
  applyPagePlacement(settings, choice);
  applyPagePlacement(settings, choice);
  assert.equal(menuEntries(settings, "terms").length, 1);
  assert.deepEqual(footerEntries(settings, "terms"), [1]);
  assert.equal(menuEntries(settings, "terms")[0].label.ar, "الشروط");
});

test("turning the menu off keeps the entry hidden, so turning it back on restores the same entry", () => {
  const settings = sampleSettings();
  applyPagePlacement(settings, { slug: "contact", title: bi("تواصل", "Contact"), menu: true, footerColumn: -1 });
  const before = menuEntries(settings, "contact")[0];
  applyPagePlacement(settings, { slug: "contact", title: bi("تواصل", "Contact"), menu: false, footerColumn: -1 });
  assert.equal(menuEntries(settings, "contact").length, 1);
  assert.equal(menuEntries(settings, "contact")[0].visible, false);
  applyPagePlacement(settings, { slug: "contact", title: bi("تواصل", "Contact"), menu: true, footerColumn: -1 });
  assert.equal(menuEntries(settings, "contact")[0].id, before.id);
  assert.equal(menuEntries(settings, "contact")[0].visible, true);
});

test("moving a page to another footer column removes it from the old one", () => {
  const settings = sampleSettings();
  applyPagePlacement(settings, { slug: "about-us", title: bi("من نحن"), menu: false, footerColumn: 1 });
  assert.deepEqual(footerEntries(settings, "about-us"), [1]);
  applyPagePlacement(settings, { slug: "about-us", title: bi("من نحن"), menu: false, footerColumn: -1 });
  assert.deepEqual(footerEntries(settings, "about-us"), []);
});

test("a customised menu label survives a page save, but a label that still matches the title follows it", () => {
  const settings = sampleSettings();
  applyPagePlacement(settings, {
    slug: "contact",
    previousTitle: bi("اتصل بنا", "Nous contacter"),
    title: bi("تواصل معنا", "Contactez-nous"),
    menu: true,
    footerColumn: -1
  });
  assert.equal(menuEntries(settings, "contact")[0].label.ar, "تواصل");

  applyPagePlacement(settings, {
    slug: "contact",
    previousTitle: bi("تواصل", "Contact"),
    title: bi("تواصل معنا", "Contactez-nous"),
    menu: true,
    footerColumn: -1
  });
  assert.equal(menuEntries(settings, "contact")[0].label.ar, "تواصل معنا");
});

test("renaming a slug re-points existing menu and footer links without duplicating them", () => {
  const settings = sampleSettings();
  applyPagePlacement(settings, {
    slug: "help-center",
    previousSlug: "help",
    title: bi("مركز المساعدة"),
    menu: false,
    footerColumn: 1
  });
  assert.equal(menuEntries(settings, "help").length, 0);
  assert.deepEqual(footerEntries(settings, "help-center"), [1]);
  assert.equal(settings.footerColumns[1].links.length, 1);
});

test("existing duplicates are cleaned up on save, and the first entry is kept", () => {
  const settings = sampleSettings();
  settings.navigation.push({ id: "dup", label: bi("تواصل"), href: "page.html?slug=contact", visible: true, sub: [] });
  settings.footerColumns[0].links.push({ label: bi("من نحن"), href: "page.html?slug=about-us" });
  dedupePagePlacements(settings);
  assert.equal(menuEntries(settings, "contact").length, 1);
  assert.equal(menuEntries(settings, "contact")[0].id, "help");
  assert.deepEqual(footerEntries(settings, "about-us"), [0]);
});

test("saving one page never touches unrelated links and their data", () => {
  const settings = sampleSettings();
  const untouched = JSON.stringify(settings.navigation[0]);
  applyPagePlacement(settings, { slug: "terms", title: bi("الشروط"), menu: true, footerColumn: 0 });
  assert.equal(JSON.stringify(settings.navigation[0]), untouched);
  assert.equal(settings.navigation.length, 3);
  assert.equal(settings.footerColumns[0].links.length, 3);
});

test("deleting a page removes its menu and footer links only", () => {
  const settings = sampleSettings();
  removePagePlacements(settings, "contact");
  removePagePlacements(settings, "about-us");
  assert.equal(menuEntries(settings, "contact").length, 0);
  assert.equal(settings.navigation.length, 1);
  assert.equal(settings.footerColumns[0].links.length, 1);
  assert.equal(settings.footerColumns[0].links[0].href, "collection.html?handle=all");
});

test("only non-page links are listed as custom links", () => {
  const { menu, footer } = customLinks(sampleSettings());
  assert.deepEqual(
    menu.map(({ item }) => item.id),
    ["anniversary"]
  );
  assert.deepEqual(
    footer.map(({ link }) => link.href),
    ["collection.html?handle=all"]
  );
  assert.equal(isPageLink("page.html?slug=help"), true);
  assert.equal(isPageLink("account.html"), false);
});

test("editing a custom link in place keeps its position, id, sub-menu and flag", () => {
  const settings = sampleSettings();
  settings.navigation[0].sub = [{ label: bi("S24"), href: "collection.html?handle=s24" }];
  saveCustomLink(settings, {
    origin: { kind: "menu", index: 0 },
    label: bi("عروض جديدة"),
    href: "collection.html?handle=new-offers",
    target: "menu"
  });
  assert.equal(settings.navigation[0].id, "anniversary");
  assert.equal(settings.navigation[0].flame, true);
  assert.equal(settings.navigation[0].sub.length, 1);
  assert.equal(settings.navigation[0].href, "collection.html?handle=new-offers");
});

test("moving a custom link to a footer column removes it from the menu first", () => {
  const settings = sampleSettings();
  saveCustomLink(settings, {
    origin: { kind: "menu", index: 0 },
    label: bi("عروض"),
    href: "collection.html?handle=special-offers",
    target: 1
  });
  assert.equal(settings.navigation.length, 1);
  assert.equal(settings.footerColumns[1].links.at(-1).href, "collection.html?handle=special-offers");
});

test("a new custom link is added to the chosen place and can not repeat an existing href", () => {
  const settings = sampleSettings();
  assert.equal(hrefInUse(settings, "collection.html?handle=all"), true);
  assert.equal(hrefInUse(settings, "collection.html?handle=laptops"), false);
  assert.equal(hrefInUse(settings, "collection.html?handle=all", { kind: "footer", column: 0, index: 1 }), false);
  saveCustomLink(settings, {
    origin: null,
    label: bi("حواسيب"),
    href: "collection.html?handle=laptops",
    target: "menu"
  });
  assert.equal(settings.navigation.at(-1).visible, true);
  assert.equal(settings.navigation.at(-1).href, "collection.html?handle=laptops");
});
