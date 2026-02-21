# 08 — Organizer Dashboard & Analytics

## Overview
The organizer dashboard is the control center within the app. It is a protected section of the SPA (Single Page Application) available only to org owners and admins, rendered as protected routes under `/dashboard`.

---

## 8.1 Dashboard Pages

### Organization Dashboard (Home) — `/dashboard`
```
┌──────────────────────────────────────────────────────────┐
│  Sidebar        │  Organization Overview                  │
│                 │                                          │
│  📊 Overview    │  Welcome, [Org Name]!                   │
│  🏆 Tournaments │                                          │
│  👥 Members     │  ┌─────────┐ ┌─────────┐ ┌─────────┐  │
│  ⚙️ Settings    │  │Active   │ │Followers│ │Total    │   │
│                 │  │Players  │ │  1,234  │ │Events   │   │
│                 │  │   456   │ │         │ │   89    │   │
│                 │  └─────────┘ └─────────┘ └─────────┘   │
│                 │                                          │
│                 │  Upcoming Tournaments                    │
│                 │  [ List of upcoming tournaments ]        │
└──────────────────────────────────────────────────────────┘
```

Firestore query to fetch the org's upcoming tournaments:
```typescript
const upcomingQuery = query(
  collection(db, 'tournaments'),
  where('orgId', '==', orgId),
  where('startDate', '>=', Timestamp.now()),
  orderBy('startDate', 'asc'),
  limit(10)
);
```

---

## 8.2 Tournament Creation Wizard

A multi-step form managed via **React state** (or a dedicated `tournamentStore` with Zustand for draft persistence).

### Step 1: Basic Info
- Tournament name
- Game (select from Firestore `games/` collection)
- Description (textarea with markdown preview)
- Banner image upload (to Firebase Storage)
- Start date & time (with timezone picker using `date-fns-tz`)
- End date & time (optional)

### Step 2: Format & Rules
- Bracket type: Single / Double / Round Robin / Swiss / FFA / Ladder
- Best of: 1, 3, 5, 7
- Team size: Solo (1) or Team (2-10)
- Max participants
- Seeding method: Manual / Random / By Registration / By Points
- Rules (textarea)
- Third place match (for elimination)

### Step 3: Registration Settings
- Registration open/close dates
- Region lock (select allowed countries)
- Platform (PC / Console / Mobile / Cross-platform)
- Entry fee (optional)
- Custom registration fields (add / remove / reorder)
- Free agent option (for team tournaments)

### Step 4: Check-in & Scoring
- Enable tournament check-in? → Set window (15/30/60 min)
- Enable match check-in? → Set timer (5/10/15/20 min)
- Score reporting: Players / Admins / Both
- Require score screenshots?
- Enable score confirmation?

### Step 5: Extras
- Prize pool & description
- Schedule info
- Contact info
- Stream URL (Twitch/YouTube)
- Show country flags?
- Public or private?

### Step 6: Review & Publish
- Summary of all settings
- [Save as Draft] [Publish]

### Tournament Creation (Firestore)

```typescript
// src/lib/tournaments.ts
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';

export async function createTournament(orgId: string, data: TournamentFormData): Promise<string> {
  const orgDoc = await getDoc(doc(db, 'organizations', orgId));
  const org = orgDoc.data()!;

  const gameDoc = await getDoc(doc(db, 'games', data.gameId));
  const game = gameDoc.data()!;

  const tournamentRef = await addDoc(collection(db, 'tournaments'), {
    orgId,
    orgName: org.name,           // Denormalized
    orgLogoUrl: org.logoUrl ?? null,

    gameId: data.gameId,
    gameName: game.name,         // Denormalized
    gameIconUrl: game.iconUrl ?? null,

    name: data.name,
    slug: createSlug(data.name),
    status: data.publish ? 'registration_open' : 'draft',

    startDate: Timestamp.fromDate(new Date(data.startDate)),
    checkinEnabled: data.checkinEnabled,
    checkinStartMinutes: data.checkinStartMinutes,
    // ...all other fields

    registrantCount: 0,
    checkedInCount: 0,
    viewCount: 0,
    isFeatured: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return tournamentRef.id;
}
```

---

## 8.3 Participant Management

