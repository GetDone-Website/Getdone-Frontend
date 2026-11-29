import test from "node:test";
import assert from "node:assert/strict";
import { buildIcs, icsFileName } from "../src/services/icsExport.js";

const at = (y, m, d, h = 12, mi = 0) => new Date(y, m - 1, d, h, mi);
const NOW = at(2026, 11, 29, 12, 0); // Minggu
const course = (o) => ({ id: "c1", name: "Pemrograman Web", code: "CS304", lecturer: "Dr. Made", day: "Senin", time: "08:00 - 10:30", room: "Lab 3", semesterStatus: "current", ...o });
const task = (o) => ({ id: "t1", title: "Laporan", course: "c1", status: "todo", deadline: "2026-11-30T15:59:00.000Z", ...o });
const events = (ics) => ics.split("BEGIN:VEVENT").length - 1;

test("kalender kosong tetap berkas ICS valid dengan CRLF", () => {
  const ics = buildIcs([], [], NOW);
  assert.ok(ics.startsWith("BEGIN:VCALENDAR\r\n"));
  assert.ok(ics.endsWith("END:VCALENDAR\r\n"));
  assert.equal(events(ics), 0);
  assert.ok(!/[^\r]\n/.test(ics), "tidak boleh ada LF tanpa CR");
  assert.match(ics, /VERSION:2\.0/);
  assert.match(ics, /BEGIN:VTIMEZONE[\s\S]*TZID:Asia\/Makassar[\s\S]*END:VTIMEZONE/);
});

test("kuliah menjadi peristiwa mingguan berulang pada kemunculan terdekat", () => {
  const ics = buildIcs([course()], [], NOW);
  assert.equal(events(ics), 1);
  assert.match(ics, /DTSTART;TZID=Asia\/Makassar:20261130T080000/);
  assert.match(ics, /DTEND;TZID=Asia\/Makassar:20261130T103000/);
  assert.match(ics, /RRULE:FREQ=WEEKLY;COUNT=16;BYDAY=MO/);
  assert.match(ics, /SUMMARY:Pemrograman Web/);
  assert.match(ics, /LOCATION:Lab 3/);
  assert.match(ics, /UID:course-c1@getdone/);
});

test("kuliah yang jatuh hari ini dimulai hari ini", () => {
  const ics = buildIcs([course({ day: "Minggu" })], [], NOW);
  assert.match(ics, /DTSTART;TZID=Asia\/Makassar:20261129T080000/);
  assert.match(ics, /BYDAY=SU/);
});

test("kuliah semester lalu, tanpa jam, atau tanpa hari valid tidak diekspor", () => {
  const ics = buildIcs([course({ semesterStatus: "passed" }), course({ id: "b", time: "" }), course({ id: "c", day: "Entah" })], [], NOW);
  assert.equal(events(ics), 0);
});

test("tugas belum selesai menjadi peristiwa berakhir di tenggat (UTC)", () => {
  const ics = buildIcs([], [task()], NOW);
  assert.equal(events(ics), 1);
  assert.match(ics, /DTSTART:20261130T152900Z/);
  assert.match(ics, /DTEND:20261130T155900Z/);
  assert.match(ics, /SUMMARY:Tenggat: Laporan/);
  assert.match(ics, /UID:task-t1@getdone/);
});

test("tugas selesai dan tugas tanpa tenggat valid tidak diekspor", () => {
  const ics = buildIcs([], [task({ status: "done" }), task({ id: "x", deadline: "" }), task({ id: "y", deadline: "salah" })], NOW);
  assert.equal(events(ics), 0);
});

test("nama mata kuliah tugas bisa diberikan lewat labelOf", () => {
  const ics = buildIcs([], [task()], NOW, { labelOf: () => "Basis Data" });
  assert.match(ics, /DESCRIPTION:Mata kuliah: Basis Data/);
});

test("karakter khusus di-escape", () => {
  const ics = buildIcs([], [task({ title: "A, B; C\\D\nE" })], NOW);
  assert.match(ics, /SUMMARY:Tenggat: A\\, B\\; C\\\\D\\nE/);
});

test("baris panjang dilipat maksimal 75 oktet dan dilanjutkan dengan spasi", () => {
  const ics = buildIcs([], [task({ title: "Judul panjang sekali ".repeat(10) })], NOW);
  for (const line of ics.split("\r\n")) assert.ok(new TextEncoder().encode(line).length <= 75, `terlalu panjang: ${line.length}`);
  assert.match(ics, /\r\n [^\r]/);
});

test("nama berkas memuat tanggal", () => {
  assert.equal(icsFileName(NOW), "getdone-jadwal-2026-11-29.ics");
});
