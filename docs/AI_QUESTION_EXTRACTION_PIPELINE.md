# AI-Powered Question Extraction from Images/PDFs — ABSU CBT Hub

## Implementation Prompt

### Context for the agent

ABSU CBT Hub is a React + Firebase Realtime Database PWA with Zustand for state, Tailwind for styling, and Node/NestJS available for backend work. The admin currently has to manually type every question, option, and answer when uploading past questions — for courses with 50+ questions this is slow and error-prone.

This feature allows an admin to upload a raw file (photo or compiled PDF of scanned pages — most source PDFs are scanned images rather than real text layers) and have an AI model extract, structure, answer, and explain every question automatically, ready for admin review before saving.

Do not use any PDF-to-image conversion library anywhere in this feature, including `pdf-to-img`, `pdf-poppler`, `pdftoppm`, or canvas-based `pdf.js` rendering. Gemini accepts PDF and image files natively and handles page rendering internally. This removes the need for local PDF rasterization entirely, and past attempts using those libraries were unreliable. If the model architecture ever needs to change, this constraint must be reconsidered explicitly rather than silently reintroduced.

---

## 1. Pipeline overview — two stages, not one combined call

The system must use a two-stage pipeline.

### Stage 1 — Extraction

Raw file (PDF or image) -> structured question data (number, text, options A-E).

- Model: vision-capable Gemini model.
- One call per file or per chunk, as described in section 4.
- Goal: extract all visible questions and options from the uploaded document.

### Stage 2 — Answering

Structured question data from Stage 1 -> correct answer + explanation per question.

- Model: plain text Gemini call.
- No vision required.
- Must run separately from Stage 1.

Do not attempt to extract, answer, and explain in a single call. Doing so reduces accuracy and makes failures harder to isolate and retry.

---

## 2. Backend requirement — non-negotiable

All AI calls must go through a backend proxy. Never call the Gemini API directly from the React client. The API key must not be present in client-side code or visible in the browser network tab.

The client uploads the file to the backend; the backend handles all AI communication and returns structured results to the client.

Required endpoints:

- `POST /questions/extract` — accepts the uploaded file, runs Stage 1, and returns structured questions.
- `POST /questions/answer` — accepts Stage 1 output, runs Stage 2, and returns questions with answers and explanations attached.

The backend can be implemented as NestJS endpoints or Firebase Cloud Functions, but the AI communication must remain server-side only.

---

## 3. Stage 1 — Extraction, in detail

### Model and input

- Model: Gemini, Flash tier, vision-capable.
- Input: the raw uploaded file sent directly to Gemini.
- Files under Gemini inline-request size limits: send as base64 inline in the request.
- Files above the inline limit: upload via the Gemini Files API first, then reference the returned file ID in the request.
- Check current Gemini limits before hardcoding any cutoff value. Do not assume a fixed threshold without verifying against the current API rules.

### Extraction target

The prompt should instruct the model to extract, for the entire document (all pages):

- question number
- full question text
- all answer options (A through E, however many exist per question; do not assume exactly 5 if the source varies)

### Structured output requirement

Use Gemini's `responseSchema` / JSON schema mode rather than relying on a text prompt that says "return JSON".

Exact example schema:

```json
[
  {
    "questionNumber": 1,
    "questionText": "What is the capital of Abia State?",
    "options": {
      "A": "Umuahia",
      "B": "Owerri",
      "C": "Enugu",
      "D": "Calabar",
      "E": null
    }
  }
]
```

This is the contract that should be enforced by the backend tooling.

### Handling equations, diagrams, and unusual symbols

If a question contains an equation, diagram, or non-text symbol the model may struggle with, the extracted `questionText` should still be returned as-is as a best effort.

Flagging of issues should happen in backend validation and admin review flow, not by instructing the model to self-flag. The model cannot reliably judge its own extraction accuracy.

---

## 4. Chunking large documents

Do not send an arbitrarily large multi-page PDF as a single request without a page-count safeguard.

Before sending a file to Gemini, check the page count using lightweight metadata extraction rather than full rendering. If the page count exceeds a threshold, split the request into sequential page-range chunks.

Recommended starting threshold:

- around 15–20 pages, adjustable based on Gemini rate limits and observed reliability

Example chunking pattern:

- pages 1–15
- pages 16–30
- etc.

### Important chunking rules

- Process chunks sequentially with a short delay between requests.
- Do not run chunks in parallel.
- Respect free-tier per-minute rate limits and avoid simultaneous throttling.
- Append each chunk's extracted questions to one running list in the backend.
- Do not ask the AI to merge chunk output itself; your backend code must merge the arrays.

---

## 5. Merge, sort, and flag — done in your own code, not by the AI

After all chunks for one upload are extracted:

1. Combine all extracted questions from every chunk into one array.
2. Sort by `questionNumber` ascending.
3. Detect and flag issues in backend code without silently fixing or dropping data.

### Required checks

- Duplicate question numbers: mark both/all instances as `flagged: "duplicate"`.
- Gaps in numbering: if numbering jumps (for example 12 -> 15), mark the batch summary as `flagged: "possible missing questions"`.
- Questions containing likely equations/special notation: flag as `flagged: "verify formatting"` using a simple heuristic or manual review fallback.

