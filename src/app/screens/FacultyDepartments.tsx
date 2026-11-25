import React, { useEffect } from "react";
import { useNavigate, useParams } from "react-router";
import { useApp } from "../context/AppContext";
import { Header } from "../components/Header";
import { ArrowLeft, FileText, Building2 } from "lucide-react";

export function FacultyDepartments() {
  const { facultyId } = useParams<{ facultyId: string }>();
  const {
    user,
    faculties,
    departments,
    courses,
    isAuthenticated,
    loadingAdminEntities,
  } = useApp();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isAuthenticated) navigate("/login");
    else if (facultyId !== user?.faculty) {
      navigate("/library", { replace: true });
    }
  }, [facultyId, isAuthenticated, navigate, user?.faculty]);

  const faculty = faculties.find((f) => f.id === user?.faculty);
  const departmentsInFaculty = departments.filter(
    (d) => d.facultyId === user?.faculty,
  );

  const courseCountByDept = courses.reduce<Record<string, number>>((acc, c) => {
    const departmentIds = new Set([c.department, ...(c.borrowedDepartments || [])]);
    departmentIds.forEach((departmentId) => {
      acc[departmentId] = (acc[departmentId] || 0) + 1;
    });
    return acc;
  }, {});

  return (
    <div className="min-h-screen bg-white pb-12">
      <Header />

      <div className="max-w-screen-sm mx-auto px-5">
        <button
          onClick={() => navigate("/library")}
          className="flex items-center gap-1 text-[#3ecf62] text-sm font-semibold mt-2 mb-3"
        >
          <ArrowLeft className="w-4 h-4" />
          All Exams
        </button>

        <h1 className="text-2xl font-bold text-[#1B4D5C] mb-1">
          {faculty?.name || "Departments"}
        </h1>
        <p className="text-zinc-400 text-sm mb-6">
          Select a department to see its courses
        </p>

        {loadingAdminEntities ? (
          <div className="grid grid-cols-2 gap-3">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="bg-[#F5F6F7] rounded-2xl animate-pulse h-36" />
            ))}
          </div>
        ) : departmentsInFaculty.length === 0 ? (
          <div className="text-center py-12">
            <div className="w-20 h-20 bg-[#F5F6F7] rounded-sm flex items-center justify-center mx-auto mb-4">
              <Building2 className="w-10 h-10 text-zinc-300" />
            </div>
            <h3 className="text-lg font-bold text-[#1B4D5C] mb-2">
              No departments yet
            </h3>
            <p className="text-zinc-400 text-sm">
              This faculty has no departments added yet.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {departmentsInFaculty.map((dept) => (
              <div
                key={dept.id}
                onClick={() => navigate(`/library/${dept.id}`)}
                className="border border-[#EEF0F2] rounded-2xl p-4 cursor-pointer hover:border-[#3ecf62] transition-colors"
              >
                <div className="w-12 h-12 rounded-full bg-[#E9F9F1] flex items-center justify-center mb-4">
                  <FileText className="w-6 h-6 text-[#3ecf62]" />
                </div>
                <h3 className="font-bold text-[#1B4D5C] leading-snug">
                  {dept.name}
                </h3>
                <p className="text-zinc-400 text-sm mt-1">
                  {courseCountByDept[dept.id] || 0}{" "}
                  {courseCountByDept[dept.id] === 1 ? "course" : "courses"}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}