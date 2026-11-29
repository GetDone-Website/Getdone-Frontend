import { DAY_NAMES, dateKey, parseCourseTime } from "./calendarEvents.js";

/**
 * Ekspor jadwal ke berkas iCalendar (.ics): kuliah berulang mingguan (waktu Asia/Makassar)
 * dan tugas belum selesai sebagai peristiwa yang berakhir pada tenggat. Fungsi murni.
 */
const TZID = "Asia/Makassar";
const BYDAY = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
export const SEMESTER_WEEKS = 16;

const escapeText = (s) => String(s ?? "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const utcStamp = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const localDigits = (key, hhmm) => `${key.replace(/-/g, "")}T${hhmm.replace(":", "")}00`;
const encoder = new TextEncoder();

/** Lipat baris > 75 oktet sesuai RFC 5545 (lanjutan diawali satu spasi). */
function fold(line) {
  if (encoder.encode(line).length <= 75) return line;
  const parts = [];
  let current = "";
  let bytes = 0;
  let limit = 75;
  for (const ch of line) {
    const size = encoder.encode(ch).length;
    if (bytes + size > limit) {
      parts.push(current);
      current = "";
      bytes = 0;
      limit = 74;
    }
    current += ch;
    bytes += size;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

const VTIMEZONE = [
  "BEGIN:VTIMEZONE",
  `TZID:${TZID}`,
  "BEGIN:STANDARD",
  "DTSTART:19700101T000000",
  "TZOFFSETFROM:+0800",
  "TZOFFSETTO:+0800",
  "TZNAME:WITA",
  "END:STANDARD",
  "END:VTIMEZONE",
];

function courseEvent(c, now, stamp) {
  const t = parseCourseTime(c.time);
  const dayIndex = DAY_NAMES.indexOf(c.day);
  if (!t || dayIndex < 0) return null;
  const diff = (dayIndex - now.getDay() + 7) % 7;
  const key = dateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + diff));
  const desc = [c.code && `Kode: ${c.code}`, c.lecturer && `Dosen: ${c.lecturer}`].filter(Boolean).join(" | ");
  return [
    "BEGIN:VEVENT",
    `UID:course-${c.id}@getdone`,
    `DTSTAMP:${stamp}`,
    `DTSTART;TZID=${TZID}:${localDigits(key, t.start)}`,
    `DTEND;TZID=${TZID}:${localDigits(key, t.end)}`,
    `RRULE:FREQ=WEEKLY;COUNT=${SEMESTER_WEEKS};BYDAY=${BYDAY[dayIndex]}`,
    `SUMMARY:${escapeText(c.name)}`,
    c.room ? `LOCATION:${escapeText(c.room)}` : null,
    desc ? `DESCRIPTION:${escapeText(desc)}` : null,
    "END:VEVENT",
  ].filter(Boolean);
}

function taskEvent(task, stamp, labelOf) {
  if (!task || task.status === "done" || !task.deadline) return null;
  const due = new Date(task.deadline);
  if (Number.isNaN(due.getTime())) return null;
  const start = new Date(due.getTime() - 30 * 60000);
  return [
    "BEGIN:VEVENT",
    `UID:task-${task.id}@getdone`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${utcStamp(start)}`,
    `DTEND:${utcStamp(due)}`,
    `SUMMARY:${escapeText(`Tenggat: ${task.title}`)}`,
    `DESCRIPTION:${escapeText(`Mata kuliah: ${labelOf(task)}`)}`,
    "END:VEVENT",
  ];
}

/**
 * @param options.labelOf fungsi (task) => nama mata kuliah untuk deskripsi tugas
 * @returns teks ICS dengan akhir baris CRLF
 */
export function buildIcs(courses = [], tasks = [], now = new Date(), options = {}) {
  const labelOf = options.labelOf || ((t) => t.course || "Umum");
  const stamp = utcStamp(now);
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//GetDone//Jadwal//ID", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:GetDone", ...VTIMEZONE];
  for (const c of courses) {
    if ((c.semesterStatus || "current") !== "current") continue;
    const ev = courseEvent(c, now, stamp);
    if (ev) lines.push(...ev);
  }
  for (const t of tasks) {
    const ev = taskEvent(t, stamp, labelOf);
    if (ev) lines.push(...ev);
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

export const icsFileName = (now = new Date()) => `getdone-jadwal-${dateKey(now)}.ics`;
