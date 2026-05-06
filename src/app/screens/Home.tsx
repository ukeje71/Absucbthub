import React, { useEffect } from "react";
import { useNavigate } from "react-router";
import { useApp } from "../context/AppContext";
import { BottomNav } from "../components/BottomNav";
import { PWAInstallPrompt } from "../components/PWAInstallPrompt";
import {
  Play,
  Bookmark,
  TrendingUp,
  Clock,
  ChevronRight,
  Flame,
  Trophy,
} from "lucide-react";
import { Card } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Progress } from "../components/ui/progress";

export function Home() {
  const { user, sessions, progress, courses, leaderboard, isAuthenticated } =
    useApp();
  const navigate = useNavigate();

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

  // Leaderboard
  const currentUserEntry = leaderboard.find(
    (entry) => entry.userId === user?.id,
  );
  return (
    <div className="min-h-screen bg-zinc-950 pb-24">
      <div className="max-w-screen-sm mx-auto">
        {/* Header */}
        <div className="p-6 pb-4">
          <div className="flex items-start justify-between mb-6">
            <div>
              <h1 className="text-2xl font-bold text-white mb-1">
                Welcome back, {user?.name?.split(" ")[0] || "Student"}!
              </h1>
              <p className="text-zinc-400 text-sm">
                {user?.department} • {user?.level} Level
              </p>
            </div>
            <div className="flex items-center gap-2 bg-zinc-900 border-zinc-800 px-3 py-2  border rounded-sm">
              <Flame className="w-5 h-5 text-primary" />
              {currentUserEntry && (
                <p className="text-white font-bold">{currentUserEntry.rank}</p>
              )}
            </div>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-2 gap-3 mb-6">
            <Card className="bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20 p-4">
              <div className="flex items-center gap-2 mb-2">
                <TrendingUp className="w-4 h-4 text-primary" />
                <span className="text-xs text-zinc-400">Best Score</span>
              </div>
              <p className="text-2xl font-bold text-white">{avgScore}%</p>
            </Card>
            <Card className="bg-gradient-to-br from-secondary/10 to-secondary/5 border-secondary/20 p-4">
              <div className="flex items-center gap-2 mb-2">
                <Clock className="w-4 h-4 text-secondary" />
                <span className="text-xs text-zinc-400">Tests Taken</span>
              </div>
              <p className="text-2xl font-bold text-white">{totalAttempts}</p>
            </Card>
          </div>
        </div>

        {/* Continue Last Session */}
        {activeSessions.length > 0 && (
          <div className="px-6 mb-6">
            <h2 className="text-sm font-semibold text-zinc-400 mb-3 uppercase tracking-wide">
              Continue Practice
            </h2>
            {activeSessions.map((session) => (
              <Card
                key={session.id}
                className="bg-gradient-to-r mb-4 from-primary to-primary/90 border-0 p-4 cursor-pointer hover:from-primary/90 hover:to-primary transition-all"
                onClick={() => navigate(`/cbt/${session.id}`)}
              >
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h3 className="font-semibold text-white mb-1">
                      {session.courseTitle}
                    </h3>
                    <p className="text-primary-foreground text-sm">
                      {session.year} Session
                    </p>
                  </div>
                  <Play className="w-6 h-6 text-white" />
                </div>
                <Progress
                  value={
                    (session.currentQuestion / session.totalQuestions) * 100
                  }
                  className="h-2 bg-primary/30"
                />
                <p className="text-primary-foreground text-xs mt-2">
                  Question {session.currentQuestion + 1} of{" "}
                  {session.totalQuestions}
                </p>
              </Card>
            ))}
          </div>
        )}

        {/* Recently Practiced */}
        {recentCourses.length > 0 && (
          <div className="px-6 mb-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-zinc-400 uppercase tracking-wide">
                Recently Practiced
              </h2>
              <button
                onClick={() => navigate("/library")}
                className="text-primary text-sm font-medium hover:underline"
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
                    className="bg-zinc-900 border-zinc-800 p-4 cursor-pointer hover:border-zinc-700 transition-colors"
                    onClick={() => navigate(`/course/${course.id}`)}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h3 className="font-medium text-white mb-1">
                          {course.code}
                        </h3>
                        <p className="text-zinc-400 text-sm mb-3">
                          {course.title}
                        </p>
                        <div className="flex items-center gap-4 text-xs text-zinc-500">
                          <span>{courseProgress.attemptCount} attempts</span>
                          <span className="text-primary font-medium">
                            {courseProgress.bestScore}% best
                          </span>
                        </div>
                      </div>
                      <ChevronRight className="w-5 h-5 text-zinc-600" />
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>
        )}

        {/* Quick Actions */}
        <div className="px-6 mb-6">
          <h2 className="text-sm font-semibold text-zinc-400 mb-3 uppercase tracking-wide">
            Quick Actions
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <Button
              onClick={() => navigate("/library")}
              className="h-auto flex-col gap-2 py-4 bg-zinc-900 hover:bg-zinc-800 text-white border border-zinc-800 rounded-sm"
            >
              <Play className="w-6 h-6 text-primary" />
              <span className="text-sm">Start Practice</span>
            </Button>
            <Button
              onClick={() => navigate("/leaderboard")}
              className="h-auto flex-col gap-2 py-4 bg-zinc-900 hover:bg-zinc-800 text-white border border-zinc-800 rounded-sm"
            >
              <Trophy className="w-6 h-6 text-secondary" />
              <span className="text-sm">Leaderboard</span>
            </Button>
            <Button
              onClick={() => navigate("/saved")}
              className="h-auto flex-col gap-2 py-4 bg-zinc-900 hover:bg-zinc-800 text-white border border-zinc-800 rounded-sm"
            >
              <Bookmark className="w-6 h-6 text-secondary" />
              <span className="text-sm">Saved Questions</span>
            </Button>
          </div>
        </div>

        {/* Empty State */}
        {recentCourses.length === 0 && (
          <div className="px-6 text-center py-12">
            <div className="w-20 h-20 bg-zinc-900 rounded-full flex items-center justify-center mx-auto mb-4">
              <Play className="w-10 h-10 text-zinc-700" />
            </div>
            <h3 className="text-lg font-semibold text-white mb-2">
              Start Your First Practice
            </h3>
            <p className="text-zinc-400 text-sm mb-6">
              Browse past questions and begin your CBT practice
            </p>
            <Button
              onClick={() => navigate("/library")}
              className="bg-primary hover:bg-primary/90 text-primary-foreground rounded-sm"
            >
              Browse Library
            </Button>
          </div>
        )}
      </div>

      <BottomNav />
      <PWAInstallPrompt />
    </div>
  );
}
