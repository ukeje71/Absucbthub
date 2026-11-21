import React, { useState } from "react";
import { useNavigate } from "react-router";
import {
  X,
  Home,
  // BookOpen,
  RotateCcw,
  BarChart2,
  Trophy,
  Wallet,
  MessageCircle,
  LogOut,
  User,
  PhoneIcon,
} from "lucide-react";
import { useApp } from "../context/AppContext";
import { appConfig } from "../../config/appConfig";

// Adjust these paths to match your actual routes
const MENU_ITEMS = [
  { label: "Home", icon: Home, path: "/home" },
  // { label: "Recommended Novels", icon: BookOpen, path: "/novels" },
  { label: "Practice History", icon: RotateCcw, path: "/history" },
  { label: "Performance Analysis", icon: BarChart2, path: "/analysis" },
  { label: "Leaderboard", icon: Trophy, path: "/leaderboard" },
  { label: "Activation", icon: Wallet, path: "/activation" },
];

export function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user, logout } = useApp();
  const navigate = useNavigate();
  const whatsappUrl = "https://wa.me/2347076354937";

  const go = (path: string) => {
    setMenuOpen(false);
    navigate(path);
  };

  return (
    <>
      {/* Top bar */}
      <div className="flex items-center justify-between px-5 pt-5 pb-2 sticky top-0 bg-white z-30">
        {/* Custom div-based hamburger */}
        <div className="flex min-w-0 items-center gap-2">
          <button
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
            className="flex h-9 w-9 shrink-0 flex-col items-center justify-center gap-[5px]"
          >
            <div
              className={`h-[2.5px] bg-[#3ecf62] rounded-full transition-all duration-300 ${
                menuOpen ? "w-6 rotate-45 translate-y-[7px]" : "w-6"
              }`}
            />
            <div
              className={`h-[2.5px] bg-[#3ecf62] rounded-full transition-all duration-300 ${
                menuOpen ? "w-0 opacity-0" : "w-6 opacity-100"
              }`}
            />
            <div
              className={`h-[2.5px] bg-[#3ecf62] rounded-full transition-all duration-300 ${
                menuOpen
                  ? "w-6 -rotate-45 -translate-y-[7px]"
                  : "w-4 self-start ml-[6px]"
              }`}
            />
          </button>
          <span className="truncate text-sm font-extrabold text-[#1B4D5C] sm:text-base">
            {appConfig.name}
          </span>
        </div>

        <button
          onClick={() =>
            window.open(whatsappUrl, "_blank", "noopener,noreferrer")
          }
          className="flex items-center gap-2 text-[#1B4D5C] text-sm font-bold"
          aria-label="Chat with us on WhatsApp"
        >
          <span className="text-sm">Chat with us</span>
          <div className="bg-[#3ecf62] p-1 rounded-full">
            <PhoneIcon className="w-4 h-4 text-white fill-white border-0" />
          </div>
        </button>

        <button
          onClick={() => navigate("/profile")}
          className="w-9 h-9 rounded-full bg-[#E9F9F1] flex items-center justify-center"
          aria-label="Profile"
        >
          <User className="w-5 h-5 text-[#3ecf62]" />
        </button>
      </div>

      {/* Glassmorphism backdrop */}
      <div
        onClick={() => setMenuOpen(false)}
        className={`fixed inset-0 z-40 transition-opacity duration-300 ${
          menuOpen
            ? "opacity-100 pointer-events-auto"
            : "opacity-0 pointer-events-none"
        }`}
        style={{
          backdropFilter: "blur(10px)",
          WebkitBackdropFilter: "blur(10px)",
          background: "rgba(10, 20, 16, 0.35)",
        }}
      />

      {/* Slide-in drawer */}
      <div
        className={`fixed top-0 left-0 h-full w-[280px] max-w-[80%] bg-white z-50 shadow-2xl transition-transform duration-300 ease-out ${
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
          <h2 className="font-bold text-[#1B4D5C]">{user?.name || "Guest"}</h2>
          <button
            onClick={() => go("/profile")}
            className="text-[#3ecf62] text-sm font-semibold mt-1"
          >
            Edit Profile
          </button>
        </div>

        <nav className="py-3">
          {MENU_ITEMS.map(({ label, icon: Icon, path }) => (
            <button
              key={label}
              onClick={() => go(path)}
              className="w-full flex items-center gap-4 px-6 py-3.5 text-[#1B4D5C] hover:bg-[#F5F6F7] transition-colors"
            >
              <Icon className="w-5 h-5 text-[#3ecf62]" />
              <span className="text-[15px] font-medium">{label}</span>
            </button>
          ))}
          <button
            onClick={() => {
              setMenuOpen(false);
              window.open(whatsappUrl, "_blank", "noopener,noreferrer");
            }}
            className="w-full flex items-center gap-4 px-6 py-3.5 text-[#1B4D5C] hover:bg-[#F5F6F7] transition-colors"
          >
            <MessageCircle className="w-5 h-5 text-[#3ecf62]" />
            <span className="text-[15px] font-medium">Chat with us</span>
          </button>
          <button
            onClick={async () => {
              setMenuOpen(false);
              await logout();
              navigate("/login", { replace: true });
            }}
            className="w-full flex items-center gap-4 px-6 py-3.5 text-[#1B4D5C] hover:bg-[#F5F6F7] transition-colors"
          >
            <LogOut className="w-5 h-5 text-[#3ecf62]" />
            <span className="text-[15px] font-medium">Log out</span>
          </button>
        </nav>
      </div>
    </>
  );
}
