// @ts-check
import { videoSource } from "../../domain/community-videos.js";
/** @param {DashboardCtx} ctx @param {any} item @param {number} index */
function videoItem(ctx, item, index) {
  const src = videoSource(item?.url);
  if (!src) return "";
  const preview =
    src.kind === "video"
      ? `<video controls preload="metadata" playsinline src="${ctx.esc(src.url)}"></video>`
      : src.kind === "youtube"
        ? `<iframe loading="lazy" title="${ctx.esc(ctx.dt("معاينة الفيديو", "Aperçu vidéo"))}" src="${ctx.esc(src.url)}" allowfullscreen></iframe>`
        : `<a class="cv-external" href="${ctx.esc(src.url)}" target="_blank" rel="noopener noreferrer">${ctx.dt("فتح الفيديو", "Ouvrir la vidéo")}</a>`;
  return `<div class="cv-card"><div class="cv-preview">${preview}</div><div class="cv-info"><strong>${ctx.dt("الفيديو المضاف", "Vidéo ajoutée")} ${index + 1}</strong><p>${ctx.dt("عاين الفيديو للتأكد من محتواه.", "Visionnez la vidéo pour vérifier son contenu.")}</p><small>${ctx.dt("تظهر أحدث التغييرات في المتجر بعد النشر.", "Les derniers changements apparaissent après publication.")}</small></div><button class="btn btn-sm btn-soft" data-action="remove-community-video" data-index="${index}">${ctx.dt("حذف", "Supprimer")}</button></div>`;
}

/** @param {DashboardCtx} ctx */
export function communityPanel(ctx) {
  const videos = Array.isArray(ctx.model.settings.communityVideos) ? ctx.model.settings.communityVideos : [];
  const rows = videos.map((item, index) => videoItem(ctx, item, index)).join("");
  return `<article class="dash-card"><div class="dash-card-head"><h3>${ctx.dt("فيديوهات المجتمع", "Vidéos de la communauté")}</h3></div><div class="dash-card-body dash-form">
    <div class="cv-heading"><strong>${ctx.dt("الفيديوهات المضافة", "Vidéos ajoutées")}</strong>${videos.length ? `<span class="cv-status">✓ ${videos.length} ${ctx.dt("فيديو مضاف", "vidéo(s) ajoutée(s)")}</span>` : ""}</div>
    <div class="cv-list">${rows || `<p>${ctx.dt("لا توجد فيديوهات مضافة بعد.", "Aucune vidéo ajoutée.")}</p>`}</div>
    <div class="cv-divider"></div><strong>${ctx.dt("إضافة فيديو جديد", "Ajouter une vidéo")}</strong>
    <div class="field"><label for="community-video-url">${ctx.dt("رابط الفيديو", "Lien vidéo")}</label><input id="community-video-url" type="url" dir="ltr" placeholder="https://..."></div>
    <div class="field"><label>${ctx.dt("أو ارفع فيديو من الجهاز", "Ou importez une vidéo")}</label><div class="cv-picker"><label class="cv-pick-button">↑ &nbsp; ${ctx.dt("اختر فيديو", "Choisir une vidéo")}<input id="community-video-file" data-community-video-file type="file" accept="video/mp4,video/webm"></label><span data-community-filename>${ctx.dt("لم يتم اختيار ملف · MP4 أو WebM حتى 20 MB", "Aucun fichier · MP4 ou WebM jusqu’à 20 Mo")}</span></div></div>
    <button class="btn btn-primary" data-action="add-community-video">${ctx.dt("إضافة الفيديو", "Ajouter la vidéo")}</button>
    <p class="form-note">${ctx.dt("تظهر التغييرات في المتجر بعد النشر. يوتيوب يعمل داخل الصفحة؛ الروابط الأخرى تفتح مصدرها.", "Les changements apparaissent après publication. YouTube est intégré ; les autres liens ouvrent leur source.")}</p>
  </div></article>`;
}
/** @param {DashboardCtx} ctx */
export async function addCommunityVideo(ctx) {
  if (ctx.communityVideoAdding) return;
  ctx.communityVideoAdding = true;
  const button = /** @type {HTMLButtonElement|null} */ (ctx.$('[data-action="add-community-video"]'));
  if (button) button.disabled = true;
  try {
    const field = /** @type {HTMLInputElement|null} */ (ctx.$("#community-video-url"));
    const input = /** @type {HTMLInputElement|null} */ (ctx.$("#community-video-file"));
    const file = input?.files?.[0];
    if (file && field?.value.trim())
      throw new Error(ctx.dt("اختر ملفًا أو رابطًا، وليس الاثنين", "Choisissez un fichier ou un lien"));
    const url = file ? await ctx.R.uploadCommunityVideo(file) : field?.value.trim();
    const source = videoSource(url);
    if (!source)
      throw new Error(
        ctx.dt("أدخل رابط HTTPS صحيحًا أو اختر فيديو", "Saisissez un lien HTTPS valide ou choisissez une vidéo")
      );
    ctx.model.settings.communityVideos ||= [];
    ctx.model.settings.communityVideos.push({ url: String(url) });
    ctx.saveDraftNow();
    ctx.renderRoute();
    ctx.toast(ctx.dt("أُضيف الفيديو إلى المسودة", "Vidéo ajoutée au brouillon"), "good");
  } catch (error) {
    ctx.toast(error.message || String(error), "error");
  } finally {
    ctx.communityVideoAdding = false;
    if (button) button.disabled = false;
  }
}
/** @param {DashboardCtx} ctx @param {number} index */
export function removeCommunityVideo(ctx, index) {
  if (
    !Array.isArray(ctx.model.settings.communityVideos) ||
    !Number.isInteger(index) ||
    index < 0 ||
    index >= ctx.model.settings.communityVideos.length
  )
    return;
  ctx.model.settings.communityVideos.splice(index, 1);
  ctx.saveDraftNow();
  ctx.renderRoute();
}
