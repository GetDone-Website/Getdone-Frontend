import { useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { QUERY_KEYS, queryClient } from "../services/queryClient.js";
import {
  createSchedule,
  listSchedules,
  normalizeSchedule,
  removeSchedule,
  scheduleAvailable,
  sortSchedules,
  updateSchedule,
} from "../services/scheduleService.js";

/**
 * State jadwal kuliah berbasis React Query. Operasi tulis hanya tersedia saat backend aktif
 * (login + VITE_API_URL). Galat diteruskan ke pemanggil agar formulir bisa menangani bentrok jadwal.
 */
export function useSchedules() {
  const enabled = scheduleAvailable();
  const {
    data: schedules = [],
    isLoading,
    isFetching,
  } = useQuery({
    queryKey: QUERY_KEYS.schedules,
    queryFn: listSchedules,
    enabled,
  });

  const refresh = useCallback(() => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.schedules }), []);
  const hideCourse = useCallback((courseId) => {
    queryClient.setQueryData(QUERY_KEYS.schedules, (current = []) =>
      current.filter((item) => String(item.course_id) !== String(courseId)),
    );
  }, []);
  const stageCourseSchedules = useCallback((course, rows = []) => {
    if (!enabled || !rows.length) return [];
    const staged = rows.map((row) => normalizeSchedule({
      ...row,
      id: `pending-${globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`}`,
      course_id: course.id,
      course_title: course.name,
      course_code: course.code,
    }));
    queryClient.setQueryData(QUERY_KEYS.schedules, (current = []) => sortSchedules([...current, ...staged]));
    return staged.map((row) => row.id);
  }, [enabled]);
  const discardStagedSchedules = useCallback((ids = []) => {
    const stagedIds = new Set(ids);
    queryClient.setQueryData(QUERY_KEYS.schedules, (current = []) =>
      current.filter((item) => !stagedIds.has(item.id)),
    );
  }, []);

  const add = useCallback(
    async (payload, stagedId = null) => {
      const row = await createSchedule(payload);
      if (stagedId) {
        queryClient.setQueryData(QUERY_KEYS.schedules, (current = []) =>
          sortSchedules([...current.filter((item) => item.id !== stagedId), row]),
        );
      } else {
        void refresh();
      }
      toast.success("Jadwal berhasil ditambahkan.");
      return row;
    },
    [refresh],
  );

  const edit = useCallback(
    async (id, payload) => {
      const row = await updateSchedule(id, payload);
      void refresh();
      toast.success("Jadwal berhasil diperbarui.");
      return row;
    },
    [refresh],
  );

  const remove = useCallback(
    async (id) => {
      let removed;
      queryClient.setQueryData(QUERY_KEYS.schedules, (current = []) => {
        removed = current.find((item) => String(item.id) === String(id));
        return current.filter((item) => String(item.id) !== String(id));
      });
      try {
        await removeSchedule(id);
        void refresh();
        toast.success("Jadwal berhasil dihapus.");
      } catch (error) {
        if (removed) {
          queryClient.setQueryData(QUERY_KEYS.schedules, (current = []) =>
            sortSchedules([...current.filter((item) => String(item.id) !== String(id)), removed]),
          );
        }
        throw error;
      }
    },
    [refresh],
  );

  return {
    schedules, isLoading, isFetching, enabled, refresh, hideCourse,
    stageCourseSchedules, discardStagedSchedules, add, edit, remove,
  };
}
