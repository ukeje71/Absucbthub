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

// Optional: a vision-capable OpenRouter model used as the LAST fallback for extraction.
// If this is empty, the OpenRouter extraction fallback is skipped.
const openRouterVisionModel = process.env.OPENROUTER_VISION_MODEL || '';

// Comma-separated, tried in order when one is overloaded.
// e.g. GEMINI_MODELS=gemini-3.6-flash,gemini-3.6-flash-lite
// Hit /api/models on your server to see which names your key can actually use.
const GEMINI_MODELS = (process.env.GEMINI_MODELS || 'gemini-3.6-flash')
  .split(',')
  .map((model) => model.trim())
  .filter(Boolean);

const MAX_RETRIES_PER_MODEL = Number(process.env.MAX_RETRIES_PER_MODEL || 3);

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

function getModel(modelName = GEMINI_MODELS[0]) {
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
    throw new Error('Empty response from AI model');
  }

  const jsonCandidate = text.trim();
  const match = jsonCandidate.match(/\[[\s\S]*\]|\{[\s\S]*\}/);
  const payload = match ? match[0] : jsonCandidate;
  return JSON.parse(payload);
}

function normalizeQuestions(list) {
  if (!Array.isArray(list)) {
    throw new Error('AI model returned a non-array question payload');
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

// ---------------------------------------------------------------------------
// Retry + fallback helpers
// ---------------------------------------------------------------------------

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function shortMessage(error) {
  return String(error?.message || error).replace(/\s+/g, ' ').slice(0, 300);
}

// Pulls an HTTP status out of Google SDK errors (error.status or "[503 Service Unavailable]")
// and OpenRouter errors ("OpenRouter error 429: ...").
function errorStatus(error) {
  const status = Number(error?.status ?? error?.statusCode);
  if (Number.isFinite(status) && status > 0) return status;
  const match = String(error?.message || '').match(/\[(\d{3})[^\]]*\]|error (\d{3})/i);
  return match ? Number(match[1] || match[2]) : 0;
}

function isRetryable(error) {
  if (error?.retryable) return true;
  if (error instanceof SyntaxError) return true; // model returned broken JSON, worth another try
  const status = errorStatus(error);
  if ([408, 429, 500, 502, 503, 504].includes(status)) return true;
  return /overloaded|high demand|fetch failed|ECONNRESET|ETIMEDOUT|EAI_AGAIN|socket hang up/i.test(
    String(error?.message || ''),
  );
}

// Retries with exponential backoff (2s, 4s, 8s + a little jitter).
// Only retries errors that are temporary. A 400/401/404 fails immediately.
async function withRetries(fn, { retries = MAX_RETRIES_PER_MODEL, label = 'request' } = {}) {
  let lastError;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await fn(attempt);
    } catch (error) {
      lastError = error;
      if (attempt >= retries || !isRetryable(error)) {
        throw error;
      }
      const delay = 2000 * 2 ** attempt + Math.floor(Math.random() * 500);
      console.warn(
        `${label} failed (attempt ${attempt + 1}/${retries + 1}): ${shortMessage(error)}. Retrying in ${delay}ms`,
      );
      await sleep(delay);
    }
  }

  throw lastError;
}

// Runs one job at a time so several papers uploaded together don't hit Gemini all at once.
let extractionQueue = Promise.resolve();
function enqueue(task) {
  const run = extractionQueue.then(task, task);
  extractionQueue = run.catch(() => {});
  return run;
}

// ---------------------------------------------------------------------------
// Extraction
// ---------------------------------------------------------------------------

function buildExtractionPrompt(pageRangeText = '') {
  return `You are extracting exam questions from a scanned PDF or image. Extract every numbered question and all answer options A-E if present. Return only valid JSON. Use this response schema: [{"questionNumber": 1, "questionText": "...", "options": {"A": "...", "B": "...", "C": "...", "D": "...", "E": null}}]. If a question has fewer than five options, set the missing ones to null. Preserve the original wording as closely as possible. ${pageRangeText}`;
}

function toQuestionList(parsed) {
  const list = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.questions)
      ? parsed.questions
      : null;

  if (!list) {
    const error = new Error('Model returned a non-array question payload');
    error.retryable = true;
    throw error;
  }

  const questions = normalizeQuestions(list);
  if (questions.length === 0) {
    const error = new Error('Model returned no questions');
    error.retryable = true;
    throw error;
  }

  return questions;
}

async function extractWithGemini(modelName, fileBuffer, mimeType, pageRangeText = '') {
  const model = getModel(modelName);
  const content = [
    {
      role: 'user',
      parts: [
        { text: buildExtractionPrompt(pageRangeText) },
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

  return toQuestionList(parseJsonResponse(result.response.text()));
}

async function extractWithOpenRouter(fileBuffer, mimeType, pageRangeText = '') {
  if (!openRouterApiKey || !openRouterVisionModel) {
    throw new Error('OpenRouter vision fallback is not configured.');
  }

  const dataUrl = `data:${mimeType};base64,${fileBuffer.toString('base64')}`;
  const filePart = mimeType.includes('pdf')
    ? { type: 'file', file: { filename: 'paper.pdf', file_data: dataUrl } }
    : { type: 'image_url', image_url: { url: dataUrl } };

  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${openRouterApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: openRouterVisionModel,
      messages: [
        {
          role: 'user',
          content: [{ type: 'text', text: buildExtractionPrompt(pageRangeText) }, filePart],
        },
      ],
      temperature: 0.1,
    }),
    signal: AbortSignal.timeout(120_000),
  });

  if (!response.ok) {
    const responseText = await response.text();
    throw new Error(`OpenRouter error ${response.status}: ${responseText}`);
  }

  const completion = await response.json();
  const text = completion.choices?.[0]?.message?.content;
  return toQuestionList(parseJsonResponse(text));
}

