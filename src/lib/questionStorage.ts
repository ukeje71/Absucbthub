import {
  collection,
  doc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from "firebase/firestore";
import { db } from "./firebase";

export interface StoredQuestion {
  id: string;
  courseId: string;
  year: string;
  questionNumber: number;
  question: string;
  options: string[];
  correctAnswer: number;
  explanation: string;
  category?: string;
  uploadedBy: string;
  createdAt: number;
}

export async function saveQuestionSetToFirestore(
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
  uploadedBy: string,
) {
  const batch = writeBatch(db);
  const questionCollection = collection(db, "questions");

  questions.forEach((question) => {
    const questionDoc = doc(questionCollection);
    batch.set(questionDoc, {
      courseId,
      year,
      questionNumber: question.questionNumber,
      question: question.question,
      options: question.options,
      correctAnswer: question.correctAnswer,
      explanation: question.explanation,
      category: question.category || null,
      uploadedBy,
      createdAt: serverTimestamp(),
    });
  });

  await batch.commit();
}
export async function fetchQuestionSetFromFirestore(
  courseId: string,
  year: string,
): Promise<StoredQuestion[]> {
  const q = query(
    collection(db, "questions"),
    where("courseId", "==", courseId),
    where("year", "==", year),
    orderBy("questionNumber", "asc"),
  );

  const snapshot = await getDocs(q);
  return snapshot.docs.map((docSnap) => {
    const data = docSnap.data();
    return {
      id: docSnap.id,
      courseId,
      year,
      questionNumber: data.questionNumber || 0,
      question: data.question || "",
      options: data.options || ["", "", "", "", ""],
      correctAnswer: data.correctAnswer ?? 0,
      explanation: data.explanation || "",
      category: data.category || undefined,
      uploadedBy: data.uploadedBy || "",
      createdAt:
        data.createdAt && typeof data.createdAt.toMillis === "function"
          ? data.createdAt.toMillis()
          : Date.now(),
    };
  });
}
