import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { useApp } from "../context/AppContext";
import { BottomNav } from "../components/BottomNav";
import { Header } from "../components/Header";
import { Search, Building2, ArrowLeft, FileText } from "lucide-react";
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
  } = useApp();

  const navigate = useNavigate();
  const { facultyId } = useParams<{ facultyId: string }>();
  const [searchQuery, setSearchQuery] = useState("");

  // useEffect(() => {
  //   if (!isAuthenticated) {
  //     navigate("/login");
  //   } else if (user?.role === "admin") {
  //     navigate("/admin");
  //   }
  // }, [isAuthenticated, user, navigate]);

  const faculty = faculties.find((f) => f.id === facultyId);

  const departmentsInFaculty = departments.filter(
    (dept) => dept.facultyId === facultyId,
  );

  const filteredDepartments = departmentsInFaculty.filter((dept) =>
    dept.name.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const courseCountByDept = courses.reduce<Record<string, number>>((acc, c) => {
    acc[c.department] = (acc[c.department] || 0) + 1;
    return acc;
  }, {});

  const userDept = departments.find((d) => d.id === user?.department);
  const showUserDept =
    userDept && !searchQuery && departmentsInFaculty.some((d) => d.id === userDept.id);

  const loading = loadingCourses || loadingAdminEntities;

  return (
    <div className="min-h-screen bg-white pb-24">
      <Header />

      <div className="max-w-screen-sm mx-auto">
        <div className="px-5 pt-2 pb-4">
          <button
            onClick={() => navigate("/library")}
            className="flex items-center gap-1 text-[#3ecf62] text-sm font-semibold mb-3"
          >
            <ArrowLeft className="w-4 h-4" />
            All Exams
          </button>
          <h1 className="text-2xl font-bold text-[#1B4D5C] mb-1">
            {faculty?.name || "Departments"}
          </h1>
          <p className="text-zinc-400 text-sm mb-4">
            Select a department to see its courses
          </p>

          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-400" />
            <Input
              placeholder="Search departments..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-11 h-12 bg-[#F5F6F7] border-[#E5E7EB] text-[#1B4D5C] placeholder:text-zinc-400 rounded-sm"
            />
          </div>
        </div>

        {showUserDept && (
          <div className="px-5 mb-6">
            <h2 className="text-sm font-bold text-[#3ecf62] mb-3 uppercase tracking-wide">
              Your Department
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <DepartmentCard
                name={userDept!.name}
                courseCount={courseCountByDept[userDept!.id] || 0}
                onClick={() =>
                  navigate(`/library/faculty/${facultyId}/${userDept!.id}`)
                }
                highlighted
              />
            </div>
          </div>
        )}

        <div className="px-5 mb-6">
          <h2 className="text-sm font-bold text-[#1B4D5C] mb-3 uppercase tracking-wide">
            Departments
          </h2>

          {loading ? (
            <div className="grid grid-cols-2 gap-3">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="bg-[#F5F6F7] rounded-2xl animate-pulse h-36" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {filteredDepartments.map((dept) => (
                <DepartmentCard
                  key={dept.id}
                  name={dept.name}
                  courseCount={courseCountByDept[dept.id] || 0}
                  onClick={() =>
                    navigate(`/library/faculty/${facultyId}/${dept.id}`)
                  }
                />
              ))}
            </div>
          )}

          {!loading && filteredDepartments.length === 0 && (
            <div className="text-center py-12">
              <div className="w-20 h-20 bg-[#F5F6F7] rounded-sm flex items-center justify-center mx-auto mb-4">
                <Building2 className="w-10 h-10 text-zinc-300" />
              </div>
              <h3 className="text-lg font-bold text-[#1B4D5C] mb-2">
                No departments found
              </h3>
              <p className="text-zinc-400 text-sm">Try a different search term</p>
            </div>
          )}
        </div>
      </div>

      <BottomNav />
    </div>
  );
}

function DepartmentCard({
  name,
  courseCount,
  onClick,
  highlighted = false,
}: {
  name: string;
  courseCount: number;
  onClick: () => void;
  highlighted?: boolean;
}) {
  return (
    <div
      onClick={onClick}
      className={`rounded-2xl p-4 cursor-pointer transition-colors ${
        highlighted
          ? "bg-[#F5FBF8] border border-[#3ecf62]"
          : "border border-[#EEF0F2] hover:border-[#3ecf62]"
      }`}
    >
      <div className="w-12 h-12 rounded-full bg-[#E9F9F1] flex items-center justify-center mb-4">
        <FileText className="w-6 h-6 text-[#3ecf62]" />
      </div>
      <h3 className="font-bold text-[#1B4D5C] leading-snug">{name}</h3>
      <p className="text-zinc-400 text-sm mt-1">
        {courseCount} {courseCount === 1 ? "course" : "courses"}
      </p>
    </div>
  );
}