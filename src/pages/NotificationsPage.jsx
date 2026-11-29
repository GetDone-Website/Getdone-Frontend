import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { usePageMeta } from "../hooks/usePageMeta.js";
import {
  buildNotifications,
  clearReadNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../services/notificationService.js";

const FILTER_TABS = [
  { id: "all", label: "Semua" },
  { id: "unread", label: "Belum Dibaca" },
  { id: "tasks", label: "Tugas" },
  { id: "courses", label: "Mata Kuliah" },
  { id: "focus", label: "Fokus & Sistem" },
];

const SEVERITY_STYLE = {
  urgent: "bg-error-container/70 text-state-urgent",
  warning: "bg-tertiary-fixed text-on-tertiary-fixed",
  success: "bg-primary-container/15 text-state-done",
  info: "bg-secondary-container text-on-secondary-fixed",
};

export default function NotificationsPage() {
  usePageMeta({
    title: "Pusat Notifikasi | GetDone",
    bodyClass: "bg-background font-body-md text-body-md text-on-surface antialiased min-h-screen",
  });

  const [items, setItems] = useState(() => buildNotifications());
  const [filter, setFilter] = useState("all");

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

  const unreadCount = useMemo(() => items.filter((i) => !i.read).length, [items]);

  const visible = useMemo(() => {
    return items.filter((item) => {
      if (filter === "unread") return !item.read;
      if (filter === "focus") return item.category === "focus" || item.category === "system";
      if (filter === "tasks" || filter === "courses") return item.category === filter;
      return true;
    });
  }, [items, filter]);

  return (
    <main className="relative w-full pt-16 bg-background px-margin py-gutter min-h-screen">
      <div className="flex flex-col w-full max-w-5xl mx-auto gap-space-lg">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-space-md">
          <div>
            <div className="flex items-center gap-space-xs font-label-sm text-label-sm text-primary uppercase tracking-widest font-semibold">
              <span className="inline-block w-2 h-2 rounded-full bg-primary-container"></span>
              <span>Pusat Informasi Akademik</span>
            </div>
            <h1 className="font-headline-lg text-headline-lg text-on-surface tracking-tight mt-space-xs">
              Pusat Notifikasi
            </h1>
            <p className="font-body-md text-body-md text-text-muted mt-space-xs">
              Pantau pengingat tenggat tugas, jadwal kuliah hari ini, beban SKS, dan capaian fokus Anda.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markAllNotificationsRead(items.map((i) => i.id))}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-container text-on-primary font-label-md text-label-md hover:bg-cta-hover transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]">done_all</span>
                <span>Tandai Semua Dibaca ({unreadCount})</span>
              </button>
            )}
            {items.some((i) => i.read) && (
              <button
                type="button"
                onClick={clearReadNotifications}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface-container-high hover:bg-surface-muted text-on-surface font-label-md text-label-md transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]">mark_email_unread</span>
                <span>Tampilkan Ulang Semua</span>
              </button>
            )}
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="gd-course-tabs" role="tablist" aria-label="Filter kategori notifikasi">
          {FILTER_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={filter === t.id}
              onClick={() => setFilter(t.id)}
              className={`gd-course-tab${filter === t.id ? " is-active" : ""}`}
            >
              {t.label}
              {t.id === "unread" && unreadCount > 0 ? ` (${unreadCount})` : ""}
            </button>
          ))}
        </div>

        {/* List */}
        <div className="flex flex-col gap-3">
          {visible.length === 0 ? (
            <div className="bg-surface-clean rounded-2xl p-8 text-center shadow-sm border border-border-subtle">
              <span className="material-symbols-outlined text-4xl text-primary mb-2">notifications_off</span>
              <div className="font-headline-sm text-headline-sm text-on-surface">Tidak ada notifikasi</div>
              <p className="font-body-md text-body-md text-text-muted mt-1">
                {filter === "unread"
                  ? "Semua notifikasi sudah Anda baca."
                  : "Belum ada pengingat tugas, jadwal hari ini, atau pembaruan sistem."}
              </p>
            </div>
          ) : (
            visible.map((item) => (
              <article
                key={item.id}
                className={`rounded-2xl p-4 sm:p-5 border transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  item.read
                    ? "bg-surface-clean/70 border-border-subtle opacity-80"
                    : "bg-surface-clean border-primary-container/30 shadow-sm"
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                      SEVERITY_STYLE[item.severity] || SEVERITY_STYLE.info
                    }`}
                  >
                    <span className="material-symbols-outlined text-[20px]">{item.icon}</span>
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {!item.read && <span className="w-2 h-2 rounded-full bg-primary-container flex-shrink-0" />}
                      <h2 className="font-label-lg text-label-lg text-on-surface font-bold">{item.title}</h2>
                      <span className="text-xs text-text-muted">· {item.timeLabel}</span>
                    </div>
                    <p className="font-body-sm text-body-sm text-text-muted mt-1">{item.message}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-shrink-0 self-end sm:self-center">
                  {!item.read && (
                    <button
                      type="button"
                      onClick={() => markNotificationRead(item.id)}
                      className="px-3 py-1.5 rounded-lg bg-surface-container-high hover:bg-surface-muted text-on-surface font-label-sm text-label-sm transition-colors"
                    >
                      Tandai Dibaca
                    </button>
                  )}
                  <Link
                    to={item.to}
                    onClick={() => markNotificationRead(item.id)}
                    className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-primary-container text-on-primary font-label-sm text-label-sm hover:bg-cta-hover transition-colors"
                  >
                    <span>{item.actionLabel || "Buka"}</span>
                    <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                  </Link>
                </div>
              </article>
            ))
          )}
        </div>
      </div>
    </main>
  );
}
