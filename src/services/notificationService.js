import { DAYS, loadCourses } from "./courseService.js";
import { loadPreferences } from "./preferencesService.js";
import { readJSON, writeJSON } from "./storage.js";
import { formatDeadline, loadTasks } from "./taskService.js";
import { ROUTES, STORAGE_KEYS } from "../utils/constants.js";

function loadReadIds() {
  const list = readJSON(STORAGE_KEYS.notificationsRead, []);
  return new Set(Array.isArray(list) ? list : []);
}

function saveReadIds(set) {
  writeJSON(STORAGE_KEYS.notificationsRead, [...set].slice(-300));
  window.dispatchEvent(new CustomEvent("getdone:notifications-changed"));
}

export function markNotificationRead(id) {
  const set = loadReadIds();
  if (!set.has(id)) {
    set.add(id);
    saveReadIds(set);
  }
}

export function markAllNotificationsRead(ids) {
  const set = loadReadIds();
  ids.forEach((id) => set.add(id));
  saveReadIds(set);
}

export function clearReadNotifications() {
  saveReadIds(new Set());
}

/**
 * Membangun daftar notifikasi aktif dari data nyata akun:
 * tugas overdue/mendesak, jadwal kuliah hari ini, batas SKS, onboarding, dan sesi fokus.
 */
export function buildNotifications() {
  const tasks = loadTasks();
  const courses = loadCourses();
  const prefs = loadPreferences();
  const onboarding = readJSON(STORAGE_KEYS.onboarding, {});
  const sessions = readJSON(STORAGE_KEYS.focusSessions, []) || [];
  const readSet = loadReadIds();

  const now = Date.now();
  const urgentMs = (prefs.urgentThresholdHours || 24) * 3600000;
  const items = [];

  // 1. Tugas melewati tenggat (Overdue)
  tasks
    .filter((t) => t.status !== "done" && t.deadline && new Date(t.deadline).getTime() < now)
    .sort((a, b) => new Date(a.deadline) - new Date(b.deadline))
    .forEach((t) => {
      const id = `overdue-${t.id}`;
      items.push({
        id,
        category: "tasks",
        severity: "urgent",
        icon: "warning",
        title: `Tugas melewati tenggat: ${t.title}`,
        message: `Tenggat telah lewat (${formatDeadline(t.deadline)}). Segera perbarui status atau selesaikan.`,
        timeLabel: formatDeadline(t.deadline),
        to: ROUTES.tasks,
        read: readSet.has(id),
      });
    });

  // 2. Tugas tenggat mendesak (<= threshold)
  tasks
    .filter((t) => {
      if (t.status === "done" || !t.deadline) return false;
      const ms = new Date(t.deadline).getTime();
      return ms >= now && ms <= now + urgentMs;
    })
    .sort((a, b) => new Date(a.deadline) - new Date(b.deadline))
    .forEach((t) => {
      const id = `urgent-${t.id}-${prefs.urgentThresholdHours}`;
      items.push({
        id,
        category: "tasks",
        severity: "warning",
        icon: "alarm_on",
        title: `Tenggat ≤ ${prefs.urgentThresholdHours} jam: ${t.title}`,
        message: `Batas pengumpulan ${formatDeadline(t.deadline)}.`,
        timeLabel: formatDeadline(t.deadline),
        to: `${ROUTES.analytics}?task=${encodeURIComponent(t.id)}`,
        actionLabel: "Mulai Fokus",
        read: readSet.has(id),
      });
    });

  // 3. Jadwal kuliah hari ini
  const todayName = DAYS[new Date().getDay()];
  const todayKey = new Date().toISOString().slice(0, 10);
  courses
    .filter((c) => (c.semesterStatus || "current") === "current" && c.day === todayName)
    .sort((a, b) => String(a.time).localeCompare(String(b.time)))
    .forEach((c) => {
      const id = `class-${c.id}-${todayKey}`;
      items.push({
        id,
        category: "courses",
        severity: "info",
        icon: "school",
        title: `Jadwal hari ini: ${c.name}`,
        message: `${c.time || "Jam belum diatur"}${c.room ? ` · Ruang ${c.room}` : ""}`,
        timeLabel: "Hari ini",
        to: ROUTES.courses,
        read: readSet.has(id),
      });
    });

  // 4. Peringatan beban SKS melebihi batas
  const currentSks = courses
    .filter((c) => (c.semesterStatus || "current") === "current")
    .reduce((sum, c) => sum + (Number(c.sks) || 0), 0);
  if (currentSks > (prefs.maxSksLimit || 24)) {
    const id = `sks-over-${currentSks}-${prefs.maxSksLimit}`;
    items.push({
      id,
      category: "courses",
      severity: "warning",
      icon: "credit_card",
      title: `Beban SKS melebihi batas (${currentSks}/${prefs.maxSksLimit} SKS)`,
      message: "Periksa kembali daftar mata kuliah semester berjalan atau sesuaikan batas SKS di Pengaturan.",
      timeLabel: "Semester ini",
      to: ROUTES.courses,
      read: readSet.has(id),
    });
  }

  // 5. Pencapaian fokus 7 hari terakhir
  const last7 = sessions.filter((s) => now - new Date(s.completedAt).getTime() <= 7 * 86400000);
  const weekMins = last7.reduce((sum, s) => sum + (Number(s.durationMinutes) || 0), 0);
  if (weekMins > 0) {
    const id = `focus-week-${todayKey}-${last7.length}`;
    items.push({
      id,
      category: "focus",
      severity: "success",
      icon: "local_fire_department",
      title: `Capaian fokus pekan ini: ${weekMins} menit`,
      message: `Anda telah menyelesaikan ${last7.length} sesi fokus Pomodoro dalam 7 hari terakhir.`,
      timeLabel: "7 hari terakhir",
      to: ROUTES.analytics,
      read: readSet.has(id),
    });
  }

  // 6. Pengingat onboarding jika belum diisi
  if (!onboarding?.academicStartYear) {
    const id = "onboarding-pending";
    items.push({
      id,
      category: "system",
      severity: "info",
      icon: "edit_note",
      title: "Lengkapi rencana semester awal Anda",
      message: "Atur tahun masuk, semester aktif, dan target SKS melalui halaman Setup Awal.",
      timeLabel: "Sistem",
      to: ROUTES.onboarding,
      read: readSet.has(id),
    });
  }

  return items;
}
