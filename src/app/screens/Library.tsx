import React, { useEffect } from "react";
import { useNavigate } from "react-router";
import { useApp } from "../context/AppContext";
import { BottomNav } from "../components/BottomNav";
import { Header } from "../components/Header";
import { Building2, FileText } from "lucide-react";

export function Library() {
  const {
    user,
    faculties,
    departments,
    courses,
    isAuthenticated,
    loadingAdminEntities,
    loadingCourses,
  } = useApp();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isAuthenticated) {
      navigate("/login");
    } else if (user?.role === "admin") {
      navigate("/admin");
    }
  }, [isAuthenticated, user, navigate]);

  const faculty = faculties.find((item) => item.id === user?.faculty);
  const userDepartment = departments.find(
    (department) => department.id === user?.department,
  );
  const courseCount = courses.filter(
    (course) => course.department === userDepartment?.id,
  ).length;

  return (
    <div className="min-h-screen bg-white pb-24">
      <Header />
      <div className="mx-auto max-w-screen-sm">
        <div className="px-5 pb-4 pt-2">
          <h1 className="mb-1 text-2xl font-bold text-[#1B4D5C]">
            {faculty?.name || "Your Faculty"}
          </h1>
          <p className="text-sm text-zinc-400">
            Choose your department to browse its courses.
          </p>
        </div>

        <div className="px-5">
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-[#3ecf62]">
            Your Department
          </h2>
          {loadingAdminEntities || loadingCourses ? (
            <div className="h-36 animate-pulse rounded-2xl bg-[#F5F6F7]" />
          ) : userDepartment ? (
            <DepartmentCard
              name={userDepartment.name}
              courseCount={courseCount}
              onClick={() => navigate(`/library/${userDepartment.id}`)}
            />
          ) : (
            <div className="py-12 text-center">
              <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-sm bg-[#F5F6F7]">
                <Building2 className="h-10 w-10 text-zinc-300" />
              </div>
              <h3 className="mb-2 text-lg font-bold text-[#1B4D5C]">
                Department unavailable
              </h3>
              <p className="text-sm text-zinc-400">
                Your department is not available in the course catalog yet.
              </p>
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
}: {
  name: string;
  courseCount: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full rounded-2xl border border-[#3ecf62] bg-[#F5FBF8] p-4 text-left transition-colors hover:border-[#3ecf62]"
    >
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#E9F9F1]">
        <FileText className="h-6 w-6 text-[#3ecf62]" />
      </div>
      <h3 className="font-bold leading-snug text-[#1B4D5C]">{name}</h3>
      <p className="mt-1 text-sm text-zinc-400">
        {courseCount} {courseCount === 1 ? "course" : "courses"}
      </p>
    </button>
  );
}
