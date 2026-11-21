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
  const q = query(
    collection(db, "questions"),
    where("courseId", "==", courseId),
  );

  const querySnapshot = await getDocs(q);
  const yearCounts = new Map<string, number>();

  querySnapshot.docs.forEach((doc) => {
    const data = doc.data();
    const year = String(data.year || "");
    if (!year) return;
    yearCounts.set(year, (yearCounts.get(year) || 0) + 1);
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