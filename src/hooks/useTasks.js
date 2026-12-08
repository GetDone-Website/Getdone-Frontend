import { useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { API_ENABLED, getToken } from "../services/api.js";
import { QUERY_KEYS, queryClient } from "../services/queryClient.js";
import {
  archiveTasksLocally,
  bulkDeleteTasksOnServer,
  fetchCompletedTasksFromServer,
  fetchTasksFromServer,
  fetchTrashedTasksFromServer,
  flushSync,
  forceDeleteTaskOnServer,
  restoreTaskOnServer,
} from "../services/remoteSync.js";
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
    return { saved, prev, next };
  }, []);

  const addTask = useCallback(
    (task) => {
      const normalized = {
        ...task,
        id: task.id ?? String(Date.now()),
        status: task.status ?? "todo",
        desc: task.desc ?? task.description ?? "",
        createdAt: task.createdAt ?? new Date().toISOString(),
      };
      const { saved } = commit((list) => [...list, normalized]);
      if (saved) toast.success("Tugas baru berhasil ditambahkan.");
      else toast.error("Gagal menyimpan tugas.");
      return { ok: saved };
    },
    [commit],
  );

  const removeTask = useCallback(
    (id) => {
      let removed = null;
      const { saved } = commit((list) => {
        removed = list.find((t) => String(t.id) === String(id)) || null;
        return list.filter((t) => String(t.id) !== String(id));
      });
      if (saved) {
        if ((!API_ENABLED || !getToken()) && removed) {
          archiveTasksLocally([removed]);
        } else {
          flushSync().then(() => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.trashedTasks });
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.completedTasks });
          });
        }
        toast.success("Tugas dipindahkan ke Sampah.");
      } else {
        toast.error("Gagal menghapus tugas.");
      }
      return { ok: saved };
    },
    [commit],
  );

  const updateTask = useCallback(
    (id, patch) => {
      const { saved, next } = commit((list) =>
        list.map((t) => {
          if (String(t.id) !== String(id)) return t;
          const updated = { ...t, ...patch };
          if (patch.status !== undefined) {
            if (patch.status === "done") updated.doneAt = patch.doneAt ?? Date.now();
            else delete updated.doneAt;
          }
          return updated;
        }),
      );
      if (!saved) {
        toast.error("Gagal memperbarui tugas.");
        return { ok: false };
      }
      if (!API_ENABLED || !getToken()) {
        queryClient.setQueryData(QUERY_KEYS.completedTasks, next.filter((t) => t.status === "done"));
      } else {
        flushSync().then(() => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.completedTasks }));
      }
      if (patch.status === "done") toast.success("Tugas ditandai selesai!");
      else if (patch.status !== undefined) toast.info("Status tugas diperbarui.");
      else toast.success("Perubahan tugas disimpan.");
      return { ok: true };
    },
    [commit],
  );

  const bulkRemoveTasks = useCallback(async (ids) => {
    try {
      const res = await bulkDeleteTasksOnServer(ids);
      toast.success(`${res.deletedCount} tugas dipindahkan ke Sampah.`);
      return { ok: true, deletedCount: res.deletedCount };
    } catch (error) {
      toast.error(error?.message || "Gagal menghapus tugas terpilih.");
      return { ok: false };
    }
  }, []);

  const restoreTask = useCallback(async (id) => {
    try {
      const restored = await restoreTaskOnServer(id);
      toast.success(`Tugas "${restored?.title || ""}" berhasil dipulihkan.`);
      return { ok: true, task: restored };
    } catch (error) {
      toast.error(error?.message || "Gagal memulihkan tugas.");
      return { ok: false };
    }
  }, []);

  const forceDeleteTask = useCallback(async (id) => {
    try {
      await forceDeleteTaskOnServer(id);
      toast.success("Tugas dihapus secara permanen.");
      return { ok: true };
    } catch (error) {
      toast.error(error?.message || "Gagal menghapus tugas secara permanen.");
      return { ok: false };
    }
  }, []);

  return {
    tasks,
    isLoading,
    isFetching,
    addTask,
    removeTask,
    updateTask,
    bulkRemoveTasks,
    restoreTask,
    forceDeleteTask,
  };
}

export function useCompletedTasks(enabled = true) {
  return useQuery({
    queryKey: QUERY_KEYS.completedTasks,
    queryFn: fetchCompletedTasksFromServer,
    enabled,
  });
}

export function useTrashedTasks(enabled = true) {
  return useQuery({
    queryKey: QUERY_KEYS.trashedTasks,
    queryFn: fetchTrashedTasksFromServer,
    enabled,
  });
}
