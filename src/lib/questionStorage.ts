import {
  collection,
  doc,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "./firebase";

const OFFLINE_DB_NAME = "arcada-offline";
const OFFLINE_DB_VERSION = 2;
const OFFLINE_QUESTIONS_STORE = "questions";
const DEVICE_IDS_STORE = "deviceIds";
const DEVICE_ID_STORAGE_KEY = "arcada-device-id";
const DEVICE_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function openOfflineDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("Offline storage is not available in this browser"));
  }

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(OFFLINE_DB_NAME, OFFLINE_DB_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(OFFLINE_QUESTIONS_STORE)) {
        database.createObjectStore(OFFLINE_QUESTIONS_STORE);
      }
      if (!database.objectStoreNames.contains(DEVICE_IDS_STORE)) {
        database.createObjectStore(DEVICE_IDS_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error || new Error("Could not open offline storage"));
  });
}

function createDeviceId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();

  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0"));
  return [
    hex.slice(0, 4).join(""),
    hex.slice(4, 6).join(""),
    hex.slice(6, 8).join(""),
    hex.slice(8, 10).join(""),
    hex.slice(10, 16).join(""),
  ].join("-");
}

async function readDeviceIdFromIndexedDb(): Promise<string | null> {
  const database = await openOfflineDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(DEVICE_IDS_STORE, "readonly");
    const request = transaction.objectStore(DEVICE_IDS_STORE).get("device-id");
    request.onsuccess = () => {
      const value = request.result;
      resolve(
        typeof value === "string" && DEVICE_ID_PATTERN.test(value)
          ? value
          : null,
      );
    };
    request.onerror = () =>
      reject(request.error || new Error("Could not read the device ID"));
    transaction.oncomplete = () => database.close();
    transaction.onerror = () => {
      database.close();
      reject(transaction.error || new Error("Could not read the device ID"));
    };
    transaction.onabort = () => {
      database.close();
      reject(transaction.error || new Error("Device ID read was aborted"));
    };
  });
}

async function saveDeviceIdToIndexedDb(deviceId: string): Promise<void> {
  const database = await openOfflineDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(DEVICE_IDS_STORE, "readwrite");
    transaction.objectStore(DEVICE_IDS_STORE).put(deviceId, "device-id");
    transaction.oncomplete = () => {
      database.close();
      resolve();
    };
    transaction.onerror = () => {
      database.close();
      reject(transaction.error || new Error("Could not save the device ID"));
    };
    transaction.onabort = () => {
      database.close();
      reject(transaction.error || new Error("Device ID save was aborted"));
    };
  });
}

export async function getOrCreateDeviceId(): Promise<string> {
  let localStorageId: string | null = null;
  try {
    const value = localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (value && DEVICE_ID_PATTERN.test(value)) localStorageId = value;
  } catch (error) {
    console.warn("Could not read the local device ID backup:", error);
  }

  let indexedDbId: string | null = null;
  try {
    indexedDbId = await readDeviceIdFromIndexedDb();
  } catch (error) {
    console.warn("Could not read the device ID from IndexedDB:", error);
  }

  const deviceId = indexedDbId || localStorageId || createDeviceId();
  let localStorageSaved = false;
  try {
    localStorage.setItem(DEVICE_ID_STORAGE_KEY, deviceId);
    localStorageSaved = true;
  } catch (error) {
    console.warn("Could not save the local device ID backup:", error);
  }

  let indexedDbSaved = false;
  try {
    await saveDeviceIdToIndexedDb(deviceId);
    indexedDbSaved = true;
  } catch (error) {
    console.warn("Could not save the device ID to IndexedDB:", error);
  }

  if (!localStorageSaved && !indexedDbSaved) {
    throw new Error("This device could not save its sign-in ID.");
  }
  return deviceId;
}

async function readOfflineQuestionRecord(
  courseId: string,
): Promise<StoredQuestion[] | undefined> {
  const database = await openOfflineDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(
      OFFLINE_QUESTIONS_STORE,
      "readonly",
    );
    const request = transaction
      .objectStore(OFFLINE_QUESTIONS_STORE)
      .get(courseId);
    request.onsuccess = () =>
      resolve(request.result as StoredQuestion[] | undefined);
    request.onerror = () =>
      reject(request.error || new Error("Could not read offline questions"));
    transaction.oncomplete = () => database.close();
    transaction.onerror = () => {
      database.close();
      reject(transaction.error || new Error("Could not read offline questions"));
    };
    transaction.onabort = () => {
      database.close();
      reject(transaction.error || new Error("Offline question read was aborted"));
    };
  });
}

export async function getOfflineQuestionsForCourse(
  courseId: string,
): Promise<StoredQuestion[]> {
  return (await readOfflineQuestionRecord(courseId)) || [];
}

