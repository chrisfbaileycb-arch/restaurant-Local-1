import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp,
  type DocumentData,
  type QueryConstraint,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInAnonymously,
  signOut as fbSignOut,
  onAuthStateChanged,
  updateProfile,
  type User,
} from 'firebase/auth';

export const firebaseConfig = {
  projectId: "gen-lang-client-0928801489",
  appId: "1:603740153599:web:061864125a60a20a164eca",
  apiKey: "AIzaSyAfWw8gWWi0GNxTcWOiD4fq2OvBwu6HpAM",
  authDomain: "gen-lang-client-0928801489.firebaseapp.com",
  firestoreDatabaseId: "ai-studio-restaurantlocal1-81f42833-de26-49d9-bd1f-8d184cf82d8a",
  storageBucket: "gen-lang-client-0928801489.firebasestorage.app",
  messagingSenderId: "603740153599",
  measurementId: "",
  oAuthClientId: "603740153599-o90ro2dv38k993j0aal62o77ethm9ir9.apps.googleusercontent.com",
  recaptchaSiteKey: "",
};

// Initialize Firebase App
export const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

// Initialize Firestore using the named database ID as required
export const db =
  firebaseConfig.firestoreDatabaseId && firebaseConfig.firestoreDatabaseId !== '(default)'
    ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
    : getFirestore(app);

// Initialize Firebase Auth
export const auth = getAuth(app);

// Ensure an authenticated session exists (anonymous if not signed in)
let isEnsuringAuth = false;
let anonAuthUnavailable = false;
export async function ensureFirebaseAuth(): Promise<User | null> {
  if (auth.currentUser) return auth.currentUser;
  if (anonAuthUnavailable) return null;
  if (isEnsuringAuth) {
    return new Promise((resolve) => {
      const unsub = onAuthStateChanged(auth, (u) => {
        if (u) {
          unsub();
          resolve(u);
        }
      });
      setTimeout(() => resolve(auth.currentUser), 1500);
    });
  }

  isEnsuringAuth = true;
  try {
    const cred = await signInAnonymously(auth);
    return cred.user;
  } catch {
    anonAuthUnavailable = true;
    return null;
  } finally {
    isEnsuringAuth = false;
  }
}

// Auto-trigger auth check on startup
if (typeof window !== 'undefined') {
  ensureFirebaseAuth().catch(() => {});
}

export {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInAnonymously,
  fbSignOut,
  onAuthStateChanged,
  updateProfile,
};
export type { DocumentData, QueryConstraint, Unsubscribe, User };
