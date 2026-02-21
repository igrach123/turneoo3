# 13 — Deployment & Infrastructure

## Overview
This app uses the **Firebase stack exclusively** — no separate backend server, no Docker, no cloud VPS required. Deployment is a simple `firebase deploy` command.

---

## 13.1 Development Environment

### Prerequisites
```bash
node --version   # v20+ required
npm install -g firebase-tools
firebase login
```

### Local Setup
```bash
# 1. Clone the repo
git clone <repo-url> && cd turneo3

# 2. Install frontend dependencies
npm install

# 3. Install Cloud Functions dependencies
cd functions && npm install && cd ..

# 4. Copy environment variables
cp .env.example .env
# Fill in your Firebase project config values

# 5. Start the Vite dev server
npm run dev
# → App at http://localhost:5173

# 6. Start Firebase Emulators (optional, for local Firestore/Auth/Functions)
firebase emulators:start
# → Firestore UI at http://localhost:4000
# → Auth emulator at http://localhost:9099
# → Functions at http://localhost:5001
```

### Vite Config

```typescript
// vite.config.ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': '/src' },
  },
});
```

---

## 13.2 Firebase Project Setup

```bash
# Initialize Firebase in project root
firebase init

# Select:
# ✅ Firestore
# ✅ Functions (TypeScript)
# ✅ Hosting
# ✅ Storage
# ✅ Emulators (for development)
```

### `firebase.json`
```json
{
  "hosting": {
    "public": "dist",
    "ignore": ["firebase.json", "**/.*", "**/node_modules/**"],
    "rewrites": [
      { "source": "**", "destination": "/index.html" }
    ]
  },
  "functions": {
    "source": "functions",
    "predeploy": ["npm --prefix functions run build"]
  },
  "firestore": {
    "rules": "firestore.rules",
    "indexes": "firestore.indexes.json"
  },
  "storage": {
    "rules": "storage.rules"
  },
  "emulators": {
    "auth": { "port": 9099 },
    "functions": { "port": 5001 },
    "firestore": { "port": 8080 },
    "hosting": { "port": 5000 },
    "storage": { "port": 9199 },
    "ui": { "enabled": true, "port": 4000 }
  }
}
```

---

## 13.3 Environment Variables

Environment variables are prefixed with `VITE_` to be accessible in the frontend:

```env
# .env (gitignored)
VITE_FIREBASE_API_KEY=AIza...
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=123456789
VITE_FIREBASE_APP_ID=1:123456789:web:abc123
VITE_FIREBASE_MEASUREMENT_ID=G-XXXXXXXXXX
VITE_APP_URL=http://localhost:5173
```

```typescript
// src/lib/firebase.ts
import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import { getFunctions } from 'firebase/functions';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
export const functions = getFunctions(app);
```

---

## 13.4 Deployment

### Deploy Everything
```bash
npm run build          # Build Vite frontend → dist/
firebase deploy        # Deploys hosting + functions + rules
```

### Deploy Parts Separately
```bash
# Frontend only
npm run build && firebase deploy --only hosting

# Cloud Functions only
firebase deploy --only functions

# Firestore rules only
firebase deploy --only firestore:rules

# Storage rules only
firebase deploy --only storage
```

---

## 13.5 Firebase Hosting

