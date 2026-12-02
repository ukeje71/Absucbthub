import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { answerWithOpenRouter, runExtraction } from '../index.js';

const [fileArgument, answerKeyArgument, scenarioArgument] = process.argv.slice(2);

if (!fileArgument || !answerKeyArgument) {
  console.error(
    'Usage: node server/scripts/benchmark.js <file-path> <answer-key.json> [scenario]',
  );
  process.exitCode = 2;
} else {
  try {
    const filePath = path.resolve(fileArgument);
    const answerKeyPath = path.resolve(answerKeyArgument);
    const fileBuffer = await readFile(filePath);
    const answerKey = JSON.parse(await readFile(answerKeyPath, 'utf8'));
    const scenarios = answerKey.scenarios || {};
    const scenarioName =
      scenarioArgument ||
      answerKey.defaultScenario ||
      (Object.keys(scenarios).length === 1 ? Object.keys(scenarios)[0] : null);
    const scenario = scenarios[scenarioName];

    if (!scenarioName || !scenario || !Array.isArray(scenario.questions)) {
      throw new Error('Answer key must contain the selected scenario and questions array.');
    }

    const mimeTypes = {
      '.jpeg': 'image/jpeg',
      '.jpg': 'image/jpeg',
      '.pdf': 'application/pdf',
      '.png': 'image/png',
      '.webp': 'image/webp',
    };
    const mimetype = mimeTypes[path.extname(filePath).toLowerCase()];
    if (!mimetype) throw new Error('File extension must identify a supported PDF or image.');

    const expectedByNumber = new Map(
      scenario.questions.map((question) => [
        Number(question.questionNumber),
        question,
      ]),
    );
    if (
      expectedByNumber.size !== scenario.questions.length ||
      [...expectedByNumber.values()].some(
        (question) =>
          !Number.isInteger(question.questionNumber) ||
          !['objective', 'theory'].includes(question.type) ||
          (question.type === 'objective' &&
            !/^[A-E]$/i.test(String(question.correctAnswer || ''))) ||
          (question.type === 'theory' &&
            (!Array.isArray(question.requiredPhrases) ||
              question.requiredPhrases.length === 0)),
      )
    ) {
      throw new Error(
        'Answer-key entries need unique numbers and valid type-specific expected answers.',
      );
    }

    const metrics = { retries: 0, extractionFailures: 0 };
    const rows = [];
    const extractionStartedAt = Date.now();
    let extraction;
    try {
      extraction = await runExtraction(
        [
          {
            buffer: fileBuffer,
            mimetype,
            originalname: path.basename(filePath),
          },
        ],
        metrics,
      );
    } catch {
      rows.push({
        stage: mimetype.startsWith('image/')
          ? 'image_upload_and_extraction'
          : 'extraction',
        elapsed_ms: Date.now() - extractionStartedAt,
        questions_returned: 0,
        correct_answers: 0,
        retries: metrics.retries,
        failures: Math.max(metrics.extractionFailures, scenario.questions.length, 1),
      });
      console.table(rows);
      throw new Error('Extraction failed; inspect redacted server logs.');
    }
    rows.push({
      stage: mimetype.startsWith('image/')
        ? 'image_upload_and_extraction'
        : 'extraction',
      elapsed_ms: Date.now() - extractionStartedAt,
      questions_returned: extraction.questions.length,
      correct_answers: 0,
      retries: metrics.retries,
      failures:
        metrics.extractionFailures +
        scenario.questions.filter(
          (question) =>
            !extraction.questions.some(
              (found) =>
                Number(found.questionNumber) === Number(question.questionNumber),
            ),
        ).length,
    });

    const extractedNumbers = new Set(
      extraction.questions.map((question) => Number(question.questionNumber)),
    );
    const typedQuestions = extraction.questions.map((question) => ({
      ...question,
      type: expectedByNumber.get(Number(question.questionNumber))?.type || question.type,
    }));
    const retriesBeforeAnswer = metrics.retries;
    const answerStartedAt = Date.now();
    let answerResult;
    try {
      answerResult = await answerWithOpenRouter(typedQuestions, 'default', metrics);
    } catch {
      rows.push({
        stage: 'answering',
        elapsed_ms: Date.now() - answerStartedAt,
        questions_returned: 0,
        correct_answers: 0,
        retries: metrics.retries - retriesBeforeAnswer,
        failures: Math.max(scenario.questions.length, 1),
      });
      console.table(rows);
      throw new Error('Answering failed; inspect redacted server logs.');
    }

    const answersByNumber = new Map(
      answerResult.answers.map((answer) => [
        Number(answer.questionNumber),
        answer,
      ]),
    );
    const failedNumbers = new Set(
      answerResult.failures.map((failure) => Number(failure.questionNumber)),
    );
    let correctAnswers = 0;
    let missingExpected = 0;
    for (const expected of scenario.questions) {
      const questionNumber = Number(expected.questionNumber);
      if (!extractedNumbers.has(questionNumber)) continue;
      const answer = answersByNumber.get(questionNumber);
      if (!answer) {
        if (!failedNumbers.has(questionNumber)) missingExpected += 1;
        continue;
      }

      if (expected.type === 'objective') {
        if (
          String(answer.correctAnswer || '').toUpperCase() ===
          String(expected.correctAnswer || '').toUpperCase()
        ) {
          correctAnswers += 1;
        }
        continue;
      }

      const answerText = normalizeText(
        [
          answer.modelAnswer,
          answer.markingPoints,
          answer.explanation,
        ].join(' '),
      );
      if (
        Array.isArray(expected.requiredPhrases) &&
        expected.requiredPhrases.length > 0 &&
        expected.requiredPhrases.every((phrase) =>
          answerText.includes(normalizeText(phrase)),
        )
      ) {
        correctAnswers += 1;
      }
    }

    const answerFailures = answerResult.failures.length + missingExpected;
    rows.push({
      stage: 'answering',
      elapsed_ms: Date.now() - answerStartedAt,
      questions_returned: answerResult.answers.length,
      correct_answers: correctAnswers,
      retries: metrics.retries - retriesBeforeAnswer,
      failures: answerFailures,
    });
    rows.push({
      stage: 'total',
      elapsed_ms: rows.reduce((total, row) => total + row.elapsed_ms, 0),
      questions_returned: extraction.questions.length,
      correct_answers: correctAnswers,
      retries: rows.reduce((total, row) => total + row.retries, 0),
      failures: rows.reduce((total, row) => total + row.failures, 0),
    });

    console.log(`scenario=${scenarioName}`);
    console.table(rows);
  } catch (error) {
    console.error(`Benchmark failed: ${error.message}`);
    process.exitCode = 1;
  }
}

function normalizeText(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}
