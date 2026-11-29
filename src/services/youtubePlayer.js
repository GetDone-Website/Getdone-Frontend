/**
 * Helper YouTube IFrame Player API & oEmbed metadata cache
 * untuk kontrol play/pause, durasi/seekbar, dan daftar antrean (queue) playlist.
 */

let apiPromise = null;
const oembedCache = new Map();

export function loadYouTubeIframeAPI() {
  if (typeof window === "undefined") return Promise.reject(new Error("No window"));
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (apiPromise) return apiPromise;

  apiPromise = new Promise((resolve) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof prev === "function") prev();
      resolve(window.YT);
    };
    if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
      const tag = document.createElement("script");
      tag.src = "https://www.youtube.com/iframe_api";
      tag.async = true;
      document.head.appendChild(tag);
    }
  });
  return apiPromise;
}

export function formatAudioTime(seconds) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export async function fetchYouTubeTrackMeta(videoId) {
  if (!videoId) return null;
  if (oembedCache.has(videoId)) return oembedCache.get(videoId);
  const fallback = {
    videoId,
    title: `Lagu (${videoId})`,
    author: "YouTube",
    thumbnail: `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
  };
  try {
    const res = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}&format=json`,
    );
    if (!res.ok) throw new Error("oEmbed failed");
    const data = await res.json();
    const meta = {
      videoId,
      title: data.title || fallback.title,
      author: data.author_name || "YouTube",
      thumbnail: data.thumbnail_url || fallback.thumbnail,
    };
    oembedCache.set(videoId, meta);
    return meta;
  } catch {
    oembedCache.set(videoId, fallback);
    return fallback;
  }
}