Firebase Hosting serves the built React SPA:
- Automatic HTTPS (SSL via Let's Encrypt)
- Global CDN (Google's edge locations)
- SPA rewrite rule: all routes → `index.html`
- Free tier: 10 GB storage, 360 MB/day transfer

**Custom Domain:**
```bash
# In Firebase Console → Hosting → Add custom domain
# Or via CLI:
firebase hosting:sites:list
firebase target:apply hosting my-site
```

---

## 13.6 Cloud Functions Configuration

```typescript
// functions/src/index.ts
import { setGlobalOptions } from 'firebase-functions/v2';

// Set region close to your users
setGlobalOptions({ region: 'us-central1', maxInstances: 10 });

export { generateBracket } from './bracket/generateBracket';
export { completeMatch } from './matches/completeMatch';
export { resolveDispute } from './disputes/resolveDispute';
export { broadcastEmail } from './email/broadcastEmail';
export { onDisputeCreated } from './disputes/onDisputeCreated';
export { onNotificationCreated } from './notifications/emailTriggers';
export { checkCheckInSchedule } from './scheduled/checkInTimer';
```

---

## 13.7 Firebase Pricing (Free Spark → Blaze Plan)

| Service | Free Tier | Blaze (Pay-as-you-go) |
|---|---|---|
| Firestore reads | 50K/day | $0.06 per 100K |
| Firestore writes | 20K/day | $0.18 per 100K |
| Firestore deletes | 20K/day | $0.02 per 100K |
| Storage | 5 GB | $0.026 per GB/month |
| Functions invocations | 2M/month | $0.40 per 1M |
| Hosting | 10 GB, 360 MB/day | $0.15 per GB |
| Auth | Unlimited | Free |

> **Recommendation:** Start on the Spark (free) plan for development. Upgrade to Blaze when deploying to production (required for Cloud Functions + scheduled tasks).

---

## 13.8 CI/CD with GitHub Actions

```yaml
# .github/workflows/deploy.yml
name: Deploy to Firebase

on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm

      - name: Install dependencies
        run: npm ci

      - name: Install function dependencies
        run: npm ci --prefix functions

      - name: Lint & type-check
        run: |
          npm run lint
          npm run type-check

      - name: Build frontend
        run: npm run build
        env:
          VITE_FIREBASE_API_KEY: ${{ secrets.VITE_FIREBASE_API_KEY }}
          VITE_FIREBASE_AUTH_DOMAIN: ${{ secrets.VITE_FIREBASE_AUTH_DOMAIN }}
          VITE_FIREBASE_PROJECT_ID: ${{ secrets.VITE_FIREBASE_PROJECT_ID }}
          VITE_FIREBASE_STORAGE_BUCKET: ${{ secrets.VITE_FIREBASE_STORAGE_BUCKET }}
          VITE_FIREBASE_MESSAGING_SENDER_ID: ${{ secrets.VITE_FIREBASE_MESSAGING_SENDER_ID }}
          VITE_FIREBASE_APP_ID: ${{ secrets.VITE_FIREBASE_APP_ID }}

      - name: Deploy to Firebase
        uses: FirebaseExtended/action-hosting-deploy@v0
        with:
          repoToken: ${{ secrets.GITHUB_TOKEN }}
          firebaseServiceAccount: ${{ secrets.FIREBASE_SERVICE_ACCOUNT }}
          channelId: live
          projectId: ${{ secrets.VITE_FIREBASE_PROJECT_ID }}
```

---

## 13.9 Security Checklist

- [ ] HTTPS everywhere (Firebase Hosting provides this automatically)
- [ ] Firestore Security Rules cover all collections (see `12-api-design.md`)
- [ ] Firebase Storage Security Rules require auth + validate file types/sizes
- [ ] Firebase Auth — enforce email verification before allowing certain actions
- [ ] Firebase App Check — prevents abuse of Cloud Functions and Firestore
- [ ] Environment variables never committed to git (`.env` in `.gitignore`)
- [ ] Input sanitization in forms (Zod schema validation)
- [ ] Cloud Functions use `context.auth` checks before processing
- [ ] Firebase API keys are not secret (they're public, security is enforced by Security Rules)
- [ ] Firestore indexes defined in `firestore.indexes.json` before querying
- [ ] Regular Firebase dependency updates

---

## 13.10 Monitoring

| Tool | Purpose | Integration |
|---|---|---|
| **Firebase Console** | Usage, errors, performance | Built-in |
| **Firebase Performance Monitoring** | Web vitals, custom traces | `firebase/performance` SDK |
| **Firebase Crashlytics** | (web) error tracking | Optional |
| **Sentry** | Error tracking + source maps | `@sentry/react` |
| **Firebase Analytics** | User behavior, events | `firebase/analytics` SDK |

```typescript
// src/lib/firebase.ts — add Analytics
import { getAnalytics, logEvent } from 'firebase/analytics';
export const analytics = getAnalytics(app);

// Track events:
logEvent(analytics, 'tournament_registered', { tournament_id: id });
logEvent(analytics, 'bracket_viewed', { bracket_type: 'single_elimination' });
```
