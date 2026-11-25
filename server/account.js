import express from 'express';
import { createHash } from 'crypto';
import { rateLimit } from 'express-rate-limit';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';

const RECENT_LOGIN_MS = 5 * 60 * 1000;
const ERROR_DETAILS = {
  UNAUTHORIZED: {
    status: 401,
    message: 'Please sign in again to continue.',
  },
  RECENT_LOGIN_REQUIRED: {
    status: 401,
    message: 'For your security, sign in again before deleting your account.',
  },
  SUBSCRIPTION_ACTIVE: {
    status: 403,
    message: 'You can delete your account after the subscription expiry date.',
  },
  BAD_ACADEMIC_PROFILE: {
    status: 400,
    message: 'Select a valid faculty, department, and level.',
  },
  ACADEMIC_PROFILE_ALREADY_SET: {
    status: 409,
    message: 'Your faculty, department, and level have already been saved.',
  },
  RATE_LIMITED: {
    status: 429,
    message: "You're making requests too quickly. Wait a minute and try again.",
  },
  SERVER_ERROR: {
    status: 500,
    message: 'The account request could not be completed. Please retry.',
  },
};

class AccountError extends Error {
  constructor(code, expiryDate = null) {
    super(ERROR_DETAILS[code].message);
    this.code = code;
    this.expiryDate = expiryDate;
  }
}

