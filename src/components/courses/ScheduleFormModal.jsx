import { useState } from "react";
import { useConfirm } from "../../context/ConfirmContext.jsx";
import { useEscapeKey } from "../../hooks/useEscapeKey.js";
import { SCHEDULE_TYPES, WEEK_DAYS, scheduleToPayload, validateScheduleForm } from "../../services/scheduleService.js";

const FIELD = "w-full px-space-md py-2.5 bg-surface-container-low rounded-xl text-on-surface font-body-md text-body-md outline-none focus:ring-2 focus:ring-primary-container/20 transition-all";
const LABEL = "font-label-md text-label-md font-semibold text-on-surface";
const HINT = "font-label-sm text-label-sm text-text-muted";

const EMPTY = { course_id: "", type: "teori", day: "Senin", start_time: "", end_time: "", room: "", lecturer: "" };

const formFrom = (schedule) =>
  schedule
    ? {
        course_id: schedule.course_id || "",
        type: schedule.type || "teori",
        day: schedule.day || "Senin",
        start_time: schedule.start_time || "",
        end_time: schedule.end_time || "",
        room: schedule.room || "",
        lecturer: schedule.lecturer || "",
      }
    : { ...EMPTY };

const conflictSummary = (list, day) => {
  const detail = list
    .map((c) => `${c.course_title || "Mata kuliah"} (${c.start_time}–${c.end_time})`)
    .join(", ");
  return `Jadwal ini bertabrakan pada hari ${day} dengan: ${detail}. Tetap simpan jadwal yang bertabrakan?`;
};

/** Formulir inline tambah/edit satu sesi jadwal kuliah. `initial` diisi untuk mode edit. */
export default function ScheduleFormModal({ courses, initial, onClose, onSubmit, onDelete }) {
  const editing = Boolean(initial);
  const confirm = useConfirm();
  const [form, setForm] = useState(() => formFrom(initial));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  useEscapeKey(true, onClose);

  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
    setError("");
    const invalid = validateScheduleForm(form);
    if (invalid) {
      setError(invalid);
      return;
    }
    setSaving(true);
    try {
      await onSubmit(scheduleToPayload(form));
      onClose();
    } catch (err) {
      if (err.code === "schedule_conflict") {
        const list = err.data?.conflicts || [];
        const ok = await confirm({
          title: "Jadwal Bertabrakan",
          message: conflictSummary(list, form.day),
          confirmText: "Simpan Tetap",
          cancelText: "Ubah Jam",
          variant: "warning",
        });
        if (ok) {
          try {
            await onSubmit(scheduleToPayload(form, true));
            onClose();
          } catch (err2) {
            setError(err2.message || "Jadwal tidak dapat disimpan.");
          }
        }
      } else {
        setError(err.message || "Jadwal tidak dapat disimpan.");
      }
    } finally {
      setSaving(false);
    }
  };

  const deleteSession = async () => {
    if (!onDelete || saving) return;
    setSaving(true);
    setError("");
    try {
      if (await onDelete()) onClose();
    } catch (err) {
      setError(err.message || "Sesi jadwal tidak dapat dihapus.");
    } finally {
      setSaving(false);
    }
  };

  const hasCourses = courses.length > 0;

  return (
    <section className="rounded-xl border border-border-subtle/60 bg-surface-clean p-space-md shadow-sm" aria-labelledby="schedule-form-title">
        <div className="mb-space-md flex items-center justify-between gap-space-sm border-b border-border-subtle/50 pb-space-md">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary-container text-[24px]">calendar_month</span>
            <h3 id="schedule-form-title" className="font-headline-sm text-headline-sm font-bold text-on-surface">
              {editing ? "Ubah Jadwal Kuliah" : "Tambah Jadwal Kuliah"}
            </h3>
          </div>
          <button className="w-8 h-8 rounded-lg flex items-center justify-center text-text-muted hover:text-on-surface hover:bg-surface-container transition-colors" type="button" aria-label="Tutup" onClick={onClose}>
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <form className="grid grid-cols-1 gap-space-md md:grid-cols-2" onSubmit={submit}>
          <div className="flex flex-col gap-1">
            <label className={LABEL} htmlFor="s-course">Mata Kuliah</label>
            <select className={FIELD} id="s-course" required value={form.course_id} onChange={set("course_id")} autoFocus disabled={!hasCourses}>
              <option value="">{hasCourses ? "Pilih mata kuliah..." : "Belum ada mata kuliah"}</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>{c.code ? `${c.name} (${c.code})` : c.name}</option>
              ))}
            </select>
            {!hasCourses && <span className={HINT}>Tambahkan mata kuliah terlebih dahulu sebelum membuat jadwal.</span>}
          </div>

          <div className="grid grid-cols-2 gap-space-md">
            <div className="flex flex-col gap-1">
              <label className={LABEL} htmlFor="s-type">Jenis Perkuliahan</label>
              <select className={FIELD} id="s-type" value={form.type} onChange={set("type")}>
                {SCHEDULE_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className={LABEL} htmlFor="s-day">Hari</label>
              <select className={FIELD} id="s-day" value={form.day} onChange={set("day")}>
                {WEEK_DAYS.map((d) => <option key={d}>{d}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-space-md">
            <div className="flex flex-col gap-1">
              <label className={LABEL} htmlFor="s-start">Jam Mulai</label>
              <input className={FIELD} id="s-start" type="time" required value={form.start_time} onChange={set("start_time")} />
            </div>
            <div className="flex flex-col gap-1">
              <label className={LABEL} htmlFor="s-end">Jam Selesai</label>
              <input className={FIELD} id="s-end" type="time" required value={form.end_time} onChange={set("end_time")} />
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label className={LABEL} htmlFor="s-room">Ruangan</label>
            <input className={FIELD} id="s-room" maxLength={150} placeholder="Contoh: Lab Komputer 3 / R. Teori 204" type="text" value={form.room} onChange={set("room")} />
          </div>

          <div className="flex flex-col gap-1">
            <label className={LABEL} htmlFor="s-lecturer">Nama Dosen <span className="font-normal text-text-muted">(opsional)</span></label>
            <input className={FIELD} id="s-lecturer" maxLength={200} placeholder="Gelar & Nama Lengkap Dosen" type="text" value={form.lecturer} onChange={set("lecturer")} />
          </div>

          <p className="text-state-urgent font-label-md text-label-md min-h-[1rem]" role="alert">{error}</p>

          <div className="flex items-center justify-end gap-space-sm border-t border-border-subtle/50 pt-space-md md:col-span-2">
            {editing && onDelete && (
              <button className="mr-auto rounded-xl px-space-md py-2 font-label-md text-label-md text-state-urgent hover:bg-error-container/40 transition-colors disabled:opacity-60" type="button" disabled={saving} onClick={deleteSession}>
                Hapus sesi ini
              </button>
            )}
            <button className="px-space-md py-2 rounded-xl text-on-surface font-label-md text-label-md hover:bg-surface-container transition-colors" type="button" onClick={onClose}>Batal</button>
            <button className="px-space-lg py-2 rounded-xl bg-primary-container text-on-primary font-label-md text-label-md hover:bg-cta-hover transition-all shadow-sm disabled:opacity-60" type="submit" disabled={saving || !hasCourses}>
              {editing ? "Simpan Perubahan" : "Simpan Jadwal"}
            </button>
          </div>
        </form>
    </section>
  );
}
