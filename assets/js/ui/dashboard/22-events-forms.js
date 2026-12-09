// @ts-check
/* dashboard.js → Event delegation (part 2a: shell, orders, catalog, content, homepage) — part 2b in 22b-events-settings.js
   Extracted mechanically from the former monolith; shared state lives on `ctx` (see dashboard.js).
   The `[data-action]` table lives in 22c-actions-forms.js. */
import { actionPayload, buildFormActions, runAction } from "./22c-actions-forms.js";

/** @param {DashboardCtx} ctx */
/** @param {DashboardCtx} ctx */
export function install(ctx) {
  /** Route/navigation controls handled before the action table. Each consumes the click. */
  const NAV_CLICKS = [
    {
      match: (event) => /** @type {HTMLElement} */ (event.target).closest("[data-route]"),
      run: (event, link) => {
        event.preventDefault();
        ctx.route = link.dataset.route;
        if (location.hash !== `#${ctx.route}`) history.replaceState(null, "", `#${ctx.route}`);
        ctx.$("#dash-sidebar")?.classList.remove("open");
        ctx.renderRoute();
      }
    },
    {
      match: (event) => /** @type {HTMLElement} */ (event.target).closest("[data-dash-lang]"),
      run: (event, button) => {
        const next = button.dataset.dashLang === "fr" ? "fr" : "ar";
        const html = document.documentElement;
        const reduce = html.dataset.motion === "off" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const apply = () => {
          ctx.dashLang = next;
          localStorage.setItem(ctx.LS_DASH_LANG, ctx.dashLang);
          html.lang = ctx.dashLang;
          html.dir = ctx.dashLang === "ar" ? "rtl" : "ltr";
          html.classList.remove("lang-leave");
          html.classList.add("lang-enter");
          if (ctx.session?.mustChange) ctx.renderPasswordChange();
          else if (ctx.session) ctx.renderShell();
          else ctx.renderLogin();
          window.setTimeout(() => html.classList.remove("lang-enter"), 420);
        };
        if (reduce) {
          apply();
          return;
        }
        html.classList.add("lang-leave");
        window.setTimeout(apply, 180);
      }
    },
    {
      match: (event) => /** @type {HTMLElement} */ (event.target).closest("[data-dash-tab]"),
      run: (event, tab) => {
        ctx.dashTabs = ctx.dashTabs || {};
        ctx.dashTabs[ctx.route] = tab.dataset.dashTab; // 1.13 — survives the re-render after a save
        const tabs = tab.parentElement;
        tabs.querySelectorAll("[data-dash-tab]").forEach((item) => {
          const active = item === tab;
          item.classList.toggle("active", active);
          if (item.hasAttribute("aria-pressed")) item.setAttribute("aria-pressed", String(active));
        });
        tabs.parentElement.querySelectorAll("[data-dash-panel]").forEach((panel) => {
          const active = panel.dataset.dashPanel === tab.dataset.dashTab;
          panel.classList.toggle("active", active);
          if (panel.hasAttribute("aria-hidden")) panel.setAttribute("aria-hidden", String(!active));
        });
      }
    },
    {
      match: (event) => /** @type {HTMLElement} */ (event.target).closest("[data-order-filter]"),
      run: (event, button) => {
        ctx.orderFilter = button.dataset.orderFilter;
        ctx.renderRoute();
      }
    },
    /* `[data-product-filter]` is intentionally a no-op here: it is handled by the change listener. */
    { match: (event) => /** @type {HTMLElement} */ (event.target).closest("[data-product-filter]"), run: () => {} }
  ];

  document.addEventListener("click", (event) => {
    for (const entry of NAV_CLICKS) {
      const node = entry.match(event);
      if (!node) continue;
      entry.run(event, node);
      return;
    }
    const actionNode = /** @type {HTMLElement | null} */ (
      /** @type {HTMLElement} */ (event.target).closest("[data-action]")
    );
    if (!actionNode) return;
    runAction(ctx.formActions, actionNode.dataset.action, actionPayload(ctx, actionNode, event));
  });

  Object.assign(ctx, { formActions: buildFormActions(ctx) });
}
