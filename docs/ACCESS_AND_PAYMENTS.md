# Arcada access and payments (backend)

## Pricing

The backend is authoritative for plan IDs and prices. Initialize requests contain
only `planId`; never send or accept a client-calculated amount.

| `planId` | Price | Duration | Label |
| --- | ---: | ---: | --- |
| `platinum` | 200,000 kobo (₦2,000) | 365 days | 1 year |
| `premium` | 100,000 kobo (₦1,000) | 150 days | 1 semester (5 months) |
| `basic` | 50,000 kobo (₦500) | 30 days | 1 month |

Payment amounts are verified against the plan, Paystack currency `NGN`, status,
and reference. A successful payment extends from the later of now or the
existing subscription expiry. `accessExpiresAt` is recomputed as the later of
the trial and subscription expiries.

## API

All authenticated endpoints require `Authorization: Bearer <Firebase ID token>`.
JSON errors have the shape `{ "error": "Readable message", "errorCode": "CODE" }`.
The payment API uses `PAYMENT_NOT_FOUND`, `PAYMENT_NOT_SUCCESSFUL`,
`PAYMENT_MISMATCH`, `PLAN_NOT_FOUND`, `PAYSTACK_UNAVAILABLE`, `BAD_REQUEST`,
`EMAIL_REQUIRED`, `PAYSTACK_NOT_CONFIGURED`, `PAYSTACK_AUTH_FAILED`,
`PAYSTACK_REQUEST_REJECTED`, `WEBHOOK_UNAUTHORIZED`, `RATE_LIMITED`, and
`SERVER_ERROR`.

### `POST /api/account/academic-profile`

Authenticated onboarding endpoint. It accepts `faculty`, `department`, and
`level` IDs, validates that the department belongs to the faculty, and saves
them only while the profile has no faculty set. This keeps academic fields
immutable to client Firestore writes while allowing a new student to complete
their profile.

### `DELETE /api/account`

Requires a Firebase ID token with a sign-in time within the last five minutes;
the client must re-authenticate with its password or Google before calling it.
The backend refuses deletion with `403 SUBSCRIPTION_ACTIVE` while
`subscriptionExpiresAt` is in the future, regardless of trial status. The
response includes the expiry date. The endpoint is rate-limited and safe to
retry after partial cleanup; Firebase Auth is deleted last.

The backend removes the Firestore `users/{uid}` profile, Realtime Database
`users/{uid}` and `leaderboard/{uid}`, and the user's admin-request records.
Payment records retain their reference, amount, plan, date, and status but lose
the UID. The SHA-256 email trial claim remains and loses its UID, so account
deletion does not grant another trial.

### `PATCH /api/admin-requests/:requestId`

Admin-only endpoint for resolving a student admin-access request. Role changes
are performed by the Admin SDK rather than a client Firestore write.

### `POST /api/access/start`

Idempotently claims the account's seven-day trial if there is no prior trial
claim and no active subscription. The claim is keyed by SHA-256 of the
lowercased Firebase-auth email; deleting and recreating an account does not
reset it.

Request: empty JSON object (the authenticated Firebase identity supplies email).

Response `200`:

```json
{
  "trialStarted": true,
  "accessExpiresAt": "2026-12-02T12:00:00.000Z",
  "trialEndsAt": "2026-12-02T12:00:00.000Z",
  "subscriptionExpiresAt": null,
  "planId": null,
  "serverTime": "2026-11-25T12:00:00.000Z"
}
```

`trialStarted` is false when a trial already exists or a subscription is active.
A prior claim by a different account using that email returns `409
TRIAL_ALREADY_CLAIMED`.

### `GET /api/access/status`

Response `200`:

```json
{
  "accessExpiresAt": "2026-12-02T12:00:00.000Z",
  "trialEndsAt": "2026-12-02T12:00:00.000Z",
  "subscriptionExpiresAt": null,
  "planId": null,
  "serverTime": "2026-11-25T12:00:00.000Z"
}
```

Dates are ISO-8601 UTC strings; missing dates and plan IDs are `null`.

### `POST /api/payments/initialize`

Request:

```json
{ "planId": "premium" }
```

Response `201`:

```json
{
  "reference": "arcada_...",
  "planId": "premium",
  "amountKobo": 100000,
  "currency": "NGN",
  "access_code": "...",
  "authorization_url": "https://checkout.paystack.com/..."
}
```

The backend records a `PENDING` payment before contacting Paystack. If Paystack
is temporarily unavailable, the error response may include the generated
`reference` so that recovery can verify it later.

