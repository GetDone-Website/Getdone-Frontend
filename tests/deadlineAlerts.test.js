import test from "node:test";
import assert from "node:assert/strict";
import { alertKey, buildAlerts, formatRemaining, pendingNotifications, pruneMap } from "../src/services/deadlineAlerts.js";

const at = (y, m, d, h = 12, mi = 0) => new Date(y, m - 1, d, h, mi);
const NOW = at(2026, 11, 29, 12, 0);
const iso = (d) => d.toISOString();
const task = (o) => ({ id: "t1", title: "Laporan", course: "c1", status: "todo", deadline: iso(at(2026, 11, 29, 17, 0)), ...o });
const H = 3600000;

test("tugas belum selesai dalam jendela muncul sebagai peringatan", () => {
  const a = buildAlerts([task()], NOW, 24, {});
  assert.equal(a.length, 1);
  assert.equal(a[0].state, "soon");
  assert.equal(a[0].msLeft, 5 * H);
  assert.equal(a[0].id, "t1");
});

test("tugas selesai tidak pernah muncul", () => {
  assert.deepEqual(buildAlerts([task({ status: "done" })], NOW, 24, {}), []);
});

test("tidak ada tugas yang perlu dikerjakan: daftar kosong", () => {
  assert.deepEqual(buildAlerts([], NOW, 24, {}), []);
  assert.deepEqual(buildAlerts([task({ deadline: iso(at(2026, 12, 20)) })], NOW, 24, {}), []);
});

test("tugas tanpa tenggat valid diabaikan", () => {
  assert.deepEqual(buildAlerts([task({ deadline: "" }), task({ id: "x", deadline: "salah" }), task({ id: "y", deadline: undefined })], NOW, 24, {}), []);
});

test("batas jendela mengikuti pengaturan jam: tepat di batas masuk, lebih dari batas keluar", () => {
  const edge = task({ deadline: iso(new Date(NOW.getTime() + 12 * H)) });
  const out = task({ id: "o", deadline: iso(new Date(NOW.getTime() + 12 * H + 60000)) });
  assert.equal(buildAlerts([edge, out], NOW, 12, {}).length, 1);
  assert.equal(buildAlerts([edge, out], NOW, 24, {}).length, 2);
});

test("tugas lewat tenggat berstatus overdue dan tampil paling atas", () => {
  const soon = task({ id: "soon", deadline: iso(new Date(NOW.getTime() + 1 * H)) });
  const late1 = task({ id: "late1", deadline: iso(new Date(NOW.getTime() - 1 * H)) });
  const late2 = task({ id: "late2", deadline: iso(new Date(NOW.getTime() - 5 * H)) });
  const a = buildAlerts([soon, late1, late2], NOW, 24, {});
  assert.deepEqual(a.map((x) => x.id), ["late2", "late1", "soon"]);
  assert.equal(a[0].state, "overdue");
});

test("yang tenggatnya paling dekat urut lebih dulu", () => {
  const a = buildAlerts([task({ id: "b", deadline: iso(new Date(NOW.getTime() + 8 * H)) }), task({ id: "a", deadline: iso(new Date(NOW.getTime() + 2 * H)) })], NOW, 24, {});
  assert.deepEqual(a.map((x) => x.id), ["a", "b"]);
});

test("dismiss menyembunyikan peringatan, tetapi tenggat baru memunculkannya lagi", () => {
  const t = task();
  assert.equal(buildAlerts([t], NOW, 24, { [alertKey(t)]: true }).length, 0);
  const moved = task({ deadline: iso(at(2026, 11, 29, 20, 0)) });
  assert.equal(buildAlerts([moved], NOW, 24, { [alertKey(t)]: true }).length, 1);
});

test("alertKey menggabungkan id dan tenggat", () => {
  assert.equal(alertKey(task({ id: 7, deadline: "2026-11-30T10:00" })), "7|2026-11-30T10:00");
});

test("formatRemaining", () => {
  assert.equal(formatRemaining(30 * 1000), "Kurang dari 1 menit lagi");
  assert.equal(formatRemaining(45 * 60000), "45 menit lagi");
  assert.equal(formatRemaining(5 * H + 20 * 60000), "5 jam lagi");
  assert.equal(formatRemaining(50 * H), "2 hari lagi");
  assert.equal(formatRemaining(-30 * 1000), "Baru saja lewat");
  assert.equal(formatRemaining(-20 * 60000), "Terlambat 20 menit");
  assert.equal(formatRemaining(-3 * H), "Terlambat 3 jam");
  assert.equal(formatRemaining(-49 * H), "Terlambat 2 hari");
});

test("pendingNotifications hanya yang belum pernah diberitahukan", () => {
  const a = buildAlerts([task({ id: "a" }), task({ id: "b", deadline: iso(at(2026, 11, 29, 14, 0)) })], NOW, 24, {});
  const sent = { [a[0].key]: true };
  assert.deepEqual(pendingNotifications(a, sent).map((x) => x.id), [a[1].id]);
});

test("pruneMap membuang kunci yang tidak lagi relevan", () => {
  assert.deepEqual(pruneMap({ a: true, b: true, c: true }, new Set(["a", "c"])), { a: true, c: true });
});
