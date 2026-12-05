import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Skeleton } from "../common/Skeleton.jsx";
import { callbackMessage } from "../../services/googleEvents.js";
import { disconnectGoogle, getGoogleAuthUrl, getGoogleStatus, googleAvailable, syncGoogle } from "../../services/googleService.js";
import { QUERY_KEYS, queryClient } from "../../services/queryClient.js";

const BTN = "px-4 py-2 rounded-xl font-label-md text-label-md transition-colors disabled:opacity-60";

/** Panel koneksi Google Calendar di Profil. Google BUKAN metode login: hanya untuk sinkronisasi kalender. */
export default function GoogleConnectionPanel() {
  const available = googleAvailable();
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [removeEvents, setRemoveEvents] = useState(false);

  const { data: status, isLoading } = useQuery({
    queryKey: QUERY_KEYS.googleStatus,
    queryFn: getGoogleStatus,
    enabled: available,
  });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("google")) {
      const cb = callbackMessage(params.get("google"), params.get("reason"));
      setMsg(cb);
      if (cb.ok) toast.success(cb.text);
      else toast.error(cb.text);
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.googleStatus });
      window.history.replaceState({}, "", window.location.pathname); // bersihkan parameter agar tidak muncul lagi saat refresh
    }
  }, []);

  if (!available) return null;

  const connect = async () => {
    setBusy(true);
    try { window.location.assign(await getGoogleAuthUrl()); }
    catch (e) { setMsg({ ok: false, text: e.message }); toast.error(e.message); setBusy(false); }
  };
  const syncNow = async () => {
    setBusy(true);
    try {
      await syncGoogle();
      setMsg({ ok: true, text: "Sinkronisasi selesai." });
      toast.success("Sinkronisasi Google Calendar selesai.");
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.tasks });
    }
    catch (e) { setMsg({ ok: false, text: e.message }); toast.error(e.message); }
    await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.googleStatus });
    setBusy(false);
  };
  const disconnect = async () => {
    setBusy(true);
    try {
      await disconnectGoogle(removeEvents);
      setConfirming(false);
      setMsg({ ok: true, text: "Koneksi Google diputus." });
      toast.info("Koneksi Google Calendar diputus.");
    }
    catch (e) { setMsg({ ok: false, text: e.message }); toast.error(e.message); }
    await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.googleStatus });
    setBusy(false);
  };

  const connected = status?.connected;
  const lastSync = status?.last_synced_at ? new Date(status.last_synced_at).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }) : "belum pernah";

  return (
    <section className="gd-card p-6 rounded-2xl border border-border-subtle bg-surface-container-lowest" aria-labelledby="google-heading">
      <h3 id="google-heading" className="font-headline-sm text-headline-sm text-on-surface flex items-center gap-2">
        <span className="material-symbols-outlined">event_repeat</span> Google Calendar
      </h3>
      <p className="text-body-md text-text-muted mt-1">Tugas GetDone otomatis muncul di kalender khusus "GetDone" di Google Calendar Anda, dan sebaliknya. Sinkronisasi jadwal kuliah dapat diaktifkan terpisah dari halaman Mata Kuliah.</p>

      {msg && <p role="status" className={`mt-3 text-body-md ${msg.ok ? "text-primary" : "text-error"}`}>{msg.text}</p>}

      {isLoading && (
        <div className="mt-4 flex flex-col gap-2">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-10 w-44 rounded-xl" />
        </div>
      )}

      {!isLoading && status && !status.configured && <p className="mt-3 text-body-md text-text-muted">Integrasi Google belum dikonfigurasi di server (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET).</p>}

      {status?.configured && !connected && (
        <button type="button" className={`${BTN} mt-4 bg-primary-container text-on-primary`} disabled={busy} onClick={connect}>Hubungkan Google</button>
      )}

      {connected && (
        <div className="mt-4 space-y-3">
          <p className="text-body-md text-on-surface">Terhubung sebagai <strong>{status.email || "akun Google"}</strong></p>
          {status.needs_reauth ? (
            <>
              <p role="alert" className="text-body-md text-error">Koneksi Google berakhir (mis. akses dicabut atau masa uji 7 hari habis). {status.last_error || ""}</p>
              <button type="button" className={`${BTN} bg-primary-container text-on-primary`} disabled={busy} onClick={connect}>Hubungkan ulang</button>
            </>
          ) : (
            <>
              <p className="text-body-sm text-text-muted">Sinkron terakhir: {lastSync}{status.last_error ? ` · ${status.last_error}` : ""}</p>
              {!status.can_import && <p className="text-body-sm text-text-muted">Izin membaca acara belum diberikan; fitur impor tidak tersedia. Hubungkan ulang dan centang semua izin.</p>}
              <button type="button" className={`${BTN} border border-border-subtle text-on-surface hover:bg-surface-container-high`} disabled={busy} onClick={syncNow}>Sinkronkan sekarang</button>
            </>
          )}
          {!confirming ? (
            <button type="button" className={`${BTN} ml-2 text-error hover:bg-surface-container-high`} disabled={busy} onClick={() => setConfirming(true)}>Putuskan</button>
          ) : (
            <div className="rounded-xl border border-border-subtle p-3 space-y-2">
              <label className="flex items-center gap-2 text-body-md text-on-surface">
                <input type="checkbox" checked={removeEvents} onChange={(e) => setRemoveEvents(e.target.checked)} />
                Hapus juga kalender "GetDone" dari Google
              </label>
              <p className="text-body-sm text-text-muted">Tugas di GetDone tidak ikut terhapus.</p>
              <button type="button" className={`${BTN} bg-error text-on-error`} disabled={busy} onClick={disconnect}>Ya, putuskan</button>
              <button type="button" className={`${BTN} ml-2`} onClick={() => setConfirming(false)}>Batal</button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
