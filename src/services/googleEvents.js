/** Logika murni untuk menampilkan acara Google (daftar impor). */

const pad = (n) => String(n).padStart(2, "0");

/** Label waktu: "Seharian" untuk acara tanggal-saja, selain itu jam mulai–selesai. */
export function eventTimeLabel(event) {
  if (event.all_day) return "Seharian";
  const s = new Date(event.start);
  if (Number.isNaN(s.getTime())) return "";
  const e = event.end ? new Date(event.end) : null;
  const hm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  return e && !Number.isNaN(e.getTime()) ? `${hm(s)}–${hm(e)}` : hm(s);
}

/** Kunci tanggal lokal (YYYY-MM-DD) dari acara; tanggal-saja dibaca apa adanya agar tidak bergeser zona. */
export function eventDateKey(event) {
  if (event.all_day) return String(event.start).slice(0, 10);
  const d = new Date(event.start);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Kelompokkan per tanggal (terurut). Acara tanpa tanggal valid dibuang. */
export function groupByDate(events) {
  const map = new Map();
  for (const ev of events) {
    const key = eventDateKey(ev);
    if (!key) continue;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(ev);
  }
  return [...map.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, items]) => ({ date, items }));
}

/** Pesan ramah untuk hasil pengalihan OAuth (?google=...&reason=...). */
export function callbackMessage(result, reason) {
  if (result === "connected") return { ok: true, text: "Akun Google berhasil terhubung." };
  const reasons = {
    denied: "Anda membatalkan izin Google. Coba hubungkan lagi.",
    invalid_state: "Sesi penghubungan kedaluwarsa. Klik Hubungkan Google sekali lagi.",
    scope_missing: "Izin kalender belum dicentang. Hubungkan lagi dan centang semua izin.",
    no_refresh: "Google tidak memberi izin akses berkelanjutan. Cabut akses GetDone di akun Google lalu hubungkan lagi.",
    already_linked: "Akun Google ini sudah terhubung ke akun GetDone lain.",
    api_disabled: "Google Calendar API belum diaktifkan di proyek Google Cloud.",
    calendar_failed: "Gagal membuat kalender GetDone di Google.",
  };
  return { ok: false, text: reasons[reason] || "Gagal menghubungkan Google. Coba lagi." };
}

/** Acara Google yang ditampilkan di kalender: yang sudah diimpor dibuang (sudah muncul sebagai tugas) dan dikelompokkan per tanggal. */
export function googleEventsByDay(events) {
  const map = new Map();
  for (const g of groupByDate((events || []).filter((e) => !e.imported))) map.set(g.date, g.items);
  return map;
}
