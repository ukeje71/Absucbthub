import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { useApp } from "../context/AppContext";
import { BottomNav } from "../components/BottomNav";
import { Header } from "../components/Header";
import { Search, Building2 } from "lucide-react";
import { Input } from "../components/ui/input";

export function Faculties() {
  const { user, faculties, departments, isAuthenticated, loadingAdminEntities } =
    useApp();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    if (!isAuthenticated) {
      navigate("/login");
    } else if (user?.role === "admin") {
      navigate("/admin");
    }
  }, [isAuthenticated, user, navigate]);

  const departmentCountByFaculty = departments.reduce<Record<string, number>>(
    (acc, dept) => {
      acc[dept.facultyId] = (acc[dept.facultyId] || 0) + 1;
      return acc;
    },
    {},
  );

  const filteredFaculties = faculties.filter((f) =>
    f.name.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  return (
    <div className="min-h-screen bg-white pb-24">
      <Header />

      <div className="max-w-screen-sm mx-auto">
        <div className="px-5 pt-2 pb-4">
          <h1 className="text-2xl font-bold text-[#1B4D5C] mb-1">All Exams</h1>
          <p className="text-zinc-400 text-sm mb-4">
            Select any of the faculties below to continue
          </p>

          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-400" />
            <Input
              placeholder="Search faculty..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-11 h-12 bg-[#F5F6F7] border-[#E5E7EB] text-[#1B4D5C] placeholder:text-zinc-400 rounded-sm"
            />
          </div>
        </div>

        {loadingAdminEntities ? (
          <div className="px-5 grid grid-cols-2 gap-3">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="bg-[#F5F6F7] rounded-2xl animate-pulse h-40" />
            ))}
          </div>
        ) : filteredFaculties.length === 0 ? (
          <div className="px-5 text-center py-12">
            <div className="w-20 h-20 bg-[#F5F6F7] rounded-sm flex items-center justify-center mx-auto mb-4">
              <Building2 className="w-10 h-10 text-zinc-300" />
            </div>
            <h3 className="text-lg font-bold text-[#1B4D5C] mb-2">
              No faculties found
            </h3>
            <p className="text-zinc-400 text-sm">Try a different search term</p>
          </div>
        ) : (
          <div className="px-5 grid grid-cols-2 gap-3">
            {filteredFaculties.map((faculty) => (
              <div
                key={faculty.id}
                onClick={() => navigate(`/library/faculty/${faculty.id}`)}
                className="border border-[#EEF0F2] rounded-2xl p-4 cursor-pointer hover:border-[#3ecf62] transition-colors"
              >
                <div className="w-12 h-12 rounded-full bg-[#E9F9F1] flex items-center justify-center mb-6">
                  <Building2 className="w-6 h-6 text-[#3ecf62]" />
                </div>
                <h3 className="font-bold text-[#1B4D5C] leading-snug">
                  {faculty.name}
                </h3>
                <p className="text-zinc-400 text-sm mt-1">
                  {departmentCountByFaculty[faculty.id] || 0}{" "}
                  {departmentCountByFaculty[faculty.id] === 1
                    ? "department"
                    : "departments"}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      <BottomNav />
    </div>
  );
}