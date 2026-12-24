import {
  collection,
  doc,
  getDoc,
  getCountFromServer,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  serverTimestamp,
  limit,
  runTransaction,
  startAfter,
  writeBatch,
  increment,
} from "firebase/firestore";
import type {
  DocumentData,
  QueryConstraint,
  QueryDocumentSnapshot,
  WriteBatch,
} from "firebase/firestore";
import { db } from "./firebase";
import { requestAuthenticatedApi } from "./account";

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
  figures?: StoredQuestionFigure[];
  examFormat?: "objective" | "theory";
  faculty?: string;
  department?: string;
  createdBy?: string;
  updatedAt?: any;
  updatedBy?: string;
  copyGroupId?: string;
  sourceQuestionId?: string;
  createdAt: any;
}

export interface StoredQuestionFigure {
  url: string;
  secure_url?: string;
  public_id?: string;
  alt?: string;
  placement?: string;
  page?: number;
  variant?: string;
  [key: string]: unknown;
}

export type NewStoredQuestion = Omit<StoredQuestion, "id" | "createdAt">;

export interface StoredQuestionPage {
  questions: StoredQuestion[];
  lastDocument: QueryDocumentSnapshot<DocumentData> | null;
}

export interface StoredCourse {
  id: string;
  code: string;
  title: string;
  semester: string;
  level: string;
  department: string;
  questionCount?: number;
  borrowedDepartments?: string[];
  copiedFrom?: string;
  createdAt: any;
}

export interface StoredFaculty {
  id: string;
  name: string;
  order?: number;
  createdAt: any;
}

export interface StoredDepartment {
  id: string;
  name: string;
  facultyId: string;
  order?: number;
  createdAt: any;
}

export interface StoredAcademicYear {
  id: string;
  year: string;
  isActive: boolean;
  order?: number;
  createdAt: any;
}

export interface CatalogDeleteImpact {
  departments: number;
  courses: number;
  questions: number;
}

export interface DepartmentMoveImpact {
  affectedStudents: number;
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
    figures?: StoredQuestionFigure[];
    examFormat?: "objective" | "theory";
    faculty?: string;
    department?: string;
    courseCode?: string;
  }[],
  createdBy?: string,
): Promise<void> {
  if (!questions.length) return;

  const courseRef = doc(db, "courses", courseId);
  const questionRefs = questions.map(() => doc(collection(db, "questions")));
  const chunks: number[][] = [];
  for (let index = 0; index < questions.length; index += 499) {
    chunks.push(
      Array.from(
        { length: Math.min(499, questions.length - index) },
        (_, offset) => index + offset,
      ),
    );
  }

  for (let chunkIndex = 0; chunkIndex < chunks.length; chunkIndex += 1) {
    const chunk = chunks[chunkIndex];
    if (chunkIndex === 0) {
      await runTransaction(db, async (transaction) => {
        const courseSnapshot = await transaction.get(courseRef);
        if (!courseSnapshot.exists()) {
          throw new Error("The selected course no longer exists");
        }

        const storedCount = courseSnapshot.data().questionCount;
        const countUpdate =
          typeof storedCount === "number" && storedCount > 0
            ? increment(chunk.length)
            : (await fetchQuestionCountForCourse(courseId)) + chunk.length;
        chunk.forEach((questionIndex) => {
          const question = questions[questionIndex];
          transaction.set(questionRefs[questionIndex], {
            ...question,
            courseId,
            year,
            question: question.question.trim(),
            options: question.options.map((option) => option.trim()),
            explanation: question.explanation.trim(),
            type: question.type ?? question.examFormat ?? "objective",
            modelAnswer: question.modelAnswer?.trim() || "",
            markingPoints: question.markingPoints?.trim() || "",
            needsReview: question.needsReview ?? false,
            typeAssumed: question.typeAssumed ?? false,
            category: question.category?.trim(),
            examFormat: question.type ?? question.examFormat ?? "objective",
            createdBy,
            createdAt: serverTimestamp(),
          });
        });
        transaction.update(courseRef, { questionCount: countUpdate });
      });
      continue;
    }

    const batch = writeBatch(db);
    chunk.forEach((questionIndex) => {
      const question = questions[questionIndex];
      batch.set(questionRefs[questionIndex], {
        ...question,
        courseId,
        year,
        question: question.question.trim(),
        options: question.options.map((option) => option.trim()),
        explanation: question.explanation.trim(),
        type: question.type ?? question.examFormat ?? "objective",
        modelAnswer: question.modelAnswer?.trim() || "",
        markingPoints: question.markingPoints?.trim() || "",
        needsReview: question.needsReview ?? false,
        typeAssumed: question.typeAssumed ?? false,
        category: question.category?.trim(),
        examFormat: question.type ?? question.examFormat ?? "objective",
        createdBy,
        createdAt: serverTimestamp(),
      });
    });
    batch.update(courseRef, { questionCount: increment(chunk.length) });
    await batch.commit();
  }
}

