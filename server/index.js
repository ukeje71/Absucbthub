import express from 'express';
import cors from 'cors';
import multer from 'multer';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { randomUUID } from 'crypto';
import { Readable } from 'stream';
import { GoogleGenerativeAI, SchemaType } from '@google/generative-ai';
import { createCanvas } from '@napi-rs/canvas';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { v2 as cloudinary } from 'cloudinary';
import sharp from 'sharp';
import { rateLimit } from 'express-rate-limit';
import { getFirebaseAdminServices } from './firebaseAdmin.js';
import { makeAccessRouter } from './access.js';
import { makeAccountRouter } from './account.js';
import { makeSessionRouter } from './session.js';
import { makeAdminContentRouter } from './adminContent.js';
import {
  makePaymentRouter,
  makeWebhookHandler,
  webhookLimiter,
} from './payments.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env'), override: true });

const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

if (process.env.NODE_ENV === 'production' && allowedOrigins.length === 0) {
  throw new Error('ALLOWED_ORIGINS must be configured in production.');
}

const { auth: firebaseAuth, database: realtimeDb, firestore } =
  getFirebaseAdminServices();

const app = express();
app.set('trust proxy', 1);
const GEMINI_MODELS = (process.env.GEMINI_MODELS || 'gemini-3.6-flash')
  .split(',')
  .map((model) => model.trim())
  .filter(Boolean);
const PORT = Number(process.env.PORT || 5000);
const IP_RATE_LIMIT_PER_MIN = 100;
const AI_RATE_LIMIT_PER_MIN = readPositiveInteger(
  process.env.AI_RATE_LIMIT_PER_MIN,
  20,
);
const KEY_COOLDOWN_SECONDS = readPositiveInteger(
  process.env.KEY_COOLDOWN_SECONDS,
  60,
);
const EXTRACTION_CONCURRENCY = readPositiveInteger(
  process.env.EXTRACTION_CONCURRENCY,
  3,
);
const MAX_RETRIES_PER_MODEL = readPositiveInteger(
  process.env.MAX_RETRIES_PER_MODEL,
  3,
);
const THEORY_MAX_TOKENS = readPositiveInteger(
  process.env.THEORY_MAX_TOKENS,
  4000,
);
const THEORY_RETRY_MAX_TOKENS = readPositiveInteger(
  process.env.THEORY_RETRY_MAX_TOKENS,
  8000,
);
const MAX_FIGURE_PAGES = readPositiveInteger(process.env.MAX_FIGURE_PAGES, 30);
const FIGURE_MAX_BYTES = readPositiveInteger(
  process.env.FIGURE_MAX_BYTES,
  4 * 1024 * 1024,
);
const FIGURE_PROCESSING_BUDGET_MS = 120_000;

function readPositiveInteger(value, fallback) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function loadKeys(prefix) {
  const escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const matcher = new RegExp(`^${escapedPrefix}(?:_(\\d+))?$`);

  return Object.entries(process.env)
    .map(([name, value]) => {
      const match = name.match(matcher);
      if (!match || typeof value !== 'string' || !value.trim()) return null;
      return {
        name,
        value: value.trim(),
        suffix: match[1] === undefined ? null : Number(match[1]),
      };
    })
    .filter(Boolean)
    .sort((left, right) => {
      if (left.suffix === null) return right.suffix === null ? 0 : -1;
      if (right.suffix === null) return 1;
      return left.suffix - right.suffix || left.name.localeCompare(right.name);
    })
    .map(({ name, value }) => ({ name, value }));
}

const geminiKeys = loadKeys('GEMINI_API_KEY');
const openRouterKeys = loadKeys('OPENROUTER_API_KEY');
const secretValues = [...geminiKeys, ...openRouterKeys]
  .map((key) => key.value)
  .concat(process.env.CLOUDINARY_URL || [])
  .sort((left, right) => right.length - left.length);

