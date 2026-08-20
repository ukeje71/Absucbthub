import React from "react";
import { useNavigate } from "react-router";
import { ArrowLeft } from "lucide-react";

export function Notifications() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-[#F7F8F8]">
      <style>{`
        @keyframes floatBob {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-10px); }
        }
        @keyframes shrugWave {
          0%, 100% { transform: rotate(0deg); }
          25% { transform: rotate(-8deg); }
          75% { transform: rotate(8deg); }
        }
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .illustration-float { animation: floatBob 3s ease-in-out infinite; }
        .arm-wave {
          transform-origin: 60% 20%;
          animation: shrugWave 2.4s ease-in-out infinite;
        }
        .fade-up { animation: fadeUp 0.5s ease-out both; }
      `}</style>

      <div className="max-w-screen-sm mx-auto">
        <div className="flex items-center gap-3 px-5 pt-5 pb-2 bg-white">
          <button
            onClick={() => navigate(-1)}
            className="w-10 h-10 rounded-full bg-[#E9F9F1] flex items-center justify-center"
            aria-label="Go back"
          >
            <ArrowLeft className="w-5 h-5 text-[#3ecf62]" />
          </button>
          <h1 className="text-xl font-bold text-[#1B4D5C]">Notifications</h1>
        </div>

        <div className="flex flex-col items-center justify-center px-10 pt-32">
          <svg
            viewBox="0 0 160 160"
            className="illustration-float w-40 h-40 mb-8"
          >
            {/* head */}
            <circle cx="80" cy="55" r="22" fill="#E4E7E9" />
            {/* hair */}
            <path d="M58 48 Q80 24 102 48 L102 40 Q80 30 58 40 Z" fill="#D6DADC" />
            {/* face features */}
            <circle cx="72" cy="55" r="2.2" fill="#B7BCBF" />
            <circle cx="88" cy="55" r="2.2" fill="#B7BCBF" />
            <path
              d="M72 64 Q80 70 88 64"
              stroke="#B7BCBF"
              strokeWidth="2.2"
              fill="none"
              strokeLinecap="round"
            />
            {/* body */}
            <path
              d="M50 130 L54 90 Q80 78 106 90 L110 130 Z"
              fill="#D6DADC"
            />
            {/* left arm raised (shrug) */}
            <g className="arm-wave">
              <path
                d="M56 92 Q34 96 28 112 Q26 118 32 120 Q38 122 40 116 Q44 104 60 98 Z"
                fill="#D6DADC"
              />
              <circle cx="28" cy="115" r="7" fill="#E4E7E9" />
            </g>
            {/* right arm raised (shrug, mirrored) */}
            <g className="arm-wave" style={{ animationDelay: "0.3s" }}>
              <path
                d="M104 92 Q126 96 132 112 Q134 118 128 120 Q122 122 120 116 Q116 104 100 98 Z"
                fill="#D6DADC"
              />
              <circle cx="132" cy="115" r="7" fill="#E4E7E9" />
            </g>
          </svg>

          <h2
            className="fade-up text-lg font-bold text-[#1B4D5C] text-center"
            style={{ animationDelay: "100ms" }}
          >
            No notifications yet
          </h2>
          <p
            className="fade-up text-zinc-400 text-sm text-center mt-2 max-w-[280px]"
            style={{ animationDelay: "180ms" }}
          >
            Make sure push notifications are enabled in your device settings
            so you don't miss updates.
          </p>
        </div>
      </div>
    </div>
  );
}