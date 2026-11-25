import { FieldValue } from 'firebase-admin/firestore';
import { getFirebaseAdminServices } from '../firebaseAdmin.js';

function readArguments(args) {
  const options = {};
  for (let index = 0; index < args.length; index += 1) {
    const name = args[index];
    if (!['--uid', '--email', '--faculty-id'].includes(name)) {
      throw new Error(`Unknown argument: ${name}`);
    }
    const value = args[index + 1];
    if (!value || value.startsWith('--')) {
      throw new Error(`Missing value for ${name}`);
    }
    if (options[name.slice(2)]) throw new Error(`Duplicate argument: ${name}`);
    options[name.slice(2)] = value;
    index += 1;
  }

  if (
    Boolean(options.uid) === Boolean(options.email) ||
    !options['faculty-id']
  ) {
    throw new Error(
      'Provide exactly one of --uid or --email, plus --faculty-id.',
    );
  }
  return options;
}

const options = readArguments(process.argv.slice(2));
const { auth, firestore } = getFirebaseAdminServices();
const account = options.uid
  ? await auth.getUser(options.uid)
  : await auth.getUserByEmail(options.email.trim());
const facultyRef = firestore.collection('faculties').doc(options['faculty-id']);
const [userSnapshot, facultySnapshot] = await Promise.all([
  firestore.collection('users').doc(account.uid).get(),
  facultyRef.get(),
]);

if (!userSnapshot.exists) {
  throw new Error(`No Firestore profile exists for user ${account.uid}.`);
}
if (!facultySnapshot.exists) {
  throw new Error(`Faculty ${options['faculty-id']} does not exist.`);
}

await userSnapshot.ref.update({
  faculty: facultyRef.id,
  updatedAt: FieldValue.serverTimestamp(),
});

console.log(
  JSON.stringify({ uid: account.uid, faculty: facultyRef.id }),
);
