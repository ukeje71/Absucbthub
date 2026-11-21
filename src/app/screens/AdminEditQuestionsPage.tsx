import React, { useEffect, useMemo, useState } from "react";
import { Search, Save, CheckCircle2, Loader2 } from "lucide-react";
import { useApp } from "../context/AppContext";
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
import { AdminPageShell } from "../components/AdminPageShell";
import { showAppSuccess, showError } from "../components/AppAlert";

export function AdminEditQuestionsPage() {
  const {
    courses,
    departments,
    academicYears,
    fetchAllQuestions,
    updateQuestion,
  } = useApp();
  const [questions, setQuestions] = useState<any[]>([]);
  const [selectedCourse, setSelectedCourse] = useState("");
  const [selectedDepartment, setSelectedDepartment] = useState("");
  const [selectedYear, setSelectedYear] = useState("");
  const [search, setSearch] = useState("");
  const [selectedQuestionId, setSelectedQuestionId] = useState<string | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    const loadQuestions = async () => {
      setLoading(true);
      try {
        const result = await fetchAllQuestions();
        setQuestions(result);
      } catch (error) {
        showError(
          error,
          "Load questions",
          "QUESTIONS_LOAD_FAILED",
          loadQuestions,
        );
      } finally {
        setLoading(false);
      }
    };

    loadQuestions();
  }, [fetchAllQuestions]);

  const filteredQuestions = useMemo(() => {
    return questions.filter((q) => {
      const matchesCourse = selectedCourse
        ? q.courseId === selectedCourse
        : true;
      const matchesDepartment = selectedDepartment
        ? q.department === selectedDepartment
        : true;
      const matchesYear = selectedYear ? q.year === selectedYear : true;
      const matchesSearch = search
        ? q.question.toLowerCase().includes(search.toLowerCase()) ||
          String(q.questionNumber).includes(search)
        : true;
      return matchesCourse && matchesDepartment && matchesYear && matchesSearch;
    });
  }, [questions, selectedCourse, selectedDepartment, selectedYear, search]);

  const currentQuestion =
    filteredQuestions.find((q) => q.id === selectedQuestionId) ||
    filteredQuestions[0] ||
    null;

  useEffect(() => {
    if (!selectedQuestionId && filteredQuestions[0]) {
      setSelectedQuestionId(filteredQuestions[0].id);
    }
  }, [filteredQuestions, selectedQuestionId]);

  const handleFieldChange = (field: string, value: string | number) => {
    if (!currentQuestion) return;
    const next = { ...currentQuestion, [field]: value };
    setQuestions((prev) =>
      prev.map((q) => (q.id === currentQuestion.id ? next : q)),
    );
  };

  const handleOptionChange = (index: number, value: string) => {
    if (!currentQuestion) return;
    const nextOptions = [...(currentQuestion.options || [])];
    nextOptions[index] = value;
    setQuestions((prev) =>
      prev.map((q) =>
        q.id === currentQuestion.id ? { ...q, options: nextOptions } : q,
      ),
    );
  };

  const handleSave = async () => {
    if (!currentQuestion) return;
    setSaving(true);
    setSaveSuccess(false);
    try {
      await updateQuestion(currentQuestion.id, {
        question: currentQuestion.question,
        options: currentQuestion.options,
        correctAnswer: currentQuestion.correctAnswer,
        explanation: currentQuestion.explanation,
        examFormat: currentQuestion.examFormat,
        questionNumber: currentQuestion.questionNumber,
        category: currentQuestion.category,
      });
      setSaveSuccess(true);
      showAppSuccess(
        "Question updated",
        "Your changes are saved. Students can use the updated question now.",
      );
    } catch (error) {
      showError(error, "Update question", "QUESTIONS_SAVE_FAILED", handleSave);
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminPageShell
      title="Edit Questions"
      subtitle="Browse and modify previously uploaded questions"
    >
      <div className="space-y-6">
        <Card className="border border-[#E7E9EC] bg-white p-5 shadow-sm">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <div className="space-y-2">
              <Label>Course</Label>
              <Select value={selectedCourse} onValueChange={setSelectedCourse}>
                <SelectTrigger className="h-11 border-[#D7E4E8] bg-white text-[#1B4D5C]">
                  <SelectValue placeholder="Course" />
                </SelectTrigger>
                <SelectContent>
                  {courses.map((course) => (
                    <SelectItem key={course.id} value={course.id}>
                      {course.code}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Department</Label>
              <Select
                value={selectedDepartment}
                onValueChange={setSelectedDepartment}
              >
                <SelectTrigger className="h-11 border-[#D7E4E8] bg-white text-[#1B4D5C]">
                  <SelectValue placeholder="Department" />
                </SelectTrigger>
                <SelectContent>
                  {departments.map((department) => (
                    <SelectItem key={department.id} value={department.id}>
                      {department.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Year</Label>
              <Select value={selectedYear} onValueChange={setSelectedYear}>
                <SelectTrigger className="h-11 border-[#D7E4E8] bg-white text-[#1B4D5C]">
                  <SelectValue placeholder="Year" />
                </SelectTrigger>
                <SelectContent>
                  {academicYears.map((year) => (
                    <SelectItem key={year.id} value={year.year}>
                      {year.year}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Search</Label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search question"
                  className="h-11 border-[#D7E4E8] bg-white pl-9"
                />
              </div>
            </div>
          </div>
        </Card>

        {loading ? (
          <Card className="border border-[#E7E9EC] bg-white p-8 text-center">
            <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#3ecf62]" />
          </Card>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
            <Card className="border border-[#E7E9EC] bg-white p-4 shadow-sm">
              <h3 className="mb-3 text-sm font-bold uppercase tracking-[0.16em] text-[#1B4D5C]">
                Questions
              </h3>
              <div className="space-y-2">
                {filteredQuestions.length === 0 ? (
                  <p className="text-sm text-zinc-500">
                    No matching questions found.
                  </p>
                ) : (
                  filteredQuestions.map((question) => (
                    <button
                      key={question.id}
                      onClick={() => setSelectedQuestionId(question.id)}
                      className={`w-full rounded-sm border p-3 text-left transition ${
                        currentQuestion?.id === question.id
                          ? "border-[#3ecf62] bg-[#E9F9F1]"
                          : "border-[#E7E9EC] bg-[#F9FAFB]"
                      }`}
                    >
                      <p className="text-xs font-semibold uppercase text-zinc-500">
                        Q{question.questionNumber}
                      </p>
                      <p className="mt-1 line-clamp-3 text-sm text-[#1B4D5C]">
                        {question.question}
                      </p>
                    </button>
                  ))
                )}
              </div>
            </Card>

            {currentQuestion ? (
              <Card className="border border-[#E7E9EC] bg-white p-5 shadow-sm">
                <div className="mb-5 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">
                      Question {currentQuestion.questionNumber}
                    </p>
                    <h3 className="text-xl font-semibold text-[#1B4D5C]">
                      Edit question
                    </h3>
                  </div>
                  {saveSuccess && (
                    <div className="flex items-center gap-2 rounded-sm bg-[#E9F9F1] px-3 py-1 text-sm font-medium text-[#1B4D5C]">
                      <CheckCircle2 className="h-4 w-4 text-[#3ecf62]" /> Saved
                    </div>
                  )}
                </div>

                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>Question text</Label>
                    <textarea
                      value={currentQuestion.question}
                      onChange={(e) =>
                        handleFieldChange("question", e.target.value)
                      }
                      rows={5}
                      className="min-h-[120px] w-full resize-y rounded-sm border border-[#D7E4E8] bg-white p-3 text-sm text-[#1B4D5C]"
                    />
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-2">
                      <Label>Question number</Label>
                      <Input
                        type="number"
                        value={currentQuestion.questionNumber}
                        onChange={(e) =>
                          handleFieldChange(
                            "questionNumber",
                            Number(e.target.value) || 1,
                          )
                        }
                        className="h-11 border-[#D7E4E8] bg-white"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Exam format</Label>
                      <Select
                        value={currentQuestion.examFormat}
                        onValueChange={(value) =>
                          handleFieldChange("examFormat", value)
                        }
                      >
                        <SelectTrigger className="h-11 border-[#D7E4E8] bg-white text-[#1B4D5C]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="objective">Objective</SelectItem>
                          <SelectItem value="theory">Theory</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {currentQuestion.examFormat === "objective" && (
                    <div className="space-y-3">
                      <Label>Options A–E</Label>
                      {currentQuestion.options?.map(
                        (option: string, index: number) => (
                          <div key={index} className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() =>
                                handleFieldChange("correctAnswer", index)
                              }
                              className={`flex h-9 w-9 items-center justify-center rounded-sm text-sm font-semibold ${
                                currentQuestion.correctAnswer === index
                                  ? "bg-[#3ecf62] text-white"
                                  : "bg-[#E9F9F1] text-[#1B4D5C]"
                              }`}
                            >
                              {String.fromCharCode(65 + index)}
                            </button>
                            <Input
                              value={option || ""}
                              onChange={(e) =>
                                handleOptionChange(index, e.target.value)
                              }
                              className="h-11 border-[#D7E4E8] bg-white"
                            />
                          </div>
                        ),
                      )}
                    </div>
                  )}

                  <div className="space-y-2">
                    <Label>Correct answer index</Label>
                    <Input
                      type="number"
                      min={0}
                      max={4}
                      value={currentQuestion.correctAnswer ?? 0}
                      onChange={(e) =>
                        handleFieldChange(
                          "correctAnswer",
                          Number(e.target.value) || 0,
                        )
                      }
                      className="h-11 border-[#D7E4E8] bg-white"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Explanation</Label>
                    <textarea
                      value={currentQuestion.explanation || ""}
                      onChange={(e) =>
                        handleFieldChange("explanation", e.target.value)
                      }
                      rows={4}
                      className="min-h-[100px] w-full resize-y rounded-sm border border-[#D7E4E8] bg-white p-3 text-sm text-[#1B4D5C]"
                    />
                  </div>

                  <Button
                    onClick={handleSave}
                    disabled={saving}
                    className="bg-[#3ecf62] hover:bg-[#2bbd52]"
                  >
                    {saving ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <Save className="mr-2 h-4 w-4" />
                        Save Changes
                      </>
                    )}
                  </Button>
                </div>
              </Card>
            ) : (
              <Card className="border border-dashed border-[#D7E4E8] bg-white p-8 text-center">
                <p className="text-zinc-500">
                  No questions match the selected filters.
                </p>
              </Card>
            )}
          </div>
        )}
      </div>
    </AdminPageShell>
  );
}
