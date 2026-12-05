import { useEscapeKey } from "../../hooks/useEscapeKey.js";

const VARIANT_CONFIG = {
  danger: {
    icon: "delete_forever",
    iconWrap: "bg-error-container/80 text-state-urgent",
    confirmBtn: "bg-state-urgent hover:opacity-90 text-white",
  },
  warning: {
    icon: "warning",
    iconWrap: "bg-tertiary-fixed text-on-tertiary-fixed",
    confirmBtn: "bg-primary-container hover:bg-cta-hover text-on-primary",
  },
  primary: {
    icon: "help",
    iconWrap: "bg-primary-container/15 text-primary",
    confirmBtn: "bg-primary-container hover:bg-cta-hover text-on-primary",
  },
};

export default function ConfirmModal({
  open,
  title = "Konfirmasi",
  message = "Apakah Anda yakin ingin melanjutkan tindakan ini?",
  confirmText = "Ya, Lanjutkan",
  cancelText = "Batal",
  variant = "danger",
  onConfirm,
  onCancel,
}) {
  useEscapeKey(open, onCancel);

  if (!open) return null;

  const cfg = VARIANT_CONFIG[variant] || VARIANT_CONFIG.danger;

  return (
    <div
      className="fixed inset-0 z-[9998] flex items-center justify-center bg-black/35 backdrop-blur-sm p-4 dark:bg-black/55"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gd-confirm-title"
      aria-describedby="gd-confirm-desc"
      onMouseDown={(e) => e.target === e.currentTarget && onCancel?.()}
    >
      <div className="w-full max-w-md rounded-2xl bg-surface-clean border border-border-subtle shadow-2xl p-6 flex flex-col gap-5 animate-[gd-pop_.2s_ease_both]">
        <div className="flex items-start gap-4">
          <div className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 ${cfg.iconWrap}`}>
            <span className="material-symbols-outlined text-[24px]">{cfg.icon}</span>
          </div>
          <div className="min-w-0 flex-1">
            <h2 id="gd-confirm-title" className="font-headline-sm text-headline-sm text-on-surface font-bold">
              {title}
            </h2>
            <p id="gd-confirm-desc" className="font-body-md text-body-md text-text-muted mt-1.5 leading-relaxed">
              {message}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-border-subtle/60">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2.5 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface font-label-md text-label-md transition-colors"
          >
            {cancelText}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`px-4 py-2.5 rounded-xl font-label-md text-label-md font-semibold shadow-sm transition-all active:scale-[0.98] ${cfg.confirmBtn}`}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
