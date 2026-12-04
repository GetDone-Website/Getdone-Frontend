import test from "node:test";
import assert from "node:assert/strict";
import { parseCanonicalMedia } from "../src/services/youtubePlayer.js";

test("parseCanonicalMedia menormalisasi video YouTube dari watch, youtu.be, dan embed", () => {
  const a = parseCanonicalMedia("https://www.youtube.com/watch?v=jfKfPfyJRdk&t=120s&si=abc");
  const b = parseCanonicalMedia("https://youtu.be/jfKfPfyJRdk?si=xyz");
  const c = parseCanonicalMedia("https://www.youtube.com/embed/jfKfPfyJRdk");

  assert.equal(a.canonicalKey, "yt_video:jfKfPfyJRdk");
  assert.equal(b.canonicalKey, "yt_video:jfKfPfyJRdk");
  assert.equal(c.canonicalKey, "yt_video:jfKfPfyJRdk");
  assert.equal(a.type, "video");
});

test("parseCanonicalMedia menormalisasi playlist YouTube dari URL watch+list dan playlist", () => {
  const a = parseCanonicalMedia("https://www.youtube.com/watch?v=abc12345678&list=PLFgquLnL59alCl_2TQvOiD5Vgm1hCaGSI");
  const b = parseCanonicalMedia("https://www.youtube.com/playlist?list=PLFgquLnL59alCl_2TQvOiD5Vgm1hCaGSI&si=123");

  assert.equal(a.canonicalKey, "yt_playlist:PLFgquLnL59alCl_2TQvOiD5Vgm1hCaGSI");
  assert.equal(b.canonicalKey, "yt_playlist:PLFgquLnL59alCl_2TQvOiD5Vgm1hCaGSI");
  assert.equal(a.type, "playlist");
});

test("parseCanonicalMedia menolak URL tidak valid", () => {
  assert.equal(parseCanonicalMedia("bukan-url"), null);
  assert.equal(parseCanonicalMedia("https://www.youtube.com/watch?v=short"), null);
});
