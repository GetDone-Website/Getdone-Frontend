import { Suspense, lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { PageSkeletonFallback } from "../components/common/Skeleton.jsx";
import AuthLayout from "../layouts/AuthLayout.jsx";
import DashboardLayout from "../layouts/DashboardLayout.jsx";
import ProtectedRoute from "./ProtectedRoute.jsx";
import LoginPage from "../pages/LoginPage.jsx";
import RegisterPage from "../pages/RegisterPage.jsx";
import ForgotPasswordPage from "../pages/ForgotPasswordPage.jsx";
import ResetPasswordPage from "../pages/ResetPasswordPage.jsx";
import GoogleCallbackPage from "../pages/GoogleCallbackPage.jsx";
import { ROUTES } from "../utils/constants.js";

const LandingPage = lazy(() => import("../pages/LandingPage.jsx"));
const OnboardingPage = lazy(() => import("../pages/OnboardingPage.jsx"));
const DashboardPage = lazy(() => import("../pages/DashboardPage.jsx"));
const CoursesPage = lazy(() => import("../pages/CoursesPage.jsx"));
const TasksPage = lazy(() => import("../pages/TasksPage.jsx"));
const AnalyticsPage = lazy(() => import("../pages/AnalyticsPage.jsx"));
const ProfilePage = lazy(() => import("../pages/ProfilePage.jsx"));
const NotificationsPage = lazy(() => import("../pages/NotificationsPage.jsx"));

export default function AppRoutes() {
  return (
    <Suspense fallback={<PageSkeletonFallback />}>
      <Routes>
        {/* Publik: Landing, Login, Register, Lupa Password */}
        <Route element={<AuthLayout />}>
          <Route path={ROUTES.home} element={<LandingPage />} />
          <Route path={ROUTES.login} element={<LoginPage />} />
          <Route path={ROUTES.register} element={<RegisterPage />} />
          <Route path={ROUTES.forgotPassword} element={<ForgotPasswordPage />} />
          <Route path={ROUTES.resetPassword} element={<ResetPasswordPage />} />
          <Route path={ROUTES.googleCallback} element={<GoogleCallbackPage />} />
        </Route>

        {/* Wajib login */}
        <Route element={<ProtectedRoute />}>
          <Route element={<AuthLayout />}>
            <Route path={ROUTES.onboarding} element={<OnboardingPage />} />
          </Route>
          <Route element={<DashboardLayout />}>
            <Route path={ROUTES.dashboard} element={<DashboardPage />} />
            <Route path={ROUTES.courses} element={<CoursesPage />} />
            <Route path={ROUTES.tasks} element={<TasksPage />} />
            <Route path={ROUTES.analytics} element={<AnalyticsPage />} />
            <Route path={ROUTES.profile} element={<ProfilePage />} />
            <Route path={ROUTES.notifications} element={<NotificationsPage />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to={ROUTES.home} replace />} />
      </Routes>
    </Suspense>
  );
}
