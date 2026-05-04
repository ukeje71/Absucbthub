import React from "react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { ArrowLeft, Mail, CheckCircle } from "lucide-react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";

export function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    await new Promise((resolve) => setTimeout(resolve, 1000));
    setIsSuccess(true);
    setIsLoading(false);
  };

  if (isSuccess) {
    return (
      <div className="min-h-screen bg-zinc-950 flex flex-col p-6">
        <button
          onClick={() => navigate("/login")}
          className="flex items-center gap-2 text-zinc-400 hover:text-white mb-8"
        >
          <ArrowLeft className="w-5 h-5" />
          Back to login
        </button>

        <div className="flex-1 flex flex-col items-center justify-center max-w-md mx-auto w-full text-center">
          <div className="w-20 h-20 rounded-full bg-emerald-500/20 flex items-center justify-center mb-6">
            <CheckCircle className="w-10 h-10 text-primary" />
          </div>
          <h1 className="text-2xl font-bold text-white mb-3">
            Check Your Email
          </h1>
          <p className="text-zinc-400 mb-8">
            We've sent a password reset link to{" "}
            <span className="text-white font-medium">{email}</span>
          </p>
          <Button
            onClick={() => navigate("/login")}
            className="w-full bg-sidebar-primary hover:bg-sidebar-primary text-white h-12 rounded-sm"
          >
            Back to Login
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 flex flex-col p-6">
      <button
        onClick={() => navigate("/login")}
        className="flex items-center gap-2 text-zinc-400 hover:text-white mb-8"
      >
        <ArrowLeft className="w-5 h-5" />
        Back to login
      </button>

      <div className="flex-1 flex flex-col justify-center max-w-md mx-auto w-full">
        <h1 className="text-2xl font-bold text-white mb-3">Forgot Password?</h1>
        <p className="text-zinc-400 mb-8">
          Enter your email address and we'll send you a link to reset your
          password
        </p>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="email" className="text-zinc-300">
              Email Address
            </Label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500" />
              <Input
                id="email"
                type="email"
                placeholder="student@absu.edu.ng"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="pl-11 h-12 bg-zinc-900 border-zinc-800 text-white placeholder:text-zinc-600 rounded-sm"
                required
              />
            </div>
          </div>

          <Button
            type="submit"
            disabled={isLoading}
            className="w-full bg-primary hover:bg-sidebar-primary text-white h-12 rounded-sm font-medium"
          >
            {isLoading ? "Sending..." : "Send Reset Link"}
          </Button>
        </form>
      </div>
    </div>
  );
}
