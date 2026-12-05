import { useState } from "react";
import { SkeletonTaskRow } from "../common/Skeleton.jsx";
import { COURSE_BADGE, DEFAULT_BADGE, PRIORITY, STATUS } from "../../services/taskService.js";

function formatDateTime(value) {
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

export default function TaskHistoryView({
  activeTab,
  onTabChange,
  completedTasks = [],
  trashedTasks = [],
  completedLoading = false,
  trashedLoading = false,
  courseName,
  onViewDetail,
  onRestoreToActive,
  onRestoreFromTrash,
  onForceDelete,
}) {
  const [busyId, setBusyId] = useState(null);

  const runAction = async (id, fn) => {
    setBusyId(String(id));
    try {
      await fn();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section
      id="task-history-section"
      aria-label="History Tugas"
      className="bg-surface-clean rounded-xl p-space-lg shadow-sm flex flex-col gap-space-lg"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-space-md pb-space-md border-b border-border-subtle/50">
        <div className="flex items-start gap-space-md">
          <div className="w-10 h-10 rounded-xl bg-surface-container flex items-center justify-center text-tertiary flex-shrink-0">
            <span className="material-symbols-outlined text-[22px]">history</span>
          </div>
          <div className="flex flex-col">
            <h2 className="font-headline-sm text-headline-sm text-tertiary font-bold">History Tugas</h2>
            <p className="font-body-sm text-body-sm text-text-muted">
              Kelola tugas yang telah diselesaikan maupun tugas yang berada di Sampah.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1 bg-surface-muted p-1 rounded-xl self-start lg:self-auto">
          <button
            type="button"
            id="history-tab-completed"
            onClick={() => onTabChange("completed")}
            className={`flex items-center gap-space-xs px-space-md py-2 rounded-lg font-label-md text-label-md transition-all ${
              activeTab === "completed"
                ? "bg-primary-container text-on-primary shadow-sm font-semibold"
                : "text-text-muted hover:text-tertiary"
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">check_circle</span>
            <span>Tugas Selesai</span>
            <span
              className={`px-2 py-0.5 rounded-full text-label-sm font-bold ${
                activeTab === "completed"
                  ? "bg-white/20 text-on-primary"
                  : "bg-surface-container text-text-muted"
              }`}
            >
              {completedTasks.length}
            </span>
          </button>

          <button
            type="button"
            id="history-tab-trashed"
            onClick={() => onTabChange("trashed")}
            className={`flex items-center gap-space-xs px-space-md py-2 rounded-lg font-label-md text-label-md transition-all ${
              activeTab === "trashed"
                ? "bg-primary-container text-on-primary shadow-sm font-semibold"
                : "text-text-muted hover:text-tertiary"
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">delete_outline</span>
            <span>Sampah</span>
            <span
              className={`px-2 py-0.5 rounded-full text-label-sm font-bold ${
                activeTab === "trashed"
                  ? "bg-white/20 text-on-primary"
                  : "bg-surface-container text-text-muted"
              }`}
            >
              {trashedTasks.length}
            </span>
          </button>
        </div>
      </div>

      {activeTab === "completed" ? (
        <div className="flex flex-col gap-space-md" id="history-completed-list">
          {completedLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-space-md">
              {Array.from({ length: 2 }).map((_, i) => <SkeletonTaskRow key={i} />)}
            </div>
          ) : completedTasks.length === 0 ? (
            <div className="rounded-xl bg-surface-container-low/50 border border-border-subtle/40 p-space-xl flex flex-col items-center justify-center text-center gap-space-sm py-12">
              <div className="w-12 h-12 rounded-2xl bg-state-done/15 text-state-done flex items-center justify-center">
                <span className="material-symbols-outlined text-[28px]">task_alt</span>
              </div>
              <h3 className="font-headline-sm text-headline-sm text-tertiary font-bold">Belum Ada Tugas Selesai</h3>
              <p className="font-body-sm text-body-sm text-text-muted max-w-md">
                Tugas yang berstatus Done akan tersimpan di sini sebagai riwayat pencapaian akademik Anda.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-space-md">
              {completedTasks.map((task) => {
                const priority = PRIORITY[task.priority] || PRIORITY.medium;
                const deadlineLabel = formatDateTime(task.deadline);
                const doneAtLabel = formatDateTime(task.doneAt);
                const isBusy = busyId === String(task.id);
                return (
                  <article
                    key={task.id}
                    className="bg-surface-container-low/50 rounded-xl p-space-lg border border-border-subtle/60 flex flex-col gap-space-md"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`px-2.5 py-0.5 rounded-full font-label-sm text-label-sm font-semibold ${COURSE_BADGE[task.course] || DEFAULT_BADGE}`}>
                          {courseName(task.course)}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full font-label-sm text-label-sm font-medium inline-flex items-center gap-1 ${priority.badge}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${priority.dot}`} />
                          {priority.label}
                        </span>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full font-label-sm text-label-sm font-semibold bg-state-done/15 text-state-done">
                        {STATUS[task.status] || "Done"}
                      </span>
                    </div>

                    <div className="flex flex-col gap-space-xs">
                      <h3 className="font-label-lg text-label-lg text-tertiary font-bold leading-snug">
                        {task.title}
                      </h3>
                      <p className="font-body-sm text-body-sm text-text-muted line-clamp-2">
                        {task.desc || <span className="italic">Tidak ada deskripsi tugas.</span>}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-lg bg-surface-clean/80 border border-border-subtle/40 px-3 py-2 text-label-sm font-label-sm text-text-muted">
                      {deadlineLabel && (
                        <span className="inline-flex items-center gap-1">
                          <span className="material-symbols-outlined text-[15px]">schedule</span>
                          Deadline: {deadlineLabel}
                        </span>
                      )}
                      {doneAtLabel && (
                        <span className="inline-flex items-center gap-1 text-state-done font-medium">
                          <span className="material-symbols-outlined text-[15px]">check_circle</span>
                          Selesai: {doneAtLabel}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-space-xs pt-space-xs mt-auto">
                      <button
                        type="button"
                        onClick={() => onViewDetail(task)}
                        className="inline-flex items-center gap-1.5 px-space-md py-2 rounded-xl bg-surface-clean border border-border-subtle/60 hover:bg-surface-container-high text-tertiary font-label-md text-label-md transition-colors"
                      >
                        <span className="material-symbols-outlined text-[17px]">visibility</span>
                        <span>Lihat Detail</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => runAction(task.id, () => onRestoreToActive(task))}
                        className="inline-flex items-center gap-1.5 px-space-md py-2 rounded-xl bg-primary-container hover:bg-cta-hover text-on-primary font-label-md text-label-md font-semibold shadow-sm transition-colors disabled:opacity-50"
                      >
                        <span className="material-symbols-outlined text-[17px]">undo</span>
                        <span>Kembalikan ke Tugas Aktif</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-space-md" id="history-trashed-list">
          {trashedLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-space-md">
              {Array.from({ length: 2 }).map((_, i) => <SkeletonTaskRow key={i} />)}
            </div>
          ) : trashedTasks.length === 0 ? (
            <div className="rounded-xl bg-surface-container-low/50 border border-border-subtle/40 p-space-xl flex flex-col items-center justify-center text-center gap-space-sm py-12">
              <div className="w-12 h-12 rounded-2xl bg-surface-container text-text-muted flex items-center justify-center">
                <span className="material-symbols-outlined text-[28px]">delete_sweep</span>
              </div>
              <h3 className="font-headline-sm text-headline-sm text-tertiary font-bold">Sampah Kosong</h3>
              <p className="font-body-sm text-body-sm text-text-muted max-w-md">
                Tugas yang Anda hapus akan muncul di sini terlebih dahulu sehingga dapat dipulihkan kapan saja.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-space-md">
              {trashedTasks.map((task) => {
                const priority = PRIORITY[task.priority] || PRIORITY.medium;
                const deadlineLabel = formatDateTime(task.deadline);
                const deletedAtLabel = formatDateTime(task.deletedAt);
                const prevStatus = STATUS[task.status] || "To Do";
                const isBusy = busyId === String(task.id);
                return (
                  <article
                    key={task.id}
                    className="bg-surface-container-low/50 rounded-xl p-space-lg border border-border-subtle/60 flex flex-col gap-space-md"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`px-2.5 py-0.5 rounded-full font-label-sm text-label-sm font-semibold ${COURSE_BADGE[task.course] || DEFAULT_BADGE}`}>
                          {courseName(task.course)}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full font-label-sm text-label-sm font-medium inline-flex items-center gap-1 ${priority.badge}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${priority.dot}`} />
                          {priority.label}
                        </span>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full font-label-sm text-label-sm font-semibold bg-surface-container text-text-muted">
                        Status awal: {prevStatus}
                      </span>
                    </div>

                    <div className="flex flex-col gap-space-xs">
                      <h3 className="font-label-lg text-label-lg text-tertiary font-bold leading-snug">
                        {task.title}
                      </h3>
                      <p className="font-body-sm text-body-sm text-text-muted line-clamp-2">
                        {task.desc || <span className="italic">Tidak ada deskripsi tugas.</span>}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-lg bg-surface-clean/80 border border-border-subtle/40 px-3 py-2 text-label-sm font-label-sm text-text-muted">
                      {deadlineLabel && (
                        <span className="inline-flex items-center gap-1">
                          <span className="material-symbols-outlined text-[15px]">schedule</span>
                          Deadline: {deadlineLabel}
                        </span>
                      )}
                      {deletedAtLabel && (
                        <span className="inline-flex items-center gap-1 text-state-urgent font-medium">
                          <span className="material-symbols-outlined text-[15px]">history</span>
                          Dihapus: {deletedAtLabel}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-space-xs pt-space-xs mt-auto">
                      <button
                        type="button"
                        onClick={() => onViewDetail(task)}
                        className="inline-flex items-center gap-1.5 px-space-md py-2 rounded-xl bg-surface-clean border border-border-subtle/60 hover:bg-surface-container-high text-tertiary font-label-md text-label-md transition-colors"
                      >
                        <span className="material-symbols-outlined text-[17px]">visibility</span>
                        <span>Lihat Detail</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => runAction(task.id, () => onRestoreFromTrash(task.id))}
                        className="inline-flex items-center gap-1.5 px-space-md py-2 rounded-xl bg-primary-container hover:bg-cta-hover text-on-primary font-label-md text-label-md font-semibold shadow-sm transition-colors disabled:opacity-50"
                      >
                        <span className="material-symbols-outlined text-[17px]">restore_from_trash</span>
                        <span>Restore</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => runAction(task.id, () => onForceDelete(task))}
                        className="inline-flex items-center gap-1.5 px-space-md py-2 rounded-xl text-state-urgent hover:bg-error-container/30 font-label-md text-label-md font-semibold transition-colors disabled:opacity-50"
                      >
                        <span className="material-symbols-outlined text-[17px]">delete_forever</span>
                        <span>Hapus Permanen</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
