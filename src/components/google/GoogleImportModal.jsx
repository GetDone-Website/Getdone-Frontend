import { useEffect, useState } from "react";
import { toast } from "sonner";
import { eventTimeLabel, groupByDate } from "../../services/googleEvents.js";
import { getGoogleStatus, importGoogleEvents, listGoogleEvents } from "../../services/googleService.js";

/** Impor manual acara dari kalender utama Google menjadi tugas (sekali jalan; tidak disinkronkan balik). */
export default function GoogleImportModal({ initialMonth, onClose }) {
  const [month, setMonth] = useState(() => new Date(initialMonth.getFullYear(), initialMonth.getMonth(), 1));
  const [events, setEvents] = useState([]);
  const [picked, setPicked] = useState(() => new Set());
  const [state, setState] = useState({ loading: true, error: "", info: "" });

  useEffect(() => {
    let cancelled = false;
    setState({ loading: true, error: "", info: "" });
    setPicked(new Set());
    (async () => {
      try {
        const status = await getGoogleStatus();
        if (!status.connected) throw new Error("Hubungkan akun Google dulu di halaman Profil.");
        if (status.needs_reauth) throw new Error("Koneksi Google berakhir. Hubungkan ulang di halaman Profil.");
        const from = new Date(month.getFullYear(), month.getMonth(), 1);
        const to = new Date(month.getFullYear(), month.getMonth() + 1, 1);
        const rows = await listGoogleEvents(from, to);
        if (!cancelled) { setEvents(rows); setState({ loading: false, error: "", info: "" }); }
      } catch (e) {
        if (!cancelled) setState({ loading: false, error: e.message, info: "" });
      }
    })();
    return () => { cancelled = true; };
  }, [month]);

  const toggle = (id) => setPicked((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const doImport = async () => {
    setState((s) => ({ ...s, loading: true, error: "" }));
    try {
      const ids = [...picked].slice(0, 50);
      const r = await importGoogleEvents(ids);
      setEvents((list) => list.map((e) => (picked.has(e.id) ? { ...e, imported: true } : e)));
      setPicked(new Set());
      const infoMsg = `${r.created.length} tugas diimpor${r.skipped ? `, ${r.skipped} dilewati` : ""}.`;
      setState({ loading: false, error: "", info: infoMsg });
      toast.success(infoMsg);
    } catch (e) {
      setState({ loading: false, error: e.message, info: "" });
      toast.error(e.message || "Gagal mengimpor jadwal Google Calendar.");
    }
  };

  const groups = groupByDate(events);
  const label = month.toLocaleDateString("id-ID", { month: "long", year: "numeric" });
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-label="Impor dari Google Calendar">
      <div className="w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-2xl bg-surface-container-lowest border border-border-subtle p-5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-headline-sm text-headline-sm text-on-surface">Impor dari Google Calendar</h3>
          <button type="button" aria-label="Tutup" onClick={onClose} className="p-1 rounded-lg hover:bg-surface-container-high"><span className="material-symbols-outlined">close</span></button>
        </div>
        <div className="flex items-center justify-between my-3">
          <button type="button" aria-label="Bulan sebelumnya" className="p-1.5 rounded-lg hover:bg-surface-container-high" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}><span className="material-symbols-outlined">chevron_left</span></button>
          <strong className="capitalize">{label}</strong>
          <button type="button" aria-label="Bulan berikutnya" className="p-1.5 rounded-lg hover:bg-surface-container-high" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}><span className="material-symbols-outlined">chevron_right</span></button>
        </div>
        {state.loading && <p className="text-body-md text-text-muted">Memuat…</p>}
        {state.error && <p role="alert" className="text-body-md text-error">{state.error}</p>}
        {state.info && <p role="status" className="text-body-md text-primary">{state.info}</p>}
        {!state.loading && !state.error && groups.length === 0 && <p className="text-body-md text-text-muted">Tidak ada acara di bulan ini.</p>}
        {groups.map((g) => (
          <div key={g.date} className="mt-3">
            <p className="font-label-sm text-label-sm text-text-muted">{new Date(`${g.date}T00:00:00`).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long" })}</p>
            {g.items.map((ev) => (
              <label key={ev.id} className={`flex items-start gap-2 py-1.5 ${ev.imported ? "opacity-60" : ""}`}>
                <input type="checkbox" className="mt-1" disabled={ev.imported} checked={picked.has(ev.id)} onChange={() => toggle(ev.id)} />
                <span className="text-body-md text-on-surface">{ev.title}<small className="block text-text-muted">{eventTimeLabel(ev)}{ev.imported ? " · sudah diimpor" : ""}</small></span>
              </label>
            ))}
          </div>
        ))}
        <div className="flex justify-end gap-2 mt-4">
          <button type="button" className="px-4 py-2 rounded-xl text-label-md" onClick={onClose}>Tutup</button>
          <button type="button" className="px-4 py-2 rounded-xl bg-primary-container text-on-primary text-label-md disabled:opacity-60" disabled={state.loading || picked.size === 0} onClick={doImport}>Impor {picked.size || ""} terpilih</button>
        </div>
      </div>
    </div>
  );
}
