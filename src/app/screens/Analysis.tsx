import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { ArrowLeft, Check, Clock3, Target, X } from "lucide-react";
import { useApp } from "../context/AppContext";
import { BottomNav } from "../components/BottomNav";
import { StoredQuestion } from "../../lib/questionStorage";
import { showError } from "../components/AppAlert";

const formatDuration = (milliseconds: number) => {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  const minutes = Math.floor(seconds / 60);
  return minutes ? `${minutes} min ${seconds % 60} sec` : `${seconds} sec`;
};

export function Analysis() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const { sessions, courses, fetchQuestionsForCourse, isAuthenticated, user } =
    useApp();
  const navigate = useNavigate();
  const [questions, setQuestions] = useState<StoredQuestion[]>([]);
  const [loadingQuestions, setLoadingQuestions] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) navigate("/login", { replace: true });
    else if (user?.role === "admin") navigate("/admin", { replace: true });
  }, [isAuthenticated, user, navigate]);

  const session = useMemo(() => {
    if (sessionId)
      return sessions.find((candidate) => candidate.id === sessionId);
    return sessions
      .filter((candidate) => candidate.endTime)
      .sort((a, b) => (b.endTime || 0) - (a.endTime || 0))[0];
  }, [sessionId, sessions]);
  const course = courses.find(
    (candidate) => candidate.id === session?.courseId,
  );

  useEffect(() => {
    if (!session) {
      setQuestions([]);
      return;
    }
    let active = true;
    setLoadingQuestions(true);
    fetchQuestionsForCourse(session.courseId, session.year)
      .then((items) => {
        if (active) setQuestions(items || []);
      })
      .catch((error) => {
        showError(error, "Load analysis questions", "QUESTIONS_LOAD_FAILED", () =>
          window.location.reload(),
        );
        if (active) setQuestions([]);
      })
      .finally(() => {
        if (active) setLoadingQuestions(false);
      });
    return () => {
      active = false;
    };
  }, [session?.id, fetchQuestionsForCourse]);

  const totals = useMemo(() => {
    let correct = 0;
    let incorrect = 0;
    questions.forEach((question, index) => {
      const answer = session?.answers?.[index];
      if (typeof answer !== "number") return;
      if (answer === question.correctAnswer) correct += 1;
      else incorrect += 1;
    });
    const answered = Object.keys(session?.answers || {}).length;
    const total = questions.length || session?.totalQuestions || answered;
    const score = questions.length
      ? Math.round((correct / questions.length) * 100)
      : session?.score || 0;
    return { correct, incorrect, answered, total, score };
  }, [questions, session]);

  if (!session) {
    return (
      <div className="min-h-screen bg-white pb-24">
        <div className="mx-auto max-w-screen-sm px-5 pt-5">
          <button
            onClick={() => navigate("/history")}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-[#E9F9F1] text-[#3ecf62]"
            aria-label="Go to practice history"
          >
            <ArrowLeft className="h-6 w-6" />
          </button>
          <div className="py-24 text-center">
            <Target className="mx-auto mb-4 h-10 w-10 text-[#3ecf62]" />
            <h1 className="text-xl font-bold text-[#1B4D5C]">
              No completed attempts yet
            </h1>
            <p className="mt-2 text-sm text-zinc-500">
              Complete a practice test to see your performance analysis.
            </p>
            <button
              onClick={() => navigate("/library")}
              className="mt-5 rounded-full bg-[#3ecf62] px-5 py-2.5 font-bold text-white"
            >
              Browse courses
            </button>
          </div>
        </div>
        <BottomNav />
      </div>
    );
  }

  const attemptedAt = new Date(session.endTime || session.startTime);
  const duration = session.endTime
    ? formatDuration(session.endTime - session.startTime)
    : "—";
  const circumference = 2 * Math.PI * 74;

  const statRows = [
    {
      label: "Total number of questions",
      value: loadingQuestions ? "…" : totals.total,
    },
    {
      label: "Correct answers",
      value: loadingQuestions ? "…" : totals.correct,
    },
    {
      label: "Incorrect answers",
      value: loadingQuestions ? "…" : totals.incorrect,
    },
    { label: "Total time taken", value: duration },
    { label: "Total attempted questions", value: totals.answered },
    {
      label: "Average time per question",
      value: totals.answered
        ? formatDuration(
            (session.endTime! - session.startTime) / totals.answered,
          )
        : "—",
    },
    {
      label: "Course",
      value: course?.code || session.courseTitle || "Practice",
    },
  ];

  return (
    <div className="min-h-screen bg-white pb-24">
      <div className="mx-auto max-w-screen-sm">
        <header className="border-b border-[#EEF0F2] px-5 pb-5 pt-5">
          <button
            onClick={() => navigate("/history")}
            className="mb-5 flex h-11 w-11 items-center justify-center rounded-full bg-[#E9F9F1] text-[#3ecf62]"
            aria-label="Back to practice history"
          >
            <ArrowLeft className="h-6 w-6" />
          </button>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#3ecf62]">
            Performance report
          </p>
          <h1 className="mt-1 text-2xl font-extrabold text-[#1B4D5C]">
            {course?.code || session.courseTitle || "Practice analysis"}
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Attempted{" "}
            {attemptedAt.toLocaleDateString(undefined, {
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </p>
        </header>

        <div className="px-5">
          <div className="flex justify-center py-10 sm:py-12">
            <div className="relative h-64 w-64 max-w-full">
              <svg
                viewBox="0 0 176 176"
                className="h-full w-full -rotate-90"
                aria-label={`Score ${totals.score}%`}
              >
                <circle
                  cx="88"
                  cy="88"
                  r="74"
                  fill="none"
                  stroke="#F0F2F1"
                  strokeWidth="25"
                />
                <circle
                  cx="88"
                  cy="88"
                  r="74"
                  fill="none"
                  stroke="#27BE7A"
                  strokeWidth="25"
                  strokeLinecap="butt"
                  strokeDasharray={circumference}
                  strokeDashoffset={circumference * (1 - totals.score / 100)}
                  className="transition-[stroke-dashoffset] duration-700 ease-out"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-500">
                  Your score
                </span>
                <strong className="mt-1 text-4xl font-extrabold text-[#1B4D5C]">
                  {totals.score}%
                </strong>
              </div>
            </div>
          </div>

          <section className="pb-4">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-xl font-extrabold text-[#1B4D5C]">
                Attempt breakdown
              </h2>
              <span className="flex items-center gap-1 text-xs text-zinc-400">
                <Clock3 className="h-3.5 w-3.5" />
                {duration}
              </span>
            </div>
            <div className="divide-y divide-[#E5E8E7]">
              {statRows.map((row, index) => (
                <div
                  key={row.label}
                  className="flex min-h-[66px] items-center justify-between gap-4 py-3"
                >
                  <span className="text-sm text-zinc-600 sm:text-base">
                    {row.label}
                  </span>
                  <strong className="max-w-[55%] text-right text-sm font-bold text-[#252A2C] sm:text-base">
                    {row.value}
                  </strong>
                  {index === 1 && (
                    <Check className="hidden h-4 w-4 text-[#27BE7A]" />
                  )}
                  {index === 2 && (
                    <X className="hidden h-4 w-4 text-rose-400" />
                  )}
                </div>
              ))}
            </div>
          </section>

          {questions.length > 0 && (
            <section className="mb-6 rounded-2xl border border-[#DDF7E9] bg-[#F5FBF8] p-4">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-[#1B4D5C]">
                    Answer accuracy
                  </p>
                  <p className="mt-1 text-xs text-zinc-500">
                    {totals.correct} correct of {questions.length} questions
                  </p>
                </div>
                <span className="text-xl font-extrabold text-[#27BE7A]">
                  {totals.score}%
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-white">
                <div
                  className="h-full rounded-full bg-[#27BE7A] transition-all duration-700"
                  style={{ width: `${totals.score}%` }}
                />
              </div>
            </section>
          )}

          <button
            onClick={() => navigate(`/result/${session.id}`)}
            className="mb-6 w-full rounded-xl border border-[#DCE6E1] px-4 py-3 text-sm font-bold text-[#1B4D5C] transition hover:border-[#3ecf62] hover:bg-[#F5FBF8]"
          >
            Review answers
          </button>
        </div>
      </div>
      <BottomNav />
    </div>
  );
}
