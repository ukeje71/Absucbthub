export interface AIAnswerResult {
  options: string[];
  correctAnswer: number;
  explanation: string;
}

export type QuestionOptionKey = "A" | "B" | "C" | "D" | "E";

export interface ExtractedQuestion {
  questionNumber: number;
  questionText: string;
  options: Record<QuestionOptionKey, string | null>;
  flagged?: "duplicate" | "possible missing questions" | "verify formatting";
}

export interface QuestionAnswerSuggestion {
  questionNumber: number;
  correctAnswer?: QuestionOptionKey;
  explanation: string;
  confidence: "high" | "low";
  modelAnswer?: string;
  markingPoints?: string;
}

function getAiApiBaseUrl(): string {
  const defaultBaseUrl = import.meta.env.DEV
    ? "http://localhost:5000"
    : "https://absucbthub.onrender.com";

  return (
    (import.meta.env.VITE_API_BASE_URL as string | undefined) ||
    defaultBaseUrl
  ).replace(/\/$/, "");
}

async function callAiProxy<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const baseUrl = getAiApiBaseUrl();
  const candidates = [
    `${baseUrl}${path}`,
    `${baseUrl}/api${path}`,
  ];

  let lastError: Error | null = null;

  for (const url of candidates) {
    try {
      const response = await fetch(url, init);
      if (!response.ok) {
        lastError = new Error(`API error: ${response.status} ${response.statusText}`);
        continue;
      }

      return (await response.json()) as T;
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
    }
  }

  throw lastError ?? new Error("AI proxy request failed");
}

/**
 * Generate multiple-choice options and explanation for a question.
 */
export async function generateAnswerForQuestion(
  question: string,
  courseId?: string,
  year?: string,
): Promise<AIAnswerResult> {
  try {
    const data = await callAiProxy<{
      options?: string[];
      correctAnswer?: number;
      explanation?: string;
    }>("/api/generate-answer", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        question,
        courseId,
        year,
      }),
    });

    return {
      options: data.options || [],
      correctAnswer: data.correctAnswer ?? 0,
      explanation: data.explanation || "",
    };
  } catch (error) {
    console.error("Failed to generate answer:", error);

    return {
      options: ["", "", "", ""],
      correctAnswer: 0,
      explanation: "Failed to generate AI answer. Please fill in manually.",
    };
  }
}

export async function extractQuestionsFromDocument(
  files: File | File[],
): Promise<ExtractedQuestion[]> {
  const fileList = Array.isArray(files) ? files : [files];
  const formData = new FormData();

  fileList.forEach((file) => {
    formData.append("file", file);
  });

  const data = await callAiProxy<unknown>("/questions/extract", {
    method: "POST",
    body: formData,
  });

  if (Array.isArray(data)) {
    return data as ExtractedQuestion[];
  }

  if (
    data &&
    typeof data === "object" &&
    "questions" in data &&
    Array.isArray((data as { questions?: unknown[] }).questions)
  ) {
    return (data as { questions: ExtractedQuestion[] }).questions;
  }

  throw new Error("Extraction response was not in the expected format");
}

export async function answerQuestionsFromExtraction(
  questions: Array<{
    questionNumber: number;
    questionText: string;
    options: Record<QuestionOptionKey, string | null>;
    type: "objective" | "theory";
  }>,
): Promise<QuestionAnswerSuggestion[]> {
  const payload = {
    questions,
  };

  const data = await callAiProxy<unknown>("/questions/answer", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (Array.isArray(data)) {
    return data as QuestionAnswerSuggestion[];
  }

  if (
    data &&
    typeof data === "object" &&
    "questions" in data &&
    Array.isArray((data as { questions?: unknown[] }).questions)
  ) {
    return (data as { questions: QuestionAnswerSuggestion[] }).questions;
  }

  throw new Error("Answer response was not in the expected format");
}

export interface AiAnswer {
  answer: string;
  explanation: string;
}

export interface AiQuestionInput {
  id: string;
  question: string;
}

export async function generateDraftAnswers(
  questions: AiQuestionInput[],
): Promise<AiAnswer[]> {
  return questions.map(() => ({
    answer: "",
    explanation: "",
  }));
}
