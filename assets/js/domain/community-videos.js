// @ts-check
/** Only HTTPS links are allowed. YouTube URLs are converted to a restricted privacy-enhanced embed. @param {unknown} input */
export function videoSource(input) {
  try {
    const url = new URL(String(input || "").trim());
    if (url.protocol !== "https:" || url.username || url.password) return null;
    const host = url.hostname.toLowerCase();
    let id = "";
    if (host === "youtu.be") id = url.pathname.slice(1).split("/")[0];
    if (host === "www.youtube.com" || host === "youtube.com" || host === "m.youtube.com") {
      id = url.searchParams.get("v") || url.pathname.match(/^\/(?:shorts|embed)\/([^/]+)/)?.[1] || "";
    }
    if (/^[A-Za-z0-9_-]{11}$/.test(id)) return { kind: "youtube", url: `https://www.youtube-nocookie.com/embed/${id}` };
    if (/\.(mp4|webm|mov)(?:$)/i.test(url.pathname)) return { kind: "video", url: url.href };
    return { kind: "link", url: url.href };
  } catch {
    return null;
  }
}
