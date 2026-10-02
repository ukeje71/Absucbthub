import React, { useEffect, useMemo } from "react";
import { useNavigate } from "react-router";
import { useApp } from "../context/AppContext";
import { BottomNav } from "../components/BottomNav";
import { Header } from "../components/Header";
import {
  Flame,
  Target,
  Trophy,
  ChevronRight,
  Download,
  Check,
} from "lucide-react";

export function Saved() {
  const {
    user,
    courses,
    departments,
    progress,
    sessions,
    downloadedCourses,
    toggleDownload,
    isAuthenticated,
  } = useApp();
  const navigate = useNavigate();

  // useEffect(() => {
  //   if (!isAuthenticated) {
  //     navigate("/login");
  //   } else if (user?.role === "admin") {
  //     navigate("/admin");
  //   }
  // }, [isAuthenticated, user, navigate]);

  const allCourses = courses;

  const totalAttempts = Object.values(progress).reduce(
    (sum, p) => sum + p.attemptCount,
    0,
  );
  const avgScore = useMemo(() => {
    const scores = Object.values(progress).map((p) => p.bestScore);
    return scores.length > 0
      ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
      : 0;
  }, [progress]);

  // Streak = consecutive calendar days (ending today or yesterday) with at
  // least one completed session.
  const streakDays = useMemo(() => {
    const completedDays = new Set(
      sessions
        .filter((s) => s.endTime && s.score !== undefined)
        .map((s) => new Date(s.endTime!).toDateString()),
    );
    if (completedDays.size === 0) return 0;

    let streak = 0;
    const cursor = new Date();
    // allow today to be "not yet practiced" without breaking the streak
    if (!completedDays.has(cursor.toDateString())) {
      cursor.setDate(cursor.getDate() - 1);
    }
    while (completedDays.has(cursor.toDateString())) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
    return streak;
  }, [sessions]);

  return (
    <div className="min-h-screen bg-white pb-24">
      <style>{`
        @keyframes floatY {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-8px); }
        }
        @keyframes floatSparkle {
          0%, 100% { transform: translateY(0px) scale(1); opacity: 0.9; }
          50% { transform: translateY(-5px) scale(1.15); opacity: 1; }
        }
        .float-illustration { animation: floatY 3.5s ease-in-out infinite; }
        .float-sparkle-1 { animation: floatSparkle 2.2s ease-in-out infinite; }
        .float-sparkle-2 { animation: floatSparkle 2.6s ease-in-out infinite 0.4s; }
        .float-sparkle-3 { animation: floatSparkle 2s ease-in-out infinite 0.8s; }
      `}</style>

      <Header />

      <div className="max-w-screen-sm mx-auto">
        {/* Motivational hero */}
        <div className="px-5 pt-2 pb-6">
          <div className="relative bg-[#F5FBF8] border border-[#DDF7E9] rounded-2xl p-5 overflow-hidden">
            <div className="relative z-10 max-w-[65%]">
              <h1 className="text-lg font-bold text-[#1B4D5C] mb-1">
                {streakDays > 0
                  ? `${streakDays}-day streak! Keep it going 🔥`
                  : "Ready to build a streak?"}
              </h1>
              <p className="text-zinc-500 text-sm">
                {totalAttempts > 0
                  ? `You've practiced ${totalAttempts} time${totalAttempts === 1 ? "" : "s"} — every rep counts.`
                  : "Practice one course today to get started."}
              </p>
            </div>

            {/* Floating illustration */}
            <svg
              viewBox="0 0 120 120"
              className="absolute -right-3 -bottom-3 w-28 h-28 float-illustration"
            >
              <circle cx="60" cy="60" r="50" fill="#3ecf62" opacity="0.12" />
              <rect
                x="34"
                y="55"
                width="52"
                height="32"
                rx="3"
                fill="#3ecf62"
              />
              <rect
                x="34"
                y="55"
                width="52"
                height="8"
                rx="3"
                fill="#1B4D5C"
                opacity="0.15"
              />
              <rect
                x="40"
                y="66"
                width="18"
                height="3"
                rx="1.5"
                fill="white"
                opacity="0.8"
              />
              <rect
                x="40"
                y="72"
                width="30"
                height="3"
                rx="1.5"
                fill="white"
                opacity="0.6"
              />
              <rect
                x="40"
                y="78"
                width="24"
                height="3"
                rx="1.5"
                fill="white"
                opacity="0.6"
              />
              <circle
                cx="90"
                cy="40"
                r="5"
                fill="#3ecf62"
                className="float-sparkle-1"
              />
              <circle
                cx="30"
                cy="35"
                r="3.5"
                fill="#3ecf62"
                className="float-sparkle-2"
              />
              <circle
                cx="70"
                cy="28"
                r="3"
                fill="#3ecf62"
                className="float-sparkle-3"
              />
            </svg>
          </div>

          {/* Stat chips */}
          <div className="grid grid-cols-3 gap-3 mt-4">
            <StatChip icon={Flame} label="Streak" value={`${streakDays}d`} />
            <StatChip
              icon={Target}
              label="Attempts"
              value={`${totalAttempts}`}
            />
            <StatChip icon={Trophy} label="Avg Score" value={`${avgScore}%`} />
          </div>
        </div>

        {/* Courses */}
        <div className="px-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-[#1B4D5C] uppercase tracking-wide">
              All Courses
            </h2>
            <button
              onClick={() => navigate("/library")}
              className="text-[#3ecf62] text-sm font-semibold"
            >
              Browse all
            </button>
          </div>

          {allCourses.length === 0 ? (
            <div className="text-center py-16 border border-dashed border-[#EEF0F2] rounded-2xl">
              <div className="w-16 h-16 bg-[#E9F9F1] rounded-full flex items-center justify-center mx-auto mb-4">
                <Target className="w-8 h-8 text-[#3ecf62]" />
              </div>
              <h3 className="text-lg font-bold text-[#1B4D5C] mb-2">
                No courses here yet
              </h3>
              <p className="text-zinc-400 text-sm mb-6 px-6">
                No courses are available yet. Browse the library to find
                something to practice.
              </p>
              <button
                onClick={() => navigate("/library")}
                className="bg-[#3ecf62] hover:bg-[#33bb7d] text-white rounded-full px-6 h-11 font-semibold"
              >
                Browse Library
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {allCourses.map((course) => {
                const courseProgress = progress[course.id];
                const isDownloaded = downloadedCourses.includes(course.id);
                return (
                  <div
                    key={course.id}
                    onClick={() => navigate(`/course/${course.id}`)}
                    className="flex items-center gap-3 p-4 rounded-2xl border border-[#EEF0F2] cursor-pointer hover:border-[#3ecf62] transition-colors"
                  >
                    <div className="w-11 h-11 rounded-full bg-[#E9F9F1] flex items-center justify-center shrink-0">
                      <span className="text-xs font-bold text-[#3ecf62]">
                        {course.code.slice(0, 2)}
                      </span>
                    </div>

                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-[#1B4D5C] truncate">
                        {course.code}
                      </h3>
                      <p className="text-zinc-400 text-sm truncate">
                        {courseProgress
                          ? `${courseProgress.attemptCount} attempts • ${courseProgress.bestScore}% best`
                          : course.title}
                      </p>
                    </div>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleDownload(course.id);
                      }}
                      className="shrink-0 p-2"
                      aria-label={
                        isDownloaded ? "Downloaded" : "Download for offline"
                      }
                    >
                      {isDownloaded ? (
                        <Check className="w-5 h-5 text-[#3ecf62]" />
                      ) : (
                        <Download className="w-5 h-5 text-zinc-300" />
                      )}
                    </button>

                    <ChevronRight className="w-5 h-5 text-zinc-300 shrink-0" />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <BottomNav />
    </div>
  );
}

function StatChip({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
}) {
  return (
    <div className="border border-[#EEF0F2] rounded-2xl p-3 text-center">
      <Icon className="w-4 h-4 text-[#3ecf62] mx-auto mb-1" />
      <p className="font-bold text-[#1B4D5C] text-sm">{value}</p>
      <p className="text-zinc-400 text-[11px]">{label}</p>
    </div>
  );
}
