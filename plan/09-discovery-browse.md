# 09 — Tournament Discovery & Browse Pages

## Overview
The discovery system allows players to find, filter, and join tournaments. This is the main entry point for players visiting the SPA. All data comes from Firestore queries.

---

## 9.1 Homepage — `/`

### Layout
```
┌──────────────────────────────────────────────────────────┐
│  Navbar: Logo │ Browse │ Create │ [Login] [Sign Up]      │
├──────────────────────────────────────────────────────────┤
│                                                           │
│  ┌─────────────────────────────────────────────────┐     │
│  │            HERO SECTION                          │     │
│  │   "Create. Compete. Conquer."                    │     │
│  │   [Create Tournament]  [Browse Tournaments]      │     │
│  └─────────────────────────────────────────────────┘     │
│                                                           │
│  🔥 Featured Tournaments  (horizontal scroll)            │
│  ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐                    │
│  │Card 1│ │Card 2│ │Card 3│ │Card 4│                     │
│  └──────┘ └──────┘ └──────┘ └──────┘                     │
│                                                           │
│  🎮 Browse by Game                                        │
│  [League of Legends] [Valorant] [Apex] [CS2] [Fortnite] │
│                                                           │
│  📅 Upcoming Tournaments                                  │
│  ┌──────┐ ┌──────┐ ┌──────┐                             │
│  │Card  │ │Card  │ │Card  │  [View All →]               │
│  └──────┘ └──────┘ └──────┘                              │
│                                                           │
│  🏢 Popular Organizations                                 │
│  ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐                    │
│  └──────┘ └──────┘ └──────┘ └──────┘                     │
│                                                           │
│  Footer: About │ Contact │ Terms │ Privacy │ Social       │
└──────────────────────────────────────────────────────────┘
```

### Firestore Queries for Homepage

```typescript
// src/hooks/useHomepageData.ts
import { collection, query, where, orderBy, limit, getDocs, Timestamp } from 'firebase/firestore';

// Featured tournaments (organizer-flagged)
const featuredQuery = query(
  collection(db, 'tournaments'),
  where('isPublic', '==', true),
  where('isFeatured', '==', true),
  where('status', 'in', ['registration_open', 'in_progress']),
  orderBy('startDate', 'asc'),
  limit(6)
);

// Upcoming tournaments (next 7 days)
const now = Timestamp.now();
const nextWeek = Timestamp.fromMillis(Date.now() + 7 * 24 * 60 * 60 * 1000);

const upcomingQuery = query(
  collection(db, 'tournaments'),
  where('isPublic', '==', true),
  where('status', '==', 'registration_open'),
  where('startDate', '>=', now),
  where('startDate', '<=', nextWeek),
  orderBy('startDate', 'asc'),
  limit(6)
);

// All games
const gamesQuery = query(
  collection(db, 'games'),
  where('isActive', '==', true)
);
```

---

## 9.2 Browse / Search Page — `/browse`

### Layout
```
┌──────────────────────────────────────────────────────────┐
│  Browse Tournaments                                       │
│  ┌────────────────────────────────────────────────┐      │
│  │ 🔍 Search tournaments...                       │      │
│  └────────────────────────────────────────────────┘      │
│                                                           │
│  Filters:                                                 │
│  [Game ▼] [Region ▼] [Format ▼] [Status ▼] [Sort ▼]    │
│                                                           │
│  Showing 45 tournaments                                   │
│                                                           │
│  ┌─────────────────────────────────────────────────┐     │
│  │  [Banner]    Tournament Name      Game Icon      │     │
│  │  by Org Name                      status badge   │     │
│  │  📅 Feb 15  ⏰ 7:00 PM  🎮 PC                  │     │
│  │  👥 32/64   🏆 Single Elim   💰 $500           │     │
│  │                                        [Join →]  │     │
│  └─────────────────────────────────────────────────┘     │
│  [Load More] (cursor-based pagination)                    │
└──────────────────────────────────────────────────────────┘
```

### Filter Options

| Filter | Options |
|---|---|
| **Game** | Dropdown from `games/` collection |
| **Format** | Single Elim, Double Elim, Round Robin, Swiss, FFA |
| **Status** | Registration Open, In Progress, Upcoming |
| **Region** | NA, EU, Asia, OCE, SA, MENA, Global |
| **Sort** | Upcoming (soonest first), Most Players, Prize Pool |

### Firestore Search Implementation

> **Note:** Firestore does not support full-text search. Use **Algolia** (via Firebase Extension) or **client-side filtering on small datasets**. For MVP, use multi-condition Firestore queries.

