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
  Award,
  BookOpenCheck,
  CheckCircle2,
  CircleHelp,
  Clock3,
  Download,
  RotateCcw,
  Target,
  TrendingUp,
  TrendingDown,
  XCircle,
} from "lucide-react";
import { Button } from "../components/ui/button";
import { showError } from "../components/AppAlert";
import { toAppAlert } from "../../lib/errors/errorHandler";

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
  const [showReview, setShowReview] = useState(false);
  const [filterMode, setFilterMode] = useState<FilterMode>("all");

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
        const alert = toAppAlert(error, "QUESTIONS_LOAD_FAILED");
        showError(error, "Load result questions", "QUESTIONS_LOAD_FAILED");
        setQuestionsError(alert.message);
        setLoadingQuestions(false);
      },
    );

    return () => unsubscribe();
  }, [course, session]);

  const answers = session?.answers ?? {};

  const questionSummary = useMemo(() => {
    const rows = questions.map((question, index) => {
      const type = question.type ?? question.examFormat ?? "objective";
      const selectedIndex =
        typeof answers[index] === "number" ? answers[index] : undefined;
      const selectedLabel =
        selectedIndex === undefined
          ? "Unanswered"
          : type === "theory"
            ? selectedIndex === 1
              ? "Got it"
              : "Missed it"
            : (question.options?.[selectedIndex] ?? "Unknown");
      const correctLabel =
        type === "theory"
          ? question.modelAnswer?.trim() || "Model answer not available"
          : (question.options?.[question.correctAnswer] ?? "Unknown");
      const status =
        selectedIndex === undefined
          ? "unanswered"
          : type === "theory"
            ? selectedIndex === 1
              ? "correct"
              : "incorrect"
            : selectedIndex === question.correctAnswer
            ? "correct"
            : "incorrect";
      return {
        question,
        index,
        type,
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
      return true;
    });
  }, [filterMode, questionSummary.rows]);

  const previousAttempts = useMemo(() => {
    if (!session) return [];
    return sessions
      .filter(
        (candidate) =>
          candidate.courseId === session.courseId &&
          candidate.year === session.year &&
          candidate.id !== session.id &&
          candidate.endTime !== undefined,
      )
      .sort((a, b) => (b.endTime || 0) - (a.endTime || 0));
  }, [session, sessions]);

  const score = questionSummary.totals.total
    ? questionSummary.scorePercent
    : session?.score ?? 0;
  const timeTaken =
    session?.startTime && session?.endTime
      ? formatMinutes(session.endTime - session.startTime)
      : "N/A";
  const previousScoredAttempt = previousAttempts.find(
    (attempt) => attempt.score !== undefined,
  );
  const scoreChange =
    previousScoredAttempt?.score === undefined
      ? undefined
      : score - previousScoredAttempt.score;
  const averageTimePerQuestion =
    session?.startTime && session?.endTime && questionSummary.totals.total
      ? `${Math.round((session.endTime - session.startTime) / questionSummary.totals.total / 1000)}s`
      : "N/A";
  const bestTopic = [...questionSummary.topics]
    .filter((topic) => topic.total >= 2)
    .sort((a, b) => b.accuracy - a.accuracy)[0];
  const focusTopic = questionSummary.topics[0];
  const resultMessage =
    score >= 80
      ? "Excellent work. Your preparation is showing."
      : score >= 50
        ? "Good progress. A little focused review can lift your score."
        : "Every attempt is useful data. Review the missed questions and try again.";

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

  const handleBackToCourses = () => {
    const departmentId = session.departmentId || course.department;
    navigate(departmentId ? `/library/${departmentId}` : "/library", {
      replace: true,
      state: {
        level: session.level || course.level,
        semester: session.semester || course.semester,
      },
    });
  };

  return (
    <main className="min-h-screen bg-background px-4 py-6 text-foreground sm:py-10">
      <section className="mx-auto max-w-3xl space-y-6">
        <header className="flex items-start gap-3">
          <Button
            variant="outline"
            size="icon"
            onClick={handleBackToCourses}
            aria-label="Back to courses"
            className="mt-1 shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-muted-foreground">
              {course.code} · {course.title}
            </p>
            <h1 className="mt-1 text-2xl font-bold">
              {showReview ? "Answer review" : "Practice report"}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {session.year} exam practice
              {session.endTime
                ? ` · ${new Date(session.endTime).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}`
                : ""}
            </p>
          </div>
        </header>

        {!showReview ? (
          <>
            <section className="overflow-hidden rounded-lg border border-[#cdebd8] bg-card">
              <div className="grid gap-6 p-5 sm:grid-cols-[1fr_auto] sm:items-center sm:p-7">
                <div>
                  <div className="flex items-center gap-2 text-sm font-semibold text-secondary">
                    <Award className="h-4 w-4" />
                    {score >= 50 ? "Pass mark reached" : "Keep building your score"}
                  </div>
                  <h2 className="mt-3 text-2xl font-bold sm:text-3xl">
                    {score >= 80 ? "Excellent work" : score >= 50 ? "Good progress" : "Your next attempt starts here"}
                  </h2>
                  <p className="mt-2 max-w-lg text-sm leading-6 text-muted-foreground">
                    {resultMessage}
                  </p>
                  {scoreChange !== undefined && (
                    <p className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-[#edf8f1] px-3 py-1.5 text-sm font-semibold text-[#18794e]">
                      {scoreChange > 0 ? (
                        <TrendingUp className="h-4 w-4" />
                      ) : scoreChange < 0 ? (
                        <TrendingDown className="h-4 w-4" />
                      ) : (
                        <Target className="h-4 w-4" />
                      )}
                      {scoreChange > 0 ? `Up ${scoreChange} points` : scoreChange < 0 ? `Down ${Math.abs(scoreChange)} points` : "Same score"} from your last {session.year} attempt
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-4 sm:flex-col sm:gap-1 sm:text-center">
                  <div className="flex h-24 w-24 shrink-0 flex-col items-center justify-center rounded-full border-[6px] border-[#d8f2e2] bg-[#f5fbf7] sm:h-32 sm:w-32">
                    <span className="text-3xl font-bold tabular-nums text-[#18794e] sm:text-4xl">
                      {score}%
                    </span>
                    <span className="text-xs text-muted-foreground">score</span>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {loadingQuestions
                      ? "Loading question details..."
                      : `${questionSummary.totals.correct} of ${questionSummary.totals.total} correct`}
                  </p>
                </div>
              </div>
              {!loadingQuestions && questionSummary.totals.total > 0 && (
                <div className="flex h-2 w-full bg-[#f7dddd]" aria-label="Answer breakdown">
                  <div
                    className="h-full bg-primary transition-all"
                    style={{ width: `${(questionSummary.totals.correct / questionSummary.totals.total) * 100}%` }}
                  />
                  <div
                    className="h-full bg-[#e9aa67]"
                    style={{ width: `${(questionSummary.totals.unanswered / questionSummary.totals.total) * 100}%` }}
                  />
                </div>
              )}
            </section>

            <section aria-label="Attempt statistics" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: "Correct", value: loadingQuestions ? "—" : questionSummary.totals.correct, icon: CheckCircle2, color: "text-[#18794e]" },
                { label: "Missed", value: loadingQuestions ? "—" : questionSummary.totals.incorrect, icon: XCircle, color: "text-destructive" },
                { label: "Skipped", value: loadingQuestions ? "—" : questionSummary.totals.unanswered, icon: CircleHelp, color: "text-[#b06b23]" },
                { label: "Time taken", value: timeTaken, icon: Clock3, color: "text-secondary" },
              ].map(({ label, value, icon: Icon, color }) => (
                <div key={label} className="rounded-lg border border-border bg-card p-4">
                  <div className={`flex items-center gap-2 text-xs font-medium text-muted-foreground`}>
                    <Icon className={`h-4 w-4 ${color}`} />
                    {label}
                  </div>
                  <p className="mt-3 text-xl font-bold tabular-nums">{value}</p>
                </div>
              ))}
            </section>

            <section className="rounded-lg border border-border bg-card p-5 sm:p-6">
              <div className="flex items-center gap-2">
                <Target className="h-5 w-5 text-secondary" />
                <h2 className="text-lg font-bold">How you practised</h2>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-y-5 sm:grid-cols-4">
                <div>
                  <p className="text-xs text-muted-foreground">Questions</p>
                  <p className="mt-1 font-semibold">{loadingQuestions ? "Loading" : questionSummary.totals.total}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Completion</p>
                  <p className="mt-1 font-semibold">
                    {loadingQuestions || !questionSummary.totals.total
                      ? "—"
                      : `${Math.round(((questionSummary.totals.total - questionSummary.totals.unanswered) / questionSummary.totals.total) * 100)}%`}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Avg. time / question</p>
                  <p className="mt-1 font-semibold">{averageTimePerQuestion}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Previous attempt</p>
                  <p className="mt-1 font-semibold">
                    {previousScoredAttempt ? `${previousScoredAttempt.score}%` : "First attempt"}
                  </p>
                </div>
              </div>
            </section>

            {questionsError ? (
              <p role="alert" className="rounded-md border border-destructive/30 bg-card p-4 text-sm text-destructive">
                {questionsError}
              </p>
            ) : loadingQuestions ? (
              <p className="text-sm text-muted-foreground">Loading topic insights...</p>
            ) : questionSummary.topics.length > 0 ? (
              <section className="rounded-lg border border-border bg-card p-5 sm:p-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-bold">Topic performance</h2>
                    <p className="mt-1 text-sm text-muted-foreground">See what feels solid and where a quick review can help.</p>
                  </div>
                  <BookOpenCheck className="mt-1 h-5 w-5 shrink-0 text-secondary" />
                </div>
                <div className="mt-5 space-y-4">
                  {questionSummary.topics.map((topic) => (
                    <div key={topic.topic}>
                      <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
                        <span className="truncate font-medium">{topic.topic}</span>
                        <span className="shrink-0 tabular-nums text-muted-foreground">
                          {topic.correct}/{topic.total} · {topic.accuracy}%
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-muted">
                        <div
                          className={`h-full rounded-full ${topic.accuracy >= 70 ? "bg-primary" : topic.accuracy >= 50 ? "bg-[#e9aa67]" : "bg-destructive"}`}
                          style={{ width: `${topic.accuracy}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-5 grid gap-3 border-t border-border pt-4 sm:grid-cols-2">
                  {bestTopic && (
                    <p className="text-sm leading-5">
                      <span className="font-semibold text-[#18794e]">Strongest: {bestTopic.topic}.</span>{" "}
                      {bestTopic.accuracy}% accuracy across {bestTopic.total} questions.
                    </p>
                  )}
                  {focusTopic && (
                    <p className="text-sm leading-5">
                      <span className="font-semibold text-secondary">Review next: {focusTopic.topic}.</span>{" "}
                      {focusTopic.incorrect + focusTopic.unanswered} question{focusTopic.incorrect + focusTopic.unanswered === 1 ? "" : "s"} to revisit.
                    </p>
                  )}
                </div>
              </section>
            ) : null}

            <section className="flex flex-col gap-3 rounded-lg border border-[#cdebd8] bg-[#f5fbf7] p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-bold">Make this attempt count</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Review missed answers, then take another run at {course.code}.
                </p>
              </div>
              <Button
                onClick={() => {
                  setFilterMode("incorrect");
                  setShowReview(true);
                }}
                className="shrink-0"
                disabled={loadingQuestions || questionSummary.totals.incorrect === 0}
              >
                Review missed
              </Button>
            </section>
          </>
        ) : (
          <section className="space-y-4">
            <div className="flex flex-wrap gap-2" aria-label="Filter answers">
              {([
                ["all", "All", questionSummary.totals.total],
                ["incorrect", "Missed", questionSummary.totals.incorrect],
                ["unanswered", "Skipped", questionSummary.totals.unanswered],
                ["correct", "Correct", questionSummary.totals.correct],
              ] as [FilterMode, string, number][]).map(([mode, label, count]) => (
                <Button
                  key={mode}
                  variant={filterMode === mode ? "default" : "outline"}
                  size="sm"
                  onClick={() => setFilterMode(mode)}
                >
                  {label} <span className="ml-1 tabular-nums">{count}</span>
                </Button>
              ))}
              <Button variant="outline" size="sm" className="ml-auto" onClick={handleExportReport}>
                <Download className="mr-2 h-4 w-4" /> Export CSV
              </Button>
            </div>
            {loadingQuestions ? (
              <p className="text-muted-foreground">Loading answers...</p>
            ) : questionsError ? (
              <p role="alert" className="text-destructive">{questionsError}</p>
            ) : filteredQuestions.length === 0 ? (
              <div className="rounded-lg border border-border bg-card p-8 text-center">
                <CheckCircle2 className="mx-auto h-8 w-8 text-primary" />
                <p className="mt-3 font-semibold">No questions in this group</p>
                <p className="mt-1 text-sm text-muted-foreground">Choose another filter to keep reviewing.</p>
              </div>
            ) : (
              filteredQuestions.map((row) => (
                <article key={row.question.id} className="rounded-lg border border-border bg-card p-4 sm:p-5">
                  <div className="flex items-start gap-3">
                    {row.status === "correct" ? (
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                    ) : (
                      <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
                    )}
                    <div className="min-w-0 flex-1 space-y-3">
                      <p className="font-semibold leading-6">{row.index + 1}. {row.question.question}</p>
                      <p className="text-sm text-muted-foreground">Your answer: {row.selectedLabel}</p>
                      {row.type === "theory" ? (
                        <div className="space-y-2 text-sm">
                          <p><span className="font-medium">Model answer:</span> {row.question.modelAnswer || "Not provided"}</p>
                          {row.question.markingPoints && <p><span className="font-medium">Marking points:</span> {row.question.markingPoints}</p>}
                        </div>
                      ) : (
                        <p className="text-sm"><span className="font-medium">Correct answer:</span> {row.correctLabel}</p>
                      )}
                      {row.question.explanation && <p className="border-t border-border pt-3 text-sm leading-6 text-muted-foreground">{row.question.explanation}</p>}
                    </div>
                  </div>
                </article>
              ))
            )}
          </section>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Button
            variant={showReview ? "outline" : "default"}
            onClick={() => setShowReview((value) => !value)}
            className="min-h-11"
          >
            {showReview ? "Back to report" : "Review all answers"}
          </Button>
          <Button variant="outline" onClick={handleRetry} className="min-h-11">
            <RotateCcw className="mr-2 h-4 w-4" /> Try again
          </Button>
          <Button variant="outline" onClick={handleBackToCourses} className="min-h-11">
            Back to courses
          </Button>
        </div>
      </section>
    </main>
  );
}
