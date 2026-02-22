import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyBWhIAM73CooEGaHDSswCalQQaBERgzYVA",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "turneo-c3325.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "turneo-c3325",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "turneo-c3325.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "673619206661",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:673619206661:web:df41e8d18e6fe24b61f26c",
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || "G-5SNLJFW59G"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const analytics = typeof window !== 'undefined' ? getAnalytics(app) : null;
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
