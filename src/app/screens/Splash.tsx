import React from "react";
import { useEffect } from "react";
import { useNavigate } from "react-router";
import { useApp } from "../context/AppContext";
import { GraduationCap } from "lucide-react";

export function Splash() {
  const navigate = useNavigate();
  const { isAuthenticated, hasSeenOnboarding, user } = useApp();

  useEffect(() => {
    const timer = setTimeout(() => {
      if (!hasSeenOnboarding) {
        navigate("/onboarding");
      } else if (!isAuthenticated) {
        navigate("/login");
      } else {
        // Redirect based on user role
        if (user?.role === "admin") {
          navigate("/admin");
        } else {
          navigate("/home");
        }
      }
    }, 2000);

    return () => clearTimeout(timer);
  }, [navigate, isAuthenticated, hasSeenOnboarding, user]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-zinc-900 via-emerald-950 to-zinc-900 flex flex-col items-center justify-center p-6">
      <div className="flex flex-col items-center gap-6 animate-pulse">
        <div className="w-24 h-24 rounded-3xl bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center shadow-2xl shadow-emerald-500/50">
          <GraduationCap className="w-14 h-14 text-white" />
        </div>
        <div className="text-center">
          <h1 className="text-3xl font-bold text-white mb-2">
            ABSU Past Questions
          </h1>
          <p className="text-emerald-300 text-sm">Your Smart Study Companion</p>
        </div>
      </div>
      <div className="absolute bottom-12 flex flex-col items-center gap-2">
        <div className="w-8 h-8 border-4 border-emerald-400 border-t-transparent rounded-full animate-spin" />
        <p className="text-zinc-400 text-xs">Loading...</p>
      </div>
    </div>
  );
}
