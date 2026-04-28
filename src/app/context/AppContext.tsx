import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
} from "react";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  User as FirebaseUser,
} from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";

import { auth, db } from "../../lib/firebase";
import {
  saveQuestionSetToFirestore,
  fetchQuestionSetFromFirestore,
  StoredQuestion,
} from "../../lib/questionStorage";

// ====================== INTERFACES ======================
export interface User {
  id: string;
  name: string;
  email: string;
  department: string;
  level: string;
  role: "student" | "admin";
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
  category?: string;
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
  loading: boolean;
  hasSeenOnboarding: boolean;

  login: (email: string, password: string) => Promise<void>;
  signup: (
    name: string,
    email: string,
    password: string,
    department: string,
    level: string,
    role?: "student" | "admin",
  ) => Promise<void>;
  logout: () => Promise<void>;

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
  saveQuestionSet: (
    courseId: string,
    year: string,
    questions: {
      questionNumber: number;
      question: string;
      options: string[];
      correctAnswer: number;
      explanation: string;
      category?: string;
    }[],
  ) => Promise<void>;
  fetchQuestionSet: (
    courseId: string,
    year: string,
  ) => Promise<StoredQuestion[]>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error("useApp must be used within AppProvider");
  return context;
};

// Mock Courses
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
    level: "300",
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

