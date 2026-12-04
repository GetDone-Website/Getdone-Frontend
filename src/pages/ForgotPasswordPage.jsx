import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import ThemeToggle from "../components/common/ThemeToggle.jsx";
import { usePageMeta } from "../hooks/usePageMeta.js";
import { API_ENABLED } from "../services/api.js";
import { requestPasswordReset } from "../services/authService.js";
import { ROUTES } from "../utils/constants.js";

export default function ForgotPasswordPage() {
  usePageMeta({
    title: "Lupa Kata Sandi | GetDone",
    bodyClass: "auth-page bg-background font-body-md text-body-md text-on-surface antialiased min-h-screen",
  });

  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sentMessage, setSentMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    if (!API_ENABLED) {
      const msg = "Fitur lupa password memerlukan koneksi ke backend Laravel.";
      setErrorMessage(msg);
      toast.error(msg);
      return;
    }
    setSubmitting(true);
    setErrorMessage("");
    setSentMessage("");
    try {
      const msg = await requestPasswordReset(email);
      setSentMessage(msg);
      toast.success(msg);
    } catch (error) {
      const msg = error.response?.data?.message || error.message || "Gagal mengirim tautan reset kata sandi.";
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
              <span className="material-symbols-outlined text-2xl">lock_reset</span>
            </div>
            <div>
              <h1 className="font-headline-md text-headline-md text-on-surface font-bold">Lupa Kata Sandi</h1>
              <p className="font-body-sm text-body-sm text-text-muted">
                Masukkan email akun Anda untuk menerima tautan pemulihan kata sandi.
              </p>
            </div>
          </div>

          {errorMessage && (
            <div className="mb-4 p-3 rounded-xl bg-error-container/20 text-error font-body-sm text-body-sm border border-error/30" role="alert">
              {errorMessage}
            </div>
          )}

          {sentMessage && (
            <div className="mb-4 p-3.5 rounded-xl bg-surface-container-high text-primary font-body-sm text-body-sm border border-primary/20" role="status">
              {sentMessage}
            </div>
          )}

          <form className="space-y-4" onSubmit={handleSubmit}>
            <div className="space-y-1.5">
              <label className="block font-label-md text-label-md text-on-surface" htmlFor="forgot-email">
                Alamat Email Terdaftar
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-text-muted pointer-events-none">
                  <span className="material-symbols-outlined text-xl">alternate_email</span>
                </span>
                <input
                  id="forgot-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setErrorMessage("");
                  }}
                  placeholder="mahasiswa@kampus.ac.id"
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-surface-container-lowest border border-border-subtle text-on-surface placeholder:text-text-muted font-body-md text-body-md focus:outline-none focus:ring-2 focus:ring-primary-container"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 px-6 rounded-xl bg-primary-container hover:bg-cta-hover disabled:opacity-60 text-on-primary font-label-lg text-label-lg font-semibold flex items-center justify-center gap-2 shadow-md transition-all"
            >
              <span>{submitting ? "Mengirim Tautan..." : "Kirim Tautan Reset Password"}</span>
              <span className="material-symbols-outlined text-lg">send</span>
            </button>
          </form>

          <p className="mt-6 text-center font-body-sm text-body-sm text-text-muted">
            Sudah ingat kata sandi?{" "}
            <Link to={ROUTES.login} className="text-primary font-semibold hover:underline">
              Masuk sekarang
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
}
