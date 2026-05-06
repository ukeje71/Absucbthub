import React, { useState } from "react";
import { useNavigate } from "react-router";
import {
  GraduationCap,
  User as UserIcon,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Chrome,
} from "lucide-react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import { toast } from "sonner";

import { signupWithEmail, signupWithGoogle } from "../../lib/firebase";

const DEPARTMENTS = [
  "Banking & Finance",
  "Management",
  "Marketing",
  "Economics",
  "Accounting",
];

const LEVELS = ["100", "200", "300", "400", "500"];

export function Signup() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [department, setDepartment] = useState("");
  const [level, setLevel] = useState("");
  const [role, setRole] = useState<"student" | "admin">("student");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(""); // ← Added for better UX
  const navigate = useNavigate();

  // Removed: const { signup } = useApp();   (we'll handle it directly)

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!department || !level) {
      setError("Please select department and level");
      return;
    }

    setIsLoading(true);
    setError("");

    try {
      await signupWithEmail(name, email, password, department, level, role);
      toast.success("Account created successfully!");
      navigate("/home");
    } catch (err: any) {
      console.error(err);
      if (err.code === "auth/email-already-in-use") {
        setError("An account with this email already exists. Please sign in.");
        toast.error("Email already in use. Please try signing in.");
      } else if (err.code === "auth/weak-password") {
        setError("Password should be at least 6 characters.");
        toast.error("Password is too weak. Use at least 6 characters.");
      } else {
        setError(err.message || "Failed to create account. Please try again.");
        toast.error("Failed to create account. Please try again.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignup = async () => {
    setIsLoading(true);
    setError("");
    
    try {
      await signupWithGoogle();
      toast.success("Successfully signed up with Google!");
      navigate("/home");
    } catch (error: any) {
      if (error.code === "auth/popup-closed-by-user") {
        setError("Sign-up cancelled.");
      } else if (error.code === "auth/network-request-failed") {
        setError("Network error. Please check your connection.");
        toast.error("Network error. Please check your connection.");
      } else {
        setError("Failed to sign up with Google. Please try again.");
        toast.error("Failed to sign up with Google. Please try again.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col p-6 overflow-y-auto pb-24">
      <div className="flex-1 flex flex-col justify-center max-w-md mx-auto w-full">
        <div className="flex items-center gap-3 mb-8">
          <div className="w-16 h-16 rounded-sm bg-gradient-to-br from-primary to-primary/80 flex items-center justify-center">
            <GraduationCap className="w-9 h-9 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">
              Create Account
            </h1>
            <p className="text-muted-foreground text-sm">
              Join ABSU study community
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-zinc-950 border border-zinc-800 text-secondary rounded text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSignup} className="space-y-5">
          {/* Name, Email, Password fields remain exactly the same */}

          <div className="space-y-2">
            <Label htmlFor="name" className="text-zinc-300">
              Full Name
            </Label>
            <div className="relative">
              <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500" />
              <Input
                id="name"
                type="text"
                placeholder="User name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="pl-11 h-12 bg-input border-border text-foreground placeholder:text-muted-foreground rounded-sm"
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="email" className="text-foreground">
              Email
            </Label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500" />
              <Input
                id="email"
                type="email"
                placeholder="student@absu.edu.ng"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="pl-11 h-12 bg-input border-border text-foreground placeholder:text-muted-foreground rounded-sm"
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="password" className="text-foreground">
              Password
            </Label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500" />
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                placeholder="Create a password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pl-11 pr-11 h-12 bg-input border-border text-foreground placeholder:text-muted-foreground rounded-sm"
                required
                minLength={6}
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-foreground"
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

          {/* Department, Level, Role selects remain the same */}

          <div className="space-y-2">
            <Label htmlFor="department" className="text-foreground">
              Department
            </Label>
            <Select value={department} onValueChange={setDepartment}>
              <SelectTrigger className="h-12 min-h-12 bg-input border-border text-foreground rounded-sm">
                <SelectValue placeholder="Select department" />
              </SelectTrigger>
              <SelectContent className="bg-popover border-border">
                {DEPARTMENTS.map((dept) => (
                  <SelectItem
                    key={dept}
                    value={dept}
                    className="text-foreground focus:bg-accent focus:text-accent-foreground h-10"
                  >
                    {dept}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="level" className="text-foreground">
              Level
            </Label>
            <Select value={level} onValueChange={setLevel}>
              <SelectTrigger className="h-12 min-h-12 bg-input border-border text-foreground rounded-sm">
                <SelectValue placeholder="Select level" />
              </SelectTrigger>
              <SelectContent className="bg-popover border-border">
                {LEVELS.map((lvl) => (
                  <SelectItem
                    key={lvl}
                    value={lvl}
                    className="text-foreground focus:bg-accent focus:text-accent-foreground h-10"
                  >
                    {lvl} Level
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="role" className="text-zinc-300">
              Account Type
            </Label>
            <Select
              value={role}
              onValueChange={(value) => setRole(value as "student" | "admin")}
            >
              <SelectTrigger className="h-12 min-h-12 bg-zinc-900 border-zinc-800 text-white rounded-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-zinc-900 border-zinc-800">
                <SelectItem
                  value="student"
                  className="text-white focus:bg-zinc-800 focus:text-white h-10"
                >
                  Student
                </SelectItem>
                <SelectItem
                  value="admin"
                  className="text-white focus:bg-zinc-800 focus:text-white h-10"
                >
                  Administrator
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Button
            type="submit"
            disabled={isLoading}
            className="w-full bg-primary hover:bg-primary/90 text-white h-12 rounded-sm font-medium"
          >
            {isLoading ? "Creating account..." : "Create Account"}
          </Button>

          <button
            type="button"
            onClick={handleGoogleSignup}
            disabled={isLoading}
            className="w-full h-12 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-sm font-medium text-white transition-all flex items-center justify-center gap-3 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Chrome className="w-5 h-5" />
            {isLoading ? "Creating account..." : "Sign up with Google"}
          </button>
        </form>

        <div className="mt-6 text-center">
          <p className="text-zinc-400 text-sm">
            Already have an account?{" "}
            <button
              onClick={() => navigate("/login")}
              className="text-primary font-medium hover:underline"
            >
              Sign In
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
