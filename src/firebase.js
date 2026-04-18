import { initializeApp } from "firebase/app";
import { getDatabase } from "firebase/database";

const firebaseConfig = {
  apiKey: "AIzaSyB9GwhMCyITYvMwesBEMqo7MXHECbfEtH0",
  authDomain: "bus-tracking-system1-c5418.firebaseapp.com",
  databaseURL: "https://bus-tracking-system1-c5418-default-rtdb.firebaseio.com",
  projectId: "bus-tracking-system1-c5418",
  storageBucket: "bus-tracking-system1-c5418.firebasestorage.app",
  messagingSenderId: "753730773891",
  appId: "1:753730773891:web:ca6a811e82efc7e0b7ccb6",
  measurementId: "G-FBH9Q9WR6J"
};

const app = initializeApp(firebaseConfig);

export const database = getDatabase(app);