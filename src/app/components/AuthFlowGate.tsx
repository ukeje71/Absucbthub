import React from "react";
import { Navigate, Outlet, useLocation } from "react-router";
import { useApp } from "../context/AppContext";

const publicEntryPaths = new Set([
  "/onboarding",
  "/login",
  "/signup",
  "/forgot-password",
]);

export function AuthFlowGate() {
  const { isAuthenticated, loading, hasSeenOnboarding, user } = useApp();
  const { pathname } = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center text-sm text-zinc-500">
        Loading your study space...
      </div>
    );
  }

  if (!isAuthenticated) {
    if (pathname === "/") return <Outlet />;
    if (pathname === "/onboarding") return <Outlet />;
    if (publicEntryPaths.has(pathname)) {
      return hasSeenOnboarding ? (
        <Outlet />
      ) : (
        <Navigate to="/onboarding" replace />
      );
    }

    return (
      <Navigate
        to={hasSeenOnboarding ? "/login" : "/onboarding"}
        replace
      />
    );
  }

  if (publicEntryPaths.has(pathname)) {
    const destination =
      user?.role === "admin"
        ? "/admin"
        : !user?.faculty
          ? "/complete-profile"
          : pathname === "/signup"
            ? "/complete-profile"
            : "/home";
    return (
      <Navigate to={destination} replace />
    );
  }

  if (
    user?.role !== "admin" &&
    !user?.faculty &&
    pathname !== "/complete-profile"
  ) {
    return <Navigate to="/complete-profile" replace />;
  }

  return <Outlet />;
}
