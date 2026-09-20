import React, { useState } from "react";
import {
  BookOpen,
  CheckCircle,
  FileText,
  GripVertical,
  Loader2,
  Plus,
  Settings,
  Trash2,
} from "lucide-react";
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
import { toast } from "sonner";
import { useApp } from "../context/AppContext";
import { generateAnswerForQuestion } from "../../lib/ai";
import { AdminPageShell } from "../components/AdminPageShell";

export function AdminUploadQuestionsPage() {
  const { courses, faculties, departments, academicYears, saveQuestionSet } =
    useApp() as any;

  const [selectedCourse, setSelectedCourse] = useState("");
  const [selectedYear, setSelectedYear] = useState("");
  const [selectedFacultyId, setSelectedFacultyId] = useState("");
  const [selectedDepartmentId, setSelectedDepartmentId] = useState("");
  const [examFormat, setExamFormat] = useState<"objective" | "theory">(
    "objective",
  );
  const [isGeneratingAnswers, setIsGeneratingAnswers] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [questions, setQuestions] = useState<
    {
      id: string;
      number: number;
      text: string;
      options: string[];
      correctAnswer: number;
      explanation: string;
      category?: string;
      examFormat: "objective" | "theory";
    }[]
  >([]);

  const updateQuestion = (
    id: string,
    field:
      | "number"
      | "text"
      | "options"
      | "correctAnswer"
      | "explanation"
      | "category"
      | "examFormat"
      | "optionIndex",
    value: string | number | string[],
    optionIdx?: number,
  ) => {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.id !== id) return q;
        if (field === "optionIndex" && optionIdx !== undefined) {
          const newOptions = [...q.options];
          newOptions[optionIdx] = value as string;
          return { ...q, options: newOptions };
        }
        return { ...q, [field]: value };
      }),
    );
  };

  const deleteQuestion = (id: string) => {
    setQuestions((prev) => prev.filter((q) => q.id !== id));
  };

  const addNewQuestion = () => {
    const maxNumber =
      questions.length > 0 ? Math.max(...questions.map((q) => q.number)) : 0;
    setQuestions((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        number: maxNumber + 1,
        text: "",
        options: ["", "", "", "", ""],
        correctAnswer: 0,
        explanation: "",
        category: "",
        examFormat: "objective",
      },
    ]);
  };

  const generateAnswers = async () => {
    if (questions.length === 0) {
      toast.error("No parsed questions available to generate answers");
      return;
    }

    setIsGeneratingAnswers(true);

    try {
      const enrichedQuestions = await Promise.all(
        questions.map(async (q) => {
          if (q.examFormat === "theory") return q;
          const aiResult = await generateAnswerForQuestion(
            q.text,
            selectedCourse,
            selectedYear,
          );
          return {
            ...q,
            options: q.options.some((o) => o.trim())
              ? q.options
              : aiResult.options,
            correctAnswer: q.correctAnswer || aiResult.correctAnswer,
            explanation: q.explanation || aiResult.explanation,
          };
        }),
      );

      setQuestions(enrichedQuestions);
      toast.success(
        "Multiple-choice options generated. Review and edit before saving.",
      );
    } catch (error) {
      console.error("Answer generation error:", error);
      toast.error("Failed to generate options. Check if backend is running.");
    } finally {
      setIsGeneratingAnswers(false);
    }
  };

  const handleFinalUpload = async () => {
    if (!selectedCourse || !selectedYear) {
      toast.error("Please select a course and academic year");
      return;
    }
    if (!selectedFacultyId || !selectedDepartmentId) {
      toast.error("Please select faculty and department");
      return;
    }
    if (questions.length === 0) {
      toast.error("No questions to upload");
      return;
    }

    const invalidQuestions = questions.filter((q) => {
      if (!q.text.trim()) return true;
      if (
        q.examFormat === "objective" &&
        q.options.filter((opt) => opt.trim()).length < 4
      )
        return true;
      if (!q.explanation.trim()) return true;
      return false;
    });

    if (invalidQuestions.length > 0) {
      toast.error(
        "All questions must have text, at least 4 options for objective questions, and an explanation.",
      );
      return;
    }

    setIsUploading(true);

    try {
      const payload = questions
        .slice()
        .sort((a, b) => a.number - b.number)
        .map((q) => ({
          questionNumber: q.number,
          question: q.text,
          options: q.options,
          correctAnswer: q.correctAnswer,
          explanation: q.explanation,
          category: q.category || undefined,
          examFormat: q.examFormat,
          faculty: selectedFacultyId,
          department: selectedDepartmentId,
        }));

      await saveQuestionSet(selectedCourse, selectedYear, payload);
      toast.success(`${questions.length} questions saved successfully!`);
      setQuestions([]);
      setSelectedCourse("");
      setSelectedYear("");
      setSelectedFacultyId("");
      setSelectedDepartmentId("");
      setExamFormat("objective");
    } catch (error) {
      console.error("Upload error:", error);
      toast.error("Failed to save questions");
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <AdminPageShell
      title="Upload Questions"
      subtitle="Question intake for courses and past papers"
    >
      <div className="space-y-6">
        <Card className="border border-[#E7E9EC] bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3 mb-6">
            <div className="flex h-12 w-12 items-center justify-center rounded-sm bg-[#E9F9F1]">
              <Settings className="h-6 w-6 text-[#3ecf62]" />
            </div>
            <div>
              <h3 className="text-xl font-semibold text-[#1B4D5C]">
                Question Metadata
              </h3>
              <p className="text-sm text-zinc-500">
                Select the course, year, and admin grouping.
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label>Faculty</Label>
              <Select
                value={selectedFacultyId}
                onValueChange={setSelectedFacultyId}
              >
                <SelectTrigger className="h-11 border-[#D7E4E8] bg-white text-[#1B4D5C]">
                  <SelectValue placeholder="Choose faculty" />
                </SelectTrigger>
                <SelectContent>
                  {faculties.map((faculty: any) => (
                    <SelectItem key={faculty.id} value={faculty.id}>
                      {faculty.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Department</Label>
              <Select
                value={selectedDepartmentId}
                onValueChange={setSelectedDepartmentId}
              >
                <SelectTrigger className="h-11 border-[#D7E4E8] bg-white text-[#1B4D5C]">
                  <SelectValue placeholder="Choose department" />
                </SelectTrigger>
                <SelectContent>
                  {departments.map((dept: any) => (
                    <SelectItem key={dept.id} value={dept.id}>
                      {dept.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Course</Label>
              <Select value={selectedCourse} onValueChange={setSelectedCourse}>
                <SelectTrigger className="h-11 border-[#D7E4E8] bg-white text-[#1B4D5C]">
                  <SelectValue placeholder="Choose a course" />
                </SelectTrigger>
                <SelectContent>
                  {courses.map((course: any) => (
                    <SelectItem key={course.id} value={course.id}>
                      {course.code} - {course.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Academic Year</Label>
              <Select value={selectedYear} onValueChange={setSelectedYear}>
                <SelectTrigger className="h-11 border-[#D7E4E8] bg-white text-[#1B4D5C]">
                  <SelectValue placeholder="Select year" />
                </SelectTrigger>
                <SelectContent>
                  {academicYears.map((year: any) => (
                    <SelectItem key={year.id} value={year.year}>
                      {year.year}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </Card>

        <Card className="border border-[#E7E9EC] bg-white p-5 shadow-sm">
          <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-xl font-semibold text-[#1B4D5C]">
                Questions to Upload ({questions.length})
              </h3>
              <p className="text-sm text-zinc-500">
                Add questions manually and keep the answer explanations
                complete.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                onClick={generateAnswers}
                variant="outline"
                className="border-[#D7E4E8] text-[#1B4D5C] hover:bg-[#F4FBF6]"
                disabled={isGeneratingAnswers || questions.length === 0}
              >
                {isGeneratingAnswers ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Generating...
                  </>
                ) : (
                  "Generate Answers"
                )}
              </Button>
              <Button
                onClick={addNewQuestion}
                className="bg-[#3ecf62] hover:bg-[#2bbd52]"
              >
                <Plus className="mr-2 h-4 w-4" />
                Add Question
              </Button>
            </div>
          </div>

          {questions.length === 0 ? (
            <div className="rounded-sm border border-dashed border-[#D7E4E8] bg-[#F7FBF8] p-10 text-center">
              <BookOpen className="mx-auto mb-3 h-10 w-10 text-[#3ecf62]" />
              <h4 className="text-lg font-medium text-[#1B4D5C]">
                No questions yet
              </h4>
              <p className="mt-2 text-sm text-zinc-500">
                Click “Add Question” to start building the set.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {questions.map((q) => (
                <div
                  key={q.id}
                  className="rounded-sm border border-[#E7E9EC] bg-[#F9FAFB] p-4"
                >
                  <div className="mb-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex h-8 w-8 items-center justify-center rounded-sm bg-[#E9F9F1]">
                        <GripVertical className="h-4 w-4 text-[#3ecf62]" />
                      </div>
                      <span className="text-sm font-semibold text-[#1B4D5C]">
                        Question
                      </span>
                      <input
                        type="number"
                        value={q.number}
                        onChange={(e) =>
                          updateQuestion(
                            q.id,
                            "number",
                            Number(e.target.value) || 1,
                          )
                        }
                        className="w-16 rounded-sm border border-[#D7E4E8] bg-white px-2 py-1 text-center text-sm text-[#1B4D5C]"
                      />
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => deleteQuestion(q.id)}
                      className="text-red-500 hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-2">
                      <Label>Exam Format</Label>
                      <Select
                        value={q.examFormat}
                        onValueChange={(value) =>
                          updateQuestion(
                            q.id,
                            "examFormat",
                            value as "objective" | "theory",
                          )
                        }
                      >
                        <SelectTrigger className="h-10 border-[#D7E4E8] bg-white text-[#1B4D5C]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="objective">Objective</SelectItem>
                          <SelectItem value="theory">Theory</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Category (optional)</Label>
                      <Input
                        value={q.category || ""}
                        onChange={(e) =>
                          updateQuestion(q.id, "category", e.target.value)
                        }
                        placeholder="e.g., Chapter 1"
                        className="h-10 border-[#D7E4E8] bg-white text-[#1B4D5C]"
                      />
                    </div>
                  </div>

                  <div className="mt-4 space-y-2">
                    <Label>Question Text</Label>
                    <textarea
                      value={q.text}
                      onChange={(e) =>
                        updateQuestion(q.id, "text", e.target.value)
                      }
                      rows={4}
                      className="min-h-[110px] w-full resize-y rounded-sm border border-[#D7E4E8] bg-white p-3 text-sm text-[#1B4D5C]"
                      placeholder="Enter question text here..."
                    />
                  </div>

                  {q.examFormat === "objective" && (
                    <div className="mt-4 space-y-3">
                      <Label className="flex items-center gap-2 text-[#1B4D5C]">
                        <CheckCircle className="h-4 w-4 text-[#3ecf62]" />{" "}
                        Multiple-choice options
                      </Label>
                      {q.options.map((option, optionIdx) => {
                        const letters = ["A", "B", "C", "D", "E"];
                        const isCorrect = q.correctAnswer === optionIdx;
                        return (
                          <div key={optionIdx} className="flex gap-3">
                            <button
                              type="button"
                              onClick={() =>
                                updateQuestion(q.id, "correctAnswer", optionIdx)
                              }
                              className={`flex h-10 w-10 items-center justify-center rounded-sm text-sm font-semibold ${
                                isCorrect
                                  ? "bg-[#3ecf62] text-white"
                                  : "bg-[#E9F9F1] text-[#1B4D5C]"
                              }`}
                            >
                              {letters[optionIdx]}
                            </button>
                            <input
                              type="text"
                              value={option}
                              onChange={(e) =>
                                updateQuestion(
                                  q.id,
                                  "optionIndex",
                                  e.target.value,
                                  optionIdx,
                                )
                              }
                              className="flex-1 rounded-sm border border-[#D7E4E8] bg-white px-3 py-2 text-sm text-[#1B4D5C]"
                              placeholder={`Option ${letters[optionIdx]}`}
                            />
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="mt-4 space-y-2">
                    <Label className="flex items-center gap-2 text-[#1B4D5C]">
                      <FileText className="h-4 w-4 text-[#3ecf62]" />{" "}
                      Explanation
                    </Label>
                    <textarea
                      value={q.explanation}
                      onChange={(e) =>
                        updateQuestion(q.id, "explanation", e.target.value)
                      }
                      rows={3}
                      className="min-h-[90px] w-full resize-y rounded-sm border border-[#D7E4E8] bg-white p-3 text-sm text-[#1B4D5C]"
                      placeholder="Explain why the answer is correct"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {questions.length > 0 && (
            <div className="mt-6 border-t border-[#E7E9EC] pt-5">
              <Button
                onClick={handleFinalUpload}
                disabled={
                  !selectedCourse ||
                  !selectedYear ||
                  !selectedFacultyId ||
                  !selectedDepartmentId ||
                  isUploading
                }
                className="h-12 w-full bg-[#3ecf62] hover:bg-[#2bbd52]"
              >
                {isUploading ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                    Uploading {questions.length} Questions...
                  </>
                ) : (
                  `Upload ${questions.length} Questions`
                )}
              </Button>
            </div>
          )}
        </Card>
      </div>
    </AdminPageShell>
  );
}