function expiryToDate(value) {
  if (value && typeof value.toDate === 'function') return value.toDate();
  if (value instanceof Date) return value;
  if (typeof value === 'string') {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  return null;
}

function sendAccountError(res, error) {
  const details = ERROR_DETAILS[error.code] || ERROR_DETAILS.SERVER_ERROR;
  if (details === ERROR_DETAILS.SERVER_ERROR) {
    console.error('Account deletion failed:', error?.code || error?.name || 'unknown');
  }
  return res.status(details.status).json({
    error:
      error.code === 'SUBSCRIPTION_ACTIVE' && error.expiryDate
        ? `You can delete your account after ${error.expiryDate.toLocaleDateString('en-GB')}.`
        : details.message,
    errorCode: error.code in ERROR_DETAILS ? error.code : 'SERVER_ERROR',
    ...(error.expiryDate ? { expiryDate: error.expiryDate.toISOString() } : {}),
  });
}

async function anonymizeDocuments(querySnapshot, firestore) {
  for (let offset = 0; offset < querySnapshot.docs.length; offset += 400) {
    const batch = firestore.batch();
    for (const document of querySnapshot.docs.slice(offset, offset + 400)) {
      const data = document.data();
      const accountingRecord = {
        reference: data.reference || document.id,
      };
      for (const field of [
        'amountKobo',
        'planId',
        'createdAt',
        'status',
        'processedAt',
      ]) {
        if (data[field] !== undefined) accountingRecord[field] = data[field];
      }
      batch.set(document.ref, accountingRecord, { merge: false });
    }
    await batch.commit();
  }
}

async function stripClaimUid(querySnapshot, firestore) {
  for (let offset = 0; offset < querySnapshot.docs.length; offset += 400) {
    const batch = firestore.batch();
    for (const document of querySnapshot.docs.slice(offset, offset + 400)) {
      batch.update(document.ref, { uid: FieldValue.delete() });
    }
    await batch.commit();
  }
}

function makeAccountRouter({
  auth,
  firestore,
  realtimeDb,
  authenticateFirebaseToken,
}) {
  const router = express.Router();
  const limiter = rateLimit({
    windowMs: 60_000,
    limit: 5,
    keyGenerator: (req) => req.firebaseUser.uid,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) =>
      sendAccountError(res, new AccountError('RATE_LIMITED')),
  });

  router.post(
    '/academic-profile',
    authenticateFirebaseToken,
    limiter,
    async (req, res) => {
      try {
        const { faculty, department, level } = req.body || {};
        if (
          typeof faculty !== 'string' ||
          !faculty.trim() ||
          faculty.includes('/') ||
          typeof department !== 'string' ||
          !department.trim() ||
          department.includes('/') ||
          !['100', '200', '300', '400', '500'].includes(level)
        ) {
          throw new AccountError('BAD_ACADEMIC_PROFILE');
        }

        const [facultySnapshot, departmentSnapshot] = await Promise.all([
          firestore.collection('faculties').doc(faculty).get(),
          firestore.collection('departments').doc(department).get(),
        ]);
        if (
          !facultySnapshot.exists ||
          !departmentSnapshot.exists ||
          departmentSnapshot.data()?.facultyId !== faculty
        ) {
          throw new AccountError('BAD_ACADEMIC_PROFILE');
        }

        const userRef = firestore
          .collection('users')
          .doc(req.firebaseUser.uid);
        await firestore.runTransaction(async (transaction) => {
          const userSnapshot = await transaction.get(userRef);
          if (!userSnapshot.exists) {
            throw new AccountError('BAD_ACADEMIC_PROFILE');
          }
          const profile = userSnapshot.data();
          if (profile.faculty) {
            if (
              profile.faculty === faculty &&
              profile.department === department &&
              profile.level === level
            ) {
              return;
            }
            throw new AccountError('ACADEMIC_PROFILE_ALREADY_SET');
          }
          transaction.update(userRef, {
            faculty,
            department,
            level,
            updatedAt: FieldValue.serverTimestamp(),
          });
        });
        return res.json({ success: true });
      } catch (error) {
        return sendAccountError(res, error);
      }
    },
  );

  router.delete('/', authenticateFirebaseToken, limiter, async (req, res) => {
    try {
      const uid = req.firebaseUser.uid;
      const authTime = Number(req.firebaseUser.auth_time) * 1000;
      if (
        !Number.isFinite(authTime) ||
        authTime > Date.now() + 60_000 ||
        Date.now() - authTime > RECENT_LOGIN_MS
      ) {
        throw new AccountError('RECENT_LOGIN_REQUIRED');
      }

      const userRef = firestore.collection('users').doc(uid);
      let expiryDate = null;
      await firestore.runTransaction(async (transaction) => {
        const userSnapshot = await transaction.get(userRef);
        const profile = userSnapshot.exists ? userSnapshot.data() : {};
        expiryDate = expiryToDate(profile.subscriptionExpiresAt);
        if (expiryDate && expiryDate.getTime() > Date.now()) {
          throw new AccountError('SUBSCRIPTION_ACTIVE', expiryDate);
        }
        if (userSnapshot.exists && !profile.deletionPendingAt) {
          transaction.update(userRef, {
            deletionPendingAt: Timestamp.now(),
          });
        }
      });

      const paymentSnapshot = await firestore
        .collection('payments')
        .where('uid', '==', uid)
        .get();
      const trialClaimSnapshot = await firestore
        .collection('trialClaims')
        .where('uid', '==', uid)
        .get();

      await Promise.all([
        anonymizeDocuments(paymentSnapshot, firestore),
        stripClaimUid(trialClaimSnapshot, firestore),
      ]);

      const email = String(req.firebaseUser.email || '').trim().toLowerCase();
      if (email) {
        const emailHash = createHash('sha256').update(email).digest('hex');
        const emailClaimRef = firestore.collection('trialClaims').doc(emailHash);
        const emailClaim = await emailClaimRef.get();
        if (emailClaim.exists && emailClaim.data()?.uid === uid) {
          await emailClaimRef.update({ uid: FieldValue.delete() });
        }
      }

      const adminRequests = await realtimeDb
        .ref('adminRequests')
        .orderByChild('userId')
        .equalTo(uid)
        .get();
      const adminRequestDeletes = {};
      Object.keys(adminRequests.val() || {}).forEach((requestId) => {
        adminRequestDeletes[`adminRequests/${requestId}`] = null;
      });

      await Promise.all([
        realtimeDb.ref(`users/${uid}`).remove(),
        realtimeDb.ref(`leaderboard/${uid}`).remove(),
        Object.keys(adminRequestDeletes).length
          ? realtimeDb.ref().update(adminRequestDeletes)
          : Promise.resolve(),
        firestore.recursiveDelete(userRef),
      ]);

      try {
        await auth.deleteUser(uid);
      } catch (error) {
        if (error?.code !== 'auth/user-not-found') throw error;
      }

      return res.json({ success: true });
    } catch (error) {
      return sendAccountError(res, error);
    }
  });

  return router;
}

export { makeAccountRouter };
