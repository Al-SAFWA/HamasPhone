import test from "node:test";
import assert from "node:assert/strict";
import { cleanSectionTitle } from "../assets/js/domain/section-titles.js";

test("the refurbished word is removed from Arabic section titles", () => {
  assert.equal(cleanSectionTitle("آيفون مجدد معتمد"), "آيفون معتمد");
  assert.equal(cleanSectionTitle("سامسونج مجدد معتمد"), "سامسونج معتمد");
  assert.equal(cleanSectionTitle("هواتف مجددة معتمدة"), "هواتف معتمدة");
  assert.equal(cleanSectionTitle("حواسيب المجددة"), "حواسيب");
});

test("the refurbished word is removed from French section titles, any case and gender", () => {
  assert.equal(cleanSectionTitle("iPhone reconditionné certifié"), "iPhone certifié");
  assert.equal(cleanSectionTitle("Samsung Reconditionnée"), "Samsung");
  assert.equal(cleanSectionTitle("Ordinateurs reconditionnés"), "Ordinateurs");
});

test("titles without the word, and words that only contain it, are left alone", () => {
  assert.equal(cleanSectionTitle("هواتف آيفون"), "هواتف آيفون");
  assert.equal(cleanSectionTitle("عروض"), "عروض");
  assert.equal(cleanSectionTitle("iPhones"), "iPhones");
});

test("a title made only of the word keeps its text", () => {
  assert.equal(cleanSectionTitle("مجدد"), "مجدد");
  assert.equal(cleanSectionTitle(""), "");
  assert.equal(cleanSectionTitle(undefined), "");
});
