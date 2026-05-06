import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router";
import { ArrowLeft, Mail, CheckCircle, AlertCircle } from "lucide-react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { sendPasswordReset } from "../../lib/firebase";
import { toast } from "sonner";

export function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [error, setError] = useState("");
  const [resendCountdown, setResendCountdown] = useState(0);
  const navigate = useNavigate();

  useEffect(() => {
    if (resendCountdown > 0) {
      const timer = setTimeout(
        () => setResendCountdown(resendCountdown - 1),
        1000,
      );
      return () => clearTimeout(timer);
    }
  }, [resendCountdown]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    // Email validation
    if (!email.trim()) {
      setError("Please enter your email address.");
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }

    setIsLoading(true);

    try {
      await sendPasswordReset(email.trim());
      setIsSuccess(true);
      setResendCountdown(60); // 60 second cooldown before resend
      toast.success("Reset link sent to your email");
    } catch (err: any) {
      console.error("Password reset error:", err);
      if (err?.code === "auth/user-not-found") {
        setError("No account exists with this email address.");
      } else if (err?.code === "auth/invalid-email") {
        setError("Please enter a valid email address.");
      } else if (err?.code === "auth/too-many-requests") {
        setError("Too many attempts. Please try again later.");
      } else if (err?.code === "auth/network-request-failed") {
        setError("Network error. Check your connection and try again.");
      } else {
        setError("Unable to send reset link. Please try again later.");
      }
      toast.error("Failed to send reset link");
    } finally {
      setIsLoading(false);
    }
  };

  const handleResend = () => {
    handleSubmit({ preventDefault: () => {} } as React.FormEvent);
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-white flex flex-col p-6">
      <button
        onClick={() => navigate("/login")}
        className="inline-flex items-center gap-2 text-zinc-400 hover:text-primary transition-colors duration-200 group"
      >
        <ArrowLeft className="w-5 h-5 group-hover:-translate-x-1 transition-transform duration-200" />
        Back to login
      </button>

      <div className="flex-1 flex flex-col justify-center max-w-md mx-auto w-full">
        <div className="rounded-3xl border border-zinc-800 bg-zinc-900/90 p-6 shadow-xl shadow-black/20 backdrop-blur-sm transition-all duration-300 hover:shadow-2xl hover:shadow-primary/10">
          {/* Header */}
          <div className="flex flex-col items-center text-center gap-4 mb-8">
            <div
              className={`w-20 h-20 rounded-full flex items-center justify-center transition-all duration-300 ${
                isSuccess
                  ? "bg-primary/20 shadow-lg shadow-primary/20"
                  : "bg-primary/10 shadow-lg shadow-primary/5"
              }`}
            >
              {isSuccess ? (
                <CheckCircle className="w-10 h-10 text-primary animate-in fade-in zoom-in" />
              ) : (
                <Mail className="w-10 h-10 text-primary" />
              )}
            </div>
            <div>
              <h1 className="text-3xl font-semibold text-white">
                {isSuccess ? "Check Your Email" : "Reset Your Password"}
              </h1>
              <p className="text-zinc-400 mt-2 text-sm leading-6">
                {isSuccess
                  ? "We've sent a password reset link to your email. Check your inbox and follow the instructions to create a new password."
                  : "Enter your email address and we'll send you a secure link to reset your password."}
              </p>
            </div>
          </div>

          {isSuccess ? (
            <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4">
              {/* Email display */}
              <div className="rounded-2xl border border-zinc-800 bg-zinc-950/50 p-4">
                <p className="text-center text-zinc-400 text-sm">
                  Password reset link sent to
                </p>
                <p className="text-center text-white font-medium break-words mt-2">
                  {email}
                </p>
              </div>

              {/* Instructions */}
              <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4">
                <p className="text-sm text-zinc-300 leading-6">
                  📧 <strong>Check your email</strong> (including spam folder)
                  <br />
                  🔗 <strong>Click the reset link</strong> within the email
                  <br />
                  🔐 <strong>Create a new password</strong> securely
                </p>
              </div>

              {/* Resend option */}
              <div className="flex flex-col gap-3">
                <p className="text-center text-zinc-400 text-sm">
                  {resendCountdown > 0
                    ? `Resend available in ${resendCountdown}s`
                    : "Didn't receive the email?"}
                </p>
                <Button
                  onClick={handleResend}
                  disabled={resendCountdown > 0 || isLoading}
                  variant="outline"
                  className="w-full rounded-2xl border-primary/30 text-primary hover:bg-primary/10 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
                >
                  {isLoading ? "Resending..." : "Resend Link"}
                </Button>
              </div>

              {/* Back to login */}
              <Button
                onClick={() => navigate("/login")}
                className="w-full bg-primary hover:bg-primary/90 text-primary-foreground h-12 rounded-2xl font-medium transition-all duration-200 hover:shadow-lg hover:shadow-primary/30"
              >
                Back to Login
              </Button>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="space-y-5 animate-in fade-in slide-in-from-bottom-4"
            >
              {/* Email input */}
              <div className="space-y-2">
                <Label
                  htmlFor="email"
                  className="text-zinc-300 text-sm font-medium"
                >
                  Email Address
                </Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500 pointer-events-none" />
                  <Input
                    id="email"
                    type="email"
                    placeholder="student@absu.edu.ng"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setError(""); // Clear error on input change
                    }}
                    className={`pl-11 h-12 bg-zinc-950 border-zinc-800 text-white placeholder:text-zinc-600 rounded-2xl transition-all duration-200 focus:border-primary/50 focus:ring-1 focus:ring-primary/30 ${
                      error ? "border-destructive/50" : ""
                    }`}
                    required
                    disabled={isLoading}
                  />
                </div>
              </div>

              {/* Error message */}
              {error && (
                <div className="rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3 flex gap-3 animate-in fade-in slide-in-from-top-2">
                  <AlertCircle className="w-5 h-5 text-destructive flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-destructive">{error}</p>
                </div>
              )}

              {/* Submit button */}
              <Button
                type="submit"
                disabled={isLoading || !email.trim()}
                className="w-full bg-primary hover:bg-primary/90 text-primary-foreground h-12 rounded-2xl font-medium transition-all duration-200 hover:shadow-lg hover:shadow-primary/30 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:shadow-none"
              >
                {isLoading ? (
                  <span className="flex items-center gap-2">
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Sending reset link...
                  </span>
                ) : (
                  "Send Reset Link"
                )}
              </Button>

              {/* Back to login link */}
              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={() => navigate("/login")}
                  className="text-sm text-zinc-400 hover:text-primary transition-colors duration-200"
                >
                  Remember your password?{" "}
                  <span className="underline">Sign in</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
