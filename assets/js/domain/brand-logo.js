// @ts-check
/* Which logo files the merchant uploaded. The built-in brand files are not uploads: the storefront then draws its
   own mark, and the white logo is only shown in dark mode when an upload exists. */

const BUILT_IN_LOGO = /brand-logo(-white)?\.svg$/i;

/** True for a logo path the merchant uploaded (not a built-in brand file). @param {unknown} src */
export function isUploadedLogo(src) {
  const path = String(src || "").trim();
  return Boolean(path) && !BUILT_IN_LOGO.test(path);
}

/**
 * Logo files to draw on the storefront. `primary` is "" when the built-in mark is used.
 * `white` is "" when no white upload exists, in which case dark mode keeps the primary logo.
 * @param {{ logo?: unknown, logoWhite?: unknown, favicon?: unknown }} settings
 */
export function logoVariants(settings) {
  const customIcon = isUploadedLogo(settings?.favicon) && !/\/favicon\.svg$/i.test(String(settings.favicon));
  return {
    primary: isUploadedLogo(settings?.logo)
      ? String(settings.logo).trim()
      : customIcon
        ? String(settings.favicon).trim()
        : "",
    white: isUploadedLogo(settings?.logoWhite) ? String(settings.logoWhite).trim() : ""
  };
}

/** Set the browser tab icon from the current published identity, on storefront and dashboard.
 * @param {{favicon?: unknown, logo?: unknown}} settings @param {Document} doc */
export function applyBrandFavicon(settings, doc) {
  const icon = doc.querySelector('link[rel="icon"]');
  if (!icon) return;
  const favicon = String(settings?.favicon || "").trim();
  const logo = String(settings?.logo || "").trim();
  const chosen =
    favicon && !/\/favicon\.svg$/i.test(favicon) ? favicon : isUploadedLogo(logo) ? logo : "assets/img/favicon.svg";
  icon.setAttribute("href", chosen);
  // A merchant image can be WebP, PNG or JPEG: the hard-coded SVG type must not contradict it.
  icon.removeAttribute("type");
}
