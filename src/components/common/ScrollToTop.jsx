import { useEffect } from "react";
import { useLocation } from "react-router-dom";

/**
 * Mengatur posisi scroll kembali ke paling atas setiap kali rute (pathname) berubah,
 * baik pada window maupun container utama dashboard.
 */
export default function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;

    const containers = document.querySelectorAll(".gd-dashboard-shell, .gd-dashboard-shell > main");
    containers.forEach((el) => {
      if (typeof el.scrollTop === "number") el.scrollTop = 0;
    });
  }, [pathname]);

  return null;
}
