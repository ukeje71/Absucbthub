import React from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import { useApp } from "../context/AppContext";
import { ArrowLeft, Clock, Calendar, BarChart3, WifiOff } from "lucide-react";

type ConfigState = {
  year?: string;
  duration?: string;
  difficulty?: string;
  topic?: string;
};

const INSTRUCTIONS = [
  "The test starts as soon as you tap \"Start Exam\" below.",
  "If a timer is set, the exam auto-submits when time runs out.",
  "You can flag any question and revisit it before submitting.",
  "Your answers are saved automatically as you go, question by question.",
  "Downloaded courses work fully offline — no data connection needed once loaded.",
  "Do not close the app or refresh mid-exam; your progress may be lost.",
  "Review your score and full answer breakdown right after submitting.",
];

export function ExamInstructions() {
  const { courseId } = useParams<{ courseId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { courses, downloadedCourses, createCBTSession } = useApp();

  const { year, duration, difficulty, topic } =
    (location.state as ConfigState) || {};
  const course = courses.find((c) => c.id === courseId);
  const isOffline = courseId ? downloadedCourses.includes(courseId) : false;

  const handleStart = () => {
    if (!courseId || !year) return;
    const sessionId = createCBTSession(courseId, year);
    // Timer isn't wired into CBTSession/CBTPractice yet — passing duration
    // through router state so CBTPractice.tsx can pick it up when you add
    // timer support there.
    navigate(`/cbt/${sessionId}`, { state: { duration } });
  };

  return (
    <div className="min-h-screen bg-white pb-28">
      <div className="max-w-screen-sm mx-auto">
        <div className="flex items-center gap-3 px-5 pt-5 pb-4">
          <button
            onClick={() => navigate(-1)}
            className="w-9 h-9 rounded-full bg-[#E9F9F1] flex items-center justify-center"
            aria-label="Go back"
          >
            <ArrowLeft className="w-5 h-5 text-[#3ecf62]" />
          </button>
          <div>
            <h1 className="text-lg font-bold text-[#1B4D5C]">Before you begin</h1>
            {course && (
              <p className="text-xs text-zinc-400">
                {course.code} • {course.title}
              </p>
            )}
          </div>
        </div>

        <div className="px-5 mb-6">
          <div className="grid grid-cols-3 gap-3">
            <SummaryChip icon={Clock} label="Duration" value={duration || "No timer"} />
            <SummaryChip icon={Calendar} label="Year" value={year || "—"} />
            <SummaryChip icon={BarChart3} label="Difficulty" value={difficulty || "—"} />
          </div>
        </div>

        <div className="px-5">
          <h2 className="text-sm font-bold text-[#1B4D5C] mb-3 uppercase tracking-wide">
            Instructions
          </h2>
          <div className="space-y-3">
            {INSTRUCTIONS.map((text, i) => (
              <div key={i} className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-[#E9F9F1] flex items-center justify-center text-[#3ecf62] text-xs font-bold shrink-0 mt-0.5">
                  {i + 1}
                </div>
                <p className="text-[#1B4D5C] text-sm leading-relaxed">{text}</p>
              </div>
            ))}
          </div>

          {isOffline && (
            <div className="flex items-center gap-2 mt-6 p-3 bg-[#F5F6F7] rounded-xl">
              <WifiOff className="w-4 h-4 text-[#3ecf62] shrink-0" />
              <p className="text-xs text-zinc-500">
                This course is downloaded, so the exam will run even without a connection.
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-[#EEF0F2] px-5 py-4">
        <div className="max-w-screen-sm mx-auto">
          <button
            onClick={handleStart}
            disabled={!year}
            className={`w-full h-12 rounded-full font-semibold text-white transition-colors ${
              year ? "bg-[#3ecf62] hover:bg-[#33bb7d]" : "bg-[#3ecf62]/40 cursor-not-allowed"
            }`}
          >
            Start Exam
          </button>
        </div>
      </div>
    </div>
  );
}

function SummaryChip({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
}) {
  return (
    <div className="border border-[#EEF0F2] rounded-2xl p-3">
      <Icon className="w-4 h-4 text-[#3ecf62] mb-2" />
      <p className="text-xs text-zinc-400">{label}</p>
      <p className="font-bold text-[#1B4D5C] text-sm truncate">{value}</p>
    </div>
  );
}