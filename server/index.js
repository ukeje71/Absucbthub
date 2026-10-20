import express from 'express';
import cors from 'cors';
import multer from 'multer';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenerativeAI, SchemaType } from '@google/generative-ai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Loads ../.env locally. On Render this file doesn't exist, so it is simply skipped
// and the variables you set in the Render dashboard are used instead.
dotenv.config({ path: path.resolve(__dirname, '../.env'), override: true });

const app = express();

// Comma-separated list, e.g. ALLOWED_ORIGINS=https://absucbthub.vercel.app,http://localhost:5173
const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins.length > 0 ? allowedOrigins : true,
  }),
);
app.use(express.json({ limit: '10mb' }));

// Health check — used by the uptime bot to keep Render awake
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', uptime: process.uptime() });
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024,
  },
});

const uploadMany = upload.array('file', 20);

const apiKey = process.env.GEMINI_API_KEY;
const openRouterApiKey = process.env.OPENROUTER_API_KEY;
const openRouterModel = process.env.OPENROUTER_MODEL || 'openrouter/free';

if (!apiKey) {
  console.warn('GEMINI_API_KEY is not set. AI routes will fail until it is configured.');
}

const genAI = apiKey ? new GoogleGenerativeAI(apiKey) : null;
const PORT = Number(process.env.PORT || 5000);

const extractionSchema = {
  type: SchemaType.ARRAY,
  items: {
    type: SchemaType.OBJECT,
    properties: {
      questionNumber: { type: SchemaType.INTEGER },
      questionText: { type: SchemaType.STRING },
      options: {
        type: SchemaType.OBJECT,
        properties: {
          A: { type: SchemaType.STRING, nullable: true },
          B: { type: SchemaType.STRING, nullable: true },
          C: { type: SchemaType.STRING, nullable: true },
          D: { type: SchemaType.STRING, nullable: true },
          E: { type: SchemaType.STRING, nullable: true },
        },
      },
    },
    required: ['questionNumber', 'questionText', 'options'],
  },
};

const answerSchema = {
  type: SchemaType.ARRAY,
  items: {
    type: SchemaType.OBJECT,
    properties: {
      questionNumber: { type: SchemaType.INTEGER },
      correctAnswer: { type: SchemaType.STRING },
      explanation: { type: SchemaType.STRING },
      confidence: { type: SchemaType.STRING, enum: ['high', 'low'] },
    },
    required: ['questionNumber', 'correctAnswer', 'explanation', 'confidence'],
  },
};

function getModel(modelName = 'gemini-3.6-flash') {
  if (!genAI) {
    throw new Error('Missing GEMINI_API_KEY');
  }

  return genAI.getGenerativeModel({
    model: modelName,
    generationConfig: {
      temperature: 0.1,
    },
  });
}

function sanitizeQuestion(rawQuestion) {
  if (!rawQuestion || typeof rawQuestion !== 'object') {
    return null;
  }

  const questionText = String(rawQuestion.questionText ?? '').trim();
  const questionNumber = Number(rawQuestion.questionNumber ?? 0);

  if (!questionText || !Number.isFinite(questionNumber)) {
    return null;
  }

  const options = {
    A: rawQuestion.options?.A ?? null,
    B: rawQuestion.options?.B ?? null,
    C: rawQuestion.options?.C ?? null,
    D: rawQuestion.options?.D ?? null,
    E: rawQuestion.options?.E ?? null,
  };

  return {
    questionNumber,
    questionText,
    options: Object.fromEntries(
      Object.entries(options).map(([key, value]) => [key, typeof value === 'string' ? value.trim() : value]),
    ),
  };
}

function parseJsonResponse(text) {
  if (!text) {
    throw new Error('Empty response from Gemini');
  }

  const jsonCandidate = text.trim();
  const match = jsonCandidate.match(/\[[\s\S]*\]|\{[\s\S]*\}/);
  const payload = match ? match[0] : jsonCandidate;
  return JSON.parse(payload);
}

function normalizeQuestions(list) {
  if (!Array.isArray(list)) {
    throw new Error('Gemini returned a non-array question payload');
  }

  const normalized = list
    .map((entry) => sanitizeQuestion(entry))
    .filter(Boolean);

  const seen = new Map();
  const out = [];

  for (const question of normalized) {
    const key = `${question.questionNumber}`;
    if (!seen.has(key)) {
      seen.set(key, true);
      out.push(question);
    }
  }

  return out;
}

function estimatePdfPageCount(buffer) {
  if (!buffer || buffer.length === 0) return 1;
  const text = buffer.toString('latin1');

  const matches = [...text.matchAll(/\/Type\s*\/Page\b/gi)];
  if (matches.length > 0) return matches.length;

  const counts = [...text.matchAll(/\/Count\s+(\d+)/gi)].map((match) => Number(match[1]));
  if (counts.length > 0) return Math.max(...counts, 1);

  return 1;
}

