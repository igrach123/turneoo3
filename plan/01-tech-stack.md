# 01 — Technology Stack

## Chosen Stack

### Frontend Framework & UI Core

| Technology | Version | Purpose |
|---|---|---|
| **React** | v19 | Core UI library for building user interface components |
| **Vite** | Latest | Exceedingly fast build tool and development server |
| **TypeScript** | Latest | Type safety across the entire frontend codebase |
| **Tailwind CSS** | v4 | Utility-first CSS framework for styling and responsive layouts |
| **tailwind-merge** | Latest | Merges conflicting Tailwind utility classes safely |
| **clsx** | Latest | Conditional class name construction |
| **Lucide React** | Latest | Icon set used throughout the interface |

### State Management

| Technology | Purpose |
|---|---|
| **Zustand** | Lightweight, fast state management for app-level state (auth state, schedule data, UI state) |

### Backend & Data Services

| Technology | Purpose |
|---|---|
| **Firebase Auth** | User authentication (email/password + OAuth providers) |
| **Cloud Firestore** | NoSQL database to store tournaments, matches, registrations, profiles |
| **Firebase Storage** | File storage for banners, avatars, and screenshot uploads |
| **Firebase Hosting** | Hosts and serves the built frontend application |
| **Firebase Cloud Functions** | Serverless backend logic (bracket generation, notifications, scheduled jobs) |

### Supporting Libraries

| Technology | Purpose |
|---|---|
| **React Router v6** | Client-side routing and navigation |
| **React Hook Form** | Form handling and validation |
| **Zod** | Schema validation (forms + data) |
| **date-fns** | Date and timezone handling |

---

## Why This Stack?

| Decision | Rationale |
|---|---|
| **React v19 + Vite** | Fast DX, instant HMR, proven ecosystem |
| **Firebase all-in-one** | No separate backend infrastructure to manage — Auth, DB, Storage, Hosting in one platform |
| **Firestore** | Real-time listeners built-in, perfect for live bracket updates without WebSocket boilerplate |
| **Zustand** | Minimal boilerplate, works perfectly with React v19 concurrent features |
| **Tailwind CSS v4** | Fastest way to build consistent, responsive dark UIs |

---

## Project Structure

```
turneo3/
├── src/
│   ├── assets/                 # Static assets (images, fonts)
│   ├── components/
│   │   ├── ui/                 # Base reusable UI components (Button, Card, Badge, Input, Modal, Tabs)
│   │   ├── bracket/            # Bracket visualization components
│   │   ├── tournament/         # Tournament-specific components
│   │   ├── chat/               # Match chat components
│   │   └── layout/             # Navbar, Sidebar, Footer
│   ├── hooks/                  # Custom React hooks (useAuth, useTournament, useFirestore, useOnlineStatus)
│   ├── lib/
│   │   ├── firebase.ts         # Firebase app initialization
│   │   ├── firestore.ts        # Firestore helpers and query utilities
│   │   ├── storage.ts          # Firebase Storage upload helpers
│   │   └── utils.ts            # General utilities (cn, formatDate, etc.)
│   ├── pages/                  # Route-level page components
│   │   ├── auth/               # Login, Register, ForgotPassword
│   │   ├── browse/             # Tournament discovery and search
│   │   ├── tournament/         # Tournament detail, tabs, bracket
│   │   ├── org/                # Organization public page + dashboard
│   │   ├── profile/            # User profile page
│   │   └── dashboard/          # Organizer dashboard (admin panel)
│   ├── stores/                 # Zustand stores
│   │   ├── authStore.ts        # Authentication state
│   │   ├── tournamentStore.ts  # Tournament creation / editing state
│   │   └── uiStore.ts          # Global UI state (modals, notifications)
│   ├── types/                  # TypeScript type definitions
│   │   ├── tournament.ts
│   │   ├── user.ts
│   │   ├── bracket.ts
│   │   └── index.ts
│   ├── App.tsx                 # Root app component with router
│   ├── main.tsx                # Entry point
│   └── index.css               # Tailwind CSS v4 entry + design tokens
│
├── functions/                  # Firebase Cloud Functions (TypeScript)
│   ├── src/
│   │   ├── bracket/            # Bracket generation logic
│   │   ├── notifications/      # Email + in-app notification triggers
│   │   ├── scheduled/          # Check-in timers, cleanup jobs
│   │   └── index.ts            # Function exports
│   └── package.json
│
├── public/                     # Static public files
├── .env                        # Environment variables (Firebase config)
├── .env.example
├── firebase.json               # Firebase project config
├── firestore.rules             # Firestore security rules
├── storage.rules               # Storage security rules
├── vite.config.ts
├── tailwind.config.ts
├── tsconfig.json
└── package.json
```

---

## Firestore Data Architecture

> Unlike SQL, Firestore uses **collections** and **documents**. Data is denormalized where needed for read performance.

```
firestore/
├── users/
│   └── {userId}/
│       ├── (user profile document)
│       └── notifications/          # Sub-collection
│           └── {notifId}/
│
├── organizations/
│   └── {orgId}/
│       ├── (org profile document)
│       └── members/                # Sub-collection
│           └── {userId}/
│
├── tournaments/
│   └── {tournamentId}/
│       ├── (tournament document)
│       ├── registrations/          # Sub-collection
│       │   └── {userId}/
│       ├── brackets/               # Sub-collection
│       │   └── {bracketId}/
│       │       └── matches/        # Sub-sub-collection
│       │           └── {matchId}/
│       └── activityLog/            # Sub-collection
│           └── {logId}/
│
├── teams/
│   └── {teamId}/
│       ├── (team document)
│       └── members/                # Sub-collection
│           └── {userId}/
│
└── games/
    └── {gameId}/
        └── (game document)
```

---

## Environment Variables

```env
# Firebase Configuration
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
VITE_FIREBASE_MEASUREMENT_ID=

# App Config
VITE_APP_URL=http://localhost:5173
```

---

## Firebase Cloud Functions vs Client Logic

| Feature | Where it lives | Why |
|---|---|---|
| Bracket generation | **Cloud Function** | Complex algorithm, must be trusted server-side |
| Score reporting | **Firestore write** (client) + **Function trigger** | Client writes score, Function validates + advances bracket |
| Check-in timers | **Cloud Function** (scheduled) | `onSchedule` trigger, not reliant on client being online |
| Email notifications | **Cloud Function** (Firestore trigger) | Triggered on document writes |
| XP awards | **Cloud Function** (Firestore trigger) | Triggered on match completion |
| Image uploads | **Firebase Storage** (client SDK) | Direct client upload to Storage, URL saved to Firestore |
| User auth | **Firebase Auth** (client SDK) | Handled entirely in-browser |

---

## Getting Started

```bash
# 1. Install dependencies
npm install

# 2. Set up Firebase project
npm install -g firebase-tools
firebase login
firebase init

# 3. Copy environment variables
cp .env.example .env
# Fill in your Firebase config values

# 4. Start development server
npm run dev

# 5. Deploy Firebase functions (separately)
cd functions && npm install && npm run build
firebase deploy --only functions

# 6. Deploy the app
npm run build
firebase deploy --only hosting
```
