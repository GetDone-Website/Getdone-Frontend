import { useState } from "react";
import { usePomodoroContext } from "../../context/PomodoroContext.jsx";
import { formatAudioTime } from "../../services/youtubePlayer.js";

/**
 * Kontrol audio YouTube bergaya Spotify:
 * - Play / Pause audio
 * - Seekbar durasi (pilih bagian lagu)
 * - Skip Prev / Next & daftar Queue playlist (klik lagu untuk langsung memutar)
 */
export default function AudioPlayerBar({ compact = false }) {
  const {
    ytSrc,
    ytPlaying,
    ytCurrentTime,
    ytDuration,
    ytMuted,
    autoplayBlocked,
    ytTrackInfo,
    ytPlaylistIds,
    ytPlaylistIndex,
    ytQueue,
    isPlaylist,
    toggleYtPlay,
    seekYt,
    toggleYtMute,
    resumeAutoplay,
    skipPrevTrack,
    skipNextTrack,
    playTrackAt,
    stopYouTube,
  } = usePomodoroContext();

  const [queueOpen, setQueueOpen] = useState(false);

  if (!ytSrc) return null;

  const maxDur = Math.max(1, Math.floor(ytDuration || 0));
  const curSec = Math.min(maxDur, Math.floor(ytCurrentTime || 0));

  return (
    <div className={`rounded-xl bg-surface-container-low border border-border-subtle ${compact ? "p-2.5" : "p-3 mt-2"} flex flex-col gap-2`}>
      {autoplayBlocked && (
        <button
          type="button"
          onClick={resumeAutoplay}
          className="w-full px-2.5 py-1.5 rounded-lg bg-primary-container text-on-primary text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm hover:bg-cta-hover transition-colors"
        >
          <span className="material-symbols-outlined text-[16px]">play_circle</span>
          <span>Lanjutkan musik terakhir</span>
        </button>
      )}
      {/* Info lagu + tombol Queue */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {ytTrackInfo?.thumbnail ? (
            <img
              src={ytTrackInfo.thumbnail}
              alt={ytTrackInfo.title}
              className={`${compact ? "w-8 h-8" : "w-10 h-10"} rounded-lg object-cover flex-shrink-0`}
            />
          ) : (
            <div className={`${compact ? "w-8 h-8" : "w-10 h-10"} rounded-lg bg-primary-container/15 text-primary flex items-center justify-center flex-shrink-0`}>
              <span className="material-symbols-outlined text-[18px]">music_note</span>
            </div>
          )}
          <div className="min-w-0">
            <div className="text-xs font-bold text-on-surface truncate">
              {ytTrackInfo?.title || (isPlaylist ? "Playlist YouTube" : "Lo-fi YouTube")}
            </div>
            <div className="text-[11px] text-text-muted truncate">
              {ytTrackInfo?.author || "Memuat info lagu..."}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 flex-shrink-0">
          <button
            type="button"
            onClick={toggleYtMute}
            title={ytMuted ? "Bunyikan audio" : "Bisukan audio"}
            className="p-1.5 rounded-lg hover:bg-surface-container-high text-on-surface transition-colors flex items-center"
          >
            <span className="material-symbols-outlined text-[17px]">
              {ytMuted ? "volume_off" : "volume_up"}
            </span>
          </button>
          {isPlaylist && (
            <button
              type="button"
              onClick={() => setQueueOpen((v) => !v)}
              title="Daftar antrean playlist (Queue)"
              className={`p-1.5 rounded-lg transition-colors flex items-center gap-1 text-[11px] font-semibold ${
                queueOpen
                  ? "bg-primary-container text-on-primary"
                  : "hover:bg-surface-container-high text-on-surface"
              }`}
            >
              <span className="material-symbols-outlined text-[17px]">queue_music</span>
              {!compact && <span>Queue</span>}
            </button>
          )}
          <button
            type="button"
            onClick={stopYouTube}
            title="Hentikan musik"
            className="p-1.5 rounded-lg hover:bg-surface-container-high text-state-urgent transition-colors flex items-center"
          >
            <span className="material-symbols-outlined text-[17px]">stop</span>
          </button>
        </div>
      </div>

      {/* Seekbar Durasi ala Spotify */}
      <div className="flex items-center gap-2">
        <span className="text-[10px] font-medium text-text-muted tabular-nums w-8 text-right">
          {formatAudioTime(curSec)}
        </span>
        <input
          type="range"
          min={0}
          max={maxDur}
          value={curSec}
          aria-label="Posisi durasi lagu"
          onChange={(e) => seekYt(Number(e.target.value))}
          className="flex-1 h-1.5 accent-primary-container cursor-pointer rounded-full"
        />
        <span className="text-[10px] font-medium text-text-muted tabular-nums w-8">
          {ytDuration > 0 ? formatAudioTime(maxDur) : "--:--"}
        </span>
      </div>

      {/* Kontrol Pemutar (Prev / Play-Pause / Next) */}
      <div className="flex items-center justify-center gap-3">
        {isPlaylist && (
          <button
            type="button"
            onClick={skipPrevTrack}
            title="Lagu sebelumnya"
            className="p-1 rounded-full hover:bg-surface-container-high text-on-surface transition-colors flex items-center"
          >
            <span className="material-symbols-outlined text-[20px]">skip_previous</span>
          </button>
        )}
        <button
          type="button"
          onClick={toggleYtPlay}
          title={ytPlaying ? "Jeda audio" : "Putar audio"}
          className="w-8 h-8 rounded-full bg-on-surface text-surface-clean hover:opacity-90 flex items-center justify-center shadow-sm transition-transform active:scale-95"
        >
          <span className="material-symbols-outlined text-[18px]">
            {ytPlaying ? "pause" : "play_arrow"}
          </span>
        </button>
        {isPlaylist && (
          <button
            type="button"
            onClick={skipNextTrack}
            title="Lewati ke lagu berikutnya"
            className="p-1 rounded-full hover:bg-surface-container-high text-on-surface transition-colors flex items-center"
          >
            <span className="material-symbols-outlined text-[20px]">skip_next</span>
          </button>
        )}
      </div>

      {/* Daftar Queue Playlist */}
      {queueOpen && isPlaylist && (
        <div className="mt-1 pt-2 border-t border-border-subtle flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-[11px] font-bold text-text-muted uppercase tracking-wider px-1">
            <span>Antrean Playlist ({ytPlaylistIds.length} lagu)</span>
            <button type="button" onClick={() => setQueueOpen(false)} className="hover:text-on-surface">
              Tutup
            </button>
          </div>
          <div className="max-h-44 overflow-y-auto flex flex-col gap-1 pr-1">
            {ytQueue.map((item) => {
              const isCurrent = item.index === ytPlaylistIndex;
              return (
                <button
                  key={`${item.index}-${item.videoId}`}
                  type="button"
                  onClick={() => playTrackAt(item.index)}
                  className={`w-full flex items-center gap-2 p-1.5 rounded-lg text-left transition-colors ${
                    isCurrent
                      ? "bg-primary-container/15 text-primary"
                      : "hover:bg-surface-container-high text-on-surface"
                  }`}
                >
                  <img
                    src={item.thumbnail}
                    alt={item.title}
                    className="w-8 h-8 rounded object-cover flex-shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className={`text-xs truncate ${isCurrent ? "font-bold text-primary" : "font-semibold"}`}>
                      {item.title}
                    </div>
                    <div className="text-[10px] text-text-muted truncate">{item.author}</div>
                  </div>
                  {isCurrent && (
                    <span className="material-symbols-outlined text-[16px] text-primary flex-shrink-0">
                      equalizer
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
