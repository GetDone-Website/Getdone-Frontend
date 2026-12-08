import test from "node:test";
import assert from "node:assert/strict";
import { taskFromApi, taskToApi } from "../src/services/mappers.js";

test("taskFromApi memetakan field tugas beserta timestamp createdAt, doneAt, dan deletedAt", () => {
  const row = {
    id: "11111111-1111-4111-8111-111111111111",
    course_id: "22222222-2222-4222-8222-222222222222",
    title: "Implementasi Soft Delete",
    description: "Tambahkan fitur restore dan bulk delete.",
    due_date: "2026-12-10T10:00:00.000Z",
    priority: "high",
    status: "completed",
    completed_at: "2026-12-05T12:00:00.000Z",
    created_at: "2026-12-01T08:00:00.000Z",
    updated_at: "2026-12-05T12:00:00.000Z",
    deleted_at: "2026-12-05T13:00:00.000Z",
  };

  const mapped = taskFromApi(row);
  assert.equal(mapped.id, row.id);
  assert.equal(mapped.course, row.course_id);
  assert.equal(mapped.title, row.title);
  assert.equal(mapped.desc, row.description);
  assert.equal(mapped.priority, "high");
  assert.equal(mapped.status, "done");
  assert.equal(mapped.doneAt, new Date(row.completed_at).getTime());
  assert.equal(mapped.createdAt, row.created_at);
  assert.equal(mapped.updatedAt, row.updated_at);
  assert.equal(mapped.deletedAt, row.deleted_at);

  // Pastikan taskToApi tidak ikut mengirim field read-only ke payload dan menjaga description
  const payload = taskToApi(mapped);
  assert.equal("createdAt" in payload, false);
  assert.equal("deletedAt" in payload, false);
  assert.equal(payload.description, row.description);
  assert.equal(payload.status, "completed");
});
