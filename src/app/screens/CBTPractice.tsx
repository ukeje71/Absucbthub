import React from "react";
import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router";
import { useApp } from "../context/AppContext";
import {
  ArrowLeft,
  Bookmark,
  Clock,
  Grid3x3,
  ChevronLeft,
  ChevronRight,
  Flag,
} from "lucide-react";
import { Button } from "../components/ui/button";
import { Progress } from "../components/ui/progress";
import { Card } from "../components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../components/ui/alert-dialog";

// Mock questions
const generateQuestions = (
  courseTitle: string,
  year: string,
  count: number = 50
) => {
  return Array.from({ length: count }, (_, i) => ({
    id: `q-${i}`,
    questionNumber: i + 1,
    question: `Which of the following best describes the concept taught in ${courseTitle} regarding topic ${
      i + 1
    }? (${year} Session)`,
    options: [
      "This is the first possible answer option for this question",
      "This is the second possible answer option for this question",
      "This is the third possible answer option for this question",
      "This is the fourth possible answer option for this question",
    ],
    correctAnswer: Math.floor(Math.random() * 4),
  }));
};

export function CBTPractice() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const { sessions, updateCBTSession, completeCBTSession } = useApp();
  const navigate = useNavigate();
  const [showSubmitDialog, setShowSubmitDialog] = useState(false);

  const session = sessions.find((s) => s.id === sessionId);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(
    session?.currentQuestion || 0
  );
  const [selectedAnswers, setSelectedAnswers] = useState<
    Record<number, number>
  >(session?.answers || {});
  const [bookmarked, setBookmarked] = useState<number[]>(
    session?.bookmarked || []
  );
<<<<<<< HEAD
  const [timeRemaining, setTimeRemaining] = useState(90 * 60); // 90 minutes in seconds
=======
  const [timeRemaining, setTimeRemaining] = useState(30 * 60); // 90 minutes in seconds
