import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { useApp } from "../context/AppContext";
import { BottomNav } from "../components/BottomNav";
import { Search, ArrowLeft, Building2, ChevronDown, ChevronRight, Download, Check, FileText, User } from "lucide-react";
import { Input } from "../components/ui/input";

export function Library() {
  const {
    user,
    faculties,
    departments,
    courses,
    isAuthenticated,
    loadingCourses,
    loadingAdminEntities,
    downloadedCourses,
    toggleDownload,
  } = useApp();

  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedFacultyId, setExpandedFacultyId] = useState<string | null>(null);
  const [expandedDepartmentId, setExpandedDepartmentId] = useState<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated) {
      navigate("/login");
    } else if (user?.role === "admin") {
      navigate("/admin");
    }
  }, [isAuthenticated, user, navigate]);

  const facultyGroups = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return faculties
      .map((faculty) => {
        const facultyDepartments = departments.filter(
          (department) => department.facultyId === faculty.id,
        );

        const filteredDepartments = facultyDepartments.filter((department) => {
          const relatedCourses = courses.filter(
            (course) => course.department === department.id,
          );

          const matchesDepartment = department.name
            .toLowerCase()
            .includes(normalizedQuery);
          const matchesCourse = relatedCourses.some((course) =>
            course.title.toLowerCase().includes(normalizedQuery) ||
            course.code.toLowerCase().includes(normalizedQuery),
          );

          return !normalizedQuery || matchesDepartment || matchesCourse;
        });

        return {
          ...faculty,
          departments: filteredDepartments,
          totalCourses: facultyDepartments.reduce((count, department) => {
            return (
              count +
              courses.filter((course) => course.department === department.id)
                .length
            );
          }, 0),
        };
      })
      .filter(
        (faculty) =>
          !normalizedQuery ||
          faculty.name.toLowerCase().includes(normalizedQuery) ||
          faculty.departments.length > 0,
      );
  }, [faculties, departments, courses, searchQuery]);

  useEffect(() => {
    if (!facultyGroups.length) {
      setExpandedFacultyId(null);
      setExpandedDepartmentId(null);
      return;
    }

    if (!expandedFacultyId) {
      setExpandedFacultyId(facultyGroups[0].id);
    }
  }, [facultyGroups, expandedFacultyId]);

  const handleCourseSelect = (courseId: string) => {
    const isAlreadyDownloaded = downloadedCourses.includes(courseId);
    if (!isAlreadyDownloaded) {
      toggleDownload(courseId);
    }
    navigate(`/course/${courseId}`);
  };

  return (
    <div className="min-h-screen bg-[#F3F6F4] pb-24">
      <div className="max-w-screen-sm mx-auto">
        <header className="flex items-center justify-between px-4 py-4">
          <button
            onClick={() => navigate(-1)}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-[#DDF7E9] text-[#1B4D5C] shadow-sm"
            aria-label="Go back"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>

          <div className="flex items-center gap-2 text-[#1B4D5C]">
            <span className="text-sm font-medium text-[#1B4D5C]">All Exams</span>
          </div>

          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#DDF7E9] text-[#1B4D5C] shadow-sm">
            <User className="h-5 w-5" />
          </div>
        </header>

        <div className="px-5 pb-4">
          <h1 className="text-[2.2rem] font-black tracking-[-0.06em] text-[#1B4D5C]">
            All Exams
          </h1>
          <p className="mt-2 text-base text-[#53656B]">
            Select any of the exams below to continue
          </p>
        </div>

        <div className="px-5 pb-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-zinc-400" />
            <Input
              placeholder="Search faculty, department or course"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              className="h-12 rounded-xl border-[#E5E7EB] bg-white pl-11 text-[#1B4D5C] placeholder:text-zinc-400"
            />
          </div>
        </div>

        <div className="px-5 space-y-3">
          {loadingCourses || loadingAdminEntities ? (
            <div className="space-y-3">
              {[...Array(4)].map((_, index) => (
                <div
                  key={index}
                  className="h-16 animate-pulse rounded-2xl bg-[#E7ECEA]"
                />
              ))}
            </div>
          ) : facultyGroups.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D3D9D7] bg-white py-12 text-center">
              <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-[#F5F6F7]">
                <Building2 className="h-9 w-9 text-zinc-300" />
              </div>
              <h3 className="text-lg font-bold text-[#1B4D5C]">No exams found</h3>
              <p className="mt-2 text-sm text-zinc-400">Try a different search term</p>
            </div>
          ) : (
            facultyGroups.map((faculty) => {
              const isFacultyExpanded = expandedFacultyId === faculty.id;

              return (
                <div
                  key={faculty.id}
                  className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white"
                >
                  <button
                    onClick={() =>
                      setExpandedFacultyId((current) =>
                        current === faculty.id ? null : faculty.id,
                      )
                    }
                    className="flex w-full items-center justify-between gap-3 p-4 text-left"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#E9F9F1]">
                        <Building2 className="h-6 w-6 text-[#3ecf62]" />
                      </div>

                      <div>
                        <p className="text-xl font-bold text-[#1B4D5C]">
                          {faculty.name}
                        </p>
                        <p className="text-sm text-zinc-400">
                          {faculty.totalCourses} courses
                        </p>
                      </div>
                    </div>

                    <ChevronDown
                      className={`h-5 w-5 text-zinc-400 transition-transform ${
                        isFacultyExpanded ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {isFacultyExpanded && (
                    <div className="border-t border-[#EEF0F2] bg-[#F9FBFA] p-3">
                      {faculty.departments.length === 0 ? (
                        <p className="px-2 py-4 text-sm text-zinc-400">
                          No departments available for this faculty.
                        </p>
                      ) : (
                        faculty.departments.map((department) => {
                          const departmentCourses = courses.filter(
                            (course) => course.department === department.id,
                          );
                          const isDepartmentExpanded =
                            expandedDepartmentId === department.id;

                          return (
                            <div
                              key={department.id}
                              className="mb-3 overflow-hidden rounded-xl border border-[#EEF0F2] bg-white"
                            >
                              <button
                                onClick={() =>
                                  setExpandedDepartmentId((current) =>
                                    current === department.id ? null : department.id,
                                  )
                                }
                                className="flex w-full items-center justify-between gap-3 px-3 py-3 text-left"
                              >
                                <div className="flex items-center gap-3">
                                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#E9F9F1]">
                                    <FileText className="h-4 w-4 text-[#3ecf62]" />
                                  </div>
                                  <div>
                                    <p className="font-bold text-[#1B4D5C]">
                                      {department.name}
                                    </p>
                                    <p className="text-xs text-zinc-400">
                                      {departmentCourses.length} courses
                                    </p>
                                  </div>
                                </div>

                                <ChevronRight
                                  className={`h-4 w-4 text-zinc-400 transition-transform ${
                                    isDepartmentExpanded ? "rotate-90" : ""
                                  }`}
                                />
                              </button>

                              {isDepartmentExpanded && (
                                <div className="border-t border-[#EEF0F2] bg-[#F9FBFA] p-2">
                                  <div className="space-y-2">
                                    {departmentCourses.map((course) => {
                                      const isDownloaded = downloadedCourses.includes(
                                        course.id,
                                      );

                                      return (
                                        <div
                                          key={course.id}
                                          className="flex items-center gap-3 rounded-xl border border-[#EEF0F2] bg-white p-2"
                                        >
                                          <button
                                            onClick={() => handleCourseSelect(course.id)}
                                            className="flex flex-1 items-center gap-3 text-left"
                                          >
                                            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#E9F9F1] text-[#3ecf62]">
                                              <FileText className="h-5 w-5" />
                                            </div>

                                            <div className="min-w-0 flex-1">
                                              <p className="truncate font-bold text-[#1B4D5C]">
                                                {course.title}
                                              </p>
                                              <p className="text-xs text-zinc-400">
                                                {course.code}
                                              </p>
                                            </div>
                                          </button>

                                          <button
                                            onClick={(event) => {
                                              event.stopPropagation();
                                              toggleDownload(course.id);
                                            }}
                                            className={`flex h-10 w-10 items-center justify-center rounded-lg border transition-colors ${
                                              isDownloaded
                                                ? "border-[#DDF7E9] bg-[#E9F9F1] text-[#3ecf62]"
                                                : "border-[#E5E7EB] bg-white text-zinc-400"
                                            }`}
                                            aria-label={
                                              isDownloaded
                                                ? "Course already downloaded"
                                                : "Download course"
                                            }
                                          >
                                            {isDownloaded ? (
                                              <Check className="h-4 w-4" />
                                            ) : (
                                              <Download className="h-4 w-4" />
                                            )}
                                          </button>
                                        </div>
                                      );
                                    })}

                                    {departmentCourses.length === 0 && (
                                      <p className="px-2 py-4 text-sm text-zinc-400">
                                        No courses available in this department yet.
                                      </p>
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      <BottomNav />
    </div>
  );
}
