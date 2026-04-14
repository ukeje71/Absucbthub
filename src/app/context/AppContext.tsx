import React, { createContext, useContext, useState, useEffect } from "react";

export interface User {
  id: string;
  name: string;
  email: string;
  department: string;
  level: string;
  role: "student" | "admin" | "lecturer";
}

export interface Course {
  id: string;
  code: string;
  title: string;
  department: string;
  level: string;
  years: string[];
}

export interface Question {
  id: string;
  courseId: string;
  year: string;
  questionNumber: number;
  question: string;
  options: string[];
  correctAnswer: number;
  explanation?: string;
}

export interface CBTSession {
  id: string;
  courseId: string;
  courseTitle: string;
  year: string;
  startTime: number;
  endTime?: number;
  answers: Record<number, number>;
  bookmarked: number[];
  currentQuestion: number;
  totalQuestions: number;
  score?: number;
}

export interface StudyProgress {
  courseId: string;
  attemptCount: number;
  bestScore: number;
  lastAttempt: number;
  weakTopics: string[];
}

export interface UploadedMaterial {
  id: string;
  courseId: string;
  courseTitle: string;
  year: string;
  uploadedBy: string;
  uploadedAt: number;
  questionCount: number;
  fileName: string;
}

export interface LeaderboardEntry {
  id: string;
  userId: string;
  userName: string;
  department: string;
  level: string;
  totalScore: number;
  totalTests: number;
  averageScore: number;
  rank: number;
}

interface AppContextType {
  user: User | null;
  isAuthenticated: boolean;
  hasSeenOnboarding: boolean;
  login: (
    email: string,
    password: string,
    department?: string,
    level?: string,
    role?: "student" | "admin" | "lecturer"
  ) => Promise<void>;
  signup: (
    name: string,
    email: string,
    password: string,
    department: string,
    level: string,
    role: "student" | "admin" | "lecturer"
  ) => Promise<void>;
  logout: () => void;
  completeOnboarding: () => void;
  courses: Course[];
  sessions: CBTSession[];
  progress: Record<string, StudyProgress>;
  savedQuestions: string[];
  downloadedCourses: string[];
  isDarkMode: boolean;
  toggleDarkMode: () => void;
  createCBTSession: (courseId: string, year: string) => string;
  updateCBTSession: (sessionId: string, updates: Partial<CBTSession>) => void;
  completeCBTSession: (sessionId: string, score: number) => void;
  toggleBookmark: (questionId: string) => void;
  toggleDownload: (courseId: string) => void;
  uploadedMaterials: UploadedMaterial[];
  uploadMaterial: (courseId: string, year: string, file: File) => Promise<void>;
  leaderboard: LeaderboardEntry[];
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error("useApp must be used within AppProvider");
  return context;
};