>>>>>>> 6889aea376947fbfd071d0460a6b1c3f81d493dd
  const [showQuestionGrid, setShowQuestionGrid] = useState(false);

  const questions = session
    ? generateQuestions(
        session.courseTitle,
        session.year,
        session.totalQuestions
      )
    : [];

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeRemaining((prev) => {
        if (prev <= 1) {
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (sessionId && session) {
      updateCBTSession(sessionId, {
        currentQuestion: currentQuestionIndex,
        answers: selectedAnswers,
        bookmarked,
      });
    }
  }, [currentQuestionIndex, selectedAnswers, bookmarked]);

  if (!session) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <p className="text-zinc-400">Session not found</p>
      </div>
    );
  }

  const currentQuestion = questions[currentQuestionIndex];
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

  const handleNext = () => {
    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
    }
  };

  const handlePrevious = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(currentQuestionIndex - 1);
    }
  };

  const toggleBookmark = () => {
    setBookmarked((prev) =>
      prev.includes(currentQuestionIndex)
        ? prev.filter((i) => i !== currentQuestionIndex)
        : [...prev, currentQuestionIndex]
    );
  };

  const handleSubmit = () => {
    if (!sessionId) return;
    const score = Math.floor(Math.random() * 30) + 60; // Mock score between 60-90
    completeCBTSession(sessionId, score);
    navigate(`/result/${sessionId}`);
  };

  return (
    <div className="min-h-screen bg-zinc-950 flex flex-col">
      {/* Header */}
      <div className="sticky top-0 bg-zinc-900 border-b border-zinc-800 z-20">
        <div className="max-w-screen-sm mx-auto p-4">
          <div className="flex items-center justify-between mb-3">
            <button
              onClick={() => navigate(-1)}
              className="flex items-center gap-2 text-zinc-400 hover:text-white"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 bg-zinc-800 px-3 py-1.5 rounded-sm">
                <Clock className="w-4 h-4 text-orange-400" />
                <span
                  className={`font-mono font-medium ${
                    timeRemaining < 300 ? "text-orange-400" : "text-white"
                  }`}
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
                    className="bg-zinc-800 border-zinc-700 hover:bg-zinc-700"
                  >
                    <Grid3x3 className="w-4 h-4 text-white" />
                  </Button>
                </DialogTrigger>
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
                            setCurrentQuestionIndex(index);
                            setShowQuestionGrid(false);
                          }}
                          className={`h-12 rounded-sm font-medium text-sm relative ${
                            isCurrent
                              ? "bg-emerald-500 text-white"
                              : isAnswered
                              ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                              : "bg-zinc-800 text-zinc-400 hover:bg-zinc-700"
                          }`}
                        >
                          {index + 1}
                          {isBookmarked && (
                            <Bookmark className="absolute top-1 right-1 w-3 h-3 fill-orange-400 text-orange-400" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          </div>
          <Progress value={progressPercentage} className="h-1.5" />
          <p className="text-zinc-400 text-xs mt-2 text-center">
            {answeredCount} of {questions.length} answered
          </p>
        </div>
      </div>

      {/* Question Content */}
      <div className="flex-1 overflow-y-auto pb-24">
        <div className="max-w-screen-sm mx-auto p-6">
          <div className="flex items-start justify-between mb-4">
            <h2 className="text-sm font-semibold text-zinc-400">
              Question {currentQuestionIndex + 1} of {questions.length}
            </h2>
            <Button
              size="sm"
              variant="ghost"
              onClick={toggleBookmark}
              className={
                bookmarked.includes(currentQuestionIndex)
                  ? "text-orange-400"
                  : "text-zinc-400"
              }
            >
              <Bookmark
                className={`w-5 h-5 ${
                  bookmarked.includes(currentQuestionIndex)
                    ? "fill-orange-400"
                    : ""
                }`}
              />
            </Button>
          </div>

          <Card className="bg-zinc-900 border-zinc-800 p-6 mb-6">
            <p className="text-white leading-relaxed">
              {currentQuestion.question}
            </p>
          </Card>

          <div className="space-y-3">
            {currentQuestion.options.map((option, index) => {
              const isSelected =
                selectedAnswers[currentQuestionIndex] === index;
              const optionLabel = String.fromCharCode(65 + index);
              return (
                <button
                  key={index}
                  onClick={() => handleAnswerSelect(index)}
                  className={`w-full text-left p-4 rounded-sm border-2 transition-all ${
                    isSelected
                      ? "bg-emerald-500/10 border-emerald-500 text-white"
                      : "bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-zinc-700"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-8 h-8 rounded-sm flex items-center justify-center shrink-0 font-semibold ${
                        isSelected
                          ? "bg-emerald-500 text-white"
                          : "bg-zinc-800 text-zinc-400"
                      }`}
                    >
                      {optionLabel}
                    </div>
                    <span className="flex-1 pt-1">{option}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Controls */}
      <div className="fixed bottom-0 left-0 right-0 bg-zinc-900 border-t border-zinc-800 z-20">
        <div className="max-w-screen-sm mx-auto p-4">
          <div className="flex items-center gap-3">
            <Button
              onClick={handlePrevious}
              disabled={currentQuestionIndex === 0}
              variant="outline"
              className="flex-1 border-zinc-700 hover:bg-zinc-800"
            >
              <ChevronLeft className="w-5 h-5 mr-2" />
              Previous
            </Button>
            {currentQuestionIndex === questions.length - 1 ? (
              <AlertDialog
                open={showSubmitDialog}
                onOpenChange={setShowSubmitDialog}
              >
                <Button
                  onClick={() => setShowSubmitDialog(true)}
                  className="flex-1 bg-emerald-500 hover:bg-emerald-600 text-white"
                >
                  <Flag className="w-5 h-5 mr-2" />
                  Submit
                </Button>
                <AlertDialogContent className="bg-zinc-900 border-zinc-800">
                  <AlertDialogHeader>
                    <AlertDialogTitle className="text-white">
                      Submit Test?
                    </AlertDialogTitle>
                    <AlertDialogDescription className="text-zinc-400">
                      You have answered {answeredCount} out of{" "}
                      {questions.length} questions. Are you sure you want to
                      submit?
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel className="bg-zinc-800 border-zinc-700 text-white hover:bg-zinc-700">
                      Cancel
                    </AlertDialogCancel>
                    <AlertDialogAction
                      onClick={handleSubmit}
                      className="bg-emerald-500 hover:bg-emerald-600 text-white"
                    >
                      Submit
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            ) : (
              <Button
                onClick={handleNext}
                className="flex-1 bg-emerald-500 hover:bg-emerald-600 text-white"
              >
                Next
                <ChevronRight className="w-5 h-5 ml-2" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
