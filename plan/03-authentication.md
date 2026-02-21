# 03 — Authentication & User Management

## Overview
Authentication is handled entirely by **Firebase Auth**. Auth state is managed on the frontend using a **Zustand store** (`authStore.ts`) that subscribes to Firebase Auth's `onAuthStateChanged` listener.

---

## Supported Auth Methods

| Method | Implementation |
|---|---|
| Email / Password | Firebase Auth built-in |
| Google OAuth | Firebase Auth Google Provider |
| Discord OAuth | Firebase Auth — custom OIDC or redirect |
| Twitch OAuth | Firebase Auth — custom OIDC or redirect |
| Email Link (passwordless) | Firebase Auth built-in (optional) |

---

## 3.1 Auth Store (Zustand)

```typescript
// src/stores/authStore.ts
import { create } from 'zustand';
import { User } from 'firebase/auth';
import { UserDocument } from '../types';

interface AuthState {
  firebaseUser: User | null;
  userDoc: UserDocument | null;
  isLoading: boolean;
  isAuthenticated: boolean;

  setFirebaseUser: (user: User | null) => void;
  setUserDoc: (doc: UserDocument | null) => void;
  setLoading: (loading: boolean) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  firebaseUser: null,
  userDoc: null,
  isLoading: true,         // true until onAuthStateChanged fires
  isAuthenticated: false,

  setFirebaseUser: (user) =>
    set({ firebaseUser: user, isAuthenticated: !!user }),
  setUserDoc: (doc) => set({ userDoc: doc }),
  setLoading: (loading) => set({ isLoading: loading }),
}));
```

---

## 3.2 Auth Initialization (App Root)

```typescript
// src/hooks/useAuth.ts
import { useEffect } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { useAuthStore } from '../stores/authStore';

export function useAuthInit() {
  const { setFirebaseUser, setUserDoc, setLoading } = useAuthStore();

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);

      if (user) {
        // Subscribe to user's Firestore document for live updates
        const unsubDoc = onSnapshot(doc(db, 'users', user.uid), (snap) => {
          if (snap.exists()) {
            setUserDoc({ id: snap.id, ...snap.data() } as UserDocument);
          }
          setLoading(false);
        });
        return () => unsubDoc();
      } else {
        setUserDoc(null);
        setLoading(false);
      }
    });

    return () => unsubAuth();
  }, []);
}
```

---

## 3.3 Registration (Email / Password)

```typescript
// src/lib/auth.ts

import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
} from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from './firebase';

export async function registerWithEmail(
  email: string,
  password: string,
  username: string,
  displayName: string
) {
  // 1. Create Firebase Auth account
  const { user } = await createUserWithEmailAndPassword(auth, email, password);

  // 2. Send email verification
  await sendEmailVerification(user);

  // 3. Create Firestore user document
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
```

**Username uniqueness:** Firestore does not enforce unique usernames natively. Use a separate `usernameLookup/{username}` collection to enforce uniqueness:
```typescript
// Check if username is taken
const usernameRef = doc(db, 'usernameLookup', username);
const existing = await getDoc(usernameRef);
if (existing.exists()) throw new Error('Username already taken');

// Reserve username atomically with user creation
await setDoc(usernameRef, { userId: user.uid });
```

---

## 3.4 Login

```typescript
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from './firebase';

export async function loginWithEmail(email: string, password: string) {
  return signInWithEmailAndPassword(auth, email, password);
}
```

---

## 3.5 OAuth (Google)

```typescript
import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { auth, db } from './firebase';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';

const googleProvider = new GoogleAuthProvider();

export async function loginWithGoogle() {
  const result = await signInWithPopup(auth, googleProvider);
  const user = result.user;

  // Check if user document exists
  const userRef = doc(db, 'users', user.uid);
  const userSnap = await getDoc(userRef);

  if (!userSnap.exists()) {
    // New user — create Firestore document
    await setDoc(userRef, {
      id: user.uid,
      email: user.email,
      username: generateUsername(user.displayName),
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
```

---

## 3.6 Password Reset

```typescript
import { sendPasswordResetEmail } from 'firebase/auth';
import { auth } from './firebase';

export async function resetPassword(email: string) {
  await sendPasswordResetEmail(auth, email);
}
```

Firebase handles token generation and email delivery automatically.

---

## 3.7 Logout

```typescript
import { signOut } from 'firebase/auth';
import { auth } from './firebase';

export async function logout() {
  await signOut(auth);
}
```

---

## 3.8 Protected Routes

```typescript
// src/components/layout/ProtectedRoute.tsx
import { Navigate } from 'react-router-dom';
import { useAuthStore } from '../../stores/authStore';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredRole?: 'user' | 'admin' | 'moderator';
}

export function ProtectedRoute({ children, requiredRole }: ProtectedRouteProps) {
  const { isAuthenticated, isLoading, userDoc } = useAuthStore();

  if (isLoading) return <LoadingScreen />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;

  if (requiredRole && userDoc?.role !== requiredRole && userDoc?.role !== 'admin') {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}
```

---

## 3.9 Org-Level Role Checks

Organization roles are stored in `organizations/{orgId}/members/{userId}`. To check if a user is an org admin:

```typescript
// src/hooks/useOrgRole.ts
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';

export async function getUserOrgRole(orgId: string, userId: string) {
  const memberRef = doc(db, 'organizations', orgId, 'members', userId);
  const snap = await getDoc(memberRef);
  return snap.exists() ? snap.data().role : null;
}

export function isOrgAdmin(role: string | null) {
  return role === 'owner' || role === 'admin';
}
```

---

## 3.10 Profile Management

User profiles are updated directly to Firestore:

```typescript
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';

export async function updateUserProfile(userId: string, updates: Partial<UserDocument>) {
  await updateDoc(doc(db, 'users', userId), {
    ...updates,
    updatedAt: serverTimestamp(),
  });
}
```

**Avatar / Banner upload:**
```typescript
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from './firebase';

export async function uploadAvatar(userId: string, file: File): Promise<string> {
  const storageRef = ref(storage, `avatars/${userId}`);
  await uploadBytes(storageRef, file);
  return getDownloadURL(storageRef);
}
```

---

## Auth Pages to Build

| Route | Component | Features |
|---|---|---|
| `/login` | `LoginPage` | Email/password + Google button + "Forgot password?" link |
| `/register` | `RegisterPage` | Email, username, password + terms checkbox |
| `/forgot-password` | `ForgotPasswordPage` | Email input → shows confirmation message |
| `/verify-email` | `VerifyEmailPage` | Shown to new users, resend email button |
