/** Logika murni perubahan status tugas (To Do / In Progress / Done) untuk menu titik tiga. */
export const STATUS_OPTIONS = [
  { value: "todo", label: "To Do" },
  { value: "in_progress", label: "In Progress" },
  { value: "done", label: "Done" },
];

const VALID = new Set(STATUS_OPTIONS.map((o) => o.value));

export const statusLabel = (status) => STATUS_OPTIONS.find((o) => o.value === status)?.label || "To Do";

/** Mengembalikan tugas baru dengan status diganti; doneAt diisi saat Done dan dihapus saat keluar dari Done. */
export function applyStatus(task, status, now = Date.now()) {
  if (!VALID.has(status) || task.status === status) return task;
  const { doneAt, ...rest } = task; // eslint-disable-line no-unused-vars
  return status === "done" ? { ...rest, status, doneAt: now } : { ...rest, status };
}

/** Mengubah status satu tugas di dalam daftar; daftar yang sama dikembalikan bila tidak ada perubahan. */
export function updateTaskStatus(tasks, id, status, now = Date.now()) {
  let changed = false;
  const next = tasks.map((t) => {
    if (String(t.id) !== String(id)) return t;
    const updated = applyStatus(t, status, now);
    if (updated !== t) changed = true;
    return updated;
  });
  return changed ? next : tasks;
}
