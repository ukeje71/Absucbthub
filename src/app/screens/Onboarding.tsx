import React, { useState, useRef } from "react";
import { useNavigate } from "react-router";
import { useApp } from "../context/AppContext";
import { Button } from "../components/ui/button";

// Drop your actual CampusCBT illustration files into assets/images
// and swap these imports in:
import ExamIllustration from "../../assets/images/onboarding1.jpg";
import PracticeIllustration from "../../assets/images/onboarding2.jpg";
import NotesIllustration from "../../assets/images/favicon.jpg.png";

const slides = [
  {
    image: ExamIllustration,
    title: "ABSU CBT Practice",
    description:
      "Practice real ABSU departmental past questions in proper CBT format. Filtered by course, level, and year.",
  },
  {
    image: PracticeIllustration,
    title: "Practice Anywhere, Anytime",
    description:
      "You can practice offline or online easily, regardless of where you are.",
  },
  {
    image: NotesIllustration,
    title: "Detailed Explanations & Study Notes",
    description:
      "You will get detailed explanations & notes related to all questions and solutions.",
  },
];

export function Onboarding() {
  const [currentSlide, setCurrentSlide] = useState(0);
  const navigate = useNavigate();
  const { completeOnboarding } = useApp();
  const touchStartX = useRef<number | null>(null);

  const handleRegister = () => {
    completeOnboarding();
    navigate("/signup");
  };

  const handleLogin = () => {
    completeOnboarding();
    navigate("/login");
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const deltaX = e.changedTouches[0].clientX - touchStartX.current;
    if (deltaX < -50 && currentSlide < slides.length - 1) {
      setCurrentSlide((s) => s + 1);
    } else if (deltaX > 50 && currentSlide > 0) {
      setCurrentSlide((s) => s - 1);
    }
    touchStartX.current = null;
  };

  const slide = slides[currentSlide];

  return (
    <div
      className="min-h-screen bg-white flex flex-col"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div className="flex-1 flex flex-col items-center justify-center px-8">
        {/* Illustration */}
        <div className="relative w-full max-w-xs h-64 flex items-center justify-center mb-10">
          <div className="absolute inset-0 bg-zinc-100 rounded-[50%] scale-90 opacity-60" />
          <img
            src={slide.image}
            alt={slide.title}
            className="relative h-full w-full object-contain"
          />
        </div>

        {/* Text */}
        <div className="text-center max-w-sm">
          <h1 className="text-2xl font-bold text-[#1B4D5C] mb-3">
            {slide.title}
          </h1>
          <p className="text-zinc-600 text-base leading-relaxed">
            {slide.description}
          </p>
        </div>
      </div>

      {/* Dots */}
      <div className="flex justify-center gap-2 mb-8">
        {slides.map((_, index) => (
          <button
            key={index}
            onClick={() => setCurrentSlide(index)}
            className={`h-2 rounded-sm transition-all duration-300 ${
              index === currentSlide ? "w-2 bg-[#3ecf62]" : "w-2 bg-zinc-200"
            }`}
            aria-label={`Go to slide ${index + 1}`}
          />
        ))}
      </div>

      {/* Buttons - always visible, matches screenshots */}
      <div className="px-6 pb-10 space-y-3 max-w-sm w-full mx-auto">
        <Button
          onClick={handleRegister}
          className="w-full h-14 rounded-sm bg-[#3ecf62] hover:bg-[#33bb7d] text-white text-base font-semibold"
        >
          REGISTER
        </Button>
        <Button
          onClick={handleLogin}
          // variant="outline"
          className="w-full h-14 rounded-sm outline-0 bg-transparent border-[#1B4D5C] border-1 text-[#1B4D5C] hover:bg-zinc-50 text-base font-semibold"
        >
          LOG IN
        </Button>
      </div>
    </div>
  );
}
