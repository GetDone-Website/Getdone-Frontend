import { Link } from "react-router-dom";
import StatusSelect from "./StatusSelect.jsx";
import TaskActionMenu from "./TaskActionMenu.jsx";
import { COURSE_BADGE, DEFAULT_BADGE, PRIORITY, formatDeadline, isLate, isUrgent } from "../../services/taskService.js";

export default function TaskCard({
  task,
  courseName,
  onView,
  onEdit,
  onDelete,
  onStatusChange,
  selectionMode = false,
  selected = false,
  onToggleSelect,
}) {
  const priority = PRIORITY[task.priority] || PRIORITY.medium;
  const done = task.status === "done";
  const urgent = isUrgent(task);

  const handleCardClick = (e) => {
    if (!selectionMode) return;
    if (e.target.closest("button, select, a, input, label")) return;
    onToggleSelect?.(task.id);
  };

  return (
    <div
      onClick={handleCardClick}
      className={`task-card bg-surface-clean rounded-xl p-space-lg shadow-sm hover:shadow-md transition-all duration-200 group relative flex flex-col gap-space-md${
        done ? " opacity-70" : ""
      }${selectionMode ? " cursor-pointer" : ""}${
        selected ? " ring-2 ring-primary-container bg-primary-container/[0.03]" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-space-sm">
        <div className="flex items-start gap-2.5 min-w-0">
          {selectionMode && (
            <label
              className="mt-0.5 flex items-center justify-center cursor-pointer flex-shrink-0"
              onClick={(e) => e.stopPropagation()}
            >
              <input
                type="checkbox"
                checked={selected}
                onChange={() => onToggleSelect?.(task.id)}
                aria-label={`Pilih tugas ${task.title}`}
                className="w-4 h-4 rounded border-border-subtle text-primary-container focus:ring-primary-container accent-[#006466] cursor-pointer"
              />
            </label>
          )}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={`px-2.5 py-0.5 rounded-full font-label-sm text-label-sm ${COURSE_BADGE[task.course] || DEFAULT_BADGE} font-semibold tracking-tight`}>{courseName}</span>
            <span className={`px-2 py-0.5 rounded-full font-label-sm text-label-sm ${priority.badge} font-medium flex items-center gap-1`}>
              <span className={`w-1.5 h-1.5 rounded-full ${priority.dot}`}></span>{priority.label}
            </span>
          </div>
        </div>
        <TaskActionMenu
          taskTitle={task.title}
          onView={onView}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      </div>
      <div className="flex flex-col gap-space-xs">
        <h3 className={`font-label-lg text-label-lg text-tertiary font-bold leading-snug${done ? " line-through" : ""}`}>{task.title}</h3>
        {task.desc ? <p className="font-body-sm text-body-sm text-text-muted line-clamp-2">{task.desc}</p> : null}
      </div>
      <div className="flex items-center justify-between pt-space-xs mt-auto">
        <div className={`flex items-center gap-1.5 font-label-sm text-label-sm ${urgent ? "text-state-urgent font-semibold bg-error-container/40" : "text-text-muted bg-surface-muted"} px-2 py-1 rounded-lg`}>
          <span className="material-symbols-outlined text-[14px]">schedule</span>
          <span>{isLate(task) ? "Terlambat • " : ""}{formatDeadline(task.deadline)}</span>
        </div>
      </div>
      <div className="gd-task-card-actions" onClick={(e) => e.stopPropagation()}>
        <label className="gd-task-status-label">Status
          <StatusSelect task={task} onChange={onStatusChange} />
        </label>
        {task.status === "in_progress" && (
          <Link className="gd-task-focus-link" to={`/analytics?task=${encodeURIComponent(String(task.id))}`}>
            <span className="material-symbols-outlined" aria-hidden="true">timer</span> Fokus pada tugas
          </Link>
        )}
      </div>
    </div>
  );
}
