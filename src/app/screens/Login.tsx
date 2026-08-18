import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { useApp } from "../context/AppContext";
import { ArrowLeft, Eye, EyeOff, Chrome } from "lucide-react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { toast } from "sonner";
import { signInWithGoogle } from "../../lib/firebase";

export function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const { login, user, isAuthenticated } = useApp();

  useEffect(() => {
    if (isAuthenticated && user) {
      if (user.email === "ukejeisaac71@gmail.com") {
        navigate("/admin");
      } else {
        navigate("/home");
      }
    }
  }, [isAuthenticated, user, navigate]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");

    try {
      await login(email, password);
    } catch (err: any) {
      if (err.code === "auth/user-not-found") {
        setError("No account found with this email.");
      } else if (err.code === "auth/wrong-password") {
        setError("Invalid email or password. Please try again.");
      } else if (err.code === "auth/invalid-email") {
        setError("Please enter a valid email address.");
      } else if (err.code === "auth/too-many-requests") {
        setError("Too many failed attempts. Please wait a moment.");
      } else if (err.code === "auth/network-request-failed") {
        setError("Network error. Check your connection and try again.");
      } else {
        setError("An unexpected error occurred. Please try again later.");
      }
      toast.error("Something went wrong.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setIsLoading(true);
    setError("");

    try {
      await signInWithGoogle();
      toast.success("Successfully signed in with Google!");
    } catch (err: any) {
      if (err.code === "auth/popup-closed-by-user") {
        setError("Sign-in cancelled.");
      } else if (err.code === "auth/network-request-failed") {
        setError("Network error. Please check your connection.");
      } else {
        setError("Failed to sign in with Google. Please try again.");
      }
      toast.error("Google sign-in failed. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white flex flex-col p-6">
      <button
        onClick={() => navigate(-1)}
        className="w-10 h-10 rounded-sm bg-[#E9F9F1] flex items-center justify-center mb-6"
      >
        <ArrowLeft className="w-5 h-5 text-[#3ecf62]" />
      </button>

      <div className="flex-1 flex flex-col justify-center max-w-md mx-auto w-full">
        <h1 className="text-2xl font-bold text-[#1B4D5C] mb-1">
          Welcome back.
        </h1>
        <p className="text-zinc-500 text-sm mb-8">
          Sign in to continue preparing for your exams.
        </p>

        <form onSubmit={handleLogin} className="space-y-5">
          <div className="space-y-2">
            <Label
              htmlFor="email"
              className="text-[#1B4D5C] font-semibold text-sm"
            >
              Email address
            </Label>
            <Input
              id="email"
              type="email"
              placeholder="Type your email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-14 bg-[#F5F6F7] border-[#E5E7EB] text-[#1B4D5C] placeholder:text-zinc-400 rounded-sm"
              required
            />
          </div>

          <div className="space-y-2">
            <Label
              htmlFor="password"
              className="text-[#1B4D5C] font-semibold text-sm"
            >
              Password
            </Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                placeholder="Type your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-14 pr-11 bg-[#F5F6F7] border-[#E5E7EB] text-[#1B4D5C] placeholder:text-zinc-400 rounded-sm"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <EyeOff className="w-5 h-5" />
                ) : (
                  <Eye className="w-5 h-5" />
                )}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => navigate("/forgot-password")}
              className="text-[#3ecf62] text-sm font-medium hover:underline"
            >
              Forgot password?
            </button>
          </div>

          {error && <p className="text-sm text-red-500 -mt-2">{error}</p>}

          <Button
            type="submit"
            disabled={isLoading}
            className="w-full h-14 rounded-sm bg-[#3ecf62] hover:bg-[#33bb7d] text-white text-base font-semibold"
          >
            {isLoading ? "Signing in..." : "LOG IN"}
          </Button>

          <div className="flex items-center gap-3 py-1">
            <div className="flex-1 h-px bg-[#E5E7EB]" />
            <span className="text-zinc-400 text-xs">OR</span>
            <div className="flex-1 h-px bg-[#E5E7EB]" />
          </div>

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={isLoading}
            className="w-full h-14 bg-white hover:bg-[#F5F6F7] border border-[#E5E7EB] rounded-sm font-semibold text-[#1B4D5C] transition-all flex items-center justify-center gap-3 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Chrome className="w-5 h-5 text-[#3ecf62]" />
            {isLoading ? "Signing in..." : "Sign in with Google"}
          </button>
        </form>

        <div className="mt-6 text-center">
          <p className="text-zinc-500 text-sm">
            Don't have an account?{" "}
            <button
              onClick={() => navigate("/signup")}
              className="text-[#3ecf62] font-semibold hover:underline"
            >
              Register
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
