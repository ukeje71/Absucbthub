import React, { useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle,
  FileText,
  GripVertical,
  Loader2,
  Plus,
  Settings,
  Trash2,
  UploadCloud,
  Wand2,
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
import {
  showAppSuccess,
  showCatalogAlert,
  showError,
} from "../components/AppAlert";
import { useApp } from "../context/AppContext";
import {
  answerQuestionsFromExtraction,
  extractQuestionsFromDocument,
  generateAnswerForQuestion,
  type ExtractedQuestion,
  type QuestionOptionKey,
} from "../../lib/ai";
import { AdminPageShell } from "../components/AdminPageShell";

type AiReviewQuestion = {
  id: string;
  questionNumber: number;
  questionText: string;
  options: Record<QuestionOptionKey, string | null>;
  type: "" | "objective" | "theory";
  modelAnswer?: string;
  markingPoints?: string;
  flagged?: "duplicate" | "possible missing questions" | "verify formatting";
  correctAnswer?: QuestionOptionKey;
  explanation?: string;
  confidence?: "high" | "low";
};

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
  const [isProcessingDocument, setIsProcessingDocument] = useState(false);
  const [isProcessingAiAnswers, setIsProcessingAiAnswers] = useState(false);
  const [aiReviewQuestions, setAiReviewQuestions] = useState<
    AiReviewQuestion[]
  >([]);
  const [uploadedAiFileName, setUploadedAiFileName] = useState("");
  const [processingStatus, setProcessingStatus] = useState("");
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
      modelAnswer?: string;
      markingPoints?: string;
    }[]
  >([]);

  const availableDepartments = departments.filter(
    (department: any) => department.facultyId === selectedFacultyId,
  );
  const availableCourses = courses.filter(
    (course: any) => course.department === selectedDepartmentId,
  );

  const normalizeAiQuestion = (
    question: ExtractedQuestion,
  ): AiReviewQuestion => ({
    id: crypto.randomUUID(),
    questionNumber: question.questionNumber,
    questionText: question.questionText,
    options: {
      A: question.options?.A ?? null,
      B: question.options?.B ?? null,
      C: question.options?.C ?? null,
      D: question.options?.D ?? null,
      E: question.options?.E ?? null,
    },
    type: "",
    modelAnswer: "",
    markingPoints: "",
    flagged: question.flagged,
  });

  const mapAiQuestionToManual = (question: AiReviewQuestion) => ({
    id: question.id,
    number: question.questionNumber,
    text: question.questionText,
    options: ["A", "B", "C", "D", "E"].map(
      (letter) => question.options[letter as QuestionOptionKey] ?? "",
    ),
    correctAnswer:
      question.correctAnswer && question.correctAnswer in question.options
        ? ["A", "B", "C", "D", "E"].indexOf(question.correctAnswer)
        : 0,
    explanation: question.explanation || "",
    category: "AI reviewed",
    examFormat: question.type as "objective" | "theory",
    modelAnswer: question.modelAnswer || "",
    markingPoints: question.markingPoints || "",
  });

  const handleAiFileUpload = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const fileList = Array.from(event.target.files ?? []);
    if (fileList.length === 0) return;

    const names = fileList.map((file) => file.name);
    setUploadedAiFileName(names.join(", "));
    setProcessingStatus(
      `Processing ${fileList.length} file${fileList.length > 1 ? "s" : ""}...`,
    );
    setIsProcessingDocument(true);

    try {
      const extractedQuestions = await extractQuestionsFromDocument(fileList);
      const mappedQuestions = extractedQuestions.map(normalizeAiQuestion);
      setAiReviewQuestions(mappedQuestions);
      showAppSuccess(
        "Questions extracted",
        `${mappedQuestions.length} questions are ready for review and saving.`,
      );
    } catch (error) {
      showError(
        error,
        "Extract document questions",
        "QUESTIONS_EXTRACT_FAILED",
      );
      setAiReviewQuestions([]);
      setUploadedAiFileName("");
    } finally {
      setIsProcessingDocument(false);
      setProcessingStatus("");
      event.target.value = "";
    }
  };

  const generateAnswersForReviewedQuestions = async () => {
    if (aiReviewQuestions.length === 0) {
      showCatalogAlert("VALIDATION_REQUIRED");
      return;
    }

    if (aiReviewQuestions.some((question) => !question.type)) {
      showCatalogAlert("VALIDATION_REQUIRED");
      return;
    }

    setIsProcessingAiAnswers(true);
    setProcessingStatus("Generating answers for the extracted batch...");

    try {
      const extractedPayload = aiReviewQuestions.map((question) => ({
        questionNumber: question.questionNumber,
        questionText: question.questionText,
        options: question.options,
        type: question.type as "objective" | "theory",
      }));

      const aiAnswers = await answerQuestionsFromExtraction(extractedPayload);

      const updatedQuestions = aiReviewQuestions.map((question) => {
        const match = aiAnswers.find(
          (answer) => answer.questionNumber === question.questionNumber,
        );

        return {
          ...question,
          correctAnswer: match?.correctAnswer || question.correctAnswer,
          explanation: match?.explanation || question.explanation || "",
          confidence: match?.confidence || question.confidence || "low",
          type: question.type,
          modelAnswer: match?.modelAnswer || question.modelAnswer || "",
          markingPoints: match?.markingPoints || question.markingPoints || "",
        };
      });

      setAiReviewQuestions(updatedQuestions);
      showAppSuccess(
        "AI answers generated",
        "Review and edit the answers before saving.",
      );
    } catch (error) {
      showError(error, "Generate AI answers", "AI_FAILED", generateAnswersForReviewedQuestions);
    } finally {
      setIsProcessingAiAnswers(false);
      setProcessingStatus("");
    }
  };

  const saveReviewedAiQuestions = async () => {
    if (aiReviewQuestions.length === 0) {
      showCatalogAlert("VALIDATION_REQUIRED");
      return;
    }

    if (!selectedCourse || !selectedYear) {
      showCatalogAlert("VALIDATION_REQUIRED");
      return;
    }

    if (!selectedFacultyId || !selectedDepartmentId) {
      showCatalogAlert("VALIDATION_REQUIRED");
      return;
    }

    if (aiReviewQuestions.some((question) => !question.type)) {
      showCatalogAlert("VALIDATION_REQUIRED");
      return;
    }

    const payload = aiReviewQuestions
      .map((question) => {
        const validOptions = ["A", "B", "C", "D", "E"]
          .map((letter) => question.options[letter as QuestionOptionKey] ?? "")
          .filter((option) => option.trim().length > 0);

        if (!question.questionText.trim() || !question.type) {
          return null;
        }

        if (question.type === "theory") {
          if (!question.modelAnswer?.trim()) {
            return null;
          }

          return {
            questionNumber: question.questionNumber,
            question: question.questionText,
            options: ["A", "B", "C", "D", "E"].map(
              (letter) => question.options[letter as QuestionOptionKey] ?? "",
            ),
            correctAnswer: 0,
            explanation: question.explanation || "",
            type: "theory" as const,
            modelAnswer: question.modelAnswer || "",
            markingPoints: question.markingPoints || "",
            category: "AI reviewed",
            examFormat: "theory" as const,
            faculty: selectedFacultyId,
            department: selectedDepartmentId,
          };
        }

        if (validOptions.length < 2) {
          return null;
        }

        const answerIndex = question.correctAnswer
          ? ["A", "B", "C", "D", "E"].indexOf(question.correctAnswer)
          : 0;

        return {
          questionNumber: question.questionNumber,
          question: question.questionText,
          options: ["A", "B", "C", "D", "E"].map(
            (letter) => question.options[letter as QuestionOptionKey] ?? "",
          ),
          correctAnswer: answerIndex,
          explanation: question.explanation || "",
          type: "objective" as const,
          modelAnswer: "",
          markingPoints: "",
          category: "AI reviewed",
          examFormat: "objective" as const,
          faculty: selectedFacultyId,
          department: selectedDepartmentId,
        };
      })
      .filter(
        (question): question is NonNullable<typeof question> =>
          question !== null,
      );

    if (payload.length === 0) {
      showCatalogAlert("VALIDATION_REQUIRED");
      return;
    }

    try {
      await saveQuestionSet(selectedCourse, selectedYear, payload);
      showAppSuccess(
        "AI-reviewed questions saved",
        `${payload.length} questions were saved successfully.`,
      );
      setAiReviewQuestions([]);
      setUploadedAiFileName("");
    } catch (error) {
      showError(error, "Save AI-reviewed questions", "QUESTIONS_SAVE_FAILED", saveReviewedAiQuestions);
    }
  };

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
      showCatalogAlert("VALIDATION_REQUIRED");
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
      showAppSuccess(
        "Multiple-choice options generated",
        "Review and edit the options before saving.",
      );
    } catch (error) {
      showError(error, "Generate manual options", "AI_FAILED", generateAnswers);
    } finally {
      setIsGeneratingAnswers(false);
    }
  };

  const handleFinalUpload = async () => {
    if (!selectedCourse || !selectedYear) {
      showCatalogAlert("VALIDATION_REQUIRED");
      return;
    }
    if (!selectedFacultyId || !selectedDepartmentId) {
      showCatalogAlert("VALIDATION_REQUIRED");
      return;
    }
    if (questions.length === 0) {
      showCatalogAlert("VALIDATION_REQUIRED");
      return;
    }

    const invalidQuestions = questions.filter((q) => {
      if (!q.text.trim()) return true;
      if (q.examFormat === "objective") {
        if (q.options.filter((opt) => opt.trim()).length < 4) return true;
      }
      if (q.examFormat === "theory" && !q.explanation.trim()) {
        return true;
      }
      if (q.examFormat === "theory" && !q.modelAnswer?.trim()) {
        return true;
      }
      if (!q.explanation.trim()) return true;
      return false;
    });

    if (invalidQuestions.length > 0) {
      showCatalogAlert("VALIDATION_REQUIRED");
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
          type: q.examFormat,
          modelAnswer: q.examFormat === "theory" ? (q.modelAnswer ?? "") : "",
          markingPoints:
            q.examFormat === "theory" ? (q.markingPoints ?? "") : "",
          category: q.category || undefined,
          examFormat: q.examFormat,
          faculty: selectedFacultyId,
          department: selectedDepartmentId,
        }));

      await saveQuestionSet(selectedCourse, selectedYear, payload);
      showAppSuccess(
        "Questions saved",
        `${questions.length} questions were saved successfully.`,
      );
      setQuestions([]);
      setSelectedCourse("");
      setSelectedYear("");
      setSelectedFacultyId("");
      setSelectedDepartmentId("");
      setExamFormat("objective");
    } catch (error) {
      showError(error, "Upload questions", "QUESTIONS_SAVE_FAILED", handleFinalUpload);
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
                onValueChange={(facultyId) => {
                  setSelectedFacultyId(facultyId);
                  setSelectedDepartmentId("");
                  setSelectedCourse("");
                }}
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
                AI-assisted document upload
              </h3>
              <p className="text-sm text-zinc-500">
                Upload a PDF or image for extraction, then review AI suggestions
                before saving.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <label className="inline-flex cursor-pointer items-center justify-center rounded-md border border-[#D7E4E8] bg-white px-4 py-2 text-sm font-medium text-[#1B4D5C] transition hover:bg-[#F4FBF6]">
                <UploadCloud className="mr-2 h-4 w-4" />
                {isProcessingDocument ? "Processing..." : "Upload File"}
                <input
                  type="file"
                  accept="application/pdf,image/*"
                  multiple
                  className="hidden"
                  onChange={handleAiFileUpload}
                />
              </label>
            </div>
          </div>

          {processingStatus && (
            <div className="mb-4 flex items-center gap-2 rounded-sm border border-[#D7E4E8] bg-[#F7FBF8] px-3 py-2 text-sm text-[#1B4D5C]">
              <Loader2 className="h-4 w-4 animate-spin text-[#3ecf62]" />
              {processingStatus}
            </div>
          )}

          {uploadedAiFileName && (
            <div className="mb-6 rounded-sm border border-[#D7E4E8] bg-[#F9FAFB] p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-[#1B4D5C]">
                    Source file
                  </p>
                  <p className="text-sm text-zinc-500">{uploadedAiFileName}</p>
                </div>
                <Button
                  onClick={generateAnswersForReviewedQuestions}
                  variant="outline"
                  className="border-[#D7E4E8] text-[#1B4D5C] hover:bg-[#F4FBF6]"
                  disabled={
                    isProcessingAiAnswers || aiReviewQuestions.length === 0
                  }
                >
                  {isProcessingAiAnswers ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Answering...
                    </>
                  ) : (
                    <>
                      <Wand2 className="mr-2 h-4 w-4" />
                      Generate Answers
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}

          {aiReviewQuestions.length > 0 && (
            <div className="mb-6 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h4 className="text-lg font-semibold text-[#1B4D5C]">
                  AI review queue ({aiReviewQuestions.length})
                </h4>
                <Button
                  onClick={saveReviewedAiQuestions}
                  className="bg-[#3ecf62] hover:bg-[#2bbd52]"
                  disabled={isProcessingAiAnswers || isProcessingDocument}
                >
                  Save reviewed questions
                </Button>
              </div>

              {aiReviewQuestions.map((question) => (
                <div
                  key={question.id}
                  className={`rounded-sm border p-4 ${
                    question.flagged || question.confidence === "low"
                      ? "border-amber-300 bg-amber-50"
                      : "border-[#E7E9EC] bg-[#F9FAFB]"
                  }`}
                >
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[#1B4D5C]">
                      Q{question.questionNumber}
                    </span>
                    {question.flagged && (
                      <span className="rounded-sm bg-amber-100 px-2 py-1 text-xs font-medium text-amber-800">
                        {question.flagged}
                      </span>
                    )}
                    {question.confidence === "low" && (
                      <span className="rounded-sm bg-red-100 px-2 py-1 text-xs font-medium text-red-700">
                        Low confidence
                      </span>
                    )}
                  </div>

                  <div className="space-y-3">
                    <div className="space-y-2">
                      <Label className="text-[#1B4D5C]">Question type</Label>
                      <Select
                        value={question.type}
                        onValueChange={(value) =>
                          setAiReviewQuestions((prev) =>
                            prev.map((item) =>
                              item.id === question.id
                                ? {
                                    ...item,
                                    type: value as "objective" | "theory",
                                  }
                                : item,
                            ),
                          )
                        }
                      >
                        <SelectTrigger className="h-10 border-[#D7E4E8] bg-white text-[#1B4D5C]">
                          <SelectValue placeholder="Choose question type" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="objective">Objective</SelectItem>
                          <SelectItem value="theory">Theory</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <textarea
                      value={question.questionText}
                      onChange={(e) =>
                        setAiReviewQuestions((prev) =>
                          prev.map((item) =>
                            item.id === question.id
                              ? { ...item, questionText: e.target.value }
                              : item,
                          ),
                        )
                      }
                      rows={4}
                      className="w-full resize-y rounded-sm border border-[#D7E4E8] bg-white p-3 text-sm text-[#1B4D5C]"
                    />

                    {question.type === "objective" && (
                      <div className="grid gap-3 md:grid-cols-2">
                        {(["A", "B", "C", "D", "E"] as QuestionOptionKey[]).map(
                          (letter) => (
                            <div key={letter} className="flex gap-2">
                              <span className="flex h-10 w-10 items-center justify-center rounded-sm bg-[#E9F9F1] text-sm font-semibold text-[#1B4D5C]">
                                {letter}
                              </span>
                              <input
                                value={question.options[letter] ?? ""}
                                onChange={(e) =>
                                  setAiReviewQuestions((prev) =>
                                    prev.map((item) =>
                                      item.id === question.id
                                        ? {
                                            ...item,
                                            options: {
                                              ...item.options,
                                              [letter]: e.target.value,
                                            },
                                          }
                                        : item,
                                    ),
                                  )
                                }
                                className="flex-1 rounded-sm border border-[#D7E4E8] bg-white px-3 py-2 text-sm text-[#1B4D5C]"
                              />
                            </div>
                          ),
                        )}
                      </div>
                    )}

                    {question.type === "theory" && (
                      <>
                        <div className="space-y-2">
                          <Label className="text-[#1B4D5C]">Model answer</Label>
                          <textarea
                            value={question.modelAnswer || ""}
                            onChange={(event) =>
                              setAiReviewQuestions((prev) =>
                                prev.map((item) =>
                                  item.id === question.id
                                    ? {
                                        ...item,
                                        modelAnswer: event.target.value,
                                      }
                                    : item,
                                ),
                              )
                            }
                            rows={4}
                            className="w-full resize-y rounded-sm border border-[#D7E4E8] bg-white p-3 text-sm text-[#1B4D5C]"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-[#1B4D5C]">
                            Marking points
                          </Label>
                          <textarea
                            value={question.markingPoints || ""}
                            onChange={(event) =>
                              setAiReviewQuestions((prev) =>
                                prev.map((item) =>
                                  item.id === question.id
                                    ? {
                                        ...item,
                                        markingPoints: event.target.value,
                                      }
                                    : item,
                                ),
                              )
                            }
                            rows={3}
                            className="w-full resize-y rounded-sm border border-[#D7E4E8] bg-white p-3 text-sm text-[#1B4D5C]"
                          />
                        </div>
                      </>
                    )}

                    <div className="grid gap-3 md:grid-cols-2">
                      {question.type === "objective" && (
                        <div className="space-y-2">
                          <Label className="text-[#1B4D5C]">
                            AI suggested answer
                          </Label>
                          <Select
                            value={question.correctAnswer || "A"}
                            onValueChange={(value) =>
                              setAiReviewQuestions((prev) =>
                                prev.map((item) =>
                                  item.id === question.id
                                    ? {
                                        ...item,
                                        correctAnswer:
                                          value as QuestionOptionKey,
                                      }
                                    : item,
                                ),
                              )
                            }
                          >
                            <SelectTrigger className="h-10 border-[#D7E4E8] bg-white text-[#1B4D5C]">
                              <SelectValue placeholder="Choose answer" />
                            </SelectTrigger>
                            <SelectContent>
                              {(
                                ["A", "B", "C", "D", "E"] as QuestionOptionKey[]
                              ).map((letter) => (
                                <SelectItem key={letter} value={letter}>
                                  {letter}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      )}

                      <div className="space-y-2">
                        <Label className="text-[#1B4D5C]">Confidence</Label>
                        <Select
                          value={question.confidence || "low"}
                          onValueChange={(value) =>
                            setAiReviewQuestions((prev) =>
                              prev.map((item) =>
                                item.id === question.id
                                  ? {
                                      ...item,
                                      confidence: value as "high" | "low",
                                    }
                                  : item,
                              ),
                            )
                          }
                        >
                          <SelectTrigger className="h-10 border-[#D7E4E8] bg-white text-[#1B4D5C]">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="high">High</SelectItem>
                            <SelectItem value="low">Low</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label className="flex items-center gap-2 text-[#1B4D5C]">
                        <AlertTriangle className="h-4 w-4 text-amber-500" />
                        Explanation
                      </Label>
                      <textarea
                        value={question.explanation || ""}
                        onChange={(e) =>
                          setAiReviewQuestions((prev) =>
                            prev.map((item) =>
                              item.id === question.id
                                ? { ...item, explanation: e.target.value }
                                : item,
                            ),
                          )
                        }
                        rows={3}
                        className="w-full resize-y rounded-sm border border-[#D7E4E8] bg-white p-3 text-sm text-[#1B4D5C]"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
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
