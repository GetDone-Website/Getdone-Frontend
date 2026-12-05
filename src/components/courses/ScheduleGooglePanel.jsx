import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Skeleton } from "../common/Skeleton.jsx";
import {
  getGoogleAuthUrl,
  getGoogleStatus,
  googleAvailable,
  setCourseScheduleSync,
  syncCourseSchedules,
} from "../../services/googleService.js";
import { QUERY_KEYS, queryClient } from "../../services/queryClient.js";

const BTN = "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-label-md text-label-md transition-colors disabled:opacity-60";

/** Koneksi Google dan pilihan untuk membagikan jadwal kuliah dikelola terpisah. */
export default function ScheduleGooglePanel() {
  const available = googleAvailable();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const { data: status, isLoading, isError, refetch } = useQuery({
    queryKey: QUERY_KEYS.googleStatus,
    queryFn: getGoogleStatus,
    enabled: available,
    retry: 0,
  });

  if (!available) return null;

  const connect = async () => {
    setBusy(true);
    setMsg(null);
    try {
      window.location.assign(await getGoogleAuthUrl());
    } catch (e) {
      setMsg(e.message);
      setBusy(false);
    }
  };

  const refreshStatus = () => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.googleStatus });
  const updateScheduleSync = async (enabled) => {
    setBusy(true);
    setMsg(null);
    try {
      await setCourseScheduleSync(enabled);
      if (enabled) {
        const result = await syncCourseSchedules();
        if (result.remaining > 0) {
          setMsg(`${result.remaining} jadwal belum muncul di Google Calendar. Tekan "Perbarui jadwal sekarang" untuk mencoba lagi.`);
          toast.error("Sebagian jadwal belum berhasil ditampilkan di Google Calendar.");
        } else {
          toast.success("Jadwal kuliah akan ditampilkan di Google Calendar.");
        }
      } else {
        toast.info("Pembaruan jadwal dijeda. Acara yang sudah dikirim tetap ada; menghapus jadwal tetap menghapus acara terkait.");
      }
    } catch (e) {
      if (e.code === "google_reauth") {
        setMsg(null);
        toast.error("Hubungkan ulang Google Calendar untuk menampilkan jadwal.");
      } else {
        setMsg("Jadwal belum berhasil diperbarui. Coba lagi.");
        toast.error("Jadwal belum berhasil diperbarui.");
      }
    } finally {
      await refreshStatus();
      setBusy(false);
    }
  };

  const syncNow = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const result = await syncCourseSchedules();
      if (result.remaining > 0) {
        setMsg(`${result.remaining} jadwal belum muncul. Coba lagi sebentar.`);
        toast.error("Sebagian jadwal belum berhasil ditampilkan di Google Calendar.");
      } else {
        toast.success("Jadwal kuliah berhasil diperbarui.");
      }
    } catch (e) {
      if (e.code === "google_reauth") {
        setMsg(null);
        toast.error("Hubungkan ulang Google Calendar untuk menampilkan jadwal.");
      } else {
        setMsg("Jadwal belum berhasil diperbarui. Coba lagi.");
        toast.error("Jadwal belum berhasil diperbarui.");
      }
    } finally {
      await refreshStatus();
      setBusy(false);
    }
  };

  const connected = Boolean(status?.connected);
  const needsReauth = Boolean(status?.needs_reauth);
  const scheduleSyncEnabled = Boolean(status?.schedule_sync_enabled);

  return (
    <section className="gd-tt-google" aria-label="Integrasi Google Calendar">
      <span className="material-symbols-outlined text-[20px] text-primary-container">event_repeat</span>
      <div className="gd-tt-google-body">
        {isLoading && <Skeleton className="h-4 w-56" />}

        {!isLoading && isError && (
          <>
            <strong>Google Calendar tidak dapat diperiksa.</strong>
            <span>Status integrasi sedang tidak tersedia. Coba periksa lagi.</span>
          </>
        )}

        {!isLoading && !isError && status && !status.configured && (
          <>
            <strong>Google Calendar belum dikonfigurasi.</strong>
            <span>Google Calendar belum siap. Coba lagi nanti atau hubungi pengelola aplikasi.</span>
          </>
        )}

        {!isLoading && !isError && status?.configured && !connected && (
          <>
            <strong>Hubungkan Google Calendar</strong>
            <span>Hubungkan kalender agar jadwal kuliah dapat ditampilkan di Google Calendar.</span>
          </>
        )}

        {!isLoading && !isError && connected && (
          <>
            <strong>{needsReauth ? "Koneksi Google berakhir" : `Terhubung sebagai ${status.email || "akun Google"}`}</strong>
            <span>
              {needsReauth
                ? "Akun Google perlu dihubungkan ulang."
                : scheduleSyncEnabled
                  ? "Jadwal kuliah otomatis tampil di kalender GetDone."
                  : "Jadwal kuliah belum dihubungkan ke Google Calendar."}
            </span>
          </>
        )}

        {msg && <span className="text-state-urgent">{msg}</span>}
        {connected && !needsReauth && scheduleSyncEnabled && (
          <span className="text-body-sm text-text-muted">
            Acara lama tetap ada jika pembaruan dijeda.
          </span>
        )}
      </div>

      <div className="gd-tt-google-actions">
        {isLoading && null}
        {!isLoading && isError && (
          <button type="button" className={`${BTN} bg-surface-container text-on-surface hover:bg-surface-container-high`} onClick={() => refetch()}>
            <span className="material-symbols-outlined text-[18px]">refresh</span>Coba lagi
          </button>
        )}
        {!isLoading && !isError && status?.configured && !connected && (
          <button type="button" className={`${BTN} bg-primary-container text-on-primary hover:bg-cta-hover`} disabled={busy} onClick={connect}>
            <span className="material-symbols-outlined text-[18px]">link</span>Hubungkan
          </button>
        )}
        {!isLoading && !isError && connected && needsReauth && (
          <button type="button" className={`${BTN} bg-primary-container text-on-primary hover:bg-cta-hover`} disabled={busy} onClick={connect}>
            <span className="material-symbols-outlined text-[18px]">link</span>Hubungkan ulang
          </button>
        )}
        {!isLoading && !isError && connected && !needsReauth && (
          scheduleSyncEnabled ? (
            <>
              <span className="gd-tt-google-badge">
                <span className="material-symbols-outlined text-[16px]">check_circle</span>Jadwal aktif
              </span>
              <button type="button" className={`${BTN} bg-surface-container text-on-surface hover:bg-surface-container-high`} disabled={busy} onClick={syncNow}>
                <span className="material-symbols-outlined text-[18px]">sync</span>Perbarui jadwal sekarang
              </button>
              <button type="button" className={`${BTN} bg-surface-container text-on-surface hover:bg-surface-container-high`} disabled={busy} onClick={() => updateScheduleSync(false)}>
                Jeda pembaruan
              </button>
            </>
          ) : (
            <button type="button" className={`${BTN} bg-primary-container text-on-primary hover:bg-cta-hover`} disabled={busy} onClick={() => updateScheduleSync(true)}>
              <span className="material-symbols-outlined text-[18px]">link</span>Hubungkan dengan Google Calendar
            </button>
          )
        )}
      </div>
    </section>
  );
}
