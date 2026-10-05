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
  const [showReview, setShowReview] = useState(false);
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
    <main className="min-h-screen bg-background px-4 py-8 text-foreground">
      <section className="mx-auto max-w-screen-sm space-y-6">
        <header className="space-y-1">
          <p className="text-sm text-muted-foreground">
            {course.code} · {course.title}
          </p>
          <h1 className="text-2xl font-semibold">
            {showReview ? "Answer review" : "Exam result"}
          </h1>
        </header>

        {!showReview ? (
          <div className="space-y-6 rounded-md border border-border bg-card p-6">
            <div>
              <p className="text-5xl font-bold tabular-nums">
                {questionSummary.totals.correct}/{questionSummary.totals.total}
              </p>
              <p className="mt-1 text-xl text-primary">{score}%</p>
            </div>
            <p
              className={`text-lg font-semibold ${
                score >= 50 ? "text-primary" : "text-secondary"
              }`}
            >
              {score >= 50 ? "Pass" : "Fail"}
            </p>
            <div className="grid grid-cols-3 gap-3 border-y border-border py-4 text-center">
              <div>
                <p className="text-xl font-semibold">
                  {questionSummary.totals.correct}
                </p>
                <p className="text-sm text-muted-foreground">Correct</p>
              </div>
              <div>
                <p className="text-xl font-semibold">
                  {questionSummary.totals.incorrect}
                </p>
                <p className="text-sm text-muted-foreground">Wrong</p>
              </div>
              <div>
                <p className="text-xl font-semibold">
                  {questionSummary.totals.unanswered}
                </p>
                <p className="text-sm text-muted-foreground">Skipped</p>
              </div>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-muted-foreground">Time taken</span>
              <span className="font-medium">{timeTaken}</span>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {loadingQuestions ? (
              <p className="text-muted-foreground">Loading answers...</p>
            ) : questionsError ? (
              <p className="text-muted-foreground">{questionsError}</p>
            ) : (
              questionSummary.rows.map((row) => (
                <article
                  key={row.question.id}
                  className="space-y-3 rounded-md border border-border bg-card p-4"
                >
                  <p className="font-medium">
                    {row.index + 1}. {row.question.question}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Your answer: {row.selectedLabel}
                  </p>
                  {row.type === "theory" ? (
                    <div className="space-y-2 text-sm">
                      <p>
                        <span className="font-medium">Model answer:</span>{" "}
                        {row.question.modelAnswer || "Not provided"}
                      </p>
                      {row.question.markingPoints && (
                        <p>
                          <span className="font-medium">Marking points:</span>{" "}
                          {row.question.markingPoints}
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="text-sm">
                      <span className="font-medium">Correct answer:</span>{" "}
                      {row.correctLabel}
                    </p>
                  )}
                  {row.question.explanation && (
                    <p className="text-sm text-muted-foreground">
                      {row.question.explanation}
                    </p>
                  )}
                </article>
              ))
            )}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <Button onClick={() => setShowReview((value) => !value)} className="min-h-12">
            {showReview ? "Back to Result" : "Review Answers"}
          </Button>
          <Button
            variant="outline"
            onClick={handleBackToCourses}
            className="min-h-12"
          >
            Back to Courses
          </Button>
        </div>
      </section>
    </main>
  );
}