This flagged, sorted array is what gets returned to the client after Stage 1. The system must not auto-proceed to Stage 2 silently past a flagged duplicate without surfacing it.

---

## 6. Stage 2 — Answering, in detail

After Stage 1 completes and the array is merged, sorted, and flagged, Stage 2 begins.

### Model and input

- Model: plain text Gemini call.
- No vision input is needed.
- Input: the merged, sorted question array from Stage 1.

### Output schema

Each question should return:

```json
{
  "questionNumber": 1,
  "correctAnswer": "A",
  "explanation": "The correct answer is A because...",
  "confidence": "high"
}
```

Accepted values:

- `correctAnswer`: `"A" | "B" | "C" | "D" | "E"`
- `confidence`: `"high" | "low"`

### Confidence instruction

The prompt must instruct the model to mark `confidence: "low"` on any question it is not reasonably certain about instead of forcing a guess and presenting it as fact.

### Important rule

Every answer from this stage must be treated as unverified until the admin confirms it. This is not optional. In most source documents there is no official answer key, so the model is inferring rather than reading ground truth.

---

## 7. Review screen (client-side) — required before any save

This should be integrated into the existing Upload Questions admin page as an alternative input method alongside manual question entry.

### Required review behavior

- Show each question in an editable card or panel.
- Include:
  - question text
  - all options
  - AI-selected answer, visibly labeled as “AI-suggested — please verify”
  - explanation
- All fields must be editable inline.
- Flagged questions must be visually distinct from clean questions using badges, border states, or grouping.
- Flag categories include:
  - duplicate
  - possible missing questions
  - verify formatting
  - low-confidence answer
- Show a running progress counter such as: “X of Y questions reviewed”.
- Only after the admin explicitly confirms either a “Save All” or per-question “Confirm” action should the data be saved to Firebase.
- Save using the existing course/question data model already used for manual question entry so downstream student quiz logic remains unchanged.

### Critical requirement

Do not auto-save extracted and answered questions directly to Firebase. The admin must review before saving.

---

## 8. Error handling

The system must gracefully handle AI failures and partial processing without leaving the admin with a blank or stuck screen.

### Stage 1 retry behavior

- If Stage 1 returns malformed or empty results for a chunk, retry that chunk once before surfacing an error.
- Do not fail the entire batch because one chunk failed.

### Rate-limit behavior

- If Gemini returns 429 or similar throttling errors, pause and retry with exponential backoff.
- Maintain a visible “processing, this may take a moment” status so the admin knows the batch is still active.
- Show progress per chunk, for example: “Processing pages 1–15 of 45...”

### UX feedback requirements

- Progress state must be visible throughout extraction and answering.
- Loading and retry states should never be silent.
- The admin must always know whether the system is processing, retrying, or waiting for review.

---

## 9. Explicit build order

Build in this order:

1. Backend proxy endpoints (`/questions/extract`, `/questions/answer`) with no AI calls exposed to the client.
2. Stage 1 extraction with schema-constrained output, including page-count check and chunking logic.
3. Merge, sort, and flag logic in backend code.
4. Stage 2 answering with schema-constrained output and confidence field.
5. Review screen UI in the Upload Questions page, including flagged-question visual distinction and progress counter.
6. Save-to-Firebase step using the existing question data model, triggered only by explicit admin confirmation.
7. Error handling and retry logic for both stages.

### Definition of done

The feature is not complete until an admin can:

- upload a real multi-page scanned PDF from the existing past-questions collection,
- see it processed in chunks with visible progress,
- review a flagged batch,
- edit at least one AI mistake,
- and confirm-save successfully into the existing course structure.

---

## Suggested implementation notes for the repo

### Backend

- Add a server-side AI service layer that wraps Gemini requests.
- Keep payload schemas strict and validated before database save.
- Treat file uploads as server-only traffic.
- Maintain a stage-by-stage result object so the frontend can display progress and review data cleanly.

### Frontend

- Extend the existing Upload Questions page with a file upload + AI-assisted workflow beside manual entry.
- Keep manual entry and AI-assisted intake distinct but consistent in data shape.
- Surface review cards with per-question edit controls and a batch review counter.

### Data contract

The review UI should operate on a normalized object like:

```ts
interface ExtractedQuestion {
  questionNumber: number;
  questionText: string;
  options: {
    A: string | null;
    B: string | null;
    C: string | null;
    D: string | null;
    E: string | null;
  };
  flagged?: "duplicate" | "possible missing questions" | "verify formatting";
  correctAnswer?: "A" | "B" | "C" | "D" | "E";
  explanation?: string;
  confidence?: "high" | "low";
}
```

This ensures the same review stage can support both extraction and answer verification without changing the downstream student-facing question model.

---

## Final implementation constraint

This feature is a review-first, backend-controlled AI processing flow. The extraction and answer-generation logic must remain separate, the client must never talk to Gemini directly, and the admin must explicitly confirm every saved question batch.
