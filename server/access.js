import express from 'express';
import { rateLimit } from 'express-rate-limit';
import { createHash } from 'crypto';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';

const TRIAL_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;
const ERROR_DETAILS = {
  BAD_REQUEST: { status: 400, message: 'A valid account email is required.' },
  TRIAL_ALREADY_CLAIMED: {
    status: 409,
    message: 'A free trial has already been claimed for this email address.',
  },
  RATE_LIMITED: {
    status: 429,
    message: "You're making requests too quickly. Wait a minute and try again.",
  },
  SERVER_ERROR: {
    status: 503,
    message: 'Access information is temporarily unavailable. Please try again.',
  },
};

class AccessError extends Error {
  constructor(code) {
    super(ERROR_DETAILS[code].message);
    this.code = code;
  }
}

function sendError(res, error) {
  const details = ERROR_DETAILS[error.code] || ERROR_DETAILS.SERVER_ERROR;
  if (details === ERROR_DETAILS.SERVER_ERROR) {
    console.error('Access request failed:', error?.code || error?.name || 'unknown');
  }
  return res.status(details.status).json({
    error: details.message,
    errorCode: error.code in ERROR_DETAILS ? error.code : 'SERVER_ERROR',
  });
}

function timestampToIso(value) {
  return value && typeof value.toDate === 'function'
    ? value.toDate().toISOString()
    : null;
}

function makeAccessRouter({ firestore, authenticateFirebaseToken }) {
  const router = express.Router();
  const limiter = rateLimit({
    windowMs: 60_000,
    limit: 20,
    keyGenerator: (req) => req.firebaseUser.uid,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) => sendError(res, new AccessError('RATE_LIMITED')),
  });

  router.post('/start', authenticateFirebaseToken, limiter, async (req, res) => {
    try {
      const email = String(req.firebaseUser.email || '').trim().toLowerCase();
      if (!email) throw new AccessError('BAD_REQUEST');

      const uid = req.firebaseUser.uid;
      const emailHash = createHash('sha256').update(email).digest('hex');
      const userRef = firestore.collection('users').doc(uid);
      const claimRef = firestore.collection('trialClaims').doc(emailHash);
      const now = Timestamp.now();
      const trialEnd = Timestamp.fromMillis(now.toMillis() + TRIAL_DAYS * DAY_MS);

      const trialStarted = await firestore.runTransaction(async (transaction) => {
        const [userSnapshot, claimSnapshot] = await Promise.all([
          transaction.get(userRef),
          transaction.get(claimRef),
        ]);
        const user = userSnapshot.exists ? userSnapshot.data() : {};

        if (user.trialStartedAt || user.trialEndsAt) return false;

        const subscriptionExpiry = user.subscriptionExpiresAt;
        if (
          subscriptionExpiry &&
          typeof subscriptionExpiry.toMillis === 'function' &&
          subscriptionExpiry.toMillis() > now.toMillis()
        ) {
          return false;
        }

        if (claimSnapshot.exists) throw new AccessError('TRIAL_ALREADY_CLAIMED');

        transaction.set(
          userRef,
          {
            trialStartedAt: now,
            trialEndsAt: trialEnd,
            accessExpiresAt: trialEnd,
            updatedAt: FieldValue.serverTimestamp(),
          },
          { merge: true },
        );
        transaction.create(claimRef, {
          uid,
          createdAt: FieldValue.serverTimestamp(),
        });
        return true;
      });

      const userSnapshot = await userRef.get();
      const user = userSnapshot.exists ? userSnapshot.data() : {};
      return res.json({
        trialStarted,
        accessExpiresAt: timestampToIso(user.accessExpiresAt),
        trialEndsAt: timestampToIso(user.trialEndsAt),
        subscriptionExpiresAt: timestampToIso(user.subscriptionExpiresAt),
        planId: user.planId || null,
        serverTime: new Date().toISOString(),
      });
    } catch (error) {
      return sendError(res, error);
    }
  });

  router.get('/status', authenticateFirebaseToken, limiter, async (req, res) => {
    try {
      const userSnapshot = await firestore
        .collection('users')
        .doc(req.firebaseUser.uid)
        .get();
      const user = userSnapshot.exists ? userSnapshot.data() : {};
      return res.json({
        accessExpiresAt: timestampToIso(user.accessExpiresAt),
        trialEndsAt: timestampToIso(user.trialEndsAt),
        subscriptionExpiresAt: timestampToIso(user.subscriptionExpiresAt),
        planId: user.planId || null,
        serverTime: new Date().toISOString(),
      });
    } catch (error) {
      return sendError(res, error);
    }
  });

  return router;
}

export { makeAccessRouter };
