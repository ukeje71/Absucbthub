import React, { useState, useEffect } from "react";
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
  Loader2,
  Plus,
  Trash2,
  GripVertical,
  Settings,
  Building2,
  Users,
  Award,
} from "lucide-react";
import { Card } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Label } from "../components/ui/label";
import { Badge } from "../components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import { Input } from "../components/ui/input";
import { generateAnswerForQuestion } from "../../lib/ai";
import {
  showAppSuccess,
  showCatalogAlert,
  showError,
} from "../components/AppAlert";

export function AdminProfile() {
  const {
    user,
    courses,
    uploadedMaterials,
    saveQuestionSet,
    isAuthenticated,
    faculties,
    departments,
    academicYears,
    addFaculty,
    addDepartment,
    addAcademicYear,
    deleteFaculty,
    deleteDepartment,
    deleteAcademicYear,
    updateAcademicYear,
    addCourse,
    updateCourse,
    deleteCourse,
  } = useApp();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isAuthenticated) {
      navigate("/login");
    } else if (user && user.role !== "admin") {
      navigate("/home");
    }
  }, [isAuthenticated, user, navigate]);

  // Admin management states
  const [activeAdminTab, setActiveAdminTab] = useState<
    "courses-questions" | "faculties" | "departments" | "years"
  >("courses-questions");
  const [newFacultyName, setNewFacultyName] = useState("");
  const [newDepartmentName, setNewDepartmentName] = useState("");
  const [selectedFacultyForDept, setSelectedFacultyForDept] = useState("");
  const [newAcademicYear, setNewAcademicYear] = useState("");
  const [isAddingFaculty, setIsAddingFaculty] = useState(false);
  const [isAddingDepartment, setIsAddingDepartment] = useState(false);
  const [isAddingYear, setIsAddingYear] = useState(false);
  const [isAddingCourse, setIsAddingCourse] = useState(false);

  // Course creation states
  const [newCourseCode, setNewCourseCode] = useState("");
  const [newCourseTitle, setNewCourseTitle] = useState("");
  const [newCourseSemester, setNewCourseSemester] = useState("");
  const [newCourseLevel, setNewCourseLevel] = useState("");
  const [selectedDepartmentForCourse, setSelectedDepartmentForCourse] =
    useState("");

  // Question upload states
  const [selectedCourse, setSelectedCourse] = useState("");
  const [selectedYear, setSelectedYear] = useState("");
  const [selectedFaculty, setSelectedFaculty] = useState("");
  const [selectedDepartment, setSelectedDepartment] = useState("");
  const [examFormat, setExamFormat] = useState<"objective" | "theory">(
    "objective",
  );
  const [isGeneratingAnswers, setIsGeneratingAnswers] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  // Questionsn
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

  const [pdfFiles, setPdfFiles] = useState<File[]>([]);
  const [selectedUploadCourseId, setSelectedUploadCourseId] = useState("");

  if (!user || user.role !== "admin") {
    navigate("/profile");
    return null;
  }

  // ==================== ADMIN MANAGEMENT FUNCTIONS ====================
  const handleAddFaculty = async () => {
    if (!newFacultyName.trim()) {
      showCatalogAlert("VALIDATION_REQUIRED");
      return;
    }

    setIsAddingFaculty(true);
    try {
      await addFaculty(newFacultyName);
      showAppSuccess("Faculty added", "The faculty is now available in the catalog.");
      setNewFacultyName("");
    } catch (error) {
      showError(error, "Add faculty", "DB_SAVE_FAILED", handleAddFaculty);
    } finally {
      setIsAddingFaculty(false);
    }
  };

  const handleAddDepartment = async () => {
    if (!newDepartmentName.trim()) {
      showCatalogAlert("VALIDATION_REQUIRED");
      return;
    }
    if (!selectedFacultyForDept) {
      showCatalogAlert("VALIDATION_REQUIRED");
      return;
    }

    setIsAddingDepartment(true);
    try {
      await addDepartment(newDepartmentName, selectedFacultyForDept);
      showAppSuccess("Department added", "The department is now available in the catalog.");
      setNewDepartmentName("");
      setSelectedFacultyForDept("");
    } catch (error) {
      showError(error, "Add department", "DB_SAVE_FAILED", handleAddDepartment);
    } finally {
      setIsAddingDepartment(false);
    }
  };

  const handleAddAcademicYear = async () => {
    if (!newAcademicYear.trim()) {
      showCatalogAlert("VALIDATION_REQUIRED");
      return;
    }

    setIsAddingYear(true);
    try {
      await addAcademicYear(newAcademicYear, false);
      showAppSuccess("Academic year added", "The academic year is now available in the catalog.");
      setNewAcademicYear("");
    } catch (error) {
      showError(error, "Add academic year", "DB_SAVE_FAILED", handleAddAcademicYear);
    } finally {
      setIsAddingYear(false);
    }
  };

  const handleAddCourse = async () => {
    if (
      !newCourseCode.trim() ||
      !newCourseTitle.trim() ||
      !newCourseSemester.trim() ||
      !newCourseLevel.trim() ||
      !selectedDepartmentForCourse.trim()
    ) {
      showCatalogAlert("VALIDATION_REQUIRED");
      return;
    }

    setIsAddingCourse(true);
    try {
      await addCourse(
        newCourseCode,
        newCourseTitle,
        newCourseSemester,
        newCourseLevel,
        selectedDepartmentForCourse,
      );
      showAppSuccess("Course added", "The course is now available in the catalog.");
      setNewCourseCode("");
      setNewCourseTitle("");
      setNewCourseSemester("");
      setNewCourseLevel("");
      setSelectedDepartmentForCourse("");
    } catch (error) {
      showError(error, "Add course", "DB_SAVE_FAILED", handleAddCourse);
    } finally {
      setIsAddingCourse(false);
    }
  };

  const handleDeleteFaculty = async (facultyId: string) => {
    if (!confirm("Are you sure you want to delete this faculty?")) return;
    try {
      await deleteFaculty(facultyId);
      showAppSuccess("Faculty deleted", "The faculty was removed from the catalog.");
    } catch (error) {
      showError(error, "Delete faculty", "DB_SAVE_FAILED", () => handleDeleteFaculty(facultyId));
    }
  };

  const handleDeleteDepartment = async (departmentId: string) => {
    if (!confirm("Are you sure you want to delete this department?")) return;
    try {
      await deleteDepartment(departmentId);
      showAppSuccess("Department deleted", "The department was removed from the catalog.");
    } catch (error) {
      showError(error, "Delete department", "DB_SAVE_FAILED", () => handleDeleteDepartment(departmentId));
    }
  };

  const handleDeleteAcademicYear = async (yearId: string) => {
    if (!confirm("Are you sure you want to delete this academic year?")) return;
    try {
      await deleteAcademicYear(yearId);
      showAppSuccess("Academic year deleted", "The academic year was removed from the catalog.");
    } catch (error) {
      showError(error, "Delete academic year", "DB_SAVE_FAILED", () => handleDeleteAcademicYear(yearId));
    }
  };

  // ==================== QUESTION UPLOAD FUNCTIONS ====================
  const handlePdfChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).filter(
      (file) => file.type === "application/pdf",
    );

    if (files.length === 0) {
      showCatalogAlert("VALIDATION_REQUIRED");
      return;
    }

    setPdfFiles(files);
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
          if (q.examFormat === "theory") {
            return q; // Skip generation for theory questions
          }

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

    if (!selectedFaculty || !selectedDepartment) {
      showCatalogAlert("VALIDATION_REQUIRED");
      return;
    }

    if (questions.length === 0) {
      showCatalogAlert("VALIDATION_REQUIRED");
      return;
    }

    // Validate all questions
    const invalidQuestions = questions.filter((q) => {
      if (!q.text.trim()) return true;
      if (q.examFormat === "objective") {
        if (q.options.filter((opt) => opt.trim()).length < 4) return true;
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
      const questionPayload = questions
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
          faculty: selectedFaculty,
          department: selectedDepartment,
        }));

      await saveQuestionSet(selectedCourse, selectedYear, questionPayload);

      showAppSuccess(
        "Questions saved",
        `${questions.length} questions were saved successfully.`,
      );

      setQuestions([]);
      setPdfFiles([]);
      setSelectedCourse("");
      setSelectedYear("");
      setSelectedFaculty("");
      setSelectedDepartment("");
      setExamFormat("objective");
    } catch (error) {
      showError(error, "Upload questions", "QUESTIONS_SAVE_FAILED", handleFinalUpload);
    } finally {
      setIsUploading(false);
    }
  };

  const userMaterials = uploadedMaterials.filter(
    (m) => m.uploadedBy === (user?.name || "Unknown"),
  );

  const courseUploadSummaries = Object.values(
    userMaterials.reduce(
      (acc, material) => {
        const existing = acc[material.courseId];
        if (!existing) {
          acc[material.courseId] = {
            courseId: material.courseId,
            courseTitle: material.courseTitle,
            totalQuestions: material.questionCount,
            years: new Set([material.year]),
            sessions: [material],
          };
        } else {
          existing.totalQuestions += material.questionCount;
          existing.years.add(material.year);
          existing.sessions.push(material);
        }
        return acc;
      },
      {} as Record<
        string,
        {
          courseId: string;
          courseTitle: string;
          totalQuestions: number;
          years: Set<string>;
          sessions: typeof userMaterials;
        }
      >,
    ),
  ).map((summary) => ({
    ...summary,
    years: [...summary.years],
    sessions: summary.sessions.sort((a, b) => b.uploadedAt - a.uploadedAt),
  }));

  const selectedUploadSummary = courseUploadSummaries.find(
    (summary) => summary.courseId === selectedUploadCourseId,
  );

  return (
    <div className="min-h-screen bg-background pb-24">
      <div className="max-w-screen-sm mx-auto">
        {/* Header */}
        <div className="sticky top-0 z-10 bg-primary/10 backdrop-blur-xl border-b border-primary/20 dark:bg-zinc-950/80 dark:border-zinc-800/50">
          <div className="flex items-center gap-3 p-4">
            <button
              onClick={() => navigate("/profile")}
              className="w-10 h-10 rounded-sm bg-primary/20 flex items-center justify-center hover:bg-primary/30 transition-colors dark:bg-zinc-900 dark:hover:bg-zinc-800"
            >
              <ChevronLeft className="w-5 h-5 text-white" />
            </button>
            <div className="flex-1">
              <h1 className="text-xl font-bold text-white">Admin Dashboard</h1>
              <p className="text-sm text-primary/70 dark:text-zinc-400">
                Administrator
              </p>
            </div>
            <div className="w-10 h-10 rounded-sm bg-gradient-to-br from-primary to-primary/80 flex items-center justify-center">
              <Shield className="w-5 h-5 text-primary-foreground" />
            </div>
          </div>
        </div>

        <div className="p-6 space-y-8">
          {/* User Info */}
          <Card className="bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20 p-5">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-sm bg-gradient-to-br from-primary to-primary/80 flex items-center justify-center">
                <User className="w-6 h-6 text-primary-foreground" />
              </div>
              <div>
                <h2 className="font-semibold text-white">{user.name}</h2>
                <p className="text-sm text-primary/70">{user.email}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-sm text-zinc-400">
              <span>{user.department}</span>
              <span>•</span>
              <span className="text-primary/70 font-medium">
                {userMaterials.length} uploads
              </span>
            </div>
          </Card>

          {/* Navigation Tabs */}
          <div className="bg-primary/10 border border-primary/20 rounded-sm p-1 backdrop-blur-sm dark:bg-zinc-900/50 dark:border-zinc-800/50">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-1">
              {[
                {
                  value: "courses-questions",
                  label: "Courses & Questions",
                  icon: BookOpen,
                  description: "Manage courses & upload questions",
                },
                {
                  value: "faculties",
                  label: "Faculties",
                  icon: Users,
                  description: "Academic faculties",
                },
                {
                  value: "departments",
                  label: "Departments",
                  icon: Building2,
                  description: "Department management",
                },
                {
                  value: "years",
                  label: "Academic Years",
                  icon: Award,
                  description: "Academic year settings",
                },
              ].map((tab) => {
                const Icon = tab.icon;
                const isActive = activeAdminTab === tab.value;
                return (
                  <button
                    key={tab.value}
                    onClick={() => {
                      if (tab.value === "faculties") {
                        navigate("/admin/faculties");
                      } else if (tab.value === "departments") {
                        navigate("/admin/departments");
                      } else if (tab.value === "years") {
                        navigate("/admin/academic-years");
                      } else {
                        setActiveAdminTab("courses-questions");
                      }
                    }}
                    className={`group relative p-4 rounded-sm transition-all duration-200 text-left ${
                      isActive
                        ? "bg-primary/10 border border-primary/20 shadow-lg shadow-primary/10"
                        : "hover:bg-primary/10 border border-transparent hover:border-primary/20 dark:hover:bg-zinc-800/50 dark:hover:border-zinc-700/50"
                    }`}
                  >
                    <div
                      className={`flex items-center gap-3 mb-2 ${
                        isActive
                          ? "text-primary"
                          : "text-zinc-400 group-hover:text-zinc-200"
                      }`}
                    >
                      <Icon className="w-5 h-5 flex-shrink-0" />
                      <span className="font-medium text-sm leading-tight">
                        {tab.label}
                      </span>
                    </div>
                    <p
                      className={`text-xs leading-tight ${
                        isActive
                          ? "text-primary/70"
                          : "text-zinc-500 group-hover:text-zinc-400"
                      }`}
                    >
                      {tab.description}
                    </p>
                    {isActive && (
                      <div className="absolute inset-0 rounded-sm bg-gradient-to-br from-primary/5 to-transparent pointer-events-none" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Courses & Questions Tab */}
          {activeAdminTab === "courses-questions" && (
            <div className="space-y-8">
              {/* Course Management Section */}
              <div className="grid gap-6">
                {/* Course Statistics */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <Card className="bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20 p-6">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-sm bg-primary/20 flex items-center justify-center">
                        <BookOpen className="w-6 h-6 text-primary" />
                      </div>
                      <div>
                        <p className="text-2xl font-bold text-white">
                          {courses.length}
                        </p>
                        <p className="text-sm text-primary/70">Total Courses</p>
                      </div>
                    </div>
                  </Card>

                  <Card className="bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20 p-6 dark:bg-gradient-to-br dark:from-zinc-800 dark:to-zinc-900 dark:border-zinc-700">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-sm bg-primary/20 flex items-center justify-center">
                        <Users className="w-6 h-6 text-primary" />
                      </div>
                      <div>
                        <p className="text-2xl font-bold text-white">
                          {faculties.length}
                        </p>
                        <p className="text-sm text-primary/70 dark:text-zinc-400">
                          Faculties
                        </p>
                      </div>
                    </div>
                  </Card>

                  <Card className="bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20 p-6 dark:bg-gradient-to-br dark:from-zinc-800 dark:to-zinc-900 dark:border-zinc-700">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-sm bg-primary/20 flex items-center justify-center">
                        <Building2 className="w-6 h-6 text-primary" />
                      </div>
                      <div>
                        <p className="text-2xl font-bold text-white">
                          {departments.length}
                        </p>
                        <p className="text-sm text-primary/70 dark:text-zinc-400">
                          Departments
                        </p>
                      </div>
                    </div>
                  </Card>
                </div>

                {/* Add New Course */}
                <Card className="bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20 p-8 shadow-xl dark:from-zinc-900/50 dark:to-zinc-800/50 dark:border-zinc-700/50">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="w-12 h-12 rounded-sm bg-primary/20 flex items-center justify-center">
                      <Plus className="w-6 h-6 text-primary" />
                    </div>
                    <div>
                      <h3 className="text-xl font-semibold text-white">
                        Add New Course
                      </h3>
                      <p className="text-sm text-primary/70 dark:text-zinc-400">
                        Create courses for your academic catalog
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                    <div className="space-y-2">
                      <Label className="text-sm font-medium text-primary/70 dark:text-zinc-300">
                        Course Code
                      </Label>
                      <Input
                        value={newCourseCode}
                        onChange={(e) => setNewCourseCode(e.target.value)}
                        placeholder="e.g., CSC 101"
                        className="bg-primary/5 border-primary/20 text-zinc-950 h-12 dark:bg-zinc-800/50 dark:border-zinc-600 dark:text-white"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-sm font-medium text-primary/70 dark:text-zinc-300">
                        Course Title
                      </Label>
                      <Input
                        value={newCourseTitle}
                        onChange={(e) => setNewCourseTitle(e.target.value)}
                        placeholder="e.g., Introduction to Computer Science"
                        className="bg-primary/5 border-primary/20 text-zinc-950 h-12 dark:bg-zinc-800/50 dark:border-zinc-600 dark:text-white"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-sm font-medium text-primary/70 dark:text-zinc-300">
                        Semester
                      </Label>
                      <Select
                        value={newCourseSemester}
                        onValueChange={setNewCourseSemester}
                      >
                        <SelectTrigger className="bg-primary/5 border-primary/20 text-zinc-950 h-12 dark:bg-zinc-800/50 dark:border-zinc-600 dark:text-white">
                          <SelectValue placeholder="Select semester" />
                        </SelectTrigger>
                        <SelectContent className="bg-primary/10 border-primary/20 dark:bg-zinc-800 dark:border-zinc-600">
                          <SelectItem value="First Semester">
                            First Semester
                          </SelectItem>
                          <SelectItem value="Second Semester">
                            Second Semester
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-sm font-medium text-primary/70 dark:text-zinc-300">
                        Level
                      </Label>
                      <Select
                        value={newCourseLevel}
                        onValueChange={setNewCourseLevel}
                      >
                        <SelectTrigger className="bg-primary/5 border-primary/20 text-zinc-950 h-12 dark:bg-zinc-800/50 dark:border-zinc-600 dark:text-white">
                          <SelectValue placeholder="Select level" />
                        </SelectTrigger>
                        <SelectContent className="bg-primary/10 border-primary/20 dark:bg-zinc-800 dark:border-zinc-600">
                          <SelectItem value="100">100 Level</SelectItem>
                          <SelectItem value="200">200 Level</SelectItem>
                          <SelectItem value="300">300 Level</SelectItem>
                          <SelectItem value="400">400 Level</SelectItem>
                          <SelectItem value="500">500 Level</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="space-y-2 mb-6">
                    <Label className="text-sm font-medium text-primary/70 dark:text-zinc-300">
                      Department (Optional)
                    </Label>
                    <Select
                      value={selectedDepartmentForCourse}
                      onValueChange={setSelectedDepartmentForCourse}
                    >
                      <SelectTrigger className="bg-primary/5 border-primary/20 text-zinc-950 h-12 dark:bg-zinc-800/50 dark:border-zinc-600 dark:text-white">
                        <SelectValue placeholder="Select department" />
                      </SelectTrigger>
                      <SelectContent className="bg-primary/10 border-primary/20 dark:bg-zinc-800 dark:border-zinc-600">
                        {departments.map((dept) => (
                          <SelectItem key={dept.id} value={dept.id}>
                            {dept.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <Button
                    onClick={handleAddCourse}
                    disabled={
                      isAddingCourse ||
                      !newCourseCode.trim() ||
                      !newCourseTitle.trim() ||
                      !newCourseSemester.trim() ||
                      !newCourseLevel.trim()
                    }
                    className="w-full bg-primary hover:bg-primary/90 shadow-lg h-12"
                  >
                    {isAddingCourse ? (
                      <>
                        <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                        Adding Course...
                      </>
                    ) : (
                      <>
                        <Plus className="w-5 h-5 mr-2" />
                        Add Course
                      </>
                    )}
                  </Button>
                </Card>

                {/* Course List */}
                <Card className="bg-primary/10 border-primary/20 p-6 dark:bg-zinc-900/50 dark:border-zinc-800/50">
                  <div className="flex items-center justify-between mb-6">
                    <div>
                      <h3 className="text-xl font-semibold text-white mb-2">
                        Course Catalog
                      </h3>
                      <p className="text-sm text-primary/70 dark:text-zinc-400">
                        All available courses in the system
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-2xl font-bold text-primary">
                        {courses.length}
                      </p>
                      <p className="text-xs text-primary/70 dark:text-zinc-500">
                        courses
                      </p>
                    </div>
                  </div>

                  {courses.length === 0 ? (
                    <div className="text-center py-12">
                      <BookOpen className="w-16 h-16 text-primary/50 mx-auto mb-4" />
                      <h4 className="text-lg font-medium text-primary/70 mb-2">
                        No Courses Yet
                      </h4>
                      <p className="text-sm text-primary/60">
                        Courses will appear here once they are added to the
                        system
                      </p>
                    </div>
                  ) : (
                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                      {courses.map((course) => (
                        <Card
                          key={course.id}
                          className="bg-primary/5 border-primary/20 p-4 hover:bg-primary/10 transition-colors dark:bg-zinc-800/50 dark:border-zinc-700/50 dark:hover:bg-zinc-800/70"
                        >
                          <div className="flex items-start gap-3">
                            <div className="w-10 h-10 rounded-sm bg-primary/20 flex items-center justify-center flex-shrink-0">
                              <BookOpen className="w-5 h-5 text-primary" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <h4 className="font-medium text-zinc-950 mb-1 truncate dark:text-white">
                                {course.title}
                              </h4>
                              <p className="text-sm text-primary font-medium mb-2">
                                {course.code}
                              </p>
                              <div className="flex items-center gap-2 text-xs text-primary/70 dark:text-zinc-500">
                                <span>{course.semester}</span>
                                <span>•</span>
                                <span>{course.level}</span>
                              </div>
                            </div>
                          </div>
                        </Card>
                      ))}
                    </div>
                  )}
                </Card>
              </div>

              {/* Question Upload Section */}
              {/* Course & Metadata Selection */}
              <Card className="bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20 p-8 shadow-xl dark:from-zinc-900/50 dark:to-zinc-800/50 dark:border-zinc-700/50">
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-12 h-12 rounded-sm bg-primary/20 flex items-center justify-center">
                    <Settings className="w-6 h-6 text-primary" />
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-white">
                      Question Metadata
                    </h3>
                    <p className="text-sm text-primary/70 dark:text-zinc-400">
                      Configure question settings and associations
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label className="text-sm font-medium text-primary/70 dark:text-zinc-300">
                      Faculty
                    </Label>
                    <Select
                      value={selectedFaculty}
                      onValueChange={setSelectedFaculty}
                    >
                      <SelectTrigger className="bg-primary/5 border-primary/20 text-zinc-950 h-12 dark:bg-zinc-800/50 dark:border-zinc-600 dark:text-white">
                        <SelectValue placeholder="Choose faculty" />
                      </SelectTrigger>
                      <SelectContent className="bg-primary/10 border-primary/20 dark:bg-zinc-800 dark:border-zinc-600">
                        {faculties.map((faculty) => (
                          <SelectItem key={faculty.id} value={faculty.id}>
                            {faculty.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-sm font-medium text-primary/70 dark:text-zinc-300">
                      Department
                    </Label>
                    <Select
                      value={selectedDepartment}
                      onValueChange={setSelectedDepartment}
                    >
                      <SelectTrigger className="bg-primary/5 border-primary/20 text-zinc-950 h-12 dark:bg-zinc-800/50 dark:border-zinc-600 dark:text-white">
                        <SelectValue placeholder="Choose department" />
                      </SelectTrigger>
                      <SelectContent className="bg-primary/10 border-primary/20 dark:bg-zinc-800 dark:border-zinc-600">
                        {departments.map((dept) => (
                          <SelectItem key={dept.id} value={dept.id}>
                            {dept.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-sm font-medium text-primary/70 dark:text-zinc-300">
                      Select Course
                    </Label>
                    <Select
                      value={selectedCourse}
                      onValueChange={setSelectedCourse}
                    >
                      <SelectTrigger className="bg-primary/5 border-primary/20 text-zinc-950 h-12 dark:bg-zinc-800/50 dark:border-zinc-600 dark:text-white">
                        <SelectValue placeholder="Choose a course" />
                      </SelectTrigger>
                      <SelectContent className="bg-primary/10 border-primary/20 dark:bg-zinc-800 dark:border-zinc-600">
                        {courses.map((course) => (
                          <SelectItem key={course.id} value={course.id}>
                            {course.code} - {course.title}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-sm font-medium text-primary/70 dark:text-zinc-300">
                      Academic Year
                    </Label>
                    <Select
                      value={selectedYear}
                      onValueChange={setSelectedYear}
                    >
                      <SelectTrigger className="bg-primary/5 border-primary/20 text-zinc-950 h-12 dark:bg-zinc-800/50 dark:border-zinc-600 dark:text-white">
                        <SelectValue placeholder="Select year" />
                      </SelectTrigger>
                      <SelectContent className="bg-primary/10 border-primary/20 dark:bg-zinc-800 dark:border-zinc-600">
                        {academicYears.map((year) => (
                          <SelectItem key={year.id} value={year.year}>
                            {year.year}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </Card>

              {/* Editable Questions Section */}
              <Card className="bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20 p-8 shadow-xl dark:from-zinc-900/50 dark:to-zinc-800/50 dark:border-zinc-700/50">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-8">
                  <div className="mb-4 sm:mb-0">
                    <h3 className="text-xl font-semibold text-white mb-2">
                      Questions to Upload ({questions.length})
                    </h3>
                    <p className="text-sm text-primary/70 dark:text-zinc-400">
                      Manually add questions with exam format selection.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <Button
                      onClick={generateAnswers}
                      variant="outline"
                      size="sm"
                      disabled={isGeneratingAnswers || questions.length === 0}
                      className="border-primary/20 hover:bg-primary/10 text-primary dark:border-zinc-600 dark:hover:bg-zinc-800"
                    >
                      {isGeneratingAnswers ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          Generating...
                        </>
                      ) : (
                        "Generate Answers"
                      )}
                    </Button>
                    <Button
                      onClick={addNewQuestion}
                      className="bg-primary hover:bg-primary/90 shadow-lg"
                      size="sm"
                    >
                      <Plus className="w-4 h-4 mr-2" />
                      Add Question
                    </Button>
                  </div>
                </div>

                {questions.length === 0 && (
                  <div className="text-center py-16">
                    <div className="w-20 h-20 rounded-sm bg-primary/5 flex items-center justify-center mx-auto mb-6 dark:bg-zinc-800/50">
                      <BookOpen className="w-10 h-10 text-primary" />
                    </div>
                    <h4 className="text-lg font-medium text-primary/70 mb-2">
                      No Questions Yet
                    </h4>
                    <p className="text-sm text-primary/60 mb-6">
                      Click "Add Question" to start building your quiz.
                    </p>
                  </div>
                )}

                <div className="space-y-6 max-h-[600px] overflow-y-auto pr-2">
                  {questions.map((q) => (
                    <div
                      key={q.id}
                      className="bg-gradient-to-br from-primary/5 to-primary/10 border-primary/20 rounded-sm p-6 shadow-lg dark:from-zinc-800/50 dark:to-zinc-900/50 dark:border-zinc-700/50"
                    >
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-sm bg-primary/20 flex items-center justify-center">
                            <GripVertical className="w-4 h-4 text-primary" />
                          </div>
                          <span className="font-semibold text-primary text-sm">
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
                            className="w-16 bg-primary/5 border border-primary/20 rounded-sm px-3 py-1.5 text-center text-zinc-950 text-sm dark:bg-zinc-800/50 dark:text-white dark:border-zinc-600"
                          />
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => deleteQuestion(q.id)}
                          className="text-red-400 hover:text-red-500 hover:bg-red-500/10"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                        <div className="space-y-2">
                          <Label className="text-xs font-medium text-primary/70 dark:text-zinc-400">
                            Exam Format
                          </Label>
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
                            <SelectTrigger className="bg-primary/5 border-primary/20 text-zinc-950 h-10 dark:bg-zinc-800/50 dark:border-zinc-600 dark:text-white">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="bg-primary/10 border-primary/20 dark:bg-zinc-800 dark:border-zinc-600">
                              <SelectItem value="objective">
                                Objective
                              </SelectItem>
                              <SelectItem value="theory">Theory</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label className="text-xs font-medium text-primary/70 dark:text-zinc-400">
                            Category (Optional)
                          </Label>
                          <input
                            type="text"
                            value={q.category || ""}
                            onChange={(e) =>
                              updateQuestion(q.id, "category", e.target.value)
                            }
                            className="w-full bg-primary/5 border border-primary/20 rounded-sm px-3 py-2 text-zinc-950 text-sm placeholder-primary/60 h-10 dark:bg-zinc-800/50 dark:text-white dark:border-zinc-600"
                            placeholder="e.g., Chapter 1"
                          />
                        </div>
                      </div>

                      <div className="mb-6">
                        <Label className="text-sm font-medium text-primary/70 mb-3 block dark:text-zinc-300">
                          Question Text
                        </Label>
                        <textarea
                          value={q.text}
                          onChange={(e) =>
                            updateQuestion(q.id, "text", e.target.value)
                          }
                          rows={4}
                          className="w-full bg-primary/5 border border-primary/20 rounded-sm p-4 text-zinc-950 text-sm resize-y min-h-[100px] focus:border-primary/50 focus:ring-1 focus:ring-primary/20 dark:bg-zinc-900/50 dark:border-zinc-700 dark:text-white"
                          placeholder="Enter question text here..."
                        />
                      </div>

                      {q.examFormat === "objective" && (
                        <div className="mb-6">
                          <Label className="text-sm font-semibold text-primary mb-4 flex items-center gap-2">
                            <CheckCircle className="w-4 h-4" />
                            Multiple-Choice Options
                          </Label>
                          <div className="space-y-3">
                            {q.options.map((option, optIdx) => {
                              const optionLetters = ["A", "B", "C", "D", "E"];
                              const isCorrect = q.correctAnswer === optIdx;

                              return (
                                <div key={optIdx} className="flex gap-3">
                                  <button
                                    onClick={() =>
                                      updateQuestion(
                                        q.id,
                                        "correctAnswer",
                                        optIdx,
                                      )
                                    }
                                    className={`flex items-center justify-center w-10 h-10 rounded-sm text-sm font-semibold transition-all duration-200 flex-shrink-0 ${
                                      isCorrect
                                        ? "bg-primary text-primary-foreground shadow-lg"
                                        : "bg-primary/10 text-primary/70 hover:bg-primary/20 hover:text-primary dark:bg-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-700 dark:hover:text-zinc-200"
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
                                    className="flex-1 bg-primary/5 border border-primary/20 rounded-sm px-4 py-2 text-zinc-950 text-sm placeholder-primary/60 focus:border-primary/50 focus:ring-1 focus:ring-primary/20 dark:bg-zinc-900/50 dark:border-zinc-700 dark:text-white"
                                    placeholder={`Option ${optionLetters[optIdx]}`}
                                  />
                                </div>
                              );
                            })}
                          </div>
                          <p className="text-xs text-primary/70 mt-3 flex items-center gap-2 dark:text-zinc-500">
                            <span className="w-1.5 h-1.5 rounded-sm bg-primary"></span>
                            Click on an option letter to mark it as the correct
                            answer
                          </p>
                        </div>
                      )}

                      <div>
                        <Label className="text-sm font-medium text-primary/70 mb-3 flex items-center gap-2 dark:text-zinc-300">
                          <FileText className="w-4 h-4 text-primary" />
                          Explanation
                        </Label>
                        <textarea
                          value={q.explanation}
                          onChange={(e) =>
                            updateQuestion(q.id, "explanation", e.target.value)
                          }
                          rows={3}
                          className="w-full bg-primary/5 border border-primary/20 rounded-sm p-4 text-zinc-950 text-sm resize-y min-h-[90px] focus:border-primary/50 focus:ring-1 focus:ring-primary/20 dark:bg-zinc-900/50 dark:border-zinc-700 dark:text-white"
                          placeholder="Explain the answer or provide context"
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {questions.length > 0 && (
                  <div className="mt-8 pt-6 border-t border-primary/20 dark:border-zinc-700/50">
                    <Button
                      onClick={handleFinalUpload}
                      disabled={
                        !selectedCourse ||
                        !selectedYear ||
                        !selectedFaculty ||
                        !selectedDepartment ||
                        isUploading
                      }
                      className="w-full bg-primary hover:bg-primary/90 h-14 text-lg shadow-xl"
                    >
                      {isUploading ? (
                        <>
                          <Loader2 className="w-6 h-6 mr-3 animate-spin" />
                          Uploading {questions.length} Questions...
                        </>
                      ) : (
                        `Upload ${questions.length} Questions`
                      )}
                    </Button>
                  </div>
                )}
              </Card>

              {/* Course Upload Library */}
              <div>
                <h3 className="text-sm font-semibold text-primary/70 mb-3 uppercase tracking-wide dark:text-zinc-400">
                  Course Upload Library
                </h3>
                {courseUploadSummaries.length === 0 ? (
                  <Card className="bg-primary/10 border-primary/20 p-8 text-center dark:bg-zinc-900 dark:border-zinc-800">
                    <div className="w-16 h-16 bg-primary/5 rounded-sm flex items-center justify-center mx-auto mb-3 dark:bg-zinc-800">
                      <Upload className="w-8 h-8 text-primary" />
                    </div>
                    <p className="text-primary/70 text-sm">
                      No courses have been uploaded yet.
                    </p>
                  </Card>
                ) : (
                  <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
                    <div className="space-y-3">
                      {courseUploadSummaries.map((summary) => {
                        const course = courses.find(
                          (course) => course.id === summary.courseId,
                        );
                        return (
                          <Card
                            key={summary.courseId}
                            className={`cursor-pointer bg-primary/5 border-primary/20 p-4 transition-colors dark:bg-zinc-900 dark:border-zinc-800 ${
                              selectedUploadCourseId === summary.courseId
                                ? "border-primary/70 bg-primary/10 dark:bg-zinc-800"
                                : "dark:hover:border-zinc-700"
                            }`}
                            onClick={() =>
                              setSelectedUploadCourseId(summary.courseId)
                            }
                          >
                            <div className="flex items-start gap-3">
                              <div className="w-10 h-10 rounded-sm bg-primary/20 flex items-center justify-center flex-shrink-0">
                                <BookOpen className="w-5 h-5 text-primary" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <h4 className="font-medium text-zinc-950 mb-1 truncate dark:text-white">
                                  {course?.code || "?"} {summary.courseTitle}
                                </h4>
                                <div className="flex flex-wrap gap-2 text-xs text-primary/70 dark:text-zinc-500">
                                  <span>
                                    {summary.totalQuestions} questions
                                  </span>
                                  <span>•</span>
                                  <span>{summary.years.length} year(s)</span>
                                  <span>•</span>
                                  <span>
                                    {summary.sessions.length} session(s)
                                  </span>
                                </div>
                              </div>
                            </div>
                          </Card>
                        );
                      })}
                    </div>

                    <div className="space-y-3">
                      <Card className="bg-primary/10 border-primary/20 p-6 dark:bg-zinc-900 dark:border-zinc-800">
                        <div className="flex items-center justify-between mb-4">
                          <div>
                            <p className="text-sm text-primary/70 uppercase tracking-wide dark:text-zinc-400">
                              {selectedUploadSummary
                                ? "Details"
                                : "Select a course"}
                            </p>
                            <h3 className="text-xl font-semibold text-zinc-950 dark:text-white">
                              {selectedUploadSummary
                                ? selectedUploadSummary.courseTitle
                                : "Course Upload Details"}
                            </h3>
                          </div>
                          {selectedUploadSummary && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setSelectedUploadCourseId("")}
                              className="border-primary/20 text-primary dark:border-zinc-700 dark:text-zinc-200"
                            >
                              Clear
                            </Button>
                          )}
                        </div>
                        {selectedUploadSummary ? (
                          <div className="space-y-4">
                            <div className="rounded-sm bg-primary/5 border border-primary/20 p-4 dark:bg-zinc-950/80 dark:border-zinc-800">
                              <p className="text-sm text-primary/70">
                                Total questions uploaded
                              </p>
                              <p className="text-3xl font-semibold text-zinc-950 dark:text-white">
                                {selectedUploadSummary.totalQuestions}
                              </p>
                            </div>
                            <div className="rounded-sm bg-primary/5 border border-primary/20 p-4 dark:bg-zinc-950/80 dark:border-zinc-800">
                              <p className="text-sm text-primary/70 mb-3">
                                Academic sessions
                              </p>
                              <div className="space-y-3">
                                {selectedUploadSummary.sessions.map(
                                  (session) => (
                                    <div
                                      key={session.id}
                                      className="p-4 rounded-sm bg-primary/10 border border-primary/20 dark:bg-zinc-900 dark:border-zinc-800"
                                    >
                                      <div className="flex items-center justify-between gap-3 mb-3">
                                        <div>
                                          <p className="text-sm text-primary/70 dark:text-zinc-400">
                                            {session.year}
                                          </p>
                                          <h4 className="text-zinc-950 font-medium dark:text-white">
                                            {session.questionCount} questions
                                          </h4>
                                        </div>
                                        <div className="text-right text-xs text-primary/70 dark:text-zinc-500">
                                          <p>
                                            {new Date(
                                              session.uploadedAt,
                                            ).toLocaleDateString()}
                                          </p>
                                        </div>
                                      </div>
                                      <div className="flex flex-wrap gap-2 items-center text-xs text-primary/70 dark:text-zinc-500">
                                        <Badge className="bg-primary/10 border-0 text-primary/90 dark:bg-zinc-800 dark:text-zinc-300">
                                          {session.fileName}
                                        </Badge>
                                        <Button
                                          variant="outline"
                                          size="sm"
                                          onClick={() =>
                                            showAppSuccess(
                                              "Coming soon",
                                              "Question management isn't available yet.",
                                            )
                                          }
                                          className="border-primary/20 text-primary dark:border-zinc-700 dark:text-zinc-200"
                                        >
                                          View / Manage
                                        </Button>
                                      </div>
                                    </div>
                                  ),
                                )}
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="rounded-sm bg-primary/10 border border-primary/20 p-6 text-primary/70 dark:bg-zinc-900 dark:border-zinc-800 dark:text-zinc-400">
                            Select a course above to view upload sessions and
                            manage them.
                          </div>
                        )}
                      </Card>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Faculties Tab */}
          {activeAdminTab === "faculties" && (
            <div className="space-y-8">
              <Card className="bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20 p-8 shadow-xl dark:from-zinc-900/50 dark:to-zinc-800/50 dark:border-zinc-700/50">
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-12 h-12 rounded-sm bg-primary/20 flex items-center justify-center">
                    <Users className="w-6 h-6 text-primary" />
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-white">
                      Add New Faculty
                    </h3>
                    <p className="text-sm text-primary/70 dark:text-zinc-400">
                      Create academic faculties for your institution
                    </p>
                  </div>
                </div>
                <div className="flex gap-3">
                  <Input
                    value={newFacultyName}
                    onChange={(e) => setNewFacultyName(e.target.value)}
                    placeholder="Enter faculty name (e.g., Faculty of Science)"
                    className="flex-1 bg-primary/5 border-primary/20 text-zinc-950 h-12 dark:bg-zinc-800/50 dark:border-zinc-600 dark:text-white"
                  />
                  <Button
                    onClick={handleAddFaculty}
                    disabled={isAddingFaculty || !newFacultyName.trim()}
                    className="bg-primary hover:bg-primary/90 shadow-lg h-12 px-6"
                  >
                    {isAddingFaculty ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <Plus className="w-5 h-5" />
                    )}
                  </Button>
                </div>
              </Card>

              <div className="space-y-4">
                {faculties.length === 0 ? (
                  <Card className="bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20 p-12 text-center shadow-xl dark:from-zinc-900/50 dark:to-zinc-800/50 dark:border-zinc-700/50">
                    <div className="w-20 h-20 rounded-sm bg-primary/5 flex items-center justify-center mx-auto mb-6 dark:bg-zinc-800/50">
                      <Users className="w-10 h-10 text-primary" />
                    </div>
                    <h4 className="text-lg font-medium text-primary/70 mb-2 dark:text-zinc-400">
                      No Faculties Yet
                    </h4>
                    <p className="text-sm text-primary/60 dark:text-zinc-500">
                      Create your first faculty to get started with organizing
                      your institution.
                    </p>
                  </Card>
                ) : (
                  faculties.map((faculty) => (
                    <Card
                      key={faculty.id}
                      className="bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20 p-6 shadow-lg hover:shadow-xl transition-shadow dark:from-zinc-900/50 dark:to-zinc-800/50 dark:border-zinc-700/50"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 rounded-sm bg-primary/20 flex items-center justify-center">
                            <Users className="w-6 h-6 text-primary" />
                          </div>
                          <div>
                            <h4 className="font-semibold text-zinc-950 text-lg dark:text-white">
                              {faculty.name}
                            </h4>
                            <p className="text-sm text-primary/70 dark:text-zinc-500">
                              Created{" "}
                              {new Date(faculty.createdAt).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteFaculty(faculty.id)}
                          className="text-red-400 hover:text-red-500 hover:bg-red-500/10"
                        >
                          <Trash2 className="w-5 h-5" />
                        </Button>
                      </div>
                    </Card>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Departments Tab */}
          {activeAdminTab === "departments" && (
            <div className="space-y-8">
              <Card className="bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20 p-8 shadow-xl dark:from-zinc-900/50 dark:to-zinc-800/50 dark:border-zinc-700/50">
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-12 h-12 rounded-sm bg-primary/20 flex items-center justify-center">
                    <Building2 className="w-6 h-6 text-primary" />
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-white">
                      Add New Department
                    </h3>
                    <p className="text-sm text-primary/70 dark:text-zinc-400">
                      Create departments within faculties
                    </p>
                  </div>
                </div>
                <div className="space-y-6">
                  <div className="space-y-2">
                    <Label className="text-sm font-medium text-primary/70 dark:text-zinc-300">
                      Select Faculty
                    </Label>
                    <Select
                      value={selectedFacultyForDept}
                      onValueChange={setSelectedFacultyForDept}
                    >
                      <SelectTrigger className="bg-primary/5 border-primary/20 text-zinc-950 h-12 dark:bg-zinc-800/50 dark:border-zinc-600 dark:text-white">
                        <SelectValue placeholder="Choose faculty" />
                      </SelectTrigger>
                      <SelectContent className="bg-primary/10 border-primary/20 dark:bg-zinc-800 dark:border-zinc-600">
                        {faculties.map((faculty) => (
                          <SelectItem key={faculty.id} value={faculty.id}>
                            {faculty.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex gap-3">
                    <Input
                      value={newDepartmentName}
                      onChange={(e) => setNewDepartmentName(e.target.value)}
                      placeholder="Enter department name (e.g., Computer Science)"
                      className="flex-1 bg-primary/5 border-primary/20 text-zinc-950 h-12 dark:bg-zinc-800/50 dark:border-zinc-600 dark:text-white"
                    />
                    <Button
                      onClick={handleAddDepartment}
                      disabled={
                        isAddingDepartment ||
                        !newDepartmentName.trim() ||
                        !selectedFacultyForDept
                      }
                      className="bg-primary hover:bg-primary/90 shadow-lg h-12 px-6"
                    >
                      {isAddingDepartment ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                      ) : (
                        <Plus className="w-5 h-5" />
                      )}
                    </Button>
                  </div>
                </div>
              </Card>

              <div className="space-y-4">
                {departments.length === 0 ? (
                  <Card className="bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20 p-12 text-center shadow-xl dark:from-zinc-900/50 dark:to-zinc-800/50 dark:border-zinc-700/50">
                    <div className="w-20 h-20 rounded-sm bg-primary/5 flex items-center justify-center mx-auto mb-6 dark:bg-zinc-800/50">
                      <Building2 className="w-10 h-10 text-primary" />
                    </div>
                    <h4 className="text-lg font-medium text-primary/70 mb-2 dark:text-zinc-400">
                      No Departments Yet
                    </h4>
                    <p className="text-sm text-primary/60 dark:text-zinc-500">
                      Create departments under faculties to organize your
                      courses.
                    </p>
                  </Card>
                ) : (
                  departments.map((dept) => {
                    const faculty = faculties.find(
                      (f) => f.id === dept.facultyId,
                    );
                    return (
                      <Card
                        key={dept.id}
                        className="bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20 p-6 shadow-lg hover:shadow-xl transition-shadow dark:from-zinc-900/50 dark:to-zinc-800/50 dark:border-zinc-700/50"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-sm bg-primary/20 flex items-center justify-center">
                              <Building2 className="w-6 h-6 text-primary" />
                            </div>
                            <div>
                              <h4 className="font-semibold text-zinc-950 text-lg dark:text-white">
                                {dept.name}
                              </h4>
                              <p className="text-sm text-primary/70 dark:text-zinc-500">
                                {faculty?.name || "Unknown Faculty"}
                              </p>
                              <p className="text-xs text-primary/70 mt-1 dark:text-zinc-500">
                                Created{" "}
                                {new Date(dept.createdAt).toLocaleDateString()}
                              </p>
                            </div>
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteDepartment(dept.id)}
                            className="text-red-400 hover:text-red-500 hover:bg-red-500/10"
                          >
                            <Trash2 className="w-5 h-5" />
                          </Button>
                        </div>
                      </Card>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* Academic Years Tab */}
          {activeAdminTab === "years" && (
            <div className="space-y-8">
              <Card className="bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20 p-8 shadow-xl dark:from-zinc-900/50 dark:to-zinc-800/50 dark:border-zinc-700/50">
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-12 h-12 rounded-sm bg-primary/20 flex items-center justify-center">
                    <Award className="w-6 h-6 text-primary" />
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-white">
                      Add New Academic Year
                    </h3>
                    <p className="text-sm text-primary/70 dark:text-zinc-400">
                      Create academic years for question organization
                    </p>
                  </div>
                </div>
                <div className="flex gap-3">
                  <Input
                    value={newAcademicYear}
                    onChange={(e) => setNewAcademicYear(e.target.value)}
                    placeholder="e.g., 2024/2025"
                    className="flex-1 bg-primary/5 border-primary/20 text-zinc-950 h-12 dark:bg-zinc-800/50 dark:border-zinc-600 dark:text-white"
                  />
                  <Button
                    onClick={handleAddAcademicYear}
                    disabled={isAddingYear || !newAcademicYear.trim()}
                    className="bg-primary hover:bg-primary/90 shadow-lg h-12 px-6"
                  >
                    {isAddingYear ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <Plus className="w-5 h-5" />
                    )}
                  </Button>
                </div>
              </Card>

              <div className="space-y-4">
                {academicYears.length === 0 ? (
                  <Card className="bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20 p-12 text-center shadow-xl dark:from-zinc-900/50 dark:to-zinc-800/50 dark:border-zinc-700/50">
                    <div className="w-20 h-20 rounded-sm bg-primary/5 flex items-center justify-center mx-auto mb-6 dark:bg-zinc-800/50">
                      <Award className="w-10 h-10 text-primary" />
                    </div>
                    <h4 className="text-lg font-medium text-primary/70 mb-2 dark:text-zinc-400">
                      No Academic Years Yet
                    </h4>
                    <p className="text-sm text-primary/60 dark:text-zinc-500">
                      Create academic years to organize questions by time
                      period.
                    </p>
                  </Card>
                ) : (
                  academicYears.map((year) => (
                    <Card
                      key={year.id}
                      className="bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20 p-6 shadow-lg hover:shadow-xl transition-shadow dark:from-zinc-900/50 dark:to-zinc-800/50 dark:border-zinc-700/50"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 rounded-sm bg-primary/20 flex items-center justify-center">
                            <Award className="w-6 h-6 text-primary" />
                          </div>
                          <div>
                            <h4 className="font-semibold text-zinc-950 text-lg dark:text-white">
                              {year.year}
                            </h4>
                            <div className="flex items-center gap-2 mt-1">
                              <span
                                className={`inline-flex items-center px-2.5 py-0.5 rounded-sm text-xs font-medium ${
                                  year.isActive
                                    ? "bg-primary/20 text-primary border border-primary/30"
                                    : "bg-primary/10 text-primary/70 border border-primary/20"
                                }`}
                              >
                                {year.isActive ? "Active" : "Inactive"}
                              </span>
                            </div>
                            <p className="text-xs text-primary/70 mt-2 dark:text-zinc-500">
                              Created{" "}
                              {new Date(year.createdAt).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              updateAcademicYear(year.id, {
                                isActive: !year.isActive,
                              })
                            }
                            className={
                              year.isActive
                                ? "text-primary hover:bg-primary/10"
                                : "text-primary/70 hover:bg-primary/10"
                            }
                          >
                            {year.isActive ? "Active" : "Inactive"}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteAcademicYear(year.id)}
                            className="text-red-400 hover:text-red-500 hover:bg-red-500/10"
                          >
                            <Trash2 className="w-5 h-5" />
                          </Button>
                        </div>
                      </div>
                    </Card>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <BottomNav />
    </div>
  );
}
