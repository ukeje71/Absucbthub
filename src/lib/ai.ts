export interface AIAnswerResult {
  options: string[];
  correctAnswer: number;
  explanation: string;
}

/**
 * Generate multiple-choice options and explanation for a question.
 *
 * This function calls your backend API which handles OpenAI integration securely.
 * The backend keeps your API key safe and never exposes it to the browser.
 *
 * Setup Instructions:
 * 1. Create a backend API (see docs/BACKEND_SETUP.md)
 * 2. Set VITE_API_BASE_URL in your .env file
 * 3. The backend should have a POST /api/generate-answer endpoint
 *
 * Example backend endpoint response:
 * {
 *   "options": ["Option A", "Option B", "Option C", "Option D"],
 *   "correctAnswer": 0,
 *   "explanation": "Explanation text"
 * }
 */
export async function generateAnswerForQuestion(
  question: string,
  courseId?: string,
  year?: string,
): Promise<AIAnswerResult> {
  const apiUrl =
    (import.meta.env.VITE_API_BASE_URL as string | undefined) ||
    "http://localhost:5000";

  try {
    const response = await fetch(`${apiUrl}/api/generate-answer`, {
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

    if (!response.ok) {
      throw new Error(`API error: ${response.statusText}`);
    }

    const data = await response.json();
    return {
      options: data.options || [],
      correctAnswer: data.correctAnswer ?? 0,
      explanation: data.explanation || "",
    };
  } catch (error) {
    console.error("Failed to generate answer:", error);

    // Fallback: return empty options for user to fill in manually
    return {
      options: ["", "", "", ""],
      correctAnswer: 0,
      explanation: "Failed to generate AI answer. Please fill in manually.",
    };
  }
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
  // TODO: Replace this stub with a secure backend call.
  // Example: POST to your server endpoint that wraps OpenAI/Azure.
  // Never expose your API key in client-side code.
  // const response = await fetch('/api/generate-answers', {
  //   method: 'POST',
  //   headers: { 'Content-Type': 'application/json' },
  //   body: JSON.stringify({ questions }),
  // });
  // const data = await response.json();
  // return data.answers;

  return questions.map(() => ({
    answer: "",
    explanation: "",
  }));
}