function redactSecrets(value) {
  let redacted = String(value ?? '');
  for (const secret of secretValues) {
    if (secret) redacted = redacted.split(secret).join('[REDACTED]');
  }
  return redacted
    .replace(/(Bearer\s+)[^\s"'<>]+/gi, '$1[REDACTED]')
    .replace(/([?&](?:key|api[_-]?key)=)[^&\s]+/gi, '$1[REDACTED]');
}

function errorDetail(error) {
  return redactSecrets(error?.stack || error?.message || String(error));
}

function logServerError(context, error) {
  console.error(`${context}: ${errorDetail(error)}`);
}

function logAiTiming({
  stage,
  provider,
  model,
  key,
  startedAt,
  finishReason,
  usage = {},
  error,
}) {
  const promptTokens = usage.prompt_tokens ?? usage.promptTokenCount ?? 'unknown';
  const completionTokens =
    usage.completion_tokens ?? usage.candidatesTokenCount ?? 'unknown';
  const totalTokens = usage.total_tokens ?? usage.totalTokenCount ?? 'unknown';
  console.info(
    `AI timing stage=${stage} provider=${provider} model=${model} key=${key.name} elapsed_ms=${Date.now() - startedAt} finish_reason=${finishReason ?? 'unknown'} prompt_tokens=${promptTokens} completion_tokens=${completionTokens} total_tokens=${totalTokens} outcome=${error ? 'error' : 'success'}`,
  );
}

const ERROR_CATALOG = {
  BAD_REQUEST: {
    status: 400,
    message: "We couldn't process that request. Check the details and try again.",
  },
  CONTENT_BLOCKED: {
    status: 400,
    message: 'The AI provider blocked this content. Revise it and try again.',
  },
  UNAUTHORIZED: {
    status: 401,
    message: 'Please sign in again to continue.',
  },
  FORBIDDEN: {
    status: 403,
    message: "You don't have permission to use this feature.",
  },
  RATE_LIMITED: {
    status: 429,
    message: "You're making requests too quickly. Wait a minute and try again.",
  },
  AI_BUSY: {
    status: 503,
    message: 'The AI service is busy. Wait a minute and try again.',
  },
  EXTRACTION_EMPTY: {
    status: 422,
    message:
      "We couldn't find any questions in this file. Check that the scan is clear and the questions are numbered, then try again.",
  },
  AI_UNAVAILABLE: {
    status: 503,
    message: 'The AI service is unavailable right now. Please try again later.',
  },
};

class ApiError extends Error {
  constructor(code) {
    super(ERROR_CATALOG[code].message);
    this.name = 'ApiError';
    this.code = code;
    this.statusCode = ERROR_CATALOG[code].status;
  }
}

class AllKeysExhausted extends Error {
  constructor() {
    super('All provider keys were unavailable for this request.');
    this.name = 'AllKeysExhausted';
  }
}

function getPublicError(error) {
  if (error instanceof ApiError) return error;
  if (error instanceof AllKeysExhausted) return new ApiError('AI_BUSY');
  if (Number(error?.statusCode) === 400) return new ApiError('BAD_REQUEST');
  return new ApiError('AI_UNAVAILABLE');
}

function sendApiError(res, error) {
  const apiError = getPublicError(error);
  return res.status(apiError.statusCode).json({
    error: apiError.message,
    errorCode: apiError.code,
  });
}

function errorStatus(error) {
  const status = Number(error?.status ?? error?.statusCode);
  if (Number.isFinite(status) && status > 0) return status;
  const match = String(error?.message || '').match(/\[(\d{3})[^\]]*\]|error (\d{3})/i);
  return match ? Number(match[1] || match[2]) : 0;
}

function isContentBlocked(error) {
  return /content.?blocked|blocked.{0,40}(?:safety|content)|(?:safety|content).{0,40}blocked|finish.?reason.{0,12}safety|content_filter/i.test(
    `${error?.message || ''} ${error?.providerBody || ''}`,
  );
}

function isNetworkError(error) {
  return (
    error?.name === 'AbortError' ||
    error?.name === 'TimeoutError' ||
    /timeout|timed out|fetch failed|ECONNRESET|ETIMEDOUT|EAI_AGAIN|ENOTFOUND|socket hang up|network error/i.test(
      String(error?.message || ''),
    )
  );
}

function readHeader(headers, name) {
  if (typeof headers?.get === 'function') return headers.get(name);
  return headers?.[name] ?? headers?.[name.toLowerCase()] ?? null;
}

function retryAfterSeconds(error) {
  if (Number.isFinite(error?.retryAfterSeconds)) {
    return Math.max(0, error.retryAfterSeconds);
  }

  const value = readHeader(error?.headers || error?.response?.headers, 'retry-after');
  if (!value) return null;

  const seconds = Number(value);
  if (Number.isFinite(seconds)) return Math.max(0, seconds);
  const date = Date.parse(value);
  return Number.isFinite(date) ? Math.max(0, (date - Date.now()) / 1000) : null;
}

async function providerResponseError(response, provider) {
  const body = await response.text();
  const error = new Error(`${provider} returned ${response.status}`);
  error.providerBody = body;
  error.statusCode = response.status;
  error.headers = response.headers;
  error.retryAfterSeconds = retryAfterSeconds(error);
  return error;
}

class KeyPool {
  constructor(prefix, keys) {
    this.prefix = prefix;
    this.entries = keys.map((key) => ({
      ...key,
      cooldownUntil: 0,
      disabled: false,
      failureCount: 0,
      lastUsed: null,
    }));
    this.lastSuccessfulIndex = -1;
    this.disabledLogged = new Set();
    this.unavailableLogged = false;
  }

  get hasEnabledKeys() {
    return this.entries.some((entry) => !entry.disabled);
  }

  getStatus() {
    const now = Date.now();
    return {
      total: this.entries.length,
      onCooldown: this.entries.filter(
        (entry) => !entry.disabled && entry.cooldownUntil > now,
      ).length,
      disabled: this.entries.filter((entry) => entry.disabled).length,
    };
  }

  failUnavailable() {
    this.logUnavailable();
    throw new ApiError('AI_UNAVAILABLE');
  }

  logUnavailable() {
    if (!this.unavailableLogged) {
      console.error(`No available keys for ${this.prefix}.`);
      this.unavailableLogged = true;
    }
  }

  async call(request, label, benchmarkMetrics = null) {
    if (this.entries.length === 0 || !this.hasEnabledKeys) {
      this.failUnavailable();
    }

    let requestAttempts = 0;
    for (let pass = 0; pass < 2; pass += 1) {
      const startIndex =
        this.lastSuccessfulIndex < 0
          ? 0
          : (this.lastSuccessfulIndex + 1) % this.entries.length;
      const now = Date.now();
      const available = [];

      for (let offset = 0; offset < this.entries.length; offset += 1) {
        const index = (startIndex + offset) % this.entries.length;
        const entry = this.entries[index];
        if (!entry.disabled && entry.cooldownUntil <= now) {
          available.push({ entry, index });
        }
      }

      for (const { entry, index } of available) {
        entry.lastUsed = Date.now();
        try {
          requestAttempts += 1;
          if (requestAttempts > 1 && benchmarkMetrics) {
            benchmarkMetrics.retries += 1;
          }
          const result = await request(entry);
          entry.failureCount = 0;
          entry.lastUsed = Date.now();
          this.lastSuccessfulIndex = index;
          return result;
        } catch (error) {
          entry.failureCount += 1;
          const status = errorStatus(error);
          const detail = errorDetail(error).replace(/\s+/g, ' ').slice(0, 1000);

          if (status === 401 || status === 403) {
            entry.disabled = true;
            if (!this.disabledLogged.has(entry.name)) {
              console.error(`${entry.name} was disabled after provider authentication failed.`);
              this.disabledLogged.add(entry.name);
            }
            console.error(`${label} failed for ${this.prefix}: ${detail}`);
            continue;
          }

          if (status === 429) {
            const retryAfter = retryAfterSeconds(error);
            const fallbackSeconds = Math.min(
              600,
              KEY_COOLDOWN_SECONDS * 2 ** Math.min(entry.failureCount - 1, 10),
            );
            const cooldownSeconds = Math.min(
              600,
              retryAfter === null ? fallbackSeconds : retryAfter,
            );
            entry.cooldownUntil = Date.now() + cooldownSeconds * 1000;
            console.warn(`${label} received 429 from ${this.prefix}: ${detail}`);
            continue;
          }

          if (isContentBlocked(error)) {
            console.error(`${label} was content-blocked by ${this.prefix}: ${detail}`);
            throw new ApiError('CONTENT_BLOCKED');
          }
          if (status === 400) {
            console.error(`${label} was rejected by ${this.prefix}: ${detail}`);
            throw new ApiError('BAD_REQUEST');
          }

          if (status >= 500 || isNetworkError(error)) {
            entry.cooldownUntil = Date.now() + 10_000;
            console.warn(`${label} had a transient ${this.prefix} failure: ${detail}`);
            continue;
          }

          console.error(`${label} failed for ${this.prefix}: ${detail}`);
          if (status >= 400 && status < 500) throw new ApiError('BAD_REQUEST');
          throw error;
        }
      }

      if (!this.hasEnabledKeys) this.failUnavailable();
      if (pass === 1) throw new AllKeysExhausted();

      const cooldowns = this.entries
        .filter((entry) => !entry.disabled && entry.cooldownUntil > Date.now())
        .map((entry) => entry.cooldownUntil);
      if (cooldowns.length === 0) throw new AllKeysExhausted();

      const waitMs = Math.min(30_000, Math.max(0, Math.min(...cooldowns) - Date.now()));
      if (waitMs > 0) await sleep(waitMs);
    }

    throw new AllKeysExhausted();
  }
}

const geminiPool = new KeyPool('GEMINI_API_KEY', geminiKeys);
const openRouterPool = new KeyPool('OPENROUTER_API_KEY', openRouterKeys);
const openRouterModel = process.env.OPENROUTER_MODEL || 'openrouter/free';
const openRouterVisionModel = process.env.OPENROUTER_VISION_MODEL || '';
const answerModelOptions = new Map([
  ['gemini-3-8-flash', { provider: 'gemini', model: 'gemini-3.8-flash' }],
]);
const geminiClientCache = new Map();
const extractionJobLimit = Math.min(
  Math.max(geminiKeys.length, 1),
  EXTRACTION_CONCURRENCY,
);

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
      figures: {
        type: SchemaType.ARRAY,
        items: {
          type: SchemaType.OBJECT,
          properties: {
            page: { type: SchemaType.INTEGER },
            box_2d: {
              type: SchemaType.ARRAY,
              items: { type: SchemaType.INTEGER },
            },
            caption: { type: SchemaType.STRING, nullable: true },
            placement: {
              type: SchemaType.STRING,
              enum: [
                'question',
                'option A',
                'option B',
                'option C',
                'option D',
                'option E',
              ],
            },
          },
          required: ['page', 'box_2d', 'placement'],
        },
      },
    },
    required: ['questionNumber', 'questionText', 'options'],
  },
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function getGeminiClient(key) {
  if (!geminiClientCache.has(key.value)) {
    geminiClientCache.set(key.value, new GoogleGenerativeAI(key.value));
  }
  return geminiClientCache.get(key.value);
}

function getModel(key, modelName) {
  return getGeminiClient(key).getGenerativeModel({
    model: modelName,
    generationConfig: { temperature: 0.1 },
  });
}

function sanitizeQuestion(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const questionText = String(raw.questionText ?? '').trim();
  const questionNumber = Number(raw.questionNumber ?? 0);
  if (!questionText || !Number.isFinite(questionNumber)) return null;

  const options = {};
  for (const key of ['A', 'B', 'C', 'D', 'E']) {
    const value = raw.options?.[key] ?? null;
    options[key] = typeof value === 'string' ? value.trim() : value;
  }
  const question = {
    questionNumber,
    questionText,
    options,
    type: raw.type === 'theory' ? 'theory' : 'objective',
    modelAnswer: typeof raw.modelAnswer === 'string' ? raw.modelAnswer : '',
    explanation: typeof raw.explanation === 'string' ? raw.explanation : '',
    correctAnswer: raw.correctAnswer,
    regenerate: raw.regenerate === true,
  };
  if (Array.isArray(raw.figures)) question.figures = raw.figures;
  return question;
}

const FIGURE_PLACEMENTS = new Set([
  'question',
  'option A',
  'option B',
  'option C',
  'option D',
  'option E',
]);

class FigureProcessingError extends Error {
  constructor(reason) {
    super(reason);
    this.reason = reason;
  }
}

function normalizeFigure(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const box = raw.box_2d;
  if (
    !Number.isInteger(raw.page) ||
    raw.page < 1 ||
    !Array.isArray(box) ||
    box.length !== 4 ||
    !box.every((coordinate) =>
      Number.isInteger(coordinate) && coordinate >= 0 && coordinate <= 1000,
    ) ||
    box[0] >= box[2] ||
    box[1] >= box[3] ||
    !FIGURE_PLACEMENTS.has(raw.placement) ||
    (raw.caption !== null && raw.caption !== undefined && typeof raw.caption !== 'string')
  ) {
    return null;
  }
  return {
    page: raw.page,
    box_2d: box,
    caption: raw.caption ?? null,
    placement: raw.placement,
  };
}

