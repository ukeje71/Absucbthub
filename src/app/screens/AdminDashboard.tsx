import React from "react";
import { BookOpen, Building2, Shield, Users, Award } from "lucide-react";
import { useNavigate } from "react-router";
import { useApp } from "../context/AppContext";
import { Card } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { AdminPageShell } from "../components/AdminPageShell";

export function AdminDashboard() {
  const { user, courses, faculties, departments, academicYears } = useApp();
  const navigate = useNavigate();

  return (
    <AdminPageShell
      title="Admin Dashboard"
      subtitle="Manage the ABSU CBT catalog"
    >
      <div className="space-y-6">
        <Card className="border border-[#E7E9EC] bg-white p-5 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-sm bg-[#E9F9F1]">
              <Shield className="h-6 w-6 text-[#3ecf62]" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#1B4D5C]">
                {user?.name || "Administrator"}
              </h2>
              <p className="text-sm text-zinc-500">
                {user?.email || "Admin account"}
              </p>
            </div>
          </div>
        </Card>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <Card className="border border-[#E7E9EC] bg-white p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-sm bg-[#E9F9F1]">
                <BookOpen className="h-5 w-5 text-[#3ecf62]" />
              </div>
              <div>
                <p className="text-2xl font-bold text-[#1B4D5C]">
                  {courses.length}
                </p>
                <p className="text-xs text-zinc-500">Courses</p>
              </div>
            </div>
          </Card>
          <Card className="border border-[#E7E9EC] bg-white p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-sm bg-[#E9F9F1]">
                <Users className="h-5 w-5 text-[#3ecf62]" />
              </div>
              <div>
                <p className="text-2xl font-bold text-[#1B4D5C]">
                  {faculties.length}
                </p>
                <p className="text-xs text-zinc-500">Faculties</p>
              </div>
            </div>
          </Card>
          <Card className="border border-[#E7E9EC] bg-white p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-sm bg-[#E9F9F1]">
                <Building2 className="h-5 w-5 text-[#3ecf62]" />
              </div>
              <div>
                <p className="text-2xl font-bold text-[#1B4D5C]">
                  {departments.length}
                </p>
                <p className="text-xs text-zinc-500">Departments</p>
              </div>
            </div>
          </Card>
          <Card className="border border-[#E7E9EC] bg-white p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-sm bg-[#E9F9F1]">
                <Award className="h-5 w-5 text-[#3ecf62]" />
              </div>
              <div>
                <p className="text-2xl font-bold text-[#1B4D5C]">
                  {academicYears.length}
                </p>
                <p className="text-xs text-zinc-500">Years</p>
              </div>
            </div>
          </Card>
        </div>

        <Card className="border border-[#E7E9EC] bg-white p-5 shadow-sm">
          <h3 className="mb-4 text-sm font-bold uppercase tracking-[0.16em] text-[#1B4D5C]">
            Admin Pages
          </h3>
          <div className="grid gap-3 md:grid-cols-2">
            <Button
              onClick={() => navigate("/admin/upload-questions")}
              className="justify-start bg-[#3ecf62] hover:bg-[#2bbd52]"
            >
              Upload Questions
            </Button>
            <Button
              onClick={() => navigate("/admin/faculties")}
              variant="outline"
              className="justify-start border-[#D7E4E8] text-[#1B4D5C] hover:bg-[#F4FBF6]"
            >
              Faculties
            </Button>
            <Button
              onClick={() => navigate("/admin/departments")}
              variant="outline"
              className="justify-start border-[#D7E4E8] text-[#1B4D5C] hover:bg-[#F4FBF6]"
            >
              Departments
            </Button>
            <Button
              onClick={() => navigate("/admin/courses")}
              variant="outline"
              className="justify-start border-[#D7E4E8] text-[#1B4D5C] hover:bg-[#F4FBF6]"
            >
              Courses
            </Button>
            <Button
              onClick={() => navigate("/admin/edit-questions")}
              variant="outline"
              className="justify-start border-[#D7E4E8] text-[#1B4D5C] hover:bg-[#F4FBF6]"
            >
              Edit Questions
            </Button>
            <Button
              onClick={() => navigate("/admin/academic-years")}
              variant="outline"
              className="justify-start border-[#D7E4E8] text-[#1B4D5C] hover:bg-[#F4FBF6]"
            >
              Academic Years
            </Button>
          </div>
        </Card>
      </div>
    </AdminPageShell>
  );
}
