import React from "react";
import { useEffect } from "react";
import { useNavigate } from "react-router";
import { useApp } from "../context/AppContext";

function Logo({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 140 130"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect x="5" y="5" width="130" height="90" rx="10" fill="#1B4D5C" />
      <rect x="15" y="15" width="110" height="70" rx="4" fill="#ffffff" />

      <rect x="25" y="27" width="60" height="6" rx="3" fill="#3ECF8E" />
      <rect x="25" y="40" width="90" height="6" rx="3" fill="#D1D5DB" />
      <rect x="25" y="53" width="70" height="6" rx="3" fill="#D1D5DB" />

      <circle cx="103" cy="65" r="8" fill="#3ECF8E" />
      <path
        d="M99 65 L102 68 L108 61"
        stroke="#ffffff"
        strokeWidth="2.5"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      <rect x="60" y="95" width="20" height="16" fill="#1B4D5C" />
      <rect x="40" y="111" width="60" height="8" rx="4" fill="#1B4D5C" />
    </svg>
  );
}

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
    <div className="min-h-screen bg-white flex flex-col items-center justify-center relative overflow-hidden">
      <div className="flex flex-col items-center gap-3 z-10">
        <Logo className="w-24 h-24" />
        <div className="flex items-center gap-1">
          <span className="text-4xl font-extrabold text-[#1B4D5C]">
            Campus<span className="text-[#3ecf62]">CBT</span>
          </span>
        </div>
        <p className="text-sm text-zinc-500 mt-1">
          Examination Success Guaranteed
        </p>
      </div>

      <div className="absolute bottom-0 right-0 w-72 h-72 pointer-events-none">
        <div className="absolute bottom-0 right-0 w-56 h-56 bg-[#C9EFE0] rounded-tl-[120px] rounded-br-[40px]" />
        <div className="absolute bottom-0 right-0 w-40 h-64 bg-[#D9DEE3] rounded-tl-[100px] translate-x-6" />
      </div>
    </div>
  );
}
