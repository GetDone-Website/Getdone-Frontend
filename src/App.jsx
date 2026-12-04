import { useLayoutEffect } from "react";
import { BrowserRouter } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { queryClient } from "./services/queryClient.js";
import { ThemeProvider } from "./context/ThemeContext.jsx";
import { AuthProvider } from "./context/AuthContext.jsx";
import { ConfirmProvider } from "./context/ConfirmContext.jsx";
import { PomodoroProvider } from "./context/PomodoroContext.jsx";
import { useTheme } from "./hooks/useTheme.js";
import ScrollToTop from "./components/common/ScrollToTop.jsx";
import PomodoroMiniPlayer from "./components/analytics/PomodoroMiniPlayer.jsx";
import AppRoutes from "./routes/AppRoutes.jsx";
import { applyFontScale, loadPreferences } from "./services/preferencesService.js";

function ThemedToaster() {
  const { isDark } = useTheme();
  return (
    <Toaster
      theme={isDark ? "dark" : "light"}
      position="top-right"
      richColors
      closeButton
      expand={false}
      offset={16}
      className="!z-[10000]"
      toastOptions={{
        style: {
          fontFamily: '"Plus Jakarta Sans", sans-serif',
        },
        classNames: {
          toast:
            "!rounded-2xl !shadow-xl !border !border-border-subtle !bg-surface-clean !text-on-surface",
          title: "!font-semibold !text-sm",
          description: "!text-xs !text-text-muted",
          closeButton:
            "!bg-surface-container !text-on-surface !border-border-subtle hover:!bg-surface-container-high",
        },
      }}
    />
  );
}

export default function App() {
  useLayoutEffect(() => {
    applyFontScale(loadPreferences().fontScale);
    const onPrefs = () => applyFontScale(loadPreferences().fontScale);
    window.addEventListener("getdone:preferences-changed", onPrefs);
    return () => window.removeEventListener("getdone:preferences-changed", onPrefs);
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ScrollToTop />
        <ThemeProvider>
          <AuthProvider>
            <ConfirmProvider>
              <PomodoroProvider>
                <AppRoutes />
                <PomodoroMiniPlayer />
                <ThemedToaster />
              </PomodoroProvider>
            </ConfirmProvider>
          </AuthProvider>
        </ThemeProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