// Mock data
const MOCK_COURSES: Course[] = [
  {
    id: "1",
    code: "AMS 101",
    title: "Principles of Management",
    department: "Management",
    level: "100",
    years: ["2023", "2022", "2021", "2020"],
  },
  {
    id: "2",
    code: "AMS 103",
    title: "Intro to Computing",
    department: "Computer Science",
    level: "100",
    years: ["2023", "2022", "2021"],
  },
  {
    id: "3",
    code: "ACC 113",
    title: "Statistics For Accounting I",
    department: "Accounting",
    level: "100",
    years: ["2023", "2022", "2021"],
  },
  {
    id: "4",
    code: "ECO 101",
    title: "Principles Of Economics",
    department: "Accounting",
    level: "100",
    years: ["2023", "2022", "2021"],
  },
  {
    id: "5",
    code: "ACC 101",
    title: "Intro to Financial Accounting I",
    department: "Accounting",
    level: "100",
    years: ["2023", "2022", "2021"],
  },
  {
    id: "6",
    code: "ACC 103",
    title: "Coperate Communication",
    department: "Accounting",
    level: "100",
    years: ["2023", "2022", "2021"],
  },
  {
    id: "7",
    code: "FIN 101",
    title: "Intro to Financial Banking ",
    department: "Banking and Finance",
    level: "200",
    years: ["2023", "2022", "2021"],
  },
  {
    id: "8",
    code: "MGT 101",
    title: "Dimensions of Marketing",
    department: "Marketing",
    level: "100",
    years: ["2023", "2022"],
  },

];

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<User | null>(null);
  const [hasSeenOnboarding, setHasSeenOnboarding] = useState(false);
  const [sessions, setSessions] = useState<CBTSession[]>([]);
  const [progress, setProgress] = useState<Record<string, StudyProgress>>({});
  const [savedQuestions, setSavedQuestions] = useState<string[]>([]);
  const [downloadedCourses, setDownloadedCourses] = useState<string[]>([]);
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [uploadedMaterials, setUploadedMaterials] = useState<
    UploadedMaterial[]
  >([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);

  // Load from localStorage on mount
  useEffect(() => {
    const storedUser = localStorage.getItem("absu_user");
    const storedOnboarding = localStorage.getItem("absu_onboarding");
    const storedSessions = localStorage.getItem("absu_sessions");
    const storedProgress = localStorage.getItem("absu_progress");
    const storedSaved = localStorage.getItem("absu_saved");
    const storedDownloaded = localStorage.getItem("absu_downloaded");
    const storedDarkMode = localStorage.getItem("absu_darkMode");
    const storedMaterials = localStorage.getItem("absu_materials");

    if (storedUser) setUser(JSON.parse(storedUser));
    if (storedOnboarding) setHasSeenOnboarding(JSON.parse(storedOnboarding));
    if (storedSessions) setSessions(JSON.parse(storedSessions));
    if (storedProgress) setProgress(JSON.parse(storedProgress));
    if (storedSaved) setSavedQuestions(JSON.parse(storedSaved));
    if (storedDownloaded) setDownloadedCourses(JSON.parse(storedDownloaded));
    if (storedDarkMode) setIsDarkMode(JSON.parse(storedDarkMode));
    if (storedMaterials) setUploadedMaterials(JSON.parse(storedMaterials));
  }, []);

  // Apply dark mode class to document
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [isDarkMode]);

  const login = async (
    email: string,
    password: string,
    department?: string,
    level?: string,
    role: "student" | "admin" | "lecturer" = "student"
  ) => {
    // Mock authentication
    await new Promise((resolve) => setTimeout(resolve, 500));
    const newUser: User = {
      id: Math.random().toString(36).substr(2, 9),
      name: email.split("@")[0],
      email,
      department: department || "Accounting",
      level: level || "100",
      role,
    };
    setUser(newUser);
    localStorage.setItem("absu_user", JSON.stringify(newUser));
  };

  const signup = async (
    name: string,
    email: string,
    password: string,
    department: string,
    level: string,
    role: "student" | "admin" | "lecturer" = "student"
  ) => {
    await new Promise((resolve) => setTimeout(resolve, 500));
    const newUser: User = {
      id: Math.random().toString(36).substr(2, 9),
      name,
      email,
      department,
      level,
      role,
    };
    setUser(newUser);
    localStorage.setItem("absu_user", JSON.stringify(newUser));
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem("absu_user");
  };

  const completeOnboarding = () => {
    setHasSeenOnboarding(true);
    localStorage.setItem("absu_onboarding", JSON.stringify(true));
  };

  const createCBTSession = (courseId: string, year: string): string => {
    const course = MOCK_COURSES.find((c) => c.id === courseId);
    const sessionId = Math.random().toString(36).substr(2, 9);
    const newSession: CBTSession = {
      id: sessionId,
      courseId,
      courseTitle: course?.title || "",
      year,
      startTime: Date.now(),
      answers: {},
      bookmarked: [],
      currentQuestion: 0,
      totalQuestions: 50,
    };
    const updated = [...sessions, newSession];
    setSessions(updated);
    localStorage.setItem("absu_sessions", JSON.stringify(updated));
    return sessionId;
  };

  const updateCBTSession = (
    sessionId: string,
    updates: Partial<CBTSession>
  ) => {
    const updated = sessions.map((s) =>
      s.id === sessionId ? { ...s, ...updates } : s
    );
    setSessions(updated);
    localStorage.setItem("absu_sessions", JSON.stringify(updated));
  };

  const completeCBTSession = (sessionId: string, score: number) => {
    const session = sessions.find((s) => s.id === sessionId);
    if (!session) return;

    const updated = sessions.map((s) =>
      s.id === sessionId ? { ...s, endTime: Date.now(), score } : s
    );
    setSessions(updated);
    localStorage.setItem("absu_sessions", JSON.stringify(updated));

    // Update progress
    const courseProgress = progress[session.courseId] || {
      courseId: session.courseId,
      attemptCount: 0,
      bestScore: 0,
      lastAttempt: 0,
      weakTopics: [],
    };
    const updatedProgress = {
      ...progress,
      [session.courseId]: {
        ...courseProgress,
        attemptCount: courseProgress.attemptCount + 1,
        bestScore: Math.max(courseProgress.bestScore, score),
        lastAttempt: Date.now(),
      },
    };
    setProgress(updatedProgress);
    localStorage.setItem("absu_progress", JSON.stringify(updatedProgress));
  };

  const toggleBookmark = (questionId: string) => {
    const updated = savedQuestions.includes(questionId)
      ? savedQuestions.filter((id) => id !== questionId)
      : [...savedQuestions, questionId];
    setSavedQuestions(updated);
    localStorage.setItem("absu_saved", JSON.stringify(updated));
  };

  const toggleDownload = (courseId: string) => {
    const updated = downloadedCourses.includes(courseId)
      ? downloadedCourses.filter((id) => id !== courseId)
      : [...downloadedCourses, courseId];
    setDownloadedCourses(updated);
    localStorage.setItem("absu_downloaded", JSON.stringify(updated));
  };

  const toggleDarkMode = () => {
    const newMode = !isDarkMode;
    setIsDarkMode(newMode);
    localStorage.setItem("absu_darkMode", JSON.stringify(newMode));
  };

  const uploadMaterial = async (courseId: string, year: string, file: File) => {
    await new Promise((resolve) => setTimeout(resolve, 500));
    const course = MOCK_COURSES.find((c) => c.id === courseId);
    const newMaterial: UploadedMaterial = {
      id: Math.random().toString(36).substr(2, 9),
      courseId,
      courseTitle: course?.title || "",
      year,
      uploadedBy: user?.name || "",
      uploadedAt: Date.now(),
      questionCount: Math.floor(Math.random() * 30) + 20,
      fileName: file.name,
    };
    const updated = [...uploadedMaterials, newMaterial];
    setUploadedMaterials(updated);
    localStorage.setItem("absu_materials", JSON.stringify(updated));
  };

  // Update leaderboard when sessions change
  useEffect(() => {
    const completedSessions = sessions.filter(
      (s) => s.endTime && s.score !== undefined
    );
    const userStats: Record<
      string,
      { totalScore: number; testCount: number; user: User }
    > = {};

    // Generate mock leaderboard data
    const mockUsers: User[] = [
      {
        id: "1",
        name: "Chioma Okafor",
        email: "chioma@absu.edu",
        department: "Computer Science",
        level: "300",
        role: "student",
      },
      {
        id: "2",
        name: "Emeka Nwankwo",
        email: "emeka@absu.edu",
        department: "Computer Science",
        level: "400",
        role: "student",
      },
      {
        id: "3",
        name: "Blessing Eze",
        email: "blessing@absu.edu",
        department: "Mathematics",
        level: "300",
        role: "student",
      },
      {
        id: "4",
        name: "Chukwudi Obi",
        email: "chukwudi@absu.edu",
        department: "Engineering",
        level: "200",
        role: "student",
      },
      {
        id: "5",
        name: "Adaeze Okoro",
        email: "adaeze@absu.edu",
        department: "Physics",
        level: "400",
        role: "student",
      },
    ];

    // Add current user if exists
    if (user && user.role === "student") {
      const currentUserSessions = completedSessions;
      const totalScore = currentUserSessions.reduce(
        (sum, s) => sum + (s.score || 0),
        0
      );
      const testCount = currentUserSessions.length;
      userStats[user.id] = { totalScore, testCount, user };
    }

    // Add mock users with random scores
    mockUsers.forEach((mockUser, idx) => {
      if (user && mockUser.id === user.id) return;
      const testCount = Math.floor(Math.random() * 20) + 5;
      const avgScore = 60 + Math.random() * 35;
      userStats[mockUser.id] = {
        totalScore: avgScore * testCount,
        testCount,
        user: mockUser,
      };
    });

    const leaderboardData: LeaderboardEntry[] = Object.entries(userStats)
      .map(([userId, stats]) => ({
        id: userId,
        userId,
        userName: stats.user.name,
        department: stats.user.department,
        level: stats.user.level,
        totalScore: Math.round(stats.totalScore),
        totalTests: stats.testCount,
        averageScore:
          stats.testCount > 0
            ? Math.round(stats.totalScore / stats.testCount)
            : 0,
        rank: 0,
      }))
      .sort((a, b) => b.averageScore - a.averageScore)
      .map((entry, idx) => ({ ...entry, rank: idx + 1 }));

    setLeaderboard(leaderboardData);
  }, [sessions, user]);

  return (
    <AppContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        hasSeenOnboarding,
        login,
        signup,
        logout,
        completeOnboarding,
        courses: MOCK_COURSES,
        sessions,
        progress,
        savedQuestions,
        downloadedCourses,
        isDarkMode,
        toggleDarkMode,
        createCBTSession,
        updateCBTSession,
        completeCBTSession,
        toggleBookmark,
        toggleDownload,
        uploadedMaterials,
        uploadMaterial,
        leaderboard,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};