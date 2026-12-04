import { readJSON, writeJSON } from "./storage.js";

/**
 * Helper YouTube IFrame Player API, oEmbed metadata cache,
 * normalisasi tautan kanonik, dan riwayat putar per akun.
 */

let apiPromise = null;
const oembedCache = new Map();
const MAX_HISTORY_ITEMS = 20;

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

export function parseCanonicalMedia(raw) {
  try {
    const url = new URL(String(raw || "").trim());
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    if (["youtu.be", "youtube.com", "m.youtube.com", "music.youtube.com", "youtube-nocookie.com"].includes(host)) {
      const playlistId = url.searchParams.get("list") || "";
      if (playlistId && /^[A-Za-z0-9_-]{10,100}$/.test(playlistId)) {
        return {
          type: "playlist",
          id: playlistId,
          canonicalKey: `yt_playlist:${playlistId}`,
          cleanUrl: `https://www.youtube.com/playlist?list=${playlistId}`,
        };
      }
      let videoId = "";
      if (host === "youtu.be") videoId = url.pathname.split("/").filter(Boolean)[0] || "";
      else
        videoId =
          url.searchParams.get("v") || url.pathname.match(/^\/(?:embed|shorts|live)\/([^/?]+)/)?.[1] || "";
      if (/^[A-Za-z0-9_-]{11}$/.test(videoId)) {
        return {
          type: "video",
          id: videoId,
          canonicalKey: `yt_video:${videoId}`,
          cleanUrl: `https://www.youtube.com/watch?v=${videoId}`,
        };
      }
      return null;
    }

    // URL audio langsung lainnya: bersihkan parameter tracking
    if (url.protocol === "http:" || url.protocol === "https:") {
      ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "si", "feature", "pp"].forEach((p) =>
        url.searchParams.delete(p),
      );
      const cleanUrl = url.toString();
      return {
        type: "audio",
        id: cleanUrl,
        canonicalKey: `audio:${cleanUrl}`,
        cleanUrl,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function fetchYouTubeTrackMeta(videoId) {
  if (!videoId) return null;
  if (oembedCache.has(`v:${videoId}`)) return oembedCache.get(`v:${videoId}`);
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
    oembedCache.set(`v:${videoId}`, meta);
    return meta;
  } catch {
    oembedCache.set(`v:${videoId}`, fallback);
    return fallback;
  }
}

export async function fetchYouTubePlaylistMeta(playlistId) {
  if (!playlistId) return null;
  if (oembedCache.has(`p:${playlistId}`)) return oembedCache.get(`p:${playlistId}`);
  const fallback = {
    playlistId,
    title: `Playlist (${playlistId.slice(0, 10)}…)`,
    author: "YouTube Playlist",
    thumbnail: "",
  };
  try {
    const res = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/playlist?list=${playlistId}`)}&format=json`,
    );
    if (!res.ok) throw new Error("oEmbed failed");
    const data = await res.json();
    const meta = {
      playlistId,
      title: data.title || fallback.title,
      author: data.author_name || "YouTube Playlist",
      thumbnail: data.thumbnail_url || "",
    };
    oembedCache.set(`p:${playlistId}`, meta);
    return meta;
  } catch {
    oembedCache.set(`p:${playlistId}`, fallback);
    return fallback;
  }
}

const historyKey = (userKey) => `getdone_media_history_${userKey}`;

export function loadMediaHistory(userKey) {
  if (!userKey) return [];
  const rows = readJSON(historyKey(userKey), []);
  return Array.isArray(rows) ? rows : [];
}

export function upsertMediaHistory(userKey, entry) {
  if (!userKey || !entry?.canonicalKey) return [];
  const current = loadMediaHistory(userKey);
  const existing = current.find((item) => item.canonicalKey === entry.canonicalKey);
  const nowIso = new Date().toISOString();
  const merged = {
    id: existing?.id || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    canonicalKey: entry.canonicalKey,
    url: entry.url || existing?.url || "",
    title: entry.title || existing?.title || "Media Fokus",
    type: entry.type || existing?.type || "video",
    thumbnailUrl: entry.thumbnailUrl || existing?.thumbnailUrl || "",
    lastPlayedAt: entry.lastPlayedAt || nowIso,
    playCount: existing ? (Number(existing.playCount) || 1) + (entry.increment ? 1 : 0) : 1,
  };
  const next = [merged, ...current.filter((item) => item.canonicalKey !== entry.canonicalKey)].slice(0, MAX_HISTORY_ITEMS);
  writeJSON(historyKey(userKey), next);
  return next;
}

export function removeMediaHistoryItem(userKey, id) {
  if (!userKey) return [];
  const next = loadMediaHistory(userKey).filter((item) => item.id !== id);
  writeJSON(historyKey(userKey), next);
  return next;
}

export function clearMediaHistory(userKey) {
  if (!userKey) return [];
  writeJSON(historyKey(userKey), []);
  return [];
}
