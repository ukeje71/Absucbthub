import React, { useMemo, useState } from "react";
import { BookOpen, Copy, Loader2, Plus, Trash2 } from "lucide-react";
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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "../components/ui/sheet";
import { useApp } from "../context/AppContext";
import type { Course } from "../context/AppContext";
import { AdminPageShell } from "../components/AdminPageShell";
import { showAppSuccess, showCatalogAlert, showError } from "../components/AppAlert";
import { copyCourseBatch, type CourseCopyProgress } from "../../lib/adminContent";
import { fetchQuestionCountForCourse } from "../../lib/questionStorage";

type CopyStage = "select" | "confirm" | "progress" | "result";

export function AdminCoursesPage() {
  const {
    courses,
    departments,
    faculties,
    addCourse,
    deleteCourse,
    refreshCourses,
  } = useApp();
  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [semester, setSemester] = useState("");
  const [level, setLevel] = useState("");
  const [department, setDepartment] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const [copyCourse, setCopyCourse] = useState<Course | null>(null);
  const [copyStage, setCopyStage] = useState<CopyStage>("select");
  const [copyDepartmentIds, setCopyDepartmentIds] = useState<string[]>([]);
  const [copyQuestionCount, setCopyQuestionCount] = useState(0);
  const [loadingCopyCount, setLoadingCopyCount] = useState(false);
  const [copyBusy, setCopyBusy] = useState(false);
  const [copyResults, setCopyResults] = useState<CourseCopyProgress[]>([]);

  const targetGroups = useMemo(
    () =>
      faculties
        .map((faculty) => ({
          faculty,
          departments: departments.filter(
            (target) =>
              target.facultyId === faculty.id &&
              target.id !== copyCourse?.department,
          ),
        }))
        .filter((group) => group.departments.length > 0),
    [copyCourse?.department, departments, faculties],
  );

  const resetCopy = () => {
    setCopyCourse(null);
    setCopyStage("select");
    setCopyDepartmentIds([]);
    setCopyResults([]);
    setCopyQuestionCount(0);
    setLoadingCopyCount(false);
  };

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
        `${code.trim()} — ${title.trim()} is now available.`,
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

  const openCopySheet = async (course: Course) => {
    setCopyCourse(course);
    setCopyStage("select");
    setCopyDepartmentIds([]);
    setCopyResults([]);
    setLoadingCopyCount(true);
    try {
      setCopyQuestionCount(await fetchQuestionCountForCourse(course.id));
    } catch (error) {
      showError(error, "Load course question count", "QUESTIONS_LOAD_FAILED");
      resetCopy();
    } finally {
      setLoadingCopyCount(false);
    }
  };

  const toggleTargetDepartment = (departmentId: string) => {
    setCopyDepartmentIds((current) =>
      current.includes(departmentId)
        ? current.filter((id) => id !== departmentId)
        : [...current, departmentId],
    );
  };

  const runCopy = async () => {
    if (!copyCourse || copyBusy) return;
    setCopyBusy(true);
    setCopyStage("progress");
    try {
      let pendingIds = copyDepartmentIds.filter((departmentId) => {
        const result = copyResults.find(
          (item) => item.departmentId === departmentId,
        );
        return result?.status !== "complete" && result?.status !== "skipped";
      });

      while (pendingIds.length > 0) {
        const { results } = await copyCourseBatch(copyCourse.id, pendingIds);
        setCopyResults((current) => {
          const byDepartment = new Map(
            current.map((item) => [item.departmentId, item]),
          );
          results.forEach((result) => byDepartment.set(result.departmentId, result));
          return copyDepartmentIds
            .map((id) => byDepartment.get(id))
            .filter((result): result is CourseCopyProgress => Boolean(result));
        });
        const finishedIds = new Set(
          results
            .filter(
              (result) =>
                result.status === "complete" || result.status === "skipped",
            )
            .map((result) => result.departmentId),
        );
        pendingIds = pendingIds.filter((id) => !finishedIds.has(id));
      }
      setCopyStage("result");
      try {
        await refreshCourses();
      } catch (refreshError) {
        showError(refreshError, "Refresh course catalog", "CATALOG_LOAD_FAILED");
      }
    } catch (error) {
      showError(error, "Copy course", "DB_SAVE_FAILED");
    } finally {
      setCopyBusy(false);
    }
  };

  const sourceDepartmentName = (course: Course) => {
    const sourceCourse = courses.find((item) => item.id === course.copiedFrom);
    return departments.find((item) => item.id === sourceCourse?.department)?.name;
  };

  return (
    <AdminPageShell
      title="Courses"
      subtitle="Manage course catalog and assignments"
    >
      <div className="space-y-6">
        <Card className="border border-[#E7E9EC] bg-white p-5 shadow-sm">
          <div className="mb-5 flex items-center gap-3">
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
                onChange={(event) => setCode(event.target.value)}
                placeholder="e.g. CSC 101"
                className="h-11 border-[#D7E4E8] bg-white"
              />
            </div>
            <div className="space-y-2">
              <Label>Course title</Label>
              <Input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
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
                  <SelectItem value="Second Semester">Second Semester</SelectItem>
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
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h4 className="text-lg font-semibold text-[#1B4D5C]">
                      {course.title}
                    </h4>
                    <p className="text-sm text-zinc-500">
                      {course.code} • {course.level} Level • {course.semester}
                    </p>
                    {course.copiedFrom && (
                      <p className="mt-1 text-xs text-zinc-500">
                        Copied from {sourceDepartmentName(course) || "another department"}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => void openCopySheet(course)}
                      aria-label={`Assign ${course.code} to another department`}
                      className="min-h-11 border-[#D7E4E8] px-3 text-[#1B4D5C]"
                    >
                      <Copy className="mr-2 h-4 w-4" />
                      Assign
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => handleDelete(course.id)}
                      aria-label={`Delete ${course.code}`}
                      className="min-h-11 w-11 p-0 text-red-500 hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </Card>
            ))
          )}
        </div>
      </div>

      <Sheet
        open={Boolean(copyCourse)}
        onOpenChange={(open) => {
          if (!open && !copyBusy) resetCopy();
        }}
      >
        <SheetContent
          side="bottom"
          className="z-[70] mx-auto max-h-[88dvh] w-full max-w-xl rounded-t-2xl p-0"
        >
          <SheetHeader className="border-b border-[#E7E9EC] pr-12">
            <SheetTitle className="text-lg text-[#1B4D5C]">
              {copyStage === "select" && "Assign to department"}
              {copyStage === "confirm" && "Confirm independent copies"}
              {copyStage === "progress" && "Copying course"}
              {copyStage === "result" && "Copy results"}
            </SheetTitle>
            <SheetDescription>
              {copyCourse?.code} — {copyCourse?.title}
            </SheetDescription>
          </SheetHeader>

          <div className="max-h-[58dvh] space-y-4 overflow-y-auto px-4 py-4">
            {copyStage === "select" && (
              <>
                <p className="text-sm text-zinc-600">
                  Select one or more departments. Each receives an independent,
                  editable copy.
                </p>
                {loadingCopyCount ? (
                  <div className="flex items-center gap-2 py-4 text-sm text-zinc-500">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Counting questions...
                  </div>
                ) : (
                  <p className="text-sm font-medium text-[#1B4D5C]">
                    {copyQuestionCount}{" "}
                    {copyQuestionCount === 1 ? "question" : "questions"}
                  </p>
                )}
                {targetGroups.length === 0 ? (
                  <p className="rounded-md border border-dashed p-4 text-sm text-zinc-500">
                    No other departments are available.
                  </p>
                ) : (
                  targetGroups.map(({ faculty, departments: grouped }) => (
                    <fieldset key={faculty.id} className="space-y-2">
                      <legend className="pb-1 text-sm font-semibold text-[#1B4D5C]">
                        {faculty.name}
                      </legend>
                      {grouped.map((target) => (
                        <label
                          key={target.id}
                          className="flex min-h-12 cursor-pointer items-center gap-3 rounded-md border border-[#E7E9EC] px-3 py-2"
                        >
                          <input
                            type="checkbox"
                            checked={copyDepartmentIds.includes(target.id)}
                            onChange={() => toggleTargetDepartment(target.id)}
                            className="h-5 w-5 accent-[#3ecf62]"
                          />
                          <span className="text-sm text-[#1B4D5C]">
                            {target.name}
                          </span>
                        </label>
                      ))}
                    </fieldset>
                  ))
                )}
              </>
            )}

            {copyStage === "confirm" && (
              <>
                <p className="text-sm text-zinc-600">
                  Create a separate copy of <strong>{copyCourse?.title}</strong>{" "}
                  with {copyQuestionCount} questions for:
                </p>
                <ul className="list-inside list-disc space-y-2 text-sm text-[#1B4D5C]">
                  {copyDepartmentIds.map((id) => (
                    <li key={id}>
                      {departments.find((target) => target.id === id)?.name || id}
                    </li>
                  ))}
                </ul>
                <p className="text-xs text-zinc-500">
                  Existing copies will be skipped. This does not overwrite any
                  department&apos;s questions.
                </p>
              </>
            )}

            {(copyStage === "progress" || copyStage === "result") && (
              <div className="space-y-3">
                {copyDepartmentIds.map((id) => {
                  const target = departments.find((item) => item.id === id);
                  const result = copyResults.find(
                    (item) => item.departmentId === id,
                  );
                  const total = result?.totalQuestionCount ?? copyQuestionCount;
                  const complete =
                    result?.status === "complete" ||
                    result?.status === "skipped";
                  return (
                    <Card key={id} className="space-y-2 border border-[#E7E9EC] p-3">
                      <div className="flex items-center justify-between gap-3">
                        <p className="font-medium text-[#1B4D5C]">
                          {target?.name || result?.departmentName || id}
                        </p>
                        {copyBusy && !complete && (
                          <Loader2 className="h-4 w-4 animate-spin text-[#3ecf62]" />
                        )}
                      </div>
                      {result?.status === "skipped" ? (
                        <p className="text-sm text-amber-700">
                          Skipped — a copy already exists (
                          {result.copiedQuestionCount} questions).
                        </p>
                      ) : (
                        <>
                          <p className="text-sm text-zinc-600">
                            {result?.status === "complete"
                              ? `Copied ${result.copiedQuestionCount} questions to ${target?.name || result.departmentName}.`
                              : `${result?.copiedQuestionCount || 0} of ${total} questions copied`}
                          </p>
                          {result?.status !== "complete" && (
                            <div
                              className="h-2 overflow-hidden rounded-full bg-zinc-100"
                              role="progressbar"
                              aria-valuemin={0}
                              aria-valuemax={total || 1}
                              aria-valuenow={result?.copiedQuestionCount || 0}
                            >
                              <div
                                className="h-full bg-[#3ecf62] transition-all"
                                style={{
                                  width: `${total ? Math.min(100, ((result?.copiedQuestionCount || 0) / total) * 100) : 0}%`,
                                }}
                              />
                            </div>
                          )}
                        </>
                      )}
                    </Card>
                  );
                })}
              </div>
            )}
          </div>

          <SheetFooter className="border-t border-[#E7E9EC] bg-white">
            {copyStage === "select" && (
              <Button
                type="button"
                onClick={() => setCopyStage("confirm")}
                disabled={
                  loadingCopyCount ||
                  copyDepartmentIds.length === 0 ||
                  targetGroups.length === 0
                }
                className="min-h-12 bg-[#3ecf62] text-white hover:bg-[#2bbd52]"
              >
                Review {copyDepartmentIds.length || ""} target
                {copyDepartmentIds.length === 1 ? "" : "s"}
              </Button>
            )}
            {copyStage === "confirm" && (
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCopyStage("select")}
                  className="min-h-12 border-[#D7E4E8]"
                >
                  Back
                </Button>
                <Button
                  type="button"
                  onClick={() => void runCopy()}
                  className="min-h-12 bg-[#3ecf62] text-white hover:bg-[#2bbd52]"
                >
                  Confirm copy
                </Button>
              </div>
            )}
            {copyStage === "progress" && (
              <Button
                type="button"
                onClick={() => void runCopy()}
                disabled={copyBusy}
                className="min-h-12 bg-[#1B4D5C] text-white"
              >
                {copyBusy ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Copying...
                  </>
                ) : (
                  "Resume copy"
                )}
              </Button>
            )}
            {copyStage === "result" && (
              <Button
                type="button"
                onClick={resetCopy}
                className="min-h-12 bg-[#3ecf62] text-white hover:bg-[#2bbd52]"
              >
                Done
              </Button>
            )}
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </AdminPageShell>
  );
}
