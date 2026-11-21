import React, { useState } from "react";
import { useNavigate } from "react-router";
import { doc, setDoc } from "firebase/firestore";
import { auth, db } from "../../lib/firebase";
import { GraduationCap } from "lucide-react";
import { Button } from "../components/ui/button";
import { Label } from "../components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import { toast } from "sonner";
import { showAppSuccess, showCatalogAlert, showError } from "../components/AppAlert";

const DEPARTMENTS = [
  "Banking & Finance",
  "Management",
  "Marketing",
  "Economics",
  "Accounting",
];

const LEVELS = ["100", "200", "300", "400", "500"];

export function CompleteProfile() {
  const [department, setDepartment] = useState("");
  const [level, setLevel] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const handleContinue = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!department || !level) {
      showCatalogAlert("VALIDATION_REQUIRED");
      setError("Select both your department and level.");
      return;
    }

    const currentUser = auth.currentUser;
    if (!currentUser) {
      showCatalogAlert("AUTH_SESSION_EXPIRED");
      navigate("/login");
      return;
    }

    setIsLoading(true);
    try {
      await setDoc(doc(db, "users", currentUser.uid), { department, level }, { merge: true });
      showAppSuccess("Profile completed", "Your department and level are saved. You can now choose courses.");
      navigate("/home");
    } catch (err: unknown) {
      showError(err, "Complete profile", "DB_SAVE_FAILED", () => handleContinue({ preventDefault: () => {} } as React.FormEvent));
      setError("Your profile wasn't saved. Try again after checking your connection.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSkip = () => {
    navigate("/home");
  };

  return (
    <div className="min-h-screen bg-white flex flex-col p-6">
      <div className="flex-1 flex flex-col justify-center max-w-md mx-auto w-full">
        <div className="flex flex-col items-center text-center gap-4 mb-8">
          <div className="w-16 h-16 rounded-2xl bg-[#E9F9F1] flex items-center justify-center">
            <GraduationCap className="w-8 h-8 text-[#3ecf62]" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-[#1B4D5C]">Almost there!</h1>
            <p className="text-zinc-500 text-sm mt-2 leading-6">
              Tell us your department and level so we can recommend the right
              past questions for you.
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-600 rounded-sm text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleContinue} className="space-y-5">
          <div className="space-y-2">
            <Label className="text-[#1B4D5C] font-semibold text-sm">
              Department
            </Label>
            <Select value={department} onValueChange={setDepartment}>
              <SelectTrigger className="h-14 bg-[#F5F6F7] border-[#E5E7EB] text-[#1B4D5C] rounded-sm">
                <SelectValue placeholder="Select department" />
              </SelectTrigger>
              <SelectContent className="bg-white border-[#E5E7EB]">
                {DEPARTMENTS.map((dept) => (
                  <SelectItem
                    key={dept}
                    value={dept}
                    className="text-[#1B4D5C] focus:bg-[#E9F9F1] h-10"
                  >
                    {dept}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label className="text-[#1B4D5C] font-semibold text-sm">
              Level
            </Label>
            <Select value={level} onValueChange={setLevel}>
              <SelectTrigger className="h-14 bg-[#F5F6F7] border-[#E5E7EB] text-[#1B4D5C] rounded-sm">
                <SelectValue placeholder="Select level" />
              </SelectTrigger>
              <SelectContent className="bg-white border-[#E5E7EB]">
                {LEVELS.map((lvl) => (
                  <SelectItem
                    key={lvl}
                    value={lvl}
                    className="text-[#1B4D5C] focus:bg-[#E9F9F1] h-10"
                  >
                    {lvl} Level
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Button
            type="submit"
            disabled={isLoading}
            className="w-full h-14 rounded-sm bg-[#3ecf62] hover:bg-[#33bb7d] text-white text-base font-semibold mt-4"
          >
            {isLoading ? "Saving..." : "CONTINUE"}
          </Button>

          <button
            type="button"
            onClick={handleSkip}
            className="w-full text-center text-zinc-400 text-sm py-2"
          >
            Skip for now
          </button>
        </form>
      </div>
    </div>
  );
}