### `GET /api/payments/verify/:reference`

Verifies with Paystack before activating. Response `200`:

```json
{
  "reference": "arcada_...",
  "status": "success",
  "accessExpiresAt": "2027-11-25T12:00:00.000Z",
  "subscriptionExpiresAt": "2027-11-25T12:00:00.000Z"
}
```

An already-processed reference returns `status: "already_processed"` and does
not extend access again.

### `POST /api/payments/recover`

Verifies every pending reference belonging to the signed-in user. An optional
manually entered reference can be included:

```json
{ "reference": "arcada_..." }
```

The body can be `{}` to recover pending references only. Response `200`:

```json
{
  "results": [
    { "reference": "arcada_...", "status": "success", "accessExpiresAt": "..." },
    { "reference": "arcada_...", "status": "pending" }
  ],
  "serverTime": "2026-11-25T12:00:00.000Z"
}
```

A failed individual verification has `status: "failed"` and an `errorCode`;
other references are still checked.

### `POST /api/payments/webhook`

Paystack-only `charge.success` endpoint. It accepts Paystack's raw request body
and requires `x-paystack-signature` to match HMAC-SHA512 using
`PAYSTACK_API_KEY`. A valid event response is `{ "received": true }`. It is
mounted before CORS and JSON body parsing so browser-origin configuration does
not block Paystack and the signature uses the raw body.

## Firestore data and rules

`users/{uid}` stores profile fields as well as `trialStartedAt`, `trialEndsAt`,
`subscriptionExpiresAt`, `accessExpiresAt`, `planId`, and the temporary
`deletionPendingAt` marker. Only backend/Admin SDK operations set academic,
access, role, and deletion-marker fields. Clients may update only
`firstName`, `lastName`, `gender`, `dateOfBirth`, `phone`, and
`parentGuardianPhone`. `payments/{reference}` and
`trialClaims/{emailHash}` are server-only. [firestore.rules](../firestore.rules)
preserves public catalogue reads and admin question management; question reads
require admin status or a signed-in account whose `accessExpiresAt` is later
than `request.time`.

### Question collection readers and denial behavior

The Firestore `questions` collection is read by:

- `CourseDetail.tsx`: obtains session-year counts. It currently catches a
  denial, shows a load error, and falls back to catalogue years with placeholder
  counts. Those years can still be displayed, but starting practice cannot load
  protected questions.
- `ExamConfig.tsx`: direct URL visits fetch years here (navigation from
  `CourseDetail` passes the years in route state). The request has a `finally`
  but no `catch`; on denial, the year list stays empty and the screen can show
  “No sessions” with an unhandled rejected request.
- `CBTPractice.tsx`: loads the actual question set. On denial without a usable
  local cache it shows the existing question-load error and an empty set.
- `Analysis.tsx`: reloads the question set for analysis. On denial without a
  cache it shows the existing load error and no question-derived analysis.
- `Result.tsx`: reloads questions to render result details. On denial without
  a cache it shows a load error and the question-dependent result content is
  unavailable.
- `AdminEditQuestionsPage.tsx`: loads all questions for editing. This remains
  available to admins under the existing admin check.

Session-year queries are also in `fetchAvailableCourseSessionYearsFromFirestore`
in `src/lib/questionStorage.ts`; this helper is used by `CourseDetail` and
`ExamConfig`.

**Important cache limitation:** `AppContext` falls back to question data saved
in IndexedDB when Firestore rejects a request, and offline use reads that cache
directly. Firestore rules cannot revoke data already downloaded to a device.
Before publishing these rules, the frontend must gate question screens on
`/api/access/status`, avoid using cached questions for expired accounts, and
clear or otherwise deny access to cached content when access expires. The
backend-only change intentionally does not alter those frontend paths.

## Render environment

Set these backend service variables in Render:

- `NODE_ENV=production`
- `FIREBASE_SERVICE_ACCOUNT_JSON` — service-account JSON string for the same
  Firebase project as the app.
- `PAYSTACK_API_KEY` — Paystack **live secret key** (`sk_live_...`), server
  only. Never use a public key here or expose this value to the frontend.
- `PAYSTACK_CALLBACK_URL` — frontend return URL, e.g.
  `https://your-frontend.example.com/activation`; Paystack appends the payment
  reference so the activation page can verify it automatically.
- `ALLOWED_ORIGINS` — comma-separated exact frontend origins, e.g.
  `https://arcada.example,https://www.arcada.example`; required in production.
