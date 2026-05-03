import React from "react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { useApp } from "../context/AppContext";
import {
  GraduationCap,
  Download,
  Target,
  TrendingUp,
  ChevronRight,
} from "lucide-react";
import { Button } from "../components/ui/button";
import QuizIllustration from "../../assets/images/Quizbackgroundbg.png";
import AnimatedIllustration from "../components/ui/AnimatedIllustration";
import animeVideo from "../../assets/images/anime1.webm";

const slides = [
  {
    type: "image",
    image: QuizIllustration,
    title: "Master Past Questions",
    description:
      "Access comprehensive past questions from all departments and levels at ABSU",
    color: "from-emerald-400 to-emerald-600",
  },
  {
    type: "animation",
    animationSrc: animeVideo,
    title: "Study Offline Anytime",
    description:
      "Download courses and practice CBT exams without internet connection",
    color: "from-blue-400 to-blue-600",
  },
  {
    type: "icon",
    icon: Target,
    title: "Realistic CBT Practice",
    description:
      "Simulate real exam conditions with timed tests and instant feedback",
    color: "from-purple-400 to-purple-600",
  },
  {
    type: "icon",
    icon: TrendingUp,
    title: "Track Your Progress",
    description:
      "Monitor your performance, identify weak areas, and improve consistently",
    color: "from-orange-400 to-orange-600",
  },
];

export function Onboarding() {
  const [currentSlide, setCurrentSlide] = useState(0);
  const navigate = useNavigate();
  const { completeOnboarding } = useApp();

  const handleNext = () => {
    if (currentSlide < slides.length - 1) {
      setCurrentSlide(currentSlide + 1);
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
    <div className="min-h-screen bg-zinc-950 flex flex-col">
      <div className="flex-1 flex flex-col items-center justify-center p-6 w-full h-60">
        <div
          className={`w-full h-60 rounded-lg overflow-hidden  flex items-center justify-center shadow-2xl mb-8`}
        >
          {slide.type === "image" ? (
            <img
              src={slide.image}
              alt="Quiz Illustration"
              className=" rounded-x object-cover"
            />
          ) : slide.type === "animation" ? (
            <AnimatedIllustration
              src={slide.animationSrc}
              className="w-full h-full object-cover"
            />
          ) : (
            <slide.icon className="w-16 h-16 text-white" />
          )}
        </div>

        <h2 className="text-2xl font-bold text-white text-center mb-4">
          {slide.title}
        </h2>
        <p className="text-zinc-400 text-center max-w-sm mb-8">
          {slide.description}
        </p>

        <div className="flex gap-2 mb-12">
          {slides.map((_, index) => (
            <div
              key={index}
              className={`h-1.5 rounded-full transition-all ${
                index === currentSlide
                  ? "w-8 bg-emerald-400"
                  : "w-1.5 bg-zinc-700"
              }`}
            />
          ))}
        </div>
      </div>

      <div className="p-6 space-y-3">
        <Button
          onClick={handleNext}
          className="w-full bg-emerald-500 hover:bg-emerald-600 text-white h-12 rounded-sm font-medium"
        >
          {currentSlide < slides.length - 1 ? (
            <>
              Next <ChevronRight className="w-5 h-5 ml-2" />
            </>
          ) : (
            "Get Started"
          )}
        </Button>
        <Button
          onClick={handleSkip}
          // variant="ghost"
          className="w-full text-zinc-400 hover:text-white h-12 rounded-sm hover:bg-gray-300"
        >
          Skip
        </Button>
      </div>
    </div>
  );
}
