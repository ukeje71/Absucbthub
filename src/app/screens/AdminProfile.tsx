import React, { useState } from "react";
import { useNavigate } from "react-router";
import { useApp } from "../context/AppContext";
import { BottomNav } from "../components/BottomNav";
import {
  Upload,
  FileText,
  CheckCircle,
  User,
  Shield,
  ChevronLeft,
  Calendar,
  BookOpen,
  Image as ImageIcon,
  Loader2,
  ToggleLeft,
  ToggleRight,
  Plus,
  Trash2,
  GripVertical,
} from "lucide-react";
import { Card } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Label } from "../components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import { toast } from "sonner";
import { createWorker, PSM, OEM } from "tesseract.js";
import { generateAnswerForQuestion } from "../../lib/ai";
export function AdminProfile() {
  const { user, courses, uploadedMaterials, saveQuestionSet } = useApp();
  const navigate = useNavigate();

  // Form states
  const [selectedCourse, setSelectedCourse] = useState("");
  const [selectedYear, setSelectedYear] = useState("");
  const [mode, setMode] = useState<"image" | "pdf">("image");

  // Image OCR states
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [isProcessingOCR, setIsProcessingOCR] = useState(false);
  const [isGeneratingAnswers, setIsGeneratingAnswers] = useState(false);

  // Editable questions
  const [questions, setQuestions] = useState<
    {
      id: string;
      number: number;
      text: string;
      options: string[];
      correctAnswer: number;
      explanation: string;
    }[]
  >([]);

  if (!user || user.role !== "admin") {
    navigate("/profile");
    return null;
  }

  // Toggle between Image OCR and PDF (PDF coming later)
  const toggleMode = () => {
    setMode(mode === "image" ? "pdf" : "image");
    setQuestions([]);
    setImageFiles([]);
    setImagePreviews([]);
  };

  // Handle multiple image upload
  const handleImagesChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).filter((file) =>
      file.type.startsWith("image/"),
    );

    if (files.length === 0) {
      toast.error("Please select valid image files");
      return;
    }

    setImageFiles(files);
    setImagePreviews(files.map((file) => URL.createObjectURL(file)));
    setQuestions([]); // Clear previous results
  };

  // Improved Question Parser
  const parseQuestions = (
    rawText: string,
  ): {
    id: string;
    number: number;
    text: string;
    options: string[];
    correctAnswer: number;
    explanation: string;
  }[] => {
    const lines = rawText
      .split(/\n+/)
      .map((l) => l.trim())
      .filter(Boolean);
    const parsed: {
      id: string;
      number: number;
      text: string;
      options: string[];
      correctAnswer: number;
      explanation: string;
    }[] = [];
    let currentNumber = 0;
    let currentText: string[] = [];

    const questionRegex =
      /^(\d+)[.)]\s*(.*)|(?:Question|Q)\s*(\d+)[.)]?\s*(.*)/i;

    for (const line of lines) {
      const match = line.match(questionRegex);

      if (match) {
        if (currentNumber && currentText.length > 0) {
          parsed.push({
            id: crypto.randomUUID(),
            number: currentNumber,
            text: currentText.join(" ").trim(),
            options: ["", "", "", ""],
            correctAnswer: 0,
            explanation: "",
          });
        }

        currentNumber = parseInt(match[1] || match[3]) || 0;
        const textStart = (match[2] || match[4] || "").trim();
        currentText = textStart ? [textStart] : [];
      } else if (currentNumber) {
        currentText.push(line);
      }
    }

    if (currentNumber && currentText.length > 0) {
      parsed.push({
        id: crypto.randomUUID(),
        number: currentNumber,
        text: currentText.join(" ").trim(),
        options: ["", "", "", ""],
        correctAnswer: 0,
        explanation: "",
      });
    }

    if (parsed.length === 0 && rawText.length > 50) {
      parsed.push({
        id: crypto.randomUUID(),
        number: 1,
        text: rawText.trim(),
        options: ["", "", "", ""],
        correctAnswer: 0,
        explanation: "",
      });
    }

    return parsed.sort((a, b) => a.number - b.number);
  };

  // Run Tesseract OCR with improved settings

  // Run Tesseract OCR with improved settings
  const runOCR = async () => {
    if (imageFiles.length === 0) {
      toast.error("Please upload at least one image");
      return;
    }

    setIsProcessingOCR(true);
    let fullText = "";

    const worker = await createWorker("eng", 1, {
      logger: (m) => {
        if (m.status === "recognizing text") {
          console.log(`Progress: ${Math.round(m.progress * 100)}%`);
        }
      },
    });

    try {
      // ✅ Fixed: Use the correct parameter format for TypeScript
      await worker.setParameters({
        tessedit_pageseg_mode: PSM.SINGLE_BLOCK as any, // Better for exam papers
        tessedit_ocr_engine_mode: OEM.LSTM_ONLY as any, // Use LSTM engine
        preserve_interword_spaces: "1",
      });

      for (let i = 0; i < imageFiles.length; i++) {
        const { data } = await worker.recognize(imageFiles[i]);
        fullText += `\n\n--- Image ${i + 1} ---\n${data.text}`;
      }

      const cleanedText = fullText.trim();
      const parsedQuestions = parseQuestions(cleanedText);

      setQuestions(parsedQuestions);

      if (parsedQuestions.length > 0) {
        toast.success(
          `Successfully extracted ${parsedQuestions.length} questions!`,
        );
      } else {
        toast.warning(
          "Text extracted but questions could not be auto-detected. Edit manually.",
        );
      }
    } catch (error) {
      console.error("OCR Error:", error);
      toast.error(
        "Failed to process images. Try clearer or higher resolution images.",
      );
    } finally {
      await worker.terminate();
      setIsProcessingOCR(false);
    }
  };

  // Question editing functions
  const generateAnswers = async () => {
    if (questions.length === 0) {
      toast.error("No parsed questions available to generate answers");
      return;
    }

    setIsGeneratingAnswers(true);

    try {
      const enrichedQuestions = await Promise.all(
        questions.map(async (q) => {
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

  const updateQuestion = (
    id: string,
    field:
      | "number"
      | "text"
      | "options"
      | "correctAnswer"
      | "explanation"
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
        options: ["", "", "", ""],
        correctAnswer: 0,
        explanation: "",
      },
    ]);
  };

  const handleFinalUpload = async () => {
    if (!selectedCourse || !selectedYear) {
      toast.error("Please select a course and academic year");
      return;
    }

    if (questions.length === 0) {
      toast.error("No questions to upload");
      return;
    }

    // Validate all questions have options
    const invalidQuestions = questions.filter(
      (q) =>
        !q.text.trim() ||
        q.options.some((opt) => !opt.trim()) ||
        q.explanation.trim() === "",
    );

    if (invalidQuestions.length > 0) {
      toast.error(
        "All questions must have text, all 4 options, and an explanation",
      );
      return;
    }

    try {
      const questionPayload = questions
        .slice()
        .sort((a, b) => a.number - b.number)
        .map((q) => ({
          questionNumber: q.number,
          question: q.text,
          options: q.options,
          correctAnswer: q.correctAnswer,
          explanation: q.explanation,
        }));

      await saveQuestionSet(selectedCourse, selectedYear, questionPayload);

      toast.success(`${questions.length} questions saved successfully!`);

      setQuestions([]);
      setImageFiles([]);
      setImagePreviews([]);
      setSelectedCourse("");
      setSelectedYear("");
    } catch (error) {
      console.error("Upload error:", error);
      toast.error("Failed to save questions");
    }
  };

  const userMaterials = uploadedMaterials.filter(
    (m) => m.uploadedBy === user.name,
  );

  return (
    <div className="min-h-screen bg-background pb-24">
      <div className="max-w-screen-sm mx-auto">
        {/* Header */}
        <div className="sticky top-0 z-10 bg-zinc-950/80 backdrop-blur-xl border-b border-zinc-800/50">
          <div className="flex items-center gap-3 p-4">
            <button
              onClick={() => navigate("/profile")}
              className="w-10 h-10 rounded-sm bg-zinc-900 flex items-center justify-center hover:bg-zinc-800 transition-colors"
            >
              <ChevronLeft className="w-5 h-5 text-white" />
            </button>
            <div className="flex-1">
              <h1 className="text-xl font-bold text-white">Admin Dashboard</h1>
              <p className="text-sm text-zinc-400">Administrator</p>
            </div>
            <div className="w-10 h-10 rounded-sm bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center">
              <Shield className="w-5 h-5 text-white" />
            </div>
          </div>
        </div>

        <div className="p-6 space-y-8">
          {/* User Info */}
          <Card className="bg-gradient-to-br from-emerald-500/10 to-emerald-600/5 border-emerald-500/20 p-5">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-sm bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center">
                <User className="w-6 h-6 text-white" />
              </div>
              <div>
                <h2 className="font-semibold text-white">{user.name}</h2>
                <p className="text-sm text-emerald-300">{user.email}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-sm text-zinc-400">
              <span>{user.department}</span>
              <span>•</span>
              <span className="text-emerald-400 font-medium">
                {userMaterials.length} uploads
              </span>
            </div>
          </Card>

          {/* Mode Toggle */}
          <Card className="bg-zinc-900 border-zinc-800 p-4">
            <div className="flex items-center justify-between">
              <Label className="text-white">Extraction Method</Label>
              <button
                onClick={toggleMode}
                className="flex items-center gap-2 text-emerald-400 hover:text-emerald-300 transition-colors"
              >
                {mode === "image" ? (
                  <ToggleLeft className="w-6 h-6" />
                ) : (
                  <ToggleRight className="w-6 h-6" />
                )}
                <span className="font-medium capitalize">{mode} Mode</span>
              </button>
            </div>
          </Card>

          {/* Course & Year Selection */}
          <Card className="bg-zinc-900 border-zinc-800 p-6">
            <div className="space-y-4">
              <div>
                <Label className="text-sm text-zinc-400 mb-2 block">
                  Select Course
                </Label>
                <Select
                  value={selectedCourse}
                  onValueChange={setSelectedCourse}
                >
                  <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                    <SelectValue placeholder="Choose a course" />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-800 border-zinc-700">
                    {courses.map((course) => (
                      <SelectItem key={course.id} value={course.id}>
                        {course.code} - {course.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="text-sm text-zinc-400 mb-2 block">
                  Academic Year
                </Label>
                <Select value={selectedYear} onValueChange={setSelectedYear}>
                  <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                    <SelectValue placeholder="Select year" />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-800 border-zinc-700">
                    {["2024", "2023", "2022", "2021", "2020", "2019"].map(
                      (year) => (
                        <SelectItem key={year} value={year}>
                          {year}
                        </SelectItem>
                      ),
                    )}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </Card>

          {/* Image OCR Section */}
          {mode === "image" && (
            <Card className="bg-zinc-900 border-zinc-800 p-6">
              <div className="flex items-center gap-2 mb-5">
                <ImageIcon className="w-5 h-5 text-emerald-400" />
                <h3 className="font-semibold text-white">
                  Extract Questions from Images
                </h3>
              </div>

              <input
                type="file"
                accept="image/*"
                multiple
                onChange={handleImagesChange}
                className="hidden"
                id="image-upload"
              />
              <label
                htmlFor="image-upload"
                className="flex flex-col items-center justify-center gap-3 w-full p-8 bg-zinc-800 border-2 border-dashed border-zinc-700 rounded-sm cursor-pointer hover:border-emerald-500/50 transition-colors"
              >
                <ImageIcon className="w-8 h-8 text-zinc-400" />
                <span className="text-sm text-zinc-300">
                  {imageFiles.length > 0
                    ? `${imageFiles.length} image(s) selected`
                    : "Click to upload quiz images (multiple allowed)"}
                </span>
              </label>

              {imagePreviews.length > 0 && (
                <div className="grid grid-cols-2 gap-3 mt-6">
                  {imagePreviews.map((src, index) => (
                    <img
                      key={index}
                      src={src}
                      alt={`preview-${index}`}
                      className="rounded-sm border border-zinc-700 object-contain"
                    />
                  ))}
                </div>
              )}

              <Button
                onClick={runOCR}
                disabled={imageFiles.length === 0 || isProcessingOCR}
                className="w-full mt-6 bg-emerald-500 hover:bg-emerald-600 h-12"
              >
                {isProcessingOCR ? (
                  <>
                    <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                    Processing Images...
                  </>
                ) : (
                  "Extract Questions with Tesseract"
                )}
              </Button>
            </Card>
          )}

          {/* Editable Questions Section */}
          {questions.length > 0 && (
            <Card className="bg-zinc-900 border-zinc-800 p-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-6">
                <div>
                  <h3 className="font-semibold text-white">
                    Review & Edit Questions
                  </h3>
                  <p className="text-sm text-zinc-400">
                    Each question can now store an AI-generated answer and
                    explanation.
                  </p>
                </div>
                <div className="flex flex-wrap gap-3">
                  <Button
                    onClick={generateAnswers}
                    variant="outline"
                    size="sm"
                    disabled={isGeneratingAnswers || questions.length === 0}
                  >
                    {isGeneratingAnswers ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                        Generating Answers...
                      </>
                    ) : (
                      "Generate Answers"
                    )}
                  </Button>
                  <Button onClick={addNewQuestion} variant="outline" size="sm">
                    <Plus className="w-4 h-4 mr-1" />
                    Add Question
                  </Button>
                </div>
              </div>

              <div className="space-y-6 max-h-[600px] overflow-y-auto pr-2">
                {questions.map((q, index) => (
                  <div
                    key={q.id}
                    className="bg-zinc-950 border border-zinc-700 rounded-lg p-5"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-3">
                        <GripVertical className="w-5 h-5 text-zinc-500" />
                        <span className="font-medium text-emerald-400">
                          Question
                        </span>
                        <input
                          type="number"
                          value={q.number}
                          onChange={(e) =>
                            updateQuestion(
                              q.id,
                              "number",
                              parseInt(e.target.value) || 1,
                            )
                          }
                          className="w-16 bg-zinc-800 border border-zinc-600 rounded px-2 py-1 text-center text-white"
                        />
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => deleteQuestion(q.id)}
                        className="text-red-400 hover:text-red-500"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>

                    <textarea
                      value={q.text}
                      onChange={(e) =>
                        updateQuestion(q.id, "text", e.target.value)
                      }
                      rows={4}
                      className="w-full bg-zinc-900 border border-zinc-700 rounded p-4 text-zinc-200 text-sm resize-y min-h-[100px]"
                      placeholder="Enter question text here..."
                    />

                    <div className="mt-6 space-y-3">
                      <Label className="text-sm font-semibold text-emerald-400">
                        Multiple-Choice Options
                      </Label>
                      <div className="space-y-2">
                        {q.options.map((option, optIdx) => {
                          const optionLetters = ["A", "B", "C", "D"];
                          const isCorrect = q.correctAnswer === optIdx;

                          return (
                            <div key={optIdx} className="flex gap-2">
                              <button
                                onClick={() =>
                                  updateQuestion(q.id, "correctAnswer", optIdx)
                                }
                                className={`flex items-center justify-center w-10 h-10 rounded text-sm font-semibold transition-colors flex-shrink-0 ${
                                  isCorrect
                                    ? "bg-emerald-500 text-white"
                                    : "bg-zinc-800 text-zinc-400 hover:bg-zinc-700"
                                }`}
                              >
                                {optionLetters[optIdx]}
                              </button>
                              <input
                                type="text"
                                value={option}
                                onChange={(e) =>
                                  updateQuestion(
                                    q.id,
                                    "optionIndex",
                                    e.target.value,
                                    optIdx,
                                  )
                                }
                                className="flex-1 bg-zinc-900 border border-zinc-700 rounded px-3 py-2 text-zinc-200 text-sm placeholder-zinc-600"
                                placeholder={`Option ${optionLetters[optIdx]}`}
                              />
                            </div>
                          );
                        })}
                      </div>
                      <p className="text-xs text-zinc-500 mt-2">
                        Click on an option letter to mark it as the correct
                        answer
                      </p>
                    </div>

                    <div className="mt-6">
                      <Label className="text-sm text-zinc-400 mb-2 block">
                        Explanation
                      </Label>
                      <textarea
                        value={q.explanation}
                        onChange={(e) =>
                          updateQuestion(q.id, "explanation", e.target.value)
                        }
                        rows={3}
                        className="w-full bg-zinc-900 border border-zinc-700 rounded p-3 text-zinc-200 text-sm resize-y min-h-[90px]"
                        placeholder="Explain why the correct answer is right"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <Button
                onClick={handleFinalUpload}
                disabled={!selectedCourse || !selectedYear}
                className="w-full mt-8 bg-emerald-500 hover:bg-emerald-600 h-12 text-lg"
              >
                Upload {questions.length} Questions to Course
              </Button>
            </Card>
          )}

          {/* Upload History */}
          <div>
            <h3 className="text-sm font-semibold text-zinc-400 mb-3 uppercase tracking-wide">
              Upload History
            </h3>
            {userMaterials.length === 0 ? (
              <Card className="bg-zinc-900 border-zinc-800 p-8 text-center">
                <div className="w-16 h-16 bg-zinc-800 rounded-full flex items-center justify-center mx-auto mb-3">
                  <Upload className="w-8 h-8 text-zinc-600" />
                </div>
                <p className="text-zinc-400 text-sm">
                  No materials uploaded yet
                </p>
              </Card>
            ) : (
              <div className="space-y-3">
                {userMaterials
                  .sort((a, b) => b.uploadedAt - a.uploadedAt)
                  .map((material) => (
                    <Card
                      key={material.id}
                      className="bg-zinc-900 border-zinc-800 p-4"
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-sm bg-emerald-500/10 flex items-center justify-center flex-shrink-0">
                          <CheckCircle className="w-5 h-5 text-emerald-400" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="font-medium text-white mb-1 truncate">
                            {material.courseTitle}
                          </h4>
                          <p className="text-sm text-zinc-400 mb-2">
                            {material.fileName}
                          </p>
                          <div className="flex items-center gap-3 text-xs text-zinc-500">
                            <div className="flex items-center gap-1">
                              <Calendar className="w-3 h-3" />
                              <span>{material.year}</span>
                            </div>
                            <div className="flex items-center gap-1">
                              <BookOpen className="w-3 h-3" />
                              <span>{material.questionCount} questions</span>
                            </div>
                            <span>
                              {new Date(
                                material.uploadedAt,
                              ).toLocaleDateString()}
                            </span>
                          </div>
                        </div>
                      </div>
                    </Card>
                  ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <BottomNav />
    </div>
  );
}
