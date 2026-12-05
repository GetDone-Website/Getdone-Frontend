import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useEscapeKey } from "../../hooks/useEscapeKey.js";

const MENU_WIDTH = 192;
const MENU_HEIGHT_ESTIMATE = 148;
const VIEWPORT_PADDING = 8;

/**
 * Dropdown menu aksi tiga titik (Detail, Edit, Hapus) yang dirender lewat portal
 * agar tidak terpotong oleh batas kartu, kolom kanban, atau tabel overflow-x-auto.
 */
export default function TaskActionMenu({ taskTitle, onView, onEdit, onDelete }) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0, openUp: false });
  const triggerRef = useRef(null);
  const menuRef = useRef(null);

  const close = useCallback(() => setOpen(false), []);
  useEscapeKey(open, close);

  const updatePosition = useCallback(() => {
    const btn = triggerRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const menuWidth = menuRef.current?.offsetWidth || MENU_WIDTH;
    const menuHeight = menuRef.current?.offsetHeight || MENU_HEIGHT_ESTIMATE;

    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < menuHeight + VIEWPORT_PADDING && rect.top > menuHeight + VIEWPORT_PADDING;

    const top = openUp
      ? Math.max(VIEWPORT_PADDING, rect.top - menuHeight - 6)
      : Math.min(window.innerHeight - menuHeight - VIEWPORT_PADDING, rect.bottom + 6);

    const rawLeft = rect.right - menuWidth;
    const left = Math.max(
      VIEWPORT_PADDING,
      Math.min(window.innerWidth - menuWidth - VIEWPORT_PADDING, rawLeft),
    );

    setCoords({ top, left, openUp });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return undefined;

    const handleOutside = (e) => {
      if (
        triggerRef.current?.contains(e.target) ||
        menuRef.current?.contains(e.target)
      ) {
        return;
      }
      setOpen(false);
    };
    const handleScrollOrResize = () => setOpen(false);

    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("scroll", handleScrollOrResize, true);
    window.addEventListener("resize", handleScrollOrResize);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("scroll", handleScrollOrResize, true);
      window.removeEventListener("resize", handleScrollOrResize);
    };
  }, [open]);

  const handleAction = (fn) => (e) => {
    e.stopPropagation();
    setOpen(false);
    fn?.();
  };

  return (
    <div className="relative inline-flex" onClick={(e) => e.stopPropagation()}>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Menu aksi untuk ${taskTitle}`}
        title="Menu aksi"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
          open
            ? "bg-surface-container-high text-on-surface"
            : "text-text-muted hover:text-on-surface hover:bg-surface-container-high"
        }`}
      >
        <span className="material-symbols-outlined text-[20px]">more_vert</span>
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label={`Aksi tugas ${taskTitle}`}
            style={{ top: `${coords.top}px`, left: `${coords.left}px`, width: `${MENU_WIDTH}px` }}
            className="fixed z-[9995] bg-surface-clean border border-border-subtle/80 rounded-xl shadow-xl p-1.5 animate-[gd-pop_.15s_ease_both]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              role="menuitem"
              onClick={handleAction(onView)}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-body-sm font-body-sm font-medium text-on-surface hover:bg-surface-container transition-colors text-left"
            >
              <span className="material-symbols-outlined text-[17px] text-primary">visibility</span>
              <span>Lihat Detail</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={handleAction(onEdit)}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-body-sm font-body-sm font-medium text-on-surface hover:bg-surface-container transition-colors text-left"
            >
              <span className="material-symbols-outlined text-[17px] text-text-muted">edit</span>
              <span>Edit Tugas</span>
            </button>
            <div className="h-[1px] bg-border-subtle/70 my-1" />
            <button
              type="button"
              role="menuitem"
              onClick={handleAction(onDelete)}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-body-sm font-body-sm font-medium text-state-urgent hover:bg-error-container/30 transition-colors text-left"
            >
              <span className="material-symbols-outlined text-[17px]">delete</span>
              <span>Hapus Tugas</span>
            </button>
          </div>,
          document.body,
        )}
    </div>
  );
}
