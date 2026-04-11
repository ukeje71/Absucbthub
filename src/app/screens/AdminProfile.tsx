import React from "react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { useApp } from "../context/AppContext";
import { BottomNav } from "../components/BottomNav";
import {
  Upload,
  FileText,
  CheckCircle,
  User,
  Shield,
  ChevronLeft,
  Calendar,
  BookOpen,
} from "lucide-react";
import { Card } from "../components/ui/card";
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

export function AdminProfile() {
  const { user, courses, uploadedMaterials, uploadMaterial } = useApp();
  const navigate = useNavigate();
  const [selectedCourse, setSelectedCourse] = useState("");
  const [selectedYear, setSelectedYear] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  if (!user || (user.role !== "admin" && user.role !== "lecturer")) {
    navigate("/profile");
    return null;
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
    }
  };

  const handleUpload = async () => {
    if (!selectedCourse || !selectedYear || !selectedFile) {
      toast.error("Please fill all fields");
      return;
    }

    setIsUploading(true);
    try {
      await uploadMaterial(selectedCourse, selectedYear, selectedFile);
      toast.success("Material uploaded successfully!");
      setSelectedCourse("");
      setSelectedYear("");
      setSelectedFile(null);
      const fileInput = document.getElementById(
        "file-upload"
      ) as HTMLInputElement;
      if (fileInput) fileInput.value = "";
    } catch (error) {
      toast.error("Failed to upload material");
    } finally {
      setIsUploading(false);
    }
  };

  const userMaterials = uploadedMaterials.filter(
    (m) => m.uploadedBy === user.name
  );

  return (
    <div className="min-h-screen bg-zinc-950 pb-24">
      <div className="max-w-screen-sm mx-auto">
        {/* Header */}
        <div className="sticky top-0 z-10 bg-zinc-950/80 backdrop-blur-xl border-b border-zinc-800/50">
          <div className="flex items-center gap-3 p-4">
            <button
              onClick={() => navigate("/profile")}
              className="w-10 h-10 rounded-sm bg-zinc-900 flex items-center justify-center hover:bg-zinc-800 transition-colors"
            >
              <ChevronLeft className="w-5 h-5 text-white" />
            </button>
            <div className="flex-1">
              <h1 className="text-xl font-bold text-white">Admin Dashboard</h1>
              <p className="text-sm text-zinc-400">
                {user.role === "admin" ? "Administrator" : "Lecturer"}
              </p>
            </div>
            <div className="w-10 h-10 rounded-sm bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center">
              <Shield className="w-5 h-5 text-white" />
            </div>
          </div>
        </div>

        <div className="p-6">
          {/* User Info */}
          <Card className="bg-gradient-to-br from-emerald-500/10 to-emerald-600/5 border-emerald-500/20 p-5 mb-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-sm bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center">
                <User className="w-6 h-6 text-white" />
              </div>
              <div>
                <h2 className="font-semibold text-white">{user.name}</h2>
                <p className="text-sm text-emerald-300">{user.email}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-sm text-zinc-400">
              <span>{user.department}</span>
              <span>•</span>
              <span className="text-emerald-400 font-medium">
                {userMaterials.length} uploads
              </span>
            </div>
          </Card>

          {/* Upload Section */}
          <Card className="bg-zinc-900 border-zinc-800 p-6 mb-6">
            <div className="flex items-center gap-2 mb-5">
              <Upload className="w-5 h-5 text-emerald-400" />
              <h3 className="font-semibold text-white">
                Upload Past Questions
              </h3>
            </div>

            <div className="space-y-4">
              {/* Course Selection */}
              <div>
                <Label className="text-sm text-zinc-400 mb-2 block">
                  Select Course
                </Label>
                <Select
                  value={selectedCourse}
                  onValueChange={setSelectedCourse}
                >
                  <SelectTrigger className="w-full bg-zinc-800 border-zinc-700 text-white">
                    <SelectValue placeholder="Choose a course" />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-800 border-zinc-700">
                    {courses.map((course) => (
                      <SelectItem
                        key={course.id}
                        value={course.id}
                        className="text-white hover:bg-zinc-700"
                      >
                        {course.code} - {course.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Year Selection */}
              <div>
                <Label className="text-sm text-zinc-400 mb-2 block">
                  Academic Year
                </Label>
                <Select value={selectedYear} onValueChange={setSelectedYear}>
                  <SelectTrigger className="w-full bg-zinc-800 border-zinc-700 text-white">
                    <SelectValue placeholder="Select year" />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-800 border-zinc-700">
                    {["2024", "2023", "2022", "2021", "2020", "2019"].map(
                      (year) => (
                        <SelectItem
                          key={year}
                          value={year}
                          className="text-white hover:bg-zinc-700"
                        >
                          {year}
                        </SelectItem>
                      )
                    )}
                  </SelectContent>
                </Select>
              </div>

              {/* File Upload */}
              <div>
                <Label className="text-sm text-zinc-400 mb-2 block">
                  Upload File (PDF/DOC)
                </Label>
                <div className="relative">
                  <input
                    id="file-upload"
                    type="file"
                    accept=".pdf,.doc,.docx"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <label
                    htmlFor="file-upload"
                    className="flex items-center justify-center gap-2 w-full p-4 bg-zinc-800 border-2 border-dashed border-zinc-700 rounded-sm cursor-pointer hover:border-emerald-500/50 transition-colors"
                  >
                    <FileText className="w-5 h-5 text-zinc-400" />
                    <span className="text-sm text-zinc-300">
                      {selectedFile
                        ? selectedFile.name
                        : "Choose file to upload"}
                    </span>
                  </label>
                </div>
              </div>

              {/* Upload Button */}
              <Button
                onClick={handleUpload}
                disabled={
                  !selectedCourse ||
                  !selectedYear ||
                  !selectedFile ||
                  isUploading
                }
                className="w-full bg-emerald-500 hover:bg-emerald-600 text-white h-12 rounded-sm disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isUploading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2" />
                    Uploading...
                  </>
                ) : (
                  <>
                    <Upload className="w-5 h-5 mr-2" />
                    Upload Material
                  </>
                )}
              </Button>
            </div>
          </Card>

          {/* Upload History */}
          <div>
            <h3 className="text-sm font-semibold text-zinc-400 mb-3 uppercase tracking-wide">
              Upload History
            </h3>
            {userMaterials.length === 0 ? (
              <Card className="bg-zinc-900 border-zinc-800 p-8 text-center">
                <div className="w-16 h-16 bg-zinc-800 rounded-full flex items-center justify-center mx-auto mb-3">
                  <Upload className="w-8 h-8 text-zinc-600" />
                </div>
                <p className="text-zinc-400 text-sm">
                  No materials uploaded yet
                </p>
              </Card>
            ) : (
              <div className="space-y-3">
                {userMaterials
                  .sort((a, b) => b.uploadedAt - a.uploadedAt)
                  .map((material) => (
                    <Card
                      key={material.id}
                      className="bg-zinc-900 border-zinc-800 p-4"
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-sm bg-emerald-500/10 flex items-center justify-center flex-shrink-0">
                          <CheckCircle className="w-5 h-5 text-emerald-400" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="font-medium text-white mb-1 truncate">
                            {material.courseTitle}
                          </h4>
                          <p className="text-sm text-zinc-400 mb-2">
                            {material.fileName}
                          </p>
                          <div className="flex items-center gap-3 text-xs text-zinc-500">
                            <div className="flex items-center gap-1">
                              <Calendar className="w-3 h-3" />
                              <span>{material.year}</span>
                            </div>
                            <div className="flex items-center gap-1">
                              <BookOpen className="w-3 h-3" />
                              <span>{material.questionCount} questions</span>
                            </div>
                            <span>
                              {new Date(
                                material.uploadedAt
                              ).toLocaleDateString()}
                            </span>
                          </div>
                        </div>
                      </div>
                    </Card>
                  ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <BottomNav />
    </div>
  );
}
