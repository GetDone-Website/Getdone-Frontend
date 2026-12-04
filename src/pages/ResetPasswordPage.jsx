import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import ThemeToggle from "../components/common/ThemeToggle.jsx";
import { usePageMeta } from "../hooks/usePageMeta.js";
import { resetPassword } from "../services/authService.js";
import { ROUTES } from "../utils/constants.js";

export default function ResetPasswordPage() {
  usePageMeta({
    title: "Atur Ulang Kata Sandi | GetDone",
    bodyClass: "auth-page bg-background font-body-md text-body-md text-on-surface antialiased min-h-screen",
  });

  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get("token") || "";
  const [email, setEmail] = useState(() => searchParams.get("email") || "");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState({ password: false, confirm: false });
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    if (!token) {
      const msg = "Token reset tidak ditemukan pada URL.";
      setErrorMessage(msg);
      toast.error(msg);
      return;
    }
    if (password.length < 8) {
      const msg = "Kata sandi baru minimal 8 karakter.";
      setErrorMessage(msg);
      toast.error(msg);
      return;
    }
    if (password !== confirm) {
      const msg = "Kata sandi baru dan konfirmasi tidak sama.";
      setErrorMessage(msg);
      toast.error(msg);
      return;
    }

    setSubmitting(true);
    setErrorMessage("");
    try {
      const msg = await resetPassword({
        token,
        email,
        password,
        passwordConfirmation: confirm,
      });
      toast.success(msg);
      navigate(ROUTES.login, { replace: true });
    } catch (error) {
      const msg = error.response?.data?.message || error.message || "Gagal mengatur ulang kata sandi.";
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="w-full bg-background min-h-screen">
      <div className="relative w-full max-w-2xl mx-auto px-4 sm:px-6 pt-16 pb-8 flex items-center justify-center min-h-screen">
        <div className="absolute top-4 left-4 sm:left-6 z-10">
          <Link
            to={ROUTES.login}
            className="inline-flex items-center gap-1.5 text-body-sm font-label-md text-text-muted hover:text-on-surface transition-colors py-1.5 px-3 rounded-lg hover:bg-surface-container"
          >
            <span className="material-symbols-outlined text-lg">arrow_back</span>
            <span>Kembali ke Login</span>
          </Link>
        </div>
        <div className="absolute top-4 right-4 sm:right-6 z-10">
          <ThemeToggle />
        </div>

        <section className="w-full rounded-2xl bg-surface-clean border border-border-subtle shadow-xl p-6 sm:p-10">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-11 h-11 rounded-xl bg-primary-container text-on-primary flex items-center justify-center shadow-sm">
              <span className="material-symbols-outlined text-2xl">key</span>
            </div>
            <div>
              <h1 className="font-headline-md text-headline-md text-on-surface font-bold">Atur Ulang Kata Sandi</h1>
              <p className="font-body-sm text-body-sm text-text-muted">
                Buat kata sandi baru minimal 8 karakter untuk akun GetDone Anda.
              </p>
            </div>
          </div>

          {errorMessage && (
            <div className="mb-4 p-3 rounded-xl bg-error-container/20 text-error font-body-sm text-body-sm border border-error/30" role="alert">
              {errorMessage}
            </div>
          )}

          <form className="space-y-4" onSubmit={handleSubmit}>
            <div className="space-y-1.5">
              <label className="block font-label-md text-label-md text-on-surface" htmlFor="reset-email">
                Email Akun
              </label>
              <input
                id="reset-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-surface-container-lowest border border-border-subtle text-on-surface font-body-md text-body-md focus:outline-none focus:ring-2 focus:ring-primary-container"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block font-label-md text-label-md text-on-surface" htmlFor="reset-password">
                Kata Sandi Baru
              </label>
              <div className="relative">
                <input
                  id="reset-password"
                  type={show.password ? "text" : "password"}
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 8 karakter"
                  className="w-full pl-4 pr-11 py-3 rounded-xl bg-surface-container-lowest border border-border-subtle text-on-surface font-body-md text-body-md focus:outline-none focus:ring-2 focus:ring-primary-container"
                />
                <button
                  type="button"
                  aria-label="Lihat kata sandi baru"
                  onClick={() => setShow((s) => ({ ...s, password: !s.password }))}
                  className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-text-muted hover:text-on-surface"
                >
                  <span className="material-symbols-outlined text-xl">{show.password ? "visibility_off" : "visibility"}</span>
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block font-label-md text-label-md text-on-surface" htmlFor="reset-confirm">
                Konfirmasi Kata Sandi Baru
              </label>
              <div className="relative">
                <input
                  id="reset-confirm"
                  type={show.confirm ? "text" : "password"}
                  required
                  minLength={8}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  placeholder="Ketik ulang kata sandi baru"
                  className="w-full pl-4 pr-11 py-3 rounded-xl bg-surface-container-lowest border border-border-subtle text-on-surface font-body-md text-body-md focus:outline-none focus:ring-2 focus:ring-primary-container"
                />
                <button
                  type="button"
                  aria-label="Lihat konfirmasi kata sandi"
                  onClick={() => setShow((s) => ({ ...s, confirm: !s.confirm }))}
                  className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-text-muted hover:text-on-surface"
                >
                  <span className="material-symbols-outlined text-xl">{show.confirm ? "visibility_off" : "visibility"}</span>
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 px-6 rounded-xl bg-primary-container hover:bg-cta-hover disabled:opacity-60 text-on-primary font-label-lg text-label-lg font-semibold flex items-center justify-center gap-2 shadow-md transition-all"
            >
              <span>{submitting ? "Menyimpan..." : "Simpan Kata Sandi Baru"}</span>
              <span className="material-symbols-outlined text-lg">check_circle</span>
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}
