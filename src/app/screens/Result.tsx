import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router";
import {
  collection,
  onSnapshot,
  orderBy,
  query,
  where,
} from "firebase/firestore";
import { useApp } from "../context/AppContext";
import { db } from "../../lib/firebase";
import { StoredQuestion } from "../../lib/questionStorage";
import {
  ArrowLeft,
  Trophy,
  Target,
  TrendingUp,
  Clock,
  CheckCircle,
  XCircle,
  RotateCcw,
  Home,
  Download,
  ChevronDown,
} from "lucide-react";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { Progress } from "../components/ui/progress";
import { Badge } from "../components/ui/badge";

type ResultTab = "overview" | "breakdown" | "review" | "weak";
type FilterMode = "all" | "correct" | "incorrect" | "unanswered";

const formatMinutes = (ms: number) => {
  const totalSeconds = Math.round(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}m ${seconds.toString().padStart(2, "0")}s`;
};

const getTopic = (question: StoredQuestion) => {
  return (
    question.category?.trim() ||
    question.department?.trim() ||
    question.examFormat ||
    "General"
  );
};

export function Result() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const { sessions, courses, isAuthenticated, user, createCBTSession } =
    useApp();
  const navigate = useNavigate();

  const session = sessions.find((s) => s.id === sessionId);
  const course = session
    ? courses.find((c) => c.id === session.courseId)
    : undefined;

  const [questions, setQuestions] = useState<StoredQuestion[]>([]);
  const [loadingQuestions, setLoadingQuestions] = useState(true);
  const [questionsError, setQuestionsError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ResultTab>("overview");
  const [filterMode, setFilterMode] = useState<FilterMode>("all");
  const [selectedTopic, setSelectedTopic] = useState<string>("all");

  useEffect(() => {
    if (!isAuthenticated) {
      navigate("/login");
    } else if (user?.role === "admin") {
      navigate("/admin");
    }
  }, [isAuthenticated, user, navigate]);

  useEffect(() => {
    if (!session || !course) return;
    setLoadingQuestions(true);
    setQuestionsError(null);

    const q = query(
      collection(db, "questions"),
      where("courseId", "==", session.courseId),
      where("year", "==", session.year),
      orderBy("questionNumber"),
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const questionList = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })) as StoredQuestion[];
        setQuestions(questionList);
        setLoadingQuestions(false);
      },
      (error) => {
        console.error("Error loading result questions:", error);
        setQuestionsError("Unable to load your questions from Firestore.");
        setLoadingQuestions(false);
      },
    );

    return () => unsubscribe();
  }, [course, session]);

  const answers = session?.answers ?? {};

  const questionSummary = useMemo(() => {
    const rows = questions.map((question, index) => {
      const selectedIndex =
        typeof answers[index] === "number" ? answers[index] : undefined;
      const selectedLabel =
        selectedIndex === undefined
          ? "Unanswered"
          : (question.options?.[selectedIndex] ?? "Unknown");
      const correctLabel =
        question.options?.[question.correctAnswer] ?? "Unknown";
      const status =
        selectedIndex === undefined
          ? "unanswered"
          : selectedIndex === question.correctAnswer
            ? "correct"
            : "incorrect";
      return {
        question,
        index,
        topic: getTopic(question),
        selectedIndex,
        selectedLabel,
        correctLabel,
        status,
      };
    });

    const totals = rows.reduce(
      (acc, row) => {
        acc.total += 1;
        if (row.status === "correct") acc.correct += 1;
        if (row.status === "incorrect") acc.incorrect += 1;
        if (row.status === "unanswered") acc.unanswered += 1;
        const topic = row.topic;
        const topicStats = acc.topics[topic] ?? {
          topic,
          total: 0,
          correct: 0,
          incorrect: 0,
          unanswered: 0,
        };
        topicStats.total += 1;
        if (row.status === "correct") topicStats.correct += 1;
        if (row.status === "incorrect") topicStats.incorrect += 1;
        if (row.status === "unanswered") topicStats.unanswered += 1;
        acc.topics[topic] = topicStats;
        return acc;
      },
      {
        total: 0,
        correct: 0,
        incorrect: 0,
        unanswered: 0,
        topics: {} as Record<
          string,
          {
            topic: string;
            total: number;
            correct: number;
            incorrect: number;
            unanswered: number;
          }
        >,
        rows,
      },
    );

    const topics = Object.values(totals.topics).map((topic) => ({
      ...topic,
      accuracy: topic.total
        ? Math.round((topic.correct / topic.total) * 100)
        : 0,
      loss: topic.total
        ? Math.round(((topic.incorrect + topic.unanswered) / topic.total) * 100)
        : 0,
    }));

    const sortedTopics = topics.sort((a, b) => {
      if (b.incorrect !== a.incorrect) return b.incorrect - a.incorrect;
      return b.loss - a.loss;
    });

    return {
      rows,
      totals,
      topics: sortedTopics,
      scorePercent: totals.total
        ? Math.round((totals.correct / totals.total) * 100)
        : 0,
    };
  }, [answers, questions]);

  const filteredQuestions = useMemo(() => {
    return questionSummary.rows.filter((row) => {
      if (filterMode !== "all" && row.status !== filterMode) return false;
      if (selectedTopic !== "all" && row.topic !== selectedTopic) return false;
      return true;
    });
  }, [filterMode, questionSummary.rows, selectedTopic]);

  const topicOptions = useMemo(() => {
    const topics = Array.from(
      new Set(questionSummary.rows.map((row) => row.topic)),
    );
    return ["all", ...topics];
  }, [questionSummary.rows]);

  const previousAttempts = useMemo(() => {
    if (!session) return [];
    return sessions
      .filter(
        (candidate) =>
          candidate.courseId === session.courseId &&
          candidate.id !== session.id &&
          candidate.endTime !== undefined,
      )
      .sort((a, b) => (b.endTime || 0) - (a.endTime || 0));
  }, [session, sessions]);

  const score = questionSummary.scorePercent;
  const timeTaken =
    session?.startTime && session?.endTime
      ? formatMinutes(session.endTime - session.startTime)
      : "N/A";

  const handleExportReport = useCallback(() => {
    const rows = [
      [
        "Question #",
        "Topic",
        "Question",
        "Selected Answer",
        "Correct Answer",
        "Status",
      ],
      ...questionSummary.rows.map((row) => [
        String(row.index + 1),
        row.topic,
        row.question.question.replace(/\r?\n|\,/g, " "),
        row.selectedLabel,
        row.correctLabel,
        row.status,
      ]),
    ];
    const csv = rows
      .map((row) =>
        row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(","),
      )
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${course?.code || "analysis"}-${session?.year || "result"}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [course?.code, questionSummary.rows, session?.year]);

  const handleRetry = useCallback(() => {
    if (!session) return;
    const nextSessionId = createCBTSession(session.courseId, session.year);
    navigate(`/cbt/${nextSessionId}`);
  }, [createCBTSession, navigate, session]);

  if (!session || !course) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <p className="text-zinc-400">Result not found</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 pb-10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="sticky top-0 z-20 bg-zinc-950 border-b border-zinc-800 py-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <button
                onClick={() => navigate(-1)}
                className="inline-flex items-center gap-2 text-zinc-400 hover:text-white"
              >
                <ArrowLeft className="w-5 h-5" />
                Back
              </button>
              <p className="text-sm text-zinc-500 mt-2">
                {course.code} • {course.title}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={handleRetry}>
                <RotateCcw className="w-4 h-4" />
                Retake Quiz
              </Button>
              <Button size="sm" variant="outline" onClick={handleExportReport}>
                <Download className="w-4 h-4" />
                Export Report
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setActiveTab("review")}
              >
                Review Answers
              </Button>
            </div>
          </div>
        </div>

        <div className="grid gap-4 xl:grid-cols-[1.3fr_0.9fr] mt-6">
          <div className="space-y-4">
            <Card className="bg-zinc-900 border-zinc-800 p-6">
              <div className="grid gap-6 lg:grid-cols-[1fr_0.9fr] lg:items-center">
                <div>
                  <p className="text-xs uppercase tracking-[0.24em] text-zinc-500 mb-4">
                    Assessment analysis
                  </p>
                  <div className="flex items-center gap-3">
                    <div className="rounded-3xl bg-zinc-950/70 p-4">
                      <div className="relative flex h-32 w-32 items-center justify-center">
                        <svg
                          className="absolute inset-0 h-full w-full"
                          viewBox="0 0 120 120"
                        >
                          <circle
                            cx="60"
                            cy="60"
                            r="52"
                            className="stroke-zinc-800"
                            strokeWidth="16"
                            fill="none"
                          />
                          <circle
                            cx="60"
                            cy="60"
                            r="52"
                            className="stroke-primary"
                            strokeWidth="16"
                            fill="none"
                            strokeLinecap="round"
                            style={{
                              strokeDasharray: 2 * Math.PI * 52,
                              strokeDashoffset:
                                2 * Math.PI * 52 * (1 - score / 100),
                              transition: "stroke-dashoffset 0.4s ease",
                            }}
                          />
                        </svg>
                        <div className="relative text-center">
                          <p className="text-3xl font-semibold text-white">
                            {score}%
                          </p>
                          <p className="text-xs text-zinc-400">Overall score</p>
                        </div>
                      </div>
                    </div>
                    <div className="space-y-3">
                      <div>
                        <p className="text-sm text-zinc-400">Correct answers</p>
                        <p className="text-2xl font-semibold text-white">
                          {questionSummary.totals.correct}
                        </p>
                      </div>
                      <div>
                        <p className="text-sm text-zinc-400">
                          Incorrect / Unanswered
                        </p>
                        <p className="text-2xl font-semibold text-white">
                          {questionSummary.totals.incorrect} /{" "}
                          {questionSummary.totals.unanswered}
                        </p>
                      </div>
                      <div>
                        <p className="text-sm text-zinc-400">Time taken</p>
                        <p className="text-2xl font-semibold text-white">
                          {timeTaken}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Card className="bg-zinc-950/60 border-zinc-800 p-4">
                    <p className="text-xs uppercase tracking-[0.24em] text-zinc-500 mb-2">
                      Attempted
                    </p>
                    <p className="text-3xl font-semibold text-white">
                      {questionSummary.totals.total -
                        questionSummary.totals.unanswered}
                    </p>
                    <p className="text-sm text-zinc-400">
                      of {questionSummary.totals.total}
                    </p>
                  </Card>
                  <Card className="bg-zinc-950/60 border-zinc-800 p-4">
                    <p className="text-xs uppercase tracking-[0.24em] text-zinc-500 mb-2">
                      Best possible
                    </p>
                    <p className="text-3xl font-semibold text-white">100%</p>
                    <p className="text-sm text-zinc-400">Complete accuracy</p>
                  </Card>
                </div>
              </div>
            </Card>

            <Card className="bg-zinc-900 border-zinc-800 p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold text-zinc-300 uppercase tracking-[0.24em]">
                    Navigation
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {(
                    ["overview", "breakdown", "review", "weak"] as ResultTab[]
                  ).map((tab) => (
                    <button
                      key={tab}
                      onClick={() => setActiveTab(tab)}
                      className={`rounded-sm px-4 py-2 text-sm font-medium transition ${
                        activeTab === tab
                          ? "bg-primary text-primary-foreground"
                          : "bg-zinc-950/50 text-zinc-400 hover:bg-zinc-950"
                      }`}
                    >
                      {tab === "overview" && "Overview"}
                      {tab === "breakdown" && "Score Breakdown"}
                      {tab === "review" && "Question Review"}
                      {tab === "weak" && "Weak Areas"}
                    </button>
                  ))}
                </div>
              </div>
            </Card>

            {activeTab === "overview" && (
              <div className="space-y-4">
                <Card className="bg-zinc-900 border-zinc-800 p-5">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                      <h2 className="text-lg font-semibold text-white">
                        Latest performance
                      </h2>
                      <p className="text-zinc-400 mt-1">
                        Dynamic insight based on your latest submitted answers.
                      </p>
                    </div>
                    <div className="grid grid-cols-3 gap-3 sm:grid-cols-3">
                      <div className="rounded-sm bg-zinc-950/70 p-4 text-center">
                        <p className="text-xs uppercase tracking-[0.2em] text-zinc-500">
                          Correct
                        </p>
                        <p className="text-2xl font-semibold text-primary">
                          {questionSummary.totals.correct}
                        </p>
                      </div>
                      <div className="rounded-sm bg-zinc-950/70 p-4 text-center">
                        <p className="text-xs uppercase tracking-[0.2em] text-zinc-500">
                          Incorrect
                        </p>
                        <p className="text-2xl font-semibold text-secondary">
                          {questionSummary.totals.incorrect}
                        </p>
                      </div>
                      <div className="rounded-sm bg-zinc-950/70 p-4 text-center">
                        <p className="text-xs uppercase tracking-[0.2em] text-zinc-500">
                          Unanswered
                        </p>
                        <p className="text-2xl font-semibold text-zinc-400">
                          {questionSummary.totals.unanswered}
                        </p>
                      </div>
                    </div>
                  </div>
                </Card>

                <Card className="bg-zinc-900 border-zinc-800 p-5">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm uppercase tracking-[0.24em] text-zinc-500">
                        Topic accuracy
                      </p>
                      <p className="text-2xl font-semibold text-white">
                        {questionSummary.totals.total ? score : 0}%
                      </p>
                    </div>
                    <div className="space-y-2 text-right">
                      <p className="text-sm text-zinc-400">
                        High impact areas are listed below.
                      </p>
                      <Badge className="bg-primary/10 text-primary border-transparent">
                        Real-time from Firestore
                      </Badge>
                    </div>
                  </div>

                  <div className="mt-6 space-y-4">
                    {questionSummary.topics.map((topic) => (
                      <div key={topic.topic} className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-white">
                              {topic.topic}
                            </p>
                            <p className="text-xs text-zinc-500">
                              {topic.correct}/{topic.total} correct
                            </p>
                          </div>
                          <span className="text-sm text-zinc-400">
                            {topic.accuracy}%
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-sm bg-zinc-950">
                          <div
                            className="h-full rounded-sm bg-gradient-to-r from-primary to-secondary"
                            style={{ width: `${topic.accuracy}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>
            )}

            {activeTab === "breakdown" && (
              <div className="space-y-4">
                <Card className="bg-zinc-900 border-zinc-800 p-5">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                      <h2 className="text-lg font-semibold text-white">
                        Score breakdown
                      </h2>
                      <p className="text-zinc-400 mt-1">
                        Performance by topic helps you prioritize study time.
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Badge className="bg-primary/10 text-primary border-transparent">
                        {questionSummary.topics.length} topics
                      </Badge>
                      <Badge className="bg-secondary/10 text-secondary border-transparent">
                        {score}% accuracy
                      </Badge>
                    </div>
                  </div>

                  <div className="mt-6 grid gap-4 sm:grid-cols-2">
                    {questionSummary.topics.map((topic) => (
                      <div
                        key={topic.topic}
                        className="space-y-3 rounded-3xl bg-zinc-950/70 p-4"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <p className="font-medium text-white">
                            {topic.topic}
                          </p>
                          <span className="text-xs uppercase tracking-[0.24em] text-zinc-500">
                            {topic.accuracy}%
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-sm bg-zinc-900">
                          <div
                            className="h-full rounded-sm bg-gradient-to-r from-secondary/80 via-primary/70 to-secondary/40"
                            style={{ width: `${topic.accuracy}%` }}
                          />
                        </div>
                        <div className="grid grid-cols-3 gap-3 text-sm text-zinc-400">
                          <div>
                            <p className="text-white font-semibold">
                              {topic.correct}
                            </p>
                            <p>correct</p>
                          </div>
                          <div>
                            <p className="text-white font-semibold">
                              {topic.incorrect}
                            </p>
                            <p>wrong</p>
                          </div>
                          <div>
                            <p className="text-white font-semibold">
                              {topic.unanswered}
                            </p>
                            <p>blank</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>
            )}

            {activeTab === "review" && (
              <div className="space-y-4">
                <Card className="bg-zinc-900 border-zinc-800 p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-sm font-semibold text-white">
                        Review answers
                      </p>
                      <p className="text-zinc-400">
                        Filter by topic or status to focus on what matters.
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <select
                        value={filterMode}
                        onChange={(event) =>
                          setFilterMode(event.target.value as FilterMode)
                        }
                        className="rounded-sm border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-white outline-none focus:border-primary"
                      >
                        <option value="all">All questions</option>
                        <option value="correct">Correct</option>
                        <option value="incorrect">Incorrect</option>
                        <option value="unanswered">Unanswered</option>
                      </select>
                      <select
                        value={selectedTopic}
                        onChange={(event) =>
                          setSelectedTopic(event.target.value)
                        }
                        className="rounded-sm border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-white outline-none focus:border-primary"
                      >
                        {topicOptions.map((topic) => (
                          <option key={topic} value={topic}>
                            {topic === "all" ? "All topics" : topic}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </Card>

                <Card className="bg-zinc-900 border-zinc-800 p-4">
                  <div className="space-y-4">
                    {loadingQuestions ? (
                      <div className="space-y-3">
                        {[...Array(4)].map((_, index) => (
                          <div
                            key={index}
                            className="h-24 animate-pulse rounded-3xl bg-zinc-950"
                          />
                        ))}
                      </div>
                    ) : filteredQuestions.length === 0 ? (
                      <div className="rounded-3xl border border-dashed border-zinc-800 p-8 text-center text-zinc-400">
                        No questions match this filter.
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {filteredQuestions.map((row) => (
                          <div
                            key={row.index}
                            className="rounded-3xl border border-zinc-800 bg-zinc-950 p-4"
                          >
                            <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                              <div className="min-w-0">
                                <div className="flex flex-wrap gap-2 items-center">
                                  <Badge className="bg-zinc-900 text-zinc-300 border-zinc-700">
                                    Q{row.index + 1}
                                  </Badge>
                                  <Badge className="bg-primary/10 text-primary border-transparent">
                                    {row.topic}
                                  </Badge>
                                </div>
                                <p className="mt-3 text-sm leading-6 text-zinc-200">
                                  {row.question.question}
                                </p>
                              </div>
                              <div className="flex flex-wrap gap-2 text-sm">
                                <span
                                  className={`rounded-sm px-3 py-1 ${row.status === "correct" ? "bg-primary/15 text-primary" : row.status === "incorrect" ? "bg-zinc-800 text-zinc-300" : "bg-zinc-800 text-zinc-300"}`}
                                >
                                  {row.status.toUpperCase()}
                                </span>
                              </div>
                            </div>
                            <div className="mt-4 grid gap-3 sm:grid-cols-2">
                              <div className="rounded-sm bg-zinc-950/80 p-3">
                                <p className="text-xs text-zinc-400">
                                  Your answer
                                </p>
                                <p className="mt-1 text-sm text-white">
                                  {row.selectedLabel}
                                </p>
                              </div>
                              <div className="rounded-sm bg-zinc-950/80 p-3">
                                <p className="text-xs text-zinc-400">
                                  Correct answer
                                </p>
                                <p className="mt-1 text-sm text-white">
                                  {row.correctLabel}
                                </p>
                              </div>
                            </div>
                            <details className="group mt-4 overflow-hidden rounded-2xl border border-primary/25 bg-primary/[0.06]">
                              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 text-sm font-semibold text-primary [&::-webkit-details-marker]:hidden">
                                <span>
                                  View AI analysis &amp; detailed answer
                                </span>
                                <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
                              </summary>
                              <div className="space-y-3 border-t border-primary/15 px-4 py-4 text-sm leading-6 text-zinc-300">
                                <p className="font-medium text-white">
                                  Correct answer: {row.correctLabel}
                                </p>
                                {row.question.explanation?.trim() ? (
                                  <p>{row.question.explanation}</p>
                                ) : (
                                  <p>
                                    No AI explanation is available for this
                                    question yet.
                                  </p>
                                )}
                                {row.question.options?.length > 0 && (
                                  <div className="space-y-2 pt-1">
                                    <p className="font-medium text-zinc-200">
                                      Answer choices
                                    </p>
                                    {row.question.options.map(
                                      (option, optionIndex) => (
                                        <p
                                          key={optionIndex}
                                          className={
                                            optionIndex ===
                                            row.question.correctAnswer
                                              ? "text-primary"
                                              : "text-zinc-400"
                                          }
                                        >
                                          {String.fromCharCode(
                                            65 + optionIndex,
                                          )}
                                          . {option}
                                          {optionIndex ===
                                          row.question.correctAnswer
                                            ? " — correct"
                                            : ""}
                                        </p>
                                      ),
                                    )}
                                  </div>
                                )}
                              </div>
                            </details>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </Card>
              </div>
            )}

            {activeTab === "weak" && (
              <div className="space-y-4">
                <Card className="bg-zinc-900 border-zinc-800 p-5">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h2 className="text-lg font-semibold text-white">
                        Weak topics
                      </h2>
                      <p className="text-zinc-400 mt-1">
                        Ranked by most missed questions.
                      </p>
                    </div>
                    <Badge className="bg-secondary/10 text-secondary border-transparent">
                      Review first
                    </Badge>
                  </div>

                  <div className="mt-6 space-y-4">
                    {questionSummary.topics.slice(0, 5).map((topic, index) => (
                      <div
                        key={topic.topic}
                        className="rounded-3xl border border-zinc-800 bg-zinc-950/80 p-4"
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <p className="text-sm font-semibold text-white">
                              {index + 1}. {topic.topic}
                            </p>
                            <p className="text-sm text-zinc-400 mt-1">
                              {topic.incorrect} incorrect, {topic.unanswered}{" "}
                              unanswered
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-2xl font-semibold text-secondary">
                              {topic.loss}%
                            </p>
                            <p className="text-xs uppercase tracking-[0.24em] text-zinc-500">
                              impact
                            </p>
                          </div>
                        </div>
                        <div className="mt-4 h-2 rounded-sm bg-zinc-950">
                          <div
                            className="h-full rounded-sm bg-gradient-to-r from-secondary to-primary"
                            style={{ width: `${topic.loss}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>

                <Card className="bg-zinc-900 border-zinc-800 p-5">
                  <h3 className="text-sm font-semibold text-white">
                    Suggested focus areas
                  </h3>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {questionSummary.topics.slice(0, 4).map((topic) => (
                      <div
                        key={topic.topic}
                        className="rounded-3xl border border-zinc-800 bg-zinc-950/80 p-4"
                      >
                        <p className="text-sm font-semibold text-white">
                          {topic.topic}
                        </p>
                        <p className="mt-2 text-xs text-zinc-400">
                          Focus on this topic until accuracy is above 85%.
                        </p>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>
            )}
          </div>

          <div className="space-y-4">
            <Card className="bg-zinc-900 border-zinc-800 p-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm uppercase tracking-[0.24em] text-zinc-500">
                    Summary
                  </p>
                  <h2 className="text-xl font-semibold text-white">
                    Fast facts
                  </h2>
                </div>
                <Badge className="bg-primary/10 text-primary border-transparent">
                  Live Firestore data
                </Badge>
              </div>

              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                <div className="rounded-3xl bg-zinc-950/80 p-4">
                  <p className="text-xs uppercase tracking-[0.24em] text-zinc-500">
                    Session score
                  </p>
                  <p className="text-3xl font-semibold text-white">{score}%</p>
                </div>
                <div className="rounded-3xl bg-zinc-950/80 p-4">
                  <p className="text-xs uppercase tracking-[0.24em] text-zinc-500">
                    Question set
                  </p>
                  <p className="text-3xl font-semibold text-white">
                    {questions.length}
                  </p>
                </div>
                <div className="rounded-3xl bg-zinc-950/80 p-4">
                  <p className="text-xs uppercase tracking-[0.24em] text-zinc-500">
                    Submitted answers
                  </p>
                  <p className="text-3xl font-semibold text-white">
                    {Object.keys(answers).length}
                  </p>
                </div>
                <div className="rounded-3xl bg-zinc-950/80 p-4">
                  <p className="text-xs uppercase tracking-[0.24em] text-zinc-500">
                    Previous attempts
                  </p>
                  <p className="text-3xl font-semibold text-white">
                    {previousAttempts.length}
                  </p>
                </div>
              </div>
            </Card>

            <Card className="bg-zinc-900 border-zinc-800 p-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm uppercase tracking-[0.24em] text-zinc-500">
                    Activity
                  </p>
                  <h2 className="text-xl font-semibold text-white">
                    Latest attempts
                  </h2>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setActiveTab("breakdown")}
                >
                  View breakdown
                </Button>
              </div>
              <div className="mt-5 space-y-3">
                {previousAttempts.length === 0 ? (
                  <p className="text-sm text-zinc-400">
                    You have no earlier finished attempts for this course yet.
                  </p>
                ) : (
                  previousAttempts.map((attempt) => (
                    <div
                      key={attempt.id}
                      className="rounded-3xl border border-zinc-800 bg-zinc-950/80 p-4"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="font-semibold text-white">
                            {new Date(
                              attempt.endTime || attempt.startTime,
                            ).toLocaleDateString()}
                          </p>
                          <p className="text-sm text-zinc-400">
                            Score: {attempt.score ?? 0}%
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm text-zinc-500">Answered</p>
                          <p className="font-semibold text-white">
                            {Object.keys(attempt.answers).length}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Card>
          </div>
        </div>

        {questionsError && (
          <div className="mx-auto max-w-screen-sm rounded-3xl border border-zinc-800 bg-zinc-950/80 p-4 text-zinc-300">
            {questionsError}
          </div>
        )}
      </div>
    </div>
  );
}
