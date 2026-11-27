import express from 'express';
import { rateLimit } from 'express-rate-limit';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';

const DAY_MS = 24 * 60 * 60 * 1000;
const LOCK_TIMEOUT_MS = 30 * DAY_MS;
const DEVICE_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function sendError(res, status, errorCode, message, cause) {
  if (status >= 500) {
    console.error('Device session request failed:', cause || message);
  }
  return res.status(status).json({ error: message, errorCode });
}

function getPlatform(userAgent) {
  if (/android/i.test(userAgent)) return 'Android';
  if (/iPad|iPhone|iPod/i.test(userAgent)) return 'iOS';
  if (/Windows/i.test(userAgent)) return 'Windows';
  if (/Macintosh|Mac OS/i.test(userAgent)) return 'macOS';
  if (/Linux/i.test(userAgent)) return 'Linux';
  return 'Unknown';
}

function timestampToIso(value) {
  return value && typeof value.toDate === 'function'
    ? value.toDate().toISOString()
    : null;
}

function makeSessionRouter({
  firestore,
  authenticateFirebaseToken,
  requireAdminRole,
  resolveUserRole,
}) {
  const router = express.Router();
  const limiter = rateLimit({
    windowMs: 60_000,
    limit: 20,
    keyGenerator: (req) => req.firebaseUser.uid,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) =>
      sendError(
        res,
        429,
        'RATE_LIMITED',
        "You're making requests too quickly. Wait a minute and try again.",
      ),
  });
  const authenticated = [authenticateFirebaseToken, limiter];

  function readDeviceId(req, res) {
    const deviceId = req.body?.deviceId;
    if (typeof deviceId !== 'string' || !DEVICE_ID_PATTERN.test(deviceId)) {
      sendError(res, 400, 'BAD_REQUEST', 'A valid device ID is required.');
      return null;
    }
    return deviceId;
  }

  async function getIsAdmin(uid) {
    return (await resolveUserRole(uid)) === 'admin';
  }

  async function updateDeviceSession(uid, deviceId, userAgent) {
    const userRef = firestore.collection('users').doc(uid);
    return firestore.runTransaction(async (transaction) => {
      const userSnapshot = await transaction.get(userRef);
      const user = userSnapshot.exists ? userSnapshot.data() : {};
      const activeDevice = user.activeDevice;
      const now = Timestamp.now();
      const expired =
        activeDevice?.lastSeenAt &&
        typeof activeDevice.lastSeenAt.toMillis === 'function' &&
        activeDevice.lastSeenAt.toMillis() < now.toMillis() - LOCK_TIMEOUT_MS;

      if (
        activeDevice?.deviceId &&
        activeDevice.deviceId !== deviceId &&
        !expired
      ) {
        return false;
      }

      transaction.set(
        userRef,
        {
          activeDevice: {
            deviceId,
            lastSeenAt: FieldValue.serverTimestamp(),
            platform: getPlatform(userAgent),
          },
        },
        { merge: true },
      );
      return true;
    });
  }

  async function claim(req, res) {
    const deviceId = readDeviceId(req, res);
    if (!deviceId) return;

    try {
      const uid = req.firebaseUser.uid;
      if (!(await getIsAdmin(uid))) {
        const claimed = await updateDeviceSession(
          uid,
          deviceId,
          req.get('user-agent') || '',
        );
        if (!claimed) {
          return sendError(
            res,
            409,
            'DEVICE_LOCKED',
            'This account is active on another device.',
          );
        }
      }
      return res.json({ success: true, serverTime: new Date().toISOString() });
    } catch (error) {
      return sendError(
        res,
        503,
        'SESSION_UNAVAILABLE',
        'Device session information is temporarily unavailable.',
        error,
      );
    }
  }

  router.post('/claim', ...authenticated, claim);
  router.post('/heartbeat', ...authenticated, claim);

  router.post('/release', ...authenticated, async (req, res) => {
    const deviceId = readDeviceId(req, res);
    if (!deviceId) return;

    try {
      const uid = req.firebaseUser.uid;
      if (!(await getIsAdmin(uid))) {
        const userRef = firestore.collection('users').doc(uid);
        await firestore.runTransaction(async (transaction) => {
          const userSnapshot = await transaction.get(userRef);
          if (
            !userSnapshot.exists ||
            userSnapshot.data()?.activeDevice?.deviceId !== deviceId
          ) {
            return;
          }
          transaction.update(userRef, {
            activeDevice: FieldValue.delete(),
          });
        });
      }
      return res.json({ success: true, serverTime: new Date().toISOString() });
    } catch (error) {
      return sendError(
        res,
        503,
        'SESSION_UNAVAILABLE',
        'The device session could not be released.',
        error,
      );
    }
  });

  router.get(
    '/admin/device',
    ...authenticated,
    requireAdminRole,
    async (req, res) => {
      const email =
        typeof req.query.email === 'string'
          ? req.query.email.trim().toLowerCase()
          : '';
      if (!email || email.length > 254 || !email.includes('@')) {
        return sendError(res, 400, 'BAD_REQUEST', 'Enter a valid student email.');
      }

      try {
        const result = await firestore
          .collection('users')
          .where('email', '==', email)
          .limit(1)
          .get();
        if (result.empty) {
          return sendError(res, 404, 'STUDENT_NOT_FOUND', 'No student was found with that email.');
        }

        const student = result.docs[0];
        const data = student.data();
        const activeDevice = data.activeDevice;
        return res.json({
          uid: student.id,
          email: data.email || email,
          activeDevice: activeDevice
            ? {
                lastSeenAt: timestampToIso(activeDevice.lastSeenAt),
                platform:
                  typeof activeDevice.platform === 'string'
                    ? activeDevice.platform
                    : 'Unknown',
              }
            : null,
        });
      } catch (error) {
        return sendError(
          res,
          503,
          'SESSION_UNAVAILABLE',
          'Student device information is temporarily unavailable.',
          error,
        );
      }
    },
  );

  router.post(
    '/admin/reset',
    ...authenticated,
    requireAdminRole,
    async (req, res) => {
      const uid = req.body?.uid;
      if (typeof uid !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(uid)) {
        return sendError(res, 400, 'BAD_REQUEST', 'A valid student account is required.');
      }

      try {
        await firestore.collection('users').doc(uid).update({
          activeDevice: FieldValue.delete(),
        });
        return res.json({ success: true });
      } catch (error) {
        return sendError(
          res,
          503,
          'SESSION_UNAVAILABLE',
          'The student device lock could not be reset.',
          error,
        );
      }
    },
  );

  return router;
}

export { makeSessionRouter };
