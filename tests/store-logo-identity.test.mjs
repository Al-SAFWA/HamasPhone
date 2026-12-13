import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { install as installInfo } from "../assets/js/ui/dashboard/15b-store-info.js";
import { install as installAppearance } from "../assets/js/ui/dashboard/11-appearance.js";

const icon = "https://example.com/actual-logo.webp";
function context() {
  return {
    R: { isStoreOpen: () => true },
    dt: (a) => a,
    esc: (v) => String(v ?? ""),
    lng: (v) => (typeof v === "string" ? v : v?.ar || ""),
    icon: () => "",
    field: () => "",
    directToggle: () => "",
    directImageEditor: () => {
      throw Error("duplicated logo editor");
    },
    model: {
      settings: {
        storeName: { ar: "حماس فون", fr: "HamasPhone" },
        logo: "assets/img/brand-logo.svg",
        logoWhite: "assets/img/brand-logo-white.svg",
        favicon: icon,
        colors: {},
        channels: {},
        hours: [],
        siteSettings: {},
        navigation: [],
        social: []
      }
    }
  };
}
test("store info uses the actual favicon logo and has no duplicate logo editor", () => {
  const dom = new JSDOM();
  globalThis.window = dom.window;
  const ctx = context();
  installInfo(ctx);
  const html = ctx.viewStoreInfo();
  assert.match(html, /actual-logo\.webp/);
  assert.doesNotMatch(html, /brand-logo\.svg/);
  assert.doesNotMatch(html, /data-(?:path|upload-path)="settings\.logo"/);
  assert.match(html, /settings\.storeName\.fr/);
});
test("identity screen shows resolved logo while retaining the owner upload controls", () => {
  const ctx = context();
  installAppearance(ctx);
  const html = ctx.viewAppearance();
  assert.match(html, /actual-logo\.webp/);
  assert.doesNotMatch(html, /brand-logo(?:-white)?\.svg/);
  assert.match(html, /data-upload-path="settings\.logo"/);
});

test("upload updates all three identity previews immediately and retains editable logo", async () => {
  const { install } = await import("../assets/js/ui/dashboard/21-events-nav.js");
  const dom = new JSDOM(
    '<img data-preview-for="settings.logo"><img data-preview-for="settings.logoWhite"><img data-preview-for="settings.favicon"><input type="file" data-upload-path="settings.logo" data-upload-target="direct">',
    { url: "https://example.com" }
  );
  const previous = { document: globalThis.document, FileReader: globalThis.FileReader, Image: globalThis.Image };
  globalThis.document = dom.window.document;
  globalThis.FileReader = class {
    readAsDataURL() {
      this.result = "data:image/png;base64,AA==";
      this.onload();
    }
  };
  globalThis.Image = class {
    constructor() {
      this.width = 10;
      this.height = 10;
    }
    set src(_value) {
      this.onload();
    }
  };
  dom.window.HTMLCanvasElement.prototype.getContext = () => ({ drawImage() {} });
  dom.window.HTMLCanvasElement.prototype.toDataURL = () => "data:image/webp;base64,AA==";
  try {
    const ctx = {
      newOrdersCount: () => 0,
      dt: (a) => a,
      R: { remote: false },
      model: { settings: {} },
      setPath: (target, path, value) => {
        target.settings[path.split(".")[1]] = value;
      },
      saveDraftSoon: () => {},
      toast: () => {}
    };
    install(ctx);
    const input = document.querySelector("input");
    Object.defineProperty(input, "files", { value: [{ size: 100 }] });
    await ctx.handleUpload(input);
    for (const img of document.querySelectorAll("img"))
      assert.equal(img.getAttribute("src"), "data:image/webp;base64,AA==");
    assert.equal(ctx.model.settings.logo, ctx.model.settings.favicon);
  } finally {
    Object.assign(globalThis, previous);
    dom.window.close();
  }
});

test("browser tab icon follows the merchant identity and drops the old SVG MIME type", async () => {
  const { applyBrandFavicon } = await import("../assets/js/domain/brand-logo.js");
  const dom = new JSDOM('<head><link rel="icon" type="image/svg+xml" href="assets/img/favicon.svg"></head>');
  const el = dom.window.document.querySelector('link[rel="icon"]');
  applyBrandFavicon(
    { favicon: "https://example.com/current.webp", logo: "assets/img/brand-logo.svg" },
    dom.window.document
  );
  assert.equal(el.getAttribute("href"), "https://example.com/current.webp");
  assert.equal(el.hasAttribute("type"), false);
  applyBrandFavicon({ favicon: "https://example.com/replacement.png" }, dom.window.document);
  assert.equal(el.getAttribute("href"), "https://example.com/replacement.png");
  applyBrandFavicon(
    { favicon: "assets/img/favicon.svg", logo: "https://example.com/new-logo.webp" },
    dom.window.document
  );
  assert.equal(el.getAttribute("href"), "https://example.com/new-logo.webp");
  dom.window.close();
});
