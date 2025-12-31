// ============================================
// SHARED AUTH UTILITIES - SmartGrid PH
// ============================================

import { 
    signInWithPopup,
    GoogleAuthProvider,
    GithubAuthProvider,
    FacebookAuthProvider,
    signOut,
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.0.0/firebase-auth.js";
import { 
    doc, setDoc, getDoc, serverTimestamp 
} from "https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js";

// Auth providers
const googleProvider = new GoogleAuthProvider();
const githubProvider = new GithubAuthProvider();
const facebookProvider = new FacebookAuthProvider();

// Save/update user in Firestore and return role
export async function saveUserToFirestore(db, user, additionalData = {}) {
    try {
        const userRef = doc(db, 'users', user.uid);
        const userSnap = await getDoc(userRef);
        
        if (!userSnap.exists()) {
            // New user - create document with default 'user' role
            await setDoc(userRef, {
                username: additionalData.username || null,
                phone: additionalData.phone || null,
                email: user.email || null,
                displayName: user.displayName || additionalData.username || null,
                photoURL: user.photoURL || null,
                role: 'user', // default role: 'user', 'admin', 'lineman'
                pin: additionalData.pin || null, // hashed PIN
                createdAt: serverTimestamp(),
                lastLogin: serverTimestamp(),
                provider: user.providerData[0]?.providerId || 'custom'
            });
            return 'user';
        } else {
            // Existing user - update last login and return role
            await setDoc(userRef, { lastLogin: serverTimestamp() }, { merge: true });
            return userSnap.data().role || 'user';
        }
    } catch (error) {
        console.error('Error saving user to Firestore:', error);
        return 'user';
    }
}

// Get user role
export async function getUserRole(db, uid) {
    try {
        const userDoc = await getDoc(doc(db, 'users', uid));
        return userDoc.exists() ? userDoc.data().role : 'user';
    } catch (error) {
        console.error('Error getting user role:', error);
        return 'user';
    }
}

// Redirect based on role
export function redirectByRole(role) {
    switch (role) {
        case 'admin':
            window.location.href = '/admin/index.html';
            break;
        case 'lineman':
            window.location.href = '/lineman/index.html';
            break;
        default:
            window.location.href = '/default/index.html';
    }
}

// Social sign-in functions
export async function signInWithGoogle(auth, db) {
    const result = await signInWithPopup(auth, googleProvider);
    const role = await saveUserToFirestore(db, result.user);
    return { user: result.user, role };
}

export async function signInWithGithub(auth, db) {
    const result = await signInWithPopup(auth, githubProvider);
    const role = await saveUserToFirestore(db, result.user);
    return { user: result.user, role };
}

export async function signInWithFacebook(auth, db) {
    const result = await signInWithPopup(auth, facebookProvider);
    const role = await saveUserToFirestore(db, result.user);
    return { user: result.user, role };
}

// Sign out
export async function logOut(auth) {
    await signOut(auth);
    window.location.href = '/index.html';
}

// Check auth and redirect if needed
export function requireAuth(auth, db, allowedRoles = null) {
    return new Promise((resolve, reject) => {
        onAuthStateChanged(auth, async (user) => {
            if (!user) {
                window.location.href = '/index.html';
                reject('Not authenticated');
                return;
            }
            
            const role = await getUserRole(db, user.uid);
            
            if (allowedRoles && !allowedRoles.includes(role)) {
                redirectByRole(role);
                reject('Not authorized');
                return;
            }
            
            resolve({ user, role });
        });
    });
}

// Simple hash for PIN (for demo - use proper hashing in production)
export function hashPin(pin) {
    let hash = 0;
    for (let i = 0; i < pin.length; i++) {
        const char = pin.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash;
    }
    return hash.toString(16);
}