// Tries each Gemini model in order (with retries), then OpenRouter vision if configured.
async function extractWithFallback(fileBuffer, mimeType, pageRangeText, label) {
  const errors = [];

  for (const modelName of GEMINI_MODELS) {
    try {
      return await withRetries(
        () => extractWithGemini(modelName, fileBuffer, mimeType, pageRangeText),
        { label: `${label} [${modelName}]` },
      );
    } catch (error) {
      errors.push(`${modelName}: ${shortMessage(error)}`);
      console.warn(`${label}: ${modelName} gave up, trying next option.`);
    }
  }

  if (openRouterApiKey && openRouterVisionModel) {
    try {
      return await withRetries(
        () => extractWithOpenRouter(fileBuffer, mimeType, pageRangeText),
        { label: `${label} [openrouter:${openRouterVisionModel}]` },
      );
    } catch (error) {
      errors.push(`openrouter: ${shortMessage(error)}`);
    }
  }

  throw new Error(`All extraction providers failed. ${errors.join(' | ')}`);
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
  const parsed = await withRetries(
    async () => parseJsonResponse(await callOpenRouter(prompt)),
    { retries: 2, label: 'answer generation' },
  );
  if (!Array.isArray(parsed)) {
    throw new Error('OpenRouter answer payload was not an array');
  }

  return parsed;
}

async function generateQuestionWithOpenRouter(question, courseId, year) {
  const prompt = `Create four plausible multiple-choice options for the exam question below. Return only a JSON object with options (an array of four strings), correctAnswer (zero-based index), and explanation. Do not invent facts if ambiguous. Course: ${courseId || 'General'}; year: ${year || 'General'}. Question: ${question}`;
  const result = await withRetries(
    async () => parseJsonResponse(await callOpenRouter(prompt)),
    { retries: 2, label: 'generate-answer' },
  );
  if (!Array.isArray(result.options) || result.options.length < 4) {
    throw new Error('OpenRouter did not return four answer options.');
  }
  return result;
}

// Shared extraction logic used by both /extract and /process.
// Each page/chunk is isolated: if one fails, the others are still kept.
async function runExtraction(files) {
  const chunkProgress = [];
  const failedChunks = [];
  const chunkResults = [];

  for (let index = 0; index < files.length; index += 1) {
    const file = files[index];
    const fileName = file.originalname || `file-${index + 1}`;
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
      const label = `${fileName} p${startPage}-${endPage}`;

      try {
        const chunkQuestions = await extractWithFallback(file.buffer, mimeType, pageRangeText, label);
        chunkResults.push(...chunkQuestions);
        chunkProgress.push({
          fileName,
          startPage,
          endPage,
          extracted: chunkQuestions.length,
        });
      } catch (error) {
        console.error(`Chunk failed: ${label}`, error);
        failedChunks.push({
          fileName,
          startPage,
          endPage,
          error: shortMessage(error),
        });
      }
    }
  }

  if (chunkResults.length === 0) {
    const details = failedChunks
      .map((chunk) => `${chunk.fileName} (pages ${chunk.startPage}-${chunk.endPage}): ${chunk.error}`)
      .join(' | ');
    const error = new Error(details || 'No questions could be extracted.');
    error.statusCode = 503;
    throw error;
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
      failedChunks,
      partial: failedChunks.length > 0,
    },
  };
}

app.get('/', (_req, res) => {
  res.json({ ok: true, message: 'CampusCBT AI backend is running.' });
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, message: 'CampusCBT AI backend is running.' });
});

// Lists the Gemini models your key can actually call, so you never have to guess names.
app.get(['/models', '/api/models'], async (_req, res) => {
  try {
    if (!apiKey) {
      return res.status(500).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
    }

    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', {
      headers: { 'x-goog-api-key': apiKey },
    });

    if (!response.ok) {
      return res.status(502).json({ error: `Google returned ${response.status}: ${await response.text()}` });
    }

    const data = await response.json();
    const available = (data.models || [])
      .filter((model) => model.supportedGenerationMethods?.includes('generateContent'))
      .map((model) => String(model.name).replace(/^models\//, ''));

    return res.json({ configured: GEMINI_MODELS, available });
  } catch (error) {
    return res.status(500).json({ error: shortMessage(error) });
  }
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

    const result = await enqueue(() => runExtraction(files));
    return res.json(result);
  } catch (error) {
    console.error('Extraction failed:', error);
    const errorMessag
