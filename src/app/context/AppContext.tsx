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
import { doc, getDoc, onSnapshot, setDoc } from "firebase/firestore";
import { get, onValue, ref, update } from "firebase/database";

import { auth, db, realtimeDb } from "../../lib/firebase";
import { showError } from "../components/AppAlert";
import {
  saveQuestionSetToFirestore,
  fetchQuestionsForCourse as fetchQuestionsForCourseFromFirestore,
  fetchAllQuestionsFromFirestore,
  fetchCoursesFromFirestore,
  fetchFacultiesFromFirestore,
  fetchDepartmentsFromFirestore,
  fetchDepartmentsByFacultyFromFirestore,
  fetchAcademicYearsFromFirestore,
  addFacultyToFirestore,
  addDepartmentToFirestore,
  addAcademicYearToFirestore,
  deleteFacultyFromFirestore,
  deleteDepartmentFromFirestore,
  deleteAcademicYearFromFirestore,
  updateAcademicYearInFirestore,
  addCourseToFirestore,
  updateCourseInFirestore,
  deleteCourseFromFirestore,
  updateQuestionInFirestore,
  StoredQuestion,
  StoredCourse,
  StoredFaculty,
  StoredDepartment,
  StoredAcademicYear,
} from "../../lib/questionStorage";

// ====================== INTERFACES ======================
export interface User {
  id: string;
  name: string;
  email: string;
  department: string;
  level: string;
  phone?: string;
  role: "student" | "admin";
}

export interface Course {
  id: string;
  code: string;
  title: string;
  department: string;
  semester: string;
  level: string;
  years: string[];
  borrowedDepartments?: string[];
}

export interface Faculty extends StoredFaculty {}

export interface Department extends StoredDepartment {}

export interface AcademicYear extends StoredAcademicYear {}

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
  type?: "objective" | "theory";
  modelAnswer?: string;
  markingPoints?: string;
  needsReview?: boolean;
  typeAssumed?: boolean;
}

export interface CBTSession {
  id: string;
  courseId: string;
  courseTitle: string;
  departmentId: string;
  level: string;
  semester: string;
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
  attempts: { id: string; endTime: number; score: number }[];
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
  loadingCourses: boolean;
  sessions: CBTSession[];
  progress: Record<string, StudyProgress>;
  savedQuestions: string[];
  downloadedCourses: string[];

  createCBTSession: (courseId: string, year: string) => string;
  updateCBTSession: (sessionId: string, updates: Partial<CBTSession>) => void;
  completeCBTSession: (
    sessionId: string,
    score: number,
    answers?: Record<number, number>,
  ) => void;
  toggleBookmark: (questionId: string) => void;
  toggleDownload: (courseId: string) => Promise<void>;
  getOfflineQuestions: (courseId: string) => StoredQuestion[];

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
      type?: "objective" | "theory";
      modelAnswer?: string;
      markingPoints?: string;
      needsReview?: boolean;
      typeAssumed?: boolean;
      category?: string;
      examFormat?: "objective" | "theory";
      faculty?: string;
      department?: string;
    }[],
  ) => Promise<void>;
  fetchQuestionSet: (
    courseId: string,
    year: string,
  ) => Promise<StoredQuestion[]>;
  fetchQuestionsForCourse: (
    courseId: string,
    year?: string,
  ) => Promise<StoredQuestion[]>;
  fetchAllQuestions: () => Promise<StoredQuestion[]>;
  updateQuestion: (
    questionId: string,
    updates: Partial<StoredQuestion>,
  ) => Promise<void>;

  // Admin entities
  faculties: Faculty[];
  departments: Department[];
  academicYears: AcademicYear[];
  loadingAdminEntities: boolean;

  // Faculty management
  addFaculty: (name: string) => Promise<void>;
  deleteFaculty: (facultyId: string) => Promise<void>;

  // Department management
  addDepartment: (name: string, facultyId: string) => Promise<void>;
  deleteDepartment: (departmentId: string) => Promise<void>;
  getDepartmentsByFaculty: (facultyId: string) => Promise<Department[]>;

  // Academic year management
  addAcademicYear: (year: string, isActive: boolean) => Promise<void>;
  deleteAcademicYear: (yearId: string) => Promise<void>;
  updateAcademicYear: (
    yearId: string,
    updates: { year?: string; isActive?: boolean },
  ) => Promise<void>;

  // Course management
  addCourse: (
    code: string,
    title: string,
    semester: string,
    level: string,
    department: string,
  ) => Promise<void>;
  updateCourse: (courseId: string, updates: Partial<Course>) => Promise<void>;
  deleteCourse: (courseId: string) => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error("useApp must be used within AppProvider");
  return context;
};

