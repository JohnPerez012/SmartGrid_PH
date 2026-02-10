/**
 * Firebase Configuration Module
 * Centralized Firebase setup to avoid duplication and enable easy environment switching
 */

import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/11.0.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js";

// Firebase configuration
// TODO: Move to environment variables in production
const firebaseConfig = {
    apiKey: "AIzaSyBiaGgtNmcDjycQ4u4zwnT5qGQ-bumaGOE",
    authDomain: "smartgrid-ph.firebaseapp.com",
    projectId: "smartgrid-ph",
    storageBucket: "smartgrid-ph.firebasestorage.app",
    messagingSenderId: "886582403528",
    appId: "1:886582403528:web:85068e95321e256963a0fd"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// Export instances for use throughout the app
export { app, auth, db };
