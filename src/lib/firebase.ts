// firebase.js
import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth, initializeAuth, getReactNativePersistence } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import ReactNativeAsyncStorage from "@react-native-async-storage/async-storage";

// --- Firebase Config ---
const firebaseConfig = {
  apiKey: "AIzaSyBKbsfBYaPDGFAhHmzW1_P6nS0qWBIDaaw",
  authDomain: "project-5970138841994663152.firebaseapp.com",
  databaseURL: "https://project-5970138841994663152-default-rtdb.firebaseio.com",
  projectId: "project-5970138841994663152",
  storageBucket: "project-5970138841994663152.firebasestorage.app",
  messagingSenderId: "106536562065",
  appId: "1:106536562065:web:2ad1a1dd2c773221b7fe30",
  measurementId: "G-DP1R8X5Y40"

};

// --- Initialize Firebase App ---
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

// --- Initialize Auth with AsyncStorage Persistence ---
const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(ReactNativeAsyncStorage)
});

// --- Initialize Firestore & Storage ---
// --- Initialize Firestore & Storage ---
import { initializeFirestore } from "firebase/firestore";

// --- Initialize Firestore & Storage ---
const db = initializeFirestore(app, {
  experimentalAutoDetectLongPolling: true
});
const storage = getStorage(app);
import { getFunctions } from "firebase/functions";
const functions = getFunctions(app);

// --- Export Firebase Services ---
export { app, auth, db, storage, functions };
