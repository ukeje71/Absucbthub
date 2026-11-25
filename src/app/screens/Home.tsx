import React ,{useEffect} from "react";
import { useNavigate } from "react-router";
import { useApp } from "../context/AppContext";
import { BottomNav } from "../components/BottomNav";
import { Header } from "../components/Header";
import {
  Play,
  Bookmark,
  TrendingUp,
  Clock,
  ChevronRight,
  Trophy,
  BookOpenIcon,
  Calculator,
  Code2,
  Scale,
  Landmark,
  Briefcase,
  HeartPulse,
} from "lucide-react";
import { Card } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Progress } from "../components/ui/progress";

// Shown in place of "Recently Practiced" until the student has an attempt logged.
// Swap the path for wherever course selection filtered by department lives.
const DEPARTMENTS = [
  { name: "Accounting", subtitle: "Financial & Cost Accounting", icon: Calculator, path: "/library?dept=accounting" },
  { name: "Computer Science", subtitle: "Programming & Systems", icon: Code2, path: "/library?dept=computer-science" },
  { name: "Law", subtitle: "Common & Statutory Law", icon: Scale, path: "/library?dept=law" },
  { name: "Business Administration", subtitle: "Management & Marketing", icon: Briefcase, path: "/library?dept=business-admin" },
  { name: "Political Science", subtitle: "Government & Public Policy", icon: Landmark, path: "/library?dept=political-science" },
  { name: "Nursing Science", subtitle: "Anatomy & Patient Care", icon: HeartPulse, path: "/library?dept=nursing" },
];