async function withFigureDeadline(promise, deadline) {
  const remaining = deadline - Date.now();
  if (remaining <= 0) {
    throw new FigureProcessingError('Figure processing time budget exceeded');
  }

  let timer;
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(
          () => reject(new FigureProcessingError('Figure processing time budget exceeded')),
          remaining,
        );
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

async function renderPdfPage(pdf, pageNumber, deadline) {
  let page;
  let canvas;
  try {
    page = await withFigureDeadline(pdf.getPage(pageNumber), deadline);
    const viewport = page.getViewport({ scale: 200 / 72 });
    canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
    const renderTask = page.render({
      canvasContext: canvas.getContext('2d'),
      viewport,
    });
    try {
      await withFigureDeadline(renderTask.promise, deadline);
    } catch (error) {
      renderTask.cancel();
      throw error;
    }
    return canvas.toBuffer('image/png');
  } catch (error) {
    if (error instanceof FigureProcessingError) throw error;
    throw new FigureProcessingError('PDF page could not be rendered');
  } finally {
    page?.cleanup();
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
  }
}

async function uploadFigureBuffer(buffer, deadline) {
  if (!process.env.CLOUDINARY_URL) {
    throw new FigureProcessingError('Cloudinary is not configured');
  }

  const remaining = deadline - Date.now();
  if (remaining <= 0) {
    throw new FigureProcessingError('Figure processing time budget exceeded');
  }

  return new Promise((resolve, reject) => {
    let uploadStream;
    let settled = false;
    const finish = (error, result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (error || !result?.secure_url) {
        reject(new FigureProcessingError('Cloudinary upload failed'));
        return;
      }
      resolve({
        url: result.secure_url,
        width: result.width,
        height: result.height,
      });
    };
    const timer = setTimeout(() => {
      if (uploadStream) {
        uploadStream.destroy();
      }
      finish(new Error('upload_timeout'));
    }, remaining);

    try {
      uploadStream = cloudinary.uploader.upload_stream(
        {
          folder: 'arcada/figures',
          public_id: randomUUID(),
          resource_type: 'image',
          overwrite: false,
        },
        finish,
      );
      Readable.from([buffer]).pipe(uploadStream);
    } catch {
      finish(new FigureProcessingError('Cloudinary upload failed'));
    }
  });
}

function getFigureCrop(pageWidth, pageHeight, figure) {
  const [ymin, xmin, ymax, xmax] = figure.box_2d;
  const left = Math.max(0, Math.floor((xmin / 1000) * pageWidth) - 8);
  const top = Math.max(0, Math.floor((ymin / 1000) * pageHeight) - 8);
  const right = Math.min(pageWidth, Math.ceil((xmax / 1000) * pageWidth) + 8);
  const bottom = Math.min(pageHeight, Math.ceil((ymax / 1000) * pageHeight) + 8);
  const width = right - left;
  const height = bottom - top;

  if (width < 40 || height < 40) {
    throw new FigureProcessingError('Figure crop is smaller than 40 by 40 pixels');
  }
  if (width * height > pageWidth * pageHeight * 0.95) {
    throw new FigureProcessingError('Figure crop exceeds 95 percent of the page');
  }
  return { left, top, width, height };
}

async function createFigureOutputs(pageBuffer, figure, deadline) {
  try {
    const metadata = await withFigureDeadline(sharp(pageBuffer).metadata(), deadline);
    if (!metadata.width || !metadata.height) {
      throw new FigureProcessingError('Page dimensions are unavailable');
    }
    const crop = getFigureCrop(metadata.width, metadata.height, figure);
    const colorImage = await withFigureDeadline(
      sharp(pageBuffer)
        .extract(crop)
        .normalize()
        .sharpen({ sigma: 0.4 })
        .flatten({ background: '#ffffff' })
        .png()
        .toBuffer({ resolveWithObject: true }),
      deadline,
    );
    if (colorImage.data.length > FIGURE_MAX_BYTES) {
      throw new FigureProcessingError('Figure crop exceeds the configured byte limit');
    }

    const colorPixels = await withFigureDeadline(
      sharp(colorImage.data).ensureAlpha().raw().toBuffer({ resolveWithObject: true }),
      deadline,
    );
    let monochromePixels = 0;
    for (let index = 0; index < colorPixels.data.length; index += 4) {
      const red = colorPixels.data[index];
      const green = colorPixels.data[index + 1];
      const blue = colorPixels.data[index + 2];
      if (Math.max(red, green, blue) - Math.min(red, green, blue) <= 18) {
        monochromePixels += 1;
      }
    }

    const outputs = [{
      variant: 'color',
      buffer: colorImage.data,
      width: colorImage.info.width,
      height: colorImage.info.height,
    }];
    const pixelCount = colorPixels.info.width * colorPixels.info.height;
    if (pixelCount > 0 && monochromePixels / pixelCount >= 0.85) {
      const inkPixels = await withFigureDeadline(
        sharp(colorImage.data)
          .greyscale()
          .ensureAlpha()
          .raw()
          .toBuffer({ resolveWithObject: true }),
        deadline,
      );
      for (let index = 0; index < inkPixels.data.length; index += 4) {
        const gray = inkPixels.data[index];
        inkPixels.data[index + 1] = gray;
        inkPixels.data[index + 2] = gray;
        inkPixels.data[index + 3] = gray >= 245 ? 0 : 255;
      }
      const inkImage = await withFigureDeadline(
        sharp(inkPixels.data, {
          raw: {
            width: inkPixels.info.width,
            height: inkPixels.info.height,
            channels: 4,
          },
        }).png().toBuffer(),
        deadline,
      );
      outputs.push({
        variant: 'ink',
        buffer: inkImage,
        width: inkPixels.info.width,
        height: inkPixels.info.height,
      });
    }

    return outputs;
  } catch (error) {
    if (error instanceof FigureProcessingError) throw error;
    throw new FigureProcessingError('Figure crop could not be processed');
  }
}

async function uploadFigureOutputs(pageBuffer, figure, deadline) {
  const outputs = await createFigureOutputs(pageBuffer, figure, deadline);
  const uploaded = [];
  const failures = [];

  for (const output of outputs) {
    if (output.buffer.length > FIGURE_MAX_BYTES) {
      failures.push('Figure crop exceeds the configured byte limit');
      continue;
    }
    try {
      const uploadedImage = await uploadFigureBuffer(output.buffer, deadline);
      uploaded.push({
        ...uploadedImage,
        alt: figure.caption || `Past paper figure, page ${figure.page}`,
        placement: figure.placement,
        page: figure.page,
        variant: output.variant,
      });
    } catch (error) {
      if (
        error instanceof FigureProcessingError &&
        error.reason === 'Figure processing time budget exceeded'
      ) {
        throw error;
      }
      failures.push(
        error instanceof FigureProcessingError
          ? error.reason
          : 'Cloudinary upload failed',
      );
    }
  }
  return { uploaded, failures };
}

function addFigureWarningIfNeeded(question, warnings, hasFigureMetadata) {
  if (
    !hasFigureMetadata &&
    /\b(diagram|figure|graph|table|chart)\b/i.test(question.questionText)
  ) {
    warnings.push({ questionNumber: question.questionNumber });
  }
}

async function processExtractedFigures(files, questions) {
  const deadline = Date.now() + FIGURE_PROCESSING_BUDGET_MS;
  const failedFigures = [];
  const figureWarnings = [];
  const figuresByQuestion = new Map();
  const filePageGroups = new Map();
  const figureRecords = [];
  const handledFigureIds = new Set();
  let figuresDetected = 0;
  let figuresUploaded = 0;
  let nextFigureId = 0;

  const addFailure = (questionNumber, page, reason) => {
    failedFigures.push({ questionNumber, page, reason });
  };
  const failRecord = (record, reason) => {
    handledFigureIds.add(record.id);
    addFailure(record.question.questionNumber, record.figure.page, reason);
  };

  for (const question of questions) {
    const rawFigures = Array.isArray(question.figures) ? question.figures : [];
    figuresByQuestion.set(question.questionNumber, []);
    addFigureWarningIfNeeded(question, figureWarnings, rawFigures.length > 0);
    question.figures = [];

    for (const rawFigure of rawFigures) {
      figuresDetected += 1;
      const figure = normalizeFigure(rawFigure);
      if (!figure) {
        addFailure(
          question.questionNumber,
          Number.isInteger(rawFigure?.page) && rawFigure.page > 0 ? rawFigure.page : null,
          'Figure metadata is invalid',
        );
        continue;
      }
      const fileIndex = question._sourceFileIndex;
      const file = files[fileIndex];
      if (!file) {
        addFailure(question.questionNumber, figure.page, 'Source file is unavailable');
        continue;
      }
      if (!filePageGroups.has(fileIndex)) filePageGroups.set(fileIndex, new Map());
      const pages = filePageGroups.get(fileIndex);
      if (!pages.has(figure.page)) pages.set(figure.page, []);
      const record = { id: nextFigureId++, question, figure };
      figureRecords.push(record);
      pages.get(figure.page).push(record);
    }
  }

  let renderedPages = 0;
  let pageCapLogged = false;
  let timeBudgetExhausted = false;

  for (const [fileIndex, pageGroups] of filePageGroups) {
    const file = files[fileIndex];
    const isPdf =
      String(file.mimetype || '').toLowerCase().includes('pdf') ||
      /\.pdf$/i.test(file.originalname || '');
    let pdfLoadingTask;
    let pdf;
    let pageBuffer;

    try {
      if (isPdf) {
        pdfLoadingTask = getDocument({ data: new Uint8Array(file.buffer) });
        pdf = await withFigureDeadline(pdfLoadingTask.promise, deadline);
      } else if (pageGroups.size && !pageGroups.has(1)) {
        for (const figures of pageGroups.values()) {
          for (const record of figures) {
            failRecord(record, 'Image uploads only have page 1');
          }
        }
        continue;
      } else if (pageGroups.size) {
        const normalized = await withFigureDeadline(
          sharp(file.buffer).rotate().png().toBuffer({ resolveWithObject: true }),
          deadline,
        );
        pageBuffer = normalized.data;
      }

      for (const [pageNumber, figures] of [...pageGroups.entries()].sort(
        ([left], [right]) => left - right,
      )) {
        if (isPdf && renderedPages >= MAX_FIGURE_PAGES) {
          if (!pageCapLogged) {
            console.warn(
              `Figure page cap reached; renderedPages=${renderedPages} max=${MAX_FIGURE_PAGES}`,
            );
            pageCapLogged = true;
          }
          for (const record of figures) {
            failRecord(record, 'Rendered page cap reached');
          }
          continue;
        }

        if (Date.now() >= deadline) {
          timeBudgetExhausted = true;
          for (const record of figures) {
            failRecord(record, 'Figure processing time budget exceeded');
          }
          continue;
        }

        try {
          if (isPdf) {
            renderedPages += 1;
            pageBuffer = await renderPdfPage(pdf, pageNumber, deadline);
          } else if (pageNumber !== 1) {
            throw new FigureProcessingError('Image uploads only have page 1');
          }

          for (const record of figures) {
            const { question, figure } = record;
            try {
              const { uploaded, failures } = await uploadFigureOutputs(
                pageBuffer,
                figure,
                deadline,
              );
              figuresByQuestion.get(question.questionNumber).push(...uploaded);
              figuresUploaded += uploaded.length;
              handledFigureIds.add(record.id);
              for (const reason of failures) {
                addFailure(question.questionNumber, figure.page, reason);
              }
              if (!uploaded.length && failures.length === 0) {
                addFailure(question.questionNumber, figure.page, 'No figure output was uploaded');
              }
            } catch (error) {
              const reason =
                error instanceof FigureProcessingError
                  ? error.reason
                  : 'Figure crop could not be processed';
              failRecord(record, reason);
              if (reason === 'Figure processing time budget exceeded') {
                timeBudgetExhausted = true;
                break;
              }
            }
          }
        } catch (error) {
          const reason =
            error instanceof FigureProcessingError
              ? error.reason
              : 'Figure page could not be processed';
          for (const record of figures) {
            failRecord(record, reason);
          }
          if (reason === 'Figure processing time budget exceeded') {
            timeBudgetExhausted = true;
          }
        } finally {
          if (isPdf) pageBuffer = undefined;
        }

        if (timeBudgetExhausted) break;
      }
    } catch (error) {
      const reason =
        error instanceof FigureProcessingError
          ? error.reason
          : isPdf
            ? 'PDF could not be opened for figure rendering'
            : 'Image could not be opened for figure processing';
      for (const figures of pageGroups.values()) {
        for (const record of figures) {
          failRecord(record, reason);
        }
      }
      if (reason === 'Figure processing time budget exceeded') {
        timeBudgetExhausted = true;
      }
    } finally {
      if (pdfLoadingTask) {
        try {
          await pdfLoadingTask.destroy();
        } catch {
          console.warn('Figure PDF cleanup failures=1');
        }
      }
    }

    if (timeBudgetExhausted) break;
  }

  if (timeBudgetExhausted) {
    for (const record of figureRecords) {
      if (!handledFigureIds.has(record.id)) {
        failRecord(record, 'Figure processing time budget exceeded');
      }
    }
  }

  const outputQuestions = questions.map(({ _sourceFileIndex, ...question }) => ({
    ...question,
    figures: figuresByQuestion.get(question.questionNumber) || [],
  }));
  const summary = {
    figuresDetected,
    figuresUploaded,
    failedFigures,
    figureWarnings,
  };
  if (figuresDetected > 0 && figuresUploaded === 0) {
    summary.figureNote =
      'Figure processing did not complete; extracted questions are returned without figures.';
  }
  if (timeBudgetExhausted) {
    console.warn(
      `Figure processing time budget reached; figuresDetected=${figuresDetected} figuresUploaded=${figuresUploaded}`,
    );
  }
  return { questions: outputQuestions, summary };
}

function repairJsonEscapes(text) {
  return text.replace(/\\(?!["\\/bfnrt]|u[0-9a-fA-F]{4})/g, '\\\\');
}

function parseJsonResponse(text) {
  if (!text) throw new SyntaxError('Empty response from AI model');
  const candidate = text.trim();
  const match = candidate.match(/\[[\s\S]*\]|\{[\s\S]*\}/);
  const jsonText = match ? match[0] : candidate;
  try {
    return JSON.parse(jsonText);
  } catch {
    return JSON.parse(repairJsonEscapes(jsonText));
  }
}

function normalizeQuestions(list) {
  if (!Array.isArray(list)) throw new Error('AI model returned a non-array question payload');
  const seen = new Set();
  const out = [];
  for (const entry of list) {
    const question = sanitizeQuestion(entry);
    if (!question) continue;
    const key = String(question.questionNumber);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(question);
  }
  return out;
}

function toQuestionList(parsed) {
  const list = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.questions)
      ? parsed.questions
      : null;

  if (!list) {
    throw new Error('Model returned a non-array question payload');
  }

  const questions = normalizeQuestions(list);
  if (questions.length === 0) {
    throw new ApiError('EXTRACTION_EMPTY');
  }
  return questions;
}

function parseExtractionResponse(response, label) {
  const text = typeof response === 'string' ? response : String(response?.text || '');
  try {
    return toQuestionList(parseJsonResponse(text));
  } catch (error) {
    if (error instanceof ApiError && error.code === 'EXTRACTION_EMPTY') {
      const finishReason =
        typeof response === 'object' && response !== null
          ? response.finishReason ?? 'unknown'
          : 'unknown';
      console.warn(
        redactSecrets(
          `Extraction returned no questions: file=${label} finish_reason=${finishReason} output_length=${text.length} output_preview=${JSON.stringify(text.slice(0, 300))}`,
        ),
      );
    }
    throw error;
  }
}

async function withJsonOutputRetries(
  pool,
  request,
  parse,
  label,
  retries = 2,
  benchmarkMetrics = null,
) {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      if (attempt > 0 && benchmarkMetrics) benchmarkMetrics.retries += 1;
      const output = await pool.call(request, label, benchmarkMetrics);
      return parse(output);
    } catch (error) {
      lastError = error;
      const isEmptyExtraction =
        error instanceof ApiError && error.code === 'EXTRACTION_EMPTY';
      if (!(error instanceof SyntaxError) && !isEmptyExtraction) throw error;
      const retryLimit = isEmptyExtraction ? Math.min(retries, 1) : retries;
      if (attempt >= retryLimit) throw error;
      logServerError(
        isEmptyExtraction ? `${label} returned no questions` : `${label} returned invalid JSON`,
        error,
      );
    }
  }
  throw lastError;
}

function estimatePdfPageCount(buffer) {
  if (!buffer || buffer.length === 0) return 1;
  const text = buffer.toString('latin1');
  const pages = [...text.matchAll(/\/Type\s*\/Page\b/gi)];
  if (pages.length > 0) return pages.length;
  const counts = [...text.matchAll(/\/Count\s+(\d+)/gi)].map((m) => Number(m[1]));
  return counts.length > 0 ? Math.max(...counts, 1) : 1;
}

function flagQuestionIssues(questions) {
  const counts = new Map();
  for (const q of questions) {
    counts.set(q.questionNumber, (counts.get(q.questionNumber) || 0) + 1);
  }
  const duplicates = new Set(
    [...counts].filter(([, n]) => n > 1).map(([num]) => String(num)),
  );
  const sorted = [...questions].sort((a, b) => a.questionNumber - b.questionNumber);
  const gaps = sorted.some(
    (q, i) => i > 0 && q.questionNumber - sorted[i - 1].questionNumber > 1,
  );
  const special = /[=<>^_\\/\[\]{}()]/;

  return {
    duplicates,
    gaps,
    flaggedQuestions: sorted.map((q) => {
      const hasEquation =
        special.test(q.questionText) ||
        Object.values(q.options || {}).some((v) => typeof v === 'string' && special.test(v));
      const flags = [];
      if (duplicates.has(String(q.questionNumber))) flags.push('duplicate');
      if (gaps) flags.push('possible missing questions');
      if (hasEquation) flags.push('verify formatting');
      return { ...q, flagged: flags[0] || undefined, allFlags: flags };
    }),
  };
}

function buildExtractionPrompt(pageRangeText = '') {
  return `You are extracting exam questions from a scanned PDF or image. Extract every numbered question and all answer options A-E if present. Return only valid JSON. Use this response schema: [{"questionNumber": 1, "questionText": "...", "options": {"A": "...", "B": "...", "C": "...", "D": "...", "E": null}, "figures": [{"page": 1, "box_2d": [ymin, xmin, ymax, xmax], "caption": null, "placement": "question"}]}]. If a question has fewer than five options, set the missing ones to null. Preserve the original wording as closely as possible. For figures, page is the 1-based absolute page in the file, and box_2d coordinates are integers normalized from 0 to 1000 as [ymin, xmin, ymax, xmax]. If a question includes a diagram, graph, table, or figure, return its location as figures with page and box_2d. Include the figure's caption if one exists. Do not describe the figure's contents. Do not invent figures. ${pageRangeText}`;
}

async function generateGeminiExtraction(key, modelName, fileBuffer, mimeType, pageRangeText) {
  const startedAt = Date.now();
  let finishReason = null;
  let usage = {};
  let error;
  try {
    const model = getModel(key, modelName);
    const result = await model.generateContent({
      contents: [
        {
          role: 'user',
          parts: [
            { text: buildExtractionPrompt(pageRangeText) },
            { inlineData: { mimeType, data: fileBuffer.toString('base64') } },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: extractionSchema,
      },
    });
    finishReason = result.response.candidates?.[0]?.finishReason ?? null;
    usage = result.response.usageMetadata || {};
    return {
      text: result.response.text(),
      finishReason,
    };
  } catch (caughtError) {
    error = caughtError;
    throw caughtError;
  } finally {
    logAiTiming({
      stage: 'extraction',
      provider: 'Gemini',
      model: modelName,
      key,
      startedAt,
      finishReason,
      usage,
      error,
    });
  }
}

async function callOpenRouter(prompt, key, options = {}) {
  const model = options.model || openRouterModel;
  const maxTokens = options.maxTokens;
  const startedAt = Date.now();
  let finishReason = null;
  let usage = {};
  let error;
  const requestBody = {
    model,
    messages: options.system
      ? [
          { role: 'system', content: options.system },
          { role: 'user', content: prompt },
        ]
      : [{ role: 'user', content: prompt }],
    temperature: 0.1,
  };
  if (maxTokens) requestBody.max_tokens = maxTokens;
  if (options.reasoning) requestBody.reasoning = options.reasoning;

  try {
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key.value}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) throw await providerResponseError(response, 'OpenRouter');

    let completion;
    try {
      completion = await response.json();
    } catch (caughtError) {
      const wrapped = new Error(
        `OpenRouter returned invalid response JSON: ${caughtError.message}`,
      );
      wrapped.statusCode = 502;
      throw wrapped;
    }
    const choice = completion.choices?.[0];
    finishReason = choice?.finish_reason ?? null;
    usage = completion.usage || {};
    return {
      content: choice?.message?.content ?? '',
      finishReason,
      usage,
    };
  } catch (caughtError) {
    error = caughtError;
    throw caughtError;
  } finally {
    logAiTiming({
      stage: options.stage || 'answer',
      provider: 'OpenRouter',
      model,
      key,
      startedAt,
      finishReason,
      usage,
      error,
    });
  }
}

async function callGeminiAnswer(prompt, key, modelName, options = {}) {
  const startedAt = Date.now();
  let finishReason = null;
  let usage = {};
  let error;
  const requestBody = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: {
      thinkingConfig: { thinkingLevel: 'HIGH' },
    },
  };
  if (options.system) {
    requestBody.systemInstruction = {
      parts: [{ text: options.system }],
    };
  }

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent`,
      {
        method: 'POST',
        headers: {
          'x-goog-api-key': key.value,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      },
    );
    if (!response.ok) throw await providerResponseError(response, 'Gemini');

    let completion;
    try {
      completion = await response.json();
    } catch (caughtError) {
      const wrapped = new Error(
        `Gemini returned invalid response JSON: ${caughtError.message}`,
      );
      wrapped.statusCode = 502;
      throw wrapped;
    }
    const candidate = completion.candidates?.[0];
    finishReason = candidate?.finishReason ?? null;
    usage = completion.usageMetadata || {};
    return {
      content: (candidate?.content?.parts || [])
        .map((part) => part.text || '')
        .join(''),
      finishReason: finishReason === 'MAX_TOKENS' ? 'length' : finishReason,
      usage,
    };
  } catch (caughtError) {
    error = caughtError;
    throw caughtError;
  } finally {
    logAiTiming({
      stage: options.stage || 'answer',
      provider: 'Gemini',
      model: modelName,
      key,
      startedAt,
      finishReason,
      usage,
      error,
    });
  }
}

async function extractWithOpenRouter(key, fileBuffer, mimeType, pageRangeText = '') {
  const startedAt = Date.now();
  let finishReason = null;
  let usage = {};
  let error;
  const dataUrl = `data:${mimeType};base64,${fileBuffer.toString('base64')}`;
  const filePart = mimeType.includes('pdf')
    ? { type: 'file', file: { filename: 'paper.pdf', file_data: dataUrl } }
    : { type: 'image_url', image_url: { url: dataUrl } };
  try {
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key.value}`,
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
      signal: AbortSignal.timeout(120000),
    });

    if (!response.ok) throw await providerResponseError(response, 'OpenRouter');

    let completion;
    try {
      completion = await response.json();
    } catch (caughtError) {
      const wrapped = new Error(
        `OpenRouter returned invalid response JSON: ${caughtError.message}`,
      );
      wrapped.statusCode = 502;
      throw wrapped;
    }
    finishReason = completion.choices?.[0]?.finish_reason ?? null;
    usage = completion.usage || {};
    return {
      text: completion.choices?.[0]?.message?.content ?? '',
      finishReason,
    };
  } catch (caughtError) {
    error = caughtError;
    throw caughtError;
  } finally {
    logAiTiming({
      stage: 'extraction',
      provider: 'OpenRouter',
      model: openRouterVisionModel,
      key,
      startedAt,
      finishReason,
      usage,
      error,
    });
  }
}

