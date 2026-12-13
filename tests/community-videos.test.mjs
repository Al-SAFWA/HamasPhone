import test from "node:test";
import assert from "node:assert/strict";
import { videoSource } from "../assets/js/domain/community-videos.js";
import { addCommunityVideo, removeCommunityVideo } from "../assets/js/ui/dashboard/10c-community-videos.js";

test("video links validate protocol and embed YouTube only on allowlisted hosts", () => {
  assert.equal(videoSource("javascript:alert(1)"), null);
  assert.equal(videoSource("http://example.com/video.mp4"), null);
  assert.equal(videoSource("https://evil.test/watch?v=dQw4w9WgXcQ").kind, "link");
  assert.deepEqual(videoSource("https://youtu.be/dQw4w9WgXcQ"), {
    kind: "youtube",
    url: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"
  });
  assert.equal(videoSource("https://example.com/test.mp4?download=1").kind, "video");
});

test("add and remove a video changes the draft only, without deleting media", async () => {
  const events = [];
  const ctx = {
    model: { settings: {} },
    dt: (a) => a,
    $: (q) => (q === "#community-video-url" ? { value: "https://example.com/a.mp4" } : { files: [] }),
    R: {},
    saveDraftNow: () => events.push("save"),
    renderRoute: () => {},
    toast: () => {}
  };
  await addCommunityVideo(ctx);
  assert.deepEqual(ctx.model.settings.communityVideos, [{ url: "https://example.com/a.mp4" }]);
  removeCommunityVideo(ctx, 0);
  assert.deepEqual(ctx.model.settings.communityVideos, []);
  assert.deepEqual(events, ["save", "save"]);
});

test("added videos are playable above the add button and the file picker is styled", async () => {
  const { communityPanel } = await import("../assets/js/ui/dashboard/10c-community-videos.js");
  const ctx = {
    dt: (a) => a,
    esc: (value) => String(value ?? ""),
    model: { settings: { communityVideos: [{ url: "https://example.com/kept.mp4" }] } }
  };
  const html = communityPanel(ctx);
  assert.match(html, /<video controls preload="metadata"/);
  assert.match(html, /https:\/\/example\.com\/kept\.mp4/);
  assert.ok(html.indexOf("الفيديوهات المضافة") < html.indexOf('data-action="add-community-video"'));
  assert.ok(html.indexOf("<video controls") < html.indexOf('data-action="add-community-video"'));
  assert.match(html, /class="cv-pick-button"/);
  assert.match(html, /data-community-video-file/);
});

test("a second tap while a video is uploading does not upload it twice", async () => {
  let release;
  let uploads = 0;
  const pending = new Promise((resolve) => {
    release = resolve;
  });
  const ctx = {
    model: { settings: {} },
    dt: (a) => a,
    $: (q) =>
      q === "#community-video-url"
        ? { value: "" }
        : q === "#community-video-file"
          ? { files: [{ name: "movie.mp4" }] }
          : { disabled: false },
    R: {
      uploadCommunityVideo: async () => {
        uploads++;
        await pending;
        return "https://example.com/movie.mp4";
      }
    },
    saveDraftNow: () => {},
    renderRoute: () => {},
    toast: () => {}
  };
  const first = addCommunityVideo(ctx);
  await addCommunityVideo(ctx);
  assert.equal(uploads, 1);
  release();
  await first;
  assert.equal(ctx.model.settings.communityVideos.length, 1);
});
