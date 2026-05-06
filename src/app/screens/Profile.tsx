import React, { useEffect } from "react";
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
  const {
    user,
    logout,
    isDarkMode,
    toggleDarkMode,
    progress,
    sessions,
    isAuthenticated,
  } = useApp();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isAuthenticated) {
      navigate("/login");
    }
  }, [isAuthenticated, navigate]);

  const totalTests = sessions.filter((s) => s.endTime).length;
  const avgScore =
    Object.values(progress).length > 0
      ? Math.round(
          Object.values(progress).reduce((sum, p) => sum + p.bestScore, 0) /
            Object.values(progress).length,
        )
      : 0;
  const totalAttempts = Object.values(progress).reduce(
    (sum, p) => sum + p.attemptCount,
    0,
  );

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const isAdmin = user?.role === "admin";

  return (
    <div className="min-h-screen bg-background pb-24">
      <div className="max-w-screen-sm mx-auto">
        {/* Header */}
        <div className="p-6 pb-4">
          <h1 className="text-2xl font-bold text-white mb-6">Profile</h1>

          {/* ==================== REDESIGNED USER CARD ==================== */}
          <Card className="relative overflow-hidden bg-gradient-to-br from-primary via-primary to-primary/90 border-none p-6 mb-6 shadow-xl shadow-primary/20">
            {/* Subtle background pattern */}
            <div className="absolute inset-0 bg-[radial-gradient(#ffffff15_1px,transparent_1px)] [background-size:20px_20px] opacity-40" />

            <div className="flex items-start gap-5 relative">
              {/* Avatar */}
              <div className="relative flex-shrink-0">
                <div className="w-20 h-20 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center shadow-inner">
                  <User className="w-10 h-10 text-white" />
                </div>
                {/* Status ring */}
                <div className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-emerald-500 border-[2.5px] border-primary flex items-center justify-center">
                  <div className="w-2.5 h-2.5 bg-white rounded-full animate-pulse" />
                </div>
              </div>

              {/* User Details */}
              <div className="flex-1 pt-1">
                <div className="flex items-center gap-3">
                  <h2 className="text-2xl font-bold text-white tracking-tight">
                    {user?.name}
                  </h2>
                  {isAdmin && (
                    <Badge className="bg-white/20 text-white border-white/30 text-xs font-medium px-3 py-0.5">
                      ADMIN
                    </Badge>
                  )}
                </div>

                <p className="text-white/80 text-sm mt-1 mb-3">
                  {user?.email}
                </p>

                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2 bg-white/10 backdrop-blur-md px-4 py-2 rounded-xl">
                    <GraduationCap className="w-4 h-4 text-white" />
                    <span className="text-sm font-medium text-white">
                      {user?.level} Level
                    </span>
                  </div>

                  <div className="text-white/70 text-sm font-medium">
                    {user?.department}
                  </div>
                </div>
              </div>
            </div>
          </Card>
          {/* ==================== END OF REDESIGNED CARD ==================== */}

          {/* Stats */}
          <div className="grid grid-cols-3 gap-3 mb-6">
            <Card className="bg-zinc-900 border-zinc-800 p-4 text-center">
              <TrendingUp className="w-5 h-5 text-primary mx-auto mb-2" />
              <p className="text-xl font-bold text-white">{avgScore}%</p>
              <p className="text-xs text-zinc-400">Avg Score</p>
            </Card>
            <Card className="bg-zinc-900 border-zinc-800 p-4 text-center">
              <Award className="w-5 h-5  text-primary mx-auto mb-2" />
              <p className="text-xl font-bold text-white">{totalTests}</p>
              <p className="text-xs text-zinc-400">Completed</p>
            </Card>
            <Card className="bg-zinc-900 border-zinc-800 p-4 text-center">
              <GraduationCap className="w-5 h-5  text-primary mx-auto mb-2" />
              <p className="text-xl font-bold text-white">{totalAttempts}</p>
              <p className="text-xs text-zinc-400">Total Tests</p>
            </Card>
          </div>

          {/* Settings - Rest of your code remains unchanged */}
          <Card className="bg-zinc-900 border-zinc-800 p-5 mb-6">
            <h3 className="text-sm font-semibold text-zinc-400 mb-4 uppercase tracking-wide">
              Settings
            </h3>

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-sm bg-muted flex items-center justify-center">
                    <Moon className="w-5 h-5 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="text-foreground font-medium text-sm">
                      Dark Mode
                    </p>
                    <p className="text-muted-foreground text-xs">
                      Optimized for night study
                    </p>
                  </div>
                </div>
                <Switch checked={isDarkMode} onCheckedChange={toggleDarkMode} />
              </div>

              <Separator className="bg-border" />

              <button className="flex items-center justify-between w-full group">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-sm bg-muted flex items-center justify-center">
                    <Bell className="w-5 h-5 text-zinc-400 bg-muted" />
                  </div>
                  <div className="text-left ">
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
            <Card className="bg-zinc-900 border-zinc-800 p-5 mb-6">
              <h3 className="text-sm font-semibold text-primary mb-4 uppercase tracking-wide">
                Admin Tools
              </h3>

              <button
                onClick={() => navigate("/admin")}
                className="flex items-center justify-between w-full group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-sm bg-muted flex items-center justify-center">
                    <Upload className="w-5 h-5 text-white" />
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
                <ChevronRight className="w-5 h-5 text-white group-hover:text-primary/80" />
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
                  <div className="w-10 h-10 rounded-sm bg-muted flex items-center justify-center">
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
                  <div className="w-10 h-10 rounded-sm bg-muted flex items-center justify-center">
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