import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { getFirebaseAdminServices } from '../firebaseAdmin.js';

function readArguments(args) {
  const options = {};
  for (let index = 0; index < args.length; index += 1) {
    const name = args[index];
    if (!['--uid', '--email', '--until'].includes(name)) {
      throw new Error(`Unknown argument: ${name}`);
    }
    const value = args[index + 1];
    if (!value || value.startsWith('--')) throw new Error(`Missing value for ${name}`);
    options[name.slice(2)] = value;
    index += 1;
  }
  if (Boolean(options.uid) === Boolean(options.email) || !options.until) {
    throw new Error('Provide exactly one of --uid or --email, plus --until.');
  }
  const expiryDate = new Date(options.until);
  if (!Number.isFinite(expiryDate.getTime()) || expiryDate.getTime() <= Date.now()) {
    throw new Error('--until must be a valid future date/time.');
  }
  return { ...options, expiryDate };
}

const options = readArguments(process.argv.slice(2));
const { auth, firestore } = getFirebaseAdminServices();
const account = options.uid
  ? await auth.getUser(options.uid)
  : await auth.getUserByEmail(options.email.trim());
const userRef = firestore.collection('users').doc(account.uid);
const userSnapshot = await userRef.get();
const user = userSnapshot.exists ? userSnapshot.data() : {};
const requestedExpiry = Timestamp.fromDate(options.expiryDate);
const existingExpiry = user.subscriptionExpiresAt;
const subscriptionExpiresAt =
  existingExpiry && typeof existingExpiry.toMillis === 'function' &&
  existingExpiry.toMillis() > requestedExpiry.toMillis()
    ? existingExpiry
    : requestedExpiry;
const trialExpiry = user.trialEndsAt;
const accessExpiresAt =
  trialExpiry && typeof trialExpiry.toMillis === 'function' &&
  trialExpiry.toMillis() > subscriptionExpiresAt.toMillis()
    ? trialExpiry
    : subscriptionExpiresAt;

await userRef.set(
  {
    subscriptionExpiresAt,
    accessExpiresAt,
    planId: 'admin_grant',
    updatedAt: FieldValue.serverTimestamp(),
  },
  { merge: true },
);

console.log(
  JSON.stringify({
    uid: account.uid,
    accessExpiresAt: accessExpiresAt.toDate().toISOString(),
  }),
);