- `PORT` — normally supplied by Render; otherwise defaults to `5000`.
- `VITE_FIREBASE_DATABASE_URL` — optional override if the existing Realtime
  Database URL is not the default project URL.

Existing AI provider variables (`GEMINI_API_KEY`, `OPENROUTER_API_KEY`, and
numbered variants) remain optional and are only needed for their AI features.
Use a Node.js runtime with built-in `fetch` and `AbortSignal.timeout` (Node 20
recommended). Do not log Paystack keys, ID tokens, or request payloads.

## Scripts

From `server/`, run the migration in dry-run mode first (the default):

```sh
npm run migrate:trials
```

Review the counts. It grants a trial to users with no active subscription and
no existing trial, creates their hashed-email claim, and skips accounts with no
email. To apply:

```sh
npm run migrate:trials -- --apply
```

Grant access to a support case or manually activated student (the grant does
not shorten a later existing subscription):

```sh
npm run grant:access -- --email student@example.com --until 2027-01-31T23:59:59Z
npm run grant:access -- --uid FIREBASE_UID --until 2027-01-31T23:59:59Z
```

Both scripts use `FIREBASE_SERVICE_ACCOUNT_JSON` and the same project as the
backend. The grant command requires a future ISO-8601 date/time.

## Deployment order

1. Deploy the backend with the Render variables above. Confirm the new API
   endpoints respond and Paystack's webhook URL is configured as
   `https://<backend-host>/api/payments/webhook`.
2. Run `npm run migrate:trials` in dry-run mode, review it, then run with
   `-- --apply`. Verify the affected user records and trial claims.
3. Deploy the frontend that calls `/api/access/start` for signup and checks
   `/api/access/status`; it must handle denied access and disable access to
   previously cached questions as noted above.
4. **Only after steps 1–3**, publish the new Firestore rules. Publishing the
   rules before migration and the frontend gate will lock existing students
   without `accessExpiresAt` out of question reads.

## Manual test checklist

- [ ] Initialize each of `platinum`, `premium`, and `basic`; confirm the amount
      and currency in Paystack match the table and that changing a client amount
      has no effect.
- [ ] Confirm an invalid `planId` returns `400 PLAN_NOT_FOUND`.
- [ ] Complete a live-mode test payment; verify it through the API and confirm
      the correct plan, expiry and `accessExpiresAt` are written.
- [ ] Verify the same reference repeatedly and deliver its webhook repeatedly;
      confirm the subscription expiry is extended only once.
- [ ] Make two successful purchases; confirm the second stacks from the
      existing future subscription expiry.
- [ ] Verify an unsuccessful, wrong-amount, wrong-currency, wrong-reference,
      and another user's payment; confirm none grants access.
- [ ] Call recovery with no reference and with a valid manual reference;
      confirm all of the user's pending payments are handled and other users'
      references cannot be used.
- [ ] Send a correctly signed `charge.success` event and an invalid-signature
      event; confirm only the valid event can activate access.
- [ ] Start a trial twice for the same account; confirm the expiry does not
      move. Delete/recreate a test account with the same email and confirm the
      existing `trialClaims` record prevents another trial.
- [ ] Check access status before and after trial/subscription expiry; confirm
      timestamps and `serverTime` are UTC ISO strings.
- [ ] In Firestore rules tests or the emulator, confirm a signed-out user and
      an expired signed-in user cannot read questions; an active account and an
      admin can.
- [ ] Confirm client create/update attempts to set or change any protected
      access field fail, including admin-client updates; confirm
      `payments`/`trialClaims` are inaccessible to clients.
- [ ] Confirm an account can update only its six editable personal fields;
      attempts to change email, department, level, faculty, UID, role, or any
      access/trial/subscription field from the client fail.
- [ ] Complete academic-profile onboarding through the backend, then confirm a
      second attempt to change the saved faculty, department, or level is
      rejected.
- [ ] Delete an account with no plan, a free trial, an expired plan, and an
      active paid plan. The active plan must be blocked with its expiry date.
- [ ] Retry deletion after a simulated partial failure. Confirm payment
      accounting fields and the hashed-email trial claim remain without a UID,
      while the profile, leaderboard, admin requests, and Auth account are
      removed.
- [ ] Confirm the pre-rule dry-run and applied migration counts; grant access
      by email and UID, and verify `accessExpiresAt` is the later expiry.
- [ ] Verify `CourseDetail`, direct `ExamConfig`, CBT, Analysis, and Result
      behavior for expired users after the frontend changes, including a device
      that already has cached questions.
