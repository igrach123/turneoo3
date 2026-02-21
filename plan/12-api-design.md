# 12 — Data Access Patterns (Replacing REST API)

## Overview
This app has **no traditional REST API**. All data access goes directly through **Firebase SDKs** on the client (for reads and simple writes) and through **Firebase Cloud Functions** (for complex server-side operations). This file documents the data access patterns that replace a REST API.

---

## 12.1 Access Pattern Categories

| Pattern | Method | When to use |
|---|---|---|
| **Read (single doc)** | `getDoc()` or `onSnapshot()` | Fetch a known document once or live |
| **Read (list)** | `getDocs(query)` or `onSnapshot(query)` | Fetch a list, with optional real-time |
| **Write (simple)** | `setDoc()` / `updateDoc()` / `addDoc()` | Basic writes the client can do |
| **Write (atomic)** | `runTransaction()` or `writeBatch()` | Multiple related writes or counter increments |
| **Complex operation** | Cloud Function (HTTP callable or trigger) | Bracket generation, award XP, match completion, emails |

---

## 12.2 Firestore Security Rules (Access Control)

Security rules in `firestore.rules` replace the role middleware of a traditional API:

```firestore
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    // ── Helpers ──────────────────────────────────────────
    function isAuthenticated() {
      return request.auth != null;
    }
    function isOwner(userId) {
      return isAuthenticated() && request.auth.uid == userId;
    }
    function isSiteAdmin() {
      return isAuthenticated() &&
        get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin';
    }
    function isOrgAdmin(orgId) {
      return isAuthenticated() &&
        get(/databases/$(database)/documents/organizations/$(orgId)/members/$(request.auth.uid)).data.role
          in ['owner', 'admin'];
    }

    // ── Users ─────────────────────────────────────────────
    match /users/{userId} {
      allow read: if true;
      allow create: if isOwner(userId);
      allow update: if isOwner(userId) || isSiteAdmin();
      allow delete: if isSiteAdmin();

      match /notifications/{notifId} {
        allow read, update, delete: if isOwner(userId);
        allow create: if false; // Only Cloud Functions create notifications
      }
    }

    // ── Organizations ─────────────────────────────────────
    match /organizations/{orgId} {
      allow read: if true;
      allow create: if isAuthenticated();
      allow update, delete: if isOrgAdmin(orgId) || isSiteAdmin();

      match /members/{userId} {
        allow read: if isAuthenticated();
        allow write: if isOrgAdmin(orgId) || isSiteAdmin();
      }
    }

    // ── Games ─────────────────────────────────────────────
    match /games/{gameId} {
      allow read: if true;
      allow write: if isSiteAdmin();
    }

    // ── Tournaments ───────────────────────────────────────
    match /tournaments/{tournamentId} {
      allow read: if resource.data.isPublic == true || isOrgAdmin(resource.data.orgId);
      allow create: if isAuthenticated();
      allow update: if isOrgAdmin(resource.data.orgId) || isSiteAdmin();
      allow delete: if isSiteAdmin();

      match /registrations/{userId} {
        allow read: if true;
        allow create: if isOwner(userId);
        allow update: if isOwner(userId) || isOrgAdmin(get(/databases/$(database)/documents/tournaments/$(tournamentId)).data.orgId);
        allow delete: if isOwner(userId);
      }

      match /customFields/{fieldId} {
        allow read: if true;
        allow write: if isOrgAdmin(get(/databases/$(database)/documents/tournaments/$(tournamentId)).data.orgId);
      }

      match /brackets/{bracketId} {
        allow read: if true;
        allow write: if isOrgAdmin(get(/databases/$(database)/documents/tournaments/$(tournamentId)).data.orgId);

        match /matches/{matchId} {
          allow read: if true;
          allow update: if isAuthenticated(); // Participants update their own check-in/scores
          // Heavy updates (complete, advance) done by Cloud Functions
        }
      }

      match /activityLog/{logId} {
        allow read: if isOrgAdmin(get(/databases/$(database)/documents/tournaments/$(tournamentId)).data.orgId);
        allow create: if false; // Only Cloud Functions write activity logs
      }
    }

    // ── Teams ─────────────────────────────────────────────
    match /teams/{teamId} {
      allow read: if true;
      allow create: if isAuthenticated();
      allow update: if isAuthenticated() &&
        get(/databases/$(database)/documents/teams/$(teamId)/members/$(request.auth.uid)).data.role == 'captain';
      allow delete: if isAuthenticated() &&
        get(/databases/$(database)/documents/teams/$(teamId)/members/$(request.auth.uid)).data.role == 'captain';

      match /members/{userId} {
        allow read: if true;
        allow write: if
          get(/databases/$(database)/documents/teams/$(teamId)/members/$(request.auth.uid)).data.role == 'captain';
      }
    }

    // ── Disputes ──────────────────────────────────────────
    match /disputes/{disputeId} {
      allow read: if isAuthenticated() &&
        (request.auth.uid == resource.data.reportedBy ||
         isOrgAdmin(get(/databases/$(database)/documents/tournaments/$(resource.data.tournamentId)).data.orgId));
      allow create: if isAuthenticated();
      allow update: if isOrgAdmin(get(/databases/$(database)/documents/tournaments/$(resource.data.tournamentId)).data.orgId);
      allow delete: if false;
    }
  }
}
```

