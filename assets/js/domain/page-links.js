// @ts-check
/* Menu and footer links that point at store pages.

   The menu (settings.navigation) and the footer (settings.footerColumns) store plain links. A link that points
   at a page is written ONLY by the page editor (applyPagePlacement), so a page has at most one menu entry and at
   most one footer entry, and its title is the label. Links to collections or other pages are "custom links" and
   are managed on the same screen. Pure functions: no DOM, no storage. */

const PAGE_LINK = /^page\.html\?slug=([a-z0-9-]+)/;

/** The storefront header shows this many menu items at most (the rest are not displayed). */
export const MENU_LIMIT = 5;

/** @param {unknown} value */
const clone = (value) => JSON.parse(JSON.stringify(value ?? null));

/** @param {string} slug */
export function pageHref(slug) {
  return `page.html?slug=${slug}`;
}

/** @param {unknown} href @returns {string | null} */
export function pageSlugOf(href) {
  const match = PAGE_LINK.exec(String(href || "").trim());
  return match ? match[1] : null;
}

/** True when the link points at a store page (those are managed from the page editor only). @param {unknown} href */
export function isPageLink(href) {
  return pageSlugOf(href) !== null;
}

/**
 * Where a page is shown: in the menu (visible entry) and in which footer column (-1 = none).
 * @param {any} settings
 * @param {string} slug
 */
export function pagePlacement(settings, slug) {
  const navigation = settings.navigation || [];
  const columns = settings.footerColumns || [];
  return {
    menu: navigation.some((item) => pageSlugOf(item.href) === slug && item.visible !== false),
    footerColumn: columns.findIndex((column) => (column.links || []).some((link) => pageSlugOf(link.href) === slug))
  };
}

/** Points every menu/footer link from one slug to another (used when a page slug changes). @param {any} settings */
function renameHrefs(settings, from, to) {
  for (const item of settings.navigation || []) {
    if (pageSlugOf(item.href) === from) item.href = pageHref(to);
  }
  for (const column of settings.footerColumns || []) {
    for (const link of column.links || []) {
      if (pageSlugOf(link.href) === from) link.href = pageHref(to);
    }
  }
}

/**
 * Keeps the first menu entry for a slug (in place) and drops the rest, so a page can never appear twice.
 * @param {any} settings @param {string} slug
 */
function dedupeMenu(settings, slug) {
  const entries = (settings.navigation || []).filter((item) => pageSlugOf(item.href) === slug);
  if (entries.length < 2) return;
  const extra = new Set(entries.slice(1));
  settings.navigation = settings.navigation.filter((item) => !extra.has(item));
}

/** Same bilingual text (both languages). @param {any} a @param {any} b */
function sameText(a, b) {
  return String(a?.ar || "") === String(b?.ar || "") && String(a?.fr || "") === String(b?.fr || "");
}

/**
 * A menu/footer label follows the page title only while it still equals the previous title, so a label the
 * owner customised in the menu is never overwritten by a page save.
 * @param {any} label @param {any} title @param {any} previousTitle
 */
function nextLabel(label, title, previousTitle) {
  return !label || !previousTitle || sameText(label, previousTitle) ? clone(title) : label;
}

/**
 * Sets the menu entry for a page: it keeps one entry, shown or hidden. A hidden entry is kept (not deleted),
 * so turning the menu back on restores the same entry.
 * @param {any} settings @param {string} slug @param {any} title @param {boolean} menu @param {any} previousTitle
 */
function placeInMenu(settings, slug, title, menu, previousTitle) {
  settings.navigation = settings.navigation || [];
  dedupeMenu(settings, slug);
  const entry = settings.navigation.find((item) => pageSlugOf(item.href) === slug);
  if (entry) {
    entry.label = nextLabel(entry.label, title, previousTitle);
    entry.href = pageHref(slug);
    entry.visible = menu;
    return;
  }
  if (menu) {
    const id = `page-${slug}`;
    const taken = settings.navigation.some((item) => item.id === id);
    settings.navigation.push({
      id: taken ? `${id}-${Date.now().toString(36)}` : id,
      label: clone(title),
      href: pageHref(slug),
      visible: true,
      sub: []
    });
  }
}

/**
 * Sets the footer entry for a page: exactly one link, in the chosen column (or none).
 * @param {any} settings @param {string} slug @param {any} title @param {number} footerColumn @param {any} previousTitle
 */
function placeInFooter(settings, slug, title, footerColumn, previousTitle) {
  const columns = settings.footerColumns || [];
  let placed = false;
  columns.forEach((column, columnIndex) => {
    column.links = (column.links || []).filter((link) => {
      if (pageSlugOf(link.href) !== slug) return true;
      if (columnIndex === footerColumn && !placed) {
        placed = true;
        link.label = nextLabel(link.label, title, previousTitle);
        link.href = pageHref(slug);
        return true;
      }
      return false;
    });
  });
  const target = columns[footerColumn];
  if (!placed && target) {
    target.links = [...(target.links || []), { label: clone(title), href: pageHref(slug) }];
  }
}

/**
 * Applies the page editor's choices to the menu and footer. Mutates and returns `settings`.
 * @param {any} settings
 * @param {{ slug: string, previousSlug?: string, title: any, previousTitle?: any, menu: boolean, footerColumn: number }} choice
 */
export function applyPagePlacement(settings, choice) {
  const { slug, title, menu, footerColumn, previousTitle } = choice;
  const previous = choice.previousSlug || slug;
  if (previous !== slug) renameHrefs(settings, previous, slug);
  placeInMenu(settings, slug, title, menu, previousTitle);
  placeInFooter(settings, slug, title, footerColumn, previousTitle);
  return dedupePagePlacements(settings);
}

