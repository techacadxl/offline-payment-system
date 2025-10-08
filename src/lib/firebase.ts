import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';

const firebaseConfig = {
  apiKey: "AIzaSyD7z9SRSnlfntaWucCcYXQn--GOPnGqYFU",
  authDomain: "acadxl-fee-receipt.firebaseapp.com",
  projectId: "acadxl-fee-receipt",
  storageBucket: "acadxl-fee-receipt.firebasestorage.app",
  messagingSenderId: "276189642375",
  appId: "1:276189642375:web:417dab45b609a054b3c222"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase services
export const db = getFirestore(app);
export const auth = getAuth(app);

export default app;
