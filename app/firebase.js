import { initializeApp } from 'firebase/app';
import { initializeAuth, getReactNativePersistence } from 'firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getFirestore, doc } from 'firebase/firestore';
// optional but recommended
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: "AIzaSyAstdGS3FDlzR_ODf4qCPL7sPo8rCkSSKI",
  authDomain: "zivante-c3601.firebaseapp.com",
  projectId: "zivante-c3601",
  storageBucket: "zivante-c3601.firebasestorage.app",
  messagingSenderId: "1065306857265",
  appId: "1:1065306857265:web:8e4a8be62e66962c7d1a10",
  measurementId: "G-LZZLWN1PXX"
};

// 🔥 initialize app
const app = initializeApp(firebaseConfig);

// 🔐 auth
export const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(AsyncStorage)
});

// 🧠 firestore (IMPORTANT)
export const db = getFirestore(app);
export { doc };

// 📦 storage (for future: prescriptions, images, etc.)
export const storage = getStorage(app);