async function extractWithFallback(
  fileBuffer,
  mimeType,
  pageRangeText,
  label,
  benchmarkMetrics = null,
) {
  let lastError;
  let emptyError;
  if (!geminiPool.hasEnabledKeys) geminiPool.logUnavailable();

  for (const modelName of GEMINI_MODELS) {
    if (!geminiPool.hasEnabledKeys) break;
    try {
      return await withJsonOutputRetries(
        geminiPool,
        (key) => generateGeminiExtraction(key, modelName, fileBuffer, mimeType, pageRangeText),
        (response) => parseExtractionResponse(response, label),
        `${label} [${modelName}]`,
        MAX_RETRIES_PER_MODEL,
        benchmarkMetrics,
      );
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.code !== 'AI_BUSY' &&
        error.code !== 'AI_UNAVAILABLE' &&
        error.code !== 'EXTRACTION_EMPTY'
      ) {
        throw error;
      }
      if (error instanceof ApiError && error.code === 'EXTRACTION_EMPTY') {
        emptyError = error;
      }
      lastError = error;
      console.warn(`${label}: ${modelName} failed; trying the next configured option.`);
    }
  }

  if (openRouterVisionModel && !openRouterPool.hasEnabledKeys) {
    openRouterPool.logUnavailable();
  }
  if (openRouterVisionModel && openRouterPool.hasEnabledKeys) {
    try {
      return await withJsonOutputRetries(
        openRouterPool,
        (key) => extractWithOpenRouter(key, fileBuffer, mimeType, pageRangeText),
        (response) => parseExtractionResponse(response, label),
        `${label} [openrouter:${openRouterVisionModel}]`,
        MAX_RETRIES_PER_MODEL,
        benchmarkMetrics,
      );
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.code !== 'AI_BUSY' &&
        error.code !== 'EXTRACTION_EMPTY'
      ) {
        throw error;
      }
      if (error instanceof ApiError && error.code === 'EXTRACTION_EMPTY') {
        emptyError = error;
      }
      lastError = error;
    }
  }

  if (emptyError) throw emptyError;
  const hasVisionFallback = Boolean(openRouterVisionModel && openRouterPool.hasEnabledKeys);
  if (!geminiPool.hasEnabledKeys && !hasVisionFallback) {
    throw new ApiError('AI_UNAVAILABLE');
  }
  if (lastError instanceof AllKeysExhausted) throw lastError;
  throw new AllKeysExhausted();
}

