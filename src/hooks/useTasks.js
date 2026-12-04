import { useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { API_ENABLED } from "../services/api.js";
import { QUERY_KEYS, queryClient } from "../services/queryClient.js";
import { fetchTasksFromServer } from "../services/remoteSync.js";
import { loadTasks, saveTasks } from "../services/taskService.js";

/** State tugas berbasis React Query (cache + deduplikasi) + persistensi write-through ke Laravel. */
export function useTasks() {
  const {
    data: tasks = [],
    isLoading,
    isFetching,
  } = useQuery({
    queryKey: QUERY_KEYS.tasks,
    queryFn: fetchTasksFromServer,
    initialData: () => (API_ENABLED ? undefined : loadTasks()),
  });

  const commit = useCallback((updater) => {
    let saved = true;
    const prev = queryClient.getQueryData(QUERY_KEYS.tasks) ?? loadTasks();
    const next = updater(prev);
    saved = saveTasks(next);
    queryClient.setQueryData(QUERY_KEYS.tasks, next);
    return saved;
  }, []);

  const addTask = useCallback(
    (task) => {
      const ok = commit((list) => [...list, task]);
      if (ok) toast.success("Tugas baru berhasil ditambahkan.");
      else toast.error("Gagal menyimpan tugas.");
    },
    [commit],
  );

  const removeTask = useCallback(
    (id) => {
      const ok = commit((list) => list.filter((t) => String(t.id) !== String(id)));
      if (ok) toast.success("Tugas berhasil dihapus.");
      else toast.error("Gagal menghapus tugas.");
    },
    [commit],
  );

  const updateTask = useCallback(
    (id, patch) => {
      const ok = commit((list) =>
        list.map((t) => {
          if (String(t.id) !== String(id)) return t;
          const next = { ...t, ...patch };
          if (patch.status !== undefined) {
            if (patch.status === "done") next.doneAt = Date.now();
            else delete next.doneAt;
          }
          return next;
        }),
      );
      if (!ok) return toast.error("Gagal memperbarui tugas.");
      if (patch.status === "done") toast.success("Tugas ditandai selesai!");
      else if (patch.status !== undefined) toast.info("Status tugas diperbarui.");
      else toast.success("Perubahan tugas disimpan.");
    },
    [commit],
  );

  return { tasks, isLoading, isFetching, addTask, removeTask, updateTask };
}
