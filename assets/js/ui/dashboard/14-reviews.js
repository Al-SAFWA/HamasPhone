// @ts-check
/* dashboard.js → Customer review moderation. Only customer-submitted reviews belong here. */

/** @param {DashboardCtx} ctx */
export function install(ctx) {
  Object.assign(ctx, { viewReviews });

  function viewReviews() {
    const reviews = ctx.R.getAllCustomerReviews();
    const pending = reviews.filter((review) => review.status === "pending").length;
    const view = /** @type {{ refreshed?: boolean }} */ (viewReviews);
    if (!view.refreshed) {
      view.refreshed = true;
      ctx.R.refreshReviews().catch(() => {});
    }

    const statusLabel = {
      pending: ctx.dt("قيد المراجعة", "En attente"),
      approved: ctx.dt("مقبول — ظاهر في الموقع", "Approuvé — visible sur le site"),
      rejected: ctx.dt("مرفوض — مخفي", "Refusé — masqué")
    };
    const actionButton = (action, label, kind, id) =>
      `<button class="btn btn-sm ${kind}" data-action="${action}" data-id="${ctx.esc(id)}">${ctx.icon(action === "approve-customer-review" ? "check" : "close")} ${ctx.dt(label[0], label[1])}</button>`;
    const row = (review) => {
      const status = ["pending", "approved", "rejected"].includes(review.status) ? review.status : "pending";
      const statusKind = status === "approved" ? "green" : status === "rejected" ? "red" : "orange";
      const buttons =
        status === "pending"
          ? actionButton("approve-customer-review", ["قبول", "Approuver"], "btn-success", review.id) +
            actionButton("reject-customer-review", ["رفض", "Refuser"], "btn-danger", review.id)
          : status === "approved"
            ? actionButton("reject-customer-review", ["إخفاء / رفض", "Refuser / masquer"], "btn-soft", review.id)
            : actionButton(
                "approve-customer-review",
                ["قبول وإظهار", "Approuver et afficher"],
                "btn-success",
                review.id
              );
      const body = String(ctx.L(review.body) || "");
      return `<div class="list-row review-pending-row">
        <div class="grow">
          <strong>${ctx.esc(review.customerName || ctx.dt("عميل", "Client"))} <span class="u-warn">${"★".repeat(Math.max(1, Math.min(5, Number(review.rating) || 5)))}</span></strong>
          <span class="badge-soft ${statusKind}">${ctx.esc(statusLabel[status])}</span>
          <small>${ctx.esc(review.productHandle)} — ${ctx.esc(ctx.L(review.title))}</small>
          <p class="review-body-preview">${ctx.esc(body.slice(0, 240))}${body.length > 240 ? "…" : ""}</p>
          <small class="review-date">${ctx.esc(ctx.R.formatDate(review.createdAt))}${review.email ? ` · ${ctx.esc(review.email)}` : ""}</small>
        </div>
        <div class="cell-actions">${buttons}</div>
      </div>`;
    };
    const sorted = [...reviews].sort((a, b) => {
      const order = { pending: 0, approved: 1, rejected: 2 };
      return (order[a.status] ?? 3) - (order[b.status] ?? 3) || String(b.createdAt).localeCompare(String(a.createdAt));
    });

    return `<div class="dash-view-head">
        <div><h2>${ctx.dt("تقييمات العملاء", "Avis clients")}</h2><p>${ctx.dt("اقبل التقييم ليظهر على صفحة المنتج، أو ارفضه لإخفائه.", "Approuvez un avis pour l’afficher sur la fiche produit, ou refusez-le pour le masquer.")}</p></div>
      </div>
      <article class="dash-card">
        <div class="dash-card-head"><h3>${ctx.dt("تقييمات العملاء", "Avis clients")}</h3><span class="badge-soft ${pending ? "orange" : ""}">${pending} ${ctx.dt("معلق", "en attente")} · ${reviews.length} ${ctx.dt("إجمالي", "au total")}</span></div>
        <div class="dash-card-body"><div class="list-editor">
          ${sorted.map(row).join("") || `<div class="empty-dash">${ctx.dt("لا توجد تقييمات من العملاء بعد.", "Aucun avis client pour le moment.")}</div>`}
        </div></div>
      </article>`;
  }
}