function flagQuestionIssues(questions) {
  const map = new Map();
  const duplicates = new Set();

  for (const question of questions) {
    const key = String(question.questionNumber);
    if (!map.has(key)) {
      map.set(key, []);
    }
    map.get(key).push(question);
  }

  for (const [number, grouped] of [...map.entries()]) {
    if (grouped.length > 1) {
      duplicates.add(number);
    }
  }

  const sorted = [...questions].sort((a, b) => a.questionNumber - b.questionNumber);
  const numbered = sorted.map((q) => q.questionNumber);
  const gaps = numbered.some((value, index) => {
    if (index === 0) return false;
    return value - numbered[index - 1] > 1;
  });

  return {
    duplicates,
    gaps,
    flaggedQuestions: sorted.map((question) => {
      const hasEquation =
        /[=<>^_\\/\[\]{}()]/.test(question.questionText) ||
        Object.values(question.options || {}).some(
          (value) => typeof value === 'string' && /[=<>^_\\/\[\]{}()]/.test(value),
        );
      const isDuplicate = duplicates.has(String(question.questionNumber));
      const flags = [];
      if (isDuplicate) flags.push('duplicate');
      if (gaps) flags.push('possible missing questions');
      if (hasEquation) flags.push('verify formatting');
      return {
        ...question,
        flagged: flags[0] || undefined,
        allFlags: flags,
      };
    }),
  };
}

async function retryGeminiRequest(fn, retries = 1) {
  let lastError;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await fn(attempt);
    } catch (error) {
      lastError = error;
      if (attempt >= retries) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 1000 * 2 ** attempt));
    }
  }

  throw lastError;
}

async function extractWithGemini(fileBuffer, mimeType, pageRangeText = '') {
  const model = getModel();
  const content = [
    {
      role: 'user',
      parts: [
        {
          text: `You are extracting exam questions from a scanned PDF or image. Extract every numbered question and all answer options A-E if present. Return only valid JSON. Use this response schema: [{"questionNumber": 1, "questionText": "...", "options": {"A": "...", "B": "...", "C": "...", "D": "...", "E": null}}]. If a question has fewer than five options, set the missing ones to null. Preserve the original wording as closely as possible. ${pageRangeText}`,
        },
        {
          inlineData: {
            mimeType,
            data: fileBuffer.toString('base64'),
          },
        },
      ],
    },
  ];

  const result = await model.generateContent({
    contents: content,
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema: extractionSchema,
    },
  });

  const rawText = result.response.text();
  return normalizeQuestions(parseJsonResponse(rawText));
}

async function callOpenRouter(prompt) {
  if (!openRouterApiKey) {
    throw new Error('OPENROUTER_API_KEY is not configured on the server.');
  }

  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${openRouterApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: openRouterModel,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.1,
    }),
  });

  if (!response.ok) {
    const responseText = await response.text();
    throw new Error(`OpenRouter error ${response.status}: ${responseText}`);
  }

  const completion = await response.json();
  return completion.choices?.[0]?.message?.content;
}

async function answerWithOpenRouter(questions) {
  const prompt = `Answer these exam questions. Treat your output as an AI suggestion that must be checked by a human. Never guess; set confidence to low when uncertain. For objective questions, return correctAnswer as an option letter and a concise explanation. For theory questions, return a concise modelAnswer and markingPoints. Return only a JSON array with one object per question, containing questionNumber, confidence, explanation, and the fields appropriate to its type. Questions: ${JSON.stringify(questions)}`;
  const parsed = parseJsonResponse(await callOpenRouter(prompt));
  if (!Array.isArray(parsed)) {
    throw new Error('OpenRouter answer payload was not an array');
  }

  return parsed;
}

async function generateQuestionWithOpenRouter(question, courseId, year) {
  const prompt = `Create four plausible multiple-choice options for the exam question below. Return only a JSON object with options (an array of four strings), correctAnswer (zero-based index), and explanation. Do not invent facts if ambiguous. Course: ${courseId || 'General'}; year: ${year || 'General'}. Question: ${question}`;
  const result = parseJsonResponse(await callOpenRouter(prompt));
  if (!Array.isArray(result.options) || result.options.length < 4) {
    throw new Error('OpenRouter did not return four answer options.');
  }
  return result;
}

