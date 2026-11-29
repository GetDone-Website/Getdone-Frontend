import test from "node:test";
import assert from "node:assert/strict";
import { callbackMessage, eventDateKey, eventTimeLabel, groupByDate } from "../src/services/googleEvents.js";

test("acara seharian berlabel Seharian dan tanggalnya tidak bergeser", () => {
  const ev = { all_day: true, start: "2030-05-02", end: "2030-05-03" };
  assert.equal(eventTimeLabel(ev), "Seharian");
  assert.equal(eventDateKey(ev), "2030-05-02");
});

test("acara berjam menampilkan rentang jam lokal", () => {
  const ev = { all_day: false, start: "2030-05-01T09:00:00", end: "2030-05-01T10:30:00" };
  assert.equal(eventTimeLabel(ev), "09:00–10:30");
  assert.equal(eventDateKey(ev), "2030-05-01");
});

test("groupByDate mengurutkan dan membuang tanggal tidak valid", () => {
  const g = groupByDate([
    { all_day: true, start: "2030-05-03" },
    { all_day: false, start: "bukan-tanggal" },
    { all_day: true, start: "2030-05-01" },
    { all_day: true, start: "2030-05-03" },
  ]);
  assert.deepEqual(g.map((x) => [x.date, x.items.length]), [["2030-05-01", 1], ["2030-05-03", 2]]);
});

test("callbackMessage memberi pesan sesuai alasan", () => {
  assert.equal(callbackMessage("connected").ok, true);
  assert.match(callbackMessage("error", "scope_missing").text, /centang/);
  assert.match(callbackMessage("error", "aneh").text, /Gagal/);
});

import { googleEventsByDay } from "../src/services/googleEvents.js";
test("googleEventsByDay membuang acara yang sudah diimpor", () => {
  const m = googleEventsByDay([
    { id: "a", all_day: true, start: "2030-05-02", imported: false },
    { id: "b", all_day: true, start: "2030-05-02", imported: true },
    { id: "c", all_day: false, start: "2030-05-03T09:00:00", imported: false },
  ]);
  assert.deepEqual(m.get("2030-05-02").map((e) => e.id), ["a"]);
  assert.equal(m.get("2030-05-03").length, 1);
  assert.equal(googleEventsByDay(undefined).size, 0);
});
