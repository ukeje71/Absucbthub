import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { useApp } from "../context/AppContext";
import { fetchAvailableCourseSessionYearsFromFirestore } from "../../lib/questionStorage";
import { ArrowLeft, Play, FileText, Download, Check } from "lucide-react";
import { Card } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";

export function CourseDetail() {
  const { courseId } = useParams<{ courseId: string }>();
  const {
    courses,
    progress,
    downloadedCourses,
    toggleDownload,
    createCBTSession,
    isAuthenticated,
    user,
    departments,
  } = useApp();
  const navigate = useNavigate();
  const [sessionYears, setSessionYears] = useState<
    { year: string; questionCount: number }[]
  >([]);
  const [loadingSessions, setLoadingSessions] = useState(true);

  const departmentNamesById = useMemo(
    () => Object.fromEntries(departments.map((d) => [d.id, d.name])),
    [departments],
  );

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

  const course = courses.find((c) => c.id === courseId);
  const courseProgress = courseId ? progress[courseId] : undefined;
  const isDownloaded = courseId ? downloadedCourses.includes(courseId) : false;

  useEffect(() => {
    const loadSessions = async () => {
      if (!course) return;
      setLoadingSessions(true);

      try {
        const fetchedYears =
          await fetchAvailableCourseSessionYearsFromFirestore(course.id);

        if (fetchedYears.length > 0) {
          setSessionYears(fetchedYears);
        } else {
          setSessionYears(
            course.years
              .slice()
              .sort((a, b) => Number(b) - Number(a))
              .map((year) => ({ year, questionCount: 50 })),
          );
        }
      } catch (error) {
        console.error("Error loading course sessions:", error);
        setSessionYears(
          course.years
            .slice()
            .sort((a, b) => Number(b) - Number(a))
            .map((year) => ({ year, questionCount: 50 })),
        );
      } finally {
        setLoadingSessions(false);
      }
    };

    loadSessions();
  }, [course]);

  const courseDepartment = course?.department || "";
  const departmentName =
    (departmentNamesById[courseDepartment] ?? courseDepartment) || "Unknown";

  if (!course) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <p className="text-zinc-400">Course not found</p>
      </div>
    );
  }

  const handleStartCBT = (year: string) => {
    const sessionId = createCBTSession(course.id, year);
    navigate(`/cbt/${sessionId}`);
  };

  return (
    <div className="min-h-screen bg-zinc-950 pb-12">
      <div className="max-w-screen-sm mx-auto">
        {/* Header */}
        <div className="sticky top-0 bg-zinc-950 border-b border-zinc-800 p-4 z-10">
          <button
            onClick={() => navigate(-1)}
            className="flex items-center gap-2 text-zinc-400 hover:text-white mb-4"
          >
            <ArrowLeft className="w-5 h-5" />
            Back
          </button>
        </div>

        {/* Course Info */}
        <div className="p-6">
          <div className="flex items-start justify-between mb-4">
            <div className="flex-1">
              <h1 className="text-2xl font-bold text-white mb-2">
                {course.code}
              </h1>
              <p className="text-zinc-400 mb-3">{course.title}</p>
              <div className="flex items-center gap-2">
                <Badge className="bg-emerald-500/20 text-emerald-400 border-0">
                  {course.level} Level
                </Badge>
                <Badge className="bg-blue-500/20 text-blue-400 border-0">
                  {departmentName}
                </Badge>
              </div>
            </div>
            <Button
              size="sm"
              variant={isDownloaded ? "default" : "outline"}
              className={`shrink-0 ${
                isDownloaded
                  ? "bg-emerald-500 text-white hover:bg-emerald-600"
                  : "border-zinc-700 text-zinc-400 hover:bg-zinc-800"
              }`}
              onClick={() => toggleDownload(course.id)}
            >
              {isDownloaded ? (
                <>
                  <Check className="w-4 h-4 mr-2" />
                  Downloaded
                </>
              ) : (
                <>
                  <Download className="w-4 h-4 mr-2" />
                  Download
                </>
              )}
            </Button>
          </div>

          {/* Stats */}
          {courseProgress && (
            <Card className="bg-gradient-to-r from-emerald-500/10 to-emerald-600/5 border-emerald-500/20 p-4 mb-6">
              <div className="grid grid-cols-3 gap-4 text-center">
                <div>
                  <p className="text-2xl font-bold text-white">
                    {courseProgress.attemptCount}
                  </p>
                  <p className="text-xs text-zinc-400">Attempts</p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-emerald-400">
                    {courseProgress.bestScore}%
                  </p>
                  <p className="text-xs text-zinc-400">Best Score</p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-white">
                    {courseProgress.lastAttempt
                      ? new Date(courseProgress.lastAttempt).toLocaleDateString(
                          "en-US",
                          { month: "short", day: "numeric" },
                        )
                      : "-"}
                  </p>
                  <p className="text-xs text-zinc-400">Last Attempt</p>
                </div>
              </div>
            </Card>
          )}

          {/* Available Years */}
          <h2 className="text-sm font-semibold text-zinc-400 mb-3 uppercase tracking-wide">
            Available Sessions
          </h2>
          <div className="space-y-3">
            {loadingSessions ? (
              <div className="space-y-3">
                {[...Array(3)].map((_, index) => (
                  <div
                    key={index}
                    className="bg-zinc-900 border-zinc-800 p-4 rounded-sm animate-pulse"
                  >
                    <div className="h-4 bg-zinc-800 rounded mb-2" />
                    <div className="h-3 bg-zinc-800 rounded w-3/4" />
                  </div>
                ))}
              </div>
            ) : sessionYears.length > 0 ? (
              sessionYears.map((session) => (
                <Card
                  key={session.year}
                  className="bg-zinc-900 border-zinc-800 p-4 hover:border-zinc-700 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-sm bg-emerald-500/10 flex items-center justify-center">
                        <FileText className="w-6 h-6 text-emerald-400" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-white">
                          {session.year} Session
                        </h3>
                        <p className="text-zinc-400 text-sm">
                          {session.questionCount} Questions • 30 Minutes
                        </p>
                      </div>
                    </div>
                    <Button
                      onClick={() => handleStartCBT(session.year)}
                      className="bg-emerald-500 hover:bg-emerald-600 text-white rounded-sm"
                    >
                      <Play className="w-4 h-4 mr-2" />
                      Start
                    </Button>
                  </div>
                </Card>
              ))
            ) : (
              <div className="text-zinc-400 text-sm">
                No sessions available for this course yet.
              </div>
            )}
          </div>

          {/* PDF Preview Cards */}
          <div className="mt-6">
            <h2 className="text-sm font-semibold text-zinc-400 mb-3 uppercase tracking-wide">
              PDF Documents
            </h2>
            <div className="space-y-3">
              {course.years.slice(0, 2).map((year) => (
                <Card
                  key={`pdf-${year}`}
                  className="bg-zinc-900 border-zinc-800 p-4"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-sm bg-red-500/10 flex items-center justify-center">
                        <FileText className="w-5 h-5 text-red-400" />
                      </div>
                      <div>
                        <h3 className="font-medium text-white text-sm">
                          {course.code} {year}.pdf
                        </h3>
                        <p className="text-zinc-500 text-xs">2.4 MB</p>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10"
                    >
                      <Download className="w-4 h-4" />
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
