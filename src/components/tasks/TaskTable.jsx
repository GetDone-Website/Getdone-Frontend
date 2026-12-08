import { useEffect, useRef } from "react";
import StatusSelect from "./StatusSelect.jsx";
import TaskActionMenu from "./TaskActionMenu.jsx";
import { COURSE_BADGE, DEFAULT_BADGE, PRIORITY, formatDeadline, isUrgent } from "../../services/taskService.js";

export default function TaskTable({
  tasks,
  courseName,
  onView,
  onEdit,
  onDelete,
  onStatusChange,
  selectionMode = false,
  selectedIds,
  onToggleSelect,
  onToggleAll,
}) {
  const selectAllRef = useRef(null);
  const selectedSet = selectedIds || new Set();
  const selectedCount = tasks.filter((t) => selectedSet.has(String(t.id))).length;
  const allSelected = tasks.length > 0 && selectedCount === tasks.length;
  const someSelected = selectedCount > 0 && selectedCount < tasks.length;

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someSelected;
    }
  }, [someSelected]);

  const colSpan = selectionMode ? 7 : 6;

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left">
        <thead>
          <tr className="text-text-muted font-label-sm text-label-sm uppercase tracking-wider bg-surface-muted/60">
            {selectionMode && (
              <th className="py-space-sm pl-space-md pr-2 rounded-l-lg w-10">
                <input
                  ref={selectAllRef}
                  type="checkbox"
                  checked={allSelected}
                  onChange={onToggleAll}
                  aria-label="Pilih semua tugas di tabel"
                  className="w-4 h-4 rounded border-border-subtle text-primary-container focus:ring-primary-container accent-[#006466] cursor-pointer align-middle"
                />
              </th>
            )}
            <th className={`py-space-sm px-space-md ${selectionMode ? "" : "rounded-l-lg"}`}>Judul Tugas</th>
            <th className="py-space-sm px-space-md">Mata Kuliah</th>
            <th className="py-space-sm px-space-md">Status</th>
            <th className="py-space-sm px-space-md">Prioritas</th>
            <th className="py-space-sm px-space-md">Batas Waktu</th>
            <th className="py-space-sm px-space-md text-right rounded-r-lg">Aksi</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-surface-muted font-body-sm text-body-sm" id="table-body">
          {tasks.length === 0 ? (
            <tr><td colSpan={colSpan} className="py-space-lg text-center text-text-muted">Belum ada tugas</td></tr>
          ) : (
            tasks.map((task) => {
              const isSelected = selectedSet.has(String(task.id));
              return (
                <tr
                  key={task.id}
                  onClick={(e) => {
                    if (!selectionMode) return;
                    if (e.target.closest("button, select, input, label")) return;
                    onToggleSelect?.(task.id);
                  }}
                  className={`transition-colors ${
                    selectionMode ? "cursor-pointer " : ""
                  }${isSelected ? "bg-primary-container/10 hover:bg-primary-container/15" : "hover:bg-surface-container-low/40"}`}
                >
                  {selectionMode && (
                    <td className="py-space-md pl-space-md pr-2 w-10" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => onToggleSelect?.(task.id)}
                        aria-label={`Pilih tugas ${task.title}`}
                        className="w-4 h-4 rounded border-border-subtle text-primary-container focus:ring-primary-container accent-[#006466] cursor-pointer align-middle"
                      />
                    </td>
                  )}
                  <td className="py-space-md px-space-md">
                    <div className="font-label-md text-label-md text-tertiary font-semibold">{task.title}</div>
                    {task.desc ? (
                      <p className="font-body-sm text-body-sm text-text-muted line-clamp-1 mt-0.5 max-w-md">{task.desc}</p>
                    ) : null}
                  </td>
                  <td className="py-space-md px-space-md">
                    <span className={`px-2 py-0.5 rounded font-label-sm text-label-sm ${COURSE_BADGE[task.course] || DEFAULT_BADGE}`}>{courseName(task.course)}</span>
                  </td>
                  <td className="py-space-md px-space-md" onClick={(e) => e.stopPropagation()}>
                    <StatusSelect className="gd-task-table-status" task={task} onChange={(status) => onStatusChange(task.id, status)} />
                  </td>
                  <td className="py-space-md px-space-md">
                    <span className={`font-semibold ${task.priority === "high" ? "text-state-urgent" : "text-text-muted"}`}>{(PRIORITY[task.priority] || PRIORITY.medium).label}</span>
                  </td>
                  <td className={`py-space-md px-space-md ${isUrgent(task) ? "text-state-urgent font-medium" : "text-text-muted"}`}>{formatDeadline(task.deadline)}</td>
                  <td className="py-space-md px-space-md text-right" onClick={(e) => e.stopPropagation()}>
                    <TaskActionMenu
                      taskTitle={task.title}
                      onView={() => onView(task)}
                      onEdit={() => onEdit(task)}
                      onDelete={() => onDelete(task.id)}
                    />
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
