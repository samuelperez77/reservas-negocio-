import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyAVJCjyMZUDzB9wQJOLhkuzpJhhZ-De1fs",
  authDomain: "prueb-daece.firebaseapp.com",
  projectId: "prueb-daece",
  storageBucket: "prueb-daece.firebasestorage.app",
  messagingSenderId: "826764814405",
  appId: "1:826764814405:web:5d0ea7ee8837da1293db2c",
};

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app);
export const auth = getAuth(app);
