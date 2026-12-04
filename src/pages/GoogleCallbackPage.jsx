import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "../hooks/useAuth.js";
import { usePageMeta } from "../hooks/usePageMeta.js";
import { ROUTES } from "../utils/constants.js";

const ERROR_MESSAGES = {
  denied: "Login Google dibatalkan.",
  invalid_state: "Sesi otorisasi Google tidak valid atau kedaluwarsa. Silakan coba lagi.",
  not_configured: "Login Google belum dikonfigurasi di server.",
  google_error: "Gagal masuk dengan akun Google. Silakan coba lagi.",
};

export default function GoogleCallbackPage() {
  usePageMeta({
    title: "Masuk dengan Google | GetDone",
    bodyClass: "auth-page bg-background font-body-md text-on-surface antialiased min-h-screen",
  });
  const { loginWithGoogleToken } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const hash = window.location.hash.startsWith("#") ? window.location.hash.slice(1) : "";
    const params = new URLSearchParams(hash || window.location.search);
    const err = params.get("error");
    const token = params.get("token");
    const needsOnboarding = params.get("needs_onboarding") === "1";

    if (err || !token) {
      toast.error(ERROR_MESSAGES[err] || ERROR_MESSAGES.google_error);
      navigate(ROUTES.login, { replace: true });
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        await loginWithGoogleToken(token);
        if (cancelled) return;
        if (needsOnboarding) {
          toast.info("Akun Google terhubung! Lengkapi NIM dan rencana semester awal Anda.");
          navigate(ROUTES.onboarding, { replace: true });
        } else {
          toast.success("Selamat datang kembali!");
          navigate(ROUTES.dashboard, { replace: true });
        }
      } catch (e) {
        if (cancelled) return;
        toast.error(e.message || "Gagal memuat sesi akun Google.");
        navigate(ROUTES.login, { replace: true });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [loginWithGoogleToken, navigate]);

  return (
    <main className="w-full min-h-screen flex items-center justify-center p-6">
      <div className="bg-surface-clean border border-border-subtle rounded-2xl shadow-lg p-8 max-w-sm w-full text-center flex flex-col items-center gap-3">
        <span className="material-symbols-outlined text-4xl text-primary animate-spin">progress_activity</span>
        <h1 className="font-headline-sm text-headline-sm text-on-surface font-bold">Menghubungkan Akun Google…</h1>
        <p className="font-body-sm text-body-sm text-text-muted">Mohon tunggu sebentar, kami sedang menyiapkan ruang kerja Anda.</p>
      </div>
    </main>
  );
}
