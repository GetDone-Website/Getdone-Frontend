import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { downloadScheduleIcs, downloadSchedulePdf } from "../../services/scheduleExport.js";

/**
 * Tombol "Export Jadwal Kuliah" dengan pilihan PDF (tabel mingguan siap cetak) dan ICS (kalender).
 * Selalu memakai data jadwal aktual yang sedang ditampilkan.
 */
export default function ExportScheduleMenu({ items = [], meta = {} }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const isEmpty = items.length === 0;

  const exportPdf = async () => {
    setOpen(false);
    if (isEmpty) return toast.error("Belum ada jadwal untuk diekspor.");
    try {
      await downloadSchedulePdf({ items, ...meta });
      toast.success("Berkas PDF jadwal berhasil diunduh.");
    } catch (error) {
      toast.error(error?.message || "PDF belum dapat dibuat. Coba lagi.");
    }
  };

  const exportIcs = () => {
    setOpen(false);
    if (isEmpty) return toast.error("Belum ada jadwal untuk diekspor.");
    downloadScheduleIcs(items);
    toast.success("Berkas kalender (.ics) berhasil diunduh.");
  };

  const itemClass = "w-full flex items-start gap-3 px-3 py-2.5 rounded-lg text-left text-on-surface hover:bg-surface-container transition-colors";

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-space-xs px-space-md py-2.5 rounded-xl bg-surface-container-high text-on-surface font-label-lg text-label-lg hover:bg-surface-container-highest transition-colors shadow-sm"
      >
        <span className="material-symbols-outlined text-[18px]">download</span>
        <span>Export Jadwal Kuliah</span>
        <span className="material-symbols-outlined text-[18px]">expand_more</span>
      </button>

      {open && (
        <div role="menu" className="absolute right-0 top-[calc(100%+0.5rem)] w-72 bg-surface-clean rounded-xl shadow-xl border border-border-subtle/60 p-1.5 z-30">
          <button type="button" role="menuitem" className={itemClass} onClick={exportPdf}>
            <span className="material-symbols-outlined text-[20px] text-primary-container">picture_as_pdf</span>
            <span className="flex flex-col">
              <strong className="font-label-md text-label-md">PDF — Tabel Mingguan</strong>
              <span className="font-label-sm text-label-sm text-text-muted">Tata letak landscape, langsung diunduh</span>
            </span>
          </button>
          <button type="button" role="menuitem" className={itemClass} onClick={exportIcs}>
            <span className="material-symbols-outlined text-[20px] text-primary-container">event_available</span>
            <span className="flex flex-col">
              <strong className="font-label-md text-label-md">ICS — Kalender</strong>
              <span className="font-label-sm text-label-sm text-text-muted">Acara berulang tiap minggu (WITA)</span>
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
