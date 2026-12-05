import { useState } from "react";
import { useEscapeKey } from "../../hooks/useEscapeKey.js";
import { missionToText } from "../../services/courseForm.js";
import { SCHEDULE_TYPES, WEEK_DAYS, validateScheduleForm } from "../../services/scheduleService.js";

const FIELD = "w-full px-space-md py-2.5 bg-surface-container-low rounded-xl text-on-surface font-body-md text-body-md outline-none focus:ring-2 focus:ring-primary-container/20 transition-all";
const LABEL = "font-label-md text-label-md font-semibold text-on-surface";
const HINT = "font-label-sm text-label-sm text-text-muted";
const EMPTY = {
  name: "", code: "", sks: "1", lecturer: "", day: "Senin", time: "", room: "",
  startTime: "", endTime: "", scheduleType: "teori", desc: "", vision: "", missionText: "",
};

const formFromCourse = (c) => {
  const match = String(c.time || "").match(/(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/);
  return {
    name: c.name || "", code: c.code || "", sks: String(c.sks || 1), lecturer: c.lecturer || "", day: c.day || "Senin",
    time: c.time || "", room: c.room || "",
    startTime: match ? `${String(+match[1]).padStart(2, "0")}:${match[2]}` : "",
    endTime: match ? `${String(+match[3]).padStart(2, "0")}:${match[4]}` : "",
    scheduleType: c.scheduleType || "teori", desc: c.desc || "", vision: c.vision || "", missionText: missionToText(c.mission),
  };
};

/** Formulir mata kuliah: tambah (tanpa `initial`) atau edit (`initial` = mata kuliah yang diedit). */
export default function AddCourseModal({ onClose, onSubmit, initial }) {
  const editing = Boolean(initial);
  const [form, setForm] = useState(() => (initial ? formFromCourse(initial) : EMPTY));
  const [extraSessions, setExtraSessions] = useState([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  useEscapeKey(true, onClose);

  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }));
  const setExtra = (index, name, value) =>
    setExtraSessions((sessions) => sessions.map((session, i) => i === index ? { ...session, [name]: value } : session));
  const submit = async (e) => {
    e.preventDefault();
    if (!editing) {
      const sessions = [{
        type: form.scheduleType,
        day: form.day,
        start_time: form.startTime,
        end_time: form.endTime,
      }, ...extraSessions];
      const invalidIndex = sessions.findIndex((session) => validateScheduleForm({
        course_id: "new-course",
        ...session,
      }));
      if (invalidIndex >= 0) {
        const invalid = validateScheduleForm({ course_id: "new-course", ...sessions[invalidIndex] });
        setError(invalidIndex === 0 ? invalid : `Jadwal tambahan ${invalidIndex}: ${invalid}`);
        return;
      }
    }
    setSaving(true);
    try {
      const message = await onSubmit({
        ...form,
        time: form.startTime && form.endTime ? `${form.startTime} - ${form.endTime}` : form.time,
        schedules: [{
          type: form.scheduleType,
          day: form.day,
          start_time: form.startTime,
          end_time: form.endTime,
          room: form.room,
          lecturer: form.lecturer,
        }, ...extraSessions.map((session) => ({
          ...session,
          room: form.room,
          lecturer: form.lecturer,
        }))],
      });
      if (message) setError(message);
    } finally {
      setSaving(false);
    }
  };
  const sksOptions = [...new Set([1, 2, 3, 4, Number(form.sks)])].filter(Number.isFinite).sort((a, b) => a - b);
  const title = editing ? "Edit Mata Kuliah" : "Tambah Mata Kuliah Baru";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 backdrop-blur-sm p-4 dark:bg-black/55"
      id="add-course-modal" role="dialog" aria-modal="true" aria-labelledby="add-course-title"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-surface-clean rounded-xl shadow-xl max-w-lg w-full max-h-[90vh] overflow-hidden flex flex-col animate-in fade-in zoom-in duration-200">
        <div className="p-space-lg flex items-center justify-between border-b border-border-subtle/50">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary-container text-[24px]">{editing ? "edit" : "school"}</span>
            <h3 id="add-course-title" className="font-headline-sm text-headline-sm font-bold text-on-surface">{title}</h3>
          </div>
          <button className="w-8 h-8 rounded-lg flex items-center justify-center text-text-muted hover:text-on-surface hover:bg-surface-container transition-colors" type="button" aria-label="Tutup" onClick={onClose}>
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>
        <form className="p-space-lg flex flex-col gap-space-md overflow-y-auto" onSubmit={submit}>
          <div className="flex flex-col gap-1">
            <label className={LABEL} htmlFor="c-name">Nama Mata Kuliah</label>
            <input className={FIELD} id="c-name" maxLength={80} placeholder="Contoh: Pengolahan Citra Digital" required type="text" autoFocus value={form.name} onChange={set("name")} />
          </div>
          <div className="grid grid-cols-2 gap-space-md">
            <div className="flex flex-col gap-1">
              <label className={LABEL} htmlFor="c-code">Kode Mata Kuliah</label>
              <input className={FIELD} id="c-code" maxLength={12} placeholder="CS405" type="text" value={form.code} onChange={set("code")} />
            </div>
            <div className="flex flex-col gap-1">
              <label className={LABEL} htmlFor="c-sks">Beban SKS</label>
              <select className={FIELD} id="c-sks" value={form.sks} onChange={set("sks")}>
                {sksOptions.map((n) => <option key={n} value={n}>{n} SKS</option>)}
              </select>
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <label className={LABEL} htmlFor="c-lecturer">Dosen Pengampu <span className="font-normal text-text-muted">(opsional)</span></label>
            <input className={FIELD} id="c-lecturer" maxLength={80} placeholder="Gelar & Nama Lengkap Dosen" type="text" value={form.lecturer} onChange={set("lecturer")} />
          </div>
          <div className="grid grid-cols-2 gap-space-md">
            <div className="flex flex-col gap-1">
              <label className={LABEL} htmlFor="c-day">Hari Kuliah</label>
              <select className={FIELD} id="c-day" value={form.day} onChange={set("day")}>
                {["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"].map((d) => <option key={d}>{d}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className={LABEL} htmlFor="c-schedule-type">Jenis Perkuliahan</label>
              <select className={FIELD} id="c-schedule-type" value={form.scheduleType} onChange={set("scheduleType")}>
                {SCHEDULE_TYPES.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-space-md">
            <div className="flex flex-col gap-1">
              <label className={LABEL} htmlFor="c-start-time">Jam Mulai {!editing && <span className="text-state-urgent">*</span>}</label>
              <input className={FIELD} id="c-start-time" type="time" value={form.startTime} onChange={set("startTime")} required={!editing} />
            </div>
            <div className="flex flex-col gap-1">
              <label className={LABEL} htmlFor="c-end-time">Jam Selesai {!editing && <span className="text-state-urgent">*</span>}</label>
              <input className={FIELD} id="c-end-time" type="time" value={form.endTime} onChange={set("endTime")} required={!editing} />
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <label className={LABEL} htmlFor="c-room">Ruangan Kelas / Lab</label>
            <input className={FIELD} id="c-room" maxLength={60} placeholder="Contoh: R. Teori 301 / Zoom Meeting" type="text" value={form.room} onChange={set("room")} />
          </div>
          {extraSessions.map((session, index) => (
            <div key={index} className="grid grid-cols-1 gap-space-sm rounded-xl border border-border-subtle/60 bg-surface-container-low p-space-md sm:grid-cols-2">
              <div className="flex items-center justify-between gap-2 sm:col-span-2">
                <strong className={LABEL}>Jadwal Tambahan {index + 1}</strong>
                <button
                  type="button"
                  className="rounded-lg px-2 py-1 text-label-sm text-state-urgent hover:bg-error-container/30"
                  onClick={() => setExtraSessions((sessions) => sessions.filter((_, i) => i !== index))}
                >
                  Hapus
                </button>
              </div>
              <div className="flex flex-col gap-1">
                <label className={LABEL} htmlFor={`c-extra-type-${index}`}>Jenis Perkuliahan</label>
                <select className={FIELD} id={`c-extra-type-${index}`} value={session.type} onChange={(e) => setExtra(index, "type", e.target.value)}>
                  {SCHEDULE_TYPES.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <label className={LABEL} htmlFor={`c-extra-day-${index}`}>Hari</label>
                <select className={FIELD} id={`c-extra-day-${index}`} value={session.day} onChange={(e) => setExtra(index, "day", e.target.value)}>
                  {WEEK_DAYS.map((day) => <option key={day}>{day}</option>)}
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <label className={LABEL} htmlFor={`c-extra-start-${index}`}>Jam Mulai</label>
                <input className={FIELD} id={`c-extra-start-${index}`} type="time" required value={session.start_time} onChange={(e) => setExtra(index, "start_time", e.target.value)} />
              </div>
              <div className="flex flex-col gap-1">
                <label className={LABEL} htmlFor={`c-extra-end-${index}`}>Jam Selesai</label>
                <input className={FIELD} id={`c-extra-end-${index}`} type="time" required value={session.end_time} onChange={(e) => setExtra(index, "end_time", e.target.value)} />
              </div>
            </div>
          ))}
          {!editing && (
            <button
              type="button"
              className="inline-flex w-fit items-center gap-1 rounded-lg px-2 py-1.5 text-label-md text-primary-container hover:bg-primary-container/10"
              onClick={() => setExtraSessions((sessions) => [...sessions, {
                type: "praktikum",
                day: WEEK_DAYS[(WEEK_DAYS.indexOf(form.day) + 1) % WEEK_DAYS.length],
                start_time: "",
                end_time: "",
              }])}
            >
              <span className="material-symbols-outlined text-[18px]">add</span>
              Tambah jadwal lain untuk mata kuliah ini
            </button>
          )}
          <div className="flex flex-col gap-1">
            <label className={LABEL} htmlFor="c-desc">Deskripsi <span className="font-normal text-text-muted">(opsional)</span></label>
            <textarea className={`${FIELD} resize-y`} id="c-desc" rows={3} maxLength={2000} placeholder="Gambaran singkat isi mata kuliah" value={form.desc} onChange={set("desc")} />
          </div>
          <div className="flex flex-col gap-1">
            <label className={LABEL} htmlFor="c-vision">Visi <span className="font-normal text-text-muted">(opsional)</span></label>
            <textarea className={`${FIELD} resize-y`} id="c-vision" rows={2} maxLength={2000} placeholder="Satu paragraf visi mata kuliah" value={form.vision} onChange={set("vision")} />
          </div>
          <div className="flex flex-col gap-1">
            <label className={LABEL} htmlFor="c-mission">Misi <span className="font-normal text-text-muted">(opsional)</span></label>
            <textarea className={`${FIELD} resize-y`} id="c-mission" rows={4} placeholder={"Satu baris = satu poin misi\nMaksimal 10 poin"} value={form.missionText} onChange={set("missionText")} />
            <span className={HINT}>Satu baris = satu poin. Baris kosong diabaikan.</span>
          </div>
          <p className="text-state-urgent font-label-md text-label-md" id="c-error" role="alert">{error}</p>
          <div className="flex items-center justify-end gap-space-sm pt-space-md border-t border-border-subtle/50 mt-space-xs">
            <button className="px-space-md py-2 rounded-xl text-on-surface font-label-md text-label-md hover:bg-surface-container transition-colors" type="button" onClick={onClose}>Batal</button>
            <button className="px-space-lg py-2 rounded-xl bg-primary-container text-on-primary font-label-md text-label-md hover:bg-cta-hover transition-all shadow-sm disabled:opacity-60" type="submit" disabled={saving}>
              {editing ? "Simpan Perubahan" : "Simpan Mata Kuliah"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
