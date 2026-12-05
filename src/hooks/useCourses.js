import { useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { getOnboarding } from "../services/academicData.js";
import { API_ENABLED } from "../services/api.js";
import { applyCourseEdit, buildCourseFromForm, loadCourses, saveCourses } from "../services/courseService.js";
import { QUERY_KEYS, queryClient } from "../services/queryClient.js";
import { fetchCoursesFromServer } from "../services/remoteSync.js";

/** State mata kuliah berbasis React Query (cache + deduplikasi) + persistensi write-through ke Laravel. */
export function useCourses() {
  const {
    data: courses = [],
    isLoading,
    isFetching,
  } = useQuery({
    queryKey: QUERY_KEYS.courses,
    queryFn: fetchCoursesFromServer,
    initialData: () => (API_ENABLED ? undefined : loadCourses()),
  });

  const commit = useCallback((updater) => {
    const prev = queryClient.getQueryData(QUERY_KEYS.courses) ?? loadCourses();
    const next = typeof updater === "function" ? updater(prev) : updater;
    if (!saveCourses(next)) console.warn("Mata kuliah tidak dapat disimpan.");
    queryClient.setQueryData(QUERY_KEYS.courses, next);
  }, []);

  const removeCourse = useCallback(
    (id, { silent = false } = {}) => {
      commit((list) => list.filter((c) => String(c.id) !== String(id)));
      if (!silent) toast.success("Mata kuliah berhasil dihapus.");
    },
    [commit],
  );

  const setSemesterStatus = useCallback(
    (id, status) => {
      const activeSemester = Number(getOnboarding().activeSemester) || 1;
      commit((list) =>
        list.map((c) =>
          String(c.id) === String(id)
            ? {
                ...c,
                semesterStatus: status,
                resultStatus: status === "current" ? "" : status,
                semesterNumber: status === "current" ? activeSemester : Math.max(1, activeSemester - 1),
              }
            : c,
        ),
      );
      toast.info("Status semester mata kuliah diperbarui.");
    },
    [commit],
  );

  /** @returns {string|null} pesan error, atau null bila berhasil */
  const addCourse = useCallback(
    (form) => {
      const result = buildCourseFromForm(form, courses);
      if (result.error) {
        toast.error(result.error);
        return result.error;
      }
      commit((list) => [...list, result.course]);
      toast.success("Mata kuliah berhasil ditambahkan.");
      return result.course;
    },
    [courses, commit],
  );

  /** @returns {string|null} pesan error, atau null bila berhasil */
  const updateCourse = useCallback(
    (id, form) => {
      const current = courses.find((c) => String(c.id) === String(id));
      if (!current) {
        toast.error("Mata kuliah tidak ditemukan.");
        return "Mata kuliah tidak ditemukan.";
      }
      const result = applyCourseEdit(form, current, courses);
      if (result.error) {
        toast.error(result.error);
        return result.error;
      }
      commit((list) => list.map((c) => (String(c.id) === String(id) ? result.course : c)));
      toast.success("Mata kuliah berhasil diperbarui.");
      return null;
    },
    [courses, commit],
  );

  /** Memperbarui info kontrak (hasil unggah/hapus di server) pada state lokal. Tidak ikut dikirim sebagai PUT. */
  const setContract = useCallback(
    (id, contract) => commit((list) => list.map((c) => (String(c.id) === String(id) ? { ...c, contract: contract || null } : c))),
    [commit],
  );

  return { courses, isLoading, isFetching, addCourse, updateCourse, removeCourse, setSemesterStatus, setContract };
}
