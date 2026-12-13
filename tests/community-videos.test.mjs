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
