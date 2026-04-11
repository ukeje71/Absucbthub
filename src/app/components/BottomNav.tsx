import { Home, Library, Bookmark, User, Trophy, Shield } from "lucide-react";
import { useLocation, useNavigate } from "react-router";
import { useApp } from "../context/AppContext";

export function BottomNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useApp();

  const isAdmin = user?.role === "admin" || user?.role === "lecturer";

  const tabs = isAdmin
    ? [
        { icon: Home, label: "Home", path: "/home" },
        { icon: Shield, label: "Admin", path: "/admin" },
        { icon: Trophy, label: "Ranks", path: "/leaderboard" },
        { icon: User, label: "Profile", path: "/profile" },
      ]
    : [
        { icon: Home, label: "Home", path: "/home" },
        { icon: Library, label: "Library", path: "/library" },
        { icon: Bookmark, label: "Saved", path: "/saved" },
        { icon: Trophy, label: "Ranks", path: "/leaderboard" },
        { icon: User, label: "Profile", path: "/profile" },
      ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-zinc-900 border-t border-zinc-800 z-50 safe-bottom">
      <div className="max-w-screen-sm mx-auto flex items-center justify-around px-2 py-2 pb-safe">
        {tabs.map(({ icon: Icon, label, path }) => {
          const isActive = location.pathname === path;
          return (
            <button
              key={path}
              onClick={() => navigate(path)}
              className={`flex flex-col items-center gap-1 px-4 py-2 rounded-sm transition-colors ${
                isActive
                  ? "text-emerald-400"
                  : "text-zinc-500 hover:text-zinc-300"
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-xs font-medium">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
