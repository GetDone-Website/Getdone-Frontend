import api, { API_ENABLED, getToken, unwrap } from "./api.js";
import { refreshTasksFromServer } from "./remoteSync.js";

/** Klien integrasi Google Calendar. Semua galat dikembalikan sebagai Error berisi `code` dari backend. */
const wrap = async (call) => {
  try {
    return await call();
  } catch (error) {
    const e = new Error(error.response?.data?.message || "Tidak dapat menghubungi server.");
    e.code = error.response?.data?.code || null;
    throw e;
  }
};

export const googleAvailable = () => API_ENABLED && Boolean(getToken());
export const getGoogleStatus = () => wrap(async () => unwrap(await api.get("/google/status")));
export const getGoogleAuthUrl = () => wrap(async () => unwrap(await api.post("/google/auth-url")).url);
export const setCourseScheduleSync = (enabled) => wrap(async () =>
  unwrap(await api.put("/google/course-schedule-sync", { enabled })),
);
export const listGoogleEvents = (from, to) => wrap(async () => unwrap(await api.get("/google/events", { params: { from: from.toISOString(), to: to.toISOString() } })));
export const importGoogleEvents = (ids) => wrap(async () => {
  const data = unwrap(await api.post("/google/import", { event_ids: ids }));
  await refreshTasksFromServer();
  return data;
});
export const disconnectGoogle = (removeEvents) => wrap(async () => { await api.delete("/google/connection", { params: { remove_events: removeEvents ? 1 : 0 } }); });

export async function syncCourseSchedules() {
  let total = { pushed: 0, failed: 0, remaining: 0 };
  for (let i = 0; i < 20; i += 1) {
    const result = await wrap(async () => unwrap(await api.post("/google/course-schedules/sync")));
    total = {
      pushed: total.pushed + (result.pushed || 0),
      failed: total.failed + (result.failed || 0),
      remaining: result.remaining || 0,
    };
    if (!total.remaining || !result.pushed) break;
  }
  return total;
}

let running = null;
/** Satu sinkronisasi penuh: ulangi selama masih ada tugas tertunda dan kemajuan terjadi. Pemanggilan bersamaan dibagi satu proses. */
export function syncGoogle() {
  if (running) return running;
  running = wrap(async () => {
    let total = { pushed: 0, changed: 0 };
    for (let i = 0; i < 20; i += 1) {
      const data = unwrap(await api.post("/google/sync"));
      total.pushed += data.push?.pushed || 0;
      total.changed += (data.pull?.updated || 0) + (data.pull?.created || 0) + (data.pull?.unlinked || 0) + (data.pull?.orphans || 0);
      if (!data.remaining || !data.push?.pushed) break; // selesai, atau tidak ada kemajuan (hindari putaran tanpa akhir)
    }
    if (total.changed > 0) await refreshTasksFromServer();
    return total;
  }).finally(() => { running = null; });
  return running;
}