const normalizeUserRole = (value: unknown): User["role"] =>
  value === "admin" ? "admin" : "student";

// Mock Courses
const MOCK_COURSES: Course[] = [
  {
    id: "1",
    code: "AMS 101",
    title: "Principles of Management",
    department: "Management",
    semester: "First",
    level: "100",
    years: ["2023", "2022", "2021", "2020"],
  },
  {
    id: "2",
    code: "AMS 103",
    title: "Intro to Computing",
    department: "Computer Science",
    semester: "First",
    level: "100",
    years: ["2023", "2022", "2021"],
  },
  {
    id: "3",
    code: "ACC 113",
    title: "Statistics For Accounting I",
    department: "Accounting",
    semester: "First",
    level: "100",
    years: ["2023", "2022", "2021"],
  },
  {
    id: "4",
    code: "ECO 101",
    title: "Principles Of Economics",
    department: "Accounting",
    semester: "Second",
    level: "300",
    years: ["2023", "2022", "2021"],
  },
  {
    id: "5",
    code: "ACC 101",
    title: "Intro to Financial Accounting I",
    department: "Accounting",
    semester: "First",
    level: "100",
    years: ["2023", "2022", "2021"],
  },
  {
    id: "6",
    code: "ACC 103",
    title: "Coperate Communication",
    department: "Accounting",
    semester: "Second",
    level: "100",
    years: ["2023", "2022", "2021"],
  },
  {
    id: "7",
    code: "FIN 101",
    title: "Intro to Financial Banking ",
    department: "Banking and Finance",
    semester: "First",
    level: "200",
    years: ["2023", "2022", "2021"],
  },
  {
    id: "8",
    code: "MGT 101",
    title: "Dimensions of Marketing",
    department: "Marketing",
    semester: "First",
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
  const [uploadedMaterials, setUploadedMaterials] = useState<
    UploadedMaterial[]
  >([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);

  const [courses, setCourses] = useState<Course[]>([]);
  const [loadingCourses, setLoadingCourses] = useState(true);

  // Admin entities
  const [faculties, setFaculties] = useState<Faculty[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
  const [loadingAdminEntities, setLoadingAdminEntities] = useState(true);

  // Load data from localStorage
  useEffect(() => {
    const storedOnboarding = localStorage.getItem("absu_onboarding");
    const storedSessions = localStorage.getItem("absu_sessions");
    const storedProgress = localStorage.getItem("absu_progress");
    const storedSaved = localStorage.getItem("absu_saved");
    const storedDownloaded = localStorage.getItem("absu_downloaded");
    const storedMaterials = localStorage.getItem("absu_materials");

    if (storedOnboarding) setHasSeenOnboarding(JSON.parse(storedOnboarding));
    if (storedSessions) setSessions(JSON.parse(storedSessions));
    if (storedProgress) setProgress(JSON.parse(storedProgress));
    if (storedSaved) setSavedQuestions(JSON.parse(storedSaved));
    if (storedDownloaded) setDownloadedCourses(JSON.parse(storedDownloaded));
    if (storedMaterials) setUploadedMaterials(JSON.parse(storedMaterials));
  }, []);

  // Firebase Auth Listener
  useEffect(() => {
    let unsubscribeProfile = () => {};
    let activeUserId: string | null = null;
    const unsubscribe = onAuthStateChanged(
      auth,
      async (firebaseUser: FirebaseUser | null) => {
        unsubscribeProfile();
        unsubscribeProfile = () => {};
        if (firebaseUser) {
          activeUserId = firebaseUser.uid;
          setLoading(true);
          try {
            const [roleSnapshot, profileSnapshot] = await Promise.all([
              get(ref(realtimeDb, `users/${firebaseUser.uid}/role`)).catch(
                () => null,
              ),
              getDoc(doc(db, "users", firebaseUser.uid)).catch(() => null),
            ]);
            const realtimeRole = roleSnapshot?.val();
            const profile = profileSnapshot?.exists()
              ? profileSnapshot.data()
              : {};
            const resolvedRole = normalizeUserRole(
              realtimeRole ?? profile.role,
            );

            unsubscribeProfile = onSnapshot(
              doc(db, "users", firebaseUser.uid),
              (userDoc) => {
                if (activeUserId !== firebaseUser.uid) return;
                const profile = userDoc.exists() ? userDoc.data() : {};
                const nextRole = normalizeUserRole(
                  realtimeRole ?? profile.role,
                );
                setUser({
                  id: firebaseUser.uid,
                  name:
                    profile.name ||
                    firebaseUser.displayName ||
                    firebaseUser.email?.split("@")[0] ||
                    "User",
                  email: firebaseUser.email || "",
                  department: profile.department || "",
                  level: profile.level || "",
                  phone: profile.phone || "",
                  role: nextRole,
                });
                setLoading(false);
              },
              (error) => {
                showError(error, "Load user profile", "DB_PERMISSION_DENIED");
                if (activeUserId !== firebaseUser.uid) return;
                setUser({
                  id: firebaseUser.uid,
                  name: firebaseUser.displayName || "User",
                  email: firebaseUser.email || "",
                  department: "",
                  level: "",
                  phone: "",
                  role: resolvedRole,
                });
                setLoading(false);
              },
            );
          } catch (err) {
            showError(err, "Load user profile", "DB_PERMISSION_DENIED");
            if (activeUserId === firebaseUser.uid) {
              setUser({
                id: firebaseUser.uid,
                name: firebaseUser.displayName || "User",
                email: firebaseUser.email || "",
                department: "",
                level: "",
                phone: "",
                role: "student",
              });
              setLoading(false);
            }
          }
        } else {
          activeUserId = null;
          setUser(null);
          setLoading(false);
        }
      },
    );

    return () => {
      unsubscribe();
      unsubscribeProfile();
    };
  }, []);

  useEffect(() => {
    if (!user?.id) return;
    return onValue(ref(realtimeDb, `users/${user.id}/role`), (snapshot) => {
      setUser((current) => {
        if (!current) return current;
        return {
          ...current,
          role: snapshot.exists()
            ? normalizeUserRole(snapshot.val())
            : current.role,
        };
      });
    });
  }, [user?.id]);

  // Load courses from Firestore
  useEffect(() => {
    const loadCourses = async () => {
      try {
        const fetchedCourses = await fetchCoursesFromFirestore();
        setCourses(fetchedCourses.map((c) => ({ ...c, years: [] })));
      } catch (error) {
        showError(error, "Load courses", "CATALOG_LOAD_FAILED");
        // Fallback to mock courses if Firestore fails
        setCourses(MOCK_COURSES);
      } finally {
        setLoadingCourses(false);
      }
    };
    loadCourses();
  }, []);

  // Load admin entities from Firestore
  useEffect(() => {
    const loadAdminEntities = async () => {
      try {
        const [fetchedFaculties, fetchedDepartments, fetchedAcademicYears] =
          await Promise.all([
            fetchFacultiesFromFirestore(),
            fetchDepartmentsFromFirestore(),
            fetchAcademicYearsFromFirestore(),
          ]);

        setFaculties(fetchedFaculties);
        setDepartments(fetchedDepartments);
        setAcademicYears(fetchedAcademicYears);
      } catch (error) {
        showError(error, "Load faculty and department catalog", "CATALOG_LOAD_FAILED");
      } finally {
        setLoadingAdminEntities(false);
      }
    };

    loadAdminEntities();
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-theme", "light");
    root.classList.remove("dark");
  }, []);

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
    const profile = {
      name,
      email,
      department,
      level,
      role,
      createdAt: Date.now(),
    };

    await Promise.all([
      setDoc(doc(db, "users", firebaseUser.uid), profile),
      update(ref(realtimeDb, `users/${firebaseUser.uid}`), { role }),
    ]);
  };

  const login = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email, password);
  };

  const logout = async () => {
    setUser(null);
    await signOut(auth);
  };

  const completeOnboarding = () => {
    setHasSeenOnboarding(true);
    localStorage.setItem("absu_onboarding", JSON.stringify(true));
  };

  // ====================== CBT & OTHER FUNCTIONS ======================
  const createCBTSession = (courseId: string, year: string): string => {
    const course = courses.find((c) => c.id === courseId);
    const sessionId = Math.random().toString(36).substr(2, 9);

    const newSession: CBTSession = {
      id: sessionId,
      courseId,
      courseTitle: course?.title || "",
      departmentId: course?.department || "",
      level: course?.level || "",
      semester: course?.semester || "",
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

  const completeCBTSession = (
    sessionId: string,
    score: number,
    answers?: Record<number, number>,
  ) => {
    const session = sessions.find((s) => s.id === sessionId);
    if (!session) return;

    const updatedSessions = sessions.map((s) =>
      s.id === sessionId
        ? { ...s, ...(answers ? { answers } : {}), endTime: Date.now(), score }
        : s,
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

  const toggleDownload = async (courseId: string) => {
    const isDownloaded = downloadedCourses.includes(courseId);
    const updated = isDownloaded
      ? downloadedCourses.filter((id) => id !== courseId)
      : [...downloadedCourses, courseId];
    setDownloadedCourses(updated);
    localStorage.setItem("absu_downloaded", JSON.stringify(updated));

    if (isDownloaded) {
      // Removing from offline storage
      localStorage.removeItem(`absu_offline_questions_${courseId}`);
      return;
    }

    // Downloading: pull every year's questions for this course and cache them
    try {
      const questions = await fetchQuestionsForCourseFromFirestore(courseId);
      localStorage.setItem(
        `absu_offline_questions_${courseId}`,
        JSON.stringify(questions),
      );
    } catch (error) {
      // Roll back the "downloaded" flag since the cache actually failed
      setDownloadedCourses((prev) => prev.filter((id) => id !== courseId));
      localStorage.setItem(
        "absu_downloaded",
        JSON.stringify(downloadedCourses.filter((id) => id !== courseId)),
      );
      throw error;
    }
  };

  const getOfflineQuestions = (courseId: string): StoredQuestion[] => {
    const raw = localStorage.getItem(`absu_offline_questions_${courseId}`);
    return raw ? JSON.parse(raw) : [];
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
      type?: "objective" | "theory";
      modelAnswer?: string;
      markingPoints?: string;
      needsReview?: boolean;
      typeAssumed?: boolean;
      category?: string;
      examFormat?: "objective" | "theory";
      faculty?: string;
      department?: string;
    }[],
  ) => {
    if (!user) {
      throw new Error("You must be signed in to save questions");
    }

    const course = courses.find((c) => c.id === courseId);
    const courseCode = course?.code;

    await saveQuestionSetToFirestore(
      courseId,
      year,
      questions.map((q) => ({ ...q, courseCode })),
      user.name,
    );

    const newMaterial: UploadedMaterial = {
      id: Math.random().toString(36).substr(2, 9),
      courseId,
      courseTitle: course?.title || "Unknown Course",
      year,
      uploadedBy: user.name,
      uploadedAt: Date.now(),
      questionCount: questions.length,
      fileName: "Manual questions upload",
    };

    const updatedMaterials = [...uploadedMaterials, newMaterial];
    setUploadedMaterials(updatedMaterials);
    localStorage.setItem("absu_materials", JSON.stringify(updatedMaterials));
  };

  const fetchQuestionSet = async (courseId: string, year: string) => {
    return await fetchQuestionsForCourseFromFirestore(courseId, year);
  };

  const fetchQuestionsForCourse = async (courseId: string, year?: string) => {
    return await fetchQuestionsForCourseFromFirestore(courseId, year);
  };

  const fetchAllQuestions = async () => {
    return await fetchAllQuestionsFromFirestore();
  };

  const updateQuestion = async (
    questionId: string,
    updates: Partial<StoredQuestion>,
  ) => {
    try {
      await updateQuestionInFirestore(questionId, updates);
    } catch (error) {
      console.error("Error updating question:", error);
      throw error;
    }
  };

  // ====================== ADMIN ENTITY FUNCTIONS ======================

  // Faculty management
  const addFaculty = async (name: string) => {
    try {
      const facultyId = await addFacultyToFirestore(name);
      const newFaculty: Faculty = {
        id: facultyId,
        name: name.trim(),
        createdAt: Date.now(),
      };
      setFaculties((prev) => [...prev, newFaculty]);
    } catch (error) {
      console.error("Error adding faculty:", error);
      throw error;
    }
  };

  const deleteFaculty = async (facultyId: string) => {
    try {
      await deleteFacultyFromFirestore(facultyId);
      setFaculties((prev) => prev.filter((f) => f.id !== facultyId));
    } catch (error) {
      console.error("Error deleting faculty:", error);
      throw error;
    }
  };

  // Department management
  const addDepartment = async (name: string, facultyId: string) => {
    try {
      const departmentId = await addDepartmentToFirestore(name, facultyId);
      const newDepartment: Department = {
        id: departmentId,
        name: name.trim(),
        facultyId,
        createdAt: Date.now(),
      };
      setDepartments((prev) => [...prev, newDepartment]);
    } catch (error) {
      console.error("Error adding department:", error);
      throw error;
    }
  };

  const deleteDepartment = async (departmentId: string) => {
    try {
      await deleteDepartmentFromFirestore(departmentId);
      setDepartments((prev) => prev.filter((d) => d.id !== departmentId));
    } catch (error) {
      console.error("Error deleting department:", error);
      throw error;
    }
  };

  const getDepartmentsByFaculty = async (
    facultyId: string,
  ): Promise<Department[]> => {
    try {
      return await fetchDepartmentsByFacultyFromFirestore(facultyId);
    } catch (error) {
      console.error("Error fetching departments:", error);
      throw error;
    }
  };

  // Academic year management
  const addAcademicYear = async (year: string, isActive: boolean = false) => {
    try {
      const yearId = await addAcademicYearToFirestore(year, isActive);
      const newYear: AcademicYear = {
        id: yearId,
        year: year.trim(),
        isActive,
        createdAt: Date.now(),
      };
      setAcademicYears((prev) => [...prev, newYear]);
    } catch (error) {
      console.error("Error adding academic year:", error);
      throw error;
    }
  };

  const deleteAcademicYear = async (yearId: string) => {
    try {
      await deleteAcademicYearFromFirestore(yearId);
      setAcademicYears((prev) => prev.filter((y) => y.id !== yearId));
    } catch (error) {
      console.error("Error deleting academic year:", error);
      throw error;
    }
  };

  const updateAcademicYear = async (
    yearId: string,
    updates: { year?: string; isActive?: boolean },
  ) => {
    try {
      await updateAcademicYearInFirestore(yearId, updates);
      setAcademicYears((prev) =>
        prev.map((y) => (y.id === yearId ? { ...y, ...updates } : y)),
      );
    } catch (error) {
      console.error("Error updating academic year:", error);
      throw error;
    }
  };
  const uploadMaterial = async (courseId: string, year: string, file: File) => {
    // Simulate upload delay
    await new Promise((resolve) => setTimeout(resolve, 800));

    const course = courses.find((c) => c.id === courseId);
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

  // Course management
  const addCourse = async (
    code: string,
    title: string,
    semester: string,
    level: string,
    department: string,
  ) => {
    try {
      const courseId = await addCourseToFirestore(
        code,
        title,
        semester,
        level,
        department,
      );
      const newCourse: Course = {
        id: courseId,
        code: code.trim(),
        title: title.trim(),
        department: department.trim(),
        semester: semester.trim(),
        level: level.trim(),
        years: [],
      };
      setCourses((prev) => [...prev, newCourse]);
    } catch (error) {
      console.error("Error adding course:", error);
      throw error;
    }
  };

  const updateCourse = async (courseId: string, updates: Partial<Course>) => {
    try {
      await updateCourseInFirestore(courseId, updates);
      setCourses((prev) =>
        prev.map((c) => (c.id === courseId ? { ...c, ...updates } : c)),
      );
    } catch (error) {
      console.error("Error updating course:", error);
      throw error;
    }
  };

  const deleteCourse = async (courseId: string) => {
    try {
      await deleteCourseFromFirestore(courseId);
      setCourses((prev) => prev.filter((c) => c.id !== courseId));
    } catch (error) {
      console.error("Error deleting course:", error);
      throw error;
    }
  };

  // Sync the signed-in user's finished attempts and rank all published users.
  useEffect(() => {
    if (!user?.id) {
      setLeaderboard([]);
      return;
    }

    const boardRef = ref(realtimeDb, "leaderboard");
    const userAttempts = Object.fromEntries(
      sessions
        .filter((session) => session.endTime && session.score !== undefined)
        .map((session) => [
          session.id,
          { endTime: session.endTime, score: session.score },
        ]),
    );
    void update(ref(realtimeDb, `leaderboard/${user.id}`), {
      userName: user.name,
      department: user.department,
      level: user.level,
      attempts: userAttempts,
    }).catch((error) =>
      showError(error, "Sync leaderboard scores", "DB_SAVE_FAILED"),
    );

    return onValue(
      boardRef,
      (snapshot) => {
        const entries = Object.entries(snapshot.val() || {}).map(
          ([userId, profile]: [string, any]) => {
            const attempts = Object.entries(profile.attempts || {}).map(
                ([id, attempt]: [string, any]) => ({
                  id,
                  endTime: Number(attempt.endTime) || 0,
                  score: Number(attempt.score) || 0,
                }),
              ),
              totalScore = attempts.reduce(
                (sum, attempt) => sum + attempt.score,
                0,
              );
            return {
              id: userId,
              userId,
              userName: profile.userName || "Student",
              department: profile.department || "",
              level: profile.level || "",
              totalScore,
              totalTests: attempts.length,
              averageScore: attempts.length
                ? Math.round(totalScore / attempts.length)
                : 0,
              rank: 0,
              attempts,
            } as LeaderboardEntry;
          },
        );
        setLeaderboard(
          entries
            .filter((entry) => entry.totalTests > 0)
            .sort((a, b) => b.totalScore - a.totalScore)
            .map((entry, index) => ({ ...entry, rank: index + 1 })),
        );
      },
      (error) => showError(error, "Load leaderboard", "QUESTIONS_LOAD_FAILED"),
    );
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
    courses,
    loadingCourses,
    sessions,
    progress,
    savedQuestions,
    downloadedCourses,
    createCBTSession,
    updateCBTSession,
    completeCBTSession,
    toggleBookmark,
    toggleDownload,
    uploadedMaterials,
    uploadMaterial,
    saveQuestionSet,
    fetchQuestionSet,
    fetchQuestionsForCourse,
    fetchAllQuestions,
    updateQuestion,
    leaderboard,
    // Admin entities
    faculties,
    departments,
    academicYears,
    loadingAdminEntities,
    // Admin functions
    addFaculty,
    deleteFaculty,
    addDepartment,
    deleteDepartment,
    getDepartmentsByFaculty,
    addAcademicYear,
    deleteAcademicYear,
    updateAcademicYear,
    addCourse,
    updateCourse,
    deleteCourse,
    getOfflineQuestions,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};
