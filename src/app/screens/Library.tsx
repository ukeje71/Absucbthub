import React, { useEffect } from "react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { useApp } from "../context/AppContext";
import { BottomNav } from "../components/BottomNav";
import { Search, Filter, BookOpen, Download, Check } from "lucide-react";
import { Card } from "../components/ui/card";
import { Input } from "../components/ui/input";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";

export function Library() {
  const {
    user,
    courses,
    downloadedCourses,
    toggleDownload,
    isAuthenticated,
    loadingCourses,
    departments,
  } = useApp();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");
  const [levelFilter, setLevelFilter] = useState<string>("all");
  const [departmentFilter, setDepartmentFilter] = useState<string>("all");

  useEffect(() => {
    if (!isAuthenticated) {
      navigate("/login");
    } else if (user?.role === "admin") {
      navigate("/admin");
    }
  }, [isAuthenticated, user, navigate]);

  const departmentNamesById = Object.fromEntries(
    departments.map((dept) => [dept.id, dept.name]),
  );

  const departmentIds = Array.from(new Set(courses.map((c) => c.department)));
  const levels = Array.from(new Set(courses.map((c) => c.level)));

  const departmentOptions = departmentIds.map((departmentId) => ({
    id: departmentId,
    name: departmentNamesById[departmentId] ?? departmentId,
  }));

  const filteredCourses = courses.filter((course) => {
    const matchesSearch =
      course.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      course.title.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesLevel = levelFilter === "all" || course.level === levelFilter;
    const matchesDepartment =
      departmentFilter === "all" || course.department === departmentFilter;
    return matchesSearch && matchesLevel && matchesDepartment;
  });

  // Recommend courses from user's department
  const recommendedCourses = filteredCourses.filter(
    (c) => c.department === user?.department && c.level === user?.level,
  );
  const otherCourses = filteredCourses.filter(
    (c) => !(c.department === user?.department && c.level === user?.level),
  );

  return (
    <div className="min-h-screen bg-zinc-950 pb-24">
      <div className="max-w-screen-sm mx-auto">
        {/* Header */}
        <div className="p-6 pb-4">
          <h1 className="text-2xl font-bold text-white mb-6">
            Past Questions Library
          </h1>

          {/* Search */}
          <div className="relative mb-4">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500" />
            <Input
              placeholder="Search courses..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-11 h-12 bg-zinc-900 border-zinc-800 text-white placeholder:text-zinc-600 rounded-sm"
            />
          </div>

          {/* Filters */}
          <div className="flex gap-3">
            <Select value={levelFilter} onValueChange={setLevelFilter}>
              <SelectTrigger className="flex-1 h-10 bg-zinc-900 border-zinc-800 text-white rounded-sm">
                <div className="flex items-center gap-2">
                  <Filter className="w-4 h-4" />
                  <SelectValue placeholder="Level" />
                </div>
              </SelectTrigger>
              <SelectContent className="bg-zinc-900 border-zinc-800">
                <SelectItem
                  value="all"
                  className="text-white focus:bg-zinc-800 focus:text-white h-10"
                >
                  All Levels
                </SelectItem>
                {levels.map((level) => (
                  <SelectItem
                    key={level}
                    value={level}
                    className="text-white focus:bg-zinc-800 focus:text-white h-10"
                  >
                    {level} Level
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={departmentFilter}
              onValueChange={setDepartmentFilter}
            >
              <SelectTrigger className="flex-1 h-10 bg-zinc-900 border-zinc-800 text-white rounded-sm">
                <div className="flex items-center gap-2">
                  <Filter className="w-4 h-4" />
                  <SelectValue placeholder="Department" />
                </div>
              </SelectTrigger>
              <SelectContent className="bg-zinc-900 border-zinc-800">
                <SelectItem
                  value="all"
                  className="text-white focus:bg-zinc-800 focus:text-white h-10"
                >
                  All Departments
                </SelectItem>
                {departmentOptions.map((dept) => (
                  <SelectItem
                    key={dept.id}
                    value={dept.id}
                    className="text-white focus:bg-zinc-800 focus:text-white h-10"
                  >
                    {dept.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Recommended Courses */}
        {loadingCourses ? (
          <div className="px-6 mb-6">
            <div className="space-y-3">
              {[...Array(3)].map((_, i) => (
                <div
                  key={i}
                  className="bg-zinc-900 border-zinc-800 p-4 rounded-sm animate-pulse"
                >
                  <div className="h-4 bg-zinc-800 rounded mb-2"></div>
                  <div className="h-3 bg-zinc-800 rounded w-3/4"></div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          recommendedCourses.length > 0 && (
            <div className="px-6 mb-6">
              <h2 className="text-sm font-semibold text-emerald-400 mb-3 uppercase tracking-wide">
                Recommended for You
              </h2>
              <div className="space-y-3">
                {recommendedCourses.map((course) => (
                  <CourseCard
                    key={course.id}
                    course={course}
                    isDownloaded={downloadedCourses.includes(course.id)}
                    onDownload={() => toggleDownload(course.id)}
                    onClick={() => navigate(`/course/${course.id}`)}
                  />
                ))}
              </div>
            </div>
          )
        )}

        {/* All Courses */}
        {loadingCourses ? (
          <div className="px-6 mb-6">
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <div
                  key={i}
                  className="bg-zinc-900 border-zinc-800 p-4 rounded-sm animate-pulse"
                >
                  <div className="h-4 bg-zinc-800 rounded mb-2"></div>
                  <div className="h-3 bg-zinc-800 rounded w-3/4"></div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          otherCourses.length > 0 && (
            <div className="px-6 mb-6">
              <h2 className="text-sm font-semibold text-zinc-400 mb-3 uppercase tracking-wide">
                All Courses
              </h2>
              <div className="space-y-3">
                {otherCourses.map((course) => (
                  <CourseCard
                    key={course.id}
                    course={course}
                    isDownloaded={downloadedCourses.includes(course.id)}
                    onDownload={() => toggleDownload(course.id)}
                    onClick={() => navigate(`/course/${course.id}`)}
                  />
                ))}
              </div>
            </div>
          )
        )}

        {/* Empty State */}
        {!loadingCourses && filteredCourses.length === 0 && (
          <div className="px-6 text-center py-12">
            <div className="w-20 h-20 bg-zinc-900 rounded-full flex items-center justify-center mx-auto mb-4">
              <BookOpen className="w-10 h-10 text-zinc-700" />
            </div>
            <h3 className="text-lg font-semibold text-white mb-2">
              No courses found
            </h3>
            <p className="text-zinc-400 text-sm">
              Try adjusting your filters or search query
            </p>
          </div>
        )}
      </div>

      <BottomNav />
    </div>
  );
}

interface CourseCardProps {
  course: {
    id: string;
    code: string;
    title: string;
    department: string;
    level: string;
    years: string[];
  };
  isDownloaded: boolean;
  onDownload: () => void;
  onClick: () => void;
}

function CourseCard({
  course,
  isDownloaded,
  onDownload,
  onClick,
}: CourseCardProps) {
  return (
    <Card className="bg-zinc-900 border-zinc-800 p-4 hover:border-zinc-700 transition-colors">
      <div className="flex items-start gap-3">
        <div className="flex-1 cursor-pointer" onClick={onClick}>
          <div className="flex items-start justify-between mb-2">
            <div>
              <h3 className="font-semibold text-white mb-1">{course.code}</h3>
              <p className="text-zinc-400 text-sm">{course.title}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 mb-3">
            <Badge
              variant="secondary"
              className="bg-zinc-800 text-zinc-300 border-0 text-xs"
            >
              {course.level} Level
            </Badge>
            <Badge
              variant="secondary"
              className="bg-zinc-800 text-zinc-300 border-0 text-xs"
            >
              {course.years.length} years
            </Badge>
          </div>
        </div>
        <Button
          size="sm"
          variant={isDownloaded ? "default" : "outline"}
          className={`shrink-0 ${
            isDownloaded
              ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/30"
              : "bg-transparent border-zinc-700 text-zinc-400 hover:bg-zinc-800 hover:text-white"
          } rounded-sm`}
          onClick={(e) => {
            e.stopPropagation();
            onDownload();
          }}
        >
          {isDownloaded ? (
            <Check className="w-4 h-4" />
          ) : (
            <Download className="w-4 h-4" />
          )}
        </Button>
      </div>
    </Card>
  );
}
