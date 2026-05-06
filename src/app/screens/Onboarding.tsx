import React, { useState } from "react";
import { useNavigate } from "react-router";
import { useApp } from "../context/AppContext";
import {
  GraduationCap,
  Download,
  Target,
  TrendingUp,
  ChevronRight,
  ArrowRight,
} from "lucide-react";
import { Button } from "../components/ui/button";
import QuizIllustration from "../../assets/images/Quizbackgroundbg.png";
import AnimatedIllustration from "../components/ui/AnimatedIllustration";
import animeVideo from "../../assets/images/anime1.webm";

const slides = [
  {
    type: "image",
    image: QuizIllustration,
    title: "Master past questions",
    description:
      "Access comprehensive past questions from all departments and levels at ABSU.",
    color: "from-primary/20 to-secondary/10",
    icon: GraduationCap,
  },
  {
    type: "animation",
    animationSrc: animeVideo,
    title: "Study offline anytime",
    description:
      "Download courses and practice CBT exams without internet connection.",
    color: "from-secondary/20 to-primary/10",
    icon: Download,
  },
  {
    type: "icon",
    icon: Target,
    title: "Realistic CBT practice",
    description:
      "Simulate real exam conditions with timed tests and instant feedback.",
    color: "from-primary/20 to-primary/5",
  },
  {
    type: "icon",
    icon: TrendingUp,
    title: "Track your progress",
    description:
      "Monitor your performance, identify weak areas, and improve consistently.",
    color: "from-secondary/20 to-secondary/5",
  },
];

export function Onboarding() {
  const [currentSlide, setCurrentSlide] = useState(0);
  const navigate = useNavigate();
  const { completeOnboarding } = useApp();

  const handleNext = () => {
    if (currentSlide < slides.length - 1) {
      setCurrentSlide((value) => value + 1);
    } else {
      completeOnboarding();
      navigate("/login");
    }
  };

  const handleSkip = () => {
    completeOnboarding();
    navigate("/login");
  };

  const slide = slides[currentSlide];

  return (
    <div className="min-h-screen bg-zinc-950 text-white overflow-hidden relative">
      {/* Subtle animated background gradient */}
      <div className="absolute inset-0 bg-[radial-gradient(at_50%_30%,rgba(59,130,246,0.08)_0%,transparent_50%)] pointer-events-none" />

      <div className="relative min-h-screen flex flex-col">
        {/* Top Progress Bar - Modern thin line */}
        <div className="absolute top-0 left-0 right-0 h-0.5 bg-zinc-800 z-20">
          <div
            className="h-full bg-primary transition-all duration-700 ease-out"
            style={{ width: `${((currentSlide + 1) / slides.length) * 100}%` }}
          />
        </div>

        {/* Header with step indicator */}
        <div className="flex items-center justify-between px-6 pt-8 pb-4">
          <div className="text-xs uppercase tracking-[0.125em] text-zinc-500 font-medium">
            ABSU Prep
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-zinc-900 px-4 py-1.5 text-xs text-zinc-400 border border-zinc-800">
            <span className="text-primary font-semibold">{currentSlide + 1}</span>
            <span className="text-zinc-700">/</span>
            <span>{slides.length}</span>
          </div>
        </div>

        <div className="flex-1 flex flex-col items-center justify-center px-6 pb-12">
          <div className="w-full max-w-md mx-auto">
            {/* Main Visual Container - Larger, floating, modern card */}
            <div
              className={`relative mx-auto mb-12 h-[320px] w-full max-w-[320px] rounded-3xl border border-white/5 bg-gradient-to-br ${slide.color} p-8 shadow-2xl shadow-black/60 transition-all duration-700 overflow-hidden`}
            >
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,#ffffff08_0%,transparent_70%)]" />

              <div className="relative h-full flex items-center justify-center">
                {slide.type === "image" ? (
                  <img
                    src={slide.image}
                    alt={slide.title}
                    className="h-full w-full object-contain drop-shadow-2xl transition-transform duration-700 hover:scale-105"
                  />
                ) : slide.type === "animation" ? (
                  <AnimatedIllustration
                    src={slide.animationSrc}
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <div className="flex h-44 w-44 items-center justify-center rounded-3xl bg-white/5 backdrop-blur-xl border border-white/10">
                    <slide.icon className="h-20 w-20 text-white drop-shadow-xl" />
                  </div>
                )}
              </div>
            </div>

            {/* Content Area */}
            <div className="text-center space-y-6 px-4 transition-all duration-500">
              <h1 className="text-4xl sm:text-5xl font-semibold tracking-tighter leading-none">
                {slide.title}
              </h1>
              <p className="text-lg text-zinc-300 max-w-sm mx-auto leading-relaxed">
                {slide.description}
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Navigation - Modern floating style */}
        <div className="px-6 pb-10">
          <div className="max-w-md mx-auto">
            {/* Progress Dots - Larger & more premium */}
            <div className="flex justify-center gap-3 mb-8">
              {slides.map((_, index) => (
                <button
                  key={index}
                  onClick={() => setCurrentSlide(index)}
                  className={`h-2.5 rounded-full transition-all duration-300 focus:outline-none ${
                    index === currentSlide
                      ? "w-10 bg-primary shadow-lg shadow-primary/50"
                      : "w-2.5 bg-zinc-700 hover:bg-zinc-600"
                  }`}
                  aria-label={`Go to slide ${index + 1}`}
                />
              ))}
            </div>

            <div className="flex items-center gap-4">
              <Button
                variant="outline"
                onClick={handleSkip}
                className="flex-1 rounded-2xl border-zinc-700 py-6 text-zinc-400 hover:bg-zinc-900 hover:text-white transition-all active:scale-[0.985]"
              >
                Skip
              </Button>

              <Button
                onClick={handleNext}
                className="flex-1 rounded-2xl py-6 bg-white text-zinc-950 hover:bg-white/90 active:scale-[0.985] transition-all font-semibold flex items-center justify-center gap-2 group"
              >
                {currentSlide < slides.length - 1 ? (
                  <>
                    Continue
                    <div className="group-hover:translate-x-0.5 transition-transform">
                      <ArrowRight className="w-5 h-5" />
                    </div>
                  </>
                ) : (
                  "Get Started"
                )}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}