### Participant List View — `/dashboard/tournaments/:id/participants`
```
┌────────────────────────────────────────────────────────┐
│  Participants (48/64)        [Export CSV] [+ Add Manual]│
│  🔍 Search...                                          │
├────────────────────────────────────────────────────────┤
│  #  │ Name        │ In-Game   │ Status      │ Actions │
│  1  │ PlayerOne   │ P1#1234   │ ✅ Checked  │ [···]  │
│  2  │ PlayerTwo   │ P2#5678   │ ⏳ Registered│ [···] │
│  3  │ PlayerThree │ P3#9012   │ ❌ No-show   │ [···] │
└────────────────────────────────────────────────────────┘
```

Firestore query for participant list (real-time):
```typescript
const participantsQuery = query(
  collection(db, 'tournaments', tournamentId, 'registrations'),
  orderBy('seed', 'asc')         // or orderBy('registeredAt')
);

onSnapshot(participantsQuery, (snap) => {
  const participants = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  setParticipants(participants);
});
```

### Admin Actions on Participants
- **Manual check-in:** Update `status: 'checked_in'` in registration document
- **Remove player:** Delete the registration document, decrement `registrantCount`
- **Disqualify:** Set `status: 'disqualified'` in registration + all their future matches → `forfeit`
- **Edit in-game name:** Update `inGameName` on registration document
- **Export CSV:** Build CSV string from participant array, trigger browser download

---

## 8.4 Bracket Management (Admin View)

### Admin Controls
- **Seed bracket:** Call Cloud Function `generateBracket` with seeding options
- **Start bracket:** Update bracket `status: 'in_progress'`
- **Reset match:** Update match back to `status: 'pending'`, clear scores
- **Swap players:** Rewrite `participants` array in two match documents
- **Report scores:** Call `reportMatchScore` on behalf of player
- **Generate next round (Swiss):** Call Cloud Function `generateSwissRound`

### Seeding Interface (UI)

```typescript
// src/pages/dashboard/BracketSeedPage.tsx
// Uses @dnd-kit/core for drag-and-drop reordering
import { DndContext, closestCenter } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';

// Players list is reorderable — final order = seed order
// "Random" and "By Registration" buttons call Cloud Function
```

---

## 8.5 Activity Feed

A real-time log of all tournament actions, stored in the `activityLog` subcollection:

```typescript
// Real-time activity feed
const activityQuery = query(
  collection(db, 'tournaments', tournamentId, 'activityLog'),
  orderBy('createdAt', 'desc'),
  limit(50)
);

onSnapshot(activityQuery, (snap) => {
  setActivity(snap.docs.map(d => d.data()));
});
```

Entries are written by Cloud Functions on key events:
- `player_registered` → on registration document creation
- `bracket_seeded` → on bracket status update to `seeded`
- `match_completed` → on match status update to `completed`
- `dispute_opened` → on dispute document creation
- `settings_changed` → on tournament document update

---

## 8.6 Analytics

**Analytics are computed from Firestore data and optionally cached.** For live analytics, use real-time queries with aggregations.

| Metric | Firestore Source |
|---|---|
| Registrations over time | `activityLog` filtered by `action: 'player_registered'` |
| Fill rate | `registrantCount / maxParticipants` on tournament doc |
| Check-in rate | `checkedInCount / registrantCount` on tournament doc |
| Regional breakdown | Aggregate `country` from registrations |
| Dispute rate | Count `disputes` where `tournamentId` matches |

> **Tip:** For heavier analytics, export data to Firebase's BigQuery integration or use client-side aggregation for smaller tournaments.

---

## 8.7 Broadcast Email

Org admins can send a message to all registered participants. This is handled by a Cloud Function:

```typescript
export const broadcastEmail = functions.https.onCall(async (data, context) => {
  const { tournamentId, subject, body, targetStatuses } = data;

  const registrationsSnap = await db
    .collection(`tournaments/${tournamentId}/registrations`)
    .where('status', 'in', targetStatuses ?? ['registered', 'checked_in'])
    .get();

  const emails = registrationsSnap.docs.map(d => d.data().email);
  await sendBulkEmail(emails, subject, body);
});
```

Email sending uses **Firebase Extensions** (e.g. "Trigger Email from Firestore") or a direct **SendGrid / Resend** API call inside the Cloud Function.
