import { TYPE_LABEL, WEEK_DAYS } from "./scheduleService.js";

/**
 * Ekspor jadwal kuliah dari data AKTUAL (hasil API /schedules), bukan data contoh.
 * - buildScheduleIcs  : berkas iCalendar (.ics) dengan acara berulang mingguan (Asia/Makassar).
 * - downloadSchedulePdf: tabel mingguan landscape yang langsung diunduh sebagai PDF.
 * Generator ICS tetap murni; unduhan PDF dan ICS berjalan di browser.
 */

const TZID = "Asia/Makassar";
export const SEMESTER_WEEKS = 16;
const BYDAY = { Senin: "MO", Selasa: "TU", Rabu: "WE", Kamis: "TH", Jumat: "FR", Sabtu: "SA" };
const encoder = new TextEncoder();

const pad = (n) => String(n).padStart(2, "0");
const escapeText = (s) =>
  String(s ?? "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const utcStamp = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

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

/** Tanggal (00:00) kemunculan hari itu: hari ini bila masih sama, selain itu hari terdekat berikutnya. */
function nextDateForDay(day, now) {
  const index = WEEK_DAYS.indexOf(day);
  if (index < 0) return null;
  const target = index + 1; // Senin=1 .. Sabtu=6 (JS: Minggu=0)
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  base.setDate(base.getDate() + ((target - now.getDay() + 7) % 7));
  return base;
}

function scheduleEvent(item, now, stamp) {
  const byday = BYDAY[item.day];
  const base = nextDateForDay(item.day, now);
  if (!byday || !base || !item.start_time || !item.end_time) return null;
  const key = `${base.getFullYear()}${pad(base.getMonth() + 1)}${pad(base.getDate())}`;
  const desc = [
    item.course_code ? `Kode: ${item.course_code}` : null,
    `Jenis: ${TYPE_LABEL[item.type] || "Teori"}`,
    item.lecturer ? `Dosen: ${item.lecturer}` : null,
    "Dikelola oleh GetDone.",
  ]
    .filter(Boolean)
    .join("\n");

  return [
    "BEGIN:VEVENT",
    `UID:schedule-${item.id}@getdone`,
    `DTSTAMP:${stamp}`,
    `DTSTART;TZID=${TZID}:${key}T${String(item.start_time).replace(":", "")}00`,
    `DTEND;TZID=${TZID}:${key}T${String(item.end_time).replace(":", "")}00`,
    `RRULE:FREQ=WEEKLY;BYDAY=${byday};COUNT=${SEMESTER_WEEKS}`,
    `SUMMARY:${escapeText(item.course_title)}`,
    item.room ? `LOCATION:${escapeText(item.room)}` : null,
    `DESCRIPTION:${escapeText(desc)}`,
    "END:VEVENT",
  ].filter(Boolean);
}

/** @returns teks ICS (akhir baris CRLF) dari daftar jadwal aktual. */
export function buildScheduleIcs(items = [], now = new Date()) {
  const stamp = utcStamp(now);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//GetDone//Jadwal Kuliah//ID",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:Jadwal Kuliah GetDone",
    "X-WR-TIMEZONE:Asia/Makassar",
    ...VTIMEZONE,
  ];
  for (const item of items) {
    const ev = scheduleEvent(item, now, stamp);
    if (ev) lines.push(...ev);
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

export const scheduleIcsFileName = (now = new Date()) =>
  `jadwal-kuliah-getdone-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.ics`;

/** Memicu unduhan berkas .ics. */
export function downloadScheduleIcs(items = [], now = new Date()) {
  const blob = new Blob([buildScheduleIcs(items, now)], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = scheduleIcsFileName(now);
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const schedulePdfFileName = (now = new Date()) =>
  `jadwal-kuliah-getdone-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.pdf`;

const pdfText = (value) =>
  String(value || "-")
    .replace(/[–—]/g, "-")
    .replace(/·/g, " - ")
    .replace(/\s+/g, " ")
    .trim();

/** Membuat lalu langsung mengunduh tabel jadwal mingguan A4 landscape. */
export async function downloadSchedulePdf({
  items = [],
  studentName = "",
  studentNim = "",
  semesterLabel = "",
} = {}, now = new Date()) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 12;
  const tableWidth = pageWidth - margin * 2;
  const columnWidths = [22, 66, 31, 34, 54, tableWidth - 207];
  const headings = ["Hari", "Mata Kuliah", "Jenis", "Waktu", "Ruangan", "Dosen"];
  const rowTextSize = 8.5;
  let y = 49;

  doc.setProperties({ title: "Jadwal Kuliah Mingguan - GetDone", author: "GetDone" });
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(0, 100, 102);
  doc.text("Jadwal Kuliah Mingguan", margin, 18);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(100, 110, 115);
  doc.text("GetDone - Pengelolaan Jadwal Perkuliahan", margin, 24);

  const metadata = [
    studentName ? `Nama: ${pdfText(studentName)}` : null,
    studentNim ? `NIM: ${pdfText(studentNim)}` : null,
    semesterLabel ? `Semester: ${pdfText(semesterLabel)}` : null,
  ].filter(Boolean);
  if (metadata.length) {
    const metadataLines = doc.splitTextToSize(metadata.join("     "), tableWidth);
    doc.setFontSize(9);
    doc.setTextColor(45, 55, 60);
    doc.text(metadataLines, margin, 31);
    y = 31 + metadataLines.length * 4.2 + 10;
  } else {
    y = 44;
  }
  doc.setFontSize(8);
  doc.setTextColor(120, 125, 130);
  doc.text(
    `Dibuat ${now.toLocaleString("id-ID", { timeZone: TZID, dateStyle: "long", timeStyle: "short" })} WITA`,
    margin,
    y - 4,
  );
  y += 5;

  const drawTableHeader = () => {
    let x = margin;
    const headerHeight = 9;
    headings.forEach((heading, index) => {
      doc.setFillColor(0, 100, 102);
      doc.setDrawColor(0, 100, 102);
      doc.rect(x, y, columnWidths[index], headerHeight, "FD");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(255, 255, 255);
      doc.text(heading, x + 2, y + 5.8);
      x += columnWidths[index];
    });
    y += headerHeight;
  };
  drawTableHeader();

  const orderedItems = WEEK_DAYS.flatMap((day) =>
    items
      .filter((item) => item.day === day)
      .sort((a, b) => String(a.start_time).localeCompare(String(b.start_time))),
  );
  const rows = orderedItems.length
    ? orderedItems.map((item) => [
        item.day,
        item.course_title,
        TYPE_LABEL[item.type] || "Teori",
        `${item.start_time} - ${item.end_time}`,
        item.room,
        item.lecturer,
      ])
    : [["-", "Belum ada jadwal kuliah", "-", "-", "-", "-"]];

  rows.forEach((row) => {
    const lines = row.map((value, index) =>
      doc.splitTextToSize(pdfText(value), columnWidths[index] - 4),
    );
    const rowHeight = Math.max(10, Math.max(...lines.map((value) => value.length)) * 4.2 + 4);
    if (y + rowHeight > pageHeight - 14) {
      doc.addPage();
      y = 18;
      drawTableHeader();
    }
    let x = margin;
    row.forEach((_, index) => {
      doc.setFillColor(index === 0 ? 231 : 255, index === 0 ? 244 : 255, index === 0 ? 239 : 255);
      doc.setDrawColor(210, 218, 220);
      doc.rect(x, y, columnWidths[index], rowHeight, "FD");
      doc.setFont("helvetica", index === 0 || index === 1 ? "bold" : "normal");
      doc.setFontSize(rowTextSize);
      doc.setTextColor(index === 0 ? 24 : 40, index === 0 ? 88 : 50, index === 0 ? 70 : 55);
      doc.text(lines[index], x + 2, y + 4.8, { lineHeightFactor: 1.15 });
      x += columnWidths[index];
    });
    y += rowHeight;
  });

  const pageCount = doc.getNumberOfPages();
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(130, 135, 140);
    doc.text(`Total ${items.length} sesi kuliah`, margin, pageHeight - 7);
    doc.text(`Halaman ${page} / ${pageCount}`, pageWidth - margin, pageHeight - 7, { align: "right" });
  }

  doc.save(schedulePdfFileName(now));
}
