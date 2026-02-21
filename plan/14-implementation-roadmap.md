# 14 — Implementation Roadmap

## Overview
A phased approach to building the tournament platform using React + Vite + TypeScript + Tailwind CSS v4 + Zustand + Firebase. Each phase delivers a working increment. **No backend server setup required** — Firebase handles all infrastructure.

---

## Phase 1: Foundation (Weeks 1–3)
**Goal:** Core infrastructure running — Firebase project, auth, Firestore structure, basic UI shell.

### Tasks
- [ ] **1.1 Project Setup**
  - `npm create vite@latest turneo3 -- --template react-ts`
  - Install: Tailwind CSS v4, tailwind-merge, clsx, Zustand, React Router v6, Lucide React
  - Install: React Hook Form, Zod, date-fns, firebase SDK
  - Configure `vite.config.ts`, `tsconfig.json`, ESLint + Prettier
  - Set up `firebase.json`, `firestore.rules`, `storage.rules`
  - Initialize Cloud Functions project (TypeScript)

- [ ] **1.2 Firebase Project**
  - Create Firebase project in Firebase Console
  - Enable: Authentication, Firestore, Storage, Hosting, Functions
  - Copy config to `.env`
  - Set up Firebase Emulators for local development
  - Write initial Firestore security rules

- [ ] **1.3 Design System**
  - Define all design tokens in `src/index.css` using Tailwind CSS v4 `@theme`
  - Import fonts (Inter, Outfit) from Google Fonts
  - Build base UI components: `Button`, `Card`, `Badge`, `Input`, `Modal`, `Spinner`, `Avatar`, `Tabs`
  - Build layout: `Navbar`, `Footer`, `Sidebar`, `ProtectedRoute`

- [ ] **1.4 Authentication**
  - `authStore.ts` with Zustand (firebase user + userDoc state)
  - `useAuthInit()` hook — `onAuthStateChanged` + `onSnapshot` on user doc
  - Email/password register + login
  - Google OAuth login
  - Password reset
  - Email verification
  - Username uniqueness check (`usernameLookup/` collection)
  - Pages: `LoginPage`, `RegisterPage`, `ForgotPasswordPage`

- [ ] **1.5 User Profile Page** — `/profile/:userId`
  - Avatar + banner display
  - XP bar + level badge
  - Bio, country flag
  - Tabs: Tournaments / Teams / Stats (empty state for now)
  - Edit profile modal (own profile only)
  - Avatar/banner upload → Firebase Storage

### Deliverable
✅ Users can register, login with Google, view & edit their profile. App has polished dark-themed layout.

---

## Phase 2: Tournament Creation & Discovery (Weeks 4–6)
**Goal:** Organizers can create tournaments. Players can browse and register.

### Tasks
- [ ] **2.1 Games Seed Data**
  - Write a seed script to create `games/` documents in Firestore
  - Include popular esports titles with icons

- [ ] **2.2 Organization Management**
  - Create organization form → Firestore write
  - Organization public profile page (`/org/:slug`)
  - Follow/unfollow org (subcollection + counter)
  - Add/manage org members (org settings page)

- [ ] **2.3 Tournament Creation Wizard**
  - Multi-step form (6 steps from `08-organizer-dashboard.md`)
  - Step-by-step validation with Zod
  - Tournament state in Zustand (`tournamentStore.ts`)
  - Banner upload to Firebase Storage
  - Custom registration fields builder (add/remove/reorder)
  - Save as draft → publish flow

- [ ] **2.4 Tournament Discovery**
  - Homepage (`/`) with hero, featured tournaments, browse by game, upcoming list
  - Browse page (`/browse`) with search and Firestore query filters
  - Tournament card component (reusable)
  - Tournament detail page (`/tournament/:id`) with all tabs: Overview, Participants, Brackets, Rules, Prizes, Stream, Contact
  - Real-time participant count via `onSnapshot`

- [ ] **2.5 Tournament Registration**
  - Registration modal with custom fields form
  - `runTransaction()` for atomic registration + count increment
  - Region lock + capacity validation in transaction
  - Participant list tab (real-time)
  - Withdraw from tournament

### Deliverable
✅ Full tournament lifecycle from creation to registration. Players can browse, filter, and join tournaments.

---

## Phase 3: Tournament Engine & Brackets (Weeks 7–10)
**Goal:** The core bracket engine works for all formats with live real-time visualization.