export const AppProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasSeenOnboarding, setHasSeenOnboarding] = useState(false);

  const [sessions, setSessions] = useState<CBTSession[]>([]);
  const [progress, setProgress] = useState<Record<string, StudyProgress>>({});
  const [savedQuestions, setSavedQuestions] = useState<string[]>([]);
  const [downloadedCourses, setDownloadedCourses] = useState<string[]>([]);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [uploadedMaterials, setUploadedMaterials] = useState<
    UploadedMaterial[]
  >([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);

  // Load data from localStorage
  useEffect(() => {
    const storedOnboarding = localStorage.getItem("absu_onboarding");
    const storedSessions = localStorage.getItem("absu_sessions");
    const storedProgress = localStorage.getItem("absu_progress");
    const storedSaved = localStorage.getItem("absu_saved");
    const storedDownloaded = localStorage.getItem("absu_downloaded");
    const storedDarkMode = localStorage.getItem("absu_darkMode");
    const storedMaterials = localStorage.getItem("absu_materials");

    if (storedOnboarding) setHasSeenOnboarding(JSON.parse(storedOnboarding));
    if (storedSessions) setSessions(JSON.parse(storedSessions));
    if (storedProgress) setProgress(JSON.parse(storedProgress));
    if (storedSaved) setSavedQuestions(JSON.parse(storedSaved));
    if (storedDownloaded) setDownloadedCourses(JSON.parse(storedDownloaded));
    if (storedMaterials) setUploadedMaterials(JSON.parse(storedMaterials));

    // Handle theme preference
    if (storedDarkMode !== null) {
      setIsDarkMode(JSON.parse(storedDarkMode));
    } else {
      // Check system preference on first load
      const prefersDark = window.matchMedia(
        "(prefers-color-scheme: dark)",
      ).matches;
      setIsDarkMode(prefersDark);
    }
  }, []);

  // Firebase Auth Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(
      auth,
      async (firebaseUser: FirebaseUser | null) => {
        if (firebaseUser) {
          try {
            const userDocRef = doc(db, "users", firebaseUser.uid);
            const userDoc = await getDoc(userDocRef);

            if (userDoc.exists()) {
              const profile = userDoc.data();
              const isAdmin = firebaseUser.email === "ukejeisaac71@gmail.com";
              setUser({
                id: firebaseUser.uid,
                name: profile.name || firebaseUser.displayName || "",
                email: firebaseUser.email || "",
                department: profile.department || "Computer Science",
                level: profile.level || "200",
                role: isAdmin ? "admin" : "student",
              });
            } else {
              const isAdmin = firebaseUser.email === "ukejeisaac71@gmail.com";
              setUser({
                id: firebaseUser.uid,
                name:
                  firebaseUser.displayName ||
                  firebaseUser.email?.split("@")[0] ||
                  "User",
                email: firebaseUser.email || "",
                department: "Computer Science",
                level: "200",
                role: isAdmin ? "admin" : "student",
              });
            }
          } catch (err) {
            console.error("Error fetching user profile:", err);
            setUser(null);
          }
        } else {
          setUser(null);
        }
        setLoading(false);
      },
    );

    return () => unsubscribe();
  }, []);

  // Theme management
  useEffect(() => {
    const root = document.documentElement;
    if (isDarkMode) {
      root.setAttribute("data-theme", "dark");
      root.classList.add("dark");
    } else {
      root.setAttribute("data-theme", "light");
      root.classList.remove("dark");
    }
  }, [isDarkMode]);

  // ====================== AUTH FUNCTIONS ======================
  const signup = async (
    name: string,
    email: string,
    password: string,
    department: string,
    level: string,
    role: "student" | "admin" = "student",
  ) => {
    const userCredential = await createUserWithEmailAndPassword(
      auth,
      email,
      password,
    );
    const firebaseUser = userCredential.user;

    await setDoc(doc(db, "users", firebaseUser.uid), {
      name,
      email,
      department,
      level,
      role,
      createdAt: Date.now(),
    });
  };

  const login = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email, password);
  };

  const logout = async () => {
    await signOut(auth);
    setUser(null);
  };

  const completeOnboarding = () => {
    setHasSeenOnboarding(true);
    localStorage.setItem("absu_onboarding", JSON.stringify(true));
  };

  // ====================== CBT & OTHER FUNCTIONS ======================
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
    updates: Partial<CBTSession>,
  ) => {
    const updated = sessions.map((s) =>
      s.id === sessionId ? { ...s, ...updates } : s,
    );
    setSessions(updated);
    localStorage.setItem("absu_sessions", JSON.stringify(updated));
  };

  const completeCBTSession = (sessionId: string, score: number) => {
    const session = sessions.find((s) => s.id === sessionId);
    if (!session) return;

    const updatedSessions = sessions.map((s) =>
      s.id === sessionId ? { ...s, endTime: Date.now(), score } : s,
    );
    setSessions(updatedSessions);
    localStorage.setItem("absu_sessions", JSON.stringify(updatedSessions));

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
  const saveQuestionSet = async (
    courseId: string,
    year: string,
    questions: {
      questionNumber: number;
      question: string;
      options: string[];
      correctAnswer: number;
      explanation: string;
      category?: string;
    }[],
  ) => {
    if (!user) {
      throw new Error("You must be signed in to save questions");
    }

    await saveQuestionSetToFirestore(courseId, year, questions, user.name);
  };

  const fetchQuestionSet = async (courseId: string, year: string) => {
    return await fetchQuestionSetFromFirestore(courseId, year);
  };
  const uploadMaterial = async (courseId: string, year: string, file: File) => {
    // Simulate upload delay
    await new Promise((resolve) => setTimeout(resolve, 800));

    const course = MOCK_COURSES.find((c) => c.id === courseId);
    const newMaterial: UploadedMaterial = {
      id: Math.random().toString(36).substr(2, 9),
      courseId,
      courseTitle: course?.title || "",
      year,
      uploadedBy: user?.name || "Unknown",
      uploadedAt: Date.now(),
      questionCount: Math.floor(Math.random() * 30) + 20,
      fileName: file.name,
    };

    const updated = [...uploadedMaterials, newMaterial];
    setUploadedMaterials(updated);
    localStorage.setItem("absu_materials", JSON.stringify(updated));
  };

  // Leaderboard (mock + real)
  useEffect(() => {
    const completedSessions = sessions.filter(
      (s) => s.endTime && s.score !== undefined,
    );
    const userStats: Record<string, any> = {};

    // Current user stats
    if (user) {
      const totalScore = completedSessions.reduce(
        (sum, s) => sum + (s.score || 0),
        0,
      );
      const testCount = completedSessions.length;
      userStats[user.id] = { totalScore, testCount, user };
    }

    // Mock other users
    const mockUsers: User[] = [
      {
        id: "m1",
        name: "Chioma Okafor",
        email: "chioma@absu.edu",
        department: "Computer Science",
        level: "300",
        role: "student",
      },
      {
        id: "m2",
        name: "Emeka Nwankwo",
        email: "emeka@absu.edu",
        department: "Computer Science",
        level: "400",
        role: "student",
      },
      {
        id: "m3",
        name: "Blessing Eze",
        email: "blessing@absu.edu",
        department: "Mathematics",
        level: "300",
        role: "student",
      },
    ];

    mockUsers.forEach((mockUser) => {
      if (user && mockUser.id === user.id) return;
      const testCount = Math.floor(Math.random() * 15) + 5;
      const totalScore = Math.floor((60 + Math.random() * 35) * testCount);
      userStats[mockUser.id] = { totalScore, testCount, user: mockUser };
    });

    const leaderboardData: LeaderboardEntry[] = Object.entries(userStats)
      .map(([id, stats]) => ({
        id,
        userId: id,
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

  const value: AppContextType = {
    user,
    isAuthenticated: !!user,
    loading,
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
    saveQuestionSet,
    fetchQuestionSet,
    leaderboard,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};
