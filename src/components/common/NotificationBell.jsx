import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  buildNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../../services/notificationService.js";
import { ROUTES } from "../../utils/constants.js";

/**
 * Tombol lonceng notifikasi di header Dashboard beserta dropdown ringkas.
 */
export default function NotificationBell() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState(() => buildNotifications());
  const wrapRef = useRef(null);

  useEffect(() => {
    const refresh = () => setItems(buildNotifications());
    const events = [
      "getdone:tasks-changed",
      "getdone:courses-changed",
      "getdone:focus-changed",
      "getdone:preferences-changed",
      "getdone:notifications-changed",
    ];
    events.forEach((ev) => window.addEventListener(ev, refresh));
    return () => events.forEach((ev) => window.removeEventListener(ev, refresh));
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return undefined;
    const onClick = (e) => {
      if (!wrapRef.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const unreadItems = useMemo(() => items.filter((i) => !i.read), [items]);
  const summaryList = useMemo(() => {
    const source = unreadItems.length > 0 ? unreadItems : items;
    return source.slice(0, 4);
  }, [unreadItems, items]);

  return (
    <div className="relative" ref={wrapRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Notifikasi"
        aria-expanded={open}
        aria-haspopup="true"
        className="relative inline-flex p-2 rounded-lg text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors"
      >
        <span className="material-symbols-outlined text-[20px]">notifications</span>
        {unreadItems.length > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-state-urgent text-white text-[10px] font-bold flex items-center justify-center leading-none shadow-sm">
            {unreadItems.length > 9 ? "9+" : unreadItems.length}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Ringkasan notifikasi"
          className="absolute right-0 top-[calc(100%+10px)] w-[min(22rem,calc(100vw-2rem))] rounded-2xl bg-surface-clean border border-border-subtle shadow-2xl z-50 overflow-hidden"
        >
          <div className="px-4 py-3 bg-surface-container-low border-b border-border-subtle flex items-center justify-between gap-2">
            <div>
              <div className="font-label-md text-label-md font-bold text-on-surface">Ringkasan Notifikasi</div>
              <div className="text-[11px] text-text-muted">
                {unreadItems.length} belum dibaca · {items.length} total
              </div>
            </div>
            {unreadItems.length > 0 && (
              <button
                type="button"
                onClick={() => markAllNotificationsRead(items.map((i) => i.id))}
                className="text-[11px] font-semibold text-primary hover:underline"
              >
                Tandai dibaca
              </button>
            )}
          </div>

          <div className="max-h-72 overflow-y-auto divide-y divide-border-subtle">
            {summaryList.length === 0 ? (
              <div className="p-5 text-center text-xs text-text-muted">
                Belum ada notifikasi aktif saat ini.
              </div>
            ) : (
              summaryList.map((item) => (
                <Link
                  key={item.id}
                  to={item.to}
                  onClick={() => {
                    markNotificationRead(item.id);
                    setOpen(false);
                  }}
                  className="flex items-start gap-2.5 px-4 py-3 hover:bg-surface-container-low transition-colors"
                >
                  <span className="material-symbols-outlined text-[18px] text-primary mt-0.5 flex-shrink-0">
                    {item.icon}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      {!item.read && <span className="w-1.5 h-1.5 rounded-full bg-primary-container flex-shrink-0" />}
                      <span className="text-xs font-semibold text-on-surface truncate">{item.title}</span>
                    </div>
                    <span className="text-[11px] text-text-muted block mt-0.5">{item.timeLabel}</span>
                  </div>
                </Link>
              ))
            )}
          </div>

          <Link
            to={ROUTES.notifications}
            onClick={() => setOpen(false)}
            className="block w-full text-center py-2.5 bg-surface-container-low border-t border-border-subtle font-label-sm text-label-sm font-bold text-primary hover:bg-surface-container-high transition-colors"
          >
            Lihat Semua Notifikasi
          </Link>
        </div>
      )}
    </div>
  );
}
