import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { SkeletonCard } from "../common/Skeleton.jsx";
import { useConfirm } from "../../context/ConfirmContext.jsx";
import { useSchedules } from "../../hooks/useSchedules.js";
import { getOnboarding } from "../../services/academicData.js";
import { resolveOnboardingPeriod } from "../../services/onboardingService.js";
import { readJSON } from "../../services/storage.js";
import {
  TYPE_LABEL,
  WEEK_DAYS,
  accentForSchedule,
  groupByDay,
  scheduleToPayload,
} from "../../services/scheduleService.js";
import { STORAGE_KEYS } from "../../utils/constants.js";
import ExportScheduleMenu from "./ExportScheduleMenu.jsx";
import ScheduleFormModal from "./ScheduleFormModal.jsx";
import ScheduleGooglePanel from "./ScheduleGooglePanel.jsx";

const FILTERS = [{ value: "all", label: "Semua" }, ...WEEK_DAYS.map((d) => ({ value: d, label: d }))];
const CHIP_ON = "bg-primary-container text-on-primary shadow-xs";
const CHIP_OFF = "text-text-muted hover:bg-surface-container-high";

/** Identitas mahasiswa & semester untuk kop ekspor (opsional; diambil dari data lokal bila ada). */
function exportMeta() {
  const user = readJSON(STORAGE_KEYS.user, {}) || {};
  const period = resolveOnboardingPeriod(getOnboarding());
  const semesterLabel = [period.termLabel, period.label].filter(Boolean).join(" · ");
  return { studentName: user.fullName || "", studentNim: user.nim || "", semesterLabel };
}

