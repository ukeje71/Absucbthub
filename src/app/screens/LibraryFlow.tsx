import React from "react";
import { Navigate, useNavigate, useParams } from "react-router";
import { ArrowLeft, BookOpen, Check } from "lucide-react";
import { useApp } from "../context/AppContext";

function normalizeLevel(level: string) {
  return level.replace(/\s*Level$/i, "").trim();
}

function semesterSlug(semester: string): "first" | "second" | null {
  if (/^\s*second/i.test(semester)) return "second";
  if (/^\s*first/i.test(semester)) return "first";
  return null;
}

function semesterName(slug: string): string {
  return slug === "second" ? "Second Semester" : "First Semester";
}

function LibraryPageShell({
  title,
  description,
  onBack,
  children,
}: {
  title: string;
  description: string;
  onBack: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-white pb-12">
      <div className="mx-auto max-w-screen-sm">
        <div className="p-5">
          <button
            type="button"
            aria-label="Go back"
            onClick={onBack}
            className="mb-4 flex h-10 w-10 items-center justify-center rounded-sm bg-[#E9F9F1]"
          >
            <ArrowLeft className="h-5 w-5 text-[#3ecf62]" />
          </button>
          <h1 className="mb-1 text-xl font-bold text-[#1B4D5C]">{title}</h1>
          <p className="mb-6 text-sm text-zinc-400">{description}</p>
          {children}
        </div>
      </div>
    </div>
  );
}

export function LibraryLevels() {
  const { departmentId } = useParams<{ departmentId: string }>();
  const {
    user,
    departments,
    courses,
    loadingAdminEntities,
    loadingCourses,
  } = useApp();
  const navigate = useNavigate();
  const department = departments.find((item) => item.id === departmentId);

  if (loadingAdminEntities || loadingCourses) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-zinc-500">
        Loading courses...
      </div>
    );
  }
  if (!department || departmentId !== user?.department) {
    return <Navigate to="/library" replace />;
  }

  const departmentCourses = courses.filter(
    (course) => course.department === departmentId,
  );
  const levels = [
    ...new Set(
      departmentCourses.map((course) => normalizeLevel(course.level)),
    ),
  ]
    .filter(Boolean)
    .sort(
      (left, right) => {
        const leftNumber = Number.parseInt(normalizeLevel(left), 10);
        const rightNumber = Number.parseInt(normalizeLevel(right), 10);
        return (
          (Number.isNaN(leftNumber) ? Number.MAX_SAFE_INTEGER : leftNumber) -
            (Number.isNaN(rightNumber)
              ? Number.MAX_SAFE_INTEGER
              : rightNumber) || left.localeCompare(right)
        );
      },
    );

  return (
    <LibraryPageShell
      title={department.name}
      description="Choose a level to see its courses."
      onBack={() => navigate("/library")}
    >
      {levels.length ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {levels.map((level) => {
            const count = departmentCourses.filter(
              (course) => normalizeLevel(course.level) === level,
            ).length;
            const highlighted =
              normalizeLevel(level) === normalizeLevel(user?.level || "");
            return (
              <button
                key={level}
                type="button"
                onClick={() =>
                  navigate(
                    `/library/${departmentId}/${encodeURIComponent(level)}`,
                  )
                }
                className={`min-h-36 rounded-2xl border p-5 text-left transition-colors ${
                  highlighted
                    ? "border-[#3ecf62] bg-[#F5FBF8]"
                    : "border-[#EEF0F2] hover:border-[#3ecf62]"
                }`}
              >
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#E9F9F1]">
                    <BookOpen className="h-6 w-6 text-[#3ecf62]" />
                  </div>
                  {highlighted && (
                    <span className="flex items-center gap-1 text-xs font-semibold text-[#3ecf62]">
                      <Check className="h-4 w-4" />
                      Your level
                    </span>
                  )}
                </div>
                <h2 className="text-lg font-bold text-[#1B4D5C]">
                  {normalizeLevel(level)} Level
                </h2>
                <p className="mt-1 text-sm text-zinc-400">
                  {count} {count === 1 ? "course" : "courses"}
                </p>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="py-12 text-center">
          <p className="text-sm text-zinc-400">
            No courses are available for your department yet.
          </p>
        </div>
      )}
    </LibraryPageShell>
  );
}

export function LibrarySemesters() {
  const { departmentId, level = "" } =
    useParams<{ departmentId: string; level: string }>();
  const {
    user,
    departments,
    courses,
    loadingAdminEntities,
    loadingCourses,
  } = useApp();
  const navigate = useNavigate();
  const department = departments.find((item) => item.id === departmentId);
  const selectedLevel = level;

  if (loadingAdminEntities || loadingCourses) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-zinc-500">
        Loading courses...
      </div>
    );
  }
  if (!department || departmentId !== user?.department) {
    return <Navigate to="/library" replace />;
  }

  const levelCourses = courses.filter(
    (course) =>
      course.department === departmentId &&
      normalizeLevel(course.level) === normalizeLevel(selectedLevel),
  );

  return (
    <LibraryPageShell
      title={`${normalizeLevel(selectedLevel)} Level`}
      description="Choose a semester to browse its courses."
      onBack={() => navigate(`/library/${departmentId}`)}
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {(["first", "second"] as const).map((slug) => {
          const semester = semesterName(slug);
          const count = levelCourses.filter(
            (course) => semesterSlug(course.semester) === slug,
          ).length;
          return (
            <button
              key={slug}
              type="button"
              onClick={() =>
                navigate(
                  `/library/${departmentId}/${encodeURIComponent(selectedLevel)}/${slug}`,
                )
              }
              className="min-h-36 rounded-2xl border border-[#EEF0F2] p-5 text-left transition-colors hover:border-[#3ecf62]"
            >
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#E9F9F1]">
                <BookOpen className="h-6 w-6 text-[#3ecf62]" />
              </div>
              <h2 className="text-lg font-bold text-[#1B4D5C]">{semester}</h2>
              <p className="mt-1 text-sm text-zinc-400">
                {count} {count === 1 ? "course" : "courses"}
              </p>
              {count === 0 && (
                <p className="mt-2 text-sm text-zinc-400">
                  No courses available yet.
                </p>
              )}
            </button>
          );
        })}
      </div>
    </LibraryPageShell>
  );
}
