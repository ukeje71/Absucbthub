import React, { useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle,
  FileText,
  GripVertical,
  Loader2,
  Plus,
  RotateCcw,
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
  showAppAlert,
  showAppSuccess,
  showCatalogAlert,
  showError,
} from "../components/AppAlert";
import { useApp } from "../context/AppContext";
import {
  answerQuestionsFromExtraction,
  extractQuestionsFromDocument,
  generateAnswerForQuestion,
  type AiAnswerModelOption,
  type ExtractedQuestion,
  type QuestionOptionKey,
} from "../../lib/ai";
import type { StoredQuestionFigure } from "../../lib/questionStorage";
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
  figures?: StoredQuestionFigure[];
  figureWarning?: boolean;
};

type QuestionSavePayload = {
  questionNumber: number;
  question: string;
  options: string[];
  correctAnswer: number;
  explanation: string;
  type: "objective" | "theory";
  modelAnswer?: string;
  markingPoints?: string;
  needsReview: boolean;
  typeAssumed: boolean;
  category?: string;
  figures?: StoredQuestionFigure[];
  examFormat: "objective" | "theory";
  faculty: string;
  department: string;
};

type PendingSave = {
  source: "ai" | "manual";
  courseId: string;
  year: string;
  payload: QuestionSavePayload[];
  issues: string[];
  unsavable: string[];
  questionCount: number;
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
  const [aiModelOption, setAiModelOption] =
    useState<AiAnswerModelOption>("default");
  const [isGeneratingAnswers, setIsGeneratingAnswers] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isProcessingDocument, setIsProcessingDocument] = useState(false);
  const [isProcessingAiAnswers, setIsProcessingAiAnswers] = useState(false);
  const [aiReviewQuestions, setAiReviewQuestions] = useState<
    AiReviewQuestion[]
  >([]);
  const [uploadedAiFileName, setUploadedAiFileName] = useState("");
  const [processingStatus, setProcessingStatus] = useState("");
  const [failedQuestionNumbers, setFailedQuestionNumbers] = useState<number[]>([]);
  const [regeneratingQuestionId, setRegeneratingQuestionId] = useState<string | null>(null);
  const [selectedReviewQuestionIds, setSelectedReviewQuestionIds] = useState<
    string[]
  >([]);
  const [uploadTypeChoice, setUploadTypeChoice] = useState<
    "objective" | "theory" | "later"
  >("later");
  const [aiAnswerNotice, setAiAnswerNotice] = useState("");
  const [pendingSave, setPendingSave] = useState<PendingSave | null>(null);
  const [saveNotice, setSaveNotice] = useState("");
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
    figureWarning: boolean,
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
    type: uploadTypeChoice === "later" ? "" : uploadTypeChoice,
    modelAnswer: "",
    markingPoints: "",
    flagged: question.flagged,
    ...(question.figures?.length
      ? {
          figures: question.figures.map(
            ({ url, alt, placement, page, variant }) => ({
              url,
              ...(alt !== undefined ? { alt } : {}),
              ...(placement !== undefined ? { placement } : {}),
              ...(page !== undefined ? { page } : {}),
              ...(variant !== undefined ? { variant } : {}),
            }),
          ),
        }
      : {}),
    figureWarning,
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

    const invalidFiles = fileList.filter(
      (file) =>
        file.type !== "application/pdf" && !file.type.startsWith("image/"),
    );
    if (invalidFiles.length > 0) {
      showAppAlert({
        title: "Unsupported file type",
        message: `Only PDF and image files are supported: ${invalidFiles
          .map((file) => file.name)
          .join(", ")}`,
      });
      event.target.value = "";
      return;
    }

    const names = fileList.map((file) => file.name);
    setUploadedAiFileName(names.join(", "));
    setProcessingStatus(
      `Processing ${fileList.length} file${fileList.length > 1 ? "s" : ""}...`,
    );
    setIsProcessingDocument(true);

    try {
      const extraction = await extractQuestionsFromDocument(fileList);
      const figureWarnings = new Set(
        (extraction.summary?.figureWarnings ?? []).map(
          (warning) => warning.questionNumber,
        ),
      );
      const mappedQuestions = extraction.questions.map((question) =>
        normalizeAiQuestion(
          question,
          figureWarnings.has(question.questionNumber),
        ),
      );
      setAiReviewQuestions(mappedQuestions);
      setSelectedReviewQuestionIds([]);
      setAiAnswerNotice("");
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

    const typedQuestions = aiReviewQuestions.filter((question) => question.type);
    const skippedCount = aiReviewQuestions.length - typedQuestions.length;
    setAiAnswerNotice(
      skippedCount > 0
        ? `${skippedCount} untyped question${
            skippedCount === 1 ? " was" : "s were"
          } skipped. Set their type to generate answers.`
        : "",
    );
    if (typedQuestions.length === 0) {
      return;
    }

    setIsProcessingAiAnswers(true);
    setProcessingStatus("Generating answers for the extracted batch...");

    try {
      const extractedPayload = typedQuestions.map((question) => ({
        questionNumber: question.questionNumber,
        questionText: question.questionText,
        options: question.options,
        type: question.type as "objective" | "theory",
      }));

      const response = await answerQuestionsFromExtraction(
        extractedPayload,
        aiModelOption,
      );
      const aiAnswers = response.answers;
      setFailedQuestionNumbers(response.failures.map((failure) => failure.questionNumber));

      const updatedQuestions = aiReviewQuestions.map((question) => {
        if (!question.type) return question;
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
      if (response.failures.length) {
        showAppSuccess(
          "Part of the AI answers were generated",
          `Failed questions: ${response.failures.map((failure) => failure.questionNumber).join(", ")}`,
        );
      } else {
        showAppSuccess(
          "AI answers generated",
          "Review and edit the answers before saving.",
        );
      }
    } catch (error) {
      showError(error, "Generate AI answers", "AI_FAILED", generateAnswersForReviewedQuestions);
    } finally {
      setIsProcessingAiAnswers(false);
      setProcessingStatus("");
    }
  };

  const regenerateReviewedQuestion = async (question: AiReviewQuestion) => {
    if (!question.type) {
      showCatalogAlert("VALIDATION_REQUIRED");
      return;
    }
    setRegeneratingQuestionId(question.id);
    setProcessingStatus(`Regenerating question ${question.questionNumber}`);
    try {
      const response = await answerQuestionsFromExtraction([{
        questionNumber: question.questionNumber,
        questionText: question.questionText,
        options: question.options,
        type: question.type,
        modelAnswer: "",
        correctAnswer: undefined,
        explanation: "",
        regenerate: true,
      }], aiModelOption);
      const match = response.answers[0];
      if (!match) throw new Error(response.failures[0]?.reason || "Question failed to regenerate");
      setAiReviewQuestions((previous) =>
        previous.map((item) =>
          item.id === question.id
            ? {
                ...item,
                correctAnswer: match.correctAnswer || item.correctAnswer,
                explanation: match.explanation || "",
                modelAnswer: match.modelAnswer || "",
                markingPoints: match.markingPoints || "",
                confidence: match.confidence,
              }
            : item,
        ),
      );
      showAppSuccess("Question regenerated", `Only question ${question.questionNumber} was regenerated.`);
    } catch (error) {
      showError(error, "Regenerate answer", "AI_FAILED");
    } finally {
      setRegeneratingQuestionId(null);
      setProcessingStatus("");
    }
  };

  const performQuestionSave = async (save: PendingSave) => {
    if (save.payload.length === 0) {
      setSaveNotice(
        `No questions were saved. ${save.unsavable.length} unsavable question${
          save.unsavable.length === 1 ? " was" : "s were"
        } reported below.`,
      );
      return;
    }

    setIsUploading(true);
    setSaveNotice("");
    try {
      await saveQuestionSet(save.courseId, save.year, save.payload);
      const skippedMessage =
        save.unsavable.length > 0
          ? ` ${save.unsavable.length} unsavable question${
              save.unsavable.length === 1 ? " was" : "s were"
            } skipped.`
          : "";
      showAppSuccess(
        save.source === "ai" ? "AI-reviewed questions saved" : "Questions saved",
        `${save.payload.length} questions were saved successfully.${skippedMessage}`,
      );
      if (save.source === "ai") {
        setAiReviewQuestions([]);
        setSelectedReviewQuestionIds([]);
        setUploadedAiFileName("");
      } else {
        setQuestions([]);
        setSelectedCourse("");
        setSelectedYear("");
        setSelectedFacultyId("");
        setSelectedDepartmentId("");
        setExamFormat("objective");
      }
      setPendingSave(null);
    } catch (error) {
      showError(
        error,
        save.source === "ai" ? "Save AI-reviewed questions" : "Upload questions",
        "QUESTIONS_SAVE_FAILED",
      );
    } finally {
      setIsUploading(false);
    }
  };

  const requestQuestionSave = async (save: PendingSave) => {
    if (save.issues.length > 0 || save.unsavable.length > 0) {
      setPendingSave(save);
      setSaveNotice("");
      return;
    }
    await performQuestionSave(save);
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

    const issues: string[] = [];
    const unsavable: string[] = [];
    const payload: QuestionSavePayload[] = [];

    aiReviewQuestions.forEach((question) => {
      const options = ["A", "B", "C", "D", "E"].map(
        (letter) => question.options[letter as QuestionOptionKey] ?? "",
      );
      const validOptionCount = options.filter((option) => option.trim()).length;
      const assumedType = question.type
        ? null
        : validOptionCount >= 2
          ? "objective"
          : "theory";
      const type = question.type || assumedType!;

      if (!question.questionText.trim()) {
        unsavable.push(
          `Q${question.questionNumber}: question has no text and this upload screen has no figure attached.`,
        );
        return;
      }

      const questionIssues: string[] = [];
      if (assumedType) {
        questionIssues.push(`type assumed as ${assumedType}`);
      }
      if (!question.explanation?.trim()) {
        questionIssues.push("explanation omitted (optional)");
      }
      if (type === "theory" && !question.modelAnswer?.trim()) {
        questionIssues.push("model answer omitted (optional)");
      }
      if (type === "objective" && validOptionCount < 2) {
        questionIssues.push("fewer than 2 non-empty options");
      }
      const correctAnswerIndex = question.correctAnswer
        ? ["A", "B", "C", "D", "E"].indexOf(question.correctAnswer)
        : -1;
      if (
        type === "objective" &&
        (correctAnswerIndex < 0 || !options[correctAnswerIndex]?.trim())
      ) {
        questionIssues.push("no valid correct option selected");
      }
      if (questionIssues.length > 0) {
        issues.push(`Q${question.questionNumber}: ${questionIssues.join(", ")}`);
      }

      payload.push({
        questionNumber: question.questionNumber,
        question: question.questionText,
        options,
        correctAnswer: correctAnswerIndex >= 0 ? correctAnswerIndex : 0,
        explanation: question.explanation || "",
        type,
        modelAnswer: type === "theory" ? question.modelAnswer || "" : "",
        markingPoints: type === "theory" ? question.markingPoints || "" : "",
        needsReview: questionIssues.length > 0,
        typeAssumed: Boolean(assumedType),
        category: "AI reviewed",
        ...(question.figures?.length ? { figures: question.figures } : {}),
        examFormat: type,
        faculty: selectedFacultyId,
        department: selectedDepartmentId,
      });
    });

    await requestQuestionSave({
      source: "ai",
      courseId: selectedCourse,
      year: selectedYear,
      payload,
      issues,
      unsavable,
      questionCount: aiReviewQuestions.length,
    });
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

    setFailedQuestionNumbers([]);
    try {
      const pending = questions.filter((q) =>
        q.examFormat === "theory"
          ? !q.modelAnswer?.trim()
          : q.correctAnswer == null || !q.explanation?.trim(),
      );
      const failures: number[] = [];
      let completed = 0;

      const objective = pending.filter((q) => q.examFormat === "objective");
      const theory = pending.filter((q) => q.examFormat === "theory");

      for (let offset = 0; offset < objective.length; offset += 10) {
        const batch = objective.slice(offset, offset + 10);
        setProcessingStatus(`Answering ${completed + 1} of ${pending.length}`);
        const payload = batch.map((q) => ({
          questionNumber: q.number,
          questionText: q.text,
          options: {
            A: q.options[0] || null,
            B: q.options[1] || null,
            C: q.options[2] || null,
            D: q.options[3] || null,
            E: q.options[4] || null,
          },
          type: "objective" as const,
          correctAnswer: ["A", "B", "C", "D", "E"][q.correctAnswer] as
            | "A" | "B" | "C" | "D" | "E",
          explanation: q.explanation,
        }));
        try {
          const response = await answerQuestionsFromExtraction(
            payload,
            aiModelOption,
          );
          setQuestions((previous) =>
            previous.map((q) => {
              const match = response.answers.find((answer) => answer.questionNumber === q.number);
              if (!match) return q;
              const answerIndex = match.correctAnswer
                ? ["A", "B", "C", "D", "E"].indexOf(match.correctAnswer)
                : q.correctAnswer;
              return {
                ...q,
                correctAnswer: answerIndex,
                explanation: match.explanation || q.explanation,
              };
            }),
          );
          failures.push(...response.failures.map((failure) => failure.questionNumber));
        } catch {
          failures.push(...batch.map((q) => q.number));
        }
        completed += batch.length;
        setProcessingStatus(`Answering ${completed} of ${pending.length}`);
      }

      let theoryIndex = 0;
      const workers = Array.from({ length: Math.min(2, theory.length) }, async () => {
        while (theoryIndex < theory.length) {
          const q = theory[theoryIndex++];
          setProcessingStatus(`Answering ${completed + 1} of ${pending.length}`);
          try {
            const response = await answerQuestionsFromExtraction([{
              questionNumber: q.number,
              questionText: q.text,
              options: { A: null, B: null, C: null, D: null, E: null },
              type: "theory",
            }], aiModelOption);
            const match = response.answers[0];
            if (match) {
              setQuestions((previous) =>
                previous.map((item) =>
                  item.number === q.number
                    ? {
                        ...item,
                        modelAnswer: match.modelAnswer || "",
                        markingPoints: match.markingPoints || "",
                        explanation: match.explanation || item.explanation,
                      }
                    : item,
                ),
              );
            }
            if (response.failures.length) {
              failures.push(...response.failures.map((failure) => failure.questionNumber));
            }
          } catch {
            failures.push(q.number);
          }
          completed += 1;
          setProcessingStatus(`Answering ${completed} of ${pending.length}`);
        }
      });
      await Promise.all(workers);

      setFailedQuestionNumbers([...new Set(failures)].sort((a, b) => a - b));
      showAppSuccess(
        "Answer generation complete",
        failures.length
          ? `Successful answers kept. Failed questions: ${failures.join(", ")}`
          : "Review and edit the answers before saving.",
      );
    } catch (error) {
      showError(error, "Generate manual options", "AI_FAILED", generateAnswers);
    } finally {
      setIsGeneratingAnswers(false);
      setProcessingStatus("");
    }
  };

  const retryFailedAnswers = () => {
    if (failedQuestionNumbers.length === 0) return;
    void generateAnswers();
  };

  const regenerateManualQuestion = async (questionId: string) => {
    const question = questions.find((item) => item.id === questionId);
    if (!question) return;

    setRegeneratingQuestionId(questionId);
    setProcessingStatus(`Regenerating question ${question.number}`);
    try {
      const response = await answerQuestionsFromExtraction([{
        questionNumber: question.number,
        questionText: question.text,
        options: {
          A: question.options[0] || null,
          B: question.options[1] || null,
          C: question.options[2] || null,
          D: question.options[3] || null,
          E: question.options[4] || null,
        },
        type: question.examFormat,
        modelAnswer: "",
        correctAnswer: undefined,
        explanation: "",
        regenerate: true,
      }], aiModelOption);
      const match = response.answers[0];
      if (!match) {
        const failure = response.failures[0];
        throw new Error(
          failure?.reason || `Question ${question.number} failed to regenerate`,
        );
      }
      setQuestions((previous) =>
        previous.map((item) => {
          if (item.id !== questionId) return item;
          if (item.examFormat === "theory") {
            return {
              ...item,
              modelAnswer: match.modelAnswer || "",
              markingPoints: match.markingPoints || "",
              explanation: match.explanation || "",
            };
          }
          const answerIndex = match.correctAnswer
            ? ["A", "B", "C", "D", "E"].indexOf(match.correctAnswer)
            : item.correctAnswer;
          return {
            ...item,
            correctAnswer: answerIndex,
            explanation: match.explanation || "",
          };
        }),
      );
      showAppSuccess(
        "Question regenerated",
        `Only question ${question.number} was regenerated.`,
      );
    } catch (error) {
      showError(error, "Regenerate answer", "AI_FAILED");
    } finally {
      setRegeneratingQuestionId(null);
      setProcessingStatus("");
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

    const issues: string[] = [];
    const unsavable: string[] = [];
    const payload: QuestionSavePayload[] = [];

    questions
      .slice()
      .sort((a, b) => a.number - b.number)
      .forEach((question) => {
        if (!question.text.trim()) {
          unsavable.push(
            `Q${question.number}: question has no text and this upload screen has no figure attached.`,
          );
          return;
        }

        const validOptionCount = question.options.filter((option) =>
          option.trim(),
        ).length;
        const questionIssues: string[] = [];
        if (!question.explanation.trim()) {
          questionIssues.push("explanation omitted (optional)");
        }
        if (
          question.examFormat === "theory" &&
          !question.modelAnswer?.trim()
        ) {
          questionIssues.push("model answer omitted (optional)");
        }
        if (
          question.examFormat === "objective" &&
          validOptionCount < 2
        ) {
          questionIssues.push("fewer than 2 non-empty options");
        }
        if (
          question.examFormat === "objective" &&
          !question.options[question.correctAnswer]?.trim()
        ) {
          questionIssues.push("no valid correct option selected");
        }
        if (questionIssues.length > 0) {
          issues.push(`Q${question.number}: ${questionIssues.join(", ")}`);
        }

        payload.push({
          questionNumber: question.number,
          question: question.text,
          options: question.options,
          correctAnswer: question.correctAnswer,
          explanation: question.explanation,
          type: question.examFormat,
          modelAnswer:
            question.examFormat === "theory" ? question.modelAnswer || "" : "",
          markingPoints:
            question.examFormat === "theory"
              ? question.markingPoints || ""
              : "",
          needsReview: questionIssues.length > 0,
          typeAssumed: false,
          category: question.category || undefined,
          examFormat: question.examFormat,
          faculty: selectedFacultyId,
          department: selectedDepartmentId,
        });
      });

    await requestQuestionSave({
      source: "manual",
      courseId: selectedCourse,
      year: selectedYear,
      payload,
      issues,
      unsavable,
      questionCount: questions.length,
    });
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
                onValueChange={(departmentId) => {
                  setSelectedDepartmentId(departmentId);
                  setSelectedCourse("");
                }}
                disabled={!selectedFacultyId}
              >
                <SelectTrigger className="h-11 border-[#D7E4E8] bg-white text-[#1B4D5C]">
                  <SelectValue
                    placeholder={
                      selectedFacultyId
                        ? "Choose department"
                        : "Select a faculty first"
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {availableDepartments.map((dept: any) => (
                    <SelectItem key={dept.id} value={dept.id}>
                      {dept.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Course</Label>
              <Select
                value={selectedCourse}
                onValueChange={setSelectedCourse}
                disabled={!selectedFacultyId || !selectedDepartmentId}
              >
                <SelectTrigger className="h-11 border-[#D7E4E8] bg-white text-[#1B4D5C]">
                  <SelectValue placeholder="Choose a course" />
                </SelectTrigger>
                <SelectContent>
                  {availableCourses.map((course: any) => (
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
              <div className="mt-4 max-w-sm space-y-2">
                <Label htmlFor="upload-type-choice" className="text-[#1B4D5C]">
                  Treat everything in this upload as:
                </Label>
                <Select
                  value={uploadTypeChoice}
                  onValueChange={(value) =>
                    setUploadTypeChoice(
                      value as "objective" | "theory" | "later",
                    )
                  }
                >
                  <SelectTrigger
                    id="upload-type-choice"
                    className="h-11 border-[#D7E4E8] bg-white text-[#1B4D5C]"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="objective">Objective</SelectItem>
                    <SelectItem value="theory">Theory</SelectItem>
                    <SelectItem value="later">Decide later</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="mt-3 max-w-sm space-y-2">
                <Label htmlFor="ai-answer-model" className="text-[#1B4D5C]">
                  AI model
                </Label>
                <Select
                  value={aiModelOption}
                  onValueChange={(value) =>
                    setAiModelOption(value as AiAnswerModelOption)
                  }
                >
                  <SelectTrigger
                    id="ai-answer-model"
                    className="h-11 border-[#D7E4E8] bg-white text-[#1B4D5C]"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="default">Default (current)</SelectItem>
                    <SelectItem value="gemini-3-8-flash">
                      Gemini 3.8 Flash (better for Igbo and other languages)
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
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
              <div className="flex flex-wrap items-center justify-between gap-3">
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
                    isProcessingAiAnswers ||
                    isProcessingDocument ||
                    isUploading ||
                    aiReviewQuestions.length === 0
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
              {aiAnswerNotice && (
                <p
                  role="status"
                  className="mt-3 rounded-sm border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900"
                >
                  {aiAnswerNotice}
                </p>
              )}
            </div>
          )}

          {aiReviewQuestions.length > 0 && (
            <div className="mb-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h4 className="text-lg font-semibold text-[#1B4D5C]">
                  AI review queue ({aiReviewQuestions.length})
                </h4>
                <Button
                  onClick={saveReviewedAiQuestions}
                  className="bg-[#3ecf62] hover:bg-[#2bbd52]"
                  disabled={
                    isProcessingAiAnswers ||
                    isProcessingDocument ||
                    isUploading
                  }
                >
                  Save reviewed questions
                </Button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-[#D7E4E8] bg-[#F7FBF8] px-3 py-2">
                <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium text-[#1B4D5C]">
                  <input
                    type="checkbox"
                    className="h-5 w-5 accent-[#3ecf62]"
                    checked={
                      aiReviewQuestions.length > 0 &&
                      selectedReviewQuestionIds.length ===
                        aiReviewQuestions.length
                    }
                    onChange={(event) =>
                      setSelectedReviewQuestionIds(
                        event.target.checked
                          ? aiReviewQuestions.map((question) => question.id)
                          : [],
                      )
                    }
                    aria-label="Select all review questions"
                  />
                  Select all
                </label>
                <span
                  aria-live="polite"
                  className="text-sm font-medium text-[#1B4D5C]"
                >
                  {selectedReviewQuestionIds.length} selected
                </span>
              </div>

              {selectedReviewQuestionIds.length > 0 && (
                <div className="sticky bottom-2 z-20 flex flex-wrap gap-2 rounded-sm border border-[#D7E4E8] bg-white/95 p-2 shadow-lg backdrop-blur">
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-10 flex-1 border-[#D7E4E8] px-2 text-xs text-[#1B4D5C] sm:text-sm"
                    onClick={() =>
                      setAiReviewQuestions((previous) =>
                        previous.map((question) =>
                          selectedReviewQuestionIds.includes(question.id)
                            ? { ...question, type: "theory" }
                            : question,
                        ),
                      )
                    }
                  >
                    Set selected as Theory
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-10 flex-1 border-[#D7E4E8] px-2 text-xs text-[#1B4D5C] sm:text-sm"
                    onClick={() =>
                      setAiReviewQuestions((previous) =>
                        previous.map((question) =>
                          selectedReviewQuestionIds.includes(question.id)
                            ? { ...question, type: "objective" }
                            : question,
                        ),
                      )
                    }
                  >
                    Set selected as Objective
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    className="min-h-10 flex-1 px-2 text-xs text-[#1B4D5C] sm:text-sm"
                    onClick={() => setSelectedReviewQuestionIds([])}
                  >
                    Clear selection
                  </Button>
                </div>
              )}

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
                    <label className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center">
                      <input
                        type="checkbox"
                        className="h-5 w-5 accent-[#3ecf62]"
                        checked={selectedReviewQuestionIds.includes(
                          question.id,
                        )}
                        onChange={(event) =>
                          setSelectedReviewQuestionIds((previous) =>
                            event.target.checked
                              ? [...previous, question.id]
                              : previous.filter((id) => id !== question.id),
                          )
                        }
                        aria-label={`Select question ${question.questionNumber}`}
                      />
                    </label>
                    <span className="text-sm font-semibold text-[#1B4D5C]">
                      Q{question.questionNumber}
                    </span>
                    <span className="rounded-sm bg-[#E9F9F1] px-2 py-1 text-xs font-medium text-[#1B4D5C]">
                      {question.type
                        ? question.type === "objective"
                          ? "Objective"
                          : "Theory"
                        : "Untyped"}
                    </span>
                    {!question.type && (
                      <span className="rounded-sm bg-blue-50 px-2 py-1 text-xs font-medium text-blue-800">
                        Type assumed:{" "}
                        {Object.values(question.options).filter((option) =>
                          option?.trim(),
                        ).length >= 2
                          ? "Objective"
                          : "Theory"}
                      </span>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      className="ml-auto min-h-10 text-[#1B4D5C]"
                      onClick={() => void regenerateReviewedQuestion(question)}
                      disabled={regeneratingQuestionId === question.id || isProcessingAiAnswers}
                    >
                      {regeneratingQuestionId === question.id ? (
                        <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                      ) : (
                        <RotateCcw className="mr-1 h-4 w-4" />
                      )}
                      Regenerate
                    </Button>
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
                        value={question.type || "untyped"}
                        onValueChange={(value) =>
                          setAiReviewQuestions((prev) =>
                            prev.map((item) =>
                              item.id === question.id
                                ? {
                                    ...item,
                                    type:
                                      value === "untyped"
                                        ? ""
                                        : (value as "objective" | "theory"),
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
                          <SelectItem value="untyped">Decide later</SelectItem>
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

                    {question.figures && question.figures.length > 0 && (
                      <div className="flex flex-wrap gap-3">
                        {question.figures.map((figure, index) => (
                          <div
                            key={`${figure.url}-${index}`}
                            className="flex flex-col items-start gap-1"
                          >
                            <img
                              src={figure.url}
                              alt={figure.alt || `Figure for question ${question.questionNumber}`}
                              loading="lazy"
                              className="h-auto max-w-full rounded-sm border border-[#D7E4E8] bg-white object-contain"
                              style={{ width: 160 }}
                            />
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                setAiReviewQuestions((previous) =>
                                  previous.map((item) =>
                                    item.id === question.id
                                      ? {
                                          ...item,
                                          figures: item.figures?.filter(
                                            (_, figureIndex) =>
                                              figureIndex !== index,
                                          ),
                                        }
                                      : item,
                                  ),
                                )
                              }
                            >
                              Remove
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}

                    {question.figureWarning && (
                      <p className="text-xs font-medium text-amber-700">
                        Figure may be missing
                      </p>
                    )}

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
                                className="min-w-0 flex-1 rounded-sm border border-[#D7E4E8] bg-white px-3 py-2 text-sm text-[#1B4D5C]"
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
              {processingStatus && (
                <span className="self-center text-sm font-medium text-[#1B4D5C]">
                  {processingStatus}
                </span>
              )}
              {failedQuestionNumbers.length > 0 && (
                <Button
                  variant="outline"
                  onClick={retryFailedAnswers}
                  disabled={isGeneratingAnswers}
                >
                  Retry failed ({failedQuestionNumbers.join(", ")})
                </Button>
              )}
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
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => void regenerateManualQuestion(q.id)}
                        disabled={regeneratingQuestionId === q.id || isGeneratingAnswers}
                        className="text-[#1B4D5C]"
                      >
                        {regeneratingQuestionId === q.id ? (
                          <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                        ) : (
                          <RotateCcw className="mr-1 h-4 w-4" />
                        )}
                        Regenerate
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => deleteQuestion(q.id)}
                        className="text-red-500 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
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

        {pendingSave && (
          <section
            role="alert"
            className="rounded-sm border border-amber-300 bg-amber-50 p-4 text-amber-950"
          >
            <h3 className="font-semibold">Review before saving</h3>
            <p className="mt-1 text-sm">
              {pendingSave.payload.length} of {pendingSave.questionCount}{" "}
              questions can be saved. Questions with missing parts will be
              marked as needing review.
            </p>
            {(pendingSave.issues.length > 0 ||
              pendingSave.unsavable.length > 0) && (
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
                {pendingSave.issues.map((issue) => (
                  <li key={issue}>{issue}</li>
                ))}
                {pendingSave.unsavable.map((issue) => (
                  <li key={issue}>{issue} This question will be skipped.</li>
                ))}
              </ul>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                type="button"
                className="min-h-10 bg-[#3ecf62] hover:bg-[#2bbd52]"
                disabled={isUploading}
                onClick={() => void performQuestionSave(pendingSave)}
              >
                {isUploading ? "Saving..." : "Save anyway"}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="min-h-10 border-amber-500 text-amber-950"
                disabled={isUploading}
                onClick={() => setPendingSave(null)}
              >
                Cancel
              </Button>
            </div>
          </section>
        )}

        {saveNotice && (
          <p
            role="status"
            className="rounded-sm border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950"
          >
            {saveNotice}
          </p>
        )}
      </div>
    </AdminPageShell>
  );
}
