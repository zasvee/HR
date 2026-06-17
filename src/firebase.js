import { initializeApp } from 'firebase/app';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager
} from 'firebase/firestore';

// Config projek Firebase anda (hr4all-b2d2b)
export const firebaseConfig = {
  apiKey: "AIzaSyCBR7rvLhkWMPgLguE0VpYOTVo6FpCT1xI",
  authDomain: "hr4all-b2d2b.firebaseapp.com",
  projectId: "hr4all-b2d2b",
  storageBucket: "hr4all-b2d2b.firebasestorage.app",
  messagingSenderId: "1076752318347",
  appId: "1:1076752318347:web:b0e9f15bd1b0f45fa8798e"
};

export const app = initializeApp(firebaseConfig);

// Firestore dengan cache luar talian (offline) + sokongan banyak tab
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
});
