import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  ReactNode,
} from "react";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  User as FirebaseUser,
} from "firebase/auth";
import { doc, getDoc, onSnapshot, setDoc, updateDoc } from "firebase/firestore";
import { get, onValue, ref, update } from "firebase/database";

import { auth, db, realtimeDb } from "../../lib/firebase";
import { saveAcademicProfile } from "../../lib/account";
import { showAppSuccess, showError } from "../components/AppAlert";
import {
  claimDeviceSession,
  getOfflineCheckInStatus,
  heartbeatDeviceSession,
  isSessionNetworkError,
  releaseDeviceSession,
} from "../../lib/deviceSession";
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
  updateFacultyInFirestore,
  updateDepartmentInFirestore,
  reorderCatalogItemsInFirestore,
  getFacultyDeleteImpactFromFirestore,
  getDepartmentDeleteImpactFromFirestore,
  getAcademicYearDeleteImpactFromFirestore,
  getDepartmentMoveImpactFromFirestore,
  addCourseToFirestore,
  updateCourseInFirestore,
  deleteCourseFromFirestore,
  updateQuestionInFirestore,
  StoredQuestion,
  StoredQuestionFigure,
  StoredCourse,
  StoredFaculty,
  StoredDepartment,
  StoredAcademicYear,
  CatalogDeleteImpact,
  DepartmentMoveImpact,
  getOfflineQuestionsForCourse,
  saveOfflineQuestionsForCourse,
  removeOfflineQuestionsForCourse,
} from "../../lib/questionStorage";

// ====================== INTERFACES ======================
export interface User {
  id: string;
  name: string;
  email: string;
  department: string;
  faculty?: string;
  level: string;
  phone?: string;
  firstName?: string;
  lastName?: string;
  gender?: string;
  dateOfBirth?: string;
  parentGuardianPhone?: string;
  role: "student" | "admin";
}

export interface EditableProfile {
  firstName: string;
  lastName: string;
  gender: string;
  dateOfBirth: string;
  phone: string;
  parentGuardianPhone: string;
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
  questionCount?: number;
  copiedFrom?: string;
  copiedFromDepartment?: string;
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
  deviceLockMessage: string | null;
  offlineAccessExpired: boolean;
  hasSeenOnboarding: boolean;

  login: (email: string, password: string) => Promise<void>;
  clearDeviceLockMessage: () => void;
  signup: (
    name: string,
    email: string,
    password: string,
    department: string,
    level: string,
    role?: "student" | "admin",
    phone?: string,
  ) => Promise<void>;
  logout: (clearUserData?: boolean) => Promise<void>;

  completeOnboarding: () => void;
  saveStudentProfile: (profile: {
    faculty: string;
    department: string;
    level: string;
  }) => Promise<void>;
  saveProfileDetails: (profile: EditableProfile) => Promise<void>;

  courses: Course[];
  loadingCourses: boolean;
  refreshCourses: () => Promise<void>;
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
  getOfflineQuestions: (courseId: string) => Promise<StoredQuestion[]>;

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
      figures?: StoredQuestionFigure[];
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
  updateFaculty: (
    facultyId: string,
    updates: { name?: string; order?: number },
  ) => Promise<void>;
  reorderFaculties: (facultyIds: string[]) => Promise<void>;
  getFacultyDeleteImpact: (facultyId: string) => Promise<CatalogDeleteImpact>;
  deleteFaculty: (facultyId: string) => Promise<void>;

  // Department management
  addDepartment: (name: string, facultyId: string) => Promise<void>;
  updateDepartment: (
    departmentId: string,
    updates: { name?: string; facultyId?: string; order?: number },
  ) => Promise<void>;
  reorderDepartments: (departmentIds: string[]) => Promise<void>;
  getDepartmentDeleteImpact: (
    departmentId: string,
  ) => Promise<CatalogDeleteImpact>;
  getDepartmentMoveImpact: (
    departmentId: string,
    nextFacultyId: string,
  ) => Promise<DepartmentMoveImpact>;
  deleteDepartment: (departmentId: string) => Promise<void>;
  getDepartmentsByFaculty: (facultyId: string) => Promise<Department[]>;

  // Academic year management
  addAcademicYear: (year: string, isActive: boolean) => Promise<void>;
  reorderAcademicYears: (yearIds: string[]) => Promise<void>;
  getAcademicYearDeleteImpact: (
    yearId: string,
  ) => Promise<CatalogDeleteImpact>;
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

const DEVICE_LOCK_MESSAGE =
  "This account is active on another device. Log out there first, or contact support.";

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error("useApp must be used within AppProvider");
  return context;
};

const normalizeUserRole = (value: unknown): User["role"] =>
  value === "admin" ? "admin" : "student";

const userCacheKey = (uid: string) => `absu_user_${uid}`;

