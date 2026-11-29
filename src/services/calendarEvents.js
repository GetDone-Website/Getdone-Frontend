/**
 * Logika murni kalender Dashboard: grid bulan/minggu, kuliah berulang mingguan, tugas pada tanggal tenggat.
 * Semua tanggal dihitung dalam waktu lokal; minggu dimulai Senin.
 */
export const DAY_NAMES = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
export const BUSY_THRESHOLD = 3;

const pad = (n) => String(n).padStart(2, "0");
export const dateKey = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

const TIME_RANGE = /(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/;

/** "08:00 - 10:30 WITA" -> { start, end, startMinutes, endMinutes } atau null. */
export function parseCourseTime(text) {
  const m = String(text ?? "").match(TIME_RANGE);
  if (!m) return null;
  const sh = +m[1], sm = +m[2], eh = +m[3], em = +m[4];
  return { start: `${pad(sh)}:${pad(sm)}`, end: `${pad(eh)}:${pad(em)}`, startMinutes: sh * 60 + sm, endMinutes: eh * 60 + em };
}

const isCurrent = (c) => (c.semesterStatus || "current") === "current";

function parseKey(key) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

const taskDate = (t) => {
  if (!t || !t.deadline) return null;
  const d = new Date(t.deadline);
  return Number.isNaN(d.getTime()) ? null : d;
};

/** Kuliah, tugas, dan penanda padat untuk satu tanggal (kunci "YYYY-MM-DD"). */
export function eventsForDay(key, courses = [], tasks = []) {
  const dayName = DAY_NAMES[parseKey(key).getDay()];
  const dayCourses = courses
    .filter((c) => isCurrent(c) && c.day === dayName)
    .map((c) => {
      const t = parseCourseTime(c.time);
      return { id: c.id, name: c.name, code: c.code, room: c.room, accent: c.accent, time: c.time || "", start: t?.start ?? null, end: t?.end ?? null, startMinutes: t?.startMinutes ?? Infinity };
    })
    .sort((a, b) => a.startMinutes - b.startMinutes);

  const dayTasks = tasks
    .filter((t) => { const d = taskDate(t); return d && dateKey(d) === key; })
    .sort((a, b) => (a.status === "done") - (b.status === "done") || taskDate(a) - taskDate(b));

  const pending = dayTasks.filter((t) => t.status !== "done").length;
  return { courses: dayCourses, tasks: dayTasks, busy: pending >= BUSY_THRESHOLD };
}

function makeCell(date, inMonth, courses, tasks, todayKey) {
  const key = dateKey(date);
  return { key, date, day: date.getDate(), inMonth, isToday: key === todayKey, ...eventsForDay(key, courses, tasks) };
}

/** Grid bulan: minggu penuh (Senin-Minggu), sel di luar bulan ditandai inMonth=false. */
export function buildMonth(year, monthIndex, courses = [], tasks = [], now = new Date()) {
  const todayKey = dateKey(now);
  const first = new Date(year, monthIndex, 1);
  const lead = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const total = Math.ceil((lead + daysInMonth) / 7) * 7;
  const cells = [];
  for (let i = 0; i < total; i++) {
    const date = new Date(year, monthIndex, 1 - lead + i);
    cells.push(makeCell(date, date.getMonth() === monthIndex && date.getFullYear() === year, courses, tasks, todayKey));
  }
  const label = first.toLocaleDateString("id-ID", { month: "long", year: "numeric" });
  return { year, month: monthIndex, label, cells };
}

/** Tujuh hari (Senin-Minggu) pada minggu yang memuat `date`. */
export function buildWeekDays(date, courses = [], tasks = [], now = new Date()) {
  const todayKey = dateKey(now);
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate() - ((date.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => makeCell(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i), true, courses, tasks, todayKey));
}
