import express from 'express';
import { createHmac, randomUUID, timingSafeEqual } from 'crypto';
import { rateLimit } from 'express-rate-limit';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';

const DAY_MS = 24 * 60 * 60 * 1000;
const PLANS = Object.freeze({
  platinum: { amountKobo: 200000, durationDays: 365, label: '1 year' },
  premium: { amountKobo: 100000, durationDays: 150, label: '1 semester (5 months)' },
  basic: { amountKobo: 50000, durationDays: 30, label: '1 month' },
});

const ERROR_DETAILS = {
  BAD_REQUEST: { status: 400, message: 'The payment request is invalid.' },
  PLAN_NOT_FOUND: { status: 400, message: 'The selected plan is not available.' },
  EMAIL_REQUIRED: { status: 400, message: 'A verified account email is required.' },
  PAYMENT_NOT_FOUND: { status: 404, message: 'The payment reference was not found.' },
  PAYMENT_NOT_SUCCESSFUL: { status: 409, message: 'This payment has not succeeded.' },
  PAYMENT_MISMATCH: { status: 422, message: 'The payment details could not be verified.' },
  WEBHOOK_UNAUTHORIZED: {
    status: 401,
    message: 'The Paystack webhook signature is invalid.',
  },
  PAYSTACK_UNAVAILABLE: {
    status: 503,
    message: 'Payments are temporarily unavailable. Please try again.',
  },
  RATE_LIMITED: {
    status: 429,
    message: "You're making requests too quickly. Wait a minute and try again.",
  },
  SERVER_ERROR: {
    status: 503,
    message: 'The payment request could not be completed. Please try again.',
  },
};

class PaymentError extends Error {
  constructor(code) {
    super(ERROR_DETAILS[code].message);
    this.code = code;
  }
}

function sendError(res, error, extra = {}) {
  const details = ERROR_DETAILS[error.code] || ERROR_DETAILS.SERVER_ERROR;
  if (details === ERROR_DETAILS.SERVER_ERROR) {
    console.error('Payment request failed:', error?.code || error?.name || 'unknown');
  }
  return res.status(details.status).json({
    error: details.message,
    errorCode: error.code in ERROR_DETAILS ? error.code : 'SERVER_ERROR',
    ...extra,
  });
}

function timestampToIso(value) {
  return value && typeof value.toDate === 'function'
    ? value.toDate().toISOString()
    : null;
}

function laterTimestamp(first, second) {
  const firstMs = first && typeof first.toMillis === 'function' ? first.toMillis() : 0;
  const secondMs = second && typeof second.toMillis === 'function' ? second.toMillis() : 0;
  return Timestamp.fromMillis(Math.max(firstMs, secondMs));
}

function requirePaystackKey() {
  if (!process.env.PAYSTACK_API_KEY) throw new PaymentError('PAYSTACK_UNAVAILABLE');
  return process.env.PAYSTACK_API_KEY;
}

