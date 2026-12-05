import api, { API_ENABLED, getToken } from "./api.js";

/**
 * Service jadwal perkuliahan. Sumber data: backend Laravel (GET/POST/PUT/DELETE /schedules).
 * Satu mata kuliah boleh punya banyak sesi (mis. Teori + Praktikum) pada hari berbeda.
 */

export const WEEK_DAYS = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

export const SCHEDULE_TYPES = [
  { value: "teori", label: "Teori" },
  { value: "praktikum", label: "Praktikum" },
];
export const TYPE_LABEL = { teori: "Teori", praktikum: "Praktikum" };

/** Palet aksen (kelas Tailwind yang sudah dipakai desain GetDone). */
export const SCHEDULE_ACCENTS = [
  "bg-primary-container",
  "bg-secondary",
  "bg-tertiary-container",
  "bg-state-progress",
  "bg-state-done",
  "bg-primary",
];

/** Jadwal hanya tersedia saat backend aktif dan pengguna sudah login. */
export const scheduleAvailable = () => API_ENABLED && Boolean(getToken());

/** Warna stabil per mata kuliah: semua sesi mata kuliah yang sama memakai warna yang sama. */
export function accentForSchedule(item) {
  const key = String(item?.course_id || item?.course_code || item?.course_title || item?.id || "x");
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  return SCHEDULE_ACCENTS[hash % SCHEDULE_ACCENTS.length];
}

const toMinutes = (value) => {
  const m = String(value || "").match(/^(\d{1,2}):(\d{2})$/);
  return m ? +m[1] * 60 + +m[2] : NaN;
};

/** Normalisasi "8:5" / "08:00" -> "HH:MM" (kosong bila tidak valid). */
export const normalizeTime = (value) => {
  const m = String(value || "").match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return "";
  return `${String(+m[1]).padStart(2, "0")}:${m[2]}`;
};

export function normalizeSchedule(row = {}) {
  return {
    id: row.id,
    course_id: row.course_id || "",
    course_title: row.course_title || row.course?.title || "Mata Kuliah",
    course_code: row.course_code || row.course?.code || "",
    type: row.type === "praktikum" ? "praktikum" : "teori",
    day: WEEK_DAYS.includes(row.day) ? row.day : "Senin",
    start_time: normalizeTime(row.start_time) || "",
    end_time: normalizeTime(row.end_time) || "",
    room: row.room || "",
    lecturer: row.lecturer || "",
    synced: Boolean(row.synced),
  };
}

export function sortSchedules(list = []) {
  const order = new Map(WEEK_DAYS.map((d, i) => [d, i]));
  return [...list].sort(
    (a, b) =>
      (order.get(a.day) ?? 99) - (order.get(b.day) ?? 99) ||
      String(a.start_time).localeCompare(String(b.start_time)),
  );
}

/** Kelompokkan per hari (Senin–Sabtu), tiap hari sudah terurut berdasarkan jam mulai. */
export function groupByDay(list = []) {
  const map = Object.fromEntries(WEEK_DAYS.map((d) => [d, []]));
  for (const item of sortSchedules(list)) if (map[item.day]) map[item.day].push(item);
  return map;
}

/** Validasi isian formulir jadwal. @returns pesan error atau null bila valid */
export function validateScheduleForm(form) {
  if (!form.course_id) return "Pilih mata kuliah terlebih dahulu.";
  if (!WEEK_DAYS.includes(form.day)) return "Hari perkuliahan tidak valid.";
  if (!normalizeTime(form.start_time)) return "Jam mulai tidak valid.";
  if (!normalizeTime(form.end_time)) return "Jam selesai tidak valid.";
  if (toMinutes(form.end_time) <= toMinutes(form.start_time)) {
    return "Jam selesai harus lebih akhir dari jam mulai.";
  }
  return null;
}

/** Isian formulir -> muatan API. `force` dipakai untuk menyimpan meski ada jadwal bertabrakan. */
export function scheduleToPayload(form, force = false) {
  return {
    course_id: form.course_id,
    type: form.type === "praktikum" ? "praktikum" : "teori",
    day: form.day,
    start_time: normalizeTime(form.start_time),
    end_time: normalizeTime(form.end_time),
    room: String(form.room || "").trim() || null,
    lecturer: String(form.lecturer || "").trim() || null,
    ...(force ? { force: true } : {}),
  };
}

/** Bentrok lokal (pratinjau cepat sebelum menyimpan) pada hari yang sama. */
export function localConflicts(list = [], form, ignoreId = null) {
  const start = toMinutes(form.start_time);
  const end = toMinutes(form.end_time);
  return list.filter(
    (item) =>
      item.day === form.day &&
      String(item.id) !== String(ignoreId) &&
      toMinutes(item.start_time) < end &&
      toMinutes(item.end_time) > start,
  );
}

export async function listSchedules() {
  const res = await api.get("/schedules");
  return sortSchedules((res.data?.data || []).map(normalizeSchedule));
}

export async function createSchedule(payload) {
  const res = await api.post("/schedules", payload);
  return normalizeSchedule(res.data?.data);
}

export async function updateSchedule(id, payload) {
  const res = await api.put(`/schedules/${id}`, payload);
  return normalizeSchedule(res.data?.data);
}

export function removeSchedule(id) {
  return api.delete(`/schedules/${id}`);
}
