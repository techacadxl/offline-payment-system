import { initializeApp, getApps } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';
import { getStorage } from 'firebase/storage';

// Main Firebase Config - For Firestore & Auth (Existing Data)
const firebaseConfig = {
  apiKey: "AIzaSyD7z9SRSnlfntaWucCcYXQn--GOPnGqYFU",
  authDomain: "acadxl-fee-receipt.firebaseapp.com",
  projectId: "acadxl-fee-receipt",
  storageBucket: "acadxl-fee-receipt.firebasestorage.app",
  messagingSenderId: "276189642375",
  appId: "1:276189642375:web:417dab45b609a054b3c222"
};

// Firebase Storage Config - Separate project for image storage only
const firebaseStorageConfig = {
  apiKey: "AIzaSyB1RW2FMc39Jy8C-h9O_j-yRWvkMHOMkT0",
  authDomain: "book-demo-991a5.firebaseapp.com",
  databaseURL: "https://book-demo-991a5-default-rtdb.firebaseio.com",
  projectId: "book-demo-991a5",
  storageBucket: "book-demo-991a5.firebasestorage.app",
  messagingSenderId: "934464497806",
  appId: "1:934464497806:web:9a3c30eb04cef51a15c1df"
};

// Initialize Main Firebase App (for Firestore & Auth)
let app;
const existingApp = getApps().find(app => app.name === '[DEFAULT]');
if (existingApp) {
  app = existingApp;
} else {
  app = initializeApp(firebaseConfig);
}

// Initialize Storage App (separate instance for images only)
let storageApp;
const existingStorageApp = getApps().find(app => app.name === 'storage-app');
if (existingStorageApp) {
  storageApp = existingStorageApp;
} else {
  storageApp = initializeApp(firebaseStorageConfig, 'storage-app');
}

// Initialize Firebase services
export const db = getFirestore(app); // Main project Firestore (existing data)
export const auth = getAuth(app); // Main project Auth
export const storage = getStorage(storageApp); // Separate project Storage (for images)

export default app;