async function answerWithOpenRouter(
  questions,
  modelOptionId = 'default',
  benchmarkMetrics = null,
) {
  const answers = [];
  const failures = [];
  const skipped = [];
  const selectedModel = answerModelOptions.get(modelOptionId) || {
    provider: 'openrouter',
    model: openRouterModel,
  };
  const answerPool =
    selectedModel.provider === 'gemini' ? geminiPool : openRouterPool;
  const callAnswerModel = (prompt, key, options) =>
    selectedModel.provider === 'gemini'
      ? callGeminiAnswer(prompt, key, selectedModel.model, options)
      : callOpenRouter(prompt, key, options);

  const objectiveQuestions = questions.filter((question) => question.type === 'objective');
  const theoryQuestions = questions.filter((question) => question.type === 'theory');

  for (const question of objectiveQuestions) {
    if (!question.regenerate && question.correctAnswer != null && String(question.explanation || '').trim()) {
      skipped.push(question.questionNumber);
    }
  }
  for (const question of theoryQuestions) {
    if (!question.regenerate && String(question.modelAnswer || '').trim()) {
      skipped.push(question.questionNumber);
    }
  }

  const pendingObjectives = objectiveQuestions.filter(
    (question) => question.regenerate || question.correctAnswer == null || !String(question.explanation || '').trim(),
  );
  const objectivePrompt = (batch) => `Answer these objective exam questions. For each question, return:
- correctAnswer: the correct option letter
- explanation: a short reason the correct option is right
- wrongOptionReasons: an object mapping every other option letter to a one-line reason it is wrong
Never guess; use confidence "low" when uncertain.
Keep the existing frontend format, but include wrongOptionReasons.
Return only a JSON array with questionNumber, correctAnswer, explanation, wrongOptionReasons, and confidence.
Questions: ${JSON.stringify(batch)}`;

  for (let offset = 0; offset < pendingObjectives.length; offset += 10) {
    const batch = pendingObjectives.slice(offset, offset + 10);
    try {
      const batchLabel = `${batch[0].questionNumber}-${batch[batch.length - 1].questionNumber}`;
      const result = await answerPool.call(
        (key) => callAnswerModel(objectivePrompt(batch), key, {
          reasoning: { enabled: false },
          stage: 'objective_answer',
        }),
        `${selectedModel.model} objective answer batch ${batchLabel}`,
        benchmarkMetrics,
      );
      console.info(
        `Answer model handled: model=${selectedModel.model} type=objective batch=${batchLabel}`,
      );
      const content = result.content;
      if (!String(content || '').trim()) throw new Error('Empty answer content');
      const parsed = parseJsonResponse(content);
      if (!Array.isArray(parsed)) throw new Error('Objective answer payload was not an array');
      for (const item of parsed) {
        const questionNumber = Number(item.questionNumber);
        const correctAnswer = String(item.correctAnswer || '').trim().toUpperCase();
        const explanation = String(item.explanation || '').trim();
        if (!/^[A-E]$/.test(correctAnswer) || !explanation) continue;
        answers.push({
          questionNumber,
          correctAnswer,
          explanation,
          wrongOptionReasons: item.wrongOptionReasons || {},
          confidence: item.confidence === 'low' ? 'low' : 'high',
        });
      }
      const found = new Set(parsed.map((item) => Number(item.questionNumber)));
      for (const question of batch) {
        if (!found.has(question.questionNumber)) {
          failures.push({ questionNumber: question.questionNumber, reason: 'No valid answer returned for this question' });
          console.error(`Theory/objective answer failed for question ${question.questionNumber}: no valid answer returned`);
        }
      }
    } catch (error) {
      for (const question of batch) {
        const reason = error?.message || 'Objective batch failed';
        failures.push({ questionNumber: question.questionNumber, reason });
        console.error(`Objective answer failed for question ${question.questionNumber}: ${reason}`);
      }
    }
  }

  const theoryPrompt = (question) => `Question ${question.questionNumber}: ${question.questionText}`;
  const theorySystemPrompt = 'You are an experienced university lecturer writing a model answer for a student preparing for an exam. Write a long, detailed, well-organised answer: a short introduction or definition; the main points, each with a heading, a clear explanation, the reasoning behind it, and a concrete example; formulas, steps, or worked calculations where relevant; and a brief conclusion. If the question has parts (a), (b), (c), answer each part separately under its own heading. Match depth to the question: broader or higher-mark questions need more. Use clear, simple English and markdown formatting. Then give marking points: the specific points an examiner would award marks for. If the question depends on a diagram you cannot see, say so, and do not invent its contents. If you are unsure of a fact, say so plainly. Never invent facts, figures, citations, or sources. Do not mention that you are an AI inside the answer. Return only JSON with the fields modelAnswer, markingPoints, explanation, confidence (\'high\' or \'low\').';

  const pendingTheory = theoryQuestions.filter(
    (question) => question.regenerate || !String(question.modelAnswer || '').trim(),
  );
  let nextTheoryIndex = 0;
  const workers = Array.from({ length: Math.min(2, pendingTheory.length) }, async () => {
    while (nextTheoryIndex < pendingTheory.length) {
      const index = nextTheoryIndex++;
      const question = pendingTheory[index];
      const firstLimit = THEORY_MAX_TOKENS;
      let limit = firstLimit;
      let lastReason = 'Theory answer failed';
      try {
        let succeeded = false;
        let lengthRetried = false;
        while (!succeeded) {
          const result = await answerPool.call(
            (key) => callAnswerModel(theoryPrompt(question), key, {
              system: theorySystemPrompt,
              reasoning: { enabled: true },
              maxTokens: limit,
              stage: 'theory_answer',
            }),
            `${selectedModel.model} theory answer for question ${question.questionNumber}`,
            benchmarkMetrics,
          );

          if (result.finishReason === 'length') {
            lastReason = 'Response stopped at length';
            if (!lengthRetried) {
              lengthRetried = true;
              if (benchmarkMetrics) benchmarkMetrics.retries += 1;
              limit = Math.min(firstLimit * 2, THEORY_RETRY_MAX_TOKENS);
              console.warn(
                `Retrying theory question ${question.questionNumber}: first_limit=${firstLimit} retry_limit=${limit}`,
              );
              continue;
            }
            throw new Error(lastReason);
          }

          try {
            const content = String(result.content || '').trim();
            if (!content) throw new Error('Empty answer content');
            const parsed = parseJsonResponse(content);
            if (!parsed || typeof parsed !== 'object') throw new Error('Invalid theory JSON');
            const modelAnswer = String(parsed.modelAnswer || '').trim();
            const markingPoints = String(parsed.markingPoints || '').trim();
            const explanation = String(parsed.explanation || '').trim();
            if (!modelAnswer || !markingPoints || !explanation) throw new Error('Theory JSON missing required fields');
            answers.push({
              questionNumber: question.questionNumber,
              modelAnswer,
              markingPoints,
              explanation,
              confidence: parsed.confidence === 'low' ? 'low' : 'high',
            });
            const completionTokens =
              result.usage?.completion_tokens ??
              result.usage?.candidatesTokenCount;
            console.info(
              `Theory answer succeeded for question ${question.questionNumber}: finish_reason=${result.finishReason ?? 'unknown'}${completionTokens == null ? '' : ` completion_tokens=${completionTokens}`}`,
            );
            succeeded = true;
          } catch (error) {
            lastReason = error?.message || 'Theory answer failed';
            throw error;
          }
        }
      } catch (error) {
        const reason = error?.message || lastReason;
        failures.push({ questionNumber: question.questionNumber, reason });
        console.error(`Theory answer failed for question ${question.questionNumber}: ${reason}`);
      }
    }
  });
  await Promise.all(workers);

  answers.sort((a, b) => a.questionNumber - b.questionNumber);
  failures.sort((a, b) => a.questionNumber - b.questionNumber);
  skipped.sort((a, b) => a - b);
  return { answers, failures, skipped };
}

