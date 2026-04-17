import React from "react";
import { useNavigate } from "react-router";
import { useApp } from "../context/AppContext";
import { BottomNav } from "../components/BottomNav";
import {
  User,
  GraduationCap,
  Moon,
  Bell,
  Shield,
  HelpCircle,
  LogOut,
  ChevronRight,
  TrendingUp,
  Award,
  Upload,
} from "lucide-react";
import { Card } from "../components/ui/card";
import { Switch } from "../components/ui/switch";
import { Button } from "../components/ui/button";
import { Separator } from "../components/ui/separator";
import { Badge } from "../components/ui/badge";

export function Profile() {
  const { user, logout, isDarkMode, toggleDarkMode, progress, sessions } =
    useApp();
  const navigate = useNavigate();

  const totalTests = sessions.filter((s) => s.endTime).length;
  const avgScore =
    Object.values(progress).length > 0
      ? Math.round(
          Object.values(progress).reduce((sum, p) => sum + p.bestScore, 0) /
            Object.values(progress).length
        )
      : 0;
  const totalAttempts = Object.values(progress).reduce(
    (sum, p) => sum + p.attemptCount,
    0
  );

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const isAdmin = user?.role === "admin" || user?.role === "lecturer";

  return (
    <div className="min-h-screen bg-zinc-950 pb-24">
      <div className="max-w-screen-sm mx-auto">
        {/* Header */}
        <div className="p-6 pb-4">
          <h1 className="text-2xl font-bold text-white mb-6">Profile</h1>

          {/* User Info Card */}
          <Card className="bg-gradient-to-br from-emerald-500/10 to-emerald-600/5 border-emerald-500/20 p-6 mb-6">
            <div className="flex items-start gap-4">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center">
                <User className="w-8 h-8 text-white" />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <h2 className="text-xl font-bold text-white">{user?.name}</h2>
                  {isAdmin && (
                    <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/30 text-xs">
                      {user?.role === "admin" ? "Admin" : "Lecturer"}
                    </Badge>
                  )}
                </div>
                <p className="text-emerald-300 text-sm mb-2">{user?.email}</p>
                <div className="flex items-center gap-2">
<<<<<<< HEAD
                  <div className="flex items-center gap-1.5 bg-emerald-500/20 px-2 py-1 rounded-sm">
=======
                  <div className="flex items-center gap-1.5 bg-emerald-500/20 px-2 py-1 rounded-sm p-4">
>>>>>>> 6889aea376947fbfd071d0460a6b1c3f81d493dd
                    <GraduationCap className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-xs text-emerald-400 font-medium">
                      {user?.level} Level
                    </span>
                  </div>
                  <span className="text-zinc-400 text-xs">
                    {user?.department}
                  </span>
                </div>
              </div>
            </div>
          </Card>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-3 mb-6">
            <Card className="bg-zinc-900 border-zinc-800 p-4 text-center">
              <TrendingUp className="w-5 h-5 text-emerald-400 mx-auto mb-2" />
              <p className="text-xl font-bold text-white">{avgScore}%</p>
              <p className="text-xs text-zinc-400">Avg Score</p>
            </Card>
            <Card className="bg-zinc-900 border-zinc-800 p-4 text-center">
<<<<<<< HEAD
              <Award className="w-5 h-5 text-emerald-400 mx-auto mb-2" />
=======
              <Award className="w-5 h-5  text-emerald-400 mx-auto mb-2" />
>>>>>>> 6889aea376947fbfd071d0460a6b1c3f81d493dd
              <p className="text-xl font-bold text-white">{totalTests}</p>
              <p className="text-xs text-zinc-400">Completed</p>
            </Card>
            <Card className="bg-zinc-900 border-zinc-800 p-4 text-center">
<<<<<<< HEAD
              <GraduationCap className="w-5 h-5 text-emerald-400 mx-auto mb-2" />
=======
              <GraduationCap className="w-5 h-5  text-emerald-400 mx-auto mb-2" />
>>>>>>> 6889aea376947fbfd071d0460a6b1c3f81d493dd
              <p className="text-xl font-bold text-white">{totalAttempts}</p>
              <p className="text-xs text-zinc-400">Total Tests</p>
            </Card>
          </div>

          {/* Settings */}
          <Card className="bg-zinc-900 border-zinc-800 p-5 mb-6">
            <h3 className="text-sm font-semibold text-zinc-400 mb-4 uppercase tracking-wide">
              Settings
            </h3>

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-sm bg-zinc-800 flex items-center justify-center">
                    <Moon className="w-5 h-5 text-zinc-400" />
                  </div>
                  <div>
                    <p className="text-white font-medium text-sm">Dark Mode</p>
                    <p className="text-zinc-500 text-xs">
                      Optimized for night study
                    </p>
                  </div>
                </div>
                <Switch checked={isDarkMode} onCheckedChange={toggleDarkMode} />
              </div>

              <Separator className="bg-zinc-800" />

              <button className="flex items-center justify-between w-full group">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-sm bg-zinc-800 flex items-center justify-center">
                    <Bell className="w-5 h-5 text-zinc-400" />
                  </div>
                  <div className="text-left">
                    <p className="text-white font-medium text-sm">
                      Notifications
                    </p>
                    <p className="text-zinc-500 text-xs">
                      Study reminders & updates
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-zinc-600 group-hover:text-zinc-400" />
              </button>
            </div>
          </Card>

          {/* Admin Section */}
          {isAdmin && (
            <Card className="bg-gradient-to-br from-emerald-500/10 to-emerald-600/5 border-emerald-500/20 p-5 mb-6">
              <h3 className="text-sm font-semibold text-emerald-400 mb-4 uppercase tracking-wide">
                Admin Tools
              </h3>

              <button
                onClick={() => navigate("/admin")}
                className="flex items-center justify-between w-full group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-sm bg-emerald-500/20 flex items-center justify-center">
                    <Upload className="w-5 h-5 text-emerald-400" />
                  </div>
                  <div className="text-left">
                    <p className="text-white font-medium text-sm">
                      Upload Past Questions
                    </p>
                    <p className="text-zinc-500 text-xs">
                      Manage course materials
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-emerald-600 group-hover:text-emerald-400" />
              </button>
            </Card>
          )}

          {/* Other Options */}
          <Card className="bg-zinc-900 border-zinc-800 p-5 mb-6">
            <h3 className="text-sm font-semibold text-zinc-400 mb-4 uppercase tracking-wide">
              More
            </h3>

            <div className="space-y-4">
              <button className="flex items-center justify-between w-full group">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-sm bg-zinc-800 flex items-center justify-center">
                    <Shield className="w-5 h-5 text-zinc-400" />
                  </div>
                  <p className="text-white font-medium text-sm">
                    Privacy Policy
                  </p>
                </div>
                <ChevronRight className="w-5 h-5 text-zinc-600 group-hover:text-zinc-400" />
              </button>

              <Separator className="bg-zinc-800" />

              <button className="flex items-center justify-between w-full group">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-sm bg-zinc-800 flex items-center justify-center">
                    <HelpCircle className="w-5 h-5 text-zinc-400" />
                  </div>
                  <p className="text-white font-medium text-sm">
                    Help & Support
                  </p>
                </div>
                <ChevronRight className="w-5 h-5 text-zinc-600 group-hover:text-zinc-400" />
              </button>
            </div>
          </Card>

          {/* Logout */}
          <Button
            onClick={handleLogout}
            variant="outline"
            className="w-full border-red-500/30 text-red-400 hover:bg-red-500/10 hover:text-red-300 h-12 rounded-sm"
          >
            <LogOut className="w-5 h-5 mr-2" />
            Log Out
          </Button>

          <p className="text-center text-zinc-600 text-xs mt-6">
            ABSU Past Questions v1.0.0
          </p>
        </div>
      </div>

      <BottomNav />
    </div>
  );
}
