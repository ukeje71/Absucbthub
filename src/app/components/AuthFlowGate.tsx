import React from "react";
import { Navigate, Outlet, useLocation, useNavigate } from "react-router";
import { useApp } from "../context/AppContext";

const publicEntryPaths = new Set([
  "/onboarding",
  "/login",
  "/signup",
  "/forgot-password",
]);

export function AuthFlowGate() {
  const {
    isAuthenticated,
    loading,
    offlineAccessExpired,
    deviceLockMessage,
    clearDeviceLockMessage,
    hasSeenOnboarding,
    user,
  } = useApp();
  const { pathname } = useLocation();
  const navigate = useNavigate();

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center text-sm text-zinc-500">
        Loading your study space...
      </div>
    );
  }

  if (deviceLockMessage) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center gap-3 px-6 text-center">
        <p role="alert" className="max-w-sm text-sm text-zinc-700">
          {deviceLockMessage}
        </p>
        <a
          href="https://wa.me/2347076354937"
          target="_blank"
          rel="noreferrer"
          className="text-sm font-semibold text-[#3ecf62] underline"
        >
          Chat with us
        </a>
        <button
          type="button"
          onClick={() => {
            clearDeviceLockMessage();
            navigate("/login", { replace: true });
          }}
          className="text-sm text-zinc-500 underline"
        >
          Return to login
        </button>
      </div>
    );
  }

  if (isAuthenticated && offlineAccessExpired) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center px-6 text-center text-sm text-zinc-600">
        Connect to the internet to continue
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
