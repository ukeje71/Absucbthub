/\*\*

- Backend API Reference Implementation
-
- This is a sample Node.js/Express backend for generating quiz questions
- with multiple-choice options using OpenAI.
-
- Setup Instructions:
- 1.  Create a new Node.js project:
- mkdir arcada-backend
- cd arcada-backend
- npm init -y
-
- 2.  Install dependencies:
- npm install express dotenv openai cors axios
-
- 3.  Create a .env file:
- OPENAI_API_KEY=your_openai_api_key_here
- PORT=5000
- FRONTEND_URL=http://localhost:5173
-
- 4.  Create server.js and add the code below
-
- 5.  Run the server:
- node server.js
  \*/

// ============= SAMPLE SERVER.JS =============

/\*
const express = require('express');
const cors = require('cors');
const { OpenAI } = require('openai');
require('dotenv').config();

const app = express();
const client = new OpenAI({
apiKey: process.env.OPENAI_API_KEY,
});

app.use(cors({
origin: process.env.FRONTEND_URL || 'http://localhost:5173',
}));
app.use(express.json());

// Generate answers and options for a single question
app.post('/api/generate-answer', async (req, res) => {
try {
const { question, courseId, year } = req.body;

    if (!question) {
      return res.status(400).json({ error: 'Question text is required' });
    }

    const prompt = `You are a helpful quiz assistant. Given the following exam question, generate:

1. Four multiple-choice options (A, B, C, D) that are realistic and plausible
2. The correct answer (indicate which one: A, B, C, or D)
3. A brief explanation for why this answer is correct

Question: "${question}"

Course Info: ${courseId || 'General'} (${year || 'General'})

Format your response as a valid JSON object with this exact structure:
{
"options": ["Option A", "Option B", "Option C", "Option D"],
"correctAnswer": 0,
"explanation": "Brief explanation of why the correct answer is right"
}

Important: Respond ONLY with valid JSON, no additional text.`;

    const message = await client.messages.create({
      model: 'claude-3-5-sonnet-20241022',
      max_tokens: 1024,
      messages: [
        {
          role: 'user',
          content: prompt,
        },
      ],
    });

    // Extract the text content
    const content = message.content[0];
    if (content.type !== 'text') {
      throw new Error('Unexpected response type from API');
    }

    // Parse the JSON response
    const result = JSON.parse(content.text);

    return res.json({
      options: result.options,
      correctAnswer: result.correctAnswer,
      explanation: result.explanation,
    });

} catch (error) {
console.error('OpenAI API error:', error);
res.status(500).json({
error: error.message || 'Failed to generate answer',
});
}
});

// Health check
app.get('/api/health', (req, res) => {
res.json({ status: 'OK' });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
console.log(`Backend server running on port ${PORT}`);
});
\*/

// ============= USING WITH OPENAI API DIRECTLY =============
// If you prefer using OpenAI directly instead of Anthropic Claude:

/\*
const prompt = `You are a helpful quiz assistant. Given the following exam question, generate:

1. Four multiple-choice options (A, B, C, D) that are realistic and plausible
2. The correct answer (indicate which one: 0, 1, 2, or 3 for A, B, C, D)
3. A brief explanation for why this answer is correct

Question: "${question}"

Course Info: ${courseId || 'General'} (${year || 'General'})

Format your response as ONLY a valid JSON object, no extra text:
{
"options": ["Option A", "Option B", "Option C", "Option D"],
"correctAnswer": 0,
"explanation": "Brief explanation"
}`;

const response = await client.chat.completions.create({
model: 'gpt-4-turbo', // or gpt-3.5-turbo for faster/cheaper results
messages: [
{
role: 'user',
content: prompt,
},
],
temperature: 0.7,
max_tokens: 1024,
});

const result = JSON.parse(response.choices[0].message.content);
\*/

export const BACKEND_SETUP_GUIDE = `
=== BACKEND SETUP GUIDE ===

Option 1: Using Node.js/Express (Recommended for beginners)

1. Create a new folder: mkdir arcada-backend
2. cd arcada-backend && npm init -y
3. npm install express cors dotenv openai
4. Create .env with OPENAI_API_KEY and PORT
5. Copy the server.js code from this file
6. Run: node server.js

Option 2: Using Python/Flask

1. Create a virtual environment: python -m venv venv
2. Activate: source venv/bin/activate (or venv\\Scripts\\activate on Windows)
3. Install: pip install flask python-dotenv openai
4. Create app.py with similar logic
5. Run: python app.py

Option 3: Using Vercel/Netlify Serverless Functions

1. Deploy your backend functions as serverless endpoints
2. Set VITE_API_BASE_URL to your function URL
3. Your API key stays secure on the server

How to get OpenAI API key:

1. Go to https://platform.openai.com/account/api-keys
2. Sign up or log in
3. Create a new secret key
4. Copy it and add to your backend .env file
5. NEVER commit this to git - use .env.example as template
   `;

## Current Express AI backend

The production backend is in `server/` and uses Firebase ID-token verification,
admin-role checks, rate limits, and rotating provider-key pools.

Install the backend dependencies from the repository root:

```sh
npm install --no-package-lock --prefix server firebase-admin express-rate-limit
```

Configure these environment variables on the backend host:

- `FIREBASE_SERVICE_ACCOUNT_JSON`
- `ALLOWED_ORIGINS` (required when `NODE_ENV` is `production`; comma-separated origins)
- `AI_RATE_LIMIT_PER_MIN` (defaults to 20)
- `KEY_COOLDOWN_SECONDS` (defaults to 60)
- `EXTRACTION_CONCURRENCY` (defaults to 3)
- `NODE_ENV`

Set `GEMINI_API_KEY`, `GEMINI_API_KEY_2`, and any later numbered variants for
Gemini, and `OPENROUTER_API_KEY`, `OPENROUTER_API_KEY_2`, and later variants
for OpenRouter. The backend discovers configured numbered variants at startup.
The key values must remain server-side and must not be added to client bundles.

Admin authorization checks `users/{uid}/role` in Realtime Database first, then
falls back to the `users/{uid}` Firestore document when the Realtime Database
role is absent. Current AI features are only called from admin screens, so all
AI routes require an admin account.

## Student device sessions

The authenticated `/api/session` routes enforce one active device per student.
They store `activeDevice` on the student's Firestore user document using
server-side transactions. The lock is refreshed by visible, online clients and
expires after 30 days without a heartbeat. Students can release their lock by
logging out; admins can inspect a student's rough platform and last-seen time
and reset the lock from **Reset device** in the admin menu.

The client stores a random device ID in IndexedDB with a localStorage backup.
Offline use is allowed for up to seven days after the last successful server
check-in. Clearing app data or reinstalling creates a new device ID, so this is
a casual-sharing deterrent rather than tamper-proof device binding. Firestore
rules prohibit clients from writing `activeDevice`; only the Admin SDK routes
can change it.

## Admin faculty changes

Student clients can set their faculty once. To correct a student's faculty,
run the Firebase Admin SDK script from the repository root using the configured
`FIREBASE_SERVICE_ACCOUNT_JSON`:

```sh
npm --prefix server run change:faculty -- --uid STUDENT_UID --faculty-id FACULTY_DOCUMENT_ID
```

You can use `--email STUDENT_EMAIL` instead of `--uid`. The faculty ID is the
Firestore document ID in `faculties`. This script uses the privileged service
account, so run it only as a trusted administrator.
