import React from "react";
import {
  Home,
  Library,
  Bookmark,
  User,
  Trophy,
  Shield,
  FileBox,
} from "lucide-react";
import { useLocation, useNavigate } from "react-router";
import { useApp } from "../context/AppContext";

export function BottomNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useApp();

  const isAdmin = user?.role === "admin";

  const adminTabs = [
    { icon: Shield, label: "Admin", path: "/admin" },
    { icon: User, label: "Profile", path: "/profile" },
  ];

  const studentTabs = [
    { icon: Home, label: "Home", path: "/home" },
    { icon: Library, label: "Library", path: "/library" },
    { icon: Bookmark, label: "Saved", path: "/saved" },
    { icon: Trophy, label: "Ranks", path: "/leaderboard" },
    { icon: FileBox, label: "Activation", path: "/Activation" },
    { icon: User, label: "Profile", path: "/profile" },
  ];

  const tabs = isAdmin ? adminTabs : studentTabs;

  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 box-content h-[70px] border-t border-border bg-background pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto flex h-full max-w-screen-sm items-center justify-around px-2">
        {tabs.map(({ icon: Icon, label, path }) => {
          const isActive = location.pathname === path;
          return (
            <button
              key={path}
              onClick={() => navigate(path)}
              className={`flex min-h-12 min-w-12 flex-col items-center justify-center gap-0.5 rounded-sm px-3 py-1 transition-colors ${
                isActive
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="h-7 w-7" />
              <span className="text-[11px] font-medium leading-tight">
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
