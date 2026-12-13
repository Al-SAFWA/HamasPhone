import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { install } from "../assets/js/ui/dashboard/15-payments-cities.js";

function setup(payment) {
  const ctx = {
    model: { settings: { payments: [structuredClone(payment)], cities: [] } },
    dt: (ar) => ar,
    lng: (value) => (typeof value === "string" ? value : value?.ar || ""),
    esc: (value) =>
      String(value ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll('"', "&quot;")
        .replaceAll("<", "&lt;"),
    clone: structuredClone,
    openModal: (_title, html) => {
      ctx.html = html;
    },
    editorFooter: () => "",
    editToggle: () => "",
    imageEditor: () => "",
    saveDraftNow: () => {
      ctx.saved = true;
    },
    closeModal: () => {},
    renderRoute: () => {},
    toast: () => {}
  };
  install(ctx);
  return ctx;
}

test("existing payment name can be edited without changing its id or other settings", () => {
  const original = {
    id: "bank-stable",
    name: { ar: 'بنك "قديم"', fr: "Ancien" },
    account: "12345",
    discount: 5,
    active: false,
    note: { ar: "ملاحظة", fr: "Note" },
    image: "logo.png"
  };
  const ctx = setup(original);
  ctx.paymentEditor(0);
  const doc = new JSDOM(ctx.html).window.document;
  assert.equal(doc.querySelector('[data-edit-path="name.ar"]').value, original.name.ar);
  assert.equal(doc.querySelector('[data-edit-path="name.fr"]').value, original.name.fr);
  ctx.editBuffer.name.ar = "البنك الجديد";
  ctx.editBuffer.name.fr = "Nouvelle banque";
  ctx.viewPaymentSave();
  assert.equal(ctx.saved, true);
  assert.deepEqual(ctx.model.settings.payments[0], {
    ...original,
    name: { ar: "البنك الجديد", fr: "Nouvelle banque" }
  });
});

test("new payment still includes editable name fields", () => {
  const ctx = setup({ id: "existing", name: { ar: "بنك", fr: "Banque" } });
  ctx.paymentEditor(null);
  const doc = new JSDOM(ctx.html).window.document;
  assert.equal(doc.querySelector('[data-edit-path="name.ar"]').value, "");
  assert.equal(doc.querySelector('[data-edit-path="name.fr"]').value, "");
});

test("legacy string names can be edited without mutating the original before save", () => {
  const ctx = setup({ id: "old", name: "بنك قديم", account: "42" });
  ctx.paymentEditor(0);
  assert.equal(ctx.model.settings.payments[0].name, "بنك قديم");
  assert.deepEqual(ctx.editBuffer.name, { ar: "بنك قديم", fr: "بنك قديم" });
});
