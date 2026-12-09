/* ============================================================================
   BRAND CONFIG — the ONLY place a merchant's identity lives.
   `npm run new-client` fills this file; the dashboard can override everything later (saved in the database).
   Plain script (not a module) so it is available before state.js runs.
   ============================================================================ */
window.BRAND = {
  key: "hamasphone",
  name: { ar: "حماس فون", fr: "HamasPhone" },
  legalName: { ar: "حماس فون", fr: "HamasPhone" },
  tagline: { ar: "", fr: "" },
  logo: "assets/img/brand-logo.svg",
  logoWhite: "assets/img/brand-logo-white.svg",
  favicon: "assets/img/favicon.svg",
  colors: { primary: "#7c3aed", ink: "#1a1028", purple: "#d946ef", lavender: "#f3e8ff" },
  font: "Cairo",
  country: {
    code: "MR",
    name: { ar: "موريتانيا", fr: "Mauritanie" },
    dial: "+222",
    currencyCode: "MRU",
    currency: { ar: "أوقية", fr: "MRU" },
    currencyName: { ar: "أوقية جديدة", fr: "Nouvelle ouguiya" },
    flag: "assets/img/flag-mr.svg"
  },
  city: { ar: "", fr: "" },
  address: { ar: "", fr: "" },
  timezone: "Africa/Nouakchott",
  phone: "",
  phoneDisplay: "",
  whatsapp: "",
  email: "",
  staffEmailDomain: "example.com",
  domain: "",
  social: {
    facebook: "",
    instagram: "",
    tiktok: "",
    snapchat: "",
    youtube: "",
    x: ""
  },
  couponPrefix: "WELCOME" // demo coupon code = WELCOME10
};
