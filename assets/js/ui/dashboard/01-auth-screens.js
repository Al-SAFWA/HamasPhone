// @ts-check
/* dashboard.js → Authentication screens
   Extracted mechanically from the former monolith; shared state lives on `ctx` (see dashboard.js). */

import { logoVariants } from "../../domain/brand-logo.js";

/** @param {DashboardCtx} ctx */
export function install(ctx) {
  Object.assign(ctx, { renderLogin, renderPasswordChange });
  function renderLogin(notice = "") {
    ctx.session = null;
    try {
      if (notice) sessionStorage.setItem("restore_login_notice_v1", notice);
      else sessionStorage.removeItem("restore_login_notice_v1");
    } catch {
      // The unified login still works if tab storage is unavailable.
    }
    window.location.replace("account.html");
  }

  /* 1.13 — a lost session (expired / idle / logged out in another tab) must send the merchant to the login
     screen immediately, keeping whatever was being typed in an open editor. */
  const PENDING_EDIT_KEY = "restore_pending_edit_v1";
  const LOGOUT_NOTICE = {
    expired: [
      "انتهت الجلسة. سجّل الدخول من جديد — ما كنت تكتبه محفوظ.",
      "Session expirée. Reconnectez-vous — votre saisie est conservée."
    ],
    idle: ["تم الخروج تلقائياً بعد فترة من عدم النشاط.", "Déconnexion automatique après inactivité."],
    "other-tab": ["تم تسجيل الخروج من نافذة أخرى.", "Déconnecté depuis un autre onglet."]
  };
  function stashPendingEdit() {
    try {
      if (ctx.editBuffer && ctx.editorKind)
        sessionStorage.setItem(
          PENDING_EDIT_KEY,
          JSON.stringify({
            kind: ctx.editorKind,
            index: ctx.pendingHeroIndex ?? null,
            buffer: ctx.editBuffer,
            route: ctx.route
          })
        );
    } catch {}
  }
  function restorePendingEdit() {
    let pending = null;
    try {
      pending = JSON.parse(sessionStorage.getItem(PENDING_EDIT_KEY) || "null");
      sessionStorage.removeItem(PENDING_EDIT_KEY);
    } catch {}
    if (!pending?.buffer || pending.kind !== "hero" || typeof ctx.heroEditor !== "function") return;
    if (pending.route && pending.route !== ctx.route) {
      location.hash = pending.route;
      ctx.route = pending.route;
      ctx.renderRoute();
    }
    ctx.editorKind = "hero";
    ctx.heroEditor(pending.index, pending.buffer);
    ctx.toast(ctx.dt("استعدنا الشريحة التي كنت تعدّلها.", "Votre diapositive en cours a été restaurée."), "good");
  }
  window.addEventListener("restore:logout", (event) => {
    const reason = /** @type {CustomEvent} */ (event).detail?.reason || "user";
    if (reason === "user") return; // the explicit logout button already re-renders
    stashPendingEdit();
    ctx.closeModal?.();
    const notice = LOGOUT_NOTICE[reason] || LOGOUT_NOTICE.expired;
    renderLogin(ctx.dt(notice[0], notice[1]));
  });
  Object.assign(ctx, { restorePendingEdit });

  function renderPasswordChange() {
    ctx.app.innerHTML = `
      <div class="dash-login">
        <section class="login-brand">
          <div>
            <a class="logo" href="index.html"><img src="${ctx.esc(logoVariants(ctx.model.settings).white || logoVariants(ctx.model.settings).primary || "assets/img/brand-logo-white.svg")}" alt="${ctx.esc(ctx.model.settings.storeName?.[ctx.dashLang] || "")}"></a>
            <h1>${ctx.dt("أمّن متجرك أولًا.", "Sécurisez votre boutique.")}</h1>
            <p>${ctx.dt("يجب تغيير كلمة المرور الافتراضية وربط رقم واتساب قبل استعمال لوحة التحكم.", "Changez le mot de passe par défaut et associez un numéro WhatsApp avant d’utiliser le tableau de bord.")}</p>
          </div>
          <footer>${ctx.dt("خطوة إلزامية", "Étape obligatoire")}</footer>
        </section>
        <section class="login-panel">
          <div class="login-card">
            <span class="badge-soft orange">${ctx.dt("أول تسجيل دخول", "Première connexion")}</span>
            <h2 class="u-mt-10">${ctx.dt("تغيير كلمة المرور", "Changer le mot de passe")}</h2>
            <p>${ctx.dt("الحساب", "Compte")}: <strong>${ctx.esc(ctx.session?.username || "")}</strong></p>
            <form id="password-form">
              <div class="field"><label>${ctx.dt("كلمة المرور الحالية", "Mot de passe actuel")}</label><input name="current" type="password" required></div>
              <div class="field"><label>${ctx.dt("كلمة المرور الجديدة", "Nouveau mot de passe")}</label><input name="next" type="password" minlength="8" required></div>
              <div class="field"><label>${ctx.dt("تأكيد كلمة المرور", "Confirmer le mot de passe")}</label><input name="confirm" type="password" minlength="8" required></div>
              <div class="field"><label>${ctx.dt("رقم واتساب المتجر / المدير", "WhatsApp de la boutique / du gérant")}</label><input name="whatsapp" inputmode="tel" placeholder="22246000000" dir="ltr" required value="${ctx.esc(ctx.model.settings.whatsapp || "")}"></div>
              <div class="field"><label>${ctx.dt("طرق الدفع المطلوبة", "Méthodes de paiement obligatoires")}</label>
                <div class="setup-form u-mt-8">
                  ${(ctx.model.settings.payments || [])
                    .map(
                      (p, i) => `
                    <label class="toggle-card ${p.active !== false ? "active" : ""}" data-payment="${i}">
                      <input type="checkbox" ${p.active !== false ? "checked" : ""}>
                      <div><strong>${ctx.esc(ctx.lng(p.name))}</strong><small>${p.discount ? ctx.dt("خصم ", "Réduction ") + p.discount + "%" : ""}</small></div>
                    </label>
                  `
                    )
                    .join("")}
                </div>
                <p class="form-note">${ctx.dt("اختر على الأقل طريقة دفع واحدة", "Sélectionnez au moins un moyen de paiement")}</p>
              </div>
              <div class="login-error" id="password-error"></div>
              <button class="btn btn-primary" type="submit">${ctx.dt("حفظ ومتابعة", "Enregistrer et continuer")}</button>
            </form>
          </div>
        </section>
      </div>`;
    ctx.$("#logout-must")?.addEventListener("click", () => {
      ctx.R.logout();
      renderLogin();
    });
    ctx.$("#password-form")?.addEventListener("submit", async (event) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const error = ctx.$("#password-error");
      error.textContent = "";
      if (data.get("next") !== data.get("confirm")) {
        error.textContent = ctx.dt("كلمتا المرور غير متطابقتين", "Les mots de passe ne correspondent pas");
        return;
      }
      if (String(data.get("next")).length < 8) {
        error.textContent = ctx.dt("8 أحرف على الأقل", "8 caractères minimum");
        return;
      }
      try {
        await ctx.R.changePassword(ctx.session.username, data.get("current"), data.get("next"), data.get("whatsapp"));
        ctx.session = ctx.R.currentSession();
        ctx.model = ctx.clone(ctx.R.state);
        ctx.R.addAudit(ctx.dt("غيّر كلمة المرور", "Mot de passe modifié"), ctx.session?.username);
        ctx.toast(ctx.dt("تم تحديث كلمة المرور", "Mot de passe mis à jour"), "good");
        ctx.renderShell();
      } catch (err) {
        error.textContent = err.message || String(err);
      }
    });
  }
}
