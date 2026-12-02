import { auth } from "./firebase";

export interface AIAnswerResult {
  options: string[];
  correctAnswer: number;
  explanation: string;
}

export type QuestionOptionKey = "A" | "B" | "C" | "D" | "E";

export interface ExtractedQuestionFigure {
  url: string;
  alt?: string;
  placement?: string;
  page?: number;
  variant?: string;
}

export interface ExtractedQuestion {
  questionNumber: number;
  questionText: string;
  options: Record<QuestionOptionKey, string | null>;
  figures?: ExtractedQuestionFigure[];
  flagged?: "duplicate" | "possible missing questions" | "verify formatting";
}

export interface QuestionExtractionResult {
  questions: ExtractedQuestion[];
  summary?: {
    figureWarnings?: Array<{ questionNumber: number }>;
  };
}

export interface QuestionAnswerSuggestion {
  questionNumber: number;
  correctAnswer?: QuestionOptionKey;
  explanation: string;
  confidence: "high" | "low";
  modelAnswer?: string;
  markingPoints?: string;
  wrongOptionReasons?: Record<string, string>;
}

export interface AnswerGenerationFailure {
  questionNumber: number;
  reason: string;
}

export interface AnswerGenerationResponse {
  answers: QuestionAnswerSuggestion[];
  failures: AnswerGenerationFailure[];
  skipped: number[];
}

export type AiAnswerModelOption = "default" | "gemini-3-8-flash";

function getAiApiBaseUrl(): string {
  const defaultBaseUrl = import.meta.env.DEV
    ? "http://localhost:5000"
    : "https://absucbthub.onrender.com";

  return (
    (import.meta.env.VITE_API_BASE_URL as string | undefined) ||
    defaultBaseUrl
  ).replace(/\/$/, "");
}

class AiProxyError extends Error {
  code: string;
  status: number;

  constructor(message: string, code: string, status: number) {
    super(message);
    this.name = "AiProxyError";
    this.code = code;
    this.status = status;
  }
}

function getDefaultProxyError(status: number): { message: string; code: string } {
  if (status === 401) {
    return {
      message: "Please sign in again to continue.",
      code: "UNAUTHORIZED",
    };
  }
  if (status === 403) {
    return {
      message: "You don't have permission to use this feature.",
      code: "FORBIDDEN",
    };
  }
  if (status === 429) {
    return {
      message: "You're making requests too quickly. Wait a minute and try again.",
      code: "RATE_LIMITED",
    };
  }
  if (status === 503) {
    return {
      message: "The AI service is busy. Wait a minute and try again.",
      code: "AI_BUSY",
    };
  }
  if (status >= 400 && status < 500) {
    return {
      message: "We couldn't process that request. Check the details and try again.",
      code: "BAD_REQUEST",
    };
  }
  return {
    message: "The AI service is unavailable right now. Please try again later.",
    code: "AI_UNAVAILABLE",
  };
}

async function getProxyError(response: Response): Promise<AiProxyError> {
  let payload: { error?: unknown; errorCode?: unknown } = {};
  try {
    payload = await response.json();
  } catch {
    // Error responses without JSON use the safe status-based message below.
  }
  const fallback = getDefaultProxyError(response.status);
  return new AiProxyError(
    typeof payload.error === "string" ? payload.error : fallback.message,
    typeof payload.errorCode === "string" ? payload.errorCode : fallback.code,
    response.status,
  );
}

async function callAiProxy<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const user = auth.currentUser;
  if (!user) {
    throw new AiProxyError(
      "Please sign in again to continue.",
      "UNAUTHORIZED",
      401,
    );
  }
  const idToken = await user.getIdToken();
  const headers = new Headers(init?.headers);
  headers.set("Authorization", `Bearer ${idToken}`);

  const baseUrl = getAiApiBaseUrl();
  const candidates = [
    `${baseUrl}${path}`,
    `${baseUrl}/api${path}`,
  ];

  let lastError: Error | null = null;

  for (const url of candidates) {
    let response: Response;
    try {
      response = await fetch(url, { ...init, headers });
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      continue;
    }

    if (!response.ok) {
      const error = await getProxyError(response);
      if (response.status === 404) {
        lastError = error;
        continue;
      }
      throw error;
    }

    return (await response.json()) as T;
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
    throw error instanceof Error ? error : new Error("AI answer generation failed");
  }
}

export async function extractQuestionsFromDocument(
  files: File | File[],
): Promise<QuestionExtractionResult> {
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
    return { questions: data as ExtractedQuestion[] };
  }

  if (
    data &&
    typeof data === "object" &&
    "questions" in data &&
    Array.isArray((data as { questions?: unknown[] }).questions)
  ) {
    return data as QuestionExtractionResult;
  }

  throw new Error("Extraction response was not in the expected format");
}

export async function answerQuestionsFromExtraction(
  questions: Array<{
    questionNumber: number;
    questionText: string;
    options: Record<QuestionOptionKey, string | null>;
    type: "objective" | "theory";
    modelAnswer?: string;
    correctAnswer?: QuestionOptionKey;
    explanation?: string;
    regenerate?: boolean;
  }>,
  modelOptionId: AiAnswerModelOption = "default",
): Promise<AnswerGenerationResponse> {
  const payload = {
    questions,
    modelOptionId,
  };

  const data = await callAiProxy<unknown>("/questions/answer", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (Array.isArray(data)) {
    return {
      answers: data as QuestionAnswerSuggestion[],
      failures: [],
      skipped: [],
    };
  }

  if (
    data &&
    typeof data === "object" &&
    "answers" in data &&
    Array.isArray((data as { answers?: unknown[] }).answers)
  ) {
    const result = data as {
      answers: QuestionAnswerSuggestion[];
      failures?: AnswerGenerationFailure[];
      skipped?: number[];
    };
    return {
      answers: result.answers,
      failures: result.failures || [],
      skipped: result.skipped || [],
    };
  }

  if (
    data &&
    typeof data === "object" &&
    "questions" in data &&
    Array.isArray((data as { questions?: unknown[] }).questions)
  ) {
    return {
      answers: (data as { questions: QuestionAnswerSuggestion[] }).questions,
      failures: [],
      skipped: [],
    };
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