// Shared extraction logic used by both /extract and /process
async function runExtraction(files) {
  const chunkProgress = [];
  const chunkResults = [];

  for (let index = 0; index < files.length; index += 1) {
    const file = files[index];
    const mimeType = file.mimetype || 'application/octet-stream';
    const pageCount = mimeType.includes('pdf') ? estimatePdfPageCount(file.buffer) : 1;
    const chunkSize = 15;
    const chunkCount = pageCount > chunkSize ? Math.ceil(pageCount / chunkSize) : 1;

    for (let pageIndex = 0; pageIndex < chunkCount; pageIndex += 1) {
      const startPage = pageIndex * chunkSize + 1;
      const endPage = Math.min((pageIndex + 1) * chunkSize, pageCount || 1);
      const pageRangeText =
        pageCount > chunkSize
          ? `Focus on pages ${startPage}-${endPage} of this file. Ignore other pages unless needed.`
          : 'Process the full file.';

      const chunkQuestions = await retryGeminiRequest(async () => {
        const extracted = await extractWithGemini(file.buffer, mimeType, pageRangeText);
        if (!Array.isArray(extracted) || extracted.length === 0) {
          throw new Error(`Extraction chunk ${startPage}-${endPage} returned empty results`);
        }
        return extracted;
      }, 1);

      chunkResults.push(...chunkQuestions);
      chunkProgress.push({
        fileName: file.originalname || `file-${index + 1}`,
        startPage,
        endPage,
        extracted: chunkQuestions.length,
      });
    }
  }

  const merged = normalizeQuestions(chunkResults);
  const sorted = [...merged].sort((a, b) => a.questionNumber - b.questionNumber);
  const issueReport = flagQuestionIssues(sorted);

  return {
    questions: issueReport.flaggedQuestions,
    summary: {
      totalQuestions: sorted.length,
      duplicates: [...issueReport.duplicates],
      hasGap: issueReport.gaps,
      chunkProgress,
    },
  };
}

app.get('/', (_req, res) => {
  res.json({ ok: true, message: 'ABSU CBT Hub AI backend is running.' });
});

app.get('/health', (_req, res) => {
  res.json({ ok: true, message: 'ABSU CBT Hub AI backend is running.' });
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, message: 'ABSU CBT Hub AI backend is running.' });
});

async function handleExtractRequest(req, res) {
  try {
    const files = Array.isArray(req.files) && req.files.length > 0
      ? req.files
      : req.file
        ? [req.file]
        : [];

    if (files.length === 0) {
      return res.status(400).json({ error: 'No file uploaded.' });
    }

    if (!apiKey) {
      return res.status(500).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
    }

    const result = await runExtraction(files);
    return res.json(result);
  } catch (error) {
    console.error('Extraction failed:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown extraction error';
    return res.status(500).json({
      error: `Extraction stage failed: ${errorMessage}`,
    });
  }
}

app.post('/questions/extract', uploadMany, handleExtractRequest);
app.post('/api/questions/extract', uploadMany, handleExtractRequest);

async function handleAnswerRequest(req, res) {
  try {
    const questions = Array.isArray(req.body?.questions)
      ? req.body.questions
      : Array.isArray(req.body)
        ? req.body
        : [];

    if (!questions.length) {
      return res.status(400).json({ error: 'No questions provided for answer generation.' });
    }

    const sanitized = questions
      .map((question) => {
        const normalized = sanitizeQuestion(question);
        return normalized
          ? { ...normalized, type: question.type === 'theory' ? 'theory' : 'objective' }
          : null;
      })
      .filter(Boolean);
    const results = await answerWithOpenRouter(sanitized);

    return res.json(results);
  } catch (error) {
    console.error('Answer generation failed:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown answer error';
    return res.status(500).json({
      error: `Answer stage failed: ${errorMessage}`,
    });
  }
}

app.post('/questions/answer', handleAnswerRequest);
app.post('/api/questions/answer', handleAnswerRequest);

async function handleGenerateAnswerRequest(req, res) {
  try {
    const question = String(req.body?.question || '').trim();
    if (!question) {
      return res.status(400).json({ error: 'Question text is required.' });
    }
    const result = await generateQuestionWithOpenRouter(
      question,
      req.body?.courseId,
      req.body?.year,
    );
    return res.json(result);
  } catch (error) {
    console.error('Answer generation failed:', error);
    return res.status(500).json({
      error: `Answer stage failed: ${error instanceof Error ? error.message : 'Unknown answer error'}`,
    });
  }
}

app.post('/generate-answer', handleGenerateAnswerRequest);
app.post('/api/generate-answer', handleGenerateAnswerRequest);

async function handleProcessRequest(req, res) {
  try {
    const files = Array.isArray(req.files) && req.files.length > 0
      ? req.files
      : req.file
        ? [req.file]
        : [];

    if (files.length === 0) {
      return res.status(400).json({ error: 'No file uploaded.' });
    }

    if (!apiKey) {
      return res.status(500).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
    }

    const extraction = await runExtraction(files);

    if (!extraction.questions.length) {
      return res.status(400).json({ error: 'No questions were extracted from the uploaded file.' });
    }

    const answers = await answerWithOpenRouter(extraction.questions);

    return res.json({
      questions: extraction.questions,
      answers,
      summary: extraction.summary,
    });
  } catch (error) {
    console.error('Combined process failed:', error);
    return res.status(500).json({
      error: `Combined processing failed: ${error instanceof Error ? error.message : 'Unknown issue'}`,
    });
  }
}

app.post('/questions/process', uploadMany, handleProcessRequest);
app.post('/api/questions/process', uploadMany, handleProcessRequest);

app.listen(PORT, () => {
  console.log(`ABSU CBT Hub AI backend running on port ${PORT}`);
  console.log(`Loaded GEMINI_API_KEY: ${apiKey ? 'present' : 'missing'}`);
  console.log(`Loaded OPENROUTER_API_KEY: ${openRouterApiKey ? 'present' : 'missing'}`);
});