import { useEffect, useMemo, useState } from "react";
import { courseLabel } from "../../services/academicData.js";
import { buildMonth, buildWeekDays, dateKey, eventsForDay } from "../../services/calendarEvents.js";
import GoogleImportModal from "../google/GoogleImportModal.jsx";
import { getGoogleStatus, googleAvailable, listGoogleEvents } from "../../services/googleService.js";
import { eventTimeLabel, googleEventsByDay } from "../../services/googleEvents.js";
import { buildIcs, icsFileName } from "../../services/icsExport.js";

const WEEKDAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const FILTERS = [["all", "Semua"], ["kuliah", "Kuliah"], ["tugas", "Tugas"]];
const GOOGLE_FILTER = ["google", "Google"];
const DAY_MS = 86400000;
const FALLBACK_ACCENT = "bg-primary-container";
const keyToDate = (key) => { const [y, m, d] = key.split("-").map(Number); return new Date(y, m - 1, d); };
const hhmm = (value) => { const d = new Date(value); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
const isOverdue = (task, now) => task.status !== "done" && new Date(task.deadline) < now;
const segment = (active) => `px-3 py-1 rounded-full font-label-sm text-label-sm transition-colors ${active ? "bg-primary-container text-on-primary" : "text-text-muted hover:bg-surface-container-high"}`;

/** Kalender Dashboard: kuliah mingguan + tenggat tugas, tampilan bulan/minggu, agenda tanggal terpilih. */
export default function DashboardCalendar({ tasks, courses, onToggleTask, onAddTask }) {
  const now = new Date();
  const todayKey = dateKey(now);
  const [view, setView] = useState("month");
  const [filter, setFilter] = useState("all");
  const [cursor, setCursor] = useState(() => new Date(now.getFullYear(), now.getMonth(), now.getDate()));
  const [selected, setSelected] = useState(todayKey);
  const [importOpen, setImportOpen] = useState(false);
  const [gEvents, setGEvents] = useState([]);
  const [gNote, setGNote] = useState("");
  const googleOn = googleAvailable();
  const monthKey = `${cursor.getFullYear()}-${cursor.getMonth()}`;

  // Acara Google (baca-saja) untuk bulan yang dilihat + margin 1 minggu; maks. 50 hari (batas server 62).
  useEffect(() => {
    if (!googleOn) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const status = await getGoogleStatus();
        if (!status.connected || status.needs_reauth || !status.can_import) { if (!cancelled) { setGEvents([]); setGNote(""); } return; }
        const from = new Date(cursor.getFullYear(), cursor.getMonth(), 1 - 7);
        const rows = await listGoogleEvents(from, new Date(from.getTime() + 50 * DAY_MS));
        if (!cancelled) { setGEvents(rows); setGNote(""); }
      } catch (e) {
        if (!cancelled) setGNote("Acara Google tidak dapat dimuat saat ini.");
      }
    })();
    return () => { cancelled = true; };
  }, [googleOn, monthKey, importOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  const gByDay = useMemo(() => googleEventsByDay(gEvents), [gEvents]);

  const showCourses = filter !== "tugas" && filter !== "google";
  const showTasks = filter !== "kuliah" && filter !== "google";
  const showGoogle = googleOn && (filter === "all" || filter === "google");

  const month = useMemo(() => buildMonth(cursor.getFullYear(), cursor.getMonth(), courses, tasks, now), [cursor, courses, tasks, todayKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const week = useMemo(() => buildWeekDays(cursor, courses, tasks, now), [cursor, courses, tasks, todayKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const day = useMemo(() => eventsForDay(selected, courses, tasks), [selected, courses, tasks]);

  const step = (dir) => setCursor((c) => view === "month"
    ? new Date(c.getFullYear(), c.getMonth() + dir, 1)
    : new Date(c.getFullYear(), c.getMonth(), c.getDate() + dir * 7));
  const goToday = () => { setCursor(new Date(now.getFullYear(), now.getMonth(), now.getDate())); setSelected(todayKey); };

  const title = view === "month"
    ? month.label
    : `${week[0].date.toLocaleDateString("id-ID", { day: "numeric", month: "short" })} – ${week[6].date.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })}`;

  const exportIcs = () => {
    const content = buildIcs(courses, tasks, new Date(), { labelOf: (t) => courseLabel(t.course, courses) });
    const url = URL.createObjectURL(new Blob([content], { type: "text/calendar;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = icsFileName(new Date());
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const cellClass = (cell, tall) => [
    "relative w-full rounded-lg border text-left flex flex-col transition-colors p-1.5",
    tall ? "min-h-[120px] gap-1" : "h-12 sm:h-14 justify-between",
    cell.key === selected ? "border-primary bg-primary-fixed/30" : cell.busy && showTasks ? "border-state-urgent/60 bg-surface-container-low" : "border-border-subtle bg-surface-container-lowest hover:bg-surface-container-low",
    !cell.inMonth ? "opacity-40" : "",
  ].join(" ");

  const dayNumber = (cell) => (
    <span className={`font-label-md text-label-md ${cell.isToday ? "bg-primary-container text-on-primary rounded-full px-1.5" : "text-on-surface"}`}>{cell.day}</span>
  );

  const monthCell = (cell) => (
    <button key={cell.key} type="button" className={cellClass(cell, false)} aria-label={`${cell.day} ${month.label}${cell.busy ? ", hari padat" : ""}`} aria-pressed={cell.key === selected} onClick={() => setSelected(cell.key)}>
      {dayNumber(cell)}
      <span className="flex flex-wrap gap-[3px] items-center">
        {showCourses && cell.courses.slice(0, 3).map((c) => <span key={c.id} className={`h-1.5 w-1.5 rounded-full ${c.accent || FALLBACK_ACCENT}`} />)}
        {showTasks && cell.tasks.slice(0, 3).map((t) => <span key={t.id} className={`h-1.5 w-1.5 ${t.status === "done" ? "bg-state-done" : isOverdue(t, now) ? "bg-state-urgent" : "bg-teal-600"}`} />)}
        {showGoogle && (gByDay.get(cell.key) || []).slice(0, 3).map((g) => <span key={g.id} data-google="1" className="h-1.5 w-1.5 rotate-45 bg-blue-600" />)}
      </span>
      {cell.busy && showTasks && <span className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-state-urgent" aria-hidden="true" />}
    </button>
  );

  const weekCell = (cell) => (
    <button key={cell.key} type="button" className={cellClass(cell, true)} aria-label={`${cell.date.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long" })}${cell.busy ? ", hari padat" : ""}`} aria-pressed={cell.key === selected} onClick={() => setSelected(cell.key)}>
      {dayNumber(cell)}
      {showCourses && cell.courses.map((c) => (
        <span key={c.id} className="flex items-center gap-1 w-full min-w-0 font-label-sm text-label-sm text-on-surface"><span className={`h-1.5 w-1.5 rounded-full shrink-0 ${c.accent || FALLBACK_ACCENT}`} /><span className="truncate">{c.start ? `${c.start} ` : ""}{c.name}</span></span>
      ))}
      {showTasks && cell.tasks.map((t) => (
        <span key={t.id} className={`flex items-center gap-1 w-full min-w-0 font-label-sm text-label-sm ${t.status === "done" ? "line-through text-text-muted" : "text-on-surface"}`}><span className={`h-1.5 w-1.5 shrink-0 ${t.status === "done" ? "bg-state-done" : isOverdue(t, now) ? "bg-state-urgent" : "bg-teal-600"}`} /><span className="truncate">{t.title}</span></span>
      ))}
      {showGoogle && (gByDay.get(cell.key) || []).map((g) => (
        <span key={g.id} data-google="1" className="flex items-center gap-1 w-full min-w-0 font-label-sm text-label-sm text-on-surface"><span className="h-1.5 w-1.5 rotate-45 shrink-0 bg-blue-600" /><span className="truncate">{g.all_day ? "" : `${eventTimeLabel(g).slice(0, 5)} `}{g.title}</span></span>
      ))}
    </button>
  );

  const selDate = keyToDate(selected);
  const selCourses = showCourses ? day.courses : [];
  const selTasks = showTasks ? day.tasks : [];
  const selGoogle = showGoogle ? gByDay.get(selected) || [] : [];

  return (
    <section aria-label="Kalender" className="bg-surface-clean rounded-xl p-space-lg shadow-sm flex flex-col gap-space-md" data-testid="dashboard-calendar">
      <div className="flex flex-wrap items-center justify-between gap-space-sm">
        <div className="flex items-center gap-space-xs">
          <button type="button" aria-label={view === "month" ? "Bulan sebelumnya" : "Minggu sebelumnya"} className="p-1.5 rounded-lg hover:bg-surface-container-high text-on-surface" onClick={() => step(-1)}><span className="material-symbols-outlined text-[20px]">chevron_left</span></button>
          <h2 className="font-headline-sm text-headline-sm text-on-surface font-bold min-w-[10rem] text-center capitalize" aria-live="polite">{title}</h2>
          <button type="button" aria-label={view === "month" ? "Bulan berikutnya" : "Minggu berikutnya"} className="p-1.5 rounded-lg hover:bg-surface-container-high text-on-surface" onClick={() => step(1)}><span className="material-symbols-outlined text-[20px]">chevron_right</span></button>
          <button type="button" className="ml-1 px-3 py-1 rounded-lg border border-border-subtle font-label-sm text-label-sm text-on-surface hover:bg-surface-container-high" onClick={goToday}>Hari ini</button>
        </div>
        <div className="flex flex-wrap items-center gap-space-sm">
          <div className="flex gap-1 bg-surface-muted rounded-full p-0.5" role="group" aria-label="Tampilan">
            <button type="button" className={segment(view === "month")} aria-pressed={view === "month"} onClick={() => setView("month")}>Bulan</button>
            <button type="button" className={segment(view === "week")} aria-pressed={view === "week"} onClick={() => setView("week")}>Minggu</button>
          </div>
          <div className="flex gap-1 bg-surface-muted rounded-full p-0.5" role="group" aria-label="Filter">
            {(googleOn ? [...FILTERS, GOOGLE_FILTER] : FILTERS).map(([id, label]) => <button key={id} type="button" className={segment(filter === id)} aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</button>)}
          </div>
          <button type="button" className="flex items-center gap-1 px-3 py-1 rounded-lg border border-border-subtle font-label-sm text-label-sm text-on-surface hover:bg-surface-container-high" onClick={exportIcs}>
            <span className="material-symbols-outlined text-[16px]">download</span>Ekspor .ics
          </button>
          {googleAvailable() && (
            <button type="button" className="flex items-center gap-1 px-3 py-1 rounded-lg border border-border-subtle font-label-sm text-label-sm text-on-surface hover:bg-surface-container-high" onClick={() => setImportOpen(true)}>
              <span className="material-symbols-outlined text-[16px]">event_available</span>Impor dari Google
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-lg">
        <div className="lg:col-span-8">
          <div className="grid grid-cols-7 gap-1 mb-1 text-center font-label-sm text-label-sm text-text-muted">{WEEKDAYS.map((d) => <span key={d}>{d}</span>)}</div>
          <div className="grid grid-cols-7 gap-1" data-testid="calendar-grid">{view === "month" ? month.cells.map(monthCell) : week.map(weekCell)}</div>
          <div className="flex flex-wrap gap-space-md mt-space-sm font-label-sm text-label-sm text-text-muted">
            <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-primary-container" />Kuliah (warna per mata kuliah)</span>
            <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 bg-teal-600" />Tenggat tugas GetDone</span>
            {googleOn && <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rotate-45 bg-blue-600" />Agenda Google (baca-saja)</span>}
            <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 bg-state-urgent" />Terlambat</span>
            <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-state-urgent" />Hari padat (3+ tugas)</span>
          </div>
        </div>

        <div className="lg:col-span-4 flex flex-col gap-space-sm" data-testid="calendar-agenda">
          <div>
            <h3 className="font-label-lg text-label-lg font-semibold text-on-surface capitalize">{selDate.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long" })}{selected === todayKey ? " (hari ini)" : ""}</h3>
            <p className="font-label-sm text-label-sm text-text-muted">{selCourses.length} kuliah, {selTasks.length} tenggat{googleOn ? `, ${selGoogle.length} agenda Google` : ""}</p>
            {gNote && <p className="font-label-sm text-label-sm text-text-muted">{gNote}</p>}
          </div>
          {selCourses.length === 0 && selTasks.length === 0 && selGoogle.length === 0 && <p className="font-body-sm text-body-sm text-text-muted">Tidak ada agenda di tanggal ini.</p>}
          {selCourses.map((c) => (
            <div key={c.id} className="flex gap-space-sm rounded-lg bg-surface-container-low p-space-sm">
              <span className={`w-1 rounded-full shrink-0 ${c.accent || FALLBACK_ACCENT}`} aria-hidden="true" />
              <div className="min-w-0">
                <div className="font-label-sm text-label-sm text-primary font-semibold">{c.time || "Jam belum diisi"}</div>
                <div className="font-label-lg text-label-lg text-on-surface font-semibold truncate">{c.name}</div>
                <div className="font-label-sm text-label-sm text-text-muted truncate">{c.room || "Ruangan belum ditentukan"}</div>
              </div>
            </div>
          ))}
          {selGoogle.map((g) => (
            <div key={g.id} data-google="1" className="flex gap-space-sm rounded-lg bg-surface-container-low p-space-sm">
              <span className="w-1 rounded-full shrink-0 bg-blue-600" aria-hidden="true" />
              <div className="min-w-0">
                <div className="font-label-sm text-label-sm text-blue-600 font-semibold">{eventTimeLabel(g)} · Google</div>
                <div className="font-label-lg text-label-lg text-on-surface font-semibold truncate">{g.title}</div>
                {g.location && <div className="font-label-sm text-label-sm text-text-muted truncate">{g.location}</div>}
              </div>
            </div>
          ))}
          {selTasks.map((t) => {
            const done = t.status === "done";
            return (
              <div key={t.id} className="flex items-start gap-space-sm rounded-lg bg-surface-container-low p-space-sm">
                <button type="button" aria-label={done ? `Tandai belum selesai: ${t.title}` : `Tandai selesai: ${t.title}`} aria-pressed={done} className={`mt-0.5 h-5 w-5 shrink-0 rounded-md flex items-center justify-center border border-border-subtle ${done ? "bg-state-done text-on-primary" : "bg-surface-clean hover:bg-primary/20"}`} onClick={() => onToggleTask(t.id)}>
                  <span className={`material-symbols-outlined text-[16px] ${done ? "opacity-100" : "opacity-0"}`}>check</span>
                </button>
                <div className="min-w-0">
                  <div className={`font-label-lg text-label-lg font-semibold truncate ${done ? "line-through text-text-muted" : "text-on-surface"}`}>{t.title}</div>
                  <div className="font-label-sm text-label-sm text-text-muted truncate">{courseLabel(t.course, courses)}</div>
                  <div className={`font-label-sm text-label-sm font-semibold ${!done && isOverdue(t, now) ? "text-state-urgent" : "text-primary"}`}>Tenggat {hhmm(t.deadline)}{!done && isOverdue(t, now) ? " · terlambat" : ""}</div>
                </div>
              </div>
            );
          })}
          <button type="button" className="mt-1 flex items-center justify-center gap-1 rounded-lg border border-border-subtle px-3 py-2 font-label-md text-label-md text-primary hover:bg-surface-container-high" onClick={() => onAddTask(selected)}>
            <span className="material-symbols-outlined text-[18px]">add</span>Tambah tugas di tanggal ini
          </button>
        </div>
      </div>
          {importOpen && <GoogleImportModal initialMonth={cursor} onClose={() => setImportOpen(false)} />}
    </section>
  );
}