### Tasks
- [ ] **3.1 Bracket Engine (Cloud Functions)**
  - `functions/src/bracket/algorithms/` — TypeScript bracket calculation
  - Single elimination implementation + unit tests
  - Double elimination implementation + unit tests
  - Round robin (circle method) + group support
  - Swiss pairing algorithm + tiebreakers (default + HCT)
  - `generateBracket` Cloud Function (HTTP callable)
  - `onMatchComplete` Firestore trigger (auto-advance winner)

- [ ] **3.2 Match Management**
  - Match state machine (see `04-tournament-engine.md`)
  - Score reporting form (games, per-game scores)
  - Screenshot upload to Firebase Storage
  - Score confirmation / dispute trigger
  - `completeMatch` Cloud Function

- [ ] **3.3 Bracket Visualization**
  - Single/double elimination bracket UI (CSS + SVG connectors)
  - Real-time match updates via `onSnapshot` on matches subcollection
  - Click match → expand side panel (scores, participants, chat link)
  - Round Robin standings table
  - Swiss standings table with tiebreakers
  - Responsive horizontal scroll for large brackets

- [ ] **3.4 Check-in System**
  - Tournament-level check-in button for players (`runTransaction`)
  - `checkCheckInSchedule` scheduled Cloud Function (runs every minute)
  - Match-level check-in with timer
  - Auto-forfeit via scheduled Cloud Function or Cloud Tasks
  - Organizer manual check-in

- [ ] **3.5 Admin Bracket Controls**
  - Seeding interface (drag-and-drop with `@dnd-kit/core`)
  - `generateBracket` callable button with seeding options
  - Start bracket button → update bracket status
  - Reset match / swap players (Firestore batch updates)
  - "Generate next round" for Swiss

### Deliverable
✅ Complete working tournament with real-time brackets, match scoring, and live updates. **This is the MVP milestone.**

---

## Phase 4: Communication & Notifications (Weeks 11–13)
**Goal:** Full notification flow + match chat using Firestore real-time listeners.