function questionsForCourseQuery(courseId: string, year?: string) {
  const constraints = [where("courseId", "==", courseId)];
  if (year) constraints.push(where("year", "==", year));
  return query(collection(db, "questions"), ...constraints);
}

export async function fetchQuestionCountForCourse(
  courseId: string,
  year?: string,
): Promise<number> {
  const snapshot = await getCountFromServer(
    questionsForCourseQuery(courseId, year),
  );
  return snapshot.data().count;
}

export async function fetchQuestionPageForCourse(
  courseId: string,
  year: string | undefined,
  pageSize: number,
  cursor?: QueryDocumentSnapshot<DocumentData> | null,
): Promise<StoredQuestionPage> {
  const constraints: QueryConstraint[] = [limit(pageSize)];
  if (cursor) constraints.unshift(startAfter(cursor));
  const snapshot = await getDocs(
    query(questionsForCourseQuery(courseId, year), ...constraints),
  );
  return {
    questions: snapshot.docs.map((document) => ({
      id: document.id,
      ...document.data(),
    })) as StoredQuestion[],
    lastDocument: snapshot.docs[snapshot.docs.length - 1] || null,
  };
}

export async function createQuestionInFirestore(
  question: NewStoredQuestion,
  updatedBy: string,
  createdBy: string,
): Promise<string> {
  const courseRef = doc(db, "courses", question.courseId);
  const questionRef = doc(collection(db, "questions"));

  await runTransaction(db, async (transaction) => {
    const courseSnapshot = await transaction.get(courseRef);
    if (!courseSnapshot.exists()) {
      throw new Error("The selected course no longer exists");
    }
    const storedCount = courseSnapshot.data().questionCount;
    const countUpdate =
      typeof storedCount === "number" && storedCount > 0
        ? increment(1)
        : (await fetchQuestionCountForCourse(question.courseId)) + 1;
    transaction.set(questionRef, {
      ...question,
      question: question.question.trim(),
      options: question.options.map((option) => option.trim()),
      explanation: question.explanation.trim(),
      createdBy,
      createdAt: serverTimestamp(),
      updatedBy,
      updatedAt: serverTimestamp(),
    });
    transaction.update(courseRef, { questionCount: countUpdate });
  });

  return questionRef.id;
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

export async function fetchQuestionsInCopyGroup(
  copyGroupId: string,
): Promise<StoredQuestion[]> {
  const snapshot = await getDocs(
    query(collection(db, "questions"), where("copyGroupId", "==", copyGroupId)),
  );
  return snapshot.docs.map((document) => ({
    id: document.id,
    ...document.data(),
  })) as StoredQuestion[];
}

export async function updateQuestionInFirestore(
  questionId: string,
  updates: Partial<StoredQuestion>,
  updatedBy?: string,
): Promise<void> {
  const normalizedUpdates: Record<string, unknown> = { ...updates };
  delete normalizedUpdates.id;
  delete normalizedUpdates.createdAt;
  if (updates.question !== undefined) {
    normalizedUpdates.question = updates.question.trim();
  }
  if (updates.explanation !== undefined) {
    normalizedUpdates.explanation = updates.explanation.trim();
  }
  if (updates.category !== undefined) {
    normalizedUpdates.category = updates.category.trim();
  }
  if (updates.options !== undefined) {
    normalizedUpdates.options = updates.options.map((option) => option.trim());
  }
  await updateDoc(doc(db, "questions", questionId), {
    ...normalizedUpdates,
    updatedAt: serverTimestamp(),
    ...(updatedBy ? { updatedBy } : {}),
  });
}

export async function deleteQuestionInFirestore(
  questionId: string,
  courseId: string,
): Promise<void> {
  const courseRef = doc(db, "courses", courseId);
  const questionRef = doc(db, "questions", questionId);

  await runTransaction(db, async (transaction) => {
    const [courseSnapshot, questionSnapshot] = await Promise.all([
      transaction.get(courseRef),
      transaction.get(questionRef),
    ]);
    if (!courseSnapshot.exists()) {
      throw new Error("The selected course no longer exists");
    }
    if (!questionSnapshot.exists()) {
      throw new Error("This question has already been deleted");
    }
    const storedCount = courseSnapshot.data().questionCount;
    const countUpdate =
      typeof storedCount === "number" && storedCount > 0
        ? increment(-1)
        : Math.max(0, (await fetchQuestionCountForCourse(courseId)) - 1);
    transaction.delete(questionRef);
    transaction.update(courseRef, { questionCount: countUpdate });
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
  const result = await requestAuthenticatedApi<{ courseId: string }>(
    "/api/admin/courses",
    {
      method: "POST",
      body: JSON.stringify({
        code: code.trim(),
        title: title.trim(),
        semester: semester.trim(),
        level: level.trim(),
        department: department.trim(),
      }),
    },
  );
  return result.courseId;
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
type CatalogCollection = "faculties" | "departments" | "academicYears";

function normalizedCatalogName(value: string): string {
  return value.trim().toLowerCase();
}

function assertCatalogName(value: string): string {
  const name = value.trim();
  if (!name) {
    const error = new Error("Names cannot be empty.");
    error.name = "CATALOG_NAME_REQUIRED";
    throw error;
  }
  return name;
}

async function assertUniqueCatalogName(
  collectionName: CatalogCollection,
  name: string,
  options: {
    parentField?: string;
    parentId?: string;
    excludeId?: string;
  } = {},
): Promise<void> {
  const snapshot = await getDocs(collection(db, collectionName));
  const duplicate = snapshot.docs.some((document) => {
    if (document.id === options.excludeId) return false;
    const data = document.data();
    if (
      options.parentField &&
      data[options.parentField] !== options.parentId
    ) {
      return false;
    }
    return (
      typeof data.name === "string" &&
      normalizedCatalogName(data.name) === normalizedCatalogName(name)
    );
  });
  if (duplicate) {
    const error = new Error(
      `"${name}" is already in use in this ${options.parentField ? "faculty" : "catalog"}.`,
    );
    error.name = "CATALOG_DUPLICATE";
    throw error;
  }
}

async function nextCatalogOrder(collectionName: CatalogCollection): Promise<number> {
  const snapshot = await getDocs(collection(db, collectionName));
  const highestOrder = snapshot.docs.reduce((highest, document) => {
    const value = document.data().order;
    return typeof value === "number" ? Math.max(highest, value) : highest;
  }, snapshot.size - 1);
  return highestOrder + 1;
}

async function getQuestionsForCourses(
  courseIds: string[],
): Promise<QueryDocumentSnapshot<DocumentData>[]> {
  const documents: QueryDocumentSnapshot<DocumentData>[] = [];
  for (let index = 0; index < courseIds.length; index += 30) {
    const courseIdChunk = courseIds.slice(index, index + 30);
    const snapshot = await getDocs(
      query(
        collection(db, "questions"),
        where("courseId", "in", courseIdChunk),
      ),
    );
    documents.push(...snapshot.docs);
  }
  return documents;
}

async function commitCatalogChunks<T>(
  items: T[],
  writeItem: (batch: WriteBatch, item: T, index: number) => void,
): Promise<void> {
  for (let index = 0; index < items.length; index += 400) {
    const batch = writeBatch(db);
    items
      .slice(index, index + 400)
      .forEach((item, offset) => writeItem(batch, item, index + offset));
    await batch.commit();
  }
}

function departmentIdsFromCourses(
  courses: QueryDocumentSnapshot<DocumentData>[],
  departmentIds: Set<string>,
): QueryDocumentSnapshot<DocumentData>[] {
  return courses.filter((course) =>
    departmentIds.has(String(course.data().department || "")),
  );
}

async function getDeleteImpactForDepartments(
  departments: QueryDocumentSnapshot<DocumentData>[],
): Promise<CatalogDeleteImpact> {
  const departmentIds = new Set(departments.map((department) => department.id));
  const allCourses = await getDocs(collection(db, "courses"));
  const courses = departmentIdsFromCourses(allCourses.docs, departmentIds);
  const questions = await getQuestionsForCourses(
    courses.map((course) => course.id),
  );
  return {
    departments: departments.length,
    courses: courses.length,
    questions: questions.length,
  };
}

async function deleteCoursesAndQuestions(
  courses: QueryDocumentSnapshot<DocumentData>[],
  departmentIdsToRemove: Set<string>,
): Promise<void> {
  const questions = await getQuestionsForCourses(
    courses.map((course) => course.id),
  );
  await commitCatalogChunks(questions, (batch, question) =>
    batch.delete(question.ref),
  );
  await commitCatalogChunks(courses, (batch, course) =>
    batch.delete(course.ref),
  );

  const allCourses = await getDocs(collection(db, "courses"));
  const deletedCourseIds = new Set(courses.map((course) => course.id));
  const borrowedCourses = allCourses.docs.filter((course) => {
    if (deletedCourseIds.has(course.id)) return false;
    const borrowedDepartments = course.data().borrowedDepartments;
    return (
      Array.isArray(borrowedDepartments) &&
      borrowedDepartments.some((id) => departmentIdsToRemove.has(String(id)))
    );
  });
  await commitCatalogChunks(borrowedCourses, (batch, course) => {
    const borrowedDepartments = course.data().borrowedDepartments as unknown[];
    batch.update(course.ref, {
      borrowedDepartments: borrowedDepartments.filter(
        (id) => !departmentIdsToRemove.has(String(id)),
      ),
    });
  });
}

export async function getFacultyDeleteImpactFromFirestore(
  facultyId: string,
): Promise<CatalogDeleteImpact> {
  const departments = await getDocs(
    query(collection(db, "departments"), where("facultyId", "==", facultyId)),
  );
  return getDeleteImpactForDepartments(departments.docs);
}

export async function getDepartmentDeleteImpactFromFirestore(
  departmentId: string,
): Promise<CatalogDeleteImpact> {
  const department = await getDoc(doc(db, "departments", departmentId));
  const departments = department.exists() ? [department] : [];
  const allCourses = await getDocs(collection(db, "courses"));
  const courses = departmentIdsFromCourses(
    allCourses.docs,
    new Set([departmentId]),
  );
  const questions = await getQuestionsForCourses(
    courses.map((course) => course.id),
  );
  return {
    departments: departments.length,
    courses: courses.length,
    questions: questions.length,
  };
}

export async function getAcademicYearDeleteImpactFromFirestore(
  yearId: string,
): Promise<CatalogDeleteImpact> {
  const yearDocument = await getDoc(doc(db, "academicYears", yearId));
  if (!yearDocument.exists()) {
    return { departments: 0, courses: 0, questions: 0 };
  }
  const questions = await getDocs(
    query(
      collection(db, "questions"),
      where("year", "==", String(yearDocument.data().year || "")),
    ),
  );
  return { departments: 0, courses: 0, questions: questions.size };
}

export async function fetchFacultiesFromFirestore(): Promise<StoredFaculty[]> {
  const querySnapshot = await getDocs(collection(db, "faculties"));
  return querySnapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  })) as StoredFaculty[];
}

export async function addFacultyToFirestore(name: string): Promise<string> {
  const normalizedName = assertCatalogName(name);
  await assertUniqueCatalogName("faculties", normalizedName);
  const docRef = await addDoc(collection(db, "faculties"), {
    name: normalizedName,
    order: await nextCatalogOrder("faculties"),
    createdAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function updateFacultyInFirestore(
  facultyId: string,
  updates: { name?: string; order?: number },
): Promise<void> {
  if (updates.name !== undefined) {
    const name = assertCatalogName(updates.name);
    await assertUniqueCatalogName("faculties", name, { excludeId: facultyId });
    updates = { ...updates, name };
  }
  await updateDoc(doc(db, "faculties", facultyId), updates);
}

export async function reorderCatalogItemsInFirestore(
  collectionName: CatalogCollection,
  itemIds: string[],
): Promise<void> {
  await commitCatalogChunks(itemIds, (batch, itemId, order) => {
    batch.update(doc(db, collectionName, itemId), { order });
  });
}

export async function deleteFacultyFromFirestore(
  facultyId: string,
): Promise<string[]> {
  const departments = await getDocs(
    query(collection(db, "departments"), where("facultyId", "==", facultyId)),
  );
  const departmentIds = new Set(
    departments.docs.map((department) => department.id),
  );
  const allCourses = await getDocs(collection(db, "courses"));
  const courses = departmentIdsFromCourses(allCourses.docs, departmentIds);
  await deleteCoursesAndQuestions(courses, departmentIds);
  await commitCatalogChunks(departments.docs, (batch, department) =>
    batch.delete(department.ref),
  );
  await deleteDoc(doc(db, "faculties", facultyId));
  return courses.map((course) => course.id);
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
  const normalizedName = assertCatalogName(name);
  if (!(await getDoc(doc(db, "faculties", facultyId))).exists()) {
    throw new Error("Choose an existing faculty.");
  }
  await assertUniqueCatalogName("departments", normalizedName, {
    parentField: "facultyId",
    parentId: facultyId,
  });
  const docRef = await addDoc(collection(db, "departments"), {
    name: normalizedName,
    facultyId,
    order: await nextCatalogOrder("departments"),
    createdAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function updateDepartmentInFirestore(
  departmentId: string,
  updates: { name?: string; facultyId?: string; order?: number },
): Promise<void> {
  const departmentSnapshot = await getDoc(doc(db, "departments", departmentId));
  if (!departmentSnapshot.exists()) {
    throw new Error("The department no longer exists.");
  }
  const currentFacultyId = String(departmentSnapshot.data().facultyId || "");
  const facultyId = updates.facultyId ?? currentFacultyId;
  if (!(await getDoc(doc(db, "faculties", facultyId))).exists()) {
    throw new Error("Choose an existing faculty.");
  }
  if (updates.name !== undefined || facultyId !== currentFacultyId) {
    const name = assertCatalogName(updates.name ?? String(departmentSnapshot.data().name || ""));
    await assertUniqueCatalogName("departments", name, {
      parentField: "facultyId",
      parentId: facultyId,
      excludeId: departmentId,
    });
    updates = { ...updates, ...(updates.name !== undefined ? { name } : {}) };
  }
  await updateDoc(doc(db, "departments", departmentId), updates);
}

export async function getDepartmentMoveImpactFromFirestore(
  departmentId: string,
  nextFacultyId: string,
): Promise<DepartmentMoveImpact> {
  const departmentSnapshot = await getDoc(doc(db, "departments", departmentId));
  if (!departmentSnapshot.exists()) {
    throw new Error("The department no longer exists.");
  }
  const currentFacultyId = String(departmentSnapshot.data().facultyId || "");
  if (currentFacultyId === nextFacultyId) return { affectedStudents: 0 };
  const users = await getDocs(
    query(collection(db, "users"), where("faculty", "==", currentFacultyId)),
  );
  return {
    affectedStudents: users.docs.filter(
      (user) => user.data().department === departmentId,
    ).length,
  };
}

export async function deleteDepartmentFromFirestore(
  departmentId: string,
): Promise<string[]> {
  const departmentSnapshot = await getDoc(doc(db, "departments", departmentId));
  const departments = departmentSnapshot.exists() ? [departmentSnapshot] : [];
  const departmentIds = new Set(departments.map((department) => department.id));
  const allCourses = await getDocs(collection(db, "courses"));
  const courses = departmentIdsFromCourses(allCourses.docs, departmentIds);
  await deleteCoursesAndQuestions(courses, departmentIds);
  await commitCatalogChunks(departments, (batch, department) =>
    batch.delete(department.ref),
  );
  await deleteDoc(doc(db, "departments", departmentId));
  return courses.map((course) => course.id);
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
  const normalizedYear = assertCatalogName(year);
  const snapshot = await getDocs(collection(db, "academicYears"));
  const duplicate = snapshot.docs.some(
    (document) =>
      normalizedCatalogName(String(document.data().year || "")) ===
      normalizedCatalogName(normalizedYear),
  );
  if (duplicate) {
    const error = new Error(`"${normalizedYear}" is already in use.`);
    error.name = "CATALOG_DUPLICATE";
    throw error;
  }
  const docRef = await addDoc(collection(db, "academicYears"), {
    year: normalizedYear,
    isActive,
    order: await nextCatalogOrder("academicYears"),
    createdAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function updateAcademicYearInFirestore(
  yearId: string,
  updates: { year?: string; isActive?: boolean; order?: number },
): Promise<void> {
  if (updates.year !== undefined) {
    const year = assertCatalogName(updates.year);
    const snapshot = await getDocs(collection(db, "academicYears"));
    const duplicate = snapshot.docs.some(
      (document) =>
        document.id !== yearId &&
        normalizedCatalogName(String(document.data().year || "")) ===
          normalizedCatalogName(year),
    );
    if (duplicate) {
      const error = new Error(`"${year}" is already in use.`);
      error.name = "CATALOG_DUPLICATE";
      throw error;
    }
    const currentYear = await getDoc(doc(db, "academicYears", yearId));
    if (!currentYear.exists()) {
      throw new Error("The academic year no longer exists.");
    }
    const previousYear = String(currentYear.data().year || "");
    if (previousYear !== year) {
      const questions = await getDocs(
        query(collection(db, "questions"), where("year", "==", previousYear)),
      );
      await commitCatalogChunks(questions.docs, (batch, question) =>
        batch.update(question.ref, { year }),
      );
    }
    updates = { ...updates, year };
  }
  await updateDoc(doc(db, "academicYears", yearId), updates);
}

export async function deleteAcademicYearFromFirestore(yearId: string): Promise<void> {
  const yearDocument = await getDoc(doc(db, "academicYears", yearId));
  if (yearDocument.exists()) {
    const year = String(yearDocument.data().year || "");
    const questions = await getDocs(
      query(collection(db, "questions"), where("year", "==", year)),
    );
    await commitCatalogChunks(questions.docs, (batch, question) =>
      batch.delete(question.ref),
    );
  }
  await deleteDoc(doc(db, "academicYears", yearId));
}