async function paystackRequest(endpoint, method, body) {
  const response = await fetch(`https://api.paystack.co/${endpoint}`, {
    method,
    headers: {
      Authorization: `Bearer ${requirePaystackKey()}`,
      'Content-Type': 'application/json',
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(15_000),
  });

  let result;
  try {
    result = await response.json();
  } catch {
    throw new PaymentError('PAYSTACK_UNAVAILABLE');
  }
  if (!response.ok || result.status !== true || !result.data) {
    throw new PaymentError('PAYSTACK_UNAVAILABLE');
  }
  return result.data;
}

async function activatePayment(firestore, reference, verification) {
  if (typeof reference !== 'string' || !/^[A-Za-z0-9_-]{1,200}$/.test(reference)) {
    throw new PaymentError('PAYMENT_NOT_FOUND');
  }
  const paymentRef = firestore.collection('payments').doc(reference);
  const paymentSnapshot = await paymentRef.get();
  if (!paymentSnapshot.exists) throw new PaymentError('PAYMENT_NOT_FOUND');
  const payment = paymentSnapshot.data();
  const plan = PLANS[payment.planId];

  if (
    !plan ||
    verification.status !== 'success' ||
    verification.reference !== reference ||
    verification.amount !== plan.amountKobo ||
    verification.currency !== 'NGN' ||
    payment.amountKobo !== plan.amountKobo
  ) {
    throw new PaymentError('PAYMENT_MISMATCH');
  }

  const userRef = firestore.collection('users').doc(payment.uid);
  return firestore.runTransaction(async (transaction) => {
    const [currentPaymentSnapshot, userSnapshot] = await Promise.all([
      transaction.get(paymentRef),
      transaction.get(userRef),
    ]);
    if (!currentPaymentSnapshot.exists) throw new PaymentError('PAYMENT_NOT_FOUND');
    const currentPayment = currentPaymentSnapshot.data();

    if (currentPayment.status === 'PROCESSED') {
      const user = userSnapshot.exists ? userSnapshot.data() : {};
      return {
        status: 'already_processed',
        accessExpiresAt: timestampToIso(user.accessExpiresAt),
        subscriptionExpiresAt: timestampToIso(user.subscriptionExpiresAt),
      };
    }
    if (
      currentPayment.uid !== payment.uid ||
      currentPayment.planId !== payment.planId ||
      currentPayment.status !== 'PENDING'
    ) {
      throw new PaymentError('PAYMENT_MISMATCH');
    }

    const now = Timestamp.now();
    const user = userSnapshot.exists ? userSnapshot.data() : {};
    const existingSubscription = user.subscriptionExpiresAt;
    const baseTime = Math.max(
      now.toMillis(),
      existingSubscription && typeof existingSubscription.toMillis === 'function'
        ? existingSubscription.toMillis()
        : 0,
    );
    const subscriptionExpiresAt = Timestamp.fromMillis(
      baseTime + plan.durationDays * DAY_MS,
    );
    const accessExpiresAt = laterTimestamp(
      user.trialEndsAt,
      subscriptionExpiresAt,
    );

    transaction.set(
      userRef,
      {
        subscriptionExpiresAt,
        accessExpiresAt,
        planId: payment.planId,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
    transaction.update(paymentRef, {
      status: 'PROCESSED',
      processedAt: FieldValue.serverTimestamp(),
    });

    return {
      status: 'success',
      accessExpiresAt: timestampToIso(accessExpiresAt),
      subscriptionExpiresAt: timestampToIso(subscriptionExpiresAt),
    };
  });
}

async function verifyReference(firestore, uid, reference) {
  if (!/^[A-Za-z0-9_-]{1,200}$/.test(reference)) {
    throw new PaymentError('PAYMENT_NOT_FOUND');
  }
  const paymentSnapshot = await firestore.collection('payments').doc(reference).get();
  if (!paymentSnapshot.exists || paymentSnapshot.data().uid !== uid) {
    throw new PaymentError('PAYMENT_NOT_FOUND');
  }
  const payment = paymentSnapshot.data();
  if (payment.status === 'PROCESSED') {
    const userSnapshot = await firestore.collection('users').doc(uid).get();
    const user = userSnapshot.exists ? userSnapshot.data() : {};
    return {
      status: 'already_processed',
      accessExpiresAt: timestampToIso(user.accessExpiresAt),
      subscriptionExpiresAt: timestampToIso(user.subscriptionExpiresAt),
    };
  }
  if (!PLANS[payment.planId] || payment.amountKobo !== PLANS[payment.planId].amountKobo) {
    throw new PaymentError('PAYMENT_MISMATCH');
  }

  const verified = await paystackRequest(
    `transaction/verify/${encodeURIComponent(reference)}`,
    'GET',
  );
  if (verified.status !== 'success') throw new PaymentError('PAYMENT_NOT_SUCCESSFUL');
  return activatePayment(firestore, reference, {
    status: verified.status,
    reference: verified.reference,
    amount: verified.amount,
    currency: verified.currency,
  });
}

function makeWebhookHandler({ firestore }) {
  return async (req, res) => {
    const key = process.env.PAYSTACK_API_KEY;
    const signature = req.get('x-paystack-signature');
    if (!key) return sendError(res, new PaymentError('PAYSTACK_UNAVAILABLE'));
    if (!signature || !Buffer.isBuffer(req.body)) {
      return sendError(res, new PaymentError('WEBHOOK_UNAUTHORIZED'));
    }

    const expected = createHmac('sha512', key).update(req.body).digest();
    let received;
    try {
      received = Buffer.from(signature, 'hex');
    } catch {
      return sendError(res, new PaymentError('PAYMENT_MISMATCH'));
    }
    if (received.length !== expected.length || !timingSafeEqual(received, expected)) {
      return sendError(res, new PaymentError('WEBHOOK_UNAUTHORIZED'));
    }

    let event;
    try {
      event = JSON.parse(req.body.toString('utf8'));
    } catch {
      return sendError(res, new PaymentError('BAD_REQUEST'));
    }
    if (!event || typeof event !== 'object' || Array.isArray(event)) {
      return sendError(res, new PaymentError('BAD_REQUEST'));
    }
    if (event.event !== 'charge.success') return res.json({ received: true });

    try {
      const data = event.data || {};
      await activatePayment(firestore, data.reference, {
        status: data.status,
        reference: data.reference,
        amount: data.amount,
        currency: data.currency,
      });
      return res.json({ received: true });
    } catch (error) {
      return sendError(res, error);
    }
  };
}

function makePaymentRouter({ firestore, authenticateFirebaseToken }) {
  const router = express.Router();
  const limiter = rateLimit({
    windowMs: 60_000,
    limit: 10,
    keyGenerator: (req) => req.firebaseUser.uid,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) => sendError(res, new PaymentError('RATE_LIMITED')),
  });
  const authenticated = [authenticateFirebaseToken, limiter];

  router.post('/initialize', ...authenticated, async (req, res) => {
    let reference;
    try {
      const planId = req.body?.planId;
      const plan = PLANS[planId];
      if (!plan) throw new PaymentError('PLAN_NOT_FOUND');

      const email = String(req.firebaseUser.email || '').trim();
      if (!email) throw new PaymentError('EMAIL_REQUIRED');

      reference = `arcada_${randomUUID().replace(/-/g, '')}`;
      await firestore.collection('payments').doc(reference).create({
        uid: req.firebaseUser.uid,
        planId,
        amountKobo: plan.amountKobo,
        reference,
        status: 'PENDING',
        createdAt: FieldValue.serverTimestamp(),
      });

      const initialized = await paystackRequest('transaction/initialize', 'POST', {
        email,
        amount: plan.amountKobo,
        currency: 'NGN',
        reference,
        metadata: { uid: req.firebaseUser.uid, planId },
      });
      if (
        typeof initialized.access_code !== 'string' ||
        typeof initialized.authorization_url !== 'string'
      ) {
        throw new PaymentError('PAYSTACK_UNAVAILABLE');
      }

      return res.status(201).json({
        reference,
        planId,
        amountKobo: plan.amountKobo,
        currency: 'NGN',
        access_code: initialized.access_code,
        authorization_url: initialized.authorization_url,
      });
    } catch (error) {
      return sendError(res, error, reference ? { reference } : {});
    }
  });

  router.get('/verify/:reference', ...authenticated, async (req, res) => {
    try {
      const result = await verifyReference(
        firestore,
        req.firebaseUser.uid,
        req.params.reference,
      );
      return res.json({ reference: req.params.reference, ...result });
    } catch (error) {
      return sendError(res, error);
    }
  });

  router.post('/recover', ...authenticated, async (req, res) => {
    try {
      const manualReference = req.body?.reference;
      if (
        manualReference !== undefined &&
        (typeof manualReference !== 'string' || manualReference.length < 1 || manualReference.length > 200)
      ) {
        throw new PaymentError('BAD_REQUEST');
      }

      const uid = req.firebaseUser.uid;
      const pendingSnapshot = await firestore
        .collection('payments')
        .where('uid', '==', uid)
        .where('status', '==', 'PENDING')
        .get();
      const references = new Set(
        pendingSnapshot.docs.map((document) => document.id),
      );
      if (manualReference) references.add(manualReference);

      const results = [];
      for (const reference of references) {
        try {
          const result = await verifyReference(firestore, uid, reference);
          results.push({ reference, ...result });
        } catch (error) {
          if (error.code === 'PAYMENT_NOT_SUCCESSFUL') {
            results.push({ reference, status: 'pending' });
          } else {
            results.push({
              reference,
              status: 'failed',
              errorCode: error.code in ERROR_DETAILS ? error.code : 'SERVER_ERROR',
            });
          }
        }
      }
      return res.json({ results, serverTime: new Date().toISOString() });
    } catch (error) {
      return sendError(res, error);
    }
  });

  return router;
}

const webhookLimiter = rateLimit({
  windowMs: 60_000,
  limit: 120,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (_req, res) => sendError(res, new PaymentError('RATE_LIMITED')),
});

export {
  makePaymentRouter,
  makeWebhookHandler,
  PLANS,
  webhookLimiter,
};
