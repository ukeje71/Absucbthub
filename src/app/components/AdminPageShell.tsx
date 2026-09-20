import React, { ReactNode, useState } from "react";
import { Bell, ChevronLeft, Menu, Shield, User } from "lucide-react";
import { useNavigate } from "react-router";
import { AdminSidebar } from "./AdminSidebar";

export function AdminPageShell({
  title,
  subtitle,
  children,
  action,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-[#f5f7f6] pb-24">
      <div className="sticky top-0 z-20 border-b border-[#E5E7EB] bg-white/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-screen-lg items-center gap-3 px-4 py-3">
          <button
            onClick={() => setMenuOpen(true)}
            aria-label="Open admin menu"
            className="flex h-10 w-10 items-center justify-center rounded-sm bg-[#E9F9F1] text-[#3ecf62]"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="flex-1 min-w-0">
            <p className="truncate text-lg font-bold text-[#1B4D5C]">{title}</p>
            {subtitle && <p className="text-xs text-zinc-500">{subtitle}</p>}
          </div>

          <div className="flex items-center gap-2">
            {action}
            <button
              onClick={() => navigate("/profile")}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[#E9F9F1]"
              aria-label="Profile"
            >
              <User className="h-4 w-4 text-[#3ecf62]" />
            </button>
          </div>
        </div>
      </div>

      <AdminSidebar menuOpen={menuOpen} setMenuOpen={setMenuOpen} />

      <div className="mx-auto max-w-screen-lg px-4 pt-5 pb-8">{children}</div>
    </div>
  );
}
