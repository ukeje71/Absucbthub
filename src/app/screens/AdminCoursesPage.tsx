import React, { useState } from "react";
import { BookOpen, Plus, Trash2 } from "lucide-react";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import { useApp } from "../context/AppContext";
import { AdminPageShell } from "../components/AdminPageShell";
import { showAppSuccess, showCatalogAlert, showError } from "../components/AppAlert";

export function AdminCoursesPage() {
  const { courses, departments, addCourse, deleteCourse } = useApp();
  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [semester, setSemester] = useState("");
  const [level, setLevel] = useState("");
  const [department, setDepartment] = useState("");
  const [isAdding, setIsAdding] = useState(false);

  const handleAdd = async () => {
    if (!code.trim() || !title.trim() || !semester || !level || !department) {
      showCatalogAlert("VALIDATION_REQUIRED");
      return;
    }
    setIsAdding(true);
    try {
      await addCourse(code, title, semester, level, department);
      showAppSuccess(
        "Course added",
        `${code.trim()} — ${title.trim()} is now available.`
      );
      setCode("");
      setTitle("");
      setSemester("");
      setLevel("");
      setDepartment("");
    } catch (error) {
      showError(error, "Add course", "DB_SAVE_FAILED", handleAdd);
    } finally {
      setIsAdding(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this course?")) return;
    try {
      await deleteCourse(id);
      showAppSuccess("Course deleted", "The course was removed from the catalog.");
    } catch (error) {
      showError(error, "Delete course", "DB_SAVE_FAILED", () => handleDelete(id));
    }
  };

  return (
    <AdminPageShell
      title="Courses"
      subtitle="Manage course catalog and assignments"
    >
      <div className="space-y-6">
        <Card className="border border-[#E7E9EC] bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3 mb-5">
            <div className="flex h-12 w-12 items-center justify-center rounded-sm bg-[#E9F9F1]">
              <BookOpen className="h-6 w-6 text-[#3ecf62]" />
            </div>
            <div>
              <h3 className="text-xl font-semibold text-[#1B4D5C]">
                Add course
              </h3>
              <p className="text-sm text-zinc-500">
                Create a new academic course entry.
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label>Course code</Label>
              <Input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g. CSC 101"
                className="h-11 border-[#D7E4E8] bg-white"
              />
            </div>
            <div className="space-y-2">
              <Label>Course title</Label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Course title"
                className="h-11 border-[#D7E4E8] bg-white"
              />
            </div>
            <div className="space-y-2">
              <Label>Semester</Label>
              <Select value={semester} onValueChange={setSemester}>
                <SelectTrigger className="h-11 border-[#D7E4E8] bg-white text-[#1B4D5C]">
                  <SelectValue placeholder="Select semester" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="First Semester">First Semester</SelectItem>
                  <SelectItem value="Second Semester">
                    Second Semester
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Level</Label>
              <Select value={level} onValueChange={setLevel}>
                <SelectTrigger className="h-11 border-[#D7E4E8] bg-white text-[#1B4D5C]">
                  <SelectValue placeholder="Select level" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="100">100 Level</SelectItem>
                  <SelectItem value="200">200 Level</SelectItem>
                  <SelectItem value="300">300 Level</SelectItem>
                  <SelectItem value="400">400 Level</SelectItem>
                  <SelectItem value="500">500 Level</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="mt-4 space-y-2">
            <Label>Department</Label>
            <Select value={department} onValueChange={setDepartment}>
              <SelectTrigger className="h-11 border-[#D7E4E8] bg-white text-[#1B4D5C]">
                <SelectValue placeholder="Select department" />
              </SelectTrigger>
              <SelectContent>
                {departments.map((dept) => (
                  <SelectItem key={dept.id} value={dept.id}>
                    {dept.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Button
            onClick={handleAdd}
            disabled={
              isAdding ||
              !code.trim() ||
              !title.trim() ||
              !semester ||
              !level ||
              !department
            }
            className="mt-5 bg-[#3ecf62] hover:bg-[#2bbd52]"
          >
            <Plus className="mr-2 h-4 w-4" />
            {isAdding ? "Adding..." : "Add course"}
          </Button>
        </Card>

        <div className="space-y-4">
          {courses.length === 0 ? (
            <Card className="border border-dashed border-[#D7E4E8] bg-white p-8 text-center">
              <p className="text-zinc-500">No courses yet.</p>
            </Card>
          ) : (
            courses.map((course) => (
              <Card
                key={course.id}
                className="border border-[#E7E9EC] bg-white p-4 shadow-sm"
              >
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h4 className="text-lg font-semibold text-[#1B4D5C]">
                      {course.title}
                    </h4>
                    <p className="text-sm text-zinc-500">
                      {course.code} • {course.level} Level • {course.semester}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    onClick={() => handleDelete(course.id)}
                    className="text-red-500 hover:bg-red-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </Card>
            ))
          )}
        </div>
      </div>
    </AdminPageShell>
  );
}
