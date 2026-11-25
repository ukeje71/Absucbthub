import { createHash } from 'crypto';
import { FieldPath, FieldValue, Timestamp } from 'firebase-admin/firestore';
import { getFirebaseAdminServices } from '../firebaseAdmin.js';

const APPLY = process.argv.includes('--apply');
const unknownArgs = process.argv.slice(2).filter((arg) => arg !== '--apply' && arg !== '--dry-run');
if (unknownArgs.length) {
  throw new Error(`Unknown argument: ${unknownArgs[0]}`);
}

const { auth, firestore } = getFirebaseAdminServices();
const now = Timestamp.now();
const trialEndsAt = Timestamp.fromMillis(now.toMillis() + 7 * 24 * 60 * 60 * 1000);
const emailByUid = new Map();
let authPageToken;
do {
  const page = await auth.listUsers(1000, authPageToken);
  for (const user of page.users) {
    if (user.email) emailByUid.set(user.uid, user.email.trim().toLowerCase());
  }
  authPageToken = page.pageToken;
} while (authPageToken);

let scanned = 0;
let eligible = 0;
let skippedActiveSubscription = 0;
let skippedExistingTrial = 0;
let skippedMissingEmail = 0;
let skippedClaimedEmail = 0;
let cursor;

while (true) {
  let query = firestore.collection('users').orderBy(FieldPath.documentId()).limit(200);
  if (cursor) query = query.startAfter(cursor);
  const page = await query.get();
  if (page.empty) break;

  const batch = firestore.batch();
  let writes = 0;
  for (const document of page.docs) {
    scanned += 1;
    const user = document.data();
    const currentSubscription = user.subscriptionExpiresAt;
    if (
      currentSubscription &&
      typeof currentSubscription.toMillis === 'function' &&
      currentSubscription.toMillis() > now.toMillis()
    ) {
      skippedActiveSubscription += 1;
      continue;
    }
    if (user.trialStartedAt || user.trialEndsAt) {
      skippedExistingTrial += 1;
      continue;
    }

    const email = String(emailByUid.get(document.id) || user.email || '')
      .trim()
      .toLowerCase();
    if (!email) {
      skippedMissingEmail += 1;
      continue;
    }

    const emailHash = createHash('sha256').update(email).digest('hex');
    const claimRef = firestore.collection('trialClaims').doc(emailHash);
    const claim = await claimRef.get();
    if (claim.exists) {
      skippedClaimedEmail += 1;
      continue;
    }

    eligible += 1;
    if (!APPLY) continue;

    batch.set(
      document.ref,
      {
        trialStartedAt: now,
        trialEndsAt,
        accessExpiresAt: trialEndsAt,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
    batch.create(claimRef, {
      uid: document.id,
      createdAt: FieldValue.serverTimestamp(),
    });
    writes += 2;
  }

  if (APPLY && writes > 0) await batch.commit();
  cursor = page.docs[page.docs.length - 1];
  if (page.size < 200) break;
}

console.log(
  JSON.stringify(
    {
      mode: APPLY ? 'apply' : 'dry-run',
      scanned,
      eligible,
      granted: APPLY ? eligible : 0,
      skippedActiveSubscription,
      skippedExistingTrial,
      skippedMissingEmail,
      skippedClaimedEmail,
      trialEndsAt: trialEndsAt.toDate().toISOString(),
    },
    null,
    2,
  ),
);
