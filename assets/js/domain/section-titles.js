// @ts-check
/* Storefront section titles. The merchant's titles may still carry the word for "refurbished" from older demo data
   (for example «آيفون مجدد معتمد» or «iPhone reconditionné certifié»). The word is removed when a title is shown.
   Titles stored in the database are not changed; only the rendered text is. */

const ARABIC_WORD = /(^|\s)(المجدد[ةه]?|مجدد[ةه]?)(?=\s|$)/g;
const FRENCH_WORD = /(^|\s)(reconditionn(?:é|ée|és|ées|e|es))(?=\s|$)/gi;

/** @param {unknown} text */
export function cleanSectionTitle(text) {
  const raw = String(text ?? "");
  const cleaned = raw
    .replace(ARABIC_WORD, "$1")
    .replace(FRENCH_WORD, "$1")
    .replace(/\s{2,}/g, " ")
    .trim();
  // A title made only of the removed word keeps its original text rather than showing an empty heading.
  return cleaned || raw;
}
