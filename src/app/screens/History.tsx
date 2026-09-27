import React, { useEffect, useMemo } from "react";
import { useNavigate } from "react-router";
import {
  ArrowLeft,
  CalendarDays,
  ChevronRight,
  Clock3,
  Sparkles,
} from "lucide-react";
import { useApp } from "../context/AppContext";
import { BottomNav } from "../components/BottomNav";

const formatAttemptTime = (timestamp: number) =>
  new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(timestamp));

export function History() {
  const { sessions, isAuthenticated, user } = useApp();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isAuthenticated) navigate("/login", { replace: true });
    else if (user?.role === "admin") navigate("/admin", { replace: true });
  }, [isAuthenticated, user, navigate]);

  const completedSessions = useMemo(
    () =>
      sessions
        .filter((session) => session.endTime)
        .sort((a, b) => (b.endTime || 0) - (a.endTime || 0)),
    [sessions],
  );

  const groups = useMemo(() => {
    const grouped = new Map<string, typeof completedSessions>();
    completedSessions.forEach((session) => {
      const key = new Date(session.endTime!).toLocaleDateString(undefined, {
        month: "long",
        year: "numeric",
      });
      grouped.set(key, [...(grouped.get(key) || []), session]);
    });
    return Array.from(grouped.entries());
  }, [completedSessions]);

  return (
    <div className="min-h-screen bg-white pb-24">
      <div className="mx-auto max-w-screen-sm">
        <header className="px-5 pb-5 pt-5">
          <button
            onClick={() => navigate(-1)}
            className="mb-7 flex h-11 w-11 items-center justify-center rounded-full bg-[#E9F9F1] text-[#3ecf62] transition hover:bg-[#DDF7E9]"
            aria-label="Go back"
          >
            <ArrowLeft className="h-6 w-6" />
          </button>
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-[#3ecf62]">
            Your learning journey
          </p>
          <h1 className="text-3xl font-extrabold text-[#1B4D5C]">
            Practice history
          </h1>
          <p className="mt-2 text-sm leading-6 text-zinc-500">
            Choose an attempt to review the score and details for that session.
          </p>
        </header>

        <section className="bg-[#F5F8F7] px-5 py-5">
          <div className="mb-5 flex items-center justify-between">
            <div className="flex items-center gap-2 text-[#1B4D5C]">
              <CalendarDays className="h-5 w-5 text-[#3ecf62]" />
              <h2 className="font-bold">All attempts</h2>
            </div>
            <span className="text-sm text-zinc-500">
              {completedSessions.length}{" "}
              {completedSessions.length === 1 ? "test" : "tests"}
            </span>
          </div>

          {completedSessions.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#CFE4DA] bg-white px-6 py-12 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E9F9F1]">
                <Sparkles className="h-7 w-7 text-[#3ecf62]" />
              </div>
              <h3 className="font-bold text-[#1B4D5C]">
                Your history starts here
              </h3>
              <p className="mx-auto mt-2 max-w-xs text-sm leading-6 text-zinc-500">
                Finish a practice test and it will appear here with its course
                and result.
              </p>
              <button
                onClick={() => navigate("/library")}
                className="mt-5 rounded-full bg-[#3ecf62] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#2bbd52]"
              >
                Find a course
              </button>
            </div>
          ) : (
            <div className="space-y-7">
              {groups.map(([month, monthSessions]) => (
                <section key={month}>
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="font-bold text-[#1B4D5C]">{month}</h3>
                    <span className="text-sm text-[#1B4D5C]/70">
                      {monthSessions.length}{" "}
                      {monthSessions.length === 1 ? "attempt" : "attempts"}
                    </span>
                  </div>
                  <div className="space-y-3">
                    {monthSessions.map((session) => {
                      const attemptDate = new Date(session.endTime!);
                      const answered = Object.keys(
                        session.answers || {},
                      ).length;
                      return (
                        <button
                          key={session.id}
                          onClick={() => navigate(`/analysis/${session.id}`)}
                          className="group flex w-full items-center gap-3 rounded-2xl border border-[#E7ECEA] bg-white p-3 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-[#3ecf62] hover:shadow-md"
                        >
                          <div className="flex h-[74px] w-[70px] shrink-0 flex-col items-center justify-center rounded-xl border border-[#E1E8E5] bg-[#FBFDFC]">
                            <span className="text-2xl font-semibold leading-none text-[#1B4D5C]">
                              {attemptDate.getDate()}
                            </span>
                            <span className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-zinc-400">
                              {attemptDate.toLocaleDateString(undefined, {
                                weekday: "short",
                              })}
                            </span>
                          </div>
                          <div className="min-w-0 flex-1 py-1">
                            <p className="truncate font-bold text-[#1B4D5C]">
                              {session.courseTitle || "Practice test"}
                            </p>
                            <p className="mt-1 text-xs text-zinc-500">
                              {session.year
                                ? `${session.year} questions · `
                                : ""}
                              {formatAttemptTime(session.endTime!)}
                            </p>
                            <div className="mt-2 flex items-center gap-2 text-xs text-zinc-500">
                              <Clock3 className="h-3.5 w-3.5 text-[#3ecf62]" />
                              <span>{answered} answered</span>
                              <span>·</span>
                              <span className="font-semibold text-[#1B4D5C]">
                                {session.score ?? 0}% score
                              </span>
                            </div>
                          </div>
                          <ChevronRight className="h-5 w-5 shrink-0 text-zinc-300 transition group-hover:translate-x-0.5 group-hover:text-[#3ecf62]" />
                        </button>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}
        </section>
      </div>
      <BottomNav />
    </div>
  );
}
