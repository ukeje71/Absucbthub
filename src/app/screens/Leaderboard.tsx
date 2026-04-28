import React, { useEffect } from "react";
import { useNavigate } from "react-router";
import { useApp } from "../context/AppContext";
import { BottomNav } from "../components/BottomNav";
import {
  Trophy,
  Medal,
  Crown,
  TrendingUp,
  Target,
  ChevronLeft,
} from "lucide-react";
import { Card } from "../components/ui/card";
import { Badge } from "../components/ui/badge";

export function Leaderboard() {
  const { leaderboard, user, isAuthenticated } = useApp();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isAuthenticated) {
      navigate("/login");
    } else if (user?.role === "admin") {
      navigate("/admin");
    }
  }, [isAuthenticated, user, navigate]);

  useEffect(() => {
    if (!isAuthenticated) {
      navigate("/login");
    }
  }, [isAuthenticated, navigate]);

  const getRankIcon = (rank: number) => {
    if (rank === 1) return <Crown />;
    if (rank === 2) return <Medal />;
    if (rank === 3) return <Medal />;
    return <span className="text-zinc-500 font-bold text-sm">#{rank}</span>;
  };

  const getRankBadgeColor = (rank: number) => {
    if (rank === 1)
      return "bg-gradient-to-r from-yellow-500 to-yellow-600 text-white border-0";
    if (rank === 2)
      return "bg-gradient-to-r from-gray-400 to-gray-500 text-white border-0";
    if (rank === 3)
      return "bg-gradient-to-r from-amber-600 to-amber-700 text-white border-0";
    return "bg-zinc-800 border-zinc-700 text-zinc-300";
  };

  const topThree = leaderboard.slice(0, 3);
  const others = leaderboard.slice(3);
  const currentUserEntry = leaderboard.find(
    (entry) => entry.userId === user?.id,
  );

  return (
    <div className="min-h-screen bg-zinc-950 pb-24">
      <div className="max-w-screen-sm mx-auto">
        {/* Header */}
        <div className="sticky top-0 z-10 bg-zinc-950/80 backdrop-blur-xl border-b border-zinc-800/50">
          <div className="flex items-center gap-3 p-4">
            <button
              onClick={() => navigate("/home")}
              className="w-10 h-10 rounded-sm bg-zinc-900 flex items-center justify-center hover:bg-zinc-800 transition-colors"
            >
              <ChevronLeft className="w-5 h-5 text-white" />
            </button>
            <div className="flex-1">
              <h1 className="text-xl font-bold text-white">Leaderboard</h1>
              <p className="text-sm text-zinc-400">Top performers this month</p>
            </div>
            <Trophy className="w-6 h-6 text-emerald-400" />
          </div>
        </div>

        <div className="p-6">
          {/* Current User Stats */}
          {currentUserEntry && (
            <Card className="bg-gradient-to-br from-emerald-500/10 to-emerald-600/5 border-emerald-500/20 p-5 mb-6">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-sm bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center">
                    <Trophy className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <p className="text-xs text-emerald-400 font-medium uppercase tracking-wide">
                      Your Rank
                    </p>
                    <p className="text-2xl font-bold text-white">
                      #{currentUserEntry.rank}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-xs text-zinc-400 mb-1">Average Score</p>
                  <p className="text-2xl font-bold text-emerald-400">
                    {currentUserEntry.averageScore}%
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 pt-3 border-t border-emerald-500/20">
                <div className="text-center">
                  <p className="text-xs text-zinc-400 mb-1">Total Tests</p>
                  <p className="text-lg font-bold text-white">
                    {currentUserEntry.totalTests}
                  </p>
                </div>
                <div className="text-center">
                  <p className="text-xs text-zinc-400 mb-1">Total Score</p>
                  <p className="text-lg font-bold text-white">
                    {currentUserEntry.totalScore}
                  </p>
                </div>
              </div>
            </Card>
          )}

          {/* Top 3 Podium */}
          {topThree.length > 0 && (
            <div className="mb-6">
              <h3 className="text-sm font-semibold text-zinc-400 mb-4 uppercase tracking-wide flex items-center gap-2">
                <Crown className="w-4 h-4 text-emerald-400" />
                Top Performers
              </h3>
              <div className="flex items-end justify-center gap-2 mb-4">
                {/* 2nd Place */}
                {topThree[1] && (
                  <Card className="flex-1 bg-gradient-to-br from-gray-500/10 to-gray-600/5 border-gray-500/20 p-4 text-center">
                    <div className="w-12 h-12 rounded-full bg-gradient-to-br from-gray-400 to-gray-500 flex items-center justify-center mx-auto mb-2">
                      <span className="text-white font-bold text-lg">2</span>
                    </div>
                    <p className="font-semibold text-white text-sm mb-1 truncate">
                      {topThree[1].userName}
                    </p>
                    <p className="text-xs text-zinc-400 mb-2 truncate">
                      {topThree[1].department}
                    </p>
                    <Badge className="bg-gray-400 text-white border-0 text-xs">
                      {topThree[1].averageScore}%
                    </Badge>
                  </Card>
                )}

                {/* 1st Place */}
                {topThree[0] && (
                  <Card className="flex-1 bg-gradient-to-br from-emerald-500/10 to-emerald-600/5 border-emerald-500/20 p-4 text-center -mb-4">
                    <Crown className="w-6 h-6 text-emerald-400 mx-auto mb-2" />
                    <div className="w-14 h-14 rounded-full bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center mx-auto mb-2">
                      <span className="text-white font-bold text-xl">1</span>
                    </div>
                    <p className="font-bold text-white mb-1 truncate">
                      {topThree[0].userName}
                    </p>
                    <p className="text-xs text-zinc-400 mb-2 truncate">
                      {topThree[0].department}
                    </p>
                    <Badge className=" bg-emerald-500 text-white border-0">
                      {topThree[0].averageScore}%
                    </Badge>
                  </Card>
                )}

                {/* 3rd Place */}
                {topThree[2] && (
                  <Card className="flex-1 bg-gradient-to-br from-gray-500/10 to-gray-600/5 border-gray-500/20 p-4 text-center">
                    <div className="w-12 h-12 rounded-full bg-gradient-to-br from-gray-400 to-gray-500 flex items-center justify-center mx-auto mb-2">
                      <span className="text-white font-bold text-lg">3</span>
                    </div>
                    <p className="font-semibold text-white text-sm mb-1 truncate">
                      {topThree[2].userName}
                    </p>
                    <p className="text-xs text-zinc-400 mb-2 truncate">
                      {topThree[2].department}
                    </p>
                    <Badge className="bg-gray-400 text-white border-0 text-xs">
                      {topThree[2].averageScore}%
                    </Badge>
                  </Card>
                )}
              </div>
            </div>
          )}

          {/* Rest of Rankings */}
          {others.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-zinc-400 mb-3 uppercase tracking-wide">
                All Rankings
              </h3>
              <div className="space-y-4">
                {others.map((entry) => {
                  const isCurrentUser = entry.userId === user?.id;
                  return (
                    <Card
                      key={entry.id}
                      className={`p-4 transition-colors ${
                        isCurrentUser
                          ? "bg-gradient-to-r from-emerald-500/10 to-emerald-600/5 border-emerald-500/30"
                          : "bg-zinc-900 border-zinc-800 hover:border-zinc-700"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-sm bg-zinc-800 flex items-center justify-center flex-shrink-0">
                          {getRankIcon(entry.rank)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <h4 className="font-medium text-white truncate">
                              {entry.userName}
                            </h4>
                            {isCurrentUser && (
                              <Badge className="bg-emerald-500/20 text-emerald-400 border-0 text-xs">
                                You
                              </Badge>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-xs text-zinc-400">
                            <span className="truncate">{entry.department}</span>
                            <span>•</span>
                            <span>{entry.level} Level</span>
                          </div>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <div className="flex items-center gap-1 mb-1">
                            <TrendingUp className="w-3 h-3 text-emerald-400" />
                            <p className="font-bold text-white">
                              {entry.averageScore}%
                            </p>
                          </div>
                          <div className="flex items-center gap-1">
                            <Target className="w-3 h-3 text-zinc-500" />
                            <p className="text-xs text-zinc-500">
                              {entry.totalTests} tests
                            </p>
                          </div>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </div>
          )}

          {/* Empty State */}
          {leaderboard.length === 0 && (
            <Card className="bg-zinc-900 border-zinc-800 p-12 text-center">
              <div className="w-20 h-20 bg-zinc-800 rounded-full flex items-center justify-center mx-auto mb-4">
                <Trophy className="w-10 h-10 text-zinc-600" />
              </div>
              <h3 className="text-lg font-semibold text-white mb-2">
                No Rankings Yet
              </h3>
              <p className="text-zinc-400 text-sm">
                Complete some tests to appear on the leaderboard!
              </p>
            </Card>
          )}
        </div>
      </div>

      <BottomNav />
    </div>
  );
}
