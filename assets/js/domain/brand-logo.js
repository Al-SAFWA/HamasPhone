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
