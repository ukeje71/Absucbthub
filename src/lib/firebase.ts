import { initializeApp } from "firebase/app";
import { 
  initializeAuth,
  indexedDBLocalPersistence,
  browserLocalPersistence,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  sendPasswordResetEmail,
  signInWithPopup,
  getAdditionalUserInfo,
} from "firebase/auth";
import { getFirestore, doc, setDoc, getDoc } from "firebase/firestore";
import { getDatabase, ref, update } from "firebase/database";

// Your config
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  databaseURL:
    import.meta.env.VITE_FIREBASE_DATABASE_URL ||
    "https://absucbthub-default-rtdb.firebaseio.com",
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Auth
export const auth = initializeAuth(app, {
  persistence: [indexedDBLocalPersistence, browserLocalPersistence],
});

// Google Provider
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: "select_account",
});

// Firestore
export const db = getFirestore(app);
export const realtimeDb = getDatabase(app);

// ========================
// Auth Helper Functions
// ========================

/**
 * Sign up with email + password and save extra user data to Firestore
 */
export const signupWithEmail = async (
  name: string,
  email: string,
  password: string,
  department: string,
  level: string,
  role: "student" | "admin" = "student",
  phone = "",
) => {
  // 1. Create the user in Firebase Authentication
  const userCredential = await createUserWithEmailAndPassword(auth, email, password);
  const user = userCredential.user;

  // 2. Update displayName in Auth (visible in auth.currentUser)
  await updateProfile(user, { displayName: name });

  // 3. Save additional profile data in both Firestore and Realtime Database
  const profile = {
    uid: user.uid,
    name: name.trim(),
    email: email.toLowerCase(),
    department,
    level,
    phone: phone.trim(),
    role,
    createdAt: new Date().toISOString(),
  };

  await Promise.all([
    setDoc(doc(db, "users", user.uid), profile, { merge: true }),
    update(ref(realtimeDb, `users/${user.uid}`), { role }),
  ]);

  return user;
};

/**
 * Sign in with email and password
 */
export const signInWithEmail = async (email: string, password: string) => {
  const userCredential = await signInWithEmailAndPassword(auth, email, password);
  return userCredential.user;
};

export const sendPasswordReset = async (email: string) => {
  return await sendPasswordResetEmail(auth, email);
};

/**
 * Sign in with Google
 */
export const signInWithGoogle = async () => {
  const result = await signInWithPopup(auth, googleProvider);
  const user = result.user;
  const isNewUser = getAdditionalUserInfo(result)?.isNewUser;

  // If it's a new user, save their profile to Firestore
  if (isNewUser) {
    const profile = {
      uid: user.uid,
      name: user.displayName || "Student",
      email: user.email?.toLowerCase(),
      photoURL: user.photoURL,
      role: "student",
      createdAt: new Date().toISOString(),
    };

    await Promise.all([
      setDoc(doc(db, "users", user.uid), profile, { merge: true }),
      update(ref(realtimeDb, `users/${user.uid}`), { role: "student" }),
    ]);
  }

  return user;
};

/**
 * Sign up with Google (same as sign in, but you can customize later)
 */
export const signupWithGoogle = async () => {
  return signInWithGoogle();
};

// Re-export the ones you already had (for consistency)
export {
  signOut,
  // You can also export others if needed:
  // createUserWithEmailAndPassword,
  // signInWithEmailAndPassword,
};

export default app;