export async function saveOfflineQuestionsForCourse(
  courseId: string,
  questions: StoredQuestion[],
): Promise<void> {
  if (!questions.length) {
    throw new Error("No questions were found to save for this course");
  }

  const database = await openOfflineDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(
      OFFLINE_QUESTIONS_STORE,
      "readwrite",
    );
    transaction.objectStore(OFFLINE_QUESTIONS_STORE).put(questions, courseId);
    transaction.oncomplete = () => {
      database.close();
      resolve();
    };
    transaction.onerror = () => {
      database.close();
      reject(transaction.error || new Error("Could not save offline questions"));
    };
    transaction.onabort = () => {
      database.close();
      reject(transaction.error || new Error("Offline question save was aborted"));
    };
  });

  const savedQuestions = await getOfflineQuestionsForCourse(courseId);
  if (
    savedQuestions.length !== questions.length ||
    savedQuestions.some((question) => question.courseId !== courseId)
  ) {
    throw new Error("Saved questions could not be verified in offline storage");
  }
}

export async function removeOfflineQuestionsForCourse(
  courseId: string,
): Promise<void> {
  const database = await openOfflineDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(
      OFFLINE_QUESTIONS_STORE,
      "readwrite",
    );
    transaction.objectStore(OFFLINE_QUESTIONS_STORE).delete(courseId);
    transaction.oncomplete = () => {
      database.close();
      resolve();
    };
    transaction.onerror = () => {
      database.close();
      reject(transaction.error || new Error("Could not remove offline questions"));
    };
    transaction.onabort = () => {
      database.close();
      reject(transaction.error || new Error("Offline question removal was aborted"));
    };
  });
}

// ====================== INTERFACES ======================
export interface StoredQuestion {
  id: string;
  courseId: string;
  courseCode?: string;
  year: string;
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
  createdBy?: string;
  createdAt: any;
}

export interface StoredCourse {
  id: string;
  code: string;
  title: string;
  semester: string;
  level: string;
  department: string;
  borrowedDepartments?: string[];
  createdAt: any;
}

export interface StoredFaculty {
  id: string;
  name: string;
  createdAt: any;
}

export interface StoredDepartment {
  id: string;
  name: string;
  facultyId: string;
  createdAt: any;
}

export interface StoredAcademicYear {
  id: string;
  year: string;
  isActive: boolean;
  createdAt: any;
}

// ====================== QUESTION MANAGEMENT ======================
export async function saveQuestionSetToFirestore(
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
    courseCode?: string;
  }[],
  createdBy?: string,
): Promise<void> {
  const batch = questions.map((q) =>
    addDoc(collection(db, "questions"), {
      courseId,
      courseCode: q.courseCode,
      year,
      questionNumber: q.questionNumber,
      question: q.question.trim(),
      options: q.options.map((opt) => opt.trim()),
      correctAnswer: q.correctAnswer,
      explanation: q.explanation.trim(),
      type: q.type ?? q.examFormat ?? "objective",
      modelAnswer: q.modelAnswer?.trim() || "",
      markingPoints: q.markingPoints?.trim() || "",
      needsReview: q.needsReview ?? false,
      typeAssumed: q.typeAssumed ?? false,
      category: q.category?.trim(),
      examFormat: q.type ?? q.examFormat ?? "objective",
      faculty: q.faculty,
      department: q.department,
      createdBy,
      createdAt: serverTimestamp(),
    }),
  );

  await Promise.all(batch);
}

export async function fetchQuestionsForCourse(
  courseId: string,
  year?: string,
): Promise<StoredQuestion[]> {
  const constraints = [where("courseId", "==", courseId)];
  if (year) {
    constraints.push(where("year", "==", year));
  }

  const q = query(collection(db, "questions"), ...constraints);
  const querySnapshot = await getDocs(q);
  const questions = querySnapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  })) as StoredQuestion[];

  return questions.sort((a, b) => a.questionNumber - b.questionNumber);
}

export async function fetchQuestionSetFromFirestore(
  courseId: string,
  year: string,
): Promise<StoredQuestion[]> {
  return await fetchQuestionsForCourse(courseId, year);
}

export async function fetchAllQuestionsFromFirestore(): Promise<StoredQuestion[]> {
  const querySnapshot = await getDocs(collection(db, "questions"));
  return querySnapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  })) as StoredQuestion[];
}

export async function updateQuestionInFirestore(
  questionId: string,
  updates: Partial<StoredQuestion>,
): Promise<void> {
  await updateDoc(doc(db, "questions", questionId), {
    ...updates,
    question: updates.question?.trim(),
    explanation: updates.explanation?.trim(),
    category: updates.category?.trim(),
    options: updates.options?.map((opt) => opt.trim()),
  });
}

