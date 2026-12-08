import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { SkeletonTable, SkeletonTaskRow } from "../components/common/Skeleton.jsx";
import TaskCard from "../components/tasks/TaskCard.jsx";
import TaskHistoryView from "../components/tasks/TaskHistoryView.jsx";
import TaskTable from "../components/tasks/TaskTable.jsx";
import { CreateTaskModal, EditTaskModal, TaskDetailModal } from "../components/tasks/TaskModals.jsx";
import { useCourses } from "../hooks/useCourses.js";
import { usePageMeta } from "../hooks/usePageMeta.js";
import { useConfirm } from "../context/ConfirmContext.jsx";
import { useCompletedTasks, useTasks, useTrashedTasks } from "../hooks/useTasks.js";
import { courseLabel, getCourses, resolveCourseId, taskMatchesCourse } from "../services/academicData.js";
import { isCurrentCourse } from "../services/courseService.js";
import { loadPreferences } from "../services/preferencesService.js";
import { STATUS } from "../services/taskService.js";
import { API_ENABLED } from "../services/api.js";

const COLUMNS = [
  { key: "todo", title: "To Do", dot: "bg-text-muted", countId: "count-todo", cardsId: "col-todo-cards", addTitle: "Tambah ke kolom To Do" },
  { key: "in_progress", title: "In Progress", dot: "bg-state-progress", countId: "count-inprogress", cardsId: "col-inprogress-cards", addTitle: "Tambah ke kolom In Progress" },
  { key: "done", title: "Done", dot: "bg-state-done", countId: "count-done", cardsId: "col-done-cards" },
];
const VIEW_ON = "bg-surface-clean text-tertiary shadow-sm";
const VIEW_OFF = "text-text-muted hover:text-tertiary";
const SELECT = "w-full appearance-none bg-surface-clean px-space-md py-2.5 pr-8 rounded-xl text-tertiary text-body-sm font-medium shadow-sm focus:outline-none focus:ring-1 focus:ring-primary-container cursor-pointer";

const LEGACY_CREATE = [
  { value: "pemweb", label: "Pemrograman Web" },
  { value: "basisdata", label: "Basis Data" },
  { value: "algoritma", label: "Algoritma & Struktur Data" },
  { value: "uiux", label: "UI/UX Design" },
  { value: "jarkom", label: "Jaringan Komputer" },
];
const LEGACY_FILTER = [
  { value: "pemweb", label: "Pemrograman Web" },
  { value: "basisdata", label: "Basis Data" },
  { value: "algoritma", label: "Algoritma" },
  { value: "uiux", label: "UI/UX Design" },
  { value: "jarkom", label: "Jaringan Komputer" },
];

/** Opsi legacy + mata kuliah akademik (tanpa duplikasi value), seperti populateCourseOptions() di versi HTML. */
function mergeOptions(base, courses) {
  const seen = new Set(base.map((o) => o.value));
  const extra = courses.filter((c) => !seen.has(String(c.id))).map((c) => ({ value: String(c.id), label: c.name }));
  return [...base, ...extra];
}

const PRIORITY_RANK = { high: 0, medium: 1, low: 2 };
const makeComparator = (sortBy) => (a, b) => {
  if (sortBy === "priority") {
    return (PRIORITY_RANK[a.priority] ?? 1) - (PRIORITY_RANK[b.priority] ?? 1) || new Date(a.deadline) - new Date(b.deadline);
  }
  if (sortBy === "newest") {
    return String(b.id).localeCompare(String(a.id));
  }
  return new Date(a.deadline) - new Date(b.deadline);
};

