import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  projectId: "gen-lang-client-0698297905",
  appId: "1:1077554666031:web:a70cfde50c397a9c7684da",
  apiKey: "AIzaSyCHjzhBfjs-JKTm3gUSyLsuXu6i44pjics",
  authDomain: "gen-lang-client-0698297905.firebaseapp.com",
  firestoreDatabaseId: "ai-studio-b254a680-a207-432f-a441-ba83fb0f4898",
  storageBucket: "gen-lang-client-0698297905.firebasestorage.app",
  messagingSenderId: "1077554666031",
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