export async function fetchAvailableCourseSessionYearsFromFirestore(
  courseId: string,
): Promise<{ year: string; questionCount: number }[]> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return getOfflineSessionYears(courseId);
  }

  const q = query(
    collection(db, "questions"),
    where("courseId", "==", courseId),
  );

  try {
    const querySnapshot = await getDocs(q);
    const yearCounts = new Map<string, number>();

    querySnapshot.docs.forEach((document) => {
      const data = document.data();
      const year = String(data.year || "");
      if (!year) return;
      yearCounts.set(year, (yearCounts.get(year) || 0) + 1);
    });

    return Array.from(yearCounts.entries())
      .map(([year, questionCount]) => ({ year, questionCount }))
      .sort((a, b) => Number(b.year) - Number(a.year));
  } catch (error) {
    const offlineYears = await getOfflineSessionYears(courseId);
    if (offlineYears.length) return offlineYears;
    throw error;
  }
}

async function getOfflineSessionYears(
  courseId: string,
): Promise<{ year: string; questionCount: number }[]> {
  const questions = await getOfflineQuestionsForCourse(courseId);
  const yearCounts = new Map<string, number>();
  questions.forEach((question) => {
    const year = String(question.year || "");
    if (year) yearCounts.set(year, (yearCounts.get(year) || 0) + 1);
  });
  return Array.from(yearCounts.entries())
    .map(([year, questionCount]) => ({ year, questionCount }))
    .sort((a, b) => Number(b.year) - Number(a.year));
}

// ====================== COURSE MANAGEMENT ======================
export async function fetchCoursesFromFirestore(): Promise<StoredCourse[]> {
  const querySnapshot = await getDocs(collection(db, "courses"));
  return querySnapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  })) as StoredCourse[];
}

export async function addCourseToFirestore(
  code: string,
  title: string,
  semester: string,
  level: string,
  department: string,
): Promise<string> {
  const docRef = await addDoc(collection(db, "courses"), {
    code: code.trim(),
    title: title.trim(),
    semester: semester.trim(),
    level: level.trim(),
    department: department.trim(),
    createdAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function updateCourseInFirestore(
  courseId: string,
  updates: {
    code?: string;
    title?: string;
    semester?: string;
    level?: string;
    department?: string;
    borrowedDepartments?: string[];
  },
): Promise<void> {
  await updateDoc(doc(db, "courses", courseId), updates);
}

export async function deleteCourseFromFirestore(courseId: string): Promise<void> {
  await deleteDoc(doc(db, "courses", courseId));
}

// ====================== FACULTY MANAGEMENT ======================
export async function fetchFacultiesFromFirestore(): Promise<StoredFaculty[]> {
  const querySnapshot = await getDocs(collection(db, "faculties"));
  return querySnapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  })) as StoredFaculty[];
}

export async function addFacultyToFirestore(name: string): Promise<string> {
  const docRef = await addDoc(collection(db, "faculties"), {
    name: name.trim(),
    createdAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function deleteFacultyFromFirestore(facultyId: string): Promise<void> {
  await deleteDoc(doc(db, "faculties", facultyId));
}

// ====================== DEPARTMENT MANAGEMENT ======================
export async function fetchDepartmentsFromFirestore(): Promise<StoredDepartment[]> {
  const querySnapshot = await getDocs(collection(db, "departments"));
  return querySnapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  })) as StoredDepartment[];
}

export async function fetchDepartmentsByFacultyFromFirestore(
  facultyId: string,
): Promise<StoredDepartment[]> {
  const q = query(
    collection(db, "departments"),
    where("facultyId", "==", facultyId),
  );
  const querySnapshot = await getDocs(q);
  return querySnapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  })) as StoredDepartment[];
}

export async function addDepartmentToFirestore(
  name: string,
  facultyId: string,
): Promise<string> {
  const docRef = await addDoc(collection(db, "departments"), {
    name: name.trim(),
    facultyId,
    createdAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function deleteDepartmentFromFirestore(departmentId: string): Promise<void> {
  await deleteDoc(doc(db, "departments", departmentId));
}

// ====================== ACADEMIC YEAR MANAGEMENT ======================
export async function fetchAcademicYearsFromFirestore(): Promise<StoredAcademicYear[]> {
  const querySnapshot = await getDocs(collection(db, "academicYears"));
  return querySnapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  })) as StoredAcademicYear[];
}

export async function addAcademicYearToFirestore(
  year: string,
  isActive: boolean = false,
): Promise<string> {
  const docRef = await addDoc(collection(db, "academicYears"), {
    year: year.trim(),
    isActive,
    createdAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function updateAcademicYearInFirestore(
  yearId: string,
  updates: { year?: string; isActive?: boolean },
): Promise<void> {
  await updateDoc(doc(db, "academicYears", yearId), updates);
}

export async function deleteAcademicYearFromFirestore(yearId: string): Promise<void> {
  await deleteDoc(doc(db, "academicYears", yearId));
}