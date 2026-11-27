import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronRight,
  ImagePlus,
  Loader2,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useNavigate } from "react-router";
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
import {
  createQuestionInFirestore,
  deleteQuestionInFirestore,
  fetchQuestionCountForCourse,
  fetchQuestionPageForCourse,
  updateQuestionInFirestore,
} from "../../lib/questionStorage";
import type {
  StoredQuestion,
  StoredQuestionFigure,
  StoredQuestionPage,
} from "../../lib/questionStorage";

const PAGE_SIZE = 20;

function answerLabel(correctAnswer: number): string {
  return String.fromCharCode(65 + correctAnswer);
}

function questionSnippet(question: string): string {
  const normalized = question.replace(/\s+/g, " ").trim();
  return normalized.length > 150
    ? `${normalized.slice(0, 147)}...`
    : normalized;
}

function sortQuestions(questions: StoredQuestion[]): StoredQuestion[] {
  return [...questions].sort(
    (left, right) =>
      left.questionNumber - right.questionNumber ||
      left.id.localeCompare(right.id),
  );
}

function figureSource(figure: StoredQuestionFigure): string {
  return figure.url || figure.secure_url || "";
}

export function AdminEditQuestionsPage() {
  const navigate = useNavigate();
  const {
    courses,
    faculties,
    departments,
    academicYears,
    loadingCourses,
    loadingAdminEntities,
    user,
  } = useApp();

  const [selectedFacultyId, setSelectedFacultyId] = useState<string | null>(null);
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<string | null>(
    null,
  );
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [selectedYear, setSelectedYear] = useState("");
  const [search, setSearch] = useState("");
  const [questions, setQuestions] = useState<StoredQuestion[]>([]);
  const [lastDocument, setLastDocument] =
    useState<StoredQuestionPage["lastDocument"]>(null);
  const [totalQuestionCount, setTotalQuestionCount] = useState(0);
  const [matchingQuestionCount, setMatchingQuestionCount] = useState(0);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [draft, setDraft] = useState<StoredQuestion | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const requestGeneration = useRef(0);

  const selectedFaculty = faculties.find(
    (faculty) => faculty.id === selectedFacultyId,
  );
  const selectedDepartment = departments.find(
    (department) => department.id === selectedDepartmentId,
  );
  const selectedCourse = courses.find((course) => course.id === selectedCourseId);

  const visibleDepartments = useMemo(
    () =>
      departments.filter(
        (department) => department.facultyId === selectedFacultyId,
      ),
    [departments, selectedFacultyId],
  );
  const visibleCourses = useMemo(
    () =>
      courses.filter((course) => course.department === selectedDepartmentId),
    [courses, selectedDepartmentId],
  );
  const filteredQuestions = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return questions;
    return questions.filter(
      (question) =>
        String(question.question || "").toLowerCase().includes(term) ||
        String(question.questionNumber).includes(term),
    );
  }, [questions, search]);

  useEffect(() => {
    const requestId = ++requestGeneration.current;
    if (!selectedCourseId) {
      setQuestions([]);
      setLastDocument(null);
      setTotalQuestionCount(0);
      setMatchingQuestionCount(0);
      setLoadingQuestions(false);
      return;
    }

    setQuestions([]);
    setLastDocument(null);
    setLoadingQuestions(true);
    setSearch("");
    const loadCourseQuestions = async () => {
      try {
        const [page, courseCount] = await Promise.all([
          fetchQuestionPageForCourse(
            selectedCourseId,
            selectedYear || undefined,
            PAGE_SIZE,
          ),
          fetchQuestionCountForCourse(selectedCourseId),
        ]);
        const filteredCount = selectedYear
          ? await fetchQuestionCountForCourse(selectedCourseId, selectedYear)
          : courseCount;
        if (requestGeneration.current !== requestId) return;
        setQuestions(sortQuestions(page.questions));
        setLastDocument(page.lastDocument);
        setTotalQuestionCount(courseCount);
        setMatchingQuestionCount(filteredCount);
      } catch (error) {
        if (requestGeneration.current === requestId) {
          showError(error, "Load course questions", "QUESTIONS_LOAD_FAILED");
        }
      } finally {
        if (requestGeneration.current === requestId) setLoadingQuestions(false);
      }
    };

    void loadCourseQuestions();
    return () => {
      requestGeneration.current += 1;
    };
  }, [selectedCourseId, selectedYear]);

  const handleBack = () => {
    if (selectedCourseId) {
      setSelectedCourseId(null);
      setSelectedYear("");
      setSearch("");
    } else if (selectedDepartmentId) {
      setSelectedDepartmentId(null);
    } else if (selectedFacultyId) {
      setSelectedFacultyId(null);
    } else {
      navigate(-1);
    }
  };

  const openNewQuestion = () => {
    if (!selectedCourse) return;
    const defaultYear =
      selectedYear ||
      academicYears.find((year) => year.isActive)?.year ||
      academicYears[0]?.year ||
      "";
    setDraft({
      id: "",
      courseId: selectedCourse.id,
      courseCode: selectedCourse.code,
      year: defaultYear,
      questionNumber: totalQuestionCount + 1,
      question: "",
      options: ["", ""],
      correctAnswer: 0,
      explanation: "",
      type: "objective",
      examFormat: "objective",
      modelAnswer: "",
      markingPoints: "",
      needsReview: false,
      typeAssumed: false,
      faculty: selectedFacultyId || undefined,
      department: selectedDepartmentId || undefined,
      figures: [],
      createdAt: null,
    });
    setEditorOpen(true);
  };

  const openExistingQuestion = (question: StoredQuestion) => {
    setDraft({
      ...question,
      options: [...(question.options || [])],
      figures: Array.isArray(question.figures)
        ? question.figures.filter(
            (figure): figure is StoredQuestionFigure =>
              Boolean(figure) && typeof figure === "object",
          )
        : [],
    });
    setEditorOpen(true);
  };

  const handleLoadMore = async () => {
    if (!selectedCourseId || !lastDocument || loadingMore) return;
    const requestId = requestGeneration.current;
    setLoadingMore(true);
    try {
      const page = await fetchQuestionPageForCourse(
        selectedCourseId,
        selectedYear || undefined,
        PAGE_SIZE,
        lastDocument,
      );
      if (requestGeneration.current !== requestId) return;
      setQuestions((current) => {
        const loadedIds = new Set(current.map((question) => question.id));
        return sortQuestions([
          ...current,
          ...page.questions.filter((question) => !loadedIds.has(question.id)),
        ]);
      });
      setLastDocument(page.lastDocument);
    } catch (error) {
      showError(error, "Load more questions", "QUESTIONS_LOAD_FAILED");
    } finally {
      if (requestGeneration.current === requestId) setLoadingMore(false);
    }
  };

  const updateDraft = <K extends keyof StoredQuestion>(
    field: K,
    value: StoredQuestion[K],
  ) => {
    setDraft((current) => (current ? { ...current, [field]: value } : current));
  };

  const updateFigure = (
    index: number,
    field: keyof StoredQuestionFigure,
    value: string | number,
  ) => {
    setDraft((current) => {
      if (!current) return current;
      const figures = [...(current.figures || [])];
      figures[index] = { ...figures[index], [field]: value };
      return { ...current, figures };
    });
  };

  const handleSave = async (addAnother = false) => {
    if (!draft || !selectedCourse || saving || deleting) return;
    if (!selectedFacultyId || !selectedDepartmentId) {
      showError(
        new Error("Select the course from its faculty and department."),
        "Save question",
        "QUESTIONS_SAVE_FAILED",
      );
      return;
    }
    if (!user) {
      showError(
        new Error("You must be signed in to manage questions."),
        "Save question",
        "QUESTIONS_SAVE_FAILED",
      );
      return;
    }
    const normalizedOptions = draft.options.map((option) => option.trim());
    const filledOptions = normalizedOptions.filter(Boolean);
    if (!draft.question.trim()) {
      showError(
        new Error("Question text is required."),
        "Validate question",
        "VALIDATION_REQUIRED",
      );
      return;
    }
    if (filledOptions.length < 2) {
      showError(
        new Error("Enter at least two answer options."),
        "Validate question",
        "VALIDATION_REQUIRED",
      );
      return;
    }
    if (
      !Number.isInteger(draft.correctAnswer) ||
      draft.correctAnswer < 0 ||
      draft.correctAnswer >= normalizedOptions.length ||
      !normalizedOptions[draft.correctAnswer]
    ) {
      showError(
        new Error("Select exactly one correct answer."),
        "Validate question",
        "VALIDATION_REQUIRED",
      );
      return;
    }

    setSaving(true);
    try {
      const normalizedQuestion = {
        ...draft,
        question: draft.question.trim(),
        options: normalizedOptions,
        year: draft.year.trim(),
        explanation: (draft.explanation || "").trim(),
      };
      if (draft.id) {
        await updateQuestionInFirestore(
          draft.id,
          {
            question: normalizedQuestion.question,
            options: normalizedQuestion.options,
            correctAnswer: normalizedQuestion.correctAnswer,
            explanation: normalizedQuestion.explanation,
            questionNumber: normalizedQuestion.questionNumber,
            year: normalizedQuestion.year,
            figures: normalizedQuestion.figures || [],
          },
          user.id,
        );
        setQuestions((current) =>
          sortQuestions(
            current.flatMap((question) => {
              if (question.id !== draft.id) return [question];
              if (selectedYear && normalizedQuestion.year !== selectedYear) {
                return [];
              }
              return [{ ...question, ...normalizedQuestion }];
            }),
          ),
        );
        if (selectedYear && draft.year === selectedYear) {
          setMatchingQuestionCount((count) =>
            normalizedQuestion.year === selectedYear
              ? count
              : Math.max(0, count - 1),
          );
        }
        setDraft(normalizedQuestion);
        showAppSuccess("Question updated", "Your changes have been saved.");
        setEditorOpen(false);
      } else {
        const { id: _draftId, createdAt: _createdAt, ...questionData } =
          normalizedQuestion;
        const questionId = await createQuestionInFirestore(
          {
            ...questionData,
            courseId: selectedCourse.id,
            courseCode: selectedCourse.code,
            faculty: selectedFacultyId || undefined,
            department: selectedDepartmentId || undefined,
            figures: normalizedQuestion.figures || [],
          },
          user.id,
          user.name,
        );
        const savedQuestion = { ...normalizedQuestion, id: questionId };
        if (!selectedYear || normalizedQuestion.year === selectedYear) {
          setQuestions((current) =>
            sortQuestions([
              savedQuestion,
              ...current.filter((question) => question.id !== questionId),
            ]),
          );
        }
        setTotalQuestionCount((count) => count + 1);
        setMatchingQuestionCount((count) =>
          selectedYear && normalizedQuestion.year !== selectedYear
            ? count
            : count + 1,
        );
        showAppSuccess("Question added", "The question has been saved.");
        if (addAnother) {
          setDraft({
            ...savedQuestion,
            id: "",
            questionNumber: normalizedQuestion.questionNumber + 1,
            question: "",
            options: ["", ""],
            correctAnswer: 0,
            explanation: "",
            figures: [],
            createdAt: null,
          });
        } else {
          setEditorOpen(false);
        }
      }
    } catch (error) {
      showError(error, "Save question", "QUESTIONS_SAVE_FAILED");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!draft?.id || !selectedCourse || deleting || saving) return;
    if (
      !window.confirm(
        "Delete this question? This will not delete any shared figure or image assets.",
      )
    ) {
      return;
    }
    if (!user) {
      showError(
        new Error("You must be signed in to manage questions."),
        "Delete question",
        "QUESTIONS_SAVE_FAILED",
      );
      return;
    }
    setDeleting(true);
    try {
      await deleteQuestionInFirestore(draft.id, selectedCourse.id);
      setQuestions((current) =>
        current.filter((question) => question.id !== draft.id),
      );
      setTotalQuestionCount((count) => Math.max(0, count - 1));
      setMatchingQuestionCount((count) =>
        selectedYear && draft.year !== selectedYear
          ? count
          : Math.max(0, count - 1),
      );
      setEditorOpen(false);
      showAppSuccess("Question deleted", "The question has been removed.");
    } catch (error) {
      showError(error, "Delete question", "QUESTIONS_SAVE_FAILED");
    } finally {
      setDeleting(false);
    }
  };

  const rootLoading = loadingCourses || loadingAdminEntities;
  const breadcrumbs = [
    {
      label: "Faculties",
      active: !selectedFacultyId,
      action: () => {
        setSelectedFacultyId(null);
        setSelectedDepartmentId(null);
        setSelectedCourseId(null);
      },
    },
    ...(selectedFaculty
      ? [
          {
            label: selectedFaculty.name,
            active: !selectedDepartmentId,
            action: () => {
              setSelectedDepartmentId(null);
              setSelectedCourseId(null);
            },
          },
        ]
      : []),
    ...(selectedDepartment
      ? [
          {
            label: selectedDepartment.name,
            active: !selectedCourseId,
            action: () => setSelectedCourseId(null),
          },
        ]
      : []),
    ...(selectedCourse
      ? [{ label: selectedCourse.code, active: true, action: () => undefined }]
      : []),
  ];

  return (
    <AdminPageShell
      title="Edit Questions"
      subtitle="Browse and update questions by faculty, department, and course"
    >
      <div className="mx-auto max-w-3xl space-y-4 pb-24">
        <div className="flex items-start gap-3">
          <Button
            variant="outline"
            onClick={handleBack}
            className="mt-0.5 h-11 min-w-11 shrink-0 border-[#D7E4E8] px-3 text-[#1B4D5C]"
            aria-label="Go back"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <nav
            aria-label="Breadcrumb"
            className="flex min-h-11 flex-wrap items-center gap-1 text-sm"
          >
            {breadcrumbs.map((crumb, index) => (
              <React.Fragment key={`${crumb.label}-${index}`}>
                {index > 0 && (
                  <ChevronRight className="h-4 w-4 text-zinc-400" />
                )}
                <button
                  type="button"
                  onClick={crumb.action}
                  disabled={crumb.active}
                  className={`min-h-10 rounded px-2 text-left ${
                    crumb.active
                      ? "font-semibold text-[#1B4D5C]"
                      : "text-zinc-500 hover:bg-[#E9F9F1] hover:text-[#1B4D5C]"
                  }`}
                >
                  {crumb.label}
                </button>
              </React.Fragment>
            ))}
          </nav>
        </div>

        {!selectedFacultyId && (
          <section aria-labelledby="browse-heading" className="space-y-3">
            <div>
              <h2
                id="browse-heading"
                className="text-xl font-semibold text-[#1B4D5C]"
              >
                Choose a faculty
              </h2>
              <p className="mt-1 text-sm text-zinc-500">
                Start by selecting a faculty.
              </p>
            </div>
            {rootLoading ? (
              <Card className="p-8 text-center">
                <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#3ecf62]" />
              </Card>
            ) : faculties.length ? (
              faculties.map((faculty) => {
                const count = departments.filter(
                  (department) => department.facultyId === faculty.id,
                ).length;
                return (
                  <button
                    key={faculty.id}
                    type="button"
                    onClick={() => setSelectedFacultyId(faculty.id)}
                    className="flex min-h-[76px] w-full items-center justify-between rounded-md border border-[#E7E9EC] bg-white p-4 text-left shadow-sm transition hover:border-[#3ecf62]"
                  >
                    <span>
                      <span className="block font-semibold text-[#1B4D5C]">
                        {faculty.name}
                      </span>
                      <span className="mt-1 block text-sm text-zinc-500">
                        {count} {count === 1 ? "department" : "departments"}
                      </span>
                    </span>
                    <ChevronRight className="h-5 w-5 text-zinc-400" />
                  </button>
                );
              })
            ) : (
              <Card className="border-dashed p-6 text-center text-sm text-zinc-500">
                No faculties are available.
              </Card>
            )}
          </section>
        )}

        {selectedFacultyId && !selectedDepartmentId && (
          <section aria-labelledby="departments-heading" className="space-y-3">
            <div>
              <h2
                id="departments-heading"
                className="text-xl font-semibold text-[#1B4D5C]"
              >
                Departments
              </h2>
              <p className="mt-1 text-sm text-zinc-500">
                {selectedFaculty?.name}
              </p>
            </div>
            {visibleDepartments.length ? (
              visibleDepartments.map((department) => {
                const count = courses.filter(
                  (course) => course.department === department.id,
                ).length;
                return (
                  <button
                    key={department.id}
                    type="button"
                    onClick={() => setSelectedDepartmentId(department.id)}
                    className="flex min-h-[76px] w-full items-center justify-between rounded-md border border-[#E7E9EC] bg-white p-4 text-left shadow-sm transition hover:border-[#3ecf62]"
                  >
                    <span>
                      <span className="block font-semibold text-[#1B4D5C]">
                        {department.name}
                      </span>
                      <span className="mt-1 block text-sm text-zinc-500">
                        {count} {count === 1 ? "course" : "courses"}
                      </span>
                    </span>
                    <ChevronRight className="h-5 w-5 text-zinc-400" />
                  </button>
                );
              })
            ) : (
              <Card className="border-dashed p-6 text-center text-sm text-zinc-500">
                No departments belong to this faculty.
              </Card>
            )}
          </section>
        )}

        {selectedDepartmentId && !selectedCourseId && (
          <section aria-labelledby="courses-heading" className="space-y-3">
            <div>
              <h2
                id="courses-heading"
                className="text-xl font-semibold text-[#1B4D5C]"
              >
                Courses
              </h2>
              <p className="mt-1 text-sm text-zinc-500">
                {selectedDepartment?.name}
              </p>
            </div>
            {visibleCourses.length ? (
              visibleCourses.map((course) => (
                <button
                  key={course.id}
                  type="button"
                  onClick={() => setSelectedCourseId(course.id)}
                  className="flex min-h-[76px] w-full items-center justify-between rounded-md border border-[#E7E9EC] bg-white p-4 text-left shadow-sm transition hover:border-[#3ecf62]"
                >
                  <span>
                    <span className="block font-semibold text-[#1B4D5C]">
                      {course.code} — {course.title}
                    </span>
                    <span className="mt-1 block text-sm text-zinc-500">
                      {(course as typeof course & { questionCount?: number })
                        .questionCount ?? 0}{" "}
                      questions · {course.level}{" "}
                      Level
                    </span>
                  </span>
                  <ChevronRight className="h-5 w-5 text-zinc-400" />
                </button>
              ))
            ) : (
              <Card className="border-dashed p-6 text-center text-sm text-zinc-500">
                No courses belong to this department.
              </Card>
            )}
          </section>
        )}

        {selectedCourse && (
          <section aria-labelledby="course-heading" className="space-y-4">
            <Card className="border border-[#E7E9EC] bg-white p-4 shadow-sm">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-[#E9F9F1]">
                  <BookOpen className="h-5 w-5 text-[#3ecf62]" />
                </div>
                <div className="min-w-0">
                  <h2
                    id="course-heading"
                    className="text-lg font-semibold text-[#1B4D5C]"
                  >
                    {selectedCourse.code} — {selectedCourse.title}
                  </h2>
                  <p className="mt-1 text-sm text-zinc-500">
                    {totalQuestionCount}{" "}
                    {totalQuestionCount === 1 ? "question" : "questions"} ·{" "}
                    {selectedCourse.level} Level
                  </p>
                </div>
              </div>
            </Card>

            <div className="space-y-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <Input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search loaded questions"
                  aria-label="Search loaded questions"
                  className="h-12 border-[#D7E4E8] bg-white pl-10"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="question-year-filter">Filter by year</Label>
                <Select
                  value={selectedYear || "all"}
                  onValueChange={(value) =>
                    setSelectedYear(value === "all" ? "" : value)
                  }
                >
                  <SelectTrigger
                    id="question-year-filter"
                    className="h-12 border-[#D7E4E8] bg-white text-[#1B4D5C]"
                  >
                    <SelectValue placeholder="All years" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All years</SelectItem>
                    {academicYears.map((year) => (
                      <SelectItem key={year.id} value={year.year}>
                        {year.year}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {loadingQuestions ? (
              <Card className="p-8 text-center">
                <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#3ecf62]" />
                <p className="mt-2 text-sm text-zinc-500">
                  Loading the first page...
                </p>
              </Card>
            ) : filteredQuestions.length ? (
              <div className="space-y-3">
                <p className="text-sm text-zinc-500">
                  Showing {filteredQuestions.length} loaded{" "}
                  {filteredQuestions.length === 1 ? "question" : "questions"}
                  {search ? " matching your search" : ""} of{" "}
                  {matchingQuestionCount}.
                </p>
                {filteredQuestions.map((question) => (
                  <button
                    key={question.id}
                    type="button"
                    onClick={() => openExistingQuestion(question)}
                    className="w-full rounded-md border border-[#E7E9EC] bg-white p-4 text-left shadow-sm transition hover:border-[#3ecf62] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#3ecf62]"
                  >
                    <span className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[#1B4D5C]">
                        Question {question.questionNumber}
                      </span>
                      <span className="flex flex-wrap items-center gap-2">
                        {question.year && (
                          <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-medium text-zinc-600">
                            {question.year}
                          </span>
                        )}
                        {Number.isInteger(question.correctAnswer) && (
                          <span className="rounded-full bg-[#E9F9F1] px-3 py-1 text-xs font-semibold text-[#1B4D5C]">
                            Correct: {answerLabel(question.correctAnswer)}
                          </span>
                        )}
                      </span>
                    </span>
                    <span className="mt-2 block text-sm leading-6 text-zinc-600">
                      {questionSnippet(question.question)}
                    </span>
                  </button>
                ))}
                {questions.length < matchingQuestionCount && (
                  <Button
                    variant="outline"
                    onClick={handleLoadMore}
                    disabled={loadingMore}
                    className="h-12 w-full border-[#D7E4E8] text-[#1B4D5C]"
                  >
                    {loadingMore ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Loading...
                      </>
                    ) : (
                      "Load more"
                    )}
                  </Button>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <Card className="border-dashed p-6 text-center text-sm text-zinc-500">
                  {search
                    ? "No loaded questions match your search."
                    : "No questions found for this course and year."}
                </Card>
                {questions.length < matchingQuestionCount && (
                  <Button
                    variant="outline"
                    onClick={handleLoadMore}
                    disabled={loadingMore}
                    className="h-12 w-full border-[#D7E4E8] text-[#1B4D5C]"
                  >
                    {loadingMore ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Loading...
                      </>
                    ) : (
                      "Load more"
                    )}
                  </Button>
                )}
              </div>
            )}
          </section>
        )}
      </div>

      {selectedCourse && !editorOpen && (
        <Button
          type="button"
          onClick={openNewQuestion}
          disabled={loadingQuestions}
          aria-label="Add question"
          className="fixed bottom-6 right-5 z-30 h-14 w-14 rounded-full bg-[#3ecf62] p-0 text-white shadow-lg hover:bg-[#2bbd52] sm:bottom-8 sm:right-8"
        >
          <Plus className="h-6 w-6" />
        </Button>
      )}

      {editorOpen && draft && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-white sm:inset-4 sm:mx-auto sm:max-w-3xl sm:rounded-lg sm:border sm:border-[#D7E4E8] sm:shadow-2xl"
          role="dialog"
          aria-modal="true"
          aria-labelledby="question-editor-title"
        >
          <div className="flex min-h-full flex-col">
            <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-[#E7E9EC] bg-white px-4 py-3 sm:px-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                  {draft.id ? "Edit question" : "Add question"}
                </p>
                <h2
                  id="question-editor-title"
                  className="text-lg font-semibold text-[#1B4D5C]"
                >
                  {selectedCourse?.code} · Question {draft.questionNumber}
                </h2>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditorOpen(false)}
                disabled={saving || deleting}
                aria-label="Cancel editing"
                className="h-11 w-11 shrink-0 border-[#D7E4E8] p-0"
              >
                <X className="h-5 w-5" />
              </Button>
            </header>

            <div className="flex-1 space-y-5 px-4 py-5 sm:px-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="edit-question-number">Question number</Label>
                  <Input
                    id="edit-question-number"
                    type="number"
                    min={1}
                    value={draft.questionNumber}
                    onChange={(event) =>
                      updateDraft(
                        "questionNumber",
                        Math.max(1, Math.floor(Number(event.target.value) || 1)),
                      )
                    }
                    className="h-12 border-[#D7E4E8]"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-question-year">Year / session</Label>
                  <Input
                    id="edit-question-year"
                    value={draft.year}
                    onChange={(event) => updateDraft("year", event.target.value)}
                    placeholder="e.g. 2024"
                    className="h-12 border-[#D7E4E8]"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-question-text">Question text</Label>
                <textarea
                  id="edit-question-text"
                  required
                  value={draft.question}
                  onChange={(event) =>
                    updateDraft("question", event.target.value)
                  }
                  rows={5}
                  className="min-h-32 w-full rounded-md border border-[#D7E4E8] bg-white p-3 text-sm text-[#1B4D5C] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#3ecf62]"
                />
              </div>

              <fieldset className="space-y-3">
                <legend className="text-sm font-medium text-[#1B4D5C]">
                  Answer options
                </legend>
                <p className="text-xs text-zinc-500">
                  Tap the letter for the correct answer.
                </p>
                {draft.options.map((option, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <button
                      type="button"
                      role="radio"
                      aria-checked={draft.correctAnswer === index}
                      aria-label={`Mark option ${answerLabel(index)} as correct`}
                      onClick={() => updateDraft("correctAnswer", index)}
                      disabled={saving || deleting}
                      className={`h-12 w-12 shrink-0 rounded-md border text-sm font-bold ${
                        draft.correctAnswer === index
                          ? "border-[#3ecf62] bg-[#3ecf62] text-white"
                          : "border-[#D7E4E8] bg-[#E9F9F1] text-[#1B4D5C]"
                      }`}
                    >
                      {answerLabel(index)}
                    </button>
                    <Input
                      value={option}
                      onChange={(event) => {
                        const options = [...draft.options];
                        options[index] = event.target.value;
                        updateDraft("options", options);
                      }}
                      disabled={saving || deleting}
                      aria-label={`Option ${answerLabel(index)}`}
                      className="h-12 border-[#D7E4E8]"
                    />
                    {draft.options.length > 2 && (
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => {
                          const options = draft.options.filter(
                            (_value, optionIndex) => optionIndex !== index,
                          );
                          const answer =
                            draft.correctAnswer === index
                              ? 0
                              : draft.correctAnswer > index
                                ? draft.correctAnswer - 1
                                : draft.correctAnswer;
                          updateDraft("options", options);
                          updateDraft("correctAnswer", answer);
                        }}
                        disabled={saving || deleting}
                        aria-label={`Remove option ${answerLabel(index)}`}
                        className="h-11 w-11 shrink-0 p-0 text-zinc-500"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                ))}
                {draft.options.length < 5 && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() =>
                      updateDraft("options", [...draft.options, ""])
                    }
                    disabled={saving || deleting}
                    className="h-11 border-[#D7E4E8] text-[#1B4D5C]"
                  >
                    <Plus className="mr-2 h-4 w-4" />
                    Add option
                  </Button>
                )}
              </fieldset>

              <div className="space-y-2">
                <Label htmlFor="edit-explanation">Explanation</Label>
                <textarea
                  id="edit-explanation"
                  value={draft.explanation || ""}
                  onChange={(event) =>
                    updateDraft("explanation", event.target.value)
                  }
                  rows={4}
                  className="min-h-28 w-full rounded-md border border-[#D7E4E8] bg-white p-3 text-sm text-[#1B4D5C] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#3ecf62]"
                />
              </div>

              <section className="space-y-3" aria-labelledby="figures-heading">
                <div>
                  <h3
                    id="figures-heading"
                    className="text-sm font-medium text-[#1B4D5C]"
                  >
                    Images and figures
                  </h3>
                  <p className="mt-1 text-xs text-zinc-500">
                    Existing figure metadata is preserved. Removing a reference
                    here does not delete its Cloudinary asset.
                  </p>
                </div>
                {(draft.figures || []).map((figure, index) => (
                  <Card
                    key={`${figure.public_id || "figure"}-${index}`}
                    className="space-y-3 border border-[#E7E9EC] p-3"
                  >
                    {figureSource(figure) && (
                      <img
                        src={figureSource(figure)}
                        alt={figure.alt || `Question figure ${index + 1}`}
                        className="max-h-48 w-full rounded object-contain"
                      />
                    )}
                    <div className="space-y-2">
                      <Label htmlFor={`figure-url-${index}`}>Image URL</Label>
                      <Input
                        id={`figure-url-${index}`}
                        value={figureSource(figure)}
                        onChange={(event) =>
                          updateFigure(index, "url", event.target.value)
                        }
                        className="h-12 border-[#D7E4E8]"
                      />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor={`figure-alt-${index}`}>
                          Caption / alt text
                        </Label>
                        <Input
                          id={`figure-alt-${index}`}
                          value={figure.alt || ""}
                          onChange={(event) =>
                            updateFigure(index, "alt", event.target.value)
                          }
                          className="h-12 border-[#D7E4E8]"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor={`figure-placement-${index}`}>
                          Placement
                        </Label>
                        <Input
                          id={`figure-placement-${index}`}
                          value={figure.placement || ""}
                          onChange={(event) =>
                            updateFigure(index, "placement", event.target.value)
                          }
                          placeholder="question / option A"
                          className="h-12 border-[#D7E4E8]"
                        />
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() =>
                        updateDraft(
                          "figures",
                          draft.figures?.filter(
                            (_item, figureIndex) => figureIndex !== index,
                          ) || [],
                        )
                      }
                      disabled={saving || deleting}
                      className="min-h-11 text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="mr-2 h-4 w-4" />
                      Remove figure reference
                    </Button>
                  </Card>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    updateDraft("figures", [
                      ...(draft.figures || []),
                      { url: "", alt: "", placement: "question" },
                    ])
                  }
                  disabled={saving || deleting}
                  className="h-11 border-[#D7E4E8] text-[#1B4D5C]"
                >
                  <ImagePlus className="mr-2 h-4 w-4" />
                  Add figure image
                </Button>
              </section>
            </div>

            <footer className="sticky bottom-0 flex flex-col gap-2 border-t border-[#E7E9EC] bg-white p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <div>
                {draft.id && (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={handleDelete}
                    disabled={saving || deleting}
                    className="min-h-11 text-red-600 hover:bg-red-50"
                  >
                    {deleting ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Trash2 className="mr-2 h-4 w-4" />
                    )}
                    {deleting ? "Deleting..." : "Delete"}
                  </Button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2 sm:flex">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditorOpen(false)}
                  disabled={saving || deleting}
                  className="min-h-12 border-[#D7E4E8] text-[#1B4D5C]"
                >
                  Cancel
                </Button>
                {draft.id ? (
                  <Button
                    type="button"
                    onClick={() => void handleSave()}
                    disabled={saving || deleting}
                    className="min-h-12 bg-[#3ecf62] text-white hover:bg-[#2bbd52]"
                  >
                    {saving ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Check className="mr-2 h-4 w-4" />
                    )}
                    {saving ? "Saving..." : "Save changes"}
                  </Button>
                ) : (
                  <>
                    <Button
                      type="button"
                      onClick={() => void handleSave(true)}
                      disabled={saving || deleting}
                      className="min-h-12 bg-[#1B4D5C] text-white hover:bg-[#163f4b]"
                    >
                      {saving && (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      )}
                      Save and add another
                    </Button>
                    <Button
                      type="button"
                      onClick={() => void handleSave()}
                      disabled={saving || deleting}
                      className="min-h-12 bg-[#3ecf62] text-white hover:bg-[#2bbd52]"
                    >
                      {saving ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <Check className="mr-2 h-4 w-4" />
                      )}
                      Save
                    </Button>
                  </>
                )}
              </div>
            </footer>
          </div>
        </div>
      )}
    </AdminPageShell>
  );
}
