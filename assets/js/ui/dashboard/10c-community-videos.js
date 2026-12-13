// @ts-check
import { videoSource } from "../../domain/community-videos.js";
/** @param {DashboardCtx} ctx */
export function communityPanel(ctx) {
  const videos = Array.isArray(ctx.model.settings.communityVideos) ? ctx.model.settings.communityVideos : [];
  const rows = videos
    .map(
      (v, i) =>
        `<div class="list-row"><span class="grow" dir="ltr">${ctx.esc(v.url)}</span><button class="btn btn-sm btn-soft" data-action="remove-community-video" data-index="${i}">${ctx.dt("حذف", "Supprimer")}</button></div>`
    )
    .join("");
  return `<article class="dash-card"><div class="dash-card-head"><h3>${ctx.dt("فيديوهات المجتمع", "Vidéos de la communauté")}</h3></div><div class="dash-card-body dash-form"><p>${ctx.dt("ارفع فيديو MP4 أو WebM حتى 20MB، أو أضف رابط HTTPS. يوتيوب يعمل داخل الصفحة؛ الروابط الأخرى تفتح مصدرها.", "Importez un MP4 ou WebM de 20 Mo maximum, ou ajoutez un lien HTTPS. YouTube est intégré ; les autres liens ouvrent leur source.")}</p><div class="field"><label>${ctx.dt("رابط الفيديو", "Lien vidéo")}</label><input id="community-video-url" type="url" dir="ltr" placeholder="https://..."></div><div class="field"><label>${ctx.dt("أو اختر فيديو من الجهاز", "Ou choisissez une vidéo")}</label><input id="community-video-file" type="file" accept="video/mp4,video/webm"></div><button class="btn btn-primary" data-action="add-community-video">${ctx.dt("إضافة الفيديو", "Ajouter la vidéo")}</button><div class="list-editor">${rows || `<p>${ctx.dt("لا توجد فيديوهات بعد", "Aucune vidéo")}</p>`}</div><p class="form-note">${ctx.dt("تظهر التغييرات في المتجر بعد النشر.", "Les changements apparaissent après publication.")}</p></div></article>`;
}
/** @param {DashboardCtx} ctx */
export async function addCommunityVideo(ctx) {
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