/**
 * Removes every menu and footer link for a page (used when the page is deleted, so no dead link remains).
 * @param {any} settings @param {string} slug
 */
export function removePagePlacements(settings, slug) {
  settings.navigation = (settings.navigation || []).filter((item) => pageSlugOf(item.href) !== slug);
  for (const column of settings.footerColumns || []) {
    column.links = (column.links || []).filter((link) => pageSlugOf(link.href) !== slug);
  }
  return settings;
}

/**
 * Makes sure each page has at most one menu entry and one footer link (keeps the first of each).
 * @param {any} settings
 */
export function dedupePagePlacements(settings) {
  const seenMenu = new Set();
  settings.navigation = (settings.navigation || []).filter((item) => {
    const slug = pageSlugOf(item.href);
    if (!slug) return true;
    if (seenMenu.has(slug)) return false;
    seenMenu.add(slug);
    return true;
  });
  const seenFooter = new Set();
  for (const column of settings.footerColumns || []) {
    column.links = (column.links || []).filter((link) => {
      const slug = pageSlugOf(link.href);
      if (!slug) return true;
      if (seenFooter.has(slug)) return false;
      seenFooter.add(slug);
      return true;
    });
  }
  return settings;
}

/**
 * Links that are not pages (collections, account, external). They keep their data and are edited on the pages screen.
 * @param {any} settings
 */
export function customLinks(settings) {
  const menu = (settings.navigation || [])
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => pageSlugOf(item.href) === null);
  const footer = [];
  (settings.footerColumns || []).forEach((column, columnIndex) => {
    (column.links || []).forEach((link, index) => {
      if (pageSlugOf(link.href) === null) footer.push({ column: columnIndex, index, link });
    });
  });
  return { menu, footer };
}

/** Updates a link in place, in the list it already belongs to. @param {any} settings @param {any} origin @param {any} label @param {string} href */
function updateInPlace(settings, origin, label, href) {
  const entry =
    origin.kind === "menu"
      ? settings.navigation[origin.index]
      : settings.footerColumns[origin.column]?.links?.[origin.index];
  if (entry) Object.assign(entry, { label: clone(label), href });
  return settings;
}

/** Adds a link to the end of the menu or one footer column; a removed menu entry keeps its id, visibility, sub-menu and flag. */
function appendLink(settings, kept, label, href, target) {
  if (target === "menu") {
    settings.navigation = settings.navigation || [];
    const entry = {
      id: kept?.id || `link-${Date.now().toString(36)}`,
      label: clone(label),
      href,
      visible: kept ? kept.visible !== false : true,
      sub: kept?.sub || []
    };
    if (kept?.flame) entry.flame = true;
    settings.navigation.push(entry);
  } else {
    const column = (settings.footerColumns || [])[target];
    if (column) column.links = [...(column.links || []), { label: clone(label), href }];
  }
  return settings;
}

/**
 * Saves a custom link. It lives in exactly one place: the menu, or one footer column.
 * Editing in the same list updates the entry in place (keeps its position, id, sub-menu and flag);
 * moving it to another list removes it from the old one first.
 * @param {any} settings
 * @param {{ origin: null | { kind: "menu", index: number } | { kind: "footer", column: number, index: number }, label: any, href: string, target: "menu" | number }} choice
 */
export function saveCustomLink(settings, choice) {
  const { origin, label, href, target } = choice;
  const sameList =
    origin && ((origin.kind === "menu" && target === "menu") || (origin.kind === "footer" && origin.column === target));
  if (sameList) return updateInPlace(settings, origin, label, href);
  const kept = origin ? removeCustomLink(settings, origin) : null;
  return appendLink(settings, kept, label, href, target);
}

/**
 * Removes a custom link from its list and returns the removed menu entry (if any), so an edit can keep its data.
 * @param {any} settings
 * @param {{ kind: "menu", index: number } | { kind: "footer", column: number, index: number }} origin
 */
export function removeCustomLink(settings, origin) {
  if (origin.kind === "menu") {
    const [removed] = (settings.navigation || []).splice(origin.index, 1);
    return removed || null;
  }
  const column = (settings.footerColumns || [])[origin.column];
  if (column) column.links.splice(origin.index, 1);
  return null;
}

/**
 * True when another menu or footer entry already uses this href (an edit may keep its own href).
 * @param {any} settings @param {string} href @param {null | { kind: "menu", index: number } | { kind: "footer", column: number, index: number }} [origin]
 */
export function hrefInUse(settings, href, origin = null) {
  const wanted = String(href || "").trim();
  const menu = (settings.navigation || []).some(
    (item, index) => !(origin?.kind === "menu" && origin.index === index) && String(item.href || "").trim() === wanted
  );
  if (menu) return true;
  return (settings.footerColumns || []).some((column, columnIndex) =>
    (column.links || []).some(
      (link, index) =>
        !(origin?.kind === "footer" && origin.column === columnIndex && origin.index === index) &&
        String(link.href || "").trim() === wanted
    )
  );
}

/**
 * Visible menu items other than this page's own entry. When it reaches MENU_LIMIT, a newly shown page would not appear.
 * @param {any} settings @param {string} slug
 */
export function otherVisibleMenuItems(settings, slug) {
  return (settings.navigation || []).filter((item) => item.visible !== false && pageSlugOf(item.href) !== slug).length;
}
