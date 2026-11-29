import test from "node:test";
import assert from "node:assert/strict";
import { dateKey, parseCourseTime, buildMonth, buildWeekDays, eventsForDay, BUSY_THRESHOLD } from "../src/services/calendarEvents.js";

const at = (y, m, d, h = 12, mi = 0) => new Date(y, m - 1, d, h, mi);
const NOW = at(2026, 11, 29, 12, 0); // Minggu
const course = (o) => ({ id: "c1", name: "Pemrograman Web", code: "CS304", day: "Senin", time: "08:00 - 10:30", room: "Lab 3", accent: "bg-primary-container", semesterStatus: "current", ...o });
const task = (o) => ({ id: "t1", title: "Laporan", course: "c1", priority: "medium", status: "todo", deadline: "2026-11-30T23:59", ...o });

test("dateKey memakai tanggal lokal", () => {
  assert.equal(dateKey(at(2026, 11, 30, 23, 59)), "2026-11-30");
  assert.equal(dateKey(at(2026, 1, 5, 0, 1)), "2026-01-05");
});

test("parseCourseTime membaca jam mulai dan selesai", () => {
  assert.deepEqual(parseCourseTime("08:00 - 10:30"), { start: "08:00", end: "10:30", startMinutes: 480, endMinutes: 630 });
  assert.deepEqual(parseCourseTime("8:00-10:30 WITA"), { start: "08:00", end: "10:30", startMinutes: 480, endMinutes: 630 });
  assert.equal(parseCourseTime(""), null);
  assert.equal(parseCourseTime("Belum diisi"), null);
  assert.equal(parseCourseTime(undefined), null);
});

test("buildMonth: November 2026 berupa 6 minggu penuh mulai Senin 26 Okt", () => {
  const m = buildMonth(2026, 10, [], [], NOW);
  assert.equal(m.cells.length, 42);
  assert.equal(m.cells[0].key, "2026-10-26");
  assert.equal(m.cells[0].inMonth, false);
  assert.equal(m.cells[6].key, "2026-11-01");
  assert.equal(m.cells[6].inMonth, true);
  assert.equal(m.cells[41].key, "2026-12-06");
  assert.match(m.label, /November 2026/);
});

test("hari ini ditandai", () => {
  const m = buildMonth(2026, 10, [], [], NOW);
  assert.deepEqual(m.cells.filter((c) => c.isToday).map((c) => c.key), ["2026-11-29"]);
});

test("kuliah muncul tiap hari yang cocok, hanya untuk semester berjalan", () => {
  const cs = [course(), course({ id: "c2", name: "Lama", semesterStatus: "passed" }), course({ id: "c3", name: "Gagal", semesterStatus: "failed" })];
  const m = buildMonth(2026, 10, cs, [], NOW);
  const mondays = m.cells.filter((c) => c.courses.length).map((c) => c.key);
  assert.deepEqual(mondays, ["2026-10-26", "2026-11-02", "2026-11-09", "2026-11-16", "2026-11-23", "2026-11-30"]);
  assert.equal(m.cells.find((c) => c.key === "2026-11-02").courses[0].name, "Pemrograman Web");
});

test("kuliah tanpa semesterStatus dianggap berjalan, tanpa hari valid diabaikan", () => {
  const cs = [course({ semesterStatus: undefined }), course({ id: "x", day: "Hari Tak Dikenal" })];
  const day = eventsForDay("2026-11-02", cs, []);
  assert.equal(day.courses.length, 1);
});

test("kuliah di hari yang sama diurutkan menurut jam mulai", () => {
  const cs = [course({ id: "b", name: "Siang", time: "13:00 - 15:00" }), course({ id: "a", name: "Pagi", time: "08:00 - 10:00" }), course({ id: "z", name: "Tanpa jam", time: "" })];
  assert.deepEqual(eventsForDay("2026-11-02", cs, []).courses.map((c) => c.name), ["Pagi", "Siang", "Tanpa jam"]);
});

test("tugas muncul di tanggal tenggat lokal dan tidak bergeser", () => {
  const m = buildMonth(2026, 10, [], [task({ deadline: "2026-11-30T23:59" })], NOW);
  assert.deepEqual(m.cells.filter((c) => c.tasks.length).map((c) => c.key), ["2026-11-30"]);
});

test("tugas tanpa tenggat valid diabaikan", () => {
  const m = buildMonth(2026, 10, [], [task({ deadline: "" }), task({ id: "t2", deadline: "bukan tanggal" }), task({ id: "t3", deadline: undefined })], NOW);
  assert.equal(m.cells.filter((c) => c.tasks.length).length, 0);
});

test("hari padat: tiga tugas belum selesai; tugas selesai tidak dihitung", () => {
  assert.equal(BUSY_THRESHOLD, 3);
  const ts = [task({ id: "1" }), task({ id: "2" }), task({ id: "3", status: "done" })];
  const two = eventsForDay("2026-11-30", [], ts);
  assert.equal(two.busy, false);
  const three = eventsForDay("2026-11-30", [], [...ts, task({ id: "4" })]);
  assert.equal(three.busy, true);
  assert.equal(three.tasks.length, 4);
});

test("tugas diurutkan menurut tenggat, tugas selesai di akhir", () => {
  const ts = [task({ id: "late", deadline: "2026-11-30T20:00" }), task({ id: "done", status: "done", deadline: "2026-11-30T08:00" }), task({ id: "early", deadline: "2026-11-30T09:00" })];
  assert.deepEqual(eventsForDay("2026-11-30", [], ts).tasks.map((t) => t.id), ["early", "late", "done"]);
});

test("buildWeekDays mengembalikan Senin sampai Minggu minggu tersebut", () => {
  const w = buildWeekDays(at(2026, 11, 25), [course()], [], NOW);
  assert.deepEqual(w.map((c) => c.key), ["2026-11-23", "2026-11-24", "2026-11-25", "2026-11-26", "2026-11-27", "2026-11-28", "2026-11-29"]);
  assert.equal(w[0].courses.length, 1);
  assert.equal(w[6].isToday, true);
  assert.ok(w.every((c) => c.inMonth));
});

test("buildWeekDays untuk hari Minggu tetap memakai minggu yang berakhir di hari itu", () => {
  const w = buildWeekDays(at(2026, 11, 29), [], [], NOW);
  assert.equal(w[0].key, "2026-11-23");
  assert.equal(w[6].key, "2026-11-29");
});
