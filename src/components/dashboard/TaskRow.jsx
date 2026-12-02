import { useEffect, useRef, useState } from "react";
import { STATUS_OPTIONS, statusLabel } from "../../services/taskStatus.js";

const STATUS_DOT = { todo: "bg-text-muted", in_progress: "bg-state-progress", done: "bg-state-done" };
const STATUS_BADGE = {
  todo: "bg-surface-muted text-text-muted",
  in_progress: "bg-tertiary-fixed text-on-tertiary-fixed",
  done: "bg-state-done/15 text-state-done",
};
const badgeBase = "px-2 py-0.5 rounded-md font-label-sm text-label-sm font-semibold";

/** Satu baris tugas di widget "Prioritas Tugas". Titik tiga membuka menu ubah status. */
export default function TaskRow({ task, onToggle, onChangeStatus }) {
  const done = Boolean(task.done);
  const status = task.status || (done ? "done" : "todo");
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const buttonRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === "Escape") { setOpen(false); buttonRef.current?.focus(); } };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);

  const choose = (value) => {
    setOpen(false);
    buttonRef.current?.focus();
    if (value !== status) onChangeStatus?.(task.id, value);
  };
  return (
    <div
      className={`task-card flex flex-col sm:flex-row sm:items-center justify-between p-space-md rounded-xl bg-surface-container-low hover:bg-surface-container transition-all gap-space-sm${done ? " opacity-60" : ""}`}
      data-id={task.id}
    >
      <div className="flex items-start gap-space-md min-w-0">
        <button
          aria-label="Tandai selesai"
          aria-pressed={done}
          className={`task-toggle-btn mt-1 h-5 w-5 rounded-md shadow-inner flex items-center justify-center hover:bg-primary/20 transition-colors ${done ? "bg-state-done text-on-primary" : "bg-surface-clean text-surface-clean"}`}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggle(task.id);
          }}
        >
          <span className={`material-symbols-outlined text-[16px] transition-opacity ${done ? "opacity-100" : "opacity-0"}`}>check</span>
        </button>
        <div className="flex flex-col min-w-0">
          <div className="flex items-center gap-space-xs flex-wrap">
            <span className={task.courseClass}>{task.course}</span>
            <span className={task.priorityClass}>
              {task.urgent && <span className="h-1.5 w-1.5 rounded-full bg-state-urgent"></span>}
              {task.priority}
            </span>
            <span className={`${badgeBase} ${STATUS_BADGE[status]}`} data-testid="status-badge">{statusLabel(status)}</span>
          </div>
          <h3 className={`task-title font-label-lg text-label-lg text-on-surface font-semibold mt-1 truncate${done ? " line-through text-text-muted" : ""}`}>
            {task.title}
          </h3>
          <p className="font-body-sm text-body-sm text-text-muted line-clamp-1">{task.description}</p>
        </div>
      </div>
      <div className="flex items-center justify-between sm:justify-end gap-space-md shrink-0 pt-space-xs sm:pt-0">
        <div className={task.deadlineClass}>
          <span className="material-symbols-outlined text-[16px]">schedule</span>
          <span>{task.deadline}</span>
        </div>
        <div className="relative flex items-center gap-1" ref={wrapRef}>
          <button
            ref={buttonRef}
            className="p-1 rounded-md text-text-muted hover:text-on-surface hover:bg-surface-clean transition-colors"
            title="Ubah status"
            aria-label={`Ubah status: ${task.title}`}
            aria-haspopup="menu"
            aria-expanded={open}
            type="button"
            onClick={(e) => { e.stopPropagation(); setOpen((v) => !v); }}
          >
            <span className="material-symbols-outlined text-[18px]">more_vert</span>
          </button>
          {open && (
            <div role="menu" aria-label="Ubah status" className="absolute right-0 top-full mt-1 z-20 w-52 rounded-xl border border-border-subtle bg-surface-clean p-1.5 shadow-lg">
              <div className="px-3 pt-1.5 pb-1 font-label-sm text-label-sm text-text-muted">Ubah status</div>
              {STATUS_OPTIONS.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  role="menuitemradio"
                  aria-checked={o.value === status}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left font-label-md text-label-md text-on-surface hover:bg-surface-container-high"
                  onClick={(e) => { e.stopPropagation(); choose(o.value); }}
                >
                  <span className={`h-2 w-2 rounded-full ${STATUS_DOT[o.value]}`} aria-hidden="true" />
                  {o.label}
                  {o.value === status && <span className="material-symbols-outlined ml-auto text-[16px] text-primary" aria-hidden="true">check</span>}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