/** Jadwal mingguan inline di halaman mata kuliah (Senin–Sabtu). */
export default function WeeklyTimetable({ courses, coursesLoading, onDeleteCourse }) {
  const confirm = useConfirm();
  const { schedules, isLoading, enabled, add, edit, remove } = useSchedules();
  const [filter, setFilter] = useState("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const importedLegacyIds = useRef(new Set());
  const legacyImportDone = useRef(false);

  const grouped = useMemo(() => groupByDay(schedules), [schedules]);
  const visibleDays = filter === "all" ? WEEK_DAYS : [filter];
  const total = schedules.length;

  useEffect(() => {
    if (!enabled || isLoading || coursesLoading || legacyImportDone.current) return;
    legacyImportDone.current = true;
    const scheduleCourseIds = new Set(schedules.map((item) => String(item.course_id)));
    const legacy = courses.filter((course) => {
      if ((course.semesterStatus || "current") !== "current") return false;
      if (!/^[0-9a-f-]{36}$/i.test(String(course.id))) return false;
      if (scheduleCourseIds.has(String(course.id)) || importedLegacyIds.current.has(String(course.id))) return false;
      const match = String(course.time || "").match(/(\d{1,2})[:.](\d{2})\s*-\s*(\d{1,2})[:.](\d{2})/);
      return match && WEEK_DAYS.includes(course.day);
    });
    for (const course of legacy) importedLegacyIds.current.add(String(course.id));
    legacy.forEach(async (course) => {
      const match = String(course.time).match(/(\d{1,2})[:.](\d{2})\s*-\s*(\d{1,2})[:.](\d{2})/);
      try {
        await add(scheduleToPayload({
          course_id: course.id,
          type: course.scheduleType === "praktikum" ? "praktikum" : "teori",
          day: course.day,
          start_time: `${String(+match[1]).padStart(2, "0")}:${match[2]}`,
          end_time: `${String(+match[3]).padStart(2, "0")}:${match[4]}`,
          room: course.room,
          lecturer: course.lecturer,
        }));
      } catch (error) {
        toast.error(error?.code === "schedule_conflict"
          ? `Jadwal ${course.name} bertabrakan. Tambahkan atau sesuaikan sesi secara manual.`
          : `Jadwal ${course.name} belum dapat disinkronkan.`);
      }
    });
  }, [courses, coursesLoading, schedules, isLoading, enabled, add]);

  const openEdit = (item) => {
    setEditing(item);
    setFormOpen(true);
  };
  const handleDeleteCourse = async (item) => {
    if (!item.course_id || !onDeleteCourse) return;
    setBusyId(item.id);
    try {
      await onDeleteCourse(item.course_id);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteSession = async (item) => {
    const ok = await confirm({
      title: "Hapus Sesi Jadwal?",
      message: `Sesi ${item.course_title} pada ${item.day}, ${item.start_time}–${item.end_time} akan dihapus. Mata kuliah tetap ada di daftar.`,
      confirmText: "Hapus",
      cancelText: "Batal",
      variant: "danger",
    });
    if (!ok) return false;
    setBusyId(item.id);
    void remove(item.id)
      .catch((e) => toast.error(e?.message || "Jadwal tidak dapat dihapus."))
      .finally(() => setBusyId(null));
    return true;
  };

  const gridClass = filter === "all"
    ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-space-sm"
    : "grid grid-cols-1 gap-space-sm";

  return (
    <section className="gd-tt-section flex w-full flex-col gap-space-md rounded-xl bg-surface-clean p-space-md shadow-sm">
      <ScheduleGooglePanel />

      <div className="flex flex-wrap items-center justify-between gap-space-sm">
        <div className="gd-tt-filters" role="group" aria-label="Filter hari">
          {FILTERS.map((f) => (
            <button
              key={f.value} type="button" aria-pressed={filter === f.value}
              onClick={() => setFilter(f.value)}
              className={`px-space-md py-1.5 rounded-lg font-label-md text-label-md transition-colors ${filter === f.value ? CHIP_ON : CHIP_OFF}`}
            >
              {f.label}{f.value !== "all" ? ` (${grouped[f.value]?.length || 0})` : ` (${total})`}
            </button>
          ))}
        </div>
        <ExportScheduleMenu items={schedules} meta={exportMeta()} />
      </div>

      {formOpen && (
        <ScheduleFormModal
          courses={courses}
          initial={editing}
          onClose={() => { setFormOpen(false); setEditing(null); }}
          onSubmit={(payload) => (editing ? edit(editing.id, payload) : add(payload))}
          onDelete={editing ? () => handleDeleteSession(editing) : undefined}
        />
      )}

      {!enabled && (
        <div className="gd-course-empty">
          <strong>Jadwal tersimpan melalui akun GetDone.</strong>
          <span>Masuk ke akun Anda agar jadwal dapat dimuat, disimpan, dan diekspor.</span>
        </div>
      )}

      {enabled && isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-space-sm">
          {Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
      ) : enabled && total === 0 ? (
        <div className="gd-tt-empty rounded-xl bg-surface-container-low">
          <span className="material-symbols-outlined text-[42px] text-primary-container">event_note</span>
          <strong>Belum ada jadwal kuliah</strong>
          <span>Jadwal akan tampil di sini setelah mata kuliah beserta hari dan jamnya ditambahkan dari daftar mata kuliah.</span>
        </div>
      ) : (
        <div className={gridClass}>
          {visibleDays.map((day) => (
            <section key={day} className="gd-tt-col" aria-label={`Jadwal hari ${day}`}>
              <h3 className="gd-tt-day">
                <span>{day}</span>
                <span className="gd-tt-count">{grouped[day]?.length || 0}</span>
              </h3>
              <div className="gd-tt-slots">
                {(grouped[day] || []).length === 0 ? (
                  <p className="gd-tt-none">Tidak ada jadwal</p>
                ) : (
                  grouped[day].map((item) => {
                    const accent = accentForSchedule(item);
                    return (
                      <article key={item.id} className="gd-tt-card">
                        <span className={`gd-tt-accent ${accent}`} aria-hidden="true" />
                        <div className="gd-tt-card-body">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h4 className="gd-tt-course" title={item.course_title}>{item.course_title}</h4>
                            </div>
                            <div className="gd-tt-card-actions">
                              <button type="button" aria-label={`Ubah jadwal ${item.course_title}`} onClick={() => openEdit(item)}>
                                <span className="material-symbols-outlined text-[16px]">edit</span>
                              </button>
                              <button type="button" aria-label={`Hapus mata kuliah ${item.course_title}`} disabled={busyId === item.id} onClick={() => handleDeleteCourse(item)}>
                                <span className="material-symbols-outlined text-[16px]">delete</span>
                              </button>
                            </div>
                          </div>
                          <div className="gd-tt-time">
                            <span className="material-symbols-outlined text-[15px]">schedule</span>
                            {item.start_time}–{item.end_time}
                          </div>
                          <div className="gd-tt-meta">
                            <span className="gd-tt-type">{TYPE_LABEL[item.type] || "Teori"}</span>
                            {item.room && <span className="truncate" title={item.room}>{item.room}</span>}
                          </div>
                          {item.lecturer && <p className="gd-tt-lecturer truncate" title={item.lecturer}>{item.lecturer}</p>}
                          {item.synced && (
                            <span className="gd-tt-synced" title="Tersinkron ke Google Calendar">
                              <span className="material-symbols-outlined text-[14px]">cloud_done</span>Google
                            </span>
                          )}
                        </div>
                      </article>
                    );
                  })
                )}
              </div>
            </section>
          ))}
        </div>
      )}

      {enabled && total > 0 && (
        <div className="gd-tt-legend">
          <span className="material-symbols-outlined text-[16px]">palette</span>
          Warna setiap mata kuliah dibuat konsisten. Satu mata kuliah dapat memiliki beberapa sesi dalam seminggu.
        </div>
      )}
    </section>
  );
}