### Tasks
- [ ] **4.1 In-app Notification System**
  - `useNotifications()` hook (real-time `onSnapshot` on user's notifications subcollection)
  - Notification bell component with unread badge count
  - Notification dropdown
  - Full notifications page (`/notifications`)
  - Mark as read / mark all as read

- [ ] **4.2 Cloud Function Notification Triggers**
  - `onRegistrationCreated` → send `registration_confirmed` notification
  - `onMatchStatusChanged` to `ready` → send `match_ready` notification
  - `onMatchStatusChanged` to `check_in` → send `match_checkin` notification
  - `onDisputeCreated` → notify org admins
  - `onBracketSeeded` → notify all registered players

- [ ] **4.3 Email Notifications**
  - `onNotificationCreated` Cloud Function trigger
  - SendGrid (or Resend) API integration in Cloud Function
  - Email templates for: registration confirmed, check-in reminder, match ready, dispute resolved
  - Email preference settings on user profile

- [ ] **4.4 Match Chat**
  - `useMatchChat()` hook (real-time `onSnapshot` on match chat subcollection)
  - Chat UI component with auto-scroll
  - Send text message
  - `/coinflip` command
  - Image upload in chat (Firebase Storage → chat message)
  - System messages (written by Cloud Functions on match events)
  - Private/admin-only chat tab (dispute context)

### Deliverable
✅ Full real-time notification experience. Players get instant in-app alerts and emails. Live match chat works.

---

## Phase 5: Advanced Features (Weeks 14–16)
**Goal:** Complete the feature set with disputes, teams, XP, analytics, and streaming.

### Tasks
- [ ] **5.1 Dispute Resolution**
  - "Report Issue" button on match page → dispute creation
  - `onDisputeCreated` Cloud Function notifies admins
  - Dispute list in organizer dashboard (Firestore query)
  - Admin dispute detail view with chat
  - `resolveDispute` Cloud Function (adjust score / DQ / rematch / dismiss)

- [ ] **5.2 Team Management**
  - Create / manage persistent teams
  - Team profile page (`/teams/:id`)
  - Invite player flow → notification → accept/decline
  - Team registration for tournaments
  - Free agent system + auto-match Cloud Function

- [ ] **5.3 XP & Leveling**
  - XP awarded by `onMatchComplete` Cloud Function trigger
  - Level calculation in `src/lib/xp.ts`
  - Level-up notification via Cloud Function
  - XP progress bar on profile

- [ ] **5.4 Organizer Dashboard**
  - Organization overview stats (live counts from `onSnapshot`)
  - Real-time activity feed (`onSnapshot` on `activityLog` subcollection)
  - Participant management (check-in, remove, DQ, export CSV)
  - `broadcastEmail` callable for bulk participant email

- [ ] **5.5 Streaming Integration**
  - Twitch/YouTube URL embed on tournament detail page
  - Stream tab visible only when `streamUrl` is set

### Deliverable
✅ Feature-complete platform — disputes, teams, XP, analytics, streaming.

---

## Phase 6: Polish & Launch (Weeks 17–20)
**Goal:** Production-ready. Performance, mobile, security, and launch.

### Tasks
- [ ] **6.1 Mobile Responsiveness**
  - Responsive audit on all pages
  - Mobile bracket experience (horizontal scroll + zoom)
  - Mobile chat (full-screen overlay)
  - Touch-friendly interactions (tap targets ≥ 44px)
  - Mobile navigation (hamburger menu + drawer)

- [ ] **6.2 Performance Optimization**
  - Image optimization (lazy loading, `loading="lazy"`)
  - Vite code splitting (dynamic `import()` for route-level chunks)
  - Firestore listener cleanup (unsubscribe on unmount)
  - Skeleton loading screens (not spinners)
  - Firebase Performance Monitoring integration

- [ ] **6.3 SEO**
  - `react-helmet-async` for dynamic meta tags on each page
  - Open Graph tags for tournament pages (shareable tournament links)
  - Sitemap generation script

- [ ] **6.4 Testing**
  - Unit tests: bracket engine algorithms (100% coverage, `vitest`)
  - Integration tests: key Firestore transaction functions
  - E2E tests: critical flows using Playwright
    - Register → Create org → Create tournament → Register player → Seed → Report score
    - Browse → Join → Check-in → Play

- [ ] **6.5 Security**
  - Final audit of Firestore Security Rules
  - Firebase Storage Security Rules (file type, size limits, auth)
  - Firebase App Check setup (prevents API abuse)
  - Privacy policy + Terms of Service pages

- [ ] **6.6 Production Deployment**
  - Firebase Blaze plan (required for Cloud Functions + scheduled tasks)
  - Upgrade to Blaze (`firebase auth`)
  - Set GitHub Actions secrets for CI/CD
  - Connect custom domain in Firebase Hosting
  - Firebase Analytics + Performance Monitoring enabled
  - Sentry integration for error tracking
  - Final `firebase deploy`

### Deliverable
✅ Production-ready app deployed to Firebase Hosting at custom domain.

---

## Summary Timeline

```
Week 1-3:   ████░░░░░░░░░░░░░░░░  Phase 1: Foundation
Week 4-6:   ████████░░░░░░░░░░░░  Phase 2: Tournament CRUD & Discovery
Week 7-10:  ████████████░░░░░░░░  Phase 3: Bracket Engine (MVP! 🎉)
Week 11-13: ████████████████░░░░  Phase 4: Notifications & Chat
Week 14-16: ████████████████████  Phase 5: Advanced Features
Week 17-20: ████████████████████  Phase 6: Polish & Launch 🚀
```

---

## AI Implementation Tips

1. **Start with the Firestore data schema** (see `02-database-schema.md`) — the collections are the foundation
2. **Set up Firebase Auth first** — every other feature depends on knowing the current user
3. **Build the UI design system before any pages** — use the tokens in `11-ui-design-guide.md`
4. **Implement Cloud Functions incrementally** — start with `generateBracket`, add triggers one at a time
5. **Test bracket algorithms in isolation** — they're pure TypeScript functions, easy to unit test with `vitest`
6. **Use Firebase Emulators during development** — avoids hitting production Firestore while building
7. **Always use `runTransaction`** for any operation that increments a counter or checks and writes atomically
8. **The `onSnapshot` + Zustand pattern** is the app's real-time backbone — master it early
9. **Firestore Security Rules are your backend** — test them thoroughly with the Rules Playground in Firebase Console
10. **Denormalize data strategically** — embed `orgName`, `displayName`, `avatarUrl` inside documents that display them to avoid extra reads
