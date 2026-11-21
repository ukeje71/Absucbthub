import React from "react";
import { useNavigate } from "react-router";
import {
  ArrowLeft,
  Facebook,
  XIcon,
  MessageCircle,
  Phone,
  Share2,
  ChevronRight,
} from "lucide-react";
import { appConfig } from "../../config/appConfig";

// Fill these in when ready — left empty on purpose.
const CONTACT_LINKS = [
  {
    icon: Facebook,
    label: "Facebook",
    url: "https://www.facebook.com/profile.php?id=100092532492898",
  },
  { icon: XIcon, label: "X", url: "https://x.com/ukeje71" },
  {
    icon: MessageCircle,
    label: "Chat with us on Whatsapp",
    url: "https://wa.me/2347076354937",
  },
  { icon: Phone, label: "Call us on the Phone", url: "07076354937" },
  {
    icon: Share2,
    label: "Share Arcada with friends",
    url: "https://absucbthub.vercel.app",
  },
];

export function About() {
  const navigate = useNavigate();

  const handleOpen = (url: string) => {
    if (!url) return; // no-op until a real link is filled in
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="min-h-screen bg-white">
      <style>{`
        @keyframes rowIn {
          from { opacity: 0; transform: translateY(6px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .row-in { animation: rowIn 0.3s ease-out both; }
      `}</style>

      <div className="max-w-screen-sm mx-auto px-5">
        <div className="pt-5 pb-6">
          <button
            onClick={() => navigate(-1)}
            className="w-10 h-10 rounded-full bg-[#E9F9F1] flex items-center justify-center"
            aria-label="Go back"
          >
            <ArrowLeft className="w-5 h-5 text-[#3ecf62]" />
          </button>
        </div>

        <h1 className="text-2xl font-bold text-[#1B4D5C] mb-3">About us</h1>
        <p className="text-zinc-500 leading-relaxed mb-8">
          {appConfig.name} is a personalised learning platform built for students
          to practice departmental past questions and prepare for examinations.
        </p>

        <h2 className="text-lg font-bold text-[#1B4D5C] mb-3">Contact us</h2>

        <div className="space-y-3">
          {CONTACT_LINKS.map(({ icon: Icon, label, url }, i) => (
            <button
              key={label}
              onClick={() => handleOpen(url)}
              style={{ animationDelay: `${i * 50}ms` }}
              className="row-in w-full flex items-center justify-between px-4 py-4 rounded-2xl border border-[#EEF0F2] hover:border-[#3ecf62] transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-[#E9F9F1] flex items-center justify-center">
                  <Icon className="w-4 h-4 text-[#3ecf62]" />
                </div>
                <p className="font-bold text-[#1B4D5C]">{label}</p>
              </div>
              <ChevronRight className="w-5 h-5 text-[#3ecf62]" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
