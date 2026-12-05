/**
 * PomodoroContext — state timer global yang persisten saat navigasi antar halaman.
 * Menyediakan timer, musik YouTube (termasuk skip playlist), mini-player,
 * serta Document Picture-in-Picture agar mini-player tetap terlihat di atas aplikasi lain.
 */
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "../hooks/useAuth.js";
import { ROUTES } from "../utils/constants.js";
import { readJSON, writeJSON } from "../services/storage.js";
import {
  clampNumber,
  loadFocusSettings,
  loadSettingsHidden,
  logFocusSession,
  saveFocusSettings,
  saveSettingsHidden,
} from "../services/focusService.js";
import { loadPreferences } from "../services/preferencesService.js";
import { playAlarm, sendPomodoroNotification, stopAlarm } from "../services/alarmSound.js";
import {
  clearMediaHistory,
  fetchYouTubePlaylistMeta,
  fetchYouTubeTrackMeta,
  loadMediaHistory,
  loadYouTubeIframeAPI,
  parseCanonicalMedia,
  removeMediaHistoryItem,
  upsertMediaHistory,
} from "../services/youtubePlayer.js";
import { loadTasks } from "../services/taskService.js";

const pomodoroStorageKey = (userKey) => (userKey ? `getdone_pomodoro_${userKey}` : null);
const audioStorageKey = (userKey) => (userKey ? `getdone_audio_${userKey}` : null);

// ─── Helpers ────────────────────────────────────────────────────────────────

const MODES = ["focus", "short", "long"];

function durationFor(mode, s) {
  if (mode === "focus") return s.focusMinutes * 60;
  if (mode === "long") return Math.min(120, s.breakMinutes * 2) * 60;
  return s.breakMinutes * 60;
}

function modeLabel(mode, s) {
  if (mode === "focus") return `Fokus (${s.focusMinutes}m)`;
  if (mode === "short") return `Jeda (${s.breakMinutes}m)`;
  return `Panjang (${Math.min(120, s.breakMinutes * 2)}m)`;
}

function parseYouTubeTarget(raw) {
  try {
    const url = new URL(raw);
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    if (!["youtu.be", "youtube.com", "m.youtube.com", "music.youtube.com", "youtube-nocookie.com"].includes(host))
      return null;
    const playlistId = url.searchParams.get("list") || "";
    if (playlistId && /^[A-Za-z0-9_-]{10,100}$/.test(playlistId)) return { type: "playlist", id: playlistId };
    let videoId = "";
    if (host === "youtu.be") videoId = url.pathname.split("/").filter(Boolean)[0] || "";
    else
      videoId =
        url.searchParams.get("v") || url.pathname.match(/^\/(?:embed|shorts|live)\/([^/?]+)/)?.[1] || "";
    return /^[A-Za-z0-9_-]{11}$/.test(videoId) ? { type: "video", id: videoId } : null;
  } catch {
    return null;
  }
}

const ytEmbedSrc = (t) =>
  t.type === "playlist"
    ? `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(t.id)}&autoplay=1&controls=0&playsinline=1&enablejsapi=1`
    : `https://www.youtube-nocookie.com/embed/${t.id}?autoplay=1&controls=0&loop=1&playlist=${t.id}&playsinline=1&enablejsapi=1`;

// ─── Context ─────────────────────────────────────────────────────────────────

const PomodoroContext = createContext(null);

export function usePomodoroContext() {
  const ctx = useContext(PomodoroContext);
  if (!ctx) throw new Error("usePomodoroContext must be used inside PomodoroProvider");
  return ctx;
}

function readInitialRuntime(settings, userKey) {
  const key = pomodoroStorageKey(userKey);
  const saved = key ? readJSON(key, null) : null;
  const fallbackDur = durationFor("focus", settings);
  if (!saved || typeof saved !== "object") {
    return {
      mode: "focus",
      duration: fallbackDur,
      remaining: fallbackDur,
      running: false,
      paused: false,
      completed: 0,
      selectedTaskId: "",
      endTimeMs: null,
      stateLabel: "Siap Belajar",
    };
  }
  const mode = MODES.includes(saved.mode) ? saved.mode : "focus";
  const duration = Number(saved.duration) > 0 ? Number(saved.duration) : durationFor(mode, settings);
  const completed = clampNumber(saved.completed, 0, 0, settings.sessions);
  const selectedTaskId = typeof saved.selectedTaskId === "string" ? saved.selectedTaskId : "";

  if (saved.running && Number(saved.endTimeMs) > 0) {
    const left = Math.max(0, Math.ceil((Number(saved.endTimeMs) - Date.now()) / 1000));
    if (left > 0) {
      return {
        mode,
        duration,
        remaining: left,
        running: true,
        paused: false,
        completed,
        selectedTaskId,
        endTimeMs: Number(saved.endTimeMs),
        stateLabel: mode === "focus" ? "Sedang Fokus" : "Sedang Istirahat",
      };
    }
    return {
      mode,
      duration,
      remaining: duration,
      running: false,
      paused: false,
      completed,
      selectedTaskId,
      endTimeMs: null,
      stateLabel: mode === "focus" ? "Siap Belajar" : "Waktunya Istirahat",
    };
  }

  if (saved.paused && Number(saved.remaining) > 0) {
    return {
      mode,
      duration,
      remaining: Math.min(duration, Math.max(1, Math.floor(Number(saved.remaining)))),
      running: false,
      paused: true,
      completed,
      selectedTaskId,
      endTimeMs: null,
      stateLabel: "Dijeda",
    };
  }

  return {
    mode,
    duration,
    remaining: duration,
    running: false,
    paused: false,
    completed,
    selectedTaskId,
    endTimeMs: null,
    stateLabel: mode === "focus" ? "Siap Belajar" : "Waktunya Istirahat",
  };
}

