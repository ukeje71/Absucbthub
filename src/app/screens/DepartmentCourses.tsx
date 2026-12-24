import React from "react";
import { Navigate, useNavigate, useParams } from "react-router";
import { useApp } from "../context/AppContext";
import { ArrowLeft, Download, Check, AlertCircle } from "lucide-react";
import { showAppSuccess, showError } from "../components/AppAlert";
import { getMainCourses } from "../../lib/courseDedupe";

export function DepartmentCourses() {
  const { departmentId, level = "", semester = "" } =
    useParams<{ departmentId: string; level: string; semester: string }>();
  const {
    user,
    courses,
    departments,
    downloadedCourses,
    toggleDownload,
    loadingAdminEntities,
    loadingCourses,
  } = useApp();
  const navigate = useNavigate();
  type CourseDownloadStatus = "idle" | "downloading" | "error";
  const [status, setStatus] = React.useState<
    Record<string, CourseDownloadStatus>
  >({});

  const department = departments.find((d) => d.id === departmentId);
  if (loadingAdminEntities || loadingCourses) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center text-sm text-zinc-500">
        Loading departments...
      </div>
    );
  }
  if (!department || departmentId !== user?.department) {
    return <Navigate to="/library" replace />;
  }
  if (semester !== "first" && semester !== "second") {
    return (
      <Navigate
        to={`/library/${departmentId}/${encodeURIComponent(level)}`}
        replace
      />
    );
  }

  const normalizedSemester = /^second/i.test(semester)
    ? "Second"
    : "First";
  const normalizedLevel = level.replace(/\s*Level$/i, "").trim();
  const departmentCourses = getMainCourses(courses.filter(
    (c) =>
      c.department === departmentId &&
      c.level.replace(/\s*Level$/i, "").trim() === normalizedLevel &&
      new RegExp(`^${normalizedSemester}`, "i").test(c.semester),
  ));

  const handleDownloadClick = async (courseId: string) => {
    setStatus((s) => ({ ...s, [courseId]: "downloading" }));
    try {
      await toggleDownload(courseId);
      setStatus((s) => ({ ...s, [courseId]: "idle" }));
      showAppSuccess("Questions downloaded", "You can now practise this course offline.");
    } catch (error) {
      showError(error, "Download course questions", "QUESTIONS_DOWNLOAD_FAILED", () => handleDownloadClick(courseId));
      setStatus((s) => ({ ...s, [courseId]: "error" }));
    }
  };
  return (
    <div className="min-h-screen bg-white pb-12">
      <div className="max-w-screen-sm mx-auto">
        <div className="p-5">
          <button
            onClick={() =>
              navigate(
                `/library/${departmentId}/${encodeURIComponent(level)}`,
              )
            }
            className="w-10 h-10 rounded-sm bg-[#E9F9F1] flex items-center justify-center mb-4"
          >
            <ArrowLeft className="w-5 h-5 text-[#3ecf62]" />
          </button>

          <h1 className="text-xl font-bold text-[#1B4D5C] mb-1">
            {department?.name || "Courses"} · {normalizedLevel} Level ·{" "}
            {normalizedSemester} Semester
          </h1>
          <p className="text-zinc-400 text-sm mb-6">
            Select a course. Once downloaded, it's fully available offline
            {" · "}
            {departmentCourses.length}{" "}
            {departmentCourses.length === 1 ? "course" : "courses"}
          </p>

          <div className="space-y-3">
            {departmentCourses.map((course) => {
              const isDownloaded = downloadedCourses.includes(course.id);
              const courseStatus = status[course.id] || "idle";
              const isError = courseStatus === "error";
              const isDownloading = courseStatus === "downloading";

              return (
                <div
                  key={course.id}
                  onClick={() =>
                    navigate(`/course/${course.id}`, {
                      state: { departmentId },
                    })
                  }
                  className={`flex items-center gap-3 p-4 rounded-2xl border cursor-pointer transition-colors ${
                    isError
                      ? "border-red-400 bg-red-50"
                      : "border-[#EEF0F2] hover:border-[#3ecf62]"
                  }`}
                >
                  <div className="w-10 h-10 rounded-sm bg-[#E9F9F1] flex items-center justify-center shrink-0">
                    <span className="text-sm font-bold text-[#3ecf62]">
                      {course.code.slice(0, 2)}
                    </span>
                  </div>

                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-[#1B4D5C] truncate">
                      {course.code}
                    </h3>
                    {isError ? (
                      <p className="text-red-500 text-sm">
                        Error downloading. Tap to retry
                      </p>
                    ) : isDownloaded ? (
                      <p className="text-[#3ecf62] text-sm font-medium">
                        Available offline
                      </p>
                    ) : (
                      <p className="text-zinc-400 text-sm">{course.title}</p>
                    )}
                  </div>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDownloadClick(course.id);
                    }}
                    className="shrink-0 p-2"
                    aria-label={isDownloaded ? "Downloaded" : "Download"}
                  >
                    {isDownloading ? (
                      <div className="w-5 h-5 border-2 border-[#3ecf62] border-t-transparent rounded-sm animate-spin" />
                    ) : isError ? (
                      <AlertCircle className="w-5 h-5 text-red-500" />
                    ) : isDownloaded ? (
                      <Check className="w-5 h-5 text-[#3ecf62]" />
                    ) : (
                      <Download className="w-5 h-5 text-zinc-400" />
                    )}
                  </button>
                </div>
              );
            })}
          </div>

          {departmentCourses.length === 0 && (
            <div className="text-center py-12">
              <p className="text-zinc-400 text-sm">
                No courses are available for this level and semester yet. Try
                another semester.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
