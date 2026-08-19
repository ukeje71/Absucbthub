import React, { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import { useApp } from "../context/AppContext";
import { fetchAvailableCourseSessionYearsFromFirestore } from "../../lib/questionStorage";
import { ArrowLeft, ChevronDown } from "lucide-react";

const DURATIONS = ["No timer", "30 minutes", "45 minutes", "1 hour", "2 hours"];
const DIFFICULTIES = ["General", "Easy", "Medium", "Hard"];
const TOPICS = ["All Topics"];

type ConfigLocationState = {
  year?: string;
  sessionYears?: { year: string; questionCount: number }[];
};

export function ExamConfig() {
  const { courseId } = useParams<{ courseId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { courses } = useApp();

  const state = (location.state as ConfigLocationState) || {};
  const course = courses.find((c) => c.id === courseId);

  const [years, setYears] = useState<string[]>(
    state.sessionYears?.map((s) => s.year) || [],
  );
  const [loadingYears, setLoadingYears] = useState(years.length === 0);

  const [duration, setDuration] = useState(DURATIONS[0]);
  const [year, setYear] = useState(state.year || "");
  const [difficulty, setDifficulty] = useState(DIFFICULTIES[0]);
  const [topic, setTopic] = useState(TOPICS[0]);

  // If we weren't handed sessionYears via router state (e.g. direct URL visit),
  // fetch them the same way CourseDetail does.
  useEffect(() => {
    if (years.length > 0 || !courseId) return;
    const load = async () => {
      try {
        const fetched = await fetchAvailableCourseSessionYearsFromFirestore(courseId);
        const yearList = fetched.length > 0 ? fetched.map((f) => f.year) : (course?.years || []);
        setYears(yearList);
        if (!year && yearList.length > 0) setYear(yearList[0]);
      } finally {
        setLoadingYears(false);
      }
    };
    load();
  }, [courseId, years.length, course, year]);

  const handleContinue = () => {
    navigate(`/course/${courseId}/instructions`, {
      state: { year, duration, difficulty, topic },
    });
  };

  return (
    <div className="min-h-screen bg-[#F7F8F8] pb-28">
      <div className="max-w-screen-sm mx-auto">
        <div className="flex items-center gap-3 px-5 pt-5 pb-4 bg-white">
          <button
            onClick={() => navigate(-1)}
            className="w-9 h-9 rounded-full bg-[#E9F9F1] flex items-center justify-center"
            aria-label="Go back"
          >
            <ArrowLeft className="w-5 h-5 text-[#3ecf62]" />
          </button>
          <div>
            <h1 className="text-lg font-bold text-[#1B4D5C]">
              Subject configuration
            </h1>
            {course && (
              <p className="text-xs text-zinc-400">
                {course.code} • {course.title}
              </p>
            )}
          </div>
        </div>

        <div className="px-5 pt-5 space-y-4">
          <div className="bg-white rounded-2xl border border-[#EEF0F2] p-4">
            <p className="font-bold text-[#1B4D5C] text-sm mb-3">Test duration</p>
            <Dropdown value={duration} options={DURATIONS} onChange={setDuration} />
          </div>

          <div className="bg-white rounded-2xl border border-[#EEF0F2] p-4">
            <p className="font-bold text-[#3ecf62] text-sm mb-1">Account</p>
            <div className="h-px bg-[#EEF0F2] -mx-4 mb-3" />

            <div className="flex items-center justify-between py-2">
              <span className="text-[#1B4D5C]">Year</span>
              <div className="w-36">
                {loadingYears ? (
                  <div className="h-10 bg-[#F5F6F7] rounded-full animate-pulse" />
                ) : (
                  <Dropdown
                    value={year}
                    options={years.length > 0 ? years : ["No sessions"]}
                    onChange={setYear}
                    compact
                  />
                )}
              </div>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="text-[#1B4D5C]">Difficulty</span>
              <div className="w-36">
                <Dropdown
                  value={difficulty}
                  options={DIFFICULTIES}
                  onChange={setDifficulty}
                  compact
                />
              </div>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="text-[#1B4D5C]">Topic</span>
              <div className="w-36">
                <Dropdown value={topic} options={TOPICS} onChange={setTopic} compact />
              </div>
            </div>
          </div>

          <p className="text-xs text-zinc-400 px-1">
            Difficulty and Topic are captured here but aren't wired into
            question filtering yet — your Firestore questions don't carry
            those fields today, so both are cosmetic until that's added.
          </p>
        </div>
      </div>

      <div className="fixed bottom-0 left-0 right-0 bg-[#F7F8F8] px-5 py-4">
        <div className="max-w-screen-sm mx-auto">
          <button
            onClick={handleContinue}
            disabled={!year}
            className={`w-full h-12 rounded-full font-semibold text-white transition-colors ${
              year ? "bg-[#3ecf62] hover:bg-[#33bb7d]" : "bg-[#3ecf62]/40 cursor-not-allowed"
            }`}
          >
            Continue
          </button>
        </div>
      </div>
    </div>
  );
}

function Dropdown({
  value,
  options,
  onChange,
  compact = false,
}: {
  value: string;
  options: string[];
  onChange: (v: string) => void;
  compact?: boolean;
}) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full appearance-none bg-[#F5F6F7] border border-[#E5E7EB] rounded-full text-[#1B4D5C] ${
          compact ? "h-10 pl-4 pr-8 text-sm" : "h-12 pl-4 pr-9"
        } focus:outline-none focus:border-[#3ecf62]`}
      >
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
      <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400 pointer-events-none" />
    </div>
  );
}