function readInitialAudio(userKey) {
  const key = audioStorageKey(userKey);
  const saved = key ? readJSON(key, null) : null;
  if (!saved || typeof saved !== "object" || !saved.ytTarget?.id) {
    return {
      ytUrl: "",
      ytTarget: null,
      ytSrc: "",
      wasPlaying: false,
      currentTime: 0,
      volume: 100,
      muted: false,
    };
  }
  const target = saved.ytTarget;
  return {
    ytUrl: typeof saved.ytUrl === "string" ? saved.ytUrl : "",
    ytTarget: target,
    ytSrc: ytEmbedSrc(target),
    wasPlaying: saved.isPlaying === true,
    currentTime: Math.max(0, Number(saved.currentTime) || 0),
    volume: clampNumber(saved.volume, 100, 0, 100),
    muted: saved.muted === true,
  };
}

export function PomodoroProvider({ children }) {
  const { session, isLoggedIn } = useAuth();
  const userScopeKey = isLoggedIn ? String(session?.id || session?.email || "default").toLowerCase() : null;
  const userScopeRef = useRef(userScopeKey);
  userScopeRef.current = userScopeKey;
  const loadedScopeRef = useRef(userScopeKey);

  const navigate = useNavigate();
  const { pathname } = useLocation();
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;

  // ── Settings ──
  const [settings, setSettings] = useState(loadFocusSettings);
  const [draft, setDraft] = useState(() => {
    const s = loadFocusSettings();
    return { focus: String(s.focusMinutes), rest: String(s.breakMinutes), sessions: String(s.sessions) };
  });
  const [settingsHidden, setSettingsHidden] = useState(loadSettingsHidden);

  // ── Timer core (dipulihkan dari localStorage per akun agar bertahan saat refresh) ──
  const [initialRuntime] = useState(() => readInitialRuntime(loadFocusSettings(), userScopeKey));
  const [mode, setMode] = useState(initialRuntime.mode);
  const [remaining, setRemaining] = useState(initialRuntime.remaining);
  const [duration, setDuration] = useState(initialRuntime.duration);
  const [running, setRunning] = useState(initialRuntime.running);
  const [paused, setPaused] = useState(initialRuntime.paused);
  const [completed, setCompleted] = useState(initialRuntime.completed);
  const [stateLabel, setStateLabel] = useState(initialRuntime.stateLabel);
  const endTimeRef = useRef(initialRuntime.endTimeMs);
  const activeRef = useRef(initialRuntime.running || initialRuntime.paused);
  activeRef.current = running || paused;
  const [message, setMessage] = useState({
    text: "Timer menggunakan pengaturan yang tersimpan di browser ini.",
    warn: false,
  });
  const [alarmToast, setAlarmToast] = useState(null); // { id, title, body }

  const dismissAlarmToast = useCallback(() => {
    stopAlarm();
    setAlarmToast(null);
  }, []);

  // ── Task ──
  const [tasks, setTasks] = useState(loadTasks);
  useEffect(() => {
    const syncTasks = () => setTasks(loadTasks());
    window.addEventListener("getdone:tasks-changed", syncTasks);
    window.addEventListener("storage", syncTasks);
    return () => {
      window.removeEventListener("getdone:tasks-changed", syncTasks);
      window.removeEventListener("storage", syncTasks);
    };
  }, []);
  const inProgress = tasks.filter((t) => t.status === "in_progress");
  const [selectedTaskId, setSelectedTaskId] = useState(initialRuntime.selectedTaskId);
  const [taskTouched, setTaskTouched] = useState(false);
  const selectedTask = tasks.find((t) => String(t.id) === String(selectedTaskId));
  const focusOnTask = useCallback((taskId) => {
    setTasks(loadTasks());
    setTaskTouched(false);
    setSelectedTaskId(taskId ? String(taskId) : "");
  }, []);

  // ── YouTube Audio (YT.Player API + persistensi refresh per akun) ──
  const [initialAudio] = useState(() => readInitialAudio(userScopeKey));
  const [mediaHistory, setMediaHistory] = useState(() => loadMediaHistory(userScopeKey));
  const [ytUrl, setYtUrl] = useState(initialAudio.ytUrl);
  const [ytTarget, setYtTarget] = useState(initialAudio.ytTarget); // { type: "video"|"playlist", id }
  const [ytSrc, setYtSrc] = useState(initialAudio.ytSrc);
  const [ytMessage, setYtMessage] = useState({
    text: initialAudio.ytSrc
      ? "Audio dipulihkan dari sesi sebelumnya."
      : "Audio diputar setelah tombol ditekan, sesuai kebijakan autoplay browser.",
    warn: false,
  });
  const [ytPlaying, setYtPlaying] = useState(false);
  const [ytCurrentTime, setYtCurrentTime] = useState(initialAudio.currentTime);
  const [ytDuration, setYtDuration] = useState(0);
  const [ytVolume, setYtVolume] = useState(initialAudio.volume);
  const [ytMuted, setYtMuted] = useState(initialAudio.muted);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [ytTrackInfo, setYtTrackInfo] = useState(null); // { videoId, title, author, thumbnail }
  const [ytPlaylistIds, setYtPlaylistIds] = useState([]);
  const [ytPlaylistIndex, setYtPlaylistIndex] = useState(0);
  const [ytQueue, setYtQueue] = useState([]); // [{ index, videoId, title, author, thumbnail }]
  const ytMountRef = useRef(null);
  const ytPlayerRef = useRef(null);
  const pendingResumeTimeRef = useRef(initialAudio.currentTime);
  const shouldAutoResumeRef = useRef(initialAudio.wasPlaying);

  // ── Document Picture-in-Picture (Always-on-Top Mini Player) ──
  const isPipSupported = typeof window !== "undefined" && "documentPictureInPicture" in window;
  const [pipWindow, setPipWindow] = useState(null);

  const closePip = useCallback(() => {
    setPipWindow((prev) => {
      if (prev && !prev.closed) prev.close();
      return null;
    });
  }, []);

  const openPip = useCallback(async () => {
    if (!isPipSupported) return;
    if (pipWindow && !pipWindow.closed) {
      pipWindow.focus();
      return;
    }
    try {
      const win = await window.documentPictureInPicture.requestWindow({
        width: 340,
        height: 310,
      });

      // Salin stylesheet dari halaman utama agar tampilan konsisten
      for (const sheet of document.styleSheets) {
        try {
          if (sheet.href) {
            const link = win.document.createElement("link");
            link.rel = "stylesheet";
            link.href = sheet.href;
            win.document.head.appendChild(link);
          } else if (sheet.cssRules) {
            const style = win.document.createElement("style");
            style.textContent = [...sheet.cssRules].map((r) => r.cssText).join("\n");
            win.document.head.appendChild(style);
          }
        } catch {
          /* Abaikan stylesheet cross-origin */
        }
      }

      if (document.documentElement.classList.contains("dark")) {
        win.document.documentElement.classList.add("dark");
      }
      if (document.documentElement.style.fontSize) {
        win.document.documentElement.style.fontSize = document.documentElement.style.fontSize;
      }
      win.document.title = "Pomodoro Mini | GetDone";
      win.document.body.style.margin = "0";
      win.document.body.style.overflow = "hidden";

      win.addEventListener("pagehide", () => {
        setPipWindow(null);
        // Jika PiP ditutup saat timer masih aktif/dijeda, arahkan ke halaman timer tanpa menghentikan waktu
        if (activeRef.current && pathnameRef.current !== ROUTES.analytics) {
          navigate(ROUTES.analytics);
        }
      });

      setPipWindow(win);
    } catch (err) {
      console.warn("Gagal membuka mode mengambang (Picture-in-Picture):", err);
    }
  }, [isPipSupported, pipWindow, navigate]);

  // Sinkronkan tema (dark/light) & ukuran font secara real-time ke jendela PiP saat berubah
  useEffect(() => {
    if (!pipWindow || pipWindow.closed) return undefined;
    const syncRoot = () => {
      if (pipWindow.closed) return;
      pipWindow.document.documentElement.classList.toggle(
        "dark",
        document.documentElement.classList.contains("dark"),
      );
      if (document.documentElement.style.fontSize) {
        pipWindow.document.documentElement.style.fontSize = document.documentElement.style.fontSize;
      }
    };
    syncRoot();
    const observer = new MutationObserver(syncRoot);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "style"],
    });
    return () => observer.disconnect();
  }, [pipWindow]);

  // Tutup PiP saat unmount
  useEffect(() => () => {
    if (pipWindow && !pipWindow.closed) pipWindow.close();
  }, [pipWindow]);

  // ── Countdown berbasis timestamp agar akurat meski tab di-background atau halaman di-refresh ──
  useEffect(() => {
    if (!running) return undefined;
    if (!endTimeRef.current) {
      endTimeRef.current = Date.now() + remaining * 1000;
    }
    const id = window.setInterval(() => {
      const left = Math.max(0, Math.ceil((endTimeRef.current - Date.now()) / 1000));
      setRemaining(left);
    }, 500);
    return () => window.clearInterval(id);
  }, [running]);

  // Simpan state timer ke localStorage per akun setiap kali berubah
  useEffect(() => {
    const key = pomodoroStorageKey(userScopeKey);
    if (!key || loadedScopeRef.current !== userScopeKey) return;
    writeJSON(key, {
      mode,
      duration,
      remaining,
      running,
      paused,
      completed,
      selectedTaskId,
      endTimeMs: running ? endTimeRef.current : null,
    });
  }, [userScopeKey, mode, duration, remaining, running, paused, completed, selectedTaskId]);

  // Sinkronkan pengaturan Pomodoro jika diubah dari halaman Profil
  useEffect(() => {
    const onSettingsChanged = (e) => {
      const next = e.detail || loadFocusSettings();
      setSettings(next);
      setDraft({ focus: String(next.focusMinutes), rest: String(next.breakMinutes), sessions: String(next.sessions) });
      if (!running && !paused) {
        const nextDur = durationFor(mode, next);
        setDuration(nextDur);
        setRemaining(nextDur);
      }
    };
    window.addEventListener("getdone:focus-settings-changed", onSettingsChanged);
    return () => window.removeEventListener("getdone:focus-settings-changed", onSettingsChanged);
  }, [running, paused, mode]);

  // ── switchMode ──
  const switchMode = useCallback(
    (nextMode, s = settings) => {
      const next = durationFor(nextMode, s);
      endTimeRef.current = null;
      setRunning(false);
      setPaused(false);
      setMode(nextMode);
      setDuration(next);
      setRemaining(next);
      setStateLabel(nextMode === "focus" ? "Siap Belajar" : "Waktunya Istirahat");
    },
    [settings],
  );

  // ── beginPhase ──
  const beginPhase = useCallback(
    (nextMode, s = settings) => {
      const next = durationFor(nextMode, s);
      endTimeRef.current = Date.now() + next * 1000;
      setMode(nextMode);
      setDuration(next);
      setRemaining(next);
      setPaused(false);
      setRunning(true);
      setStateLabel(nextMode === "focus" ? "Sedang Fokus" : "Sedang Istirahat");
    },
    [settings],
  );

  // ── Phase completion ──
  useEffect(() => {
    if (!running || remaining > 0) return;
    setRunning(false);
    setPaused(false);
    const prefs = loadPreferences();
    playAlarm({
      sound: prefs.alarmSound,
      volume: prefs.alarmVolume,
      customSrc: prefs.customAlarmDataUrl,
    });

    if (mode === "focus") {
      const total = Math.min(settings.sessions, completed + 1);
      setCompleted(total);
      logFocusSession({
        taskId: selectedTaskId,
        taskTitle: selectedTask?.title,
        durationMinutes: settings.focusMinutes,
      });
      const toastTitle = "Sesi Fokus Selesai!";
      const toastBody =
        total >= settings.sessions
          ? `Selamat! ${total} sesi fokus telah tercapai.`
          : `Sesi ${total}/${settings.sessions} selesai. Waktunya istirahat sejenak.`;
      setAlarmToast({ id: Date.now(), title: toastTitle, body: toastBody });
      toast.success(`${toastTitle} ${toastBody}`);
      if (prefs.desktopNotification) {
        sendPomodoroNotification(toastTitle, toastBody);
      }
      if (total >= settings.sessions) {
        setStateLabel("Target sesi tercapai!");
        setMessage({
          text: `Selesai ${total} sesi fokus. Terapkan pengaturan baru untuk memulai siklus lainnya.`,
          warn: false,
        });
        return;
      }
      if (settings.autoStart) {
        beginPhase("short");
        setMessage({
          text: `Sesi fokus ${total}/${settings.sessions} selesai. Waktu istirahat dimulai otomatis.`,
          warn: false,
        });
        return;
      }
      switchMode("short");
      setStateLabel("Fokus selesai · waktunya istirahat");
      setMessage({
        text: `Sesi fokus ${total}/${settings.sessions} selesai. Mulai timer jeda saat siap.`,
        warn: false,
      });
    } else {
      const toastTitle = "Waktu Istirahat Selesai!";
      const toastBody = "Saatnya kembali ke sesi fokus berikutnya.";
      setAlarmToast({ id: Date.now(), title: toastTitle, body: toastBody });
      toast.success(`${toastTitle} ${toastBody}`);
      if (prefs.desktopNotification) {
        sendPomodoroNotification(toastTitle, toastBody);
      }
      if (settings.autoStart) {
        beginPhase("focus");
        setMessage({ text: "Waktu istirahat selesai. Sesi fokus berikutnya dimulai otomatis.", warn: false });
        return;
      }
      switchMode("focus");
      setStateLabel("Istirahat selesai · siap fokus");
      setMessage({ text: "Waktu istirahat selesai. Mulai sesi fokus berikutnya saat siap.", warn: false });
    }
  }, [running, remaining, mode, completed, settings, selectedTaskId, selectedTask, switchMode, beginPhase]);

  // ── Timer controls ──
  const start = useCallback(() => {
    if (running) return;
    if (mode === "focus" && completed >= settings.sessions) {
      setMessage({
        text: "Target sesi telah tercapai. Ubah atau terapkan pengaturan untuk memulai siklus baru.",
        warn: false,
      });
      return;
    }
    setAlarmToast(null);
    const prefs = loadPreferences();
    if (prefs.desktopNotification && "Notification" in window && Notification.permission === "default") {
      Notification.requestPermission().catch(() => {});
    }
    const baseSec = remaining <= 0 ? duration : remaining;
    if (remaining <= 0) setRemaining(duration);
    endTimeRef.current = Date.now() + baseSec * 1000;
    setRunning(true);
    setPaused(false);
    setStateLabel(mode === "focus" ? "Sedang Fokus" : "Sedang Istirahat");
  }, [running, mode, completed, settings, remaining, duration]);

  const pause = useCallback(() => {
    endTimeRef.current = null;
    setRunning(false);
    setPaused(true);
    setStateLabel("Dijeda");
  }, []);

  const reset = useCallback(() => {
    endTimeRef.current = null;
    setRunning(false);
    setPaused(false);
    setRemaining(duration);
    setStateLabel(mode === "focus" ? "Siap Belajar" : "Waktunya Istirahat");
  }, [duration, mode]);

  const stopAll = useCallback(() => {
    endTimeRef.current = null;
    setRunning(false);
    setPaused(false);
    setRemaining(duration);
    setYtSrc("");
    setYtTarget(null);
    setStateLabel("Siap Belajar");
    closePip();
  }, [closePip, duration]);

  // ── Settings ──
  const applySettings = useCallback(() => {
    const focus = Number(draft.focus);
    const rest = Number(draft.rest);
    const sessions = Number(draft.sessions);
    const valid =
      Number.isInteger(focus) && focus >= 1 && focus <= 120 &&
      Number.isInteger(rest) && rest >= 1 && rest <= 60 &&
      Number.isInteger(sessions) && sessions >= 1 && sessions <= 12;
    if (!valid) {
      setMessage({ text: "Gunakan fokus 1–120 menit, istirahat 1–60 menit, dan 1–12 sesi.", warn: true });
      return;
    }
    const next = {
      focusMinutes: clampNumber(focus, 25, 1, 120),
      breakMinutes: clampNumber(rest, 5, 1, 60),
      sessions: clampNumber(sessions, 4, 1, 12),
      autoStart: settings.autoStart,
    };
    setSettings(next);
    setCompleted(0);
    if (!saveFocusSettings(next)) console.warn("Pengaturan timer tidak tersimpan.");
    setMessage({ text: "Pengaturan diterapkan dan disimpan di browser ini.", warn: false });
    switchMode("focus", next);
  }, [draft, settings, switchMode]);

  const changeAutoStart = useCallback(
    (autoStart) => {
      const next = { ...settings, autoStart };
      setSettings(next);
      if (!saveFocusSettings(next)) console.warn("Pengaturan timer tidak tersimpan.");
      setMessage({
        text: autoStart
          ? "Mode otomatis aktif: fase fokus dan istirahat berganti sendiri sampai target sesi tercapai."
          : "Mode manual aktif: tekan Mulai setiap kali fase baru akan dijalankan.",
        warn: false,
      });
    },
    [settings],
  );

  const toggleSettings = useCallback(() => {
    setSettingsHidden((h) => {
      saveSettingsHidden(!h);
      return !h;
    });
  }, []);

  const setDraftField = useCallback(
    (name) => (e) => setDraft((d) => ({ ...d, [name]: e.target.value })),
    [],
  );

  // ── YouTube IFrame Player API lifecycle ──
  const syncPlayerSnapshot = useCallback((player) => {
    if (!player) return;
    try {
      const dur = Number(player.getDuration?.()) || 0;
      const cur = Number(player.getCurrentTime?.()) || 0;
      if (dur > 0) setYtDuration(dur);
      setYtCurrentTime(cur);

      const vData = player.getVideoData?.();
      if (vData?.video_id) {
        setYtTrackInfo({
          videoId: vData.video_id,
          title: vData.title || `Lagu (${vData.video_id})`,
          author: vData.author || "YouTube",
          thumbnail: `https://i.ytimg.com/vi/${vData.video_id}/mqdefault.jpg`,
        });
      }
      const list = player.getPlaylist?.();
      if (Array.isArray(list) && list.length > 0) {
        setYtPlaylistIds(list);
        const idx = Number(player.getPlaylistIndex?.());
        if (Number.isFinite(idx) && idx >= 0) setYtPlaylistIndex(idx);
      }
    } catch {
      /* abaikan jika player belum siap */
    }
  }, []);

  useEffect(() => {
    if (!ytTarget || !ytMountRef.current) return undefined;
    let cancelled = false;

    const mountEl = ytMountRef.current;
    mountEl.innerHTML = "";
    const hostDiv = document.createElement("div");
    mountEl.appendChild(hostDiv);

    loadYouTubeIframeAPI().then((YT) => {
      if (cancelled || !hostDiv.isConnected) return;
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {
          /* abaikan */
        }
        ytPlayerRef.current = null;
      }

      const config =
        ytTarget.type === "playlist"
          ? {
              height: "200",
              width: "200",
              playerVars: {
                listType: "playlist",
                list: ytTarget.id,
                autoplay: 1,
                controls: 0,
                playsinline: 1,
                enablejsapi: 1,
              },
            }
          : {
              height: "200",
              width: "200",
              videoId: ytTarget.id,
              playerVars: {
                autoplay: 1,
                controls: 0,
                loop: 1,
                playlist: ytTarget.id,
                playsinline: 1,
                enablejsapi: 1,
              },
            };

      ytPlayerRef.current = new YT.Player(hostDiv, {
        ...config,
        events: {
          onReady: (e) => {
            if (cancelled) return;
            const p = e.target;
            p.setVolume?.(ytVolume);
            if (ytMuted) p.mute?.();
            else p.unMute?.();

            const resumeAt = pendingResumeTimeRef.current;
            if (resumeAt > 1) {
              p.seekTo?.(resumeAt, true);
              pendingResumeTimeRef.current = 0;
            }
            if (shouldAutoResumeRef.current) {
              p.playVideo?.();
              window.setTimeout(() => {
                if (cancelled || !shouldAutoResumeRef.current) return;
                const state = p.getPlayerState?.();
                if (state !== YT.PlayerState.PLAYING) {
                  setAutoplayBlocked(true);
                }
              }, 1300);
            }
            syncPlayerSnapshot(p);
          },
          onStateChange: (e) => {
            if (cancelled) return;
            const st = e.data;
            if (st === YT.PlayerState.PLAYING) {
              shouldAutoResumeRef.current = false;
              setAutoplayBlocked(false);
              setYtPlaying(true);
              syncPlayerSnapshot(e.target);
            } else if (st === YT.PlayerState.PAUSED || st === YT.PlayerState.ENDED) {
              setYtPlaying(false);
              syncPlayerSnapshot(e.target);
            }
          },
        },
      });
    });

    return () => {
      cancelled = true;
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {
          /* abaikan */
        }
        ytPlayerRef.current = null;
      }
      setYtPlaying(false);
    };
  }, [ytTarget, syncPlayerSnapshot]);

  // Update progress bar waktu lagu tiap 500ms saat diputar
  useEffect(() => {
    if (!ytPlaying) return undefined;
    const id = window.setInterval(() => {
      const p = ytPlayerRef.current;
      if (!p) return;
      try {
        const cur = Number(p.getCurrentTime?.()) || 0;
        const dur = Number(p.getDuration?.()) || 0;
        setYtCurrentTime(cur);
        if (dur > 0) setYtDuration(dur);
      } catch {
        /* abaikan */
      }
    }, 500);
    return () => window.clearInterval(id);
  }, [ytPlaying]);

  // Persistensi state audio ke localStorage per akun (saat berubah & tiap 2 detik saat diputar)
  const persistAudioSnapshot = useCallback(
    (overrideTime) => {
      const key = audioStorageKey(userScopeKey);
      if (!key || loadedScopeRef.current !== userScopeKey) return;
      if (!ytTarget) {
        writeJSON(key, null);
        return;
      }
      const p = ytPlayerRef.current;
      const cur =
        overrideTime !== undefined
          ? overrideTime
          : Number(p?.getCurrentTime?.()) || ytCurrentTime || 0;
      writeJSON(key, {
        ytUrl,
        ytTarget,
        isPlaying: ytPlaying || shouldAutoResumeRef.current,
        currentTime: cur,
        volume: ytVolume,
        muted: ytMuted,
      });
    },
    [userScopeKey, ytUrl, ytTarget, ytPlaying, ytCurrentTime, ytVolume, ytMuted],
  );

  useEffect(() => {
    persistAudioSnapshot();
  }, [ytTarget, ytPlaying, ytVolume, ytMuted, ytUrl]);

  useEffect(() => {
    if (!ytPlaying || !ytTarget) return undefined;
    const id = window.setInterval(() => persistAudioSnapshot(), 2000);
    return () => window.clearInterval(id);
  }, [ytPlaying, ytTarget, persistAudioSnapshot]);

  const resumeAutoplay = useCallback(() => {
    const p = ytPlayerRef.current;
    shouldAutoResumeRef.current = true;
    setAutoplayBlocked(false);
    if (p) {
      try {
        p.playVideo?.();
        setYtPlaying(true);
      } catch {
        /* abaikan */
      }
    }
  }, []);

  // Jika autoplay diblokir browser setelah refresh, lanjutkan otomatis pada interaksi pertama
  useEffect(() => {
    if (!autoplayBlocked) return undefined;
    const unlock = () => resumeAutoplay();
    document.addEventListener("pointerdown", unlock, { once: true });
    document.addEventListener("keydown", unlock, { once: true });
    return () => {
      document.removeEventListener("pointerdown", unlock);
      document.removeEventListener("keydown", unlock);
    };
  }, [autoplayBlocked, resumeAutoplay]);

  // Ambil judul & thumbnail lagu untuk daftar Queue playlist via oEmbed
  useEffect(() => {
    if (!ytPlaylistIds.length) {
      setYtQueue([]);
      return undefined;
    }
    let cancelled = false;
    const startIdx = Math.max(0, ytPlaylistIndex - 2);
    const endIdx = Math.min(ytPlaylistIds.length, startIdx + 25);
    const slice = ytPlaylistIds.slice(startIdx, endIdx).map((videoId, i) => ({
      index: startIdx + i,
      videoId,
    }));

    // Tampilkan placeholder dulu agar responsif
    setYtQueue(
      slice.map((item) => ({
        index: item.index,
        videoId: item.videoId,
        title: `Lagu #${item.index + 1}`,
        author: "Memuat...",
        thumbnail: `https://i.ytimg.com/vi/${item.videoId}/mqdefault.jpg`,
      })),
    );

    Promise.all(
      slice.map(async (item) => {
        const meta = await fetchYouTubeTrackMeta(item.videoId);
        return { index: item.index, ...meta };
      }),
    ).then((resolved) => {
      if (!cancelled) setYtQueue(resolved);
    });

    return () => {
      cancelled = true;
    };
  }, [ytPlaylistIds, ytPlaylistIndex]);

  const toggleYtPlay = useCallback(() => {
    const p = ytPlayerRef.current;
    if (!p) return;
    try {
      if (ytPlaying) {
        p.pauseVideo?.();
        setYtPlaying(false);
      } else {
        p.playVideo?.();
        setYtPlaying(true);
      }
    } catch {
      /* abaikan */
    }
  }, [ytPlaying]);

  const seekYt = useCallback((seconds) => {
    const p = ytPlayerRef.current;
    const targetSec = Math.max(0, Number(seconds) || 0);
    setYtCurrentTime(targetSec);
    if (!p) return;
    try {
      p.seekTo?.(targetSec, true);
    } catch {
      /* abaikan */
    }
  }, []);

  const skipNextTrack = useCallback(() => {
    ytPlayerRef.current?.nextVideo?.();
  }, []);

  const skipPrevTrack = useCallback(() => {
    ytPlayerRef.current?.previousVideo?.();
  }, []);

  const playTrackAt = useCallback((index) => {
    ytPlayerRef.current?.playVideoAt?.(index);
  }, []);

  const setYtVolumeLevel = useCallback((vol) => {
    const v = clampNumber(vol, 100, 0, 100);
    setYtVolume(v);
    try {
      ytPlayerRef.current?.setVolume?.(v);
      if (v > 0 && ytMuted) {
        ytPlayerRef.current?.unMute?.();
        setYtMuted(false);
      }
    } catch {
      /* abaikan */
    }
  }, [ytMuted]);

  const toggleYtMute = useCallback(() => {
    setYtMuted((prev) => {
      const next = !prev;
      try {
        if (next) ytPlayerRef.current?.mute?.();
        else ytPlayerRef.current?.unMute?.();
      } catch {
        /* abaikan */
      }
      return next;
    });
  }, []);

  // Isolasi state per akun: saat logout hentikan & reset memori tanpa menimpa data akun lama; saat ganti akun muat data akun baru.
  useEffect(() => {
    if (loadedScopeRef.current === userScopeKey) return;
    loadedScopeRef.current = userScopeKey;

    if (!userScopeKey) {
      endTimeRef.current = null;
      setRunning(false);
      setPaused(false);
      setMode("focus");
      const defDur = durationFor("focus", settings);
      setDuration(defDur);
      setRemaining(defDur);
      setCompleted(0);
      setSelectedTaskId("");
      setStateLabel("Siap Belajar");
      setAlarmToast(null);
      stopAlarm();
      closePip();

      shouldAutoResumeRef.current = false;
      pendingResumeTimeRef.current = 0;
      setAutoplayBlocked(false);
      setYtUrl("");
      setYtTarget(null);
      setYtSrc("");
      setYtPlaying(false);
      setYtCurrentTime(0);
      setYtDuration(0);
      setYtTrackInfo(null);
      setYtPlaylistIds([]);
      setYtPlaylistIndex(0);
      setYtQueue([]);
      setMediaHistory([]);
      return;
    }

    const nextRt = readInitialRuntime(settings, userScopeKey);
    endTimeRef.current = nextRt.endTimeMs;
    setMode(nextRt.mode);
    setDuration(nextRt.duration);
    setRemaining(nextRt.remaining);
    setRunning(nextRt.running);
    setPaused(nextRt.paused);
    setCompleted(nextRt.completed);
    setSelectedTaskId(nextRt.selectedTaskId);
    setStateLabel(nextRt.stateLabel);
    setAlarmToast(null);

    const nextAudio = readInitialAudio(userScopeKey);
    shouldAutoResumeRef.current = nextAudio.wasPlaying;
    pendingResumeTimeRef.current = nextAudio.currentTime;
    setAutoplayBlocked(false);
    setYtUrl(nextAudio.ytUrl);
    setYtTarget(nextAudio.ytTarget);
    setYtSrc(nextAudio.ytSrc);
    setYtPlaying(false);
    setYtCurrentTime(nextAudio.currentTime);
    setYtVolume(nextAudio.volume);
    setYtMuted(nextAudio.muted);
    setYtTrackInfo(null);
    setYtPlaylistIds([]);
    setYtPlaylistIndex(0);
    setYtQueue([]);
    setMediaHistory(loadMediaHistory(userScopeKey));
  }, [userScopeKey, settings, closePip]);

  const recordAndPlayMedia = useCallback(
    (rawUrl, initialTitle = "") => {
      const parsed = parseCanonicalMedia(rawUrl);
      if (!parsed || parsed.type === "audio") return null;

      const target = { type: parsed.type, id: parsed.id };
      pendingResumeTimeRef.current = 0;
      shouldAutoResumeRef.current = true;
      setAutoplayBlocked(false);
      setYtCurrentTime(0);
      setYtDuration(0);
      setYtTrackInfo(null);
      setYtPlaylistIds([]);
      setYtPlaylistIndex(0);
      setYtQueue([]);
      setYtUrl(parsed.cleanUrl);
      setYtTarget(target);
      setYtSrc(ytEmbedSrc(target));
      setYtMessage({
        text:
          target.type === "playlist"
            ? "Playlist YouTube dimuat. Gunakan kontrol pemutar, durasi, dan daftar Queue."
            : "Permintaan pemutaran dikirim. Gunakan kontrol jeda dan durasi di bawah.",
        warn: false,
      });

      const activeKey = userScopeRef.current;
      if (activeKey) {
        const nextList = upsertMediaHistory(activeKey, {
          canonicalKey: parsed.canonicalKey,
          url: parsed.cleanUrl,
          title:
            initialTitle ||
            (parsed.type === "playlist" ? `Playlist (${parsed.id.slice(0, 10)}…)` : `Video (${parsed.id})`),
          type: parsed.type,
          thumbnailUrl: parsed.type === "video" ? `https://i.ytimg.com/vi/${parsed.id}/mqdefault.jpg` : "",
          increment: true,
        });
        setMediaHistory(nextList);

        const metaPromise =
          parsed.type === "playlist"
            ? fetchYouTubePlaylistMeta(parsed.id)
            : fetchYouTubeTrackMeta(parsed.id);
        metaPromise.then((meta) => {
          if (!meta || userScopeRef.current !== activeKey) return;
          const updated = upsertMediaHistory(activeKey, {
            canonicalKey: parsed.canonicalKey,
            title: meta.title,
            thumbnailUrl: meta.thumbnail || "",
            increment: false,
          });
          setMediaHistory(updated);
        });
      }
      return target;
    },
    [],
  );

  const submitYouTube = useCallback(
    (e) => {
      e?.preventDefault();
      const target = recordAndPlayMedia(ytUrl.trim());
      if (!target) {
        setYtMessage({
          text: "Masukkan link video atau playlist YouTube yang valid (watch, youtu.be, shorts, embed, atau playlist).",
          warn: true,
        });
      }
    },
    [ytUrl, recordAndPlayMedia],
  );

  const playFromHistory = useCallback(
    (item) => {
      if (!item?.url) return;
      recordAndPlayMedia(item.url, item.title);
    },
    [recordAndPlayMedia],
  );

  const removeHistoryItem = useCallback((id) => {
    const activeKey = userScopeRef.current;
    if (!activeKey) return;
    setMediaHistory(removeMediaHistoryItem(activeKey, id));
  }, []);

  const clearHistory = useCallback(() => {
    const activeKey = userScopeRef.current;
    if (!activeKey) return;
    setMediaHistory(clearMediaHistory(activeKey));
  }, []);

  const stopYouTube = useCallback(() => {
    shouldAutoResumeRef.current = false;
    pendingResumeTimeRef.current = 0;
    setAutoplayBlocked(false);
    setYtSrc("");
    setYtTarget(null);
    setYtPlaying(false);
    setYtCurrentTime(0);
    setYtDuration(0);
    setYtTrackInfo(null);
    setYtPlaylistIds([]);
    setYtPlaylistIndex(0);
    setYtQueue([]);
    const key = audioStorageKey(userScopeRef.current);
    if (key) writeJSON(key, null);
    setYtMessage({ text: "Audio dihentikan.", warn: false });
  }, []);

  // ── Derived ──
  const isActive = running || paused;
  const isPlaylist = ytTarget?.type === "playlist";
  const currentCycle = Math.min(completed + 1, settings.sessions);
  const safeRemaining = Math.max(0, Math.floor(remaining));

  const value = {
    // State
    settings,
    draft,
    settingsHidden,
    mode,
    remaining: safeRemaining,
    duration,
    running,
    paused,
    completed,
    stateLabel,
    message,
    tasks,
    inProgress,
    selectedTaskId,
    taskTouched,
    selectedTask,
    ytUrl,
    ytTarget,
    ytSrc,
    ytMessage,
    ytPlaying,
    ytCurrentTime,
    ytDuration,
    ytVolume,
    ytMuted,
    autoplayBlocked,
    ytTrackInfo,
    ytPlaylistIds,
    ytPlaylistIndex,
    ytQueue,
    ytMountRef,
    mediaHistory,
    isActive,
    isPlaylist,
    currentCycle,
    isPipSupported,
    pipWindow,
    alarmToast,
    // Actions
    dismissAlarmToast,
    setDraft,
    setDraftField,
    setSelectedTaskId,
    setTaskTouched,
    focusOnTask,
    setYtUrl,
    start,
    pause,
    reset,
    stopAll,
    switchMode,
    beginPhase,
    applySettings,
    changeAutoStart,
    toggleSettings,
    submitYouTube,
    stopYouTube,
    playFromHistory,
    removeHistoryItem,
    clearHistory,
    toggleYtPlay,
    seekYt,
    setYtVolumeLevel,
    toggleYtMute,
    resumeAutoplay,
    skipNextTrack,
    skipPrevTrack,
    playTrackAt,
    openPip,
    closePip,
    MODES,
    modeLabel,
  };

  return <PomodoroContext.Provider value={value}>{children}</PomodoroContext.Provider>;
}
