import test from "node:test";
import assert from "node:assert/strict";
import { STATUS_OPTIONS, applyStatus, statusLabel, updateTaskStatus } from "../src/services/taskStatus.js";

const base = { id: "1", title: "A", status: "todo" };

test("STATUS_OPTIONS berurutan To Do, In Progress, Done", () => {
  assert.deepEqual(STATUS_OPTIONS.map((o) => o.value), ["todo", "in_progress", "done"]);
  assert.deepEqual(STATUS_OPTIONS.map((o) => o.label), ["To Do", "In Progress", "Done"]);
});

test("applyStatus ke done mengisi doneAt", () => {
  const t = applyStatus(base, "done", 1000);
  assert.equal(t.status, "done");
  assert.equal(t.doneAt, 1000);
});

test("applyStatus dari done ke in_progress menghapus doneAt", () => {
  const t = applyStatus({ ...base, status: "done", doneAt: 5 }, "in_progress", 9);
  assert.equal(t.status, "in_progress");
  assert.equal("doneAt" in t, false);
});

test("applyStatus ke status yang sama mengembalikan objek yang sama (tanpa perubahan)", () => {
  const same = { ...base, status: "done", doneAt: 5 };
  assert.equal(applyStatus(same, "done", 99), same);
});

test("applyStatus menolak status tidak dikenal", () => {
  assert.equal(applyStatus(base, "ngawur", 1), base);
});

test("updateTaskStatus hanya mengubah tugas bertarget (id angka atau teks)", () => {
  const list = [{ id: 1, status: "todo" }, { id: "2", status: "todo" }];
  const next = updateTaskStatus(list, "1", "in_progress", 7);
  assert.equal(next[0].status, "in_progress");
  assert.equal(next[1], list[1]);
  assert.equal(updateTaskStatus(list, "tidak-ada", "done", 7), list);
});

test("statusLabel jatuh ke To Do untuk nilai kosong atau tidak dikenal", () => {
  assert.equal(statusLabel("in_progress"), "In Progress");
  assert.equal(statusLabel(undefined), "To Do");
  assert.equal(statusLabel("x"), "To Do");
});