function sortCatalogByOrder<T extends { id: string; order?: number }>(
  items: T[],
): T[] {
  return [...items].sort(
    (left, right) =>
      (left.order ?? Number.MAX_SAFE_INTEGER) -
        (right.order ?? Number.MAX_SAFE_INTEGER) ||
      left.id.localeCompare(right.id),
  );
}

function nextLocalCatalogOrder(items: { order?: number }[]): number {
  return items.reduce(
    (highest, item) =>
      typeof item.order === "number" ? Math.max(highest, item.order) : highest,
    items.length - 1,
  ) + 1;
}

function getProfileName(
  profile: Record<string, unknown>,
  fallback: string,
): string {
  const firstName =
    typeof profile.firstName === "string" ? profile.firstName.trim() : "";
  const lastName =
    typeof profile.lastName === "string" ? profile.lastName.trim() : "";
  if (firstName || lastName) return `${firstName} ${lastName}`.trim();
  return typeof profile.name === "string" && profile.name.trim()
    ? profile.name.trim()
    : fallback;
}

function makeUserFromFirebaseUser(firebaseUser: FirebaseUser): User {
  const fallback: User = {
    id: firebaseUser.uid,
    name:
      firebaseUser.displayName ||
      firebaseUser.email?.split("@")[0] ||
      "Student",
    email: firebaseUser.email || "",
    department: "",
    level: "",
    role: "student",
  };
  try {
    const cachedUser = localStorage.getItem(userCacheKey(firebaseUser.uid));
    if (!cachedUser) return fallback;
    const parsed = JSON.parse(cachedUser) as Partial<User>;
    if (parsed.id !== firebaseUser.uid) return fallback;
    return {
      ...fallback,
      ...parsed,
      id: firebaseUser.uid,
      email: firebaseUser.email || parsed.email || "",
      role: normalizeUserRole(parsed.role),
    };
  } catch (error) {
    console.error("Could not read the cached user profile:", error);
    return fallback;
  }
}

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
  const [deviceLockMessage, setDeviceLockMessage] = useState<string | null>(
    null,
  );
  const [offlineAccessExpired, setOfflineAccessExpired] = useState(false);
  const pendingSignupProfile = useRef(false);
  const [hasSeenOnboarding, setHasSeenOnboarding] = useState(
    () => sessionStorage.getItem("absu_onboarding") === "true",
  );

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

  // Load locally persisted study data.
  useEffect(() => {
    const storedSessions = localStorage.getItem("absu_sessions");
    const storedProgress = localStorage.getItem("absu_progress");
    const storedSaved = localStorage.getItem("absu_saved");
    const storedDownloaded = localStorage.getItem("absu_downloaded");
    const storedMaterials = localStorage.getItem("absu_materials");

    if (storedSessions) setSessions(JSON.parse(storedSessions));
    if (storedProgress) setProgress(JSON.parse(storedProgress));
    if (storedSaved) setSavedQuestions(JSON.parse(storedSaved));
    if (storedMaterials) setUploadedMaterials(JSON.parse(storedMaterials));

    if (storedDownloaded) {
      const savedCourseIds = JSON.parse(storedDownloaded) as string[];
      void (async () => {
        const verifiedCourseIds: string[] = [];
        for (const courseId of savedCourseIds) {
          let questions = await getOfflineQuestionsForCourse(courseId);
          if (!questions.length) {
            const legacyQuestions = localStorage.getItem(
              `absu_offline_questions_${courseId}`,
            );
            if (legacyQuestions) {
              const parsedQuestions = JSON.parse(
                legacyQuestions,
              ) as StoredQuestion[];
              await saveOfflineQuestionsForCourse(courseId, parsedQuestions);
              questions = await getOfflineQuestionsForCourse(courseId);
              localStorage.removeItem(`absu_offline_questions_${courseId}`);
            }
          }
          if (
            questions.length > 0 &&
            questions.every((question) => question.courseId === courseId)
          ) {
            verifiedCourseIds.push(courseId);
          }
        }
        setDownloadedCourses(verifiedCourseIds);
        localStorage.setItem(
          "absu_downloaded",
          JSON.stringify(verifiedCourseIds),
        );
      })().catch((error) =>
        showError(error, "Verify offline course downloads", "QUESTIONS_LOAD_FAILED"),
      );
    }
  }, []);

  // Firebase Auth Listener
  useEffect(() => {
    let unsubscribeProfile = () => {};
    let activeUserId: string | null = null;
    const unsubscribe = onAuthStateChanged(
      auth,
      (firebaseUser: FirebaseUser | null) => {
        unsubscribeProfile();
        unsubscribeProfile = () => {};
        if (firebaseUser) {
          setLoading(true);
          activeUserId = firebaseUser.uid;
          const cachedUser = makeUserFromFirebaseUser(firebaseUser);
          setUser(cachedUser);
          try {
            localStorage.setItem(
              userCacheKey(firebaseUser.uid),
              JSON.stringify(cachedUser),
            );
          } catch (error) {
            showError(error, "Cache user profile", "DB_SAVE_FAILED");
          }

          void (async () => {
            let sessionAllowed = true;
            if (navigator.onLine === false) {
              try {
                sessionAllowed = getOfflineCheckInStatus(
                  firebaseUser.uid,
                ).allowed;
                setOfflineAccessExpired(!sessionAllowed);
              } catch (error) {
                showError(error, "Check offline session age", "AUTH_NETWORK");
                setOfflineAccessExpired(true);
                sessionAllowed = false;
              }
            } else {
              try {
                await claimDeviceSession();
                setDeviceLockMessage(null);
                setOfflineAccessExpired(false);
              } catch (error) {
                if (error instanceof Error && error.name === "DEVICE_LOCKED") {
                  setDeviceLockMessage(DEVICE_LOCK_MESSAGE);
                  setUser(null);
                  setLoading(false);
                  activeUserId = null;
                  await signOut(auth).catch((signOutError) =>
                    showError(signOutError, "Sign out locked session", "AUTH_NETWORK"),
                  );
                  return;
                }

                if (isSessionNetworkError(error)) {
                  try {
                    sessionAllowed = getOfflineCheckInStatus(
                      firebaseUser.uid,
                    ).allowed;
                    setOfflineAccessExpired(!sessionAllowed);
                  } catch (checkInError) {
                    showError(
                      checkInError,
                      "Check offline session age",
                      "AUTH_NETWORK",
                    );
                    setOfflineAccessExpired(true);
                    sessionAllowed = false;
                  }
                } else {
                  showError(error, "Claim device session", "AUTH_NETWORK");
                  sessionAllowed = false;
                  setUser(null);
                  setLoading(false);
                  activeUserId = null;
                  await signOut(auth).catch((signOutError) =>
                    showError(signOutError, "Sign out after session error", "AUTH_NETWORK"),
                  );
                  return;
                }
              }
            }

            if (!sessionAllowed) {
              setLoading(false);
              return;
            }

            const [roleSnapshot, profileSnapshot] = await Promise.all([
              get(ref(realtimeDb, `users/${firebaseUser.uid}/role`)).catch(
                () => null,
              ),
              getDoc(doc(db, "users", firebaseUser.uid)).catch(() => null),
            ]);
            if (activeUserId !== firebaseUser.uid) return;
            if (!profileSnapshot?.exists() && pendingSignupProfile.current) {
              unsubscribeProfile = onSnapshot(
                doc(db, "users", firebaseUser.uid),
                (userDoc) => {
                  if (
                    activeUserId !== firebaseUser.uid ||
                    !userDoc.exists()
                  ) {
                    return;
                  }
                  const profileData = userDoc.data();
                  const updatedUser: User = {
                    ...cachedUser,
                    name: getProfileName(profileData, cachedUser.name),
                    department: profileData.department || cachedUser.department,
                    faculty:
                      typeof profileData.faculty === "string"
                        ? profileData.faculty
                        : undefined,
                    level: profileData.level || cachedUser.level,
                    phone:
                      typeof profileData.phone === "string"
                        ? profileData.phone
                        : cachedUser.phone,
                    firstName:
                      typeof profileData.firstName === "string"
                        ? profileData.firstName
                        : cachedUser.firstName,
                    lastName:
                      typeof profileData.lastName === "string"
                        ? profileData.lastName
                        : cachedUser.lastName,
                    gender:
                      typeof profileData.gender === "string"
                        ? profileData.gender
                        : cachedUser.gender,
                    dateOfBirth:
                      typeof profileData.dateOfBirth === "string"
                        ? profileData.dateOfBirth
                        : cachedUser.dateOfBirth,
                    parentGuardianPhone:
                      typeof profileData.parentGuardianPhone === "string"
                        ? profileData.parentGuardianPhone
                        : cachedUser.parentGuardianPhone,
                    role: normalizeUserRole(profileData.role ?? cachedUser.role),
                  };
                  setUser(updatedUser);
                  try {
                    localStorage.setItem(
                      userCacheKey(firebaseUser.uid),
                      JSON.stringify(updatedUser),
                    );
                  } catch (error) {
                    showError(error, "Cache user profile", "DB_SAVE_FAILED");
                  }
                  setLoading(false);
                },
                (error) => {
                  showError(error, "Load user profile", "DB_PERMISSION_DENIED");
                  if (activeUserId === firebaseUser.uid) setLoading(false);
                },
              );
              return;
            }

            const realtimeRole = roleSnapshot?.val();
            const profile = profileSnapshot?.exists()
              ? profileSnapshot.data()
              : {};
            const nextUser: User = {
              ...cachedUser,
              name: getProfileName(
                profile,
                firebaseUser.displayName ||
                firebaseUser.email?.split("@")[0] ||
                  "User",
              ),
              department: profile.department || cachedUser.department,
              faculty: profileSnapshot?.exists()
                ? typeof profile.faculty === "string"
                  ? profile.faculty
                  : undefined
                : cachedUser.faculty,
              level: profile.level || cachedUser.level,
              phone:
                typeof profile.phone === "string"
                  ? profile.phone
                  : cachedUser.phone,
              firstName:
                typeof profile.firstName === "string"
                  ? profile.firstName
                  : cachedUser.firstName,
              lastName:
                typeof profile.lastName === "string"
                  ? profile.lastName
                  : cachedUser.lastName,
              gender:
                typeof profile.gender === "string"
                  ? profile.gender
                  : cachedUser.gender,
              dateOfBirth:
                typeof profile.dateOfBirth === "string"
                  ? profile.dateOfBirth
                  : cachedUser.dateOfBirth,
              parentGuardianPhone:
                typeof profile.parentGuardianPhone === "string"
                  ? profile.parentGuardianPhone
                  : cachedUser.parentGuardianPhone,
              role: normalizeUserRole(realtimeRole ?? profile.role ?? cachedUser.role),
            };
            setUser(nextUser);
            try {
              localStorage.setItem(
                userCacheKey(firebaseUser.uid),
                JSON.stringify(nextUser),
              );
            } catch (error) {
              showError(error, "Cache user profile", "DB_SAVE_FAILED");
            }

            unsubscribeProfile = onSnapshot(
              doc(db, "users", firebaseUser.uid),
              (userDoc) => {
                if (activeUserId !== firebaseUser.uid) return;
                const profileData = userDoc.exists() ? userDoc.data() : {};
                const updatedUser: User = {
                  ...nextUser,
                  name: getProfileName(profileData, nextUser.name),
                  department: profileData.department || nextUser.department,
                  faculty:
                    typeof profileData.faculty === "string"
                      ? profileData.faculty
                      : undefined,
                  level: profileData.level || nextUser.level,
                  phone:
                    typeof profileData.phone === "string"
                      ? profileData.phone
                      : nextUser.phone,
                  firstName:
                    typeof profileData.firstName === "string"
                      ? profileData.firstName
                      : nextUser.firstName,
                  lastName:
                    typeof profileData.lastName === "string"
                      ? profileData.lastName
                      : nextUser.lastName,
                  gender:
                    typeof profileData.gender === "string"
                      ? profileData.gender
                      : nextUser.gender,
                  dateOfBirth:
                    typeof profileData.dateOfBirth === "string"
                      ? profileData.dateOfBirth
                      : nextUser.dateOfBirth,
                  parentGuardianPhone:
                    typeof profileData.parentGuardianPhone === "string"
                      ? profileData.parentGuardianPhone
                      : nextUser.parentGuardianPhone,
                };
                setUser(updatedUser);
                try {
                  localStorage.setItem(
                    userCacheKey(firebaseUser.uid),
                    JSON.stringify(updatedUser),
                  );
                } catch (error) {
                  showError(error, "Cache user profile", "DB_SAVE_FAILED");
                }
              },
              (error) =>
                showError(error, "Load user profile", "DB_PERMISSION_DENIED"),
            );
            setLoading(false);
          })().catch((error) => {
            showError(error, "Load user profile", "DB_PERMISSION_DENIED");
            if (activeUserId === firebaseUser.uid) setLoading(false);
          });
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
    let unsubscribeRole: (() => void) | undefined;
    const subscribeToRole = () => {
      if (navigator.onLine === false || unsubscribeRole) return;
      unsubscribeRole = onValue(
        ref(realtimeDb, `users/${user.id}/role`),
        (snapshot) => {
          setUser((current) => {
            if (!current) return current;
            return {
              ...current,
              role: snapshot.exists()
                ? normalizeUserRole(snapshot.val())
                : current.role,
            };
          });
        },
        (error) => showError(error, "Load user role", "DB_PERMISSION_DENIED"),
      );
    };
    subscribeToRole();
    window.addEventListener("online", subscribeToRole);
    return () => {
      window.removeEventListener("online", subscribeToRole);
      unsubscribeRole?.();
    };
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    let requestInFlight = false;

    const enforceOfflineLimit = () => {
      try {
        setOfflineAccessExpired(!getOfflineCheckInStatus(user.id).allowed);
      } catch (error) {
        showError(error, "Check offline session age", "AUTH_NETWORK");
        setOfflineAccessExpired(true);
      }
    };

    const checkDeviceSession = async () => {
      if (!active || requestInFlight) return;
      if (navigator.onLine === false) {
        enforceOfflineLimit();
        return;
      }
      if (document.visibilityState !== "visible") return;

      requestInFlight = true;
      try {
        await heartbeatDeviceSession();
        if (active) {
          setDeviceLockMessage(null);
          setOfflineAccessExpired(false);
        }
      } catch (error) {
        if (error instanceof Error && error.name === "DEVICE_LOCKED") {
          setDeviceLockMessage(DEVICE_LOCK_MESSAGE);
          setUser(null);
          setLoading(false);
          await signOut(auth).catch((signOutError) =>
            showError(signOutError, "Sign out locked session", "AUTH_NETWORK"),
          );
        } else if (isSessionNetworkError(error)) {
          enforceOfflineLimit();
        } else {
          showError(error, "Refresh device session", "AUTH_NETWORK");
        }
      } finally {
        requestInFlight = false;
      }
    };

    const onOnline = () => void checkDeviceSession();
    const onOffline = () => enforceOfflineLimit();
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void checkDeviceSession();
      }
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    document.addEventListener("visibilitychange", onVisibilityChange);
    const intervalId = window.setInterval(
      () => void checkDeviceSession(),
      3 * 60 * 1000,
    );
    void checkDeviceSession();

    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [user?.id]);

  // Load catalogs from the last successful online refresh when offline.
  useEffect(() => {
    const cachedCourses = localStorage.getItem("absu_catalog_courses");
    const cachedFaculties = localStorage.getItem("absu_catalog_faculties");
    const cachedDepartments = localStorage.getItem("absu_catalog_departments");
    const cachedAcademicYears = localStorage.getItem(
      "absu_catalog_academic_years",
    );
    if (cachedCourses) setCourses(JSON.parse(cachedCourses));
    if (cachedFaculties) {
      setFaculties(sortCatalogByOrder(JSON.parse(cachedFaculties)));
    }
    if (cachedDepartments) {
      setDepartments(sortCatalogByOrder(JSON.parse(cachedDepartments)));
    }
    if (cachedAcademicYears) {
      setAcademicYears(sortCatalogByOrder(JSON.parse(cachedAcademicYears)));
    }

    if (navigator.onLine === false) {
      if (!cachedCourses) setCourses([]);
      setLoadingCourses(false);
      setLoadingAdminEntities(false);
      return;
    }

    const loadCourses = async () => {
      try {
        const fetchedCourses = await fetchCoursesFromFirestore();
        const nextCourses = fetchedCourses.map((course) => ({
          ...course,
          years: [],
        }));
        setCourses(nextCourses);
        localStorage.setItem(
          "absu_catalog_courses",
          JSON.stringify(nextCourses),
        );
      } catch (error) {
        showError(error, "Load courses", "CATALOG_LOAD_FAILED");
        if (!cachedCourses) setCourses(MOCK_COURSES);
      } finally {
        setLoadingCourses(false);
      }
    };
    loadCourses();
  }, []);

  // Load admin entities from Firestore  fix: enable offline student exam flow
  useEffect(() => {
    if (navigator.onLine === false) {
      setLoadingAdminEntities(false);
      return;
    }

    const loadAdminEntities = async () => {
      try {
        const [fetchedFaculties, fetchedDepartments, fetchedAcademicYears] =
          await Promise.all([
            fetchFacultiesFromFirestore(),
            fetchDepartmentsFromFirestore(),
            fetchAcademicYearsFromFirestore(),
          ]);

        const sortedFaculties = sortCatalogByOrder(fetchedFaculties);
        const sortedDepartments = sortCatalogByOrder(fetchedDepartments);
        const sortedAcademicYears = sortCatalogByOrder(fetchedAcademicYears);
        setFaculties(sortedFaculties);
        setDepartments(sortedDepartments);
        setAcademicYears(sortedAcademicYears);
        localStorage.setItem(
          "absu_catalog_faculties",
          JSON.stringify(sortedFaculties),
        );
        localStorage.setItem(
          "absu_catalog_departments",
          JSON.stringify(sortedDepartments),
        );
        localStorage.setItem(
          "absu_catalog_academic_years",
          JSON.stringify(sortedAcademicYears),
        );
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
    phone = "",
  ) => {
    pendingSignupProfile.current = true;
    try {
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        email,
        password,
      );
      const firebaseUser = userCredential.user;
      const profile = {
        uid: firebaseUser.uid,
        name: name.trim(),
        email: email.trim().toLowerCase(),
        department,
        level,
        phone: phone.trim(),
        role,
        createdAt: Date.now(),
      };

      await Promise.all([
        setDoc(doc(db, "users", firebaseUser.uid), profile, { merge: true }),
        update(ref(realtimeDb, `users/${firebaseUser.uid}`), { role }),
      ]);
      const newUser: User = {
        id: firebaseUser.uid,
        name: profile.name,
        email: profile.email,
        department,
        level,
        phone: profile.phone,
        role,
      };
      setUser(newUser);
      try {
        localStorage.setItem(
          userCacheKey(firebaseUser.uid),
          JSON.stringify(newUser),
        );
      } catch (error) {
        showError(error, "Cache user profile", "DB_SAVE_FAILED");
      }
    } catch (error) {
      pendingSignupProfile.current = false;
      setLoading(false);
      throw error;
    } finally {
      pendingSignupProfile.current = false;
      setLoading(false);
    }
  };

  const login = async (email: string, password: string) => {
    setDeviceLockMessage(null);
    setOfflineAccessExpired(false);
    await signInWithEmailAndPassword(auth, email, password);
  };

  const logout = async (clearUserData = false) => {
    let releaseUnavailable = navigator.onLine === false;
    let releaseError: unknown = null;
    if (!releaseUnavailable && auth.currentUser) {
      try {
        await releaseDeviceSession();
      } catch (error) {
        if (isSessionNetworkError(error) || navigator.onLine === false) {
          releaseUnavailable = true;
        } else {
          releaseError = error;
        }
      }
    }

    setUser(null);
    setDeviceLockMessage(null);
    setOfflineAccessExpired(false);
    setHasSeenOnboarding(false);
    if (clearUserData) {
      setSessions([]);
      setProgress({});
      setSavedQuestions([]);
      setDownloadedCourses([]);
      setUploadedMaterials([]);
      setLeaderboard([]);
    }
    sessionStorage.removeItem("absu_onboarding");
    await signOut(auth);
    if (releaseUnavailable) {
      showAppSuccess(
        "Logged out",
        "Your account stays tied to this phone until it reconnects.",
      );
    } else if (releaseError) {
      showError(releaseError, "Release device session", "AUTH_NETWORK");
    }
  };

  const clearDeviceLockMessage = () => setDeviceLockMessage(null);

  const completeOnboarding = () => {
    setHasSeenOnboarding(true);
    sessionStorage.setItem("absu_onboarding", "true");
  };

  const saveStudentProfile = async (profile: {
    faculty: string;
    department: string;
    level: string;
  }) => {
    const currentUser = auth.currentUser;
    if (!currentUser) throw new Error("You must be signed in to save your profile.");

    await saveAcademicProfile(profile);
    setUser((current) => {
      if (!current) return current;
      const updatedUser = { ...current, ...profile };
      try {
        localStorage.setItem(userCacheKey(current.id), JSON.stringify(updatedUser));
      } catch (error) {
        showError(error, "Cache user profile", "DB_SAVE_FAILED");
      }
      return updatedUser;
    });
  };

  const saveProfileDetails = async (profile: EditableProfile) => {
    const currentUser = auth.currentUser;
    if (!currentUser) throw new Error("You must be signed in to save your profile.");
    if (navigator.onLine === false) {
      throw new Error("Connect to the internet before saving profile changes.");
    }

    await updateDoc(doc(db, "users", currentUser.uid), profile);
    setUser((current) => {
      if (!current) return current;
      const updatedUser = {
        ...current,
        ...profile,
        name: `${profile.firstName} ${profile.lastName}`.trim()   ,
      };
      try {
        localStorage.setItem(userCacheKey(current.id), JSON.stringify(updatedUser));
      } catch (error) {
        showError(error, "Cache user profile", "DB_SAVE_FAILED");
      }
      return updatedUser;
    });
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
    const finishedSession = updatedSessions.find((item) => item.id === sessionId);
    if (finishedSession?.endTime) {
      const pendingAttempts = JSON.parse(
        localStorage.getItem("absu_pending_attempts") || "[]",
      ) as { id: string; endTime: number; score: number }[];
      const withoutCurrentAttempt = pendingAttempts.filter(
        (attempt) => attempt.id !== sessionId,
      );
      localStorage.setItem(
        "absu_pending_attempts",
        JSON.stringify([
          ...withoutCurrentAttempt,
          {
            id: sessionId,
            endTime: finishedSession.endTime,
            score,
          },
        ]),
      );
    }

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

    if (isDownloaded) {
      await removeOfflineQuestionsForCourse(courseId);
      localStorage.removeItem(`absu_offline_questions_${courseId}`);
      const updated = downloadedCourses.filter((id) => id !== courseId);
      setDownloadedCourses(updated);
      localStorage.setItem("absu_downloaded", JSON.stringify(updated));
      return;
    }

    if (navigator.onLine === false) {
      throw new Error("Connect to the internet to download this course");
    }

    const questions = await fetchQuestionsForCourseFromFirestore(courseId);
    await saveOfflineQuestionsForCourse(courseId, questions);
    const verifiedQuestions = await getOfflineQuestionsForCourse(courseId);
    if (
      verifiedQuestions.length !== questions.length ||
      verifiedQuestions.some((question) => question.courseId !== courseId)
    ) {
      throw new Error("Course questions could not be verified for offline use");
    }

    const savedCourseIds = JSON.parse(
      localStorage.getItem("absu_downloaded") || "[]",
    ) as string[];
    const updated = savedCourseIds.includes(courseId)
      ? savedCourseIds
      : [...savedCourseIds, courseId];
    localStorage.setItem("absu_downloaded", JSON.stringify(updated));
    setDownloadedCourses(updated);
  };

  const getOfflineQuestions = async (
    courseId: string,
  ): Promise<StoredQuestion[]> => {
    return getOfflineQuestionsForCourse(courseId);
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
      figures?: StoredQuestionFigure[];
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
    const offlineQuestions = async () =>
      (await getOfflineQuestionsForCourse(courseId)).filter(
        (question) => !year || String(question.year) === year,
      );
    if (navigator.onLine === false) return offlineQuestions();

    try {
      return await fetchQuestionsForCourseFromFirestore(courseId, year);
    } catch (error) {
      const cachedQuestions = await offlineQuestions();
      if (cachedQuestions.length) return cachedQuestions;
      throw error;
    }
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
        order: nextLocalCatalogOrder(faculties),
        createdAt: Date.now(),
      };
      setFaculties((prev) => sortCatalogByOrder([...prev, newFaculty]));
    } catch (error) {
      console.error("Error adding faculty:", error);
      throw error;
    }
  };

  const updateFaculty = async (
    facultyId: string,
    updates: { name?: string; order?: number },
  ) => {
    try {
      await updateFacultyInFirestore(facultyId, updates);
      setFaculties((prev) =>
        sortCatalogByOrder(
          prev.map((faculty) =>
            faculty.id === facultyId ? { ...faculty, ...updates } : faculty,
          ),
        ),
      );
    } catch (error) {
      console.error("Error updating faculty:", error);
      throw error;
    }
  };

  const reorderFaculties = async (facultyIds: string[]) => {
    try {
      await reorderCatalogItemsInFirestore("faculties", facultyIds);
      const orders = new Map(facultyIds.map((id, order) => [id, order]));
      setFaculties((prev) =>
        sortCatalogByOrder(
          prev.map((faculty) => ({
            ...faculty,
            order: orders.get(faculty.id) ?? faculty.order,
          })),
        ),
      );
    } catch (error) {
      console.error("Error reordering faculties:", error);
      throw error;
    }
  };

  const getFacultyDeleteImpact = async (facultyId: string) => {
    try {
      return await getFacultyDeleteImpactFromFirestore(facultyId);
    } catch (error) {
      console.error("Error checking faculty delete impact:", error);
      throw error;
    }
  };

  const deleteFaculty = async (facultyId: string) => {
    try {
      const deletedDepartmentIds = new Set(
        departments
          .filter((department) => department.facultyId === facultyId)
          .map((department) => department.id),
      );
      const deletedCourseIds = await deleteFacultyFromFirestore(facultyId);
      setFaculties((prev) => prev.filter((f) => f.id !== facultyId));
      setDepartments((prev) =>
        prev.filter((department) => department.facultyId !== facultyId),
      );
      setCourses((prev) =>
        prev
          .filter((course) => !deletedCourseIds.includes(course.id))
          .map((course) => ({
            ...course,
            borrowedDepartments: course.borrowedDepartments?.filter(
              (departmentId) => !deletedDepartmentIds.has(departmentId),
            ),
          })),
      );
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
        order: nextLocalCatalogOrder(departments),
        createdAt: Date.now(),
      };
      setDepartments((prev) => sortCatalogByOrder([...prev, newDepartment]));
    } catch (error) {
      console.error("Error adding department:", error);
      throw error;
    }
  };

  const updateDepartment = async (
    departmentId: string,
    updates: { name?: string; facultyId?: string; order?: number },
  ) => {
    try {
      await updateDepartmentInFirestore(departmentId, updates);
      setDepartments((prev) =>
        sortCatalogByOrder(
          prev.map((department) =>
            department.id === departmentId
              ? { ...department, ...updates }
              : department,
          ),
        ),
      );
    } catch (error) {
      console.error("Error updating department:", error);
      throw error;
    }
  };

  const reorderDepartments = async (departmentIds: string[]) => {
    try {
      await reorderCatalogItemsInFirestore("departments", departmentIds);
      const orders = new Map(departmentIds.map((id, order) => [id, order]));
      setDepartments((prev) =>
        sortCatalogByOrder(
          prev.map((department) => ({
            ...department,
            order: orders.get(department.id) ?? department.order,
          })),
        ),
      );
    } catch (error) {
      console.error("Error reordering departments:", error);
      throw error;
    }
  };

  const getDepartmentDeleteImpact = async (departmentId: string) => {
    try {
      return await getDepartmentDeleteImpactFromFirestore(departmentId);
    } catch (error) {
      console.error("Error checking department delete impact:", error);
      throw error;
    }
  };

  const getDepartmentMoveImpact = async (
    departmentId: string,
    nextFacultyId: string,
  ) => {
    try {
      return await getDepartmentMoveImpactFromFirestore(
        departmentId,
        nextFacultyId,
      );
    } catch (error) {
      console.error("Error checking department move impact:", error);
      throw error;
    }
  };

  const deleteDepartment = async (departmentId: string) => {
    try {
      const deletedCourseIds =
        await deleteDepartmentFromFirestore(departmentId);
      setDepartments((prev) => prev.filter((d) => d.id !== departmentId));
      setCourses((prev) =>
        prev
          .filter((course) => !deletedCourseIds.includes(course.id))
          .map((course) => ({
            ...course,
            borrowedDepartments: course.borrowedDepartments?.filter(
              (id) => id !== departmentId,
            ),
          })),
      );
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
        order: nextLocalCatalogOrder(academicYears),
        createdAt: Date.now(),
      };
      setAcademicYears((prev) => sortCatalogByOrder([...prev, newYear]));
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

  const reorderAcademicYears = async (yearIds: string[]) => {
    try {
      await reorderCatalogItemsInFirestore("academicYears", yearIds);
      const orders = new Map(yearIds.map((id, order) => [id, order]));
      setAcademicYears((prev) =>
        sortCatalogByOrder(
          prev.map((year) => ({
            ...year,
            order: orders.get(year.id) ?? year.order,
          })),
        ),
      );
    } catch (error) {
      console.error("Error reordering academic years:", error);
      throw error;
    }
  };

  const getAcademicYearDeleteImpact = async (yearId: string) => {
    try {
      return await getAcademicYearDeleteImpactFromFirestore(yearId);
    } catch (error) {
      console.error("Error checking year delete impact:", error);
      throw error;
    }
  };

  const updateAcademicYear = async (
    yearId: string,
    updates: { year?: string; isActive?: boolean; order?: number },
  ) => {
    try {
      await updateAcademicYearInFirestore(yearId, updates);
      setAcademicYears((prev) =>
        sortCatalogByOrder(
          prev.map((y) => (y.id === yearId ? { ...y, ...updates } : y)),
        ),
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

  const refreshCourses = async () => {
    const fetchedCourses = await fetchCoursesFromFirestore();
    const nextCourses = fetchedCourses.map((course) => ({
      ...course,
      years: [],
    }));
    setCourses(nextCourses);
    localStorage.setItem("absu_catalog_courses", JSON.stringify(nextCourses));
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

  // Keep attempts in local storage until their leaderboard update is accepted.
  useEffect(() => {
    if (!user?.id) {
      setLeaderboard([]);
      return;
    }

    const boardRef = ref(realtimeDb, "leaderboard");
    let unsubscribeBoard: (() => void) | undefined;
    let isSyncing = false;

    const syncPendingAttempts = async () => {
      if (navigator.onLine === false || isSyncing) return;
      const pendingAttempts = JSON.parse(
        localStorage.getItem("absu_pending_attempts") || "[]",
      ) as { id: string; endTime: number; score: number }[];
      if (!pendingAttempts.length) return;

      isSyncing = true;
      try {
        const updates: Record<string, unknown> = {
          userName: user.name,
          department: user.department,
          level: user.level,
        };
        pendingAttempts.forEach((attempt) => {
          updates[`attempts/${attempt.id}`] = {
            endTime: attempt.endTime,
            score: attempt.score,
          };
        });
        await update(ref(realtimeDb, `leaderboard/${user.id}`), updates);

        const syncedIds = new Set(pendingAttempts.map((attempt) => attempt.id));
        const remainingAttempts = (
          JSON.parse(
            localStorage.getItem("absu_pending_attempts") || "[]",
          ) as { id: string; endTime: number; score: number }[]
        ).filter((attempt) => !syncedIds.has(attempt.id));
        localStorage.setItem(
          "absu_pending_attempts",
          JSON.stringify(remainingAttempts),
        );
      } catch (error) {
        showError(error, "Sync offline attempts", "DB_SAVE_FAILED");
      } finally {
        isSyncing = false;
      }
    };

    const subscribeToLeaderboard = () => {
      if (navigator.onLine === false || unsubscribeBoard) return;
      unsubscribeBoard = onValue(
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
        (error) =>
          showError(error, "Load leaderboard", "QUESTIONS_LOAD_FAILED"),
      );
    };
    const handleOnline = () => {
      subscribeToLeaderboard();
      void syncPendingAttempts();
    };

    handleOnline();
    window.addEventListener("online", handleOnline);
    return () => {
      window.removeEventListener("online", handleOnline);
      unsubscribeBoard?.();
    };
  }, [sessions, user]);

  const value: AppContextType = {
    user,
    isAuthenticated: !!user,
    loading,
    deviceLockMessage,
    offlineAccessExpired,
    hasSeenOnboarding,
    login,
    clearDeviceLockMessage,
    signup,
    logout,
    completeOnboarding,
    saveStudentProfile,
    saveProfileDetails,
    courses,
    loadingCourses,
    refreshCourses,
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
    updateFaculty,
    reorderFaculties,
    getFacultyDeleteImpact,
    deleteFaculty,
    addDepartment,
    updateDepartment,
    reorderDepartments,
    getDepartmentDeleteImpact,
    getDepartmentMoveImpact,
    deleteDepartment,
    getDepartmentsByFaculty,
    addAcademicYear,
    reorderAcademicYears,
    getAcademicYearDeleteImpact,
    deleteAcademicYear,
    updateAcademicYear,
    addCourse,
    updateCourse,
    deleteCourse,
    getOfflineQuestions,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};
