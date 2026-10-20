import React, { useState } from "react";
import { useNavigate } from "react-router";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { toast } from "sonner";
import { signupWithEmail } from "../../lib/firebase";

export function Signup() {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (
      !firstName.trim() ||
      !lastName.trim() ||
      !phone.trim() ||
      !email.trim() ||
      !password
    ) {
      setError("Please fill in all required fields.");
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }

    setIsLoading(true);

    try {
      const fullName = `${firstName.trim()} ${lastName.trim()}`;
      await signupWithEmail(
        fullName,
        email.trim(),
        password,
        "",
        "",
        "student",
        phone,
      );
      toast.success("Account created successfully!");
      navigate("/complete-profile");
    } catch (err: any) {
      console.error(err);
      if (err.code === "auth/email-already-in-use") {
        setError("An account with this email already exists. Please sign in.");
      } else if (err.code === "auth/weak-password") {
        setError("Password should be at least 6 characters.");
      } else {
        setError(err.message || "Failed to create account. Please try again.");
      }
      toast.error("Failed to create account. Please try again.");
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

      <div className="max-w-md mx-auto w-full">
        <p className="mb-2 text-sm font-extrabold text-[#3ecf62]">CampusCBT</p>
        <h1 className="text-2xl font-bold text-[#1B4D5C] mb-1">
          We'd really like to know you.
        </h1>
        <p className="text-zinc-500 text-sm mb-8">
          Create an account below and start preparing for your exams.
        </p>

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-600 rounded-sm text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSignup} className="space-y-5">
          <div className="space-y-2">
            <Label
              htmlFor="firstName"
              className="text-[#1B4D5C] font-semibold text-sm"
            >
              First name*
            </Label>
            <Input
              id="firstName"
              type="text"
              placeholder="Type your firstname"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className="h-14 bg-[#F5F6F7] border-[#E5E7EB] text-[#1B4D5C] placeholder:text-zinc-400 rounded-sm"
              required
            />
          </div>

          <div className="space-y-2">
            <Label
              htmlFor="lastName"
              className="text-[#1B4D5C] font-semibold text-sm"
            >
              Last name*
            </Label>
            <Input
              id="lastName"
              type="text"
              placeholder="Type your lastname"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className="h-14 bg-[#F5F6F7] border-[#E5E7EB] text-[#1B4D5C] placeholder:text-zinc-400 rounded-sm"
              required
            />
          </div>

          <div className="space-y-2">
            <Label
              htmlFor="phone"
              className="text-[#1B4D5C] font-semibold text-sm"
            >
              Phone number*
            </Label>
            <Input
              id="phone"
              type="tel"
              placeholder="Your phone number"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="h-14 bg-[#F5F6F7] border-[#E5E7EB] text-[#1B4D5C] placeholder:text-zinc-400 rounded-sm"
              required
            />
          </div>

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
            />
          </div>

          <div className="space-y-2">
            <Label
              htmlFor="password"
              className="text-[#1B4D5C] font-semibold text-sm"
            >
              Password*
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
                minLength={6}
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

          <Button
            type="submit"
            disabled={isLoading}
            className="w-full h-14 rounded-sm bg-[#3ecf62] hover:bg-[#33bb7d] text-white text-base font-semibold mt-4"
          >
            {isLoading ? "Creating account..." : "REGISTER"}
          </Button>
        </form>

        <div className="mt-6 text-center">
          <p className="text-zinc-500 text-sm">
            Already have an account?{" "}
            <button
              onClick={() => navigate("/login")}
              className="text-[#3ecf62] font-semibold hover:underline"
            >
              Sign In
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
