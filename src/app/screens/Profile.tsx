import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { useApp } from "../context/AppContext";
import { BottomNav } from "../components/BottomNav";
import { Header } from "../components/Header";
import {
  User,
  Bell,
  AlertCircle,
  KeyRound,
  Power,
  ChevronRight,
  Settings,
  Copy,
  Check,
} from "lucide-react";

export function Profile() {
  const { user, logout, isAuthenticated } = useApp();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isAuthenticated) {
      navigate("/login");
    }
  }, [isAuthenticated, navigate]);

  const [copied, setCopied] = useState(false);
  const [confirmingLogout, setConfirmingLogout] = useState(false);

  const handleCopyId = async () => {
    if (!user?.id) return;
    try {
      await navigator.clipboard.writeText(user.id);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard API unavailable — fail silently, nothing to recover
    }
  };

  const handleLogout = () => {
    if (!confirmingLogout) {
      setConfirmingLogout(true);
      setTimeout(() => setConfirmingLogout(false), 2500);
      return;
    }
    logout();
    navigate("/login");
  };

  return (
    <div className="min-h-screen bg-white pb-24">
      <style>{`
        @keyframes rowIn {
          from { opacity: 0; transform: translateY(6px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes blobDrift {
          0%, 100% { transform: translate(0, 0) scale(1); }
          50% { transform: translate(-4px, 4px) scale(1.05); }
        }
        .row-in { animation: rowIn 0.35s ease-out both; }
        .blob-drift { animation: blobDrift 6s ease-in-out infinite; }
      `}</style>

      <Header />

      <div className="max-w-screen-sm mx-auto px-5">
        <h1 className="text-2xl font-bold text-[#1B4D5C] pt-2 pb-4">
          My Account
        </h1>

        {/* User ID card */}
        <div className="relative overflow-hidden rounded-2xl bg-[#3ecf62] p-5 mb-6">
          <div className="blob-drift absolute -right-6 -top-8 w-32 h-32 rounded-full bg-white/10" />
          <div className="blob-drift absolute right-8 bottom-0 w-20 h-20 rounded-full bg-white/10" />

          <button
            className="absolute top-4 right-4 text-white/90 transition-transform duration-300 hover:rotate-45"
            aria-label="Settings"
          >
            <Settings className="w-6 h-6" />
          </button>

          <button
            onClick={handleCopyId}
            className="relative z-10 text-left"
            aria-label="Copy user ID"
          >
            <p className="text-white/80 text-sm">User ID</p>
            <div className="flex items-center gap-2 mt-1">
              <p className="text-white font-bold text-lg tracking-wide">
                {user?.id ? user.id.slice(0, 14).toUpperCase() : "—"}
              </p>
              {copied ? (
                <Check className="w-4 h-4 text-white" />
              ) : (
                <Copy className="w-4 h-4 text-white/70" />
              )}
            </div>
          </button>
        </div>

        {/* Account rows */}
        <div className="space-y-3">
          <AccountRow
            icon={User}
            label="My Profile"
            delay={0}
            onClick={() => navigate("/profile/details")}
          />
          <AccountRow
            icon={Bell}
            label="Notifications"
            delay={40}
            onClick={() => navigate("/notifications")}
          />
          <AccountRow
            icon={AlertCircle}
            label="About us"
            delay={80}
            onClick={() => navigate("/about")}
          />
          <AccountRow
            icon={KeyRound}
            label="Change Password"
            delay={120}
            onClick={() => navigate("/profile/change-password")}
          />

          <button
            onClick={handleLogout}
            style={{ animationDelay: "160ms" }}
            className={`row-in w-full flex items-center justify-between px-4 py-4 rounded-2xl border transition-colors ${
              confirmingLogout
                ? "border-red-300 bg-red-50"
                : "border-[#EEF0F2]"
            }`}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center">
                <Power className="w-5 h-5 text-red-500" />
              </div>
              <p className="font-bold text-red-500">
                {confirmingLogout ? "Tap again to confirm" : "Log out"}
              </p>
            </div>
            <ChevronRight className="w-5 h-5 text-red-400" />
          </button>
        </div>

        <p className="text-center text-zinc-400 text-xs mt-6">
          ABSU Past Questions v1.0.0
        </p>
      </div>

      <BottomNav />
    </div>
  );
}

function AccountRow({
  icon: Icon,
  label,
  onClick,
  delay = 0,
}: {
  icon: React.ElementType;
  label: string;
  onClick: () => void;
  delay?: number;
}) {
  return (
    <button
      onClick={onClick}
      style={{ animationDelay: `${delay}ms` }}
      className="row-in w-full flex items-center justify-between px-4 py-4 rounded-2xl border border-[#EEF0F2] hover:border-[#3ecf62] transition-colors"
    >
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-full bg-[#E9F9F1] flex items-center justify-center">
          <Icon className="w-5 h-5 text-[#3ecf62]" />
        </div>
        <p className="font-bold text-[#1B4D5C]">{label}</p>
      </div>
      <ChevronRight className="w-5 h-5 text-[#3ecf62]" />
    </button>
  );
}