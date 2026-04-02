import { initializeApp, getApps } from "firebase/app";
import { getAuth, initializeAuth, getReactNativePersistence } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import { Platform } from "react-native";

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

export const firebaseConfigured = !!(firebaseConfig.apiKey && firebaseConfig.projectId);

const app = firebaseConfigured
  ? (getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0])
  : null;

function getFirebaseAuth() {
  if (!app) return null;
  if (Platform.OS !== "web") {
    const AsyncStorage = require("@react-native-async-storage/async-storage").default;
    return initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
  }
  return getAuth(app);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const auth: any = app ? (() => {
  try {
    return getFirebaseAuth();
  } catch {
    return getAuth(app);
  }
})() : null;

export const db = app ? getFirestore(app) : null as never;
export const storage = app ? getStorage(app) : null as never;
