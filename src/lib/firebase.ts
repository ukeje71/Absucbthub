import { initializeApp } from "firebase/app";
import { 
  getAuth, 
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  sendPasswordResetEmail,
} from "firebase/auth";
import { getFirestore, doc, setDoc } from "firebase/firestore";

// Your config
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Auth
export const auth = getAuth(app);

// Google Provider
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: "select_account",
});

// Firestore
export const db = getFirestore(app);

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
  role: "student" | "admin" = "student"
) => {
  // 1. Create the user in Firebase Authentication
  const userCredential = await createUserWithEmailAndPassword(auth, email, password);
  const user = userCredential.user;

  // 2. Update displayName in Auth (visible in auth.currentUser)
  await updateProfile(user, { displayName: name });

  // 3. Save additional profile data in Firestore
  await setDoc(doc(db, "users", user.uid), {
    uid: user.uid,
    name: name.trim(),
    email: email.toLowerCase(),
    department,
    level,
    role,
    createdAt: new Date().toISOString(),
    // You can add more fields later (e.g., photoURL, isVerified, etc.)
  });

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

// Re-export the ones you already had (for consistency)
export {
  signOut,
  // You can also export others if needed:
  // createUserWithEmailAndPassword,
  // signInWithEmailAndPassword,
};

export default app;