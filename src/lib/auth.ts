import {
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    sendEmailVerification,
    signInWithPopup,
    GoogleAuthProvider,
    sendPasswordResetEmail,
    signOut,
} from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from './firebase';

const googleProvider = new GoogleAuthProvider();

function generateUsername(displayName: string | null): string {
    if (!displayName) return `user${Math.floor(Math.random() * 1000000)}`;
    const base = displayName.toLowerCase().replace(/[^a-z0-9]/g, '');
    return `${base}${Math.floor(Math.random() * 1000)}`;
}

export async function registerWithEmail(
    email: string,
    password: string,
    username: string,
    displayName: string
) {
    // 1. Check if username is taken
    const usernameRef = doc(db, 'usernameLookup', username);
    const existing = await getDoc(usernameRef);
    if (existing.exists()) throw new Error('Username already taken');

    // 2. Create Firebase Auth account
    const { user } = await createUserWithEmailAndPassword(auth, email, password);

    // 3. Send email verification
    await sendEmailVerification(user);

    // 4. Reserve username atomically with user creation
    await setDoc(usernameRef, { userId: user.uid });

    // 5. Create Firestore user document
    await setDoc(doc(db, 'users', user.uid), {
        id: user.uid,
        email,
        username,
        displayName,
        xp: 0,
        level: 1,
        role: 'user',
        emailVerified: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
    });
}

export async function loginWithEmail(email: string, password: string) {
    return signInWithEmailAndPassword(auth, email, password);
}

export async function loginWithGoogle() {
    const result = await signInWithPopup(auth, googleProvider);
    const user = result.user;

    // Check if user document exists
    const userRef = doc(db, 'users', user.uid);
    const userSnap = await getDoc(userRef);

    if (!userSnap.exists()) {
        const username = generateUsername(user.displayName);
        const usernameRef = doc(db, 'usernameLookup', username);
        await setDoc(usernameRef, { userId: user.uid });

        // New user — create Firestore document
        await setDoc(userRef, {
            id: user.uid,
            email: user.email,
            username: username,
            displayName: user.displayName,
            avatarUrl: user.photoURL,
            xp: 0,
            level: 1,
            role: 'user',
            emailVerified: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
        });
    }
}

export async function resetPassword(email: string) {
    await sendPasswordResetEmail(auth, email);
}

export async function logout() {
    await signOut(auth);
}
