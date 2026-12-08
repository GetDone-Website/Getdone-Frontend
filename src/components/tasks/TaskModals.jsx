import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { usePomodoroContext } from "../../context/PomodoroContext.jsx";
import { useAnimatedPresence } from "../../hooks/useAnimatedPresence.js";
import { useEscapeKey } from "../../hooks/useEscapeKey.js";
import {
  COURSE_BADGE,
  DEFAULT_BADGE,
  PRIORITY,
  STATUS,
  STATUS_KEYS,
  formatDeadline,
  isLate,
  isUrgent,
} from "../../services/taskService.js";

const BACKDROP = "fixed inset-0 bg-[#212F45]/45 backdrop-blur-[4px] z-50 transition-opacity duration-200 items-center justify-center p-gutter";
const PANEL = "bg-surface-clean w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl shadow-2xl p-space-xl flex flex-col gap-space-lg transform transition-transform duration-200";
const LABEL = "font-label-md text-label-md text-tertiary";
const INPUT = "w-full bg-surface-clean px-space-md py-space-sm rounded-xl text-tertiary text-body-md shadow-sm focus:outline-none focus:ring-1 focus:ring-primary-container";

/** Pembungkus modal dengan animasi masuk/keluar yang sama dengan versi HTML. */
function ModalShell({ open, onClose, id, containerId, title, children }) {
  const { mounted, shown } = useAnimatedPresence(open);
  useEscapeKey(open, onClose);
  if (!mounted) return null;
  return (
    <div
      className={`${BACKDROP} flex ${shown ? "opacity-100" : "opacity-0"}`} id={id}
      role="dialog" aria-modal="true" aria-label={title}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className={`${PANEL} ${shown ? "scale-100" : "scale-95"}`} id={containerId}>
        <div className="flex items-center justify-between">
          <div className="flex flex-col">
            <span className="font-label-sm text-label-sm text-text-muted uppercase tracking-wider">Pusat Tugas</span>
            <h3 className="font-headline-sm text-headline-sm text-tertiary">{title}</h3>
          </div>
          <button className="text-text-muted hover:text-state-urgent p-space-xs rounded-lg transition-colors" type="button" aria-label="Tutup" onClick={onClose}>
            <span className="material-symbols-outlined text-[22px]">close</span>
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

const MAX_DESC_LENGTH = 2000;
const emptyForm = (course) => ({ title: "", desc: "", course, priority: "high", date: "", time: "23:59" });

export function CreateTaskModal({ open, onClose, onCreate, courseOptions, defaultCourse }) {
  const [form, setForm] = useState(() => emptyForm(defaultCourse));
  const [error, setError] = useState("");
  const prevOpenRef = useRef(false);
  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }));

  // Reset seluruh isian & error setiap modal dibuka baru; sinkronkan mata kuliah jika opsi baru dimuat.
  useEffect(() => {
    const justOpened = open && !prevOpenRef.current;
    prevOpenRef.current = open;
    if (justOpened) {
      setForm(emptyForm(defaultCourse ?? courseOptions[0]?.value ?? ""));
      setError("");
      return;
    }
    if (open) {
      setForm((f) => (
        courseOptions.some((o) => o.value === f.course)
          ? f
          : { ...f, course: defaultCourse ?? courseOptions[0]?.value ?? "" }
      ));
    }
  }, [open, courseOptions, defaultCourse]);

  const close = onClose;
  const submit = (e) => {
    e.preventDefault();
    const title = form.title.trim();
    const desc = form.desc.trim().slice(0, MAX_DESC_LENGTH);
    const time = form.time || "23:59";
    if (title.length < 3) return setError("Judul tugas minimal 3 karakter.");
    if (!courseOptions.some((o) => o.value === form.course) || !PRIORITY[form.priority]) return setError("Mata kuliah atau prioritas tidak valid.");
    if (!form.date) return setError("Batas waktu wajib diisi.");
    const deadline = `${form.date}T${time}`;
    if (new Date(deadline) < new Date()) return setError("Batas waktu tidak boleh di masa lalu.");
    onCreate({ id: String(Date.now()), title, course: form.course, priority: form.priority, deadline, desc, status: "todo", createdAt: new Date().toISOString() });
    setForm(emptyForm(defaultCourse ?? courseOptions[0]?.value ?? ""));
    setError("");
  };

  return (
    <ModalShell open={open} onClose={close} id="modal-backdrop" containerId="modal-container" title="Tambah Tugas Akademik">
      <form className="flex flex-col gap-space-md" id="create-task-form" onSubmit={submit}>
        <div className="flex flex-col gap-space-xs">
          <label className={LABEL} htmlFor="f-title">Judul Tugas</label>
          <input className={`${INPUT} placeholder-text-muted`} id="f-title" maxLength={120} placeholder="Contoh: Analisis Kebutuhan Sistem E-Commerce" required type="text" autoFocus value={form.title} onChange={set("title")} />
        </div>
        <div className="grid grid-cols-2 gap-space-md">
          <div className="flex flex-col gap-space-xs">
            <label className={LABEL} htmlFor="f-matkul">Mata Kuliah</label>
            <select className={INPUT} id="f-matkul" value={form.course} onChange={set("course")}>
              {courseOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-space-xs">
            <label className={LABEL} htmlFor="f-priority">Prioritas</label>
            <select className={INPUT} id="f-priority" value={form.priority} onChange={set("priority")}>
              <option value="high">High (Mendesak)</option>
              <option value="medium">Medium (Moderat)</option>
              <option value="low">Low (Santai)</option>
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-space-md">
          <div className="flex flex-col gap-space-xs">
            <label className={LABEL} htmlFor="f-date">Batas Waktu (Deadline)</label>
            <input className={INPUT} id="f-date" required type="date" value={form.date} onChange={set("date")} />
          </div>
          <div className="flex flex-col gap-space-xs">
            <label className={LABEL} htmlFor="f-time">Jam</label>
            <input className={INPUT} id="f-time" type="time" value={form.time} onChange={set("time")} />
          </div>
        </div>
        <div className="flex flex-col gap-space-xs">
          <label className={LABEL} htmlFor="f-desc">Deskripsi Tugas <span className="font-normal text-text-muted">(opsional)</span></label>
          <textarea
            className={`${INPUT} placeholder-text-muted resize-y`}
            id="f-desc"
            maxLength={MAX_DESC_LENGTH}
            placeholder="Tambahkan catatan, instruksi, atau detail tugas..."
            rows={3}
            value={form.desc}
            onChange={set("desc")}
          />
        </div>
        <p className="text-state-urgent font-label-md text-label-md" id="f-error" role="alert">{error}</p>
        <div className="flex items-center justify-end gap-space-md pt-space-sm">
          <button className="px-space-md py-space-sm rounded-xl font-label-lg text-label-lg text-tertiary hover:bg-surface-muted transition-colors" type="button" onClick={close}>Batal</button>
          <button className="bg-primary-container hover:bg-cta-hover text-on-primary font-label-lg text-label-lg px-space-lg py-space-sm rounded-xl shadow-sm transition-all duration-150 flex items-center gap-space-xs" type="submit">
            <span className="material-symbols-outlined text-[18px]">add_task</span>
            Simpan Tugas
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function EditTaskModal({ task, courseName, onClose, onSave }) {
  const [last, setLast] = useState(task);

  if (task && task !== last) setLast(task);

  const current = task || last;

  return (
    <ModalShell
      open={Boolean(task)}
      onClose={onClose}
      id="edit-backdrop"
      containerId="edit-container"
      title="Edit Tugas"
    >
      {current && (
        <EditForm
          key={current.id}
          task={current}
          courseName={courseName}
          onClose={onClose}
          onSave={onSave}
        />
      )}
    </ModalShell>
  );
}


function EditForm({ task, courseName, onClose, onSave }) {
  const [title, setTitle] = useState(task.title || "");
  const [desc, setDesc] = useState(task.desc ?? task.description ?? "");
  const [status, setStatus] = useState(task.status || "todo");
  const [error, setError] = useState("");

  useEffect(() => {
    setTitle(task.title || "");
    setDesc(task.desc ?? task.description ?? "");
    setStatus(task.status || "todo");
    setError("");
  }, [task]);

  const disabledInput = `${INPUT} placeholder-text-muted opacity-60 cursor-not-allowed`;

  const submit = (e) => {
    e.preventDefault();

    const cleanTitle = title.trim();

    if (cleanTitle.length < 3) {
      return setError("Judul tugas minimal 3 karakter.");
    }

    if (cleanTitle.length > 120) {
      return setError("Judul tugas maksimal 120 karakter.");
    }

    if (!STATUS_KEYS.includes(status)) {
      return setError("Perubahan status tidak diizinkan.");
    }

    onSave(task.id, {
      title: cleanTitle,
      desc: desc.trim().slice(0, MAX_DESC_LENGTH),
      status,
    });
  };

  return (
    <form className="flex flex-col gap-space-md" id="edit-form" noValidate onSubmit={submit}>
      <div className="flex flex-col gap-space-xs">
        <label className={LABEL} htmlFor="e-title">Judul Tugas</label>
        <input
          className={`${INPUT} placeholder-text-muted`}
          id="e-title"
          maxLength={120}
          placeholder="Masukkan judul tugas..."
          required
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </div>

      <div className="flex flex-col gap-space-xs">
        <label className={LABEL} htmlFor="e-matkul">Mata Kuliah (tidak dapat diubah)</label>
        <input
          className={disabledInput}
          disabled
          id="e-matkul"
          type="text"
          value={courseName}
          readOnly
        />
      </div>

      <div className="flex flex-col gap-space-xs">
        <label className={LABEL} htmlFor="e-desc">Deskripsi Tugas <span className="font-normal text-text-muted">(opsional)</span></label>
        <textarea
          className={`${INPUT} placeholder-text-muted resize-y`}
          id="e-desc"
          maxLength={MAX_DESC_LENGTH}
          placeholder="Tambahkan catatan, instruksi, atau detail tugas..."
          rows={3}
          value={desc}
          onChange={(e) => setDesc(e.target.value)}
        />
      </div>

      <div className="flex flex-col gap-space-xs">
        <label className={LABEL} htmlFor="e-status">Status</label>
        <select
          className={INPUT}
          id="e-status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          {STATUS_KEYS.map((key) => (
            <option key={key} value={key}>{STATUS[key]}</option>
          ))}
        </select>
      </div>

      <p className="text-text-muted font-label-sm text-label-sm" id="e-hint">
        Status dapat diperbarui langsung melalui pilihan status pada kartu atau tabel.
      </p>

      <p className="text-state-urgent font-label-md text-label-md" id="e-error" role="alert">
        {error}
      </p>

      <div className="flex items-center justify-end gap-space-md pt-space-sm">
        <button
          className="px-space-md py-space-sm rounded-xl font-label-lg text-label-lg text-tertiary hover:bg-surface-muted transition-colors"
          type="button"
          onClick={onClose}
        >
          Batal
        </button>

        <button
          className="bg-primary-container hover:bg-cta-hover text-on-primary font-label-lg text-label-lg px-space-lg py-space-sm rounded-xl shadow-sm transition-all duration-150 flex items-center gap-space-xs"
          type="submit"
        >
          <span className="material-symbols-outlined text-[18px]">save</span>
          Simpan Perubahan
        </button>
      </div>
    </form>
  );
}

