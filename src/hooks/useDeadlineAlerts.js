import { useCallback, useEffect, useMemo, useState } from "react";
import { courseLabel } from "../services/academicData.js";
import { loadCourses } from "../services/courseService.js";
import { alertKey, buildAlerts, formatRemaining, pendingNotifications, pruneMap } from "../services/deadlineAlerts.js";
import { loadPreferences } from "../services/preferencesService.js";
import { readJSON, writeJSON } from "../services/storage.js";
import { loadTasks } from "../services/taskService.js";
import { STORAGE_KEYS } from "../utils/constants.js";

const MAX_INDIVIDUAL_NOTIFICATIONS = 3;
const browserNotificationsReady = (prefs) =>
  prefs.desktopNotification && typeof Notification !== "undefined" && Notification.permission === "granted";

/**
 * Peringatan tenggat terdekat untuk lonceng notifikasi + notifikasi browser (sekali per tugas dan tenggat).
 * Peringatan dihitung dari tugas: selesai/tanpa tenggat/di luar jendela => tidak muncul.
 */
export function useDeadlineAlerts() {
  const [tasks, setTasks] = useState(loadTasks);
  const [courses, setCourses] = useState(loadCourses);
  const [prefs, setPrefs] = useState(loadPreferences);
  const [now, setNow] = useState(() => new Date());
  const [dismissed, setDismissed] = useState(() => readJSON(STORAGE_KEYS.alertsDismissed, {}));

  useEffect(() => {
    const onTasks = () => setTasks(loadTasks());
    const onCourses = () => setCourses(loadCourses());
    const onPrefs = () => setPrefs(loadPreferences());
    window.addEventListener("getdone:tasks-changed", onTasks);
    window.addEventListener("getdone:courses-changed", onCourses);
    window.addEventListener("getdone:preferences-changed", onPrefs);
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => {
      window.removeEventListener("getdone:tasks-changed", onTasks);
      window.removeEventListener("getdone:courses-changed", onCourses);
      window.removeEventListener("getdone:preferences-changed", onPrefs);
      clearInterval(timer);
    };
  }, []);

  const alerts = useMemo(
    () => buildAlerts(tasks, now, prefs.urgentThresholdHours, dismissed).map((a) => ({
      ...a,
      courseName: courseLabel(a.course, courses),
      remaining: formatRemaining(a.msLeft),
    })),
    [tasks, courses, now, prefs.urgentThresholdHours, dismissed],
  );

  // Buang catatan dismiss untuk tugas yang sudah tidak ada / tenggatnya berubah.
  useEffect(() => {
    const valid = new Set(tasks.map(alertKey));
    const pruned = pruneMap(dismissed, valid);
    if (Object.keys(pruned).length !== Object.keys(dismissed).length) {
      setDismissed(pruned);
      writeJSON(STORAGE_KEYS.alertsDismissed, pruned);
    }
  }, [tasks, dismissed]);

  // Notifikasi browser: sekali per tugas+tenggat; banyak sekaligus diringkas jadi satu.
  useEffect(() => {
    if (!browserNotificationsReady(prefs) || !alerts.length) return;
    const notified = readJSON(STORAGE_KEYS.alertsNotified, {});
    const pending = pendingNotifications(alerts, notified);
    if (!pending.length) return;
    try {
      if (pending.length > MAX_INDIVIDUAL_NOTIFICATIONS) {
        new Notification("GetDone: tugas mendekati tenggat", { body: `${pending.length} tugas perlu dikerjakan. Buka GetDone untuk melihat daftarnya.`, tag: "getdone-alerts-summary" });
      } else {
        pending.forEach((a) => new Notification(`GetDone: ${a.title}`, { body: `${a.courseName} · ${a.remaining}`, tag: a.key }));
      }
    } catch (error) {
      console.warn("Notifikasi browser gagal ditampilkan.", error);
      return;
    }
    const next = pruneMap({ ...notified, ...Object.fromEntries(pending.map((a) => [a.key, true])) }, new Set(tasks.map(alertKey)));
    writeJSON(STORAGE_KEYS.alertsNotified, next);
  }, [alerts, prefs, tasks]);

  const dismiss = useCallback((key) => {
    setDismissed((prev) => {
      const next = { ...prev, [key]: true };
      writeJSON(STORAGE_KEYS.alertsDismissed, next);
      return next;
    });
  }, []);

  const dismissAll = useCallback(() => {
    setDismissed((prev) => {
      const next = { ...prev, ...Object.fromEntries(alerts.map((a) => [a.key, true])) };
      writeJSON(STORAGE_KEYS.alertsDismissed, next);
      return next;
    });
  }, [alerts]);

  return { alerts, dismiss, dismissAll, prefs };
}
