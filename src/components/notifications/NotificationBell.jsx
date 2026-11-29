import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useDeadlineAlerts } from "../../hooks/useDeadlineAlerts.js";

const canAskPermission = (prefs) =>
  prefs.desktopNotification && typeof Notification !== "undefined" && Notification.permission === "default";

/** Lonceng header: badge jumlah tugas mendesak + panel yang bisa ditutup per item atau sekaligus. */
export default function NotificationBell() {
  const { alerts, dismiss, dismissAll, prefs } = useDeadlineAlerts();
  const [open, setOpen] = useState(false);
  const [, force] = useState(0);
  const rootRef = useRef(null);
  const overdue = alerts.filter((a) => a.state === "overdue").length;

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const askPermission = async () => {
    try { await Notification.requestPermission(); } catch { /* diabaikan */ }
    force((n) => n + 1);
  };

  return (
    <div className="relative" ref={rootRef}>
      <button
        className="relative inline-flex p-2 rounded-lg text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors"
        type="button"
        aria-label={alerts.length ? `Notifikasi, ${alerts.length} tugas mendesak` : "Notifikasi"}
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((v) => !v)}
      >
        <span className="material-symbols-outlined text-[20px]">notifications</span>
        {alerts.length > 0 && (
          <span
            data-testid="alert-badge"
            className={`absolute top-0.5 right-0.5 min-w-[16px] h-4 px-1 rounded-full text-[10px] leading-4 font-bold text-center text-on-primary ${overdue ? "bg-state-urgent" : "bg-primary-container"}`}
          >
            {alerts.length > 9 ? "9+" : alerts.length}
          </span>
        )}
      </button>
      {open && (
        <div role="dialog" aria-label="Tugas mendesak" className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] z-[80] bg-surface-clean rounded-xl shadow-xl border border-border-subtle overflow-hidden">
          <div className="flex items-center justify-between px-space-md py-space-sm border-b border-border-subtle">
            <span className="font-label-lg text-label-lg font-semibold text-on-surface">Tugas mendesak</span>
            {alerts.length > 0 && (
              <button type="button" className="font-label-sm text-label-sm text-primary hover:underline" onClick={dismissAll}>Tutup semua</button>
            )}
          </div>
          {alerts.length === 0 ? (
            <p className="px-space-md py-space-lg font-body-sm text-body-sm text-text-muted">Tidak ada tugas mendesak. Anda bebas dari tenggat terdekat.</p>
          ) : (
            <ul className="max-h-80 overflow-y-auto divide-y divide-border-subtle">
              {alerts.map((a) => (
                <li key={a.key} className="flex items-start gap-space-sm px-space-md py-space-sm">
                  <span className={`mt-1.5 h-2 w-2 rounded-full shrink-0 ${a.state === "overdue" ? "bg-state-urgent" : "bg-primary-container"}`} aria-hidden="true" />
                  <Link to="/tasks" className="min-w-0 flex-1" onClick={() => setOpen(false)}>
                    <div className="font-label-lg text-label-lg text-on-surface font-semibold truncate">{a.title}</div>
                    <div className="font-label-sm text-label-sm text-text-muted truncate">{a.courseName}</div>
                    <div className={`font-label-sm text-label-sm font-semibold ${a.state === "overdue" ? "text-state-urgent" : "text-primary"}`}>{a.remaining}</div>
                  </Link>
                  <button type="button" aria-label={`Tutup pengingat ${a.title}`} className="p-1 rounded-md text-text-muted hover:bg-surface-container-high hover:text-on-surface" onClick={() => dismiss(a.key)}>
                    <span className="material-symbols-outlined text-[18px]">close</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {canAskPermission(prefs) && (
            <div className="px-space-md py-space-sm border-t border-border-subtle">
              <button type="button" className="font-label-sm text-label-sm text-primary hover:underline" onClick={askPermission}>Aktifkan notifikasi browser</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
