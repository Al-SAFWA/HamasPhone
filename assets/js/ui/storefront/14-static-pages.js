// @ts-check
/* app.js → Static pages
   Extracted mechanically from the former monolith; shared state lives on `ctx` (see app.js). */
import { visibleChannel, whatsappDigits } from "../../domain/channels.js";
import { displayImage, FALLBACK_PHOTO } from "../../domain/category-images.js";
import { applyReturnDays } from "../../domain/store-policies.js";

/** @param {StorefrontCtx} ctx */
export function install(ctx) {
  Object.assign(ctx, { renderPage, renderAccount });

  function readInput(id) {
    return /** @type {HTMLInputElement | null} */ (document.getElementById(id))?.value || "";
  }

  function contactActionsHTML() {
    const wa = whatsappDigits(ctx.SET);
    const email = visibleChannel(ctx.SET, "email");
    return `<div class="page-contact-actions">
      ${wa ? `<a class="btn btn-primary" href="https://wa.me/${ctx.esc(wa)}" target="_blank" rel="noopener">${ctx.ICON.whatsapp} ${ctx.esc(ctx.t("orderWhatsApp"))}</a>` : ""}
      ${email ? `<a class="btn btn-outline" href="mailto:${ctx.esc(ctx.SET.email)}">${ctx.ICON.mail} ${ctx.esc(ctx.SET.email)}</a>` : ""}
    </div>`;
  }

  function pagePhoneHTML() {
    const phone = visibleChannel(ctx.SET, "phone");
    const shown = phone?.value || (whatsappDigits(ctx.SET) ? ctx.SET.phoneDisplay || whatsappDigits(ctx.SET) : "");
    if (!shown) return "";
    return ` · <span class="phone-ltr">${ctx.esc(shown)}</span>`;
  }

  function renderPage() {
    const slug = new URLSearchParams(location.search).get("slug") || "about-us";
    const page = ctx.R.getPage(slug);
    const root = document.getElementById("page-root");
    if (!root) return;
    const crumb = document.querySelector(".breadcrumb");
    if (!page) {
      document.title = `${ctx.t("pageNotFound")} | ${ctx.L(ctx.SET.storeName)}`;
      if (crumb)
        crumb.innerHTML = `<a href="index.html">${ctx.esc(ctx.t("homeCrumb"))}</a><span>/</span><span>${ctx.esc(ctx.t("pageNotFound"))}</span>`;
      root.innerHTML = `<div class="empty-state page-missing"><h1>${ctx.esc(ctx.t("pageNotFound"))}</h1><p>${ctx.esc(ctx.t("productNotFoundText"))}</p><a class="btn btn-primary" href="index.html">${ctx.esc(ctx.t("goHome"))}</a></div>`;
      return;
    }
    document.title = `${ctx.L(page.seoTitle) || ctx.L(page.title)} | ${ctx.L(ctx.SET.storeName)}`;
    const metaDescription = document.querySelector('meta[name="description"]');
    if (metaDescription)
      metaDescription.setAttribute("content", ctx.L(page.seoDescription) || String(ctx.L(page.body)).slice(0, 160));
    if (crumb)
      crumb.innerHTML = `<a href="index.html">${ctx.esc(ctx.t("homeCrumb"))}</a><span>/</span><span>${ctx.esc(ctx.L(page.title))}</span>`;
    const paragraphs = String(applyReturnDays(ctx.L(page.body), ctx.SET.returnDays))
      .split("\n")
      .filter(Boolean)
      .map((line) => `<p>${ctx.esc(line)}</p>`)
      .join("");
    const contact = slug === "contact" ? contactActionsHTML() : "";
    root.innerHTML = `<span class="eyebrow">${ctx.esc(ctx.L(ctx.SET.storeName))}</span><h1>${ctx.esc(ctx.L(page.title))}</h1>${paragraphs}${contact}
      <p class="page-meta">${ctx.esc(ctx.L(ctx.SET.city))}, ${ctx.esc(ctx.L(ctx.SET.country.name))}${pagePhoneHTML()}</p>`;
    ctx.observeReveals();
  }

  function renderAccount() {
    const root = document.getElementById("account-root");
    if (!root) return;
    document.title = `${ctx.t("myAccount")} | ${ctx.L(ctx.SET.storeName)}`;
    const cust = ctx.R.getCustomer();
    const myOrders = cust ? ctx.R.getCustomerOrders() : [];

    const ordersCard = myOrders.length
      ? `<section class="account-card">
        <h3 class="account-subtitle">${ctx.esc(ctx.t("recentOrders"))}</h3>
        <div class="account-orders">${myOrders
          .slice(0, 5)
          .map((order) => {
            const status = ctx.R.statusMeta(order.status);
            return `<div class="account-order"><div><strong>${ctx.esc(order.id)}</strong><small>${ctx.esc(ctx.R.formatDate(order.createdAt))} · ${ctx.esc(order.items?.length || 0)} ${ctx.esc(ctx.t("products"))}</small></div><span class="status-pill u-status-text" data-sv="status:${ctx.esc(status.color)}">${ctx.esc(ctx.L(status.label))}</span><b>${ctx.money(order.total)}</b></div>`;
          })
          .join("")}</div>
      </section>`
      : "";

    if (!cust) {
      root.innerHTML = `<div class="account-layout">
        <section class="account-card account-auth-card">
          <div class="account-auth-tabs">
            <button class="active" type="button" data-auth-tab="login">${ctx.esc(ctx.t("signIn"))}</button>
            <button type="button" data-auth-tab="register">${ctx.esc(ctx.t("createAccount"))}</button>

          </div>
          <form id="login-form" class="account-auth-form">
            <div class="field"><label>${ctx.esc(ctx.t("email"))}</label><input type="email" id="login-email" required dir="ltr" placeholder="you@example.com" autocomplete="email"></div>
            <div class="field"><label>${ctx.esc(ctx.t("password"))}</label><input type="password" id="login-password" required minlength="6" autocomplete="current-password"></div>
            <button class="btn btn-primary btn-block" type="submit">${ctx.esc(ctx.t("signIn"))}</button>
          </form>
          <form id="register-form" class="account-auth-form" hidden>
            <div class="field"><label>${ctx.esc(ctx.t("fullName"))}</label><input id="reg-name" required autocomplete="name"></div>
            <div class="field"><label>${ctx.esc(ctx.t("email"))}</label><input type="email" id="reg-email" required dir="ltr" autocomplete="email"></div>
            <div class="field"><label>${ctx.esc(ctx.t("phone"))}</label><input id="reg-phone" inputmode="tel" dir="ltr" placeholder="46 00 00 00" autocomplete="tel"></div>
            <div class="field"><label>${ctx.esc(ctx.t("password"))}</label><input type="password" id="reg-password" required minlength="8" autocomplete="new-password"></div>
            <button class="btn btn-primary btn-block" type="submit">${ctx.esc(ctx.t("createAccount"))}</button>
          </form>
        </section>
      </div>`;

      root.querySelectorAll("[data-auth-tab]").forEach((node) => {
        const button = /** @type {HTMLElement} */ (node);
        button.addEventListener("click", () => {
          const tab = button.dataset.authTab;
          root.querySelectorAll("[data-auth-tab]").forEach((b) => b.classList.toggle("active", b === button));
          /** @type {HTMLElement} */ (root.querySelector("#login-form")).hidden = tab !== "login";
          /** @type {HTMLElement} */ (root.querySelector("#register-form")).hidden = tab !== "register";

          root.querySelector("#auth-error")?.remove();
        });
      });

      const showAuthError = (message) => {
        let box = root.querySelector("#auth-error");
        if (!box) {
          box = document.createElement("p");
          box.id = "auth-error";
          box.className = "account-auth-error";
          root.querySelector(".account-auth-card").appendChild(box);
        }
        box.textContent = message;
      };
      try {
        const notice = sessionStorage.getItem("restore_login_notice_v1");
        sessionStorage.removeItem("restore_login_notice_v1");
        if (notice) showAuthError(notice);
      } catch {
        // Login is still available when tab storage is unavailable.
      }

      /** @type {HTMLFormElement} */ (root.querySelector("#login-form")).addEventListener("submit", async (event) => {
        event.preventDefault();
        const button = /** @type {HTMLButtonElement | undefined} */ (/** @type {SubmitEvent} */ (event).submitter);
        if (button) button.disabled = true;
        const email = readInput("login-email");
        const password = readInput("login-password");
        try {
          let staffSession = null;
          try {
            staffSession = await ctx.R.login(email, password, { deferFailure: true });
          } catch {
            // An ordinary customer is not staff; try the customer account instead.
          }
          if (staffSession?.role === "owner" || staffSession?.role === "manager") {
            if (staffSession.mode === "supabase") {
              // One-time, tab-scoped transfer: tokens are consumed as the dashboard initializes.
              sessionStorage.setItem(
                "restore_staff_handoff_v1",
                JSON.stringify({
                  accessToken: staffSession.accessToken,
                  refreshToken: staffSession.refreshToken,
                  createdAt: Date.now()
                })
              );
            }
            window.location.href = "dashboard.html";
            return;
          }
          await ctx.R.customerLogin(email, password);
          ctx.toast(ctx.t("signedIn"), "good");
          ctx.renderCustomerAccount();
          renderAccount();
        } catch (error) {
          showAuthError(error.message || ctx.t("loginFailed"));
        } finally {
          if (button) button.disabled = false;
        }
      });

      // Dashboard login handler
      root.querySelector("#dash-login-btn")?.addEventListener("click", async () => {
        const button = /** @type {HTMLButtonElement} */ (root.querySelector("#dash-login-btn"));
        button.disabled = true;
        try {
          // Accept a username or a full e-mail address.
          const identifier = readInput("dash-email").trim();
          const password = readInput("dash-password");
          await ctx.R.login(identifier, password);
          ctx.toast(ctx.t("signedIn") + " (" + ctx.t("dashboardLogin") + ")", "good");
          setTimeout(() => {
            window.location.href = "dashboard.html";
          }, 500);
        } catch (error) {
          showAuthError(error.message || ctx.t("loginFailed"));
        } finally {
          button.disabled = false;
        }
      });

      /** @type {HTMLFormElement} */ (root.querySelector("#register-form")).addEventListener(
        "submit",
        async (event) => {
          event.preventDefault();
          const button = /** @type {HTMLButtonElement | undefined} */ (/** @type {SubmitEvent} */ (event).submitter);
          if (button) button.disabled = true;
          try {
            const wishlist = [...ctx.readWish()];
            await ctx.R.customerRegister({
              name: readInput("reg-name"),
              email: readInput("reg-email"),
              phone: readInput("reg-phone"),
              password: readInput("reg-password"),
              wishlist
            });
            ctx.toast(ctx.t("accountCreated"), "good");
            ctx.renderCustomerAccount();
            renderAccount();
          } catch (error) {
            showAuthError(error.message || ctx.t("registerFailed"));
          } finally {
            if (button) button.disabled = false;
          }
        }
      );
    } else {
      const initial = String(cust.name || "U")
        .trim()
        .slice(0, 1)
        .toUpperCase();
      const wishlist = (cust.wishlist || [])
        .map((handle) => ctx.BY_HANDLE.get(handle))
        .filter(Boolean)
        .slice(0, 6);
      const myReviews = ctx.R.customerReviews().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
      const statusLabel = {
        pending: ctx.t("reviewStatusPending"),
        approved: ctx.t("reviewStatusApproved"),
        rejected: ctx.t("reviewStatusRejected")
      };
      root.innerHTML = `<div class="account-layout">
        <section class="account-card">
          <div class="account-profile">
            <span class="account-avatar lg">${ctx.esc(initial)}</span>
            <div class="grow"><h1>${ctx.esc(cust.name)}</h1><p dir="ltr">${ctx.esc(cust.email)}${cust.phone ? ` · ${ctx.esc(cust.phone)}` : ""}</p></div>
            <button class="btn btn-outline btn-sm" type="button" id="account-logout">${ctx.ICON.logout} ${ctx.esc(ctx.t("logout"))}</button>
          </div>
          <h3 class="account-subtitle">${ctx.esc(ctx.t("myWishlist"))} <span class="muted">(${(cust.wishlist || []).length})</span></h3>
          ${wishlist.length ? `<div class="account-wishlist">${wishlist.map((product) => `<a class="account-wish-item" href="product.html?handle=${encodeURIComponent(product.handle)}"><img src="${ctx.esc(displayImage(product))}" alt="${ctx.esc(product.title)}" width="48" height="48" loading="lazy" decoding="async" data-fb="${FALLBACK_PHOTO}"><span>${ctx.esc(product.title)}</span></a>`).join("")}</div>` : `<p class="muted">${ctx.esc(ctx.t("emptyWish"))}</p>`}
          <a class="text-link" href="wishlist.html">${ctx.esc(ctx.t("viewWishlist"))} ${ctx.ICON.arrowRight}</a>
          <h3 class="account-subtitle">${ctx.esc(ctx.t("myReviews"))}</h3>
          ${myReviews.length ? `<div class="account-reviews">${myReviews.map((review) => `<div class="account-review"><div class="grow"><strong>${ctx.esc(ctx.L(review.title))}</strong><small>${ctx.esc(review.productHandle)} · ${ctx.esc(ctx.R.formatDate(review.createdAt))}</small></div><span class="badge-soft ${review.status === "approved" ? "green" : review.status === "rejected" ? "red" : "orange"}">${ctx.esc(statusLabel[review.status] || review.status)}</span></div>`).join("")}</div>` : `<p class="muted">${ctx.esc(ctx.t("noReviews"))}</p>`}
        </section>
        ${ordersCard}
      </div>`;
      root.querySelector("#account-logout")?.addEventListener("click", () => {
        ctx.R.customerLogout();
        ctx.renderCustomerAccount();
        ctx.toast(ctx.t("signedOut"), "good");
        renderAccount();
      });
    }
  }
}
