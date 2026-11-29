import { useEffect } from "react";
import { hydrateFromServer } from "../services/remoteSync.js";
import { getGoogleStatus, googleAvailable, syncGoogle } from "../services/googleService.js";

const INTERVAL_MS = 5 * 60 * 1000;

/** Sinkronisasi Google berkala: saat halaman dibuka, tab kembali terlihat, dan tiap 5 menit selama tab aktif. Diam bila Google belum terhubung. */
export function useGoogleSync() {
  useEffect(() => {
    if (!googleAvailable()) return undefined;
    let stopped = false;
    let connected = null;
    const run = async () => {
      if (stopped || document.visibilityState !== "visible") return;
      try {
        await hydrateFromServer().catch(() => undefined); // data dasar dimuat dulu agar penyegaran tugas tidak berebut
        if (connected !== true) connected = (await getGoogleStatus()).connected;
        if (!connected) return;
        await syncGoogle();
      } catch (error) {
        if (error.code === "google_reauth" || error.code === "google_not_connected") connected = false;
        window.dispatchEvent(new CustomEvent("getdone:google-error", { detail: error.code || error.message }));
      }
    };
    run();
    const timer = setInterval(run, INTERVAL_MS);
    document.addEventListener("visibilitychange", run);
    return () => { stopped = true; clearInterval(timer); document.removeEventListener("visibilitychange", run); };
  }, []);
}
