import React, { useEffect } from "react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { useApp } from "../context/AppContext";
import { BottomNav } from "../components/BottomNav";
import { Bookmark, Download, FileText, Trash2, CloudOff } from "lucide-react";
import { Card } from "../components/ui/card";
import { Button } from "../components/ui/button";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "../components/ui/tabs";
import { Badge } from "../components/ui/badge";

export function Saved() {
  const {
    savedQuestions,
    downloadedCourses,
    courses,
    toggleDownload,
    isAuthenticated,
    user,
  } = useApp();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isAuthenticated) {
      navigate("/login");
    } else if (user?.role === "admin") {
      navigate("/admin");
    }
  }, [isAuthenticated, user, navigate]);

  useEffect(() => {
    if (!isAuthenticated) {
      navigate("/login");
    }
  }, [isAuthenticated, navigate]);
  const [activeTab, setActiveTab] = useState("bookmarks");

  const downloadedCoursesList = downloadedCourses
    .map((id) => courses.find((c) => c.id === id))
    .filter(Boolean);

  return (
    <div className="min-h-screen bg-zinc-950 pb-24">
      <div className="max-w-screen-sm mx-auto">
        {/* Header */}
        <div className="p-6 pb-4">
          <h1 className="text-2xl font-bold text-white mb-6">
            Saved & Offline
          </h1>

          <Tabs
            value={activeTab}
            onValueChange={setActiveTab}
            className="w-full"
          >
            <TabsList className="grid w-full h-full grid-cols-2 bg-zinc-900 p-1 rounded-sm">
              <TabsTrigger
                value="bookmarks"
                className="rounded-sm data-[state=active]:bg-emerald-500 p-2 data-[state=active]:text-white"
              >
                <Bookmark className="w-4 h-4 mr-2" />
                Bookmarks
              </TabsTrigger>
              <TabsTrigger
                value="downloads"
                className="rounded-sm data-[state=active]:bg-emerald-500 data-[state=active]:text-white"
              >
                <Download className="w-4 h-4 mr-2" />
                Downloads
              </TabsTrigger>
            </TabsList>

            <TabsContent value="bookmarks" className="mt-6">
              {savedQuestions.length === 0 ? (
                <div className="text-center py-16">
                  <div className="w-20 h-20 bg-zinc-900 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Bookmark className="w-10 h-10 text-zinc-700" />
                  </div>
                  <h3 className="text-lg font-semibold text-white mb-2">
                    No Bookmarks Yet
                  </h3>
                  <p className="text-zinc-400 text-sm mb-6">
                    Bookmark questions during CBT practice to review them later
                  </p>
                  <Button
                    onClick={() => navigate("/library")}
                    className="bg-emerald-500 hover:bg-emerald-600 text-white rounded-sm"
                  >
                    Start Practicing
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-zinc-400 text-sm mb-4">
                    {savedQuestions.length} bookmarked questions
                  </p>
                  {savedQuestions.slice(0, 5).map((qId, index) => (
                    <Card key={qId} className="bg-zinc-900 border-zinc-800 p-4">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <h3 className="font-medium text-white mb-2">
                            Question {index + 1}
                          </h3>
                          <p className="text-zinc-400 text-sm mb-3 line-clamp-2">
                            Which of the following best describes the concept
                            taught in this topic?
                          </p>
                          <Badge className="bg-emerald-500/20 text-emerald-400 border-0 text-xs">
                            CSC 201
                          </Badge>
                        </div>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-zinc-400 hover:text-red-400"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="downloads" className="mt-6">
              {downloadedCoursesList.length === 0 ? (
                <div className="text-center py-16">
                  <div className="w-20 h-20 bg-zinc-900 rounded-full flex items-center justify-center mx-auto mb-4">
                    <CloudOff className="w-10 h-10 text-zinc-700" />
                  </div>
                  <h3 className="text-lg font-semibold text-white mb-2">
                    No Downloads Yet
                  </h3>
                  <p className="text-zinc-400 text-sm mb-6">
                    Download courses to access them offline anytime
                  </p>
                  <Button
                    onClick={() => navigate("/library")}
                    className="bg-emerald-500 hover:bg-emerald-600 text-white rounded-sm"
                  >
                    Browse Library
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between mb-4">
                    <p className="text-zinc-400 text-sm">
                      {downloadedCoursesList.length} downloaded courses
                    </p>
                    <div className="flex items-center gap-1.5 text-emerald-400 text-xs">
                      <div className="w-2 h-2 rounded-full bg-emerald-400" />
                      Available Offline
                    </div>
                  </div>
                  {downloadedCoursesList.map((course) => {
                    if (!course) return null;
                    return (
                      <Card
                        key={course.id}
                        className="bg-zinc-900 border-zinc-800 p-4"
                      >
                        <div className="flex items-start gap-3">
                          <div className="w-12 h-12 rounded-sm bg-emerald-500/10 flex items-center justify-center shrink-0">
                            <FileText className="w-6 h-6 text-emerald-400" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <h3 className="font-semibold text-white mb-1">
                              {course.code}
                            </h3>
                            <p className="text-zinc-400 text-sm mb-2 truncate">
                              {course.title}
                            </p>
                            <div className="flex items-center gap-2">
                              <Badge className="bg-zinc-800 text-zinc-300 border-0 text-xs">
                                {course.years.length} sessions
                              </Badge>
                              <span className="text-zinc-500 text-xs">
                                8.4 MB
                              </span>
                            </div>
                          </div>
                          <div className="flex flex-col gap-2">
                            <Button
                              size="sm"
                              onClick={() => navigate(`/course/${course.id}`)}
                              className="bg-emerald-500 hover:bg-emerald-600 text-white text-xs h-8 px-3"
                            >
                              Open
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => toggleDownload(course.id)}
                              className="text-red-400 hover:text-red-300 hover:bg-red-500/10 text-xs h-8 px-3"
                            >
                              Remove
                            </Button>
                          </div>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </div>
      </div>

      <BottomNav />
    </div>
  );
}
