import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { useApp } from "../context/AppContext";
import { BottomNav } from "../components/BottomNav";
import { ArrowLeft, Crown, Medal, Trophy } from "lucide-react";

type Period = "today" | "week" | "month";

const TABS: { id: Period; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "week", label: "This week" },
  { id: "month", label: "This month" },
];

function ordinal(n: number) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
}

export function Leaderboard() {
  const { leaderboard, user, isAuthenticated } = useApp();
  const navigate = useNavigate();
  const [period, setPeriod] = useState<Period>("today");

  useEffect(() => {
    if (!isAuthenticated) {
      navigate("/login");
    } else if (user?.role === "admin") {
      navigate("/admin");
    }
  }, [isAuthenticated, user, navigate]);

  const rows = useMemo(() => {
    const now = new Date();
    const start = new Date(now);
    if (period === "today") start.setHours(0, 0, 0, 0);
    if (period === "week") {
      start.setHours(0, 0, 0, 0);
      start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
    }
    if (period === "month") {
      start.setHours(0, 0, 0, 0);
      start.setDate(1);
    }
    return leaderboard
      .map((entry) => {
        const attempts = entry.attempts.filter(
          (attempt) => attempt.endTime >= start.getTime() && attempt.endTime <= now.getTime(),
        );
        const totalScore = attempts.reduce((sum, attempt) => sum + attempt.score, 0);
        return {
          ...entry,
          totalScore,
          totalTests: attempts.length,
          averageScore: attempts.length ? Math.round(totalScore / attempts.length) : 0,
        };
      })
      .filter((entry) => entry.totalTests > 0)
      .sort((a, b) => b.totalScore - a.totalScore)
      .map((entry, index) => ({ ...entry, rank: index + 1 }));
  }, [leaderboard, period]);

  const activeIndex = TABS.findIndex((t) => t.id === period);
  const currentUserEntry = rows.find((e) => e.userId === user?.id);

  return (
    <div className="min-h-screen bg-white pb-24">
      <style>{`
        @keyframes rowIn {
          from { opacity: 0; transform: translateY(6px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes crownPulse {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.12); }
        }
        .row-in { animation: rowIn 0.35s ease-out both; }
        .crown-pulse { animation: crownPulse 1.8s ease-in-out infinite; }
      `}</style>

      <div className="max-w-screen-sm mx-auto">
        {/* Header */}
        <div className="flex items-center gap-3 px-5 pt-5 pb-4">
          <button
            onClick={() => navigate("/home")}
            className="w-10 h-10 rounded-full bg-[#E9F9F1] flex items-center justify-center"
            aria-label="Go back"
          >
            <ArrowLeft className="w-5 h-5 text-[#3ecf62]" />
          </button>
          <h1 className="text-xl font-bold text-[#1B4D5C]">Leaderboard</h1>
        </div>

        {/* Tabs */}
        <div className="relative bg-[#F5F6F7] px-5">
          <div className="grid grid-cols-3">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setPeriod(tab.id)}
                className={`py-3 text-sm font-semibold transition-colors ${
                  period === tab.id ? "text-[#3ecf62]" : "text-zinc-400"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div
            className="absolute bottom-0 h-[3px] bg-[#3ecf62] rounded-full transition-transform duration-300 ease-out"
            style={{
              width: `${100 / TABS.length}%`,
              transform: `translateX(${activeIndex * 100}%)`,
            }}
          />
        </div>

        {/* Your rank, if present */}
        {currentUserEntry && (
          <div className="mx-5 mt-4 flex items-center justify-between bg-[#F5FBF8] border border-[#DDF7E9] rounded-2xl px-4 py-3">
            <div className="flex items-center gap-3">
              <Trophy className="w-5 h-5 text-[#3ecf62]" />
              <div>
                <p className="text-xs text-zinc-400">Your position</p>
                <p className="font-bold text-[#1B4D5C]">
                  {ordinal(currentUserEntry.rank)}
                </p>
              </div>
            </div>
            <p className="font-bold text-[#3ecf62] text-lg">
              {currentUserEntry.totalScore}
            </p>
          </div>
        )}

        {rows.length === 0 ? (
          <div className="text-center py-16 px-5">
            <div className="w-20 h-20 bg-[#F5F6F7] rounded-full flex items-center justify-center mx-auto mb-4">
              <Trophy className="w-10 h-10 text-zinc-300" />
            </div>
            <h3 className="text-lg font-bold text-[#1B4D5C] mb-2">
              No rankings yet
            </h3>
            <p className="text-zinc-400 text-sm">
              Complete some tests to appear on the leaderboard!
            </p>
          </div>
        ) : (
          <div className="px-5 mt-4">
            {/* Table header */}
            <div className="grid grid-cols-[70px_1fr_100px] pb-3 border-b border-[#EEF0F2]">
              <span className="font-bold text-[#1B4D5C] text-sm">Position</span>
              <span className="font-bold text-[#1B4D5C] text-sm">Fullname</span>
              <span className="font-bold text-[#1B4D5C] text-sm">
                Cumulative Score
              </span>
            </div>

            {/* Rows */}
            {rows.map((entry, i) => {
              const isCurrentUser = entry.userId === user?.id;
              return (
                <div
                  key={`${period}-${entry.id}`}
                  className={`row-in grid grid-cols-[70px_1fr_100px] items-center py-4 border-b border-[#F5F6F7] transition-colors ${
                    isCurrentUser ? "bg-[#F5FBF8]" : ""
                  }`}
                  style={{ animationDelay: `${Math.min(i, 12) * 40}ms` }}
                >
                  <div className="flex items-center gap-1.5">
                    {entry.rank === 1 && (
                      <Crown className="w-4 h-4 text-[#3ecf62] crown-pulse" />
                    )}
                    {entry.rank === 2 && (
                      <Medal className="w-4 h-4 text-zinc-400" />
                    )}
                    {entry.rank === 3 && (
                      <Medal className="w-4 h-4 text-amber-600" />
                    )}
                    <span
                      className={`text-sm ${
                        entry.rank <= 3
                          ? "font-bold text-[#1B4D5C]"
                          : "text-zinc-500"
                      }`}
                    >
                      {ordinal(entry.rank)}
                    </span>
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[#1B4D5C] truncate">
                        {entry.userName}
                      </span>
                      {isCurrentUser && (
                        <span className="shrink-0 text-[10px] font-bold text-[#3ecf62] bg-[#E9F9F1] px-2 py-0.5 rounded-full">
                          You
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-zinc-400 truncate">
                      {entry.department} • {entry.level} Level
                    </p>
                  </div>

                  <span className="font-semibold text-[#1B4D5C]">
                    {entry.totalScore}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <BottomNav />
    </div>
  );
}