---

## 12.3 Cloud Functions Reference

| Function Name | Type | Description |
|---|---|---|
| `generateBracket` | HTTP Callable | Generates all matches for a bracket |
| `completeMatch` | HTTP Callable | Finalizes a match, advances the winner |
| `resolveDispute` | HTTP Callable | Admin resolves a match dispute |
| `broadcastEmail` | HTTP Callable | Sends email to all tournament participants |
| `autoMatchFreeAgents` | HTTP Callable | Auto-groups free agents into teams |
| `generateSwissRound` | HTTP Callable | Generates pairings for the next Swiss round |
| `onMatchComplete` | Firestore trigger | Awards XP, updates user stats |
| `onDisputeCreated` | Firestore trigger | Notifies org admins of new disputes |
| `onRegistrationCreated` | Firestore trigger | Sends confirmation notification + email |
| `onNotificationCreated` | Firestore trigger | Sends email for email-eligible notif types |
| `onMatchStatusReady` | Firestore trigger | Sends notifications to both participants |
| `checkCheckInSchedule` | Scheduled (1 min) | Opens check-in windows when due |
| `cleanupExpiredDrafts` | Scheduled (daily) | Deletes old draft tournaments |

---

## 12.4 Client SDK Data Access Reference

### Authentication
| Action | SDK Call |
|---|---|
| Register | `createUserWithEmailAndPassword()` |
| Login | `signInWithEmailAndPassword()` |
| Google OAuth | `signInWithPopup(googleProvider)` |
| Logout | `signOut()` |
| Watch auth state | `onAuthStateChanged()` |
| Password reset | `sendPasswordResetEmail()` |

### User Operations
| Action | Method |
|---|---|
| Get user profile | `getDoc(doc(db, 'users', userId))` |
| Watch user profile live | `onSnapshot(doc(db, 'users', userId))` |
| Update profile | `updateDoc(doc(db, 'users', userId), {...})` |
| Upload avatar | `uploadBytes(ref(storage, 'avatars/uid'), file)` |

### Tournament Operations
| Action | Method |
|---|---|
| Create tournament | `addDoc(collection(db, 'tournaments'), {...})` |
| Get tournament | `getDoc(doc(db, 'tournaments', id))` |
| Watch tournament live | `onSnapshot(doc(db, 'tournaments', id))` |
| Browse tournaments | `getDocs(query(collection(db,'tournaments'), where(...), orderBy(...)))` |
| Register for tournament | `runTransaction()` (see 05-registration-checkin.md) |
| Withdraw | `runTransaction()` (delete registration, decrement count) |
| Check in | `runTransaction()` (update registration status) |
| Generate bracket | Cloud Function: `httpsCallable(functions, 'generateBracket')` |

### Match Operations
| Action | Method |
|---|---|
| Watch all matches in bracket | `onSnapshot(collection(db, 'tournaments/{tId}/brackets/{bId}/matches'))` |
| Report score | `updateDoc(matchRef, { games, status: 'score_reported' })` |
| Confirm match | Cloud Function: `httpsCallable(functions, 'completeMatch')` |
| Match check-in | `runTransaction()` on match document |

### Chat Operations
| Action | Method |
|---|---|
| Watch chat (live) | `onSnapshot(query(collection(db, '...chat'), orderBy('createdAt')))` |
| Send message | `addDoc(collection(db, '...chat'), {...})` |
| Upload image | `uploadBytes(storageRef, file)` then `addDoc` |

### Notifications
| Action | Method |
|---|---|
| Watch notifications (live) | `onSnapshot(collection(db, 'users', uid, 'notifications'))` |
| Mark as read | `updateDoc(notifRef, { isRead: true })` |
| Mark all read | `writeBatch()` across all unread notifications |

---

## 12.5 Rate Limiting Strategy

Firebase Security Rules replace rate-limiting middleware. Additional patterns:

| Concern | Approach |
|---|---|
| Spam messages | Firestore Security Rules: limit write rate per user |
| Duplicate registrations | `runTransaction()` + uniqueness check in transaction |
| Cloud Function abuse | Firebase App Check + Cloud Function caller auth |
| File upload abuse | Firebase Storage Security Rules: size limits, auth required |
