import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { useApp } from "../context/AppContext";
import { ArrowLeft, FileText, Check } from "lucide-react";

const MIN_COURSES = 10;

export function CourseSelection() {
  const {
    user,
    departments,
    courses,
    isAuthenticated,
    loadingCourses,
    downloadedCourses,
    toggleDownload,
  } = useApp();

  const navigate = useNavigate();
  const { facultyId, departmentId } = useParams<{
    facultyId: string;
    departmentId: string;
  }>();
  const [selected, setSelected] = useState<string[]>([]);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) navigate("/login");
  }, [isAuthenticated, navigate]);

  const department = departments.find((d) => d.id === departmentId);

  const departmentCourses = useMemo(
    () =>
      courses.filter(
        (c) =>
          c.department === departmentId ||
          c.borrowedDepartments?.includes(departmentId || ""),
      ),
    [courses, departmentId],
  );

  const toggleCourse = (courseId: string) => {
    setSelected((current) =>
      current.includes(courseId)
        ? current.filter((id) => id !== courseId)
        : [...current, courseId],
    );
  };

  const canContinue = selected.length >= MIN_COURSES;

  const handleContinue = async () => {
    if (!canContinue) return;
    setDownloading(true);
    // Auto-download every selected course that isn't cached yet, so the
    // set is fully available offline before the config screen opens.
    for (const courseId of selected) {
      if (!downloadedCourses.includes(courseId)) {
        await toggleDownload(courseId);
      }
    }
    setDownloading(false);
    navigate(`/library/faculty/${facultyId}/${departmentId}/configure`, {
      state: { courseIds: selected },
    });
  };

  return (
    <div className="min-h-screen bg-white pb-32">
      <div className="max-w-screen-sm mx-auto">
        <div className="flex items-center gap-3 px-5 pt-5 pb-2">
          <button
            onClick={() => navigate(-1)}
            className="w-9 h-9 rounded-full bg-[#E9F9F1] flex items-center justify-center"
            aria-label="Go back"
          >
            <ArrowLeft className="w-5 h-5 text-[#3ecf62]" />
          </button>
          <h1 className="text-lg font-bold text-[#1B4D5C]">Course selection</h1>
        </div>

        <div className="px-5 pt-3 pb-2">
          <p className="text-xs text-zinc-400 uppercase tracking-wide">
            {department?.name || "Department"}
          </p>
          <p className="font-bold text-[#1B4D5C]">Objective questions</p>
        </div>

        <div className="px-5 pb-4">
          <p className="text-zinc-500 text-sm">
            Select at least {MIN_COURSES} courses. Once selected, past questions
            are downloaded and fully available offline.
          </p>
        </div>

        <div className="px-5 space-y-3">
          {loadingCourses
            ? [...Array(6)].map((_, i) => (
                <div
                  key={i}
                  className="h-16 bg-[#F5F6F7] rounded-2xl animate-pulse"
                />
              ))
            : departmentCourses.map((course) => {
                const isSelected = selected.includes(course.id);
                return (
                  <button
                    key={course.id}
                    onClick={() => toggleCourse(course.id)}
                    className={`w-full flex items-center justify-between gap-3 p-4 rounded-2xl border transition-colors text-left ${
                      isSelected
                        ? "border-[#3ecf62] bg-[#F5FBF8]"
                        : "border-[#EEF0F2]"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-full bg-[#E9F9F1] flex items-center justify-center shrink-0">
                        <FileText className="w-5 h-5 text-[#3ecf62]" />
                      </div>
                      <div>
                        <p className="font-bold text-[#1B4D5C]">
                          {course.title}
                        </p>
                        <p className="text-zinc-400 text-sm">{course.code}</p>
                      </div>
                    </div>
                    <div
                      className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 ${
                        isSelected
                          ? "bg-[#3ecf62] border-[#3ecf62]"
                          : "border-zinc-300"
                      }`}
                    >
                      {isSelected && <Check className="w-4 h-4 text-white" />}
                    </div>
                  </button>
                );
              })}

          {!loadingCourses && departmentCourses.length === 0 && (
            <p className="text-center text-zinc-400 text-sm py-12">
              No courses available in this department yet.
            </p>
          )}
        </div>
      </div>

      {/* Sticky footer */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-[#EEF0F2] px-5 py-4">
        <div className="max-w-screen-sm mx-auto">
          <p className="text-center text-xs text-zinc-400 mb-2">
            {selected.length} of {MIN_COURSES}+ courses selected
          </p>
          <button
            onClick={handleContinue}
            disabled={!canContinue || downloading}
            className={`w-full h-12 rounded-full font-semibold text-white transition-colors ${
              canContinue && !downloading
                ? "bg-[#3ecf62] hover:bg-[#33bb7d]"
                : "bg-[#3ecf62]/40 cursor-not-allowed"
            }`}
          >
            {downloading ? "Downloading..." : "Continue"}
          </button>
        </div>
      </div>
    </div>
  );
}
