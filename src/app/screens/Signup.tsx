import React from "react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { useApp } from "../context/AppContext";
import { GraduationCap, User as UserIcon, Mail, Lock } from "lucide-react";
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

const DEPARTMENTS = [
  "Computer Science",
  "Mathematics",
  "Physics",
  "Chemistry",
  "Biology",
  "Engineering",
  "Economics",
  "Accounting",
];

const LEVELS = ["100", "200", "300", "400", "500"];

export function Signup() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [department, setDepartment] = useState("");
  const [level, setLevel] = useState("");
  const [role, setRole] = useState<"student" | "admin" | "lecturer">("student");
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  const { signup } = useApp();

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!department || !level) return;

    setIsLoading(true);
    try {
      await signup(name, email, password, department, level, role);
      navigate("/home");
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 flex flex-col p-6 overflow-y-auto pb-24">
      <div className="flex-1 flex flex-col justify-center max-w-md mx-auto w-full">
        <div className="flex items-center gap-3 mb-8">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center">
            <GraduationCap className="w-9 h-9 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">Create Account</h1>
            <p className="text-zinc-400 text-sm">Join ABSU study community</p>
          </div>
        </div>

        <form onSubmit={handleSignup} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="name" className="text-zinc-300">
              Full Name
            </Label>
            <div className="relative">
              <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500" />
              <Input
                id="name"
                type="text"
<<<<<<< HEAD
                placeholder="John Doe"
=======
                placeholder="User name"
>>>>>>> 6889aea376947fbfd071d0460a6b1c3f81d493dd
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="pl-11 h-12 bg-zinc-900 border-zinc-800 text-white placeholder:text-zinc-600 rounded-sm"
                required
              />
            </div>
          </div>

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
                placeholder="Create a password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pl-11 h-12 bg-zinc-900 border-zinc-800 text-white placeholder:text-zinc-600 rounded-sm"
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="department" className="text-zinc-300">
              Department
            </Label>
            <Select value={department} onValueChange={setDepartment}>
<<<<<<< HEAD
              <SelectTrigger className="h-12 bg-zinc-900 border-zinc-800 text-white rounded-sm">
=======
              <SelectTrigger className="h-12 min-h-12 bg-zinc-900 border-zinc-800 text-white rounded-sm">
>>>>>>> 6889aea376947fbfd071d0460a6b1c3f81d493dd
                <SelectValue placeholder="Select department" />
              </SelectTrigger>
              <SelectContent className="bg-zinc-900 border-zinc-800">
                {DEPARTMENTS.map((dept) => (
                  <SelectItem
                    key={dept}
                    value={dept}
<<<<<<< HEAD
                    className="text-white focus:bg-zinc-800 focus:text-white"
=======
                    className="text-white focus:bg-zinc-800 focus:text-white h-10"
>>>>>>> 6889aea376947fbfd071d0460a6b1c3f81d493dd
                  >
                    {dept}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="level" className="text-zinc-300">
              Level
            </Label>
            <Select value={level} onValueChange={setLevel}>
<<<<<<< HEAD
              <SelectTrigger className="h-12 bg-zinc-900 border-zinc-800 text-white rounded-sm">
=======
              <SelectTrigger className="h-12 min-h-12 bg-zinc-900 border-zinc-800 text-white rounded-sm">
>>>>>>> 6889aea376947fbfd071d0460a6b1c3f81d493dd
                <SelectValue placeholder="Select level" />
              </SelectTrigger>
              <SelectContent className="bg-zinc-900 border-zinc-800">
                {LEVELS.map((lvl) => (
                  <SelectItem
                    key={lvl}
                    value={lvl}
<<<<<<< HEAD
                    className="text-white focus:bg-zinc-800 focus:text-white"
=======
                    className="text-white focus:bg-zinc-800 focus:text-white h-10"
>>>>>>> 6889aea376947fbfd071d0460a6b1c3f81d493dd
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
              onValueChange={(value) =>
                setRole(value as "student" | "admin" | "lecturer")
              }
            >
<<<<<<< HEAD
              <SelectTrigger className="h-12 bg-zinc-900 border-zinc-800 text-white rounded-sm">
=======
              <SelectTrigger className="h-12 min-h-12 bg-zinc-900 border-zinc-800 text-white rounded-sm">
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

          <Button
            type="submit"
            disabled={isLoading}
            className="w-full bg-emerald-500 hover:bg-emerald-600 text-white h-12 rounded-sm font-medium"
          >
            {isLoading ? "Creating account..." : "Create Account"}
          </Button>
        </form>

        <div className="mt-6 text-center">
          <p className="text-zinc-400 text-sm">
            Already have an account?{" "}
            <button
              onClick={() => navigate("/login")}
              className="text-emerald-400 font-medium hover:underline"
            >
              Sign In
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