async function generateQuestionWithOpenRouter(question, courseId, year) {
  const prompt = `Create four plausible multiple-choice options for the exam question below. Return only a JSON object with options (an array of four strings), correctAnswer (zero-based index), and explanation. Do not invent facts if ambiguous. Course: ${courseId || 'General'}; year: ${year || 'General'}. Question: ${question}`;
  const result = await withJsonOutputRetries(
    openRouterPool,
    async (key) => (await callOpenRouter(prompt, key, { reasoning: { enabled: false } })).content,
    parseJsonResponse,
    'generate-answer',
  );
  if (!Array.isArray(result.options) || result.options.length < 4) {
    throw new ApiError('BAD_REQUEST');
  }
  return result;
}

function createSemaphore(limit) {
  let active = 0;
  const waiting = [];

  return async function run(task) {
    if (active >= limit) {
      await new Promise((resolve) => waiting.push(resolve));
    }
    active += 1;
    try {
      return await task();
    } finally {
      active -= 1;
      waiting.shift()?.();
    }
  };
}

const runExtractionJob = createSemaphore(extractionJobLimit);

async function runExtraction(files, benchmarkMetrics = null) {
  const chunkProgress = [];
  const failedChunks = [];
  const chunkResults = [];
  let terminalError;
  let emptyChunkCount = 0;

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
      const chunkStartedAt = Date.now();
      let chunkQuestions = 0;
      let chunkOutcome = 'success';

      try {
        const questions = await extractWithFallback(
          file.buffer,
          mimeType,
          pageRangeText,
          label,
          benchmarkMetrics,
        );
        chunkQuestions = questions.length;
        chunkResults.push(
          ...questions.map((question) => ({
            ...question,
            _sourceFileIndex: index,
          })),
        );
        chunkProgress.push({ fileName, startPage, endPage, extracted: questions.length });
      } catch (error) {
        chunkOutcome = 'error';
        if (benchmarkMetrics) benchmarkMetrics.extractionFailures += 1;
        logServerError(`Chunk failed: ${label}`, error);
        if (error instanceof ApiError && error.code === 'EXTRACTION_EMPTY') {
          emptyChunkCount += 1;
        } else if (error instanceof ApiError && error.code !== 'AI_BUSY') {
          terminalError = error;
        }
        failedChunks.push({
          fileName,
          startPage,
          endPage,
          error: getPublicError(error).message,
        });
      } finally {
        const keyNames = [
          ...new Set([...geminiKeys, ...openRouterKeys].map((key) => key.name)),
        ];
        console.info(
          `AI timing stage=extraction_chunk provider=multi model=multiple key=${keyNames.join('|') || 'none'} elapsed_ms=${Date.now() - chunkStartedAt} finish_reason=not_applicable prompt_tokens=unknown completion_tokens=unknown total_tokens=unknown questions_returned=${chunkQuestions} outcome=${chunkOutcome}`,
        );
      }
    }
  }

  if (chunkResults.length === 0) {
    if (failedChunks.length > 0 && emptyChunkCount === failedChunks.length) {
      throw new ApiError('EXTRACTION_EMPTY');
    }
    if (terminalError) throw terminalError;
    const error = new AllKeysExhausted();
    error.statusCode = 503;
    throw error;
  }

  const figureSourceByQuestion = new Map();
  for (const question of chunkResults) {
    if (!figureSourceByQuestion.has(question.questionNumber)) {
      figureSourceByQuestion.set(question.questionNumber, question._sourceFileIndex);
    }
  }
  const sorted = [...normalizeQuestions(chunkResults)].sort(
    (a, b) => a.questionNumber - b.questionNumber,
  );
  const issueReport = flagQuestionIssues(sorted);
  const questionsWithSources = issueReport.flaggedQuestions.map((question) => ({
    ...question,
    _sourceFileIndex: figureSourceByQuestion.get(question.questionNumber),
  }));
  let figureResults;
  try {
    figureResults = await processExtractedFigures(files, questionsWithSources);
  } catch {
    const figuresDetected = questionsWithSources.reduce(
      (count, question) => count + (Array.isArray(question.figures) ? question.figures.length : 0),
      0,
    );
    const figureWarnings = questionsWithSources
      .filter(
        (question) =>
          (!Array.isArray(question.figures) || question.figures.length === 0) &&
          /\b(diagram|figure|graph|table|chart)\b/i.test(question.questionText),
      )
      .map((question) => ({ questionNumber: question.questionNumber }));
    console.warn(
      `Figure processing failed; figuresDetected=${figuresDetected} figuresUploaded=0`,
    );
    figureResults = {
      questions: questionsWithSources.map(({ _sourceFileIndex, ...question }) => ({
        ...question,
        figures: [],
      })),
      summary: {
        figuresDetected,
        figuresUploaded: 0,
        failedFigures: questionsWithSources.flatMap((question) =>
          (Array.isArray(question.figures) ? question.figures : []).map((figure) => ({
            questionNumber: question.questionNumber,
            page: Number.isInteger(figure?.page) && figure.page > 0 ? figure.page : null,
            reason: 'Figure processing failed',
          })),
        ),
        figureWarnings,
        ...(figuresDetected > 0
          ? {
              figureNote:
                'Figure processing did not complete; extracted questions are returned without figures.',
            }
          : {}),
      },
    };
  }

  return {
    questions: figureResults.questions,
    summary: {
      totalQuestions: sorted.length,
      duplicates: [...issueReport.duplicates],
      hasGap: issueReport.gaps,
      chunkProgress,
      failedChunks,
      partial: failedChunks.length > 0,
      ...figureResults.summary,
    },
  };
}