export default function TasksPage() {
  usePageMeta({
    title: "Pusat Tugas | GetDone",
    bodyClass: "bg-background font-body-md text-body-md text-on-surface antialiased min-h-screen",
  });

  const {
    tasks,
    isLoading: tasksLoading,
    addTask,
    removeTask,
    updateTask,
    bulkRemoveTasks,
    restoreTask,
    forceDeleteTask,
  } = useTasks();
  const { courses: remoteCourses } = useCourses();
  const [searchParams] = useSearchParams();
  const academicCourses = useMemo(() => API_ENABLED ? remoteCourses : getCourses(), [remoteCourses]);

  const requestedCourse = searchParams.get("course") || "all";
  const requestedId = requestedCourse === "all" ? "all" : resolveCourseId(requestedCourse, academicCourses);

  const activeCourses = useMemo(() => academicCourses.filter(isCurrentCourse), [academicCourses]);

  const createOptions = useMemo(() => API_ENABLED
    ? [{ value: "", label: "Tanpa mata kuliah" }, ...activeCourses.map((c) => ({ value: String(c.id), label: c.name }))]
    : mergeOptions(LEGACY_CREATE, activeCourses), [activeCourses]);
  const filterOptions = useMemo(() => {
    const options = API_ENABLED ? academicCourses.map((c) => ({ value: String(c.id), label: c.name })) : mergeOptions(LEGACY_FILTER, academicCourses);
    if (requestedId !== "all" && !options.some((o) => o.value === requestedId)) {
      options.push({ value: requestedId, label: courseLabel(requestedCourse, academicCourses) });
    }
    return options;
  }, [academicCourses, requestedId, requestedCourse]);

  const [prefs, setPrefs] = useState(() => loadPreferences());
  useEffect(() => {
    const onPrefs = () => setPrefs(loadPreferences());
    window.addEventListener("getdone:preferences-changed", onPrefs);
    return () => window.removeEventListener("getdone:preferences-changed", onPrefs);
  }, []);

  const [query, setQuery] = useState("");
  const [courseFilter, setCourseFilter] = useState(requestedId);
  const [statusFilter, setStatusFilter] = useState("all");
  const [view, setView] = useState(() => loadPreferences().tasksDefaultView);
  const [activeSection, setActiveSection] = useState("active"); // "active" | "history"
  const [historyTab, setHistoryTab] = useState("completed"); // "completed" | "trashed"
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [viewing, setViewing] = useState(null);
  const [editing, setEditing] = useState(null);

  const { data: serverCompleted, isLoading: completedLoading } = useCompletedTasks(activeSection === "history");
  const { data: trashedTasks = [], isLoading: trashedLoading } = useTrashedTasks(true);

  const completedTasks = useMemo(() => {
    const base = Array.isArray(serverCompleted)
      ? serverCompleted
      : tasks.filter((t) => t.status === "done").sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));
    const q = query.toLowerCase().trim();
    return base.filter(
      (t) =>
        (!q || t.title.toLowerCase().includes(q) || (t.desc || "").toLowerCase().includes(q) || courseLabel(t.course, academicCourses).toLowerCase().includes(q)) &&
        taskMatchesCourse(t.course, courseFilter, academicCourses),
    );
  }, [serverCompleted, tasks, query, courseFilter, academicCourses]);

  const filteredTrashedTasks = useMemo(() => {
    const q = query.toLowerCase().trim();
    return trashedTasks.filter(
      (t) =>
        (!q || t.title.toLowerCase().includes(q) || (t.desc || "").toLowerCase().includes(q) || courseLabel(t.course, academicCourses).toLowerCase().includes(q)) &&
        taskMatchesCourse(t.course, courseFilter, academicCourses),
    );
  }, [trashedTasks, query, courseFilter, academicCourses]);

  useEffect(() => {
    const validIds = new Set(tasks.map((t) => String(t.id)));
    setSelectedIds((prev) => {
      let changed = false;
      const next = new Set();
      prev.forEach((id) => {
        if (validIds.has(id)) next.add(id);
        else changed = true;
      });
      return changed ? next : prev;
    });
  }, [tasks]);

  const courseName = (value) => courseLabel(value, academicCourses);
  const defaultCreateCourse = createOptions.some((o) => o.value === requestedId) ? requestedId : createOptions[0].value;

  const { filtered, groups } = useMemo(() => {
    const q = query.toLowerCase().trim();
    const sortFn = makeComparator(prefs.tasksDefaultSort);
    const list = tasks.filter(
      (t) =>
        (!q || t.title.toLowerCase().includes(q) || (t.desc || "").toLowerCase().includes(q) || courseLabel(t.course, academicCourses).toLowerCase().includes(q)) &&
        taskMatchesCourse(t.course, courseFilter, academicCourses) &&
        (statusFilter === "all" || t.status === statusFilter),
    );
    const g = { todo: [], in_progress: [], done: [] };
    list.forEach((t) => (g[t.status] || g.todo).push(t));
    g.todo.sort(sortFn);
    g.in_progress.sort(sortFn);
    g.done.sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));
    return { filtered: [...list].sort(sortFn), groups: g };
  }, [tasks, query, courseFilter, statusFilter, academicCourses, prefs.tasksDefaultSort]);

  const confirm = useConfirm();
  const handleDelete = async (id) => {
    if (prefs.confirmDeleteTask) {
      const target = tasks.find((t) => String(t.id) === String(id));
      const ok = await confirm({
        title: "Hapus Tugas?",
        message: `Tugas "${target?.title || "ini"}" akan dipindahkan ke Sampah pada History Tugas.`,
        confirmText: "Hapus",
        cancelText: "Batal",
        variant: "danger",
      });
      if (!ok) return;
    }
    removeTask(id);
  };

  const toggleSelect = useCallback((id) => {
    const key = String(id);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const selectAllFiltered = useCallback(() => {
    setSelectedIds(new Set(filtered.map((t) => String(t.id))));
  }, [filtered]);

  const clearSelection = useCallback(() => {
    setSelectedIds(new Set());
  }, []);

  const toggleTableSelectAll = useCallback(() => {
    const allInFilteredSelected = filtered.length > 0 && filtered.every((t) => selectedIds.has(String(t.id)));
    if (allInFilteredSelected) clearSelection();
    else selectAllFiltered();
  }, [filtered, selectedIds, clearSelection, selectAllFiltered]);

  const toggleSelectionMode = () => {
    setSelectionMode((prev) => {
      if (prev) setSelectedIds(new Set());
      return !prev;
    });
  };

  const handleBulkDelete = async () => {
    const count = selectedIds.size;
    if (count === 0 || bulkDeleting) return;
    const ok = await confirm({
      title: "Hapus Tugas Terpilih?",
      message: `Sebanyak ${count} tugas terpilih akan dipindahkan ke Sampah pada History Tugas.`,
      confirmText: `Hapus ${count} Tugas`,
      cancelText: "Batal",
      variant: "danger",
    });
    if (!ok) return;
    setBulkDeleting(true);
    try {
      const res = await bulkRemoveTasks([...selectedIds]);
      if (res.ok) {
        setSelectedIds(new Set());
        setSelectionMode(false);
      }
    } finally {
      setBulkDeleting(false);
    }
  };

  const handleRestoreToActive = (task) => {
    updateTask(task.id, { status: "todo" });
  };

  const handleForceDelete = async (task) => {
    const ok = await confirm({
      title: "Hapus Permanen?",
      message: `Tugas "${task.title}" akan dihapus secara permanen dan tidak dapat dipulihkan lagi.`,
      confirmText: "Hapus Permanen",
      cancelText: "Batal",
      variant: "danger",
    });
    if (!ok) return;
    await forceDeleteTask(task.id);
  };

  const handleStatus = (id, status) => STATUS[status] && updateTask(id, { status });
  const handleCreate = (task) => {
    addTask(task);
    setCreateOpen(false);
  };
  const handleSave = (id, patch) => {
    updateTask(id, patch);
    setEditing(null);
  };

  return (
    <main className="relative w-full pt-16 bg-background px-margin py-gutter min-h-screen">
      <div className="flex flex-col w-full">
        <CreateTaskModal
          open={createOpen} onClose={() => setCreateOpen(false)} onCreate={handleCreate}
          courseOptions={createOptions} defaultCourse={defaultCreateCourse}
        />
        <TaskDetailModal
          task={viewing}
          courseName={viewing ? courseName(viewing.course) : ""}
          onClose={() => setViewing(null)}
        />
        <EditTaskModal task={editing} courseName={editing ? courseName(editing.course) : ""} onClose={() => setEditing(null)} onSave={handleSave} />

        <section className="flex flex-col gap-space-lg mb-space-xl">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-space-md">
            <div className="flex flex-col">
              <div className="flex items-center gap-space-xs text-text-muted font-label-sm text-label-sm uppercase tracking-wider">
                <span>Akademik</span>
                <span>/</span>
                <span className="text-primary-container font-semibold">Pusat Tugas Mahasiswa</span>
              </div>
              <h1 className="font-headline-lg text-headline-lg text-tertiary tracking-tight">Pusat Tugas</h1>
              <p className="font-body-md text-body-md text-text-muted">Kelola beban semester, pantau tenggat waktu, dan tuntaskan proyek terstruktur.</p>
            </div>
            <div className="flex flex-col items-start md:items-end gap-space-xs">
              <div className="flex flex-wrap items-center gap-space-xs">
                <div className="flex items-center bg-surface-clean p-1 rounded-xl shadow-sm border border-border-subtle/50">
                  <button
                    type="button"
                    id="nav-active-tasks-btn"
                    aria-pressed={activeSection === "active"}
                    onClick={() => setActiveSection("active")}
                    className={`flex items-center gap-space-xs px-space-md py-1.5 rounded-lg font-label-md text-label-md transition-all duration-150 ${
                      activeSection === "active"
                        ? "bg-surface-container text-tertiary font-semibold shadow-xs"
                        : "text-text-muted hover:text-tertiary"
                    }`}
                  >
                    <span className="material-symbols-outlined text-[18px]">assignment</span>
                    <span>Daftar Tugas</span>
                  </button>
                  <button
                    type="button"
                    id="toggle-history-btn"
                    aria-pressed={activeSection === "history"}
                    onClick={() => {
                      setSelectionMode(false);
                      setSelectedIds(new Set());
                      setActiveSection("history");
                    }}
                    className={`flex items-center gap-space-xs px-space-md py-1.5 rounded-lg font-label-md text-label-md transition-all duration-150 ${
                      activeSection === "history"
                        ? "bg-surface-container text-tertiary font-semibold shadow-xs"
                        : "text-text-muted hover:text-tertiary"
                    }`}
                  >
                    <span className="material-symbols-outlined text-[18px]">history</span>
                    <span>History Tugas</span>
                    {trashedTasks.length > 0 && activeSection !== "history" && (
                      <span className="px-1.5 py-0.5 rounded-full bg-surface-muted text-label-sm font-bold text-primary">
                        {trashedTasks.length}
                      </span>
                    )}
                  </button>
                </div>

                {activeSection === "active" && (
                  <button
                    type="button"
                    id="toggle-selection-mode-btn"
                    aria-pressed={selectionMode}
                    onClick={toggleSelectionMode}
                    className={`font-label-md text-label-md px-space-md py-2 rounded-xl shadow-sm border border-border-subtle/50 transition-all duration-150 flex items-center gap-space-xs ${
                      selectionMode
                        ? "bg-primary-container/15 text-primary border-primary-container/40 font-semibold"
                        : "bg-surface-clean text-tertiary hover:bg-surface-container-high"
                    }`}
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      {selectionMode ? "close" : "checklist"}
                    </span>
                    <span>{selectionMode ? "Keluar Pilih" : "Pilih Tugas"}</span>
                  </button>
                )}
              </div>

              <button type="button" id="open-modal-btn" onClick={() => setCreateOpen(true)} className="bg-primary-container hover:bg-cta-hover text-on-primary font-label-lg text-label-lg px-space-lg py-2.5 rounded-xl shadow-sm transition-all duration-150 flex items-center gap-space-xs active:scale-[0.98]">
                <span className="material-symbols-outlined text-[20px]">add</span>
                <span>Tambah Tugas Baru</span>
              </button>
            </div>
          </div>

          <div className="bg-surface-clean rounded-xl p-space-md shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-space-md">
            <div className="relative flex-1 max-w-md">
              <span className="material-symbols-outlined absolute left-space-md top-1/2 -translate-y-1/2 text-text-muted text-[20px]">search</span>
              <input
                className="w-full bg-surface-clean pl-11 pr-space-md py-2.5 rounded-xl text-tertiary placeholder-text-muted text-body-md shadow-sm focus:outline-none focus:ring-1 focus:ring-primary-container transition-all"
                id="task-live-search" placeholder="Cari tugas, modul, atau kata kunci..." type="text"
                value={query} onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <div className="flex flex-wrap items-center gap-space-sm">
              <div className="relative flex-1 sm:flex-initial min-w-[140px]">
                <select className={SELECT} id="filter-matkul" aria-label="Filter mata kuliah" value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)}>
                  <option value="all">Semua Mata Kuliah</option>
                  {filterOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
                <span className="material-symbols-outlined absolute right-space-sm top-1/2 -translate-y-1/2 text-text-muted pointer-events-none text-[18px]">expand_more</span>
              </div>
              {activeSection === "active" && (
                <>
                  <div className="relative flex-1 sm:flex-initial min-w-[140px]">
                    <select className={SELECT} id="filter-status" aria-label="Filter status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                      <option value="all">Semua Status</option>
                      <option value="todo">To Do</option>
                      <option value="in_progress">In Progress</option>
                      <option value="done">Done</option>
                    </select>
                    <span className="material-symbols-outlined absolute right-space-sm top-1/2 -translate-y-1/2 text-text-muted pointer-events-none text-[18px]">expand_more</span>
                  </div>
                  <div className="h-6 w-[1px] bg-surface-container-highest hidden sm:block mx-space-xs"></div>
                  <div className="flex items-center bg-surface-muted p-1 rounded-xl shadow-inner">
                    <button type="button" id="view-kanban-btn" aria-pressed={view === "kanban"} onClick={() => setView("kanban")} className={`flex items-center gap-space-xs px-space-md py-1.5 rounded-lg font-label-md text-label-md transition-all duration-150 ${view === "kanban" ? VIEW_ON : VIEW_OFF}`}>
                      <span className="material-symbols-outlined text-[18px]">view_kanban</span>
                      <span className="hidden md:inline">Kanban</span>
                    </button>
                    <button type="button" id="view-table-btn" aria-pressed={view === "table"} onClick={() => setView("table")} className={`flex items-center gap-space-xs px-space-md py-1.5 rounded-lg font-label-md text-label-md transition-all duration-150 ${view === "table" ? VIEW_ON : VIEW_OFF}`}>
                      <span className="material-symbols-outlined text-[18px]">table_rows</span>
                      <span className="hidden md:inline">Table</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>

          {activeSection === "active" && selectionMode && (
            <div
              id="bulk-selection-bar"
              className="bg-surface-clean border border-primary-container/30 rounded-xl p-space-md shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm animate-[gd-pop_.15s_ease_both]"
            >
              <div className="flex items-center gap-space-sm">
                <span className="w-8 h-8 rounded-lg bg-primary-container/15 text-primary flex items-center justify-center">
                  <span className="material-symbols-outlined text-[18px]">check_box</span>
                </span>
                <div className="flex flex-col">
                  <span className="font-label-md text-label-md text-tertiary font-bold">
                    {selectedIds.size} tugas dipilih
                  </span>
                  <span className="font-label-sm text-label-sm text-text-muted">
                    Klik kartu atau baris tabel untuk memilih beberapa tugas sekaligus.
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-space-xs">
                <button
                  type="button"
                  id="bulk-select-all-btn"
                  onClick={selectAllFiltered}
                  disabled={filtered.length === 0}
                  className="px-space-md py-2 rounded-xl bg-surface-container hover:bg-surface-container-high text-tertiary font-label-md text-label-md font-semibold transition-colors disabled:opacity-50"
                >
                  Pilih Semua ({filtered.length})
                </button>
                <button
                  type="button"
                  id="bulk-clear-btn"
                  onClick={clearSelection}
                  disabled={selectedIds.size === 0}
                  className="px-space-md py-2 rounded-xl bg-surface-container hover:bg-surface-container-high text-tertiary font-label-md text-label-md transition-colors disabled:opacity-50"
                >
                  Batalkan Pilihan
                </button>
                <button
                  type="button"
                  id="bulk-delete-btn"
                  onClick={handleBulkDelete}
                  disabled={selectedIds.size === 0 || bulkDeleting}
                  className="inline-flex items-center gap-1.5 px-space-md py-2 rounded-xl bg-state-urgent hover:opacity-90 text-white font-label-md text-label-md font-semibold shadow-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <span className="material-symbols-outlined text-[18px]">delete</span>
                  <span>{bulkDeleting ? "Menghapus..." : "Hapus Terpilih"}</span>
                </button>
              </div>
            </div>
          )}
        </section>

        {activeSection === "history" ? (
          <TaskHistoryView
            activeTab={historyTab}
            onTabChange={setHistoryTab}
            completedTasks={completedTasks}
            trashedTasks={filteredTrashedTasks}
            completedLoading={completedLoading}
            trashedLoading={trashedLoading}
            courseName={courseName}
            onViewDetail={setViewing}
            onRestoreToActive={handleRestoreToActive}
            onRestoreFromTrash={restoreTask}
            onForceDelete={handleForceDelete}
          />
        ) : view === "kanban" ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter items-start transition-opacity duration-200" id="kanban-view">
            {COLUMNS.map((col) => (
              <div key={col.key} className="flex flex-col gap-space-md">
                <div className="bg-surface-clean px-space-md py-space-sm rounded-xl shadow-sm flex items-center justify-between">
                  <div className="flex items-center gap-space-sm">
                    <span className={`w-2.5 h-2.5 rounded-full ${col.dot}`}></span>
                    <h2 className="font-headline-sm text-headline-sm text-tertiary">{col.title}</h2>
                    <span className="bg-surface-muted text-text-muted font-label-md text-label-md px-2 py-0.5 rounded-full" id={col.countId}>{groups[col.key].length}</span>
                  </div>
                  {col.addTitle ? (
                    <button type="button" className="text-text-muted hover:text-primary-container p-1 rounded-lg transition-colors" title={col.addTitle} aria-label={col.addTitle} onClick={() => setCreateOpen(true)}>
                      <span className="material-symbols-outlined text-[20px]">add</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-1">
                      <span className="material-symbols-outlined text-state-done text-[20px]">check_circle</span>
                    </div>
                  )}
                </div>
                <div className="flex flex-col gap-space-md min-h-[160px] lg:min-h-[400px]" id={col.cardsId}>
                  {tasksLoading ? (
                    Array.from({ length: 3 }).map((_, idx) => <SkeletonTaskRow key={idx} />)
                  ) : groups[col.key].length === 0 ? (
                    <p className="text-center text-text-muted font-body-sm text-body-sm py-space-lg">Belum ada tugas</p>
                  ) : (
                    groups[col.key].map((task) => (
                      <TaskCard
                        key={task.id} task={task} courseName={courseName(task.course)}
                        onView={() => setViewing(task)}
                        onEdit={() => setEditing(task)} onDelete={() => handleDelete(task.id)}
                        onStatusChange={(status) => handleStatus(task.id, status)}
                        selectionMode={selectionMode}
                        selected={selectedIds.has(String(task.id))}
                        onToggleSelect={toggleSelect}
                      />
                    ))
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col gap-space-md w-full bg-surface-clean rounded-xl p-space-lg shadow-sm transition-opacity duration-200" id="table-view">
            {tasksLoading ? (
              <SkeletonTable rows={5} />
            ) : (
              <TaskTable
                tasks={filtered}
                courseName={courseName}
                onView={setViewing}
                onEdit={setEditing}
                onDelete={handleDelete}
                onStatusChange={handleStatus}
                selectionMode={selectionMode}
                selectedIds={selectedIds}
                onToggleSelect={toggleSelect}
                onToggleAll={toggleTableSelectAll}
              />
            )}
          </div>
        )}

        <footer className="mt-space-xl bg-surface-clean rounded-xl p-space-md shadow-sm flex flex-col sm:flex-row items-center justify-between gap-space-md">
          <div className="flex items-center gap-space-md">
            <div className="p-space-sm bg-primary-container/10 text-primary-container rounded-lg">
              <span className="material-symbols-outlined text-[24px]">school</span>
            </div>
            <div className="flex flex-col">
              <span className="font-label-md text-label-md text-tertiary font-bold">Ringkasan Selesai Pekan Ini</span>
              <span className="font-body-sm text-body-sm text-text-muted">{tasks.filter((t) => t.status === "done").length} dari {tasks.length} tugas telah diselesaikan.</span>
            </div>
          </div>
          <div className="flex items-center gap-space-sm">
            <span className="font-label-sm text-label-sm text-text-muted">Efisiensi Studi</span>
            <div className="flex items-center gap-1.5 font-label-md text-label-md text-state-done font-bold bg-secondary-container/30 px-space-md py-1 rounded-full">
              <span className="material-symbols-outlined text-[16px]">trending_up</span>
              <span>{tasks.length ? Math.round(tasks.filter((t) => t.status === "done").length / tasks.length * 100) : 0}% Selesai</span>
            </div>
          </div>
        </footer>
      </div>
    </main>
  );
}