const STATUS_BADGE = {
  todo: "bg-surface-muted text-text-muted",
  in_progress: "bg-state-progress/15 text-state-progress",
  done: "bg-state-done/15 text-state-done",
};

const SECTION_EYEBROW = "font-label-sm text-label-sm text-text-muted uppercase tracking-wider font-semibold";

function formatCompactDateTime(value) {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function TaskDetailModal({ task, courseName, onClose }) {
  const [last, setLast] = useState(task);
  const navigate = useNavigate();
  const { focusOnTask } = usePomodoroContext();

  if (task && task !== last) setLast(task);

  const current = task || last;
  const priority = current ? PRIORITY[current.priority] || PRIORITY.medium : PRIORITY.medium;
  const statusLabel = current ? STATUS[current.status] || current.status || "To Do" : "To Do";
  const statusClass = current ? STATUS_BADGE[current.status] || STATUS_BADGE.todo : STATUS_BADGE.todo;
  const urgent = current ? isUrgent(current) : false;
  const late = current ? isLate(current) : false;
  const deadlineLabel = current ? formatCompactDateTime(current.deadline) || formatDeadline(current.deadline) : null;
  const createdLabel = current ? formatCompactDateTime(current.createdAt) : null;
  const updatedLabel = current ? formatCompactDateTime(current.updatedAt) : null;
  const completedLabel = current ? formatCompactDateTime(current.doneAt) : null;

  const handleFocusTask = () => {
    if (!current) return;
    focusOnTask(current.id);
    onClose();
    navigate(`/analytics?task=${encodeURIComponent(String(current.id))}`);
  };

  return (
    <ModalShell
      open={Boolean(task)}
      onClose={onClose}
      id="detail-backdrop"
      containerId="detail-container"
      title="Detail Tugas"
    >
      {current && (
        <div className="flex flex-col gap-space-md">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`px-2.5 py-1 rounded-full font-label-sm text-label-sm font-semibold tracking-tight ${COURSE_BADGE[current.course] || DEFAULT_BADGE}`}>
              {courseName}
            </span>
            <span className={`px-2.5 py-1 rounded-full font-label-sm text-label-sm font-medium inline-flex items-center gap-1.5 ${priority.badge}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${priority.dot}`} />
              <span>{priority.label}</span>
            </span>
            <span className={`px-2.5 py-1 rounded-full font-label-sm text-label-sm font-semibold ${statusClass}`}>
              {statusLabel}
            </span>
          </div>

          <div className="flex flex-col gap-1">
            <span className={SECTION_EYEBROW}>Judul Tugas</span>
            <h4 className="font-headline-sm text-headline-sm text-tertiary font-bold leading-snug break-words">
              {current.title}
            </h4>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className={SECTION_EYEBROW}>Deskripsi</span>
            <div className="bg-surface-container-low/70 border border-border-subtle/50 rounded-xl p-space-md font-body-md text-body-md text-tertiary whitespace-pre-line break-words leading-relaxed">
              {(current.desc ?? current.description ?? "").trim() ? (current.desc ?? current.description) : (
                <span className="text-text-muted italic">Tidak ada deskripsi tugas.</span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-space-sm">
            <div className="bg-surface-container-low/60 border border-border-subtle/40 rounded-xl p-space-md flex items-start gap-2.5">
              <span className="material-symbols-outlined text-[18px] text-primary mt-0.5">menu_book</span>
              <div className="min-w-0">
                <div className="font-label-sm text-label-sm text-text-muted">Mata Kuliah</div>
                <div className="font-label-md text-label-md text-tertiary font-semibold break-words">
                  {courseName}
                </div>
              </div>
            </div>

            <div className="bg-surface-container-low/60 border border-border-subtle/40 rounded-xl p-space-md flex items-start gap-2.5">
              <span className={`material-symbols-outlined text-[18px] mt-0.5 ${urgent ? "text-state-urgent" : "text-primary"}`}>
                schedule
              </span>
              <div className="min-w-0">
                <div className="font-label-sm text-label-sm text-text-muted">Deadline</div>
                <div className={`font-label-md text-label-md font-semibold ${urgent ? "text-state-urgent" : "text-tertiary"}`}>
                  {late ? "Terlambat • " : ""}{deadlineLabel}
                </div>
              </div>
            </div>

            <div className="bg-surface-container-low/60 border border-border-subtle/40 rounded-xl p-space-md flex items-start gap-2.5">
              <span className="material-symbols-outlined text-[18px] text-primary mt-0.5">flag</span>
              <div className="min-w-0">
                <div className="font-label-sm text-label-sm text-text-muted">Prioritas</div>
                <div className="font-label-md text-label-md text-tertiary font-semibold">
                  {priority.label}
                </div>
              </div>
            </div>

            <div className="bg-surface-container-low/60 border border-border-subtle/40 rounded-xl p-space-md flex items-start gap-2.5">
              <span className="material-symbols-outlined text-[18px] text-primary mt-0.5">task_alt</span>
              <div className="min-w-0">
                <div className="font-label-sm text-label-sm text-text-muted">Status Tugas</div>
                <div className="font-label-md text-label-md text-tertiary font-semibold">
                  {statusLabel}
                </div>
              </div>
            </div>

            {createdLabel && (
              <div className="bg-surface-container-low/60 border border-border-subtle/40 rounded-xl p-space-md flex items-start gap-2.5">
                <span className="material-symbols-outlined text-[18px] text-text-muted mt-0.5">calendar_today</span>
                <div className="min-w-0">
                  <div className="font-label-sm text-label-sm text-text-muted">Tanggal Dibuat</div>
                  <div className="font-label-md text-label-md text-tertiary font-semibold">{createdLabel}</div>
                </div>
              </div>
            )}

            {updatedLabel && (
              <div className="bg-surface-container-low/60 border border-border-subtle/40 rounded-xl p-space-md flex items-start gap-2.5">
                <span className="material-symbols-outlined text-[18px] text-text-muted mt-0.5">update</span>
                <div className="min-w-0">
                  <div className="font-label-sm text-label-sm text-text-muted">Terakhir Diperbarui</div>
                  <div className="font-label-md text-label-md text-tertiary font-semibold">{updatedLabel}</div>
                </div>
              </div>
            )}

            {completedLabel && (
              <div className="sm:col-span-2 bg-surface-container-low/60 border border-border-subtle/40 rounded-xl p-space-md flex items-start gap-2.5">
                <span className="material-symbols-outlined text-[18px] text-state-done mt-0.5">check_circle</span>
                <div className="min-w-0">
                  <div className="font-label-sm text-label-sm text-text-muted">Tanggal Selesai</div>
                  <div className="font-label-md text-label-md text-state-done font-semibold">{completedLabel}</div>
                </div>
              </div>
            )}
          </div>

          <div className="pt-space-xs">
            <button
              type="button"
              id="detail-focus-btn"
              onClick={handleFocusTask}
              className="w-full bg-primary-container hover:bg-cta-hover text-on-primary font-label-lg text-label-lg px-space-lg py-3 rounded-xl shadow-sm transition-all duration-150 flex items-center justify-center gap-space-xs active:scale-[0.98]"
            >
              <span className="material-symbols-outlined text-[20px]">timer</span>
              <span>Fokus pada Tugas</span>
            </button>
          </div>
        </div>
      )}
    </ModalShell>
  );
}
