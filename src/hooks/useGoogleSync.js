import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { getGoogleStatus, googleAvailable, syncGoogle } from "../services/googleService.js";
import { QUERY_KEYS, queryClient } from "../services/queryClient.js";

const INTERVAL_MS = 5 * 60 * 1000;

/**
 * Sinkronisasi Google berkala menggunakan cache React Query untuk status Google
 * (menghindari pemanggilan /google/status berulang).
 */
export function useGoogleSync() {
  const reauthNotifiedRef = useRef(false);
  useEffect(() => {
    if (!googleAvailable()) return undefined;
    let stopped = false;
    const run = async () => {
      if (stopped || document.visibilityState !== "visible") return;
      try {
        const status = await queryClient.fetchQuery({
          queryKey: QUERY_KEYS.googleStatus,
          queryFn: getGoogleStatus,
        });
        if (!status?.connected) return;
        await syncGoogle();
        reauthNotifiedRef.current = false;
      } catch (error) {
        if (error.code === "google_reauth" || error.code === "google_not_connected") {
          queryClient.invalidateQueries({ queryKey: QUERY_KEYS.googleStatus });
        }
        if (error.code === "google_reauth" && !reauthNotifiedRef.current) {
          reauthNotifiedRef.current = true;
          toast.error("Koneksi Google Calendar berakhir. Hubungkan ulang di halaman Profil.");
        }
        window.dispatchEvent(new CustomEvent("getdone:google-error", { detail: error.code || error.message }));
      }
    };
    run();
    const timer = setInterval(run, INTERVAL_MS);
    document.addEventListener("visibilitychange", run);
    return () => {
      stopped = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", run);
    };
  }, []);
}