```typescript
// src/hooks/useBrowseTournaments.ts
import { query, where, orderBy, limit, startAfter, getDocs } from 'firebase/firestore';

interface BrowseFilters {
  gameId?: string;
  status?: string[];
  region?: string;
  sortBy?: 'startDate' | 'registrantCount' | 'prizePool';
}

export async function browseTournaments(
  filters: BrowseFilters,
  lastDoc?: DocumentSnapshot
) {
  let q = query(
    collection(db, 'tournaments'),
    where('isPublic', '==', true),
  );

  if (filters.gameId) q = query(q, where('gameId', '==', filters.gameId));
  if (filters.status) q = query(q, where('status', 'in', filters.status));
  if (filters.region) q = query(q, where('region', '==', filters.region));

  q = query(q, orderBy(filters.sortBy ?? 'startDate', 'asc'), limit(20));
  if (lastDoc) q = query(q, startAfter(lastDoc));

  const snap = await getDocs(q);
  return {
    tournaments: snap.docs.map(d => ({ id: d.id, ...d.data() })),
    lastDoc: snap.docs[snap.docs.length - 1] ?? null,
  };
}
```

---

## 9.3 Tournament Detail Page — `/tournament/:id`

### Layout Tabs
```
┌──────────────────────────────────────────────────────────┐
│  [Tournament Banner - full width]                         │
│                                                           │
│  Tournament Name                [Join] [Follow]           │
│  by Organization Name                                     │
│  🎮 Valorant  📅 Feb 15  👥 48/64  🏆 Single Elim       │
│                                                           │
│  [Overview] [Participants] [Brackets] [Rules] [Prizes]   │
│  [Schedule] [Stream] [Contact]                            │
├──────────────────────────────────────────────────────────┤
│  Tab Content (real-time via onSnapshot)                   │
└──────────────────────────────────────────────────────────┘
```

### Tab Implementation

Each tab fetches its own data from Firestore, triggered by the active tab:

```typescript
// src/pages/tournament/TournamentDetailPage.tsx
import { doc, onSnapshot, collection, query, orderBy } from 'firebase/firestore';

// Tournament doc (real-time: status, count)
useEffect(() => {
  const unsubscribe = onSnapshot(doc(db, 'tournaments', tournamentId), (snap) => {
    setTournament({ id: snap.id, ...snap.data() });
  });
  return () => unsubscribe();
}, [tournamentId]);

// Participants tab (real-time)
useEffect(() => {
  if (activeTab !== 'participants') return;
  const q = query(
    collection(db, 'tournaments', tournamentId, 'registrations'),
    orderBy('registeredAt', 'asc')
  );
  const unsubscribe = onSnapshot(q, (snap) => {
    setParticipants(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  });
  return () => unsubscribe();
}, [activeTab, tournamentId]);

// Brackets tab (real-time)
useEffect(() => {
  if (activeTab !== 'brackets') return;
  const q = query(collection(db, 'tournaments', tournamentId, 'brackets'));
  const unsubscribe = onSnapshot(q, (snap) => {
    setBrackets(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  });
  return () => unsubscribe();
}, [activeTab, tournamentId]);
```

### Bracket Tab: Live Bracket Visualization
- Matches are fetched as a real-time `onSnapshot` on the matches subcollection
- No WebSocket server needed — Firestore provides built-in real-time sync
- Click a match card → expand detail panel with scores and chat

---

## 9.4 Organization Page — `/org/:slug`

```
┌──────────────────────────────────────────────────────────┐
│  [Org Banner]                                             │
│  Logo  Organization Name ✓                                │
│  Description text...                                       │
│  🌐 website.com  🐦 @twitter  💬 Discord                 │
│  👥 1,234 followers  🏆 89 tournaments                    │
│  [Follow]                                                 │
│                                                           │
│  [Upcoming] [Past] [About]                                │
├──────────────────────────────────────────────────────────┤
│  (Tournament card list)                                   │
└──────────────────────────────────────────────────────────┘
```

Firestore query to get org by slug:
```typescript
// Orgs don't use slug as doc ID, so query by field
const orgQuery = query(
  collection(db, 'organizations'),
  where('slug', '==', slug),
  limit(1)
);
const snap = await getDocs(orgQuery);
const org = snap.docs[0];
```

### Follow / Unfollow Organization

```typescript
// Store follower in a sub-collection to allow efficient follow/unfollow
export async function followOrg(orgId: string, userId: string) {
  const followerRef = doc(db, 'organizations', orgId, 'followers', userId);
  await runTransaction(db, async (transaction) => {
    const existing = await transaction.get(followerRef);
    if (existing.exists()) return; // already following

    transaction.set(followerRef, { userId, followedAt: serverTimestamp() });
    transaction.update(doc(db, 'organizations', orgId), {
      followerCount: increment(1),
    });
  });
}
```

---

## 9.5 Routing Summary

| Route | Component | Access |
|---|---|---|
| `/` | `HomePage` | Public |
| `/browse` | `BrowsePage` | Public |
| `/tournament/:id` | `TournamentDetailPage` | Public |
| `/tournament/:id/register` | `RegisterModal` | Auth required |
| `/org/:slug` | `OrganizationPage` | Public |
| `/profile/:userId` | `UserProfilePage` | Public |
| `/dashboard` | `DashboardHome` | Org admin only |
| `/dashboard/tournaments/new` | `TournamentWizard` | Org admin only |
| `/dashboard/tournaments/:id` | `TournamentManagePage` | Org admin only |
| `/login` | `LoginPage` | Guest only |
| `/register` | `RegisterPage` | Guest only |
