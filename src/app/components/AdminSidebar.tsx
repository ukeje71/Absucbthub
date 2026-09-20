import React, { Dispatch, SetStateAction } from "react";
import { useLocation, useNavigate } from "react-router";
import {
  BarChart3,
  BookOpen,
  Building2,
  Files,
  LayoutDashboard,
  LogOut,
  PencilLine,
  Shield,
  User,
  X,
} from "lucide-react";
import { useApp } from "../context/AppContext";

const MENU_ITEMS = [
  { label: "Dashboard", icon: LayoutDashboard, path: "/admin" },
  { label: "Upload Questions", icon: Files, path: "/admin/upload-questions" },
  { label: "Faculties", icon: Shield, path: "/admin/faculties" },
  { label: "Departments", icon: Building2, path: "/admin/departments" },
  { label: "Courses", icon: BookOpen, path: "/admin/courses" },
  { label: "Edit Questions", icon: PencilLine, path: "/admin/edit-questions" },
  { label: "Academic Years", icon: BarChart3, path: "/admin/academic-years" },
];

export function AdminSidebar({
  menuOpen,
  setMenuOpen,
}: {
  menuOpen: boolean;
  setMenuOpen: Dispatch<SetStateAction<boolean>>;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useApp();

  const go = (path: string) => {
    setMenuOpen(false);
    navigate(path);
  };

  return (
    <>
      <div
        onClick={() => setMenuOpen(false)}
        className={`fixed inset-0 z-40 transition-opacity duration-300 ${
          menuOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        }`}
        style={{
          backdropFilter: "blur(10px)",
          WebkitBackdropFilter: "blur(10px)",
          background: "rgba(10, 20, 16, 0.35)",
        }}
      />

      <aside
        className={`fixed left-0 top-0 z-50 h-full w-[280px] max-w-[80%] bg-white shadow-2xl transition-transform duration-300 ease-out ${
          menuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="bg-gradient-to-br from-[#E9F9F1] to-[#CFF3E0] px-6 pt-8 pb-6 relative">
          <button
            onClick={() => setMenuOpen(false)}
            className="absolute top-5 right-5 text-[#1B4D5C]"
            aria-label="Close menu"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="w-14 h-14 rounded-full bg-white flex items-center justify-center mb-3">
            <User className="w-7 h-7 text-zinc-300" />
          </div>
          <h2 className="font-bold text-[#1B4D5C]">{user?.name || "Admin"}</h2>
          <p className="text-sm text-[#1B4D5C]/80 mt-1">Administrator</p>
        </div>

        <nav className="py-3">
          {MENU_ITEMS.map(({ label, icon: Icon, path }) => {
            const active = location.pathname === path;
            return (
              <button
                key={path}
                onClick={() => go(path)}
                className={`w-full flex items-center gap-4 px-6 py-3.5 transition-colors ${
                  active ? "bg-[#E9F9F1] text-[#1B4D5C]" : "text-[#1B4D5C] hover:bg-[#F5F6F7]"
                }`}
              >
                <Icon className="w-5 h-5 text-[#3ecf62]" />
                <span className="text-[15px] font-medium">{label}</span>
              </button>
            );
          })}
          <button
            onClick={async () => {
              setMenuOpen(false);
              await logout?.();
              navigate("/login");
            }}
            className="w-full flex items-center gap-4 px-6 py-3.5 text-[#1B4D5C] hover:bg-[#F5F6F7] transition-colors"
          >
            <LogOut className="w-5 h-5 text-[#3ecf62]" />
            <span className="text-[15px] font-medium">Log out</span>
          </button>
        </nav>
      </aside>
    </>
  );
}
