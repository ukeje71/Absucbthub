import React from "react";
import { useState, useEffect, useRef } from "react";
import ReactMarkdown from "react-markdown";
import { useBlocker, useNavigate, useParams } from "react-router";
import { useApp } from "../context/AppContext";
import type {
  StoredQuestion,
  StoredQuestionFigure,
} from "../../lib/questionStorage";
import {
  ArrowLeft,
  Bookmark,
  Clock,
  Grid3x3,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Flag,
  Check,
} from "lucide-react";
import { Calculator } from "../components/Calculator";
import { Button } from "../components/ui/button";
import { Progress } from "../components/ui/progress";
import { Card } from "../components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../components/ui/dialog";
import { showError } from "../components/AppAlert";

export function CBTPractice() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const {
    sessions,
    updateCBTSession,
    completeCBTSession,
    fetchQuestionsForCourse,
    isAuthenticated,
    user,
  } = useApp();

  const navigate = useNavigate();

  const session = sessions.find((s) => s.id === sessionId);
  const isSubmittingRef = useRef(false);
  const answerLockRef = useRef(false);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      Boolean(
        session &&
          !isSubmittingRef.current &&
          currentLocation.pathname !== nextLocation.pathname,
      ),
  );

  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<
    Record<number, number>
  >({});
  const [bookmarked, setBookmarked] = useState<number[]>([]);
  const [timeRemaining, setTimeRemaining] = useState(30 * 60);
  const [showQuestionGrid, setShowQuestionGrid] = useState(false);
  const [questions, setQuestions] = useState<StoredQuestion[]>([]);
  const [loadingQuestions, setLoadingQuestions] = useState(true);
  const [showFinishDialog, setShowFinishDialog] = useState(false);
  const [answerPending, setAnswerPending] = useState(false);
  const [revealedAnswers, setRevealedAnswers] = useState<number[]>([]);
  const [zoomedFigure, setZoomedFigure] =
    useState<StoredQuestionFigure | null>(null);

  // Auth redirect
  useEffect(() => {
    if (!isAuthenticated) navigate("/login");
    else if (user?.role === "admin") navigate("/admin");
  }, [isAuthenticated, user, navigate]);

  useEffect(() => {
    if (session?.endTime) {
      navigate(`/result/${session.id}`, { replace: true });
    }
  }, [session?.endTime, session?.id, navigate]);

  // Load questions - FIXED: Run only once per session
  useEffect(() => {
    if (!session?.id) return;

    let isMounted = true;
    setLoadingQuestions(true);

    fetchQuestionsForCourse(session.courseId, session.year)
      .then((data) => {
        if (isMounted) {
          setQuestions(data || []);
        }
      })
      .catch((error) => {
        showError(error, "Load CBT questions", "QUESTIONS_LOAD_FAILED", () => window.location.reload());
        if (isMounted) setQuestions([]);
      })
      .finally(() => {
        if (isMounted) setLoadingQuestions(false);
      });

    return () => {
      isMounted = false;
    };
  }, [session?.id]); // Only depend on session ID

  // Load saved progress
  useEffect(() => {
    if (session) {
      setCurrentQuestionIndex(session.currentQuestion || 0);
      setSelectedAnswers(session.answers || {});
      setBookmarked(session.bookmarked || []);
    }
  }, [session]);

  // Timer
  useEffect(() => {
    const timer = setInterval(() => {
      setTimeRemaining((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Auto-save with debounce
  useEffect(() => {
    if (!sessionId) return;

    const timeoutId = setTimeout(() => {
      updateCBTSession(sessionId, {
        currentQuestion: currentQuestionIndex,
        answers: selectedAnswers,
        bookmarked,
      });
    }, 500);

    return () => clearTimeout(timeoutId);
  }, [
    currentQuestionIndex,
    selectedAnswers,
    bookmarked,
    sessionId,
    updateCBTSession,
  ]);

  if (!session) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <p className="text-zinc-400">Session not found</p>
      </div>
    );
  }

  if (loadingQuestions) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <p className="text-zinc-400">Loading practice questions...</p>
      </div>
    );
  }

  if (questions.length === 0) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center p-6 text-center">
        <div>
          <h2 className="text-white text-xl font-semibold mb-3">
            No Questions Available
          </h2>
          <p className="text-zinc-400">
            No questions found for {session.courseTitle} ({session.year})
          </p>
        </div>
      </div>
    );
  }

  const currentQuestion = questions[currentQuestionIndex];
  const questionFigures = (currentQuestion.figures ?? []).filter(
    (figure) => (figure.placement ?? "question") === "question",
  );
  const answeredCount = Object.keys(selectedAnswers).length;
  const progressPercentage = (answeredCount / questions.length) * 100;

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const handleAnswerSelect = (optionIndex: number) => {
    setSelectedAnswers((prev) => ({
      ...prev,
      [currentQuestionIndex]: optionIndex,
    }));
  };

  const handleBackToDepartment = () => {
    if (!session) {
      navigate("/library", { replace: true });
      return;
    }

    const targetDepartmentId = session.departmentId || "";
    const targetState = {
      level: session.level || "",
      semester: session.semester || "",
    };

    navigate(
      targetDepartmentId ? `/library/${targetDepartmentId}` : "/library",
      { replace: true, state: targetState },
    );
  };

  const handleNext = () => {
    if (!answerLockRef.current && currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex((prev) => prev + 1);
    }
  };

  const handlePrevious = () => {
    if (!answerLockRef.current && currentQuestionIndex > 0) {
      setCurrentQuestionIndex((prev) => prev - 1);
    }
  };

  const handleTheoryAnswer = (answer: number) => {
    if (answerLockRef.current) return;

    answerLockRef.current = true;
    setAnswerPending(true);
    setSelectedAnswers((previous) => ({
      ...previous,
      [currentQuestionIndex]: answer,
    }));

    window.setTimeout(() => {
      if (currentQuestionIndex === questions.length - 1) {
        setShowFinishDialog(true);
      } else {
        setCurrentQuestionIndex((previous) => previous + 1);
      }
      answerLockRef.current = false;
      setAnswerPending(false);
    }, 350);
  };

  const toggleBookmark = () => {
    setBookmarked((prev) =>
      prev.includes(currentQuestionIndex)
        ? prev.filter((i) => i !== currentQuestionIndex)
        : [...prev, currentQuestionIndex],
    );
  };

  const handleSubmit = () => {
    if (!sessionId) return;
    isSubmittingRef.current = true;
    const correctAnswers = questions.reduce(
      (total, question, index) => {
        const answer = selectedAnswers[index];
        if (answer === undefined) return total;
        const type = question.type ?? "objective";
        return total + (type === "theory"
          ? answer === 1 ? 1 : 0
          : answer === question.correctAnswer ? 1 : 0);
      },
      0,
    );
    const score = Math.round((correctAnswers / questions.length) * 100);
    completeCBTSession(sessionId, score, selectedAnswers);
    navigate(`/result/${sessionId}`, { replace: true });
  };

  const handleConfirmLeave = () => {
    if (sessionId) {
      updateCBTSession(sessionId, {
        currentQuestion: currentQuestionIndex,
        answers: selectedAnswers,
        bookmarked,
      });
    }
    if (blocker.state === "blocked") blocker.proceed();
  };

  const handleConfirmationOpenChange = (open: boolean) => {
    if (open) return;
    setShowFinishDialog(false);
    if (blocker.state === "blocked") blocker.reset();
  };

  return (
    <div className="min-h-screen bg-zinc-950 flex flex-col">
      {/* Header - same as before */}
      <div className="sticky top-0 bg-zinc-900 border-b border-zinc-800 z-20">
        <div className="max-w-screen-sm mx-auto p-4">
          <div className="flex items-center justify-between mb-3">
            <button
              onClick={handleBackToDepartment}
              aria-label="Exit exam"
              className="flex items-center gap-2 text-zinc-400 hover:text-white"
            >
              <ArrowLeft className="w-5 h-5" />
              <span className="text-xs font-semibold tracking-wide">EXIT</span>
            </button>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 bg-zinc-800 px-3 py-1.5 rounded-sm">
                <Clock className="w-4 h-4 text-secondary" />
                <span
                  className={`font-mono font-medium ${timeRemaining < 300 ? "text-secondary" : "text-white"}`}
                >
                  {formatTime(timeRemaining)}
                </span>
              </div>

              <Dialog
                open={showQuestionGrid}
                onOpenChange={setShowQuestionGrid}
              >
                <DialogTrigger asChild>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={answerPending}
                    className="bg-zinc-800 border-zinc-700 hover:bg-zinc-700"
                  >
                    <Grid3x3 className="w-4 h-4 text-white" />
                  </Button>
                </DialogTrigger>
                {/* Dialog content same as before */}
                <DialogContent className="bg-zinc-900 border-zinc-800 max-w-sm">
                  <DialogHeader>
                    <DialogTitle className="text-white">
                      Question Navigator
                    </DialogTitle>
                  </DialogHeader>
                  <div className="grid grid-cols-5 gap-2 py-4 max-h-[60vh] overflow-y-auto">
                    {questions.map((_, index) => {
                      const isAnswered = selectedAnswers.hasOwnProperty(index);
                      const isBookmarked = bookmarked.includes(index);
                      const isCurrent = index === currentQuestionIndex;
                      return (
                        <button
                          key={index}
                          onClick={() => {
                            if (answerLockRef.current) return;
                            setCurrentQuestionIndex(index);
                            setShowQuestionGrid(false);
                          }}
                          disabled={answerPending}
                          className={`h-12 rounded-sm font-medium text-sm relative ${
                            isCurrent
                              ? "bg-primary text-white"
                              : isAnswered
                                ? "bg-primary/20 text-primary border border-primary/30"
                                : "bg-zinc-800 text-zinc-400 hover:bg-zinc-700"
                          }`}
                        >
                          {index + 1}
                          {isBookmarked && (
                            <Bookmark className="absolute top-1 right-1 w-3 h-3 fill-secondary text-secondary" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </DialogContent>
              </Dialog>
              <Calculator />
            </div>
          </div>
          <Progress value={progressPercentage} className="h-1.5" />
          <p className="text-zinc-400 text-xs mt-2 text-center">
            {answeredCount} of {questions.length} answered
          </p>
        </div>
      </div>

      {/* Rest of your UI (Question Content + Bottom Controls) - unchanged */}
      <div className="flex-1 overflow-y-auto pb-24">
        <div
          key={currentQuestionIndex}
          className="max-w-screen-sm mx-auto p-6 cbt-question-transition"
        >
          <div className="flex items-start justify-between mb-4">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-zinc-400">
                Question {currentQuestionIndex + 1} of {questions.length}
              </h2>
              {currentQuestion.needsReview && (
                <span className="rounded-sm bg-amber-500/15 px-2 py-1 text-xs font-medium text-amber-300">
                  Needs review
                </span>
              )}
            </div>
            <Button
              size="sm"
              variant="ghost"
              onClick={toggleBookmark}
              className={
                bookmarked.includes(currentQuestionIndex)
                  ? "text-secondary"
                  : "text-zinc-400"
              }
            >
              <Bookmark
                className={`w-5 h-5 ${bookmarked.includes(currentQuestionIndex) ? "fill-secondary" : ""}`}
              />
            </Button>
          </div>

          <Card className="bg-zinc-900 border-zinc-800 p-6 mb-6">
            <p className="text-white leading-relaxed">
              {currentQuestion.question}
            </p>
          </Card>

          {questionFigures.length > 0 && (
            <div className="mb-6 flex max-w-full flex-wrap gap-3">
              {questionFigures.map((figure, index) => (
                <button
                  key={`${figure.url}-${index}`}
                  type="button"
                  onClick={() => setZoomedFigure(figure)}
                  aria-label={`Zoom in on ${figure.alt || "question diagram"}`}
                  className={`inline-flex max-w-full items-center justify-center overflow-hidden rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                    figure.variant === "color" ? "bg-white p-2" : ""
                  }`}
                >
                  <img
                    src={figure.url}
                    alt={figure.alt || "Question diagram"}
                    loading="lazy"
                    className={`block h-auto max-h-56 max-w-full object-contain ${
                      figure.variant === "ink" ? "dark:invert" : ""
                    }`}
                  />
                </button>
              ))}
            </div>
          )}

          {currentQuestion.type !== "theory" && (
          <div className="space-y-3">
            {currentQuestion.options
              .map((option, index) => ({ option, index }))
              .filter(({ option }) => option?.trim())
              .map(({ option, index }) => {
              const isSelected =
                selectedAnswers[currentQuestionIndex] === index;
              const optionLabel = String.fromCharCode(65 + index);
              const answerButton = (
                <button
                  onClick={() => handleAnswerSelect(index)}
                  className={`w-full min-w-0 text-left p-4 rounded-sm border-2 transition-all ${
                    isSelected
                      ? "bg-primary/10 border-primary text-white"
                      : "bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-zinc-700"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-8 h-8 rounded-sm flex items-center justify-center shrink-0 font-semibold ${isSelected ? "bg-primary text-white" : "bg-zinc-800 text-zinc-400"}`}
                    >
                      {optionLabel}
                    </div>
                    <span className="min-w-0 flex-1 pt-1">{option}</span>
                  </div>
                </button>
              );
              const optionFigures = (currentQuestion.figures ?? []).filter(
                (figure) => figure.placement === `option ${optionLabel}`,
              );
              if (optionFigures.length === 0) {
                return <div key={index}>{answerButton}</div>;
              }

              return (
                <div key={index} className="flex min-w-0 items-center gap-2">
                  {answerButton}
                  <div className="flex w-24 max-w-[35%] shrink-0 flex-col gap-2">
                    {optionFigures.map((figure, figureIndex) => (
                      <button
                        key={`${figure.url}-${figureIndex}`}
                        type="button"
                        onClick={() => setZoomedFigure(figure)}
                        aria-label={`Zoom in on ${figure.alt || `option ${optionLabel} diagram`}`}
                        className={`inline-flex max-w-full items-center justify-center overflow-hidden rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                          figure.variant === "color" ? "bg-white p-1" : ""
                        }`}
                      >
                        <img
                          src={figure.url}
                          alt={figure.alt || `Diagram for option ${optionLabel}`}
                          loading="lazy"
                          className={`block h-auto max-h-32 max-w-full object-contain ${
                            figure.variant === "ink" ? "dark:invert" : ""
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
          )}

          {currentQuestion.type === "theory" ? (
            <div className="mt-6 space-y-4 rounded-sm border border-primary/20 bg-accent p-4">
              {!revealedAnswers.includes(currentQuestionIndex) ? (
                <Button
                  variant="outline"
                  onClick={() => setRevealedAnswers((previous) => [...previous, currentQuestionIndex])}
                >
                  Show Answer
                </Button>
              ) : (
                <>
                  <div className="max-w-full space-y-5 text-sm leading-7 text-muted-foreground [overflow-wrap:anywhere]">
                    <div className="overflow-x-auto rounded-sm border border-primary/30 bg-primary/10 p-4 text-foreground">
                      <p className="mb-3 flex items-center gap-2 font-semibold text-foreground">
                        <Check className="h-4 w-4 text-primary" aria-hidden="true" />
                        Model answer
                      </p>
                      <ReactMarkdown
                        components={{
                          h1: ({ children }) => <h1 className="mb-3 mt-5 text-xl font-semibold text-foreground first:mt-0">{children}</h1>,
                          h2: ({ children }) => <h2 className="mb-3 mt-5 text-lg font-semibold text-foreground first:mt-0">{children}</h2>,
                          h3: ({ children }) => <h3 className="mb-2 mt-4 font-semibold text-foreground first:mt-0">{children}</h3>,
                          p: ({ children }) => <p className="mb-3 leading-7 font-medium text-foreground">{children}</p>,
                          ul: ({ children }) => <ul className="mb-3 ml-5 list-disc space-y-1">{children}</ul>,
                          ol: ({ children }) => <ol className="mb-3 ml-5 list-decimal space-y-1">{children}</ol>,
                          strong: ({ children }) => <strong className="font-semibold text-foreground">{children}</strong>,
                          pre: ({ children }) => <pre className="my-3 max-w-full overflow-x-auto rounded-sm bg-muted p-3">{children}</pre>,
                          code: ({ children }) => <code className="break-words rounded bg-muted px-1 py-0.5">{children}</code>,
                        }}
                      >
                        {currentQuestion.modelAnswer || "No model answer available."}
                      </ReactMarkdown>
                    </div>
                    {currentQuestion.markingPoints && (
                      <div className="overflow-x-auto rounded-sm border border-border bg-card p-4">
                        <p className="mb-2 font-semibold text-foreground">Marking points</p>
                        <ReactMarkdown
                          components={{
                            ul: ({ children }) => <ul className="ml-5 list-disc space-y-1">{children}</ul>,
                            ol: ({ children }) => <ol className="ml-5 list-decimal space-y-1">{children}</ol>,
                            p: ({ children }) => <p className="mb-2 leading-7 text-muted-foreground">{children}</p>,
                            strong: ({ children }) => <strong className="font-semibold text-foreground">{children}</strong>,
                          }}
                        >
                          {currentQuestion.markingPoints}
                        </ReactMarkdown>
                      </div>
                    )}
                    {currentQuestion.explanation && (
                      <p className="text-muted-foreground">{currentQuestion.explanation}</p>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <Button
                      disabled={answerPending}
                      onClick={() => handleTheoryAnswer(1)}
                      aria-pressed={selectedAnswers[currentQuestionIndex] === 1}
                      className={
                        selectedAnswers[currentQuestionIndex] === 1
                          ? "ring-2 ring-primary ring-offset-2"
                          : ""
                      }
                    >
                      Got it
                    </Button>
                    <Button
                      variant="outline"
                      disabled={answerPending}
                      onClick={() => handleTheoryAnswer(0)}
                      aria-pressed={selectedAnswers[currentQuestionIndex] === 0}
                      className={
                        selectedAnswers[currentQuestionIndex] === 0
                          ? "border-primary bg-primary/10 text-primary"
                          : ""
                      }
                    >
                      Missed it
                    </Button>
                  </div>
                </>
              )}
            </div>
          ) : (
          <details className="group mt-6 overflow-hidden rounded-sm border border-primary/20 bg-primary/[0.04]">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-medium text-primary [&::-webkit-details-marker]:hidden">
              <span>View AI analysis &amp; detailed answer</span>
              <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
            </summary>
            <div className="space-y-3 border-t border-primary/30 px-4 py-4 text-sm leading-6 text-muted-foreground">
              <p className="flex items-start gap-2 font-semibold text-foreground">
                <Check className="mt-1 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <span>
                  Correct answer: {" "}
                  {String.fromCharCode(65 + currentQuestion.correctAnswer)}. {" "}
                  {currentQuestion.options[currentQuestion.correctAnswer]}
                </span>
              </p>
              {currentQuestion.explanation?.trim() ? (
                <p>{currentQuestion.explanation}</p>
              ) : (
                <p>No AI explanation is available for this question yet.</p>
              )}
            </div>
          </details>
          )}
        </div>
      </div>

      {/* Bottom Controls */}
      <div className="fixed bottom-0 left-0 right-0 bg-zinc-900 border-t border-zinc-800 z-20">
        <div className="max-w-screen-sm mx-auto p-4">
          <div className="flex items-center gap-3">
            <Button
              onClick={handlePrevious}
              disabled={currentQuestionIndex === 0 || answerPending}
              variant="outline"
              className="flex-1 border-zinc-700 hover:bg-zinc-800"
            >
              <ChevronLeft className="w-5 h-5 mr-2" /> Previous
            </Button>

            {currentQuestionIndex === questions.length - 1 ? (
              <Button
                onClick={() => setShowFinishDialog(true)}
                className="flex-1 bg-primary hover:bg-primary text-white"
              >
                <Flag className="w-5 h-5 mr-2" /> Submit
              </Button>
            ) : (
              <Button
                onClick={handleNext}
                disabled={answerPending}
                className="flex-1 bg-primary hover:bg-primary text-white"
              >
                Next <ChevronRight className="w-5 h-5 ml-2" />
              </Button>
            )}
          </div>
        </div>
      </div>

      <Dialog
        open={zoomedFigure !== null}
        onOpenChange={(open) => {
          if (!open) setZoomedFigure(null);
        }}
      >
        <DialogContent className="w-[calc(100vw-1rem)] max-w-none p-3 sm:max-w-none sm:p-5">
          {zoomedFigure && (
            <>
              <DialogHeader className="sr-only">
                <DialogTitle>
                  {zoomedFigure.alt || "Question diagram"}
                </DialogTitle>
              </DialogHeader>
              <div
                className={`flex max-h-[calc(100vh-3rem)] max-w-full items-center justify-center overflow-auto rounded-sm ${
                  zoomedFigure.variant === "color" ? "bg-white p-2" : ""
                }`}
              >
                <img
                  src={zoomedFigure.url}
                  alt={zoomedFigure.alt || "Question diagram"}
                  className={`h-auto max-h-[calc(100vh-4rem)] max-w-full object-contain ${
                    zoomedFigure.variant === "ink" ? "dark:invert" : ""
                  }`}
                />
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={blocker.state === "blocked" || showFinishDialog}
        onOpenChange={handleConfirmationOpenChange}
      >
        <DialogContent
          className="cbt-confirm-content"
          overlayClassName="cbt-confirm-overlay"
        >
          <DialogHeader>
            <DialogTitle>
              {showFinishDialog ? "Submit exam?" : "Leave this exam?"}
            </DialogTitle>
            <DialogDescription>
              {showFinishDialog ? (
                <>
                  {answeredCount} answered, {questions.length - answeredCount}{" "}
                  unanswered.
                </>
              ) : (
                <>
                  {answeredCount} of {questions.length} answered.{" "}
                  {formatTime(timeRemaining)} remaining.
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            {showFinishDialog ? (
              <>
                <Button
                  variant="outline"
                  onClick={() => setShowFinishDialog(false)}
                >
                  Review
                </Button>
                <Button onClick={handleSubmit}>Submit</Button>
              </>
            ) : (
              <>
                <Button variant="outline" onClick={handleConfirmLeave}>
                  Leave
                </Button>
                <Button onClick={() => blocker.reset()}>Stay</Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
