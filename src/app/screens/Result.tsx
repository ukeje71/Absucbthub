import { useEffect } from "react";
import { useNavigate, useParams } from "react-router";
import { useApp } from "../context/AppContext";
import {
  ArrowLeft,
  Trophy,
  Target,
  TrendingUp,
  Clock,
  CheckCircle,
  XCircle,
  RotateCcw,
  Home,
} from "lucide-react";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { Progress } from "../components/ui/progress";

export function Result() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const { sessions, courses, isAuthenticated, user } = useApp();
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

  const session = sessions.find((s) => s.id === sessionId);
  const course = session
    ? courses.find((c) => c.id === session.courseId)
    : undefined;

  if (!session || !course) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <p className="text-zinc-400">Result not found</p>
      </div>
    );
  }

  const score = session.score || 0;
  const totalQuestions = session.totalQuestions;
  const correctAnswers = Math.round((score / 100) * totalQuestions);
  const incorrectAnswers = totalQuestions - correctAnswers;
  const timeTaken =
    session.endTime && session.startTime
      ? Math.round((session.endTime - session.startTime) / 1000 / 60)
      : 0;

  const getScoreColor = (score: number) => {
    if (score >= 70) return "text-emerald-400";
    if (score >= 50) return "text-orange-400";
    return "text-red-400";
  };

  const getScoreGradient = (score: number) => {
    if (score >= 70) return "from-emerald-500 to-emerald-600";
    if (score >= 50) return "from-orange-500 to-orange-600";
    return "from-red-500 to-red-600";
  };

  const weakTopics = [
    "Database Normalization",
    "SQL Queries",
    "Transaction Management",
  ];

  return (
    <div className="min-h-screen bg-zinc-950">
      <div className="max-w-screen-sm mx-auto">
        {/* Header */}
        <div className="sticky top-0 bg-zinc-950 border-b border-zinc-800 p-4 z-10">
          <button
            onClick={() => navigate("/home")}
            className="flex items-center gap-2 text-zinc-400 hover:text-white"
          >
            <ArrowLeft className="w-5 h-5" />
            Back to Home
          </button>
        </div>

        {/* Score Card */}
        <div className="p-6">
          <Card
            className={`bg-gradient-to-br ${getScoreGradient(
              score,
            )} border-0 p-8 text-center mb-6`}
          >
            <div className="w-24 h-24 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-4">
              <Trophy className="w-12 h-12 text-white" />
            </div>
            <h1 className="text-4xl font-bold text-white mb-2">{score}%</h1>
            <p className="text-white/90 text-lg font-medium mb-1">
              {score >= 70
                ? "Excellent Work!"
                : score >= 50
                  ? "Good Effort!"
                  : "Keep Practicing!"}
            </p>
            <p className="text-white/70 text-sm">
              {course.code} • {session.year} Session
            </p>
          </Card>

          {/* Stats Grid */}
          <div className="grid grid-cols-2 gap-3 mb-6">
            <Card className="bg-zinc-900 border-zinc-800 p-4">
              <div className="flex items-center gap-2 mb-2">
                <CheckCircle className="w-4 h-4 text-emerald-400" />
                <span className="text-xs text-zinc-400">Correct</span>
              </div>
              <p className="text-2xl font-bold text-white">{correctAnswers}</p>
            </Card>
            <Card className="bg-zinc-900 border-zinc-800 p-4">
              <div className="flex items-center gap-2 mb-2">
                <XCircle className="w-4 h-4 text-red-400" />
                <span className="text-xs text-zinc-400">Incorrect</span>
              </div>
              <p className="text-2xl font-bold text-white">
                {incorrectAnswers}
              </p>
            </Card>
            <Card className="bg-zinc-900 border-zinc-800 p-4">
              <div className="flex items-center gap-2 mb-2">
                <Target className="w-4 h-4 text-blue-400" />
                <span className="text-xs text-zinc-400">Total</span>
              </div>
              <p className="text-2xl font-bold text-white">{totalQuestions}</p>
            </Card>
            <Card className="bg-zinc-900 border-zinc-800 p-4">
              <div className="flex items-center gap-2 mb-2">
                <Clock className="w-4 h-4 text-purple-400" />
                <span className="text-xs text-zinc-400">Time</span>
              </div>
              <p className="text-2xl font-bold text-white">{timeTaken}m</p>
            </Card>
          </div>

          {/* Performance Analysis */}
          <Card className="bg-zinc-900 border-zinc-800 p-5 mb-6">
            <h2 className="text-sm font-semibold text-zinc-400 mb-4 uppercase tracking-wide flex items-center gap-2">
              <TrendingUp className="w-4 h-4" />
              Performance Breakdown
            </h2>
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm text-zinc-300">Accuracy</span>
                  <span
                    className={`text-sm font-semibold ${getScoreColor(score)}`}
                  >
                    {score}%
                  </span>
                </div>
                <Progress value={score} className="h-2" />
              </div>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm text-zinc-300">Speed</span>
                  <span className="text-sm font-semibold text-blue-400">
                    85%
                  </span>
                </div>
                <Progress value={85} className="h-2" />
              </div>
            </div>
          </Card>

          {/* Weak Topics */}
          {score < 90 && (
            <Card className="bg-zinc-900 border-zinc-800 p-5 mb-6">
              <h2 className="text-sm font-semibold text-orange-400 mb-4 uppercase tracking-wide">
                Topics to Review
              </h2>
              <div className="space-y-3">
                {weakTopics.map((topic, index) => (
                  <div key={index} className="flex items-center gap-3">
                    <div className="w-2 h-2 rounded-full bg-orange-400" />
                    <span className="text-zinc-300 text-sm">{topic}</span>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Actions */}
          <div className="space-y-3">
            <Button
              onClick={() => navigate(`/course/${course.id}`)}
              className="w-full bg-emerald-500 hover:bg-emerald-600 text-white h-12 rounded-sm font-medium"
            >
              <RotateCcw className="w-5 h-5 mr-2" />
              Practice Again
            </Button>
            <Button
              onClick={() => navigate("/home")}
              variant="outline"
              className="w-full border-zinc-700 text-zinc-300 hover:bg-zinc-800 h-12 rounded-sm"
            >
              <Home className="w-5 h-5 mr-2" />
              Back to Home
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