function getFiles(req) {
  return Array.isArray(req.files) && req.files.length > 0
    ? req.files
    : req.file
      ? [req.file]
      : [];
}

async function authenticateFirebaseToken(req, res, next) {
  const authorization = req.get('authorization') || '';
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) return sendApiError(res, new ApiError('UNAUTHORIZED'));

  try {
    req.firebaseUser = await firebaseAuth.verifyIdToken(match[1]);
    return next();
  } catch (error) {
    logServerError('Firebase ID token verification failed', error);
    return sendApiError(res, new ApiError('UNAUTHORIZED'));
  }
}

async function resolveFirebaseUserRole(uid) {
  let role = null;
  try {
    const roleSnapshot = await realtimeDb.ref(`users/${uid}/role`).get();
    role = roleSnapshot.exists() ? roleSnapshot.val() : null;
  } catch (error) {
    logServerError('Realtime Database role lookup failed', error);
  }

  if (role === null) {
    const profile = await firestore.collection('users').doc(uid).get();
    role = profile.exists ? profile.data()?.role : null;
  }
  return role;
}

async function requireAdminRole(req, res, next) {
  try {
    const role = await resolveFirebaseUserRole(req.firebaseUser.uid);
    if (role !== 'admin') return sendApiError(res, new ApiError('FORBIDDEN'));
    return next();
  } catch (error) {
    logServerError('Admin role lookup failed', error);
    return sendApiError(res, new ApiError('AI_UNAVAILABLE'));
  }
}

const AI_ROUTE_PATHS = new Set([
  '/questions/extract',
  '/api/questions/extract',
  '/questions/answer',
  '/api/questions/answer',
  '/generate-answer',
  '/api/generate-answer',
  '/questions/process',
  '/api/questions/process',
  '/api/ai/status',
]);

app.post(
  '/api/payments/webhook',
  express.raw({ type: '*/*', limit: '1mb' }),
  webhookLimiter,
  makeWebhookHandler({ firestore }),
);

