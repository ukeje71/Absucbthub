import React, { createContext, useContext, useState, useEffect } from 'react';

export interface User {
  id: string;
  name: string;
  email: string;
  department: string;
  level: string;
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

interface AppContextType {
  user: User | null;
  isAuthenticated: boolean;
  hasSeenOnboarding: boolean;
  login: (email: string, password: string, department?: string, level?: string) => Promise<void>;
  signup: (name: string, email: string, password: string, department: string, level: string) => Promise<void>;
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
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within AppProvider');
  return context;
};

// Mock data
const MOCK_COURSES: Course[] = [
  { id: '1', code: 'CSC 201', title: 'Computer Programming I', department: 'Computer Science', level: '200', years: ['2023', '2022', '2021', '2020'] },
  { id: '2', code: 'MTH 201', title: 'Mathematical Methods I', department: 'Mathematics', level: '200', years: ['2023', '2022', '2021'] },
  { id: '3', code: 'PHY 201', title: 'General Physics I', department: 'Physics', level: '200', years: ['2023', '2022', '2021'] },
  { id: '4', code: 'CHM 201', title: 'Organic Chemistry I', department: 'Chemistry', level: '200', years: ['2023', '2022', '2021'] },
  { id: '5', code: 'CSC 301', title: 'Data Structures', department: 'Computer Science', level: '300', years: ['2023', '2022', '2021'] },
  { id: '6', code: 'CSC 302', title: 'Database Management', department: 'Computer Science', level: '300', years: ['2023', '2022', '2021'] },
  { id: '7', code: 'BIO 201', title: 'Cell Biology', department: 'Biology', level: '200', years: ['2023', '2022', '2021'] },
  { id: '8', code: 'ENG 201', title: 'Engineering Mathematics', department: 'Engineering', level: '200', years: ['2023', '2022'] },
];

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [hasSeenOnboarding, setHasSeenOnboarding] = useState(false);
  const [sessions, setSessions] = useState<CBTSession[]>([]);
  const [progress, setProgress] = useState<Record<string, StudyProgress>>({});
  const [savedQuestions, setSavedQuestions] = useState<string[]>([]);
  const [downloadedCourses, setDownloadedCourses] = useState<string[]>([]);
  const [isDarkMode, setIsDarkMode] = useState(true);

  // Load from localStorage on mount
  useEffect(() => {
    const storedUser = localStorage.getItem('absu_user');
    const storedOnboarding = localStorage.getItem('absu_onboarding');
    const storedSessions = localStorage.getItem('absu_sessions');
    const storedProgress = localStorage.getItem('absu_progress');
    const storedSaved = localStorage.getItem('absu_saved');
    const storedDownloaded = localStorage.getItem('absu_downloaded');
    const storedDarkMode = localStorage.getItem('absu_darkMode');

    if (storedUser) setUser(JSON.parse(storedUser));
    if (storedOnboarding) setHasSeenOnboarding(JSON.parse(storedOnboarding));
    if (storedSessions) setSessions(JSON.parse(storedSessions));
    if (storedProgress) setProgress(JSON.parse(storedProgress));
    if (storedSaved) setSavedQuestions(JSON.parse(storedSaved));
    if (storedDownloaded) setDownloadedCourses(JSON.parse(storedDownloaded));
    if (storedDarkMode) setIsDarkMode(JSON.parse(storedDarkMode));
  }, []);

  // Apply dark mode class to document
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  const login = async (email: string, password: string, department?: string, level?: string) => {
    // Mock authentication
    await new Promise(resolve => setTimeout(resolve, 500));
    const newUser: User = {
      id: Math.random().toString(36).substr(2, 9),
      name: email.split('@')[0],
      email,
      department: department || 'Computer Science',
      level: level || '200',
    };
    setUser(newUser);
    localStorage.setItem('absu_user', JSON.stringify(newUser));
  };

  const signup = async (name: string, email: string, password: string, department: string, level: string) => {
    await new Promise(resolve => setTimeout(resolve, 500));
    const newUser: User = { id: Math.random().toString(36).substr(2, 9), name, email, department, level };
    setUser(newUser);
    localStorage.setItem('absu_user', JSON.stringify(newUser));
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem('absu_user');
  };

  const completeOnboarding = () => {
    setHasSeenOnboarding(true);
    localStorage.setItem('absu_onboarding', JSON.stringify(true));
  };

  const createCBTSession = (courseId: string, year: string): string => {
    const course = MOCK_COURSES.find(c => c.id === courseId);
    const sessionId = Math.random().toString(36).substr(2, 9);
    const newSession: CBTSession = {
      id: sessionId,
      courseId,
      courseTitle: course?.title || '',
      year,
      startTime: Date.now(),
      answers: {},
      bookmarked: [],
      currentQuestion: 0,
      totalQuestions: 50,
    };
    const updated = [...sessions, newSession];
    setSessions(updated);
    localStorage.setItem('absu_sessions', JSON.stringify(updated));
    return sessionId;
  };

  const updateCBTSession = (sessionId: string, updates: Partial<CBTSession>) => {
    const updated = sessions.map(s => s.id === sessionId ? { ...s, ...updates } : s);
    setSessions(updated);
    localStorage.setItem('absu_sessions', JSON.stringify(updated));
  };

  const completeCBTSession = (sessionId: string, score: number) => {
    const session = sessions.find(s => s.id === sessionId);
    if (!session) return;

    const updated = sessions.map(s => 
      s.id === sessionId ? { ...s, endTime: Date.now(), score } : s
    );
    setSessions(updated);
    localStorage.setItem('absu_sessions', JSON.stringify(updated));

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
    localStorage.setItem('absu_progress', JSON.stringify(updatedProgress));
  };

  const toggleBookmark = (questionId: string) => {
    const updated = savedQuestions.includes(questionId)
      ? savedQuestions.filter(id => id !== questionId)
      : [...savedQuestions, questionId];
    setSavedQuestions(updated);
    localStorage.setItem('absu_saved', JSON.stringify(updated));
  };

  const toggleDownload = (courseId: string) => {
    const updated = downloadedCourses.includes(courseId)
      ? downloadedCourses.filter(id => id !== courseId)
      : [...downloadedCourses, courseId];
    setDownloadedCourses(updated);
    localStorage.setItem('absu_downloaded', JSON.stringify(updated));
  };

  const toggleDarkMode = () => {
    const newMode = !isDarkMode;
    setIsDarkMode(newMode);
    localStorage.setItem('absu_darkMode', JSON.stringify(newMode));
  };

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
      }}
    >
      {children}
    </AppContext.Provider>
  );
};