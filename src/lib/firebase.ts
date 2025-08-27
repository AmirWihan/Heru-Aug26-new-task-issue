import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import { getFirestore, Firestore } from 'firebase/firestore';

// Guarded Firebase initialization. If any required env is missing, export nulls.
const cfg = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

function hasConfig(obj: Record<string, string | undefined>) {
  return Object.values(obj).every((v) => typeof v === 'string' && v.length > 0);
}

let app: FirebaseApp | null = null;
let db: Firestore | null = null;

if (hasConfig(cfg)) {
  app = getApps().length ? getApps()[0]! : initializeApp(cfg as any);
  db = getFirestore(app);
}

export const firebaseApp = app;
export const firestore = db;
export const isFirebaseEnabled = !!db;
