import React from "react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { useApp } from "../context/AppContext";
import { GraduationCap, Mail, Lock, Shield } from "lucide-react";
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

export function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"student" | "admin" | "lecturer">("student");
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  const { login } = useApp();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      await login(email, password, undefined, undefined, role);
      navigate("/home");
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 flex flex-col p-6">
      <div className="flex-1 flex flex-col justify-center max-w-md mx-auto w-full">
        <div className="flex items-center gap-3 mb-8">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center">
            <GraduationCap className="w-9 h-9 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">Welcome Back</h1>
            <p className="text-zinc-400 text-sm">
              Sign in to continue studying
            </p>
          </div>
        </div>

        <form onSubmit={handleLogin} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="email" className="text-zinc-300">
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
                className="pl-11 h-12 bg-zinc-900 border-zinc-800 text-white placeholder:text-zinc-600 rounded-sm"
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="password" className="text-zinc-300">
              Password
            </Label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500" />
              <Input
                id="password"
                type="password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pl-11 h-12 bg-zinc-900 border-zinc-800 text-white placeholder:text-zinc-600 rounded-sm"
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="role" className="text-zinc-300">
              Login As
            </Label>
            <Select
              value={role}
              onValueChange={(value) =>
                setRole(value as "student" | "admin" | "lecturer")
              }
            >
<<<<<<< HEAD
              <SelectTrigger className="h-12 bg-zinc-900 border-zinc-800 text-white rounded-sm">
=======
              <SelectTrigger className="h-12 min-h-13 bg-zinc-900 border-zinc-800 text-white rounded-sm">
>>>>>>> 6889aea376947fbfd071d0460a6b1c3f81d493dd
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-zinc-900 border-zinc-800">
                <SelectItem
                  value="student"
<<<<<<< HEAD
                  className="text-white focus:bg-zinc-800 focus:text-white"
=======
                  className="text-white focus:bg-zinc-800 focus:text-white h-10"
>>>>>>> 6889aea376947fbfd071d0460a6b1c3f81d493dd
                >
                  Student
                </SelectItem>
                <SelectItem
                  value="lecturer"
<<<<<<< HEAD
                  className="text-white focus:bg-zinc-800 focus:text-white"
=======
                  className="text-white focus:bg-zinc-800 focus:text-white h-10"
>>>>>>> 6889aea376947fbfd071d0460a6b1c3f81d493dd
                >
                  Lecturer
                </SelectItem>
                <SelectItem
                  value="admin"
<<<<<<< HEAD
                  className="text-white focus:bg-zinc-800 focus:text-white"
=======
                  className="text-white focus:bg-zinc-800 focus:text-white h-10"
>>>>>>> 6889aea376947fbfd071d0460a6b1c3f81d493dd
                >
                  Administrator
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <button
            type="button"
            onClick={() => navigate("/forgot-password")}
            className="text-emerald-400 text-sm hover:underline"
          >
            Forgot password?
          </button>

          <Button
            type="submit"
            disabled={isLoading}
            className="w-full bg-emerald-500 hover:bg-emerald-600 text-white h-12 rounded-sm font-medium"
          >
            {isLoading ? "Signing in..." : "Sign In"}
          </Button>
        </form>

        <div className="mt-6 text-center">
          <p className="text-zinc-400 text-sm">
            Don't have an account?{" "}
            <button
              onClick={() => navigate("/signup")}
              className="text-emerald-400 font-medium hover:underline"
            >
              Sign Up
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
