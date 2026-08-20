import React, { useState } from "react";
import { useNavigate } from "react-router";
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
} from "firebase/auth";
import { auth } from "../../lib/firebase";
import { useApp } from "../context/AppContext";
import { ArrowLeft, Eye, EyeOff, Check } from "lucide-react";

export function ChangePassword() {
  const navigate = useNavigate();
  const { user } = useApp();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">(
    "idle",
  );
  const [error, setError] = useState("");
  const [shake, setShake] = useState(false);

  const canSubmit = currentPassword.length > 0 && newPassword.length >= 6;

  const handleSubmit = async () => {
    if (!canSubmit || status === "loading") return;
    setStatus("loading");
    setError("");

    try {
      const currentUser = auth.currentUser;
      if (!currentUser || !currentUser.email) {
        throw new Error("No signed-in user found.");
      }

      const credential = EmailAuthProvider.credential(
        currentUser.email,
        currentPassword,
      );
      await reauthenticateWithCredential(currentUser, credential);
      await updatePassword(currentUser, newPassword);

      setStatus("success");
      setTimeout(() => navigate(-1), 1400);
    } catch (err: any) {
      const code = err?.code || "";
      const message =
        code === "auth/wrong-password" || code === "auth/invalid-credential"
          ? "Your current password is incorrect."
          : code === "auth/weak-password"
            ? "New password is too weak — use at least 6 characters."
            : code === "auth/too-many-requests"
              ? "Too many attempts. Try again in a few minutes."
              : "Something went wrong. Please try again.";
      setError(message);
      setStatus("error");
      setShake(true);
      setTimeout(() => setShake(false), 500);
    }
  };

  return (
    <div className="min-h-screen bg-white">
      <style>{`
        @keyframes shakeX {
          0%, 100% { transform: translateX(0); }
          20% { transform: translateX(-6px); }
          40% { transform: translateX(6px); }
          60% { transform: translateX(-4px); }
          80% { transform: translateX(4px); }
        }
        @keyframes popIn {
          from { opacity: 0; transform: scale(0.8); }
          to { opacity: 1; transform: scale(1); }
        }
        .shake { animation: shakeX 0.4s ease-in-out; }
        .pop-in { animation: popIn 0.3s ease-out; }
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

        <h1 className="text-2xl font-bold text-[#1B4D5C] mb-2">
          Change Password
        </h1>
        <p className="text-zinc-500 text-sm mb-6">
          Put in your current password and also the new password below.
        </p>

        {error && (
          <div className="pop-in mb-4 px-4 py-3 rounded-xl bg-red-50 border border-red-200">
            <p className="text-red-500 text-sm">{error}</p>
          </div>
        )}

        <div className={`space-y-5 ${shake ? "shake" : ""}`}>
          <PasswordField
            label="Current password"
            required
            value={currentPassword}
            onChange={setCurrentPassword}
            visible={showCurrent}
            onToggleVisible={() => setShowCurrent((v) => !v)}
            placeholder="Provide your current password"
          />
          <PasswordField
            label="New password"
            required
            value={newPassword}
            onChange={setNewPassword}
            visible={showNew}
            onToggleVisible={() => setShowNew((v) => !v)}
            placeholder="Provide your new password"
          />
        </div>

        <button
          onClick={handleSubmit}
          disabled={!canSubmit || status === "loading"}
          className={`w-full h-14 mt-8 rounded-full font-bold text-white uppercase tracking-wide text-sm transition-all duration-300 flex items-center justify-center gap-2 ${
            status === "success"
              ? "bg-[#3ecf62]"
              : canSubmit
                ? "bg-[#3ecf62] hover:bg-[#33bb7d]"
                : "bg-[#3ecf62]/40 cursor-not-allowed"
          }`}
        >
          {status === "loading" && (
            <div className="w-4 h-4 border-2 border-white/60 border-t-white rounded-full animate-spin" />
          )}
          {status === "success" ? (
            <span className="pop-in flex items-center gap-2">
              <Check className="w-5 h-5" />
              Password changed
            </span>
          ) : status === "loading" ? (
            "Changing..."
          ) : (
            "Change Password"
          )}
        </button>
      </div>
    </div>
  );
}

function PasswordField({
  label,
  required,
  value,
  onChange,
  visible,
  onToggleVisible,
  placeholder,
}: {
  label: string;
  required?: boolean;
  value: string;
  onChange: (v: string) => void;
  visible: boolean;
  onToggleVisible: () => void;
  placeholder: string;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <div>
      <label className="block text-sm font-semibold text-[#1B4D5C] mb-2">
        {label}
        {required && "*"}
      </label>
      <div
        className={`relative rounded-xl border transition-colors duration-200 ${
          focused ? "border-[#3ecf62]" : "border-[#E5E7EB]"
        }`}
      >
        <input
          type={visible ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={placeholder}
          className="w-full h-14 px-4 pr-12 bg-[#F5F6F7] rounded-xl text-[#1B4D5C] placeholder:text-zinc-400 focus:outline-none"
        />
        <button
          type="button"
          onClick={onToggleVisible}
          className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-500"
          aria-label={visible ? "Hide password" : "Show password"}
        >
          {visible ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
        </button>
      </div>
    </div>
  );
}