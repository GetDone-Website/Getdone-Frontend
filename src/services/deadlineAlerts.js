/**
 * Logika murni peringatan tenggat. Peringatan DIHITUNG dari daftar tugas (tidak disimpan):
 * tugas selesai, tanpa tenggat valid, atau di luar jendela waktu tidak akan muncul.
 */
const MIN = 60000;
const HOUR = 3600000;
const DAY = 86400000;

export const alertKey = (task) => `${task.id}|${task.deadline}`;

/**
 * @param dismissed peta { [alertKey]: true } peringatan yang ditutup pengguna
 * @returns peringatan terurut: terlambat dulu (paling lama terlambat), lalu tenggat terdekat
 */
export function buildAlerts(tasks = [], now = new Date(), thresholdHours = 24, dismissed = {}) {
  const limit = thresholdHours * HOUR;
  const out = [];
  for (const t of tasks) {
    if (!t || t.status === "done" || !t.deadline) continue;
    const due = new Date(t.deadline).getTime();
    if (Number.isNaN(due)) continue;
    const msLeft = due - now.getTime();
    if (msLeft > limit) continue;
    const key = alertKey(t);
    if (dismissed[key]) continue;
    out.push({ id: t.id, key, title: t.title, course: t.course, deadline: t.deadline, msLeft, state: msLeft < 0 ? "overdue" : "soon" });
  }
  return out.sort((a, b) => a.msLeft - b.msLeft);
}

export function formatRemaining(msLeft) {
  if (msLeft >= 0) {
    if (msLeft < MIN) return "Kurang dari 1 menit lagi";
    if (msLeft < HOUR) return `${Math.floor(msLeft / MIN)} menit lagi`;
    if (msLeft < DAY) return `${Math.floor(msLeft / HOUR)} jam lagi`;
    return `${Math.floor(msLeft / DAY)} hari lagi`;
  }
  const late = -msLeft;
  if (late < MIN) return "Baru saja lewat";
  if (late < HOUR) return `Terlambat ${Math.floor(late / MIN)} menit`;
  if (late < DAY) return `Terlambat ${Math.floor(late / HOUR)} jam`;
  return `Terlambat ${Math.floor(late / DAY)} hari`;
}

/** Peringatan yang belum pernah dikirim sebagai notifikasi browser. */
export const pendingNotifications = (alerts, notified = {}) => alerts.filter((a) => !notified[a.key]);

/** Menyisakan hanya kunci yang masih relevan agar penyimpanan tidak membengkak. */
export function pruneMap(map, validKeys) {
  const next = {};
  for (const k of Object.keys(map)) if (validKeys.has(k)) next[k] = map[k];
  return next;
}