app.use(cors({ origin: allowedOrigins.length > 0 ? allowedOrigins : true }));

const ipRateLimiter = rateLimit({
  windowMs: 60_000,
  limit: IP_RATE_LIMIT_PER_MIN,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: (req) => AI_ROUTE_PATHS.has(req.path),
  handler: (_req, res) =>
    res.status(429).json({
      error: ERROR_CATALOG.RATE_LIMITED.message,
      errorCode: 'RATE_LIMITED',
    }),
});

app.use(ipRateLimiter);
app.use(express.json({ limit: '10mb' }));

app.use(
  '/api/access',
  makeAccessRouter({ firestore, authenticateFirebaseToken }),
);
app.use(
  '/api/account',
  makeAccountRouter({
    auth: firebaseAuth,
    firestore,
    realtimeDb,
    authenticateFirebaseToken,
  }),
);
app.use(
  '/api/session',
  makeSessionRouter({
    firestore,
    authenticateFirebaseToken,
    requireAdminRole,
    resolveUserRole: resolveFirebaseUserRole,
  }),
);
app.use(
  '/api/payments',
  makePaymentRouter({ firestore, authenticateFirebaseToken }),
);

const aiRateLimiter = rateLimit({
  windowMs: 60_000,
  limit: AI_RATE_LIMIT_PER_MIN,
  keyGenerator: (req) => req.firebaseUser.uid,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (_req, res) =>
    res.status(429).json({
      error: ERROR_CATALOG.RATE_LIMITED.message,
      errorCode: 'RATE_LIMITED',
    }),
});

const adminRequestLimiter = rateLimit({
  windowMs: 60_000,
  limit: 30,
  keyGenerator: (req) => req.firebaseUser.uid,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
});

app.use(
  '/api/admin',
  makeAdminContentRouter({
    firestore,
    authenticateFirebaseToken,
    requireAdminRole,
    adminRequestLimiter,
  }),
);

app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.get('/api/health', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.patch(
  '/api/admin-requests/:requestId',
  authenticateFirebaseToken,
  adminRequestLimiter,
  requireAdminRole,
  async (req, res) => {
    const { requestId } = req.params;
    const status = req.body?.status;
    if (
      !/^[A-Za-z0-9_-]{1,200}$/.test(requestId) ||
      !['approved', 'denied'].includes(status)
    ) {
      return res.status(400).json({
        error: 'The admin request update is invalid.',
        errorCode: 'BAD_REQUEST',
      });
    }

    try {
      const requestRef = realtimeDb.ref(`adminRequests/${requestId}`);
      const requestSnapshot = await requestRef.get();
      if (!requestSnapshot.exists()) {
        return res.status(404).json({
          error: 'The admin request could not be found.',
          errorCode: 'NOT_FOUND',
        });
      }

      const request = requestSnapshot.val();
      if (request.status !== 'pending' && request.status !== status) {
        return res.status(409).json({
          error: 'This admin request has already been resolved.',
          errorCode: 'REQUEST_ALREADY_RESOLVED',
        });
      }

      if (status === 'approved') {
        if (typeof request.userId !== 'string' || !request.userId) {
          return res.status(400).json({
            error: 'The admin request is missing its user.',
            errorCode: 'BAD_REQUEST',
          });
        }
        await firestore.collection('users').doc(request.userId).set(
          { role: 'admin' },
          { merge: true },
        );
      }
      if (request.status === status) return res.json({ success: true });

      const updates = {
        [`adminRequests/${requestId}/status`]: status,
        [`adminRequests/${requestId}/resolvedAt`]: Date.now(),
        ...(status === 'approved'
          ? { [`users/${request.userId}/role`]: 'admin' }
          : {}),
      };
      await realtimeDb.ref().update(updates);
      return res.json({ success: true });
    } catch (error) {
      logServerError('Admin request resolution failed', error);
      return res.status(500).json({
        error: 'The admin request could not be updated. Please retry.',
        errorCode: 'SERVER_ERROR',
      });
    }
  },
);

app.get('/', (_req, res) => {
  res.json({ ok: true, message: 'Arcada AI backend is running.' });
});

app.get('/api/ai/status', authenticateFirebaseToken, aiRateLimiter, requireAdminRole, (_req, res) => {
  return res.json({
    gemini: geminiPool.getStatus(),
    openrouter: openRouterPool.getStatus(),
  });
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
});
const uploadMany = upload.array('file', 20);

async function handleExtractRequest(req, res) {
  try {
    const files = getFiles(req);
    if (files.length === 0) return sendApiError(res, new ApiError('BAD_REQUEST'));
    const result = await runExtractionJob(() => runExtraction(files));
    return res.json(result);
  } catch (error) {
    logServerError('Extraction failed', error);
    return sendApiError(res, error);
  }
}

async function handleAnswerRequest(req, res) {
  try {
    const questions = Array.isArray(req.body?.questions)
      ? req.body.questions
      : Array.isArray(req.body)
        ? req.body
        : [];

    if (!questions.length) {
      return sendApiError(res, new ApiError('BAD_REQUEST'));
    }

    const sanitized = questions
      .map((question) => {
        const normalized = sanitizeQuestion(question);
        return normalized
          ? { ...normalized, type: question.type === 'theory' ? 'theory' : 'objective' }
          : null;
      })
      .filter(Boolean);

    return res.json(
      await answerWithOpenRouter(sanitized, req.body?.modelOptionId),
    );
  } catch (error) {
    logServerError('Answer generation failed', error);
    return sendApiError(res, error);
  }
}

async function handleGenerateAnswerRequest(req, res) {
  try {
    const question = String(req.body?.question || '').trim();
    if (!question) return sendApiError(res, new ApiError('BAD_REQUEST'));
    const result = await generateQuestionWithOpenRouter(
      question,
      req.body?.courseId,
      req.body?.year,
    );
    return res.json(result);
  } catch (error) {
    logServerError('Answer generation failed', error);
    return sendApiError(res, error);
  }
}

async function handleProcessRequest(req, res) {
  try {
    const files = getFiles(req);
    if (files.length === 0) return sendApiError(res, new ApiError('BAD_REQUEST'));

    const extraction = await runExtractionJob(() => runExtraction(files));
    if (!extraction.questions.length) {
      return sendApiError(res, new ApiError('BAD_REQUEST'));
    }

    let answers = [];
    let answerError;
    try {
      const answerResult = await answerWithOpenRouter(extraction.questions);
      answers = answerResult.answers;
      if (answerResult.failures.length) {
        answerError = `Failed questions: ${answerResult.failures.map((failure) => failure.questionNumber).join(', ')}`;
        for (const failure of answerResult.failures) {
          console.error(`Answer generation failed for question ${failure.questionNumber}: ${failure.reason}`);
        }
      }
    } catch (error) {
      logServerError('Answer generation failed inside /process', error);
      answerError = getPublicError(error).message;
    }

    return res.json({
      questions: extraction.questions,
      answers,
      answerError,
      summary: extraction.summary,
    });
  } catch (error) {
    logServerError('Combined processing failed', error);
    return sendApiError(res, error);
  }
}

const adminAiMiddleware = [authenticateFirebaseToken, aiRateLimiter, requireAdminRole];

app.post('/questions/extract', ...adminAiMiddleware, uploadMany, handleExtractRequest);
app.post('/api/questions/extract', ...adminAiMiddleware, uploadMany, handleExtractRequest);
app.post('/questions/answer', ...adminAiMiddleware, handleAnswerRequest);
app.post('/api/questions/answer', ...adminAiMiddleware, handleAnswerRequest);
app.post('/generate-answer', ...adminAiMiddleware, handleGenerateAnswerRequest);
app.post('/api/generate-answer', ...adminAiMiddleware, handleGenerateAnswerRequest);
app.post('/questions/process', ...adminAiMiddleware, uploadMany, handleProcessRequest);
app.post('/api/questions/process', ...adminAiMiddleware, uploadMany, handleProcessRequest);

app.use((error, _req, res, next) => {
  if (res.headersSent) return next(error);
  logServerError('Request failed', error);
  if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({
      error: ERROR_CATALOG.BAD_REQUEST.message,
      errorCode: 'BAD_REQUEST',
    });
  }
  return sendApiError(res, error);
});

export { answerWithOpenRouter, runExtraction };

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  app.listen(PORT, () => {
    console.log(`Arcada AI backend running on port ${PORT}`);
    console.log(`GEMINI_API_KEY count: ${geminiKeys.length}`);
    console.log(`OPENROUTER_API_KEY count: ${openRouterKeys.length}`);
  });
}
