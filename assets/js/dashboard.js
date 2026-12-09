// @ts-check
/* ==========================================================================
   Restore dashboard application
   ========================================================================== */
/* Assembler only — the implementation lives in ui/dashboard/* (one `install(ctx)` per feature, ≤600 lines each).
   `ctx` is the shared context object: every module registers its functions/constants on it and reads
   shared mutable state (e.g. ctx.state, ctx.session) from it. Install order matters and mirrors the
   original top-to-bottom order of the former monolith. See docs/ARCHITECTURE.md. */

import { watchStyleVars } from "./ui/style-vars.js";
import { bindBrokenImages } from "./ui/media-fallback.js";
import { install as s0 } from "./ui/dashboard/00-context.js";
import { install as s1 } from "./ui/dashboard/01-auth-screens.js";
import { install as s2 } from "./ui/dashboard/02-shell.js";
import { install as s3 } from "./ui/dashboard/03-overview.js";
import { install as s4 } from "./ui/dashboard/04-modal-helpers.js";
import { install as s5 } from "./ui/dashboard/05-orders.js";
import { install as s5b } from "./ui/dashboard/05b-orders-cards.js";
import { install as s7 } from "./ui/dashboard/07-products.js";
import { install as s7b } from "./ui/dashboard/07b-product-editor.js";
import { install as s8 } from "./ui/dashboard/08-categories.js";
import { install as s9 } from "./ui/dashboard/09-content-nav.js";
import { install as s10 } from "./ui/dashboard/10-homepage.js";
import { install as s10b } from "./ui/dashboard/10b-hero-editor.js";
import { install as s10c } from "./ui/dashboard/10c-hero-image.js";
import { install as s11 } from "./ui/dashboard/11-appearance.js";
import { install as s11c } from "./ui/dashboard/11c-theme-actions.js";
import { install as s12 } from "./ui/dashboard/12-marketing.js";
import { install as s13 } from "./ui/dashboard/13-pages.js";
import { install as s14 } from "./ui/dashboard/14-reviews.js";
import { install as s15 } from "./ui/dashboard/15-payments-cities.js";
import { install as s15b } from "./ui/dashboard/15b-store-info.js";
import { install as s15c } from "./ui/dashboard/15c-site-texts.js";
import { install as s16 } from "./ui/dashboard/16-team.js";
import { install as s18 } from "./ui/dashboard/18-settings.js";
import { install as s19 } from "./ui/dashboard/19-audit.js";
import { install as s20 } from "./ui/dashboard/20-publish.js";
import { install as s25 } from "./ui/dashboard/25-site-test.js";
import { install as s21 } from "./ui/dashboard/21-events-nav.js";
import { install as s22 } from "./ui/dashboard/22-events-forms.js";
import { install as s22b } from "./ui/dashboard/22b-events-settings.js";
import { install as s23 } from "./ui/dashboard/23-events-misc.js";
import { install as s24b } from "./ui/dashboard/24-backup.js";
import { install as s24 } from "./ui/dashboard/24-boot.js";

const _initDashboard = () => {
  /** @type {DashboardCtx} */
  const ctx = /** @type {DashboardCtx} */ ({});
  const R = window.RESTORE;
  if (!R) return;
  Object.assign(ctx, { R });
  s0(ctx); // prelude
  s1(ctx); // Authentication screens
  s2(ctx); // Application shell
  s3(ctx); // Overview
  s4(ctx); // Shared modal / field helpers
  s5(ctx); // Orders
  s5b(ctx); // Orders — phone cards and next-step actions
  s7b(ctx); // Product editor (markup + behaviour)
  s7(ctx); // Products
  s8(ctx); // Categories
  s9(ctx); // Storefront content and navigation
  s10(ctx); // Homepage
  s10b(ctx); // Hero slides — merchant editor (1.13)
  s10c(ctx); // Hero photo clean-up (1.13.3)
  s11(ctx); // Appearance
  s11c(ctx); // Storefront theme picker actions
  s12(ctx); // Marketing / coupons
  s13(ctx); // Pages and FAQ
  s14(ctx); // Reviews
  s15(ctx); // Payments and shipping cities
  s15b(ctx); // My store (1.15)
  s15c(ctx); // Texts & badges (site_settings)
  s16(ctx); // Team
  s18(ctx); // Settings
  s19(ctx); // Audit log
  s20(ctx); // Publish, preview and draft lifecycle
  s25(ctx); // Site Test runner
  s21(ctx); // Event delegation (part 1)
  s22(ctx); // Event delegation (part 2a)
  s22b(ctx); // Event delegation (part 2b)
  s23(ctx); // Event delegation (part 3)
  s24b(ctx); // Backup & restore (P4)
  s24(ctx); // Boot
};

_initDashboard();
bindBrokenImages();
watchStyleVars(); // CSP: data-driven values reach CSS custom properties, never a style attribute