export function Home() {
  const {
    user,
    sessions,
    progress,
    courses,
    leaderboard,
    departments,
    isAuthenticated,
  } = useApp();
  const navigate = useNavigate();
  const departmentLabel =
    departments.find((department) => department.id === user?.department)?.name ||
    user?.department ||
    "Department not set";
  const levelLabel = user?.level
    ? `${user.level.replace(/\s+Level$/i, "")} Level`
    : "Level not set";

    useEffect(() => {
    if (!isAuthenticated) {
      navigate("/login");
    } else if (user?.role === "admin") {
      navigate("/admin");
    }
  }, [isAuthenticated, user, navigate]);

  const activeSessions = sessions.filter((s) => !s.endTime);
  const recentCourses = Object.keys(progress)
    .sort(
      (a, b) => (progress[b].lastAttempt || 0) - (progress[a].lastAttempt || 0),
    )
    .slice(0, 3)
    .map((courseId) => courses.find((c) => c.id === courseId))
    .filter(Boolean);

  const totalAttempts = Object.values(progress).reduce(
    (sum, p) => sum + p.attemptCount,
    0,
  );
  const avgScore =
    Object.values(progress).length > 0
      ? Math.round(
          Object.values(progress).reduce((sum, p) => sum + p.bestScore, 0) /
            Object.values(progress).length,
        )
      : 0;

  const currentUserEntry = leaderboard.find(
    (entry) => entry.userId === user?.id,
  );

  return (
    <div className="min-h-screen bg-white pb-24">
      <Header />

      <div className="max-w-screen-sm mx-auto">
        {/* Greeting */}
        <div className="px-5 pt-2 pb-4">
          <h1 className="text-sm font-bold text-[#1B4D5C]">
            Welcome back, {user?.name?.split(" ")[0] || "Student"}!
          </h1>
          <p className="text-zinc-400 text-sm mt-1">
            {departmentLabel} • {levelLabel}
          </p>
        </div>

        {/* Stats Cards — horizontal scroll contained to this section only */}
        <div className="mb-6 p-4">
          <div
            className="flex gap-3 overflow-x-auto px-5 pb-1  snap-x snap-mandatory [&::-webkit-scrollbar]:hidden"
            style={{ scrollbarWidth: "none" }}
          >
            <Card className="relative overflow-hidden shrink-0 snap-start min-w-[200px] bg-[#3ecf62] p-4 rounded-sm  border-0 text-white">
              <svg
                className="absolute -right-5 -top-6 opacity-15"
                width="90"
                height="90"
                viewBox="0 0 90 90"
                fill="none"
              >
                <circle cx="45" cy="45" r="45" fill="white" />
              </svg>
              <div className="relative flex items-center gap-2 mb-3">
                <BookOpenIcon className="w-4 h-4" />
                <span className="text-xs">Exams Practiced</span>
              </div>
              <p className="relative text-xl font-bold">{totalAttempts}</p>
            </Card>

            <Card className="relative overflow-hidden shrink-0 snap-start min-w-[200px] bg-[#3ecf62] p-4 rounded-sm border-0 text-white">
              <svg
                className="absolute -right-5 -top-6 opacity-15"
                width="90"
                height="90"
                viewBox="0 0 90 90"
                fill="none"
              >
                <circle cx="45" cy="45" r="45" fill="white" />
              </svg>
              <div className="relative flex items-center gap-2 mb-3">
                <TrendingUp className="w-4 h-4" />
                <span className="text-xs">Best Score</span>
              </div>
              <p className="relative text-xl font-bold">{avgScore}%</p>
            </Card>

            <Card className="relative overflow-hidden shrink-0 snap-start min-w-[200px] bg-[#3ecf62] p-4 rounded-sm border-0 text-white">
              <svg
                className="absolute -right-5 -top-6 opacity-15"
                width="90"
                height="90"
                viewBox="0 0 90 90"
                fill="none"
              >
                <circle cx="45" cy="45" r="45" fill="white" />
              </svg>
              <div className="relative flex items-center gap-2 mb-3">
                <Clock className="w-4 h-4" />
                <span className="text-xs">Exams Taken</span>
              </div>
              <p className="relative text-xl font-bold">{totalAttempts}</p>
            </Card>
          </div>
        </div>

        {/* Continue Last Session */}
        {activeSessions.length > 0 && (
          <div className="px-5 mb-6">
            <h2 className="text-sm font-bold text-[#1B4D5C] mb-3 uppercase tracking-wide">
              Continue Practice
            </h2>
            {activeSessions.map((session) => (
              <Card
                key={session.id}
                className="bg-[#3ecf62] mb-4 border-0 p-4 rounded-sm cursor-pointer"
                onClick={() => navigate(`/cbt/${session.id}`)}
              >
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h3 className="font-semibold text-white mb-1">
                      {session.courseTitle}
                    </h3>
                    <p className="text-white/90 text-sm">
                      {session.year} Session
                    </p>
                  </div>
                  <Play className="w-6 h-6 text-white" />
                </div>
                <Progress
                  value={
                    (session.currentQuestion / session.totalQuestions) * 100
                  }
                  className="h-2 bg-white/30"
                />
                <p className="text-white/90 text-xs mt-2">
                  Question {session.currentQuestion + 1} of{" "}
                  {session.totalQuestions}
                </p>
              </Card>
            ))}
          </div>
        )}

        {/* Recently Practiced — only when there's history */}
        {recentCourses.length > 0 ? (
          <div className="px-5 mb-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-[#1B4D5C] uppercase tracking-wide">
                Recently Practiced
              </h2>
              <button
                onClick={() => navigate("/library")}
                className="text-[#3ecf62] text-sm font-semibold"
              >
                View all
              </button>
            </div>
            <div className="space-y-3">
              {recentCourses.map((course) => {
                if (!course) return null;
                const courseProgress = progress[course.id];
                return (
                  <Card
                    key={course.id}
                    className="border border-[#EEF0F2] p-4 rounded-sm cursor-pointer hover:border-[#3ecf62] transition-colors"
                    onClick={() => navigate(`/course/${course.id}`)}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h3 className="font-bold text-[#1B4D5C] mb-1">
                          {course.code}
                        </h3>
                        <p className="text-zinc-400 text-sm mb-3">
                          {course.title}
                        </p>
                        <div className="flex items-center gap-4 text-xs text-zinc-400">
                          <span>{courseProgress.attemptCount} attempts</span>
                          <span className="text-[#3ecf62] font-semibold">
                            {courseProgress.bestScore}% best
                          </span>
                        </div>
                      </div>
                      <ChevronRight className="w-5 h-5 text-zinc-300" />
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>
        ) : (
          /* No practice history yet — show department list to browse instead */
          <div className="px-5 mb-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-[#1B4D5C] uppercase tracking-wide">
                Browse Departments
              </h2>
              <button
                onClick={() => navigate("/library")}
                className="text-[#3ecf62] text-sm font-semibold"
              >
                See more
              </button>
            </div>
            <div className="space-y-3">
              {DEPARTMENTS.map(({ name, subtitle, icon: Icon, path }) => (
                <Card
                  key={name}
                  className="border border-[#EEF0F2] p-4 rounded-sm cursor-pointer hover:border-[#3ecf62] transition-colors"
                  onClick={() => navigate(path)}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-sm bg-[#E9F9F1] flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5 text-[#3ecf62]" />
                    </div>
                    <div className="flex-1">
                      <h3 className="font-bold text-[#1B4D5C] text-sm">
                        {name}
                      </h3>
                      <p className="text-zinc-400 text-xs">{subtitle}</p>
                    </div>
                    <ChevronRight className="w-5 h-5 text-zinc-300" />
                  </div>
                </Card>
              ))}
            </div>
          </div>
        )}

        {/* Quick Actions */}
        <div className="px-5 mb-6">
          <h2 className="text-sm font-bold text-[#1B4D5C] mb-3 uppercase tracking-wide">
            Quick Actions
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <Button
              onClick={() => navigate("/library")}
              className="h-auto flex-col gap-2 py-4 bg-[#F5F6F7] hover:bg-[#EDEFF1] text-[#1B4D5C] border border-[#EEF0F2] rounded-sm"
            >
              <Play className="w-6 h-6 text-[#3ecf62]" />
              <span className="text-sm font-semibold">Start Practice</span>
            </Button>
            <Button
              onClick={() => navigate("/leaderboard")}
              className="h-auto flex-col gap-2 py-4 bg-[#F5F6F7] hover:bg-[#EDEFF1] text-[#1B4D5C] border border-[#EEF0F2] rounded-sm"
            >
              <Trophy className="w-6 h-6 text-[#3ecf62]" />
              <span className="text-sm font-semibold">Leaderboard</span>
            </Button>
            <Button
              onClick={() => navigate("/saved")}
              className="h-auto flex-col gap-2 py-4 bg-[#F5F6F7] hover:bg-[#EDEFF1] text-[#1B4D5C] border border-[#EEF0F2] rounded-sm col-span-2"
            >
              <Bookmark className="w-6 h-6 text-[#3ecf62]" />
              <span className="text-sm font-semibold">Saved Questions</span>
            </Button>
          </div>
        </div>
      </div>

      <BottomNav />
    </div>
  );
}