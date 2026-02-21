# 04 — Tournament Engine & Bracket Algorithms

## Overview
This is the **core brain** of the application. The bracket generation logic lives in **Firebase Cloud Functions**, ensuring consistency and security. The frontend reads bracket state from Firestore in real-time.

---

## Architecture: Client vs Cloud Function

| Operation | Where | Why |
|---|---|---|
| Read bracket / matches | Firestore (client, real-time) | Real-time updates via `onSnapshot` |
| Generate bracket | Cloud Function `generateBracket` | Trusted server-side computation |
| Advance winner | Cloud Function (Firestore trigger) | Triggered when match document is updated to 'completed' |
| Generate Swiss round | Cloud Function (HTTP trigger) | Called by organizer |
| Calculate standings | Cloud Function (HTTP trigger) | Complex computation, cached in Firestore |

---

## Supported Formats

### 4.1 Single Elimination

**Algorithm (TypeScript — runs in Cloud Function):**
```typescript
function generateSingleElimination(participants: Participant[], options: SEOptions): Match[] {
  const n = participants.length;
  const rounds = Math.ceil(Math.log2(n));
  const totalSlots = Math.pow(2, rounds);
  const byes = totalSlots - n;

  const seeded = seedParticipants(participants, byes, options.seedingMethod);
  const matches: Match[] = [];

  // Round 1 matches
  for (let i = 0; i < totalSlots / 2; i++) {
    const p1 = seeded[i * 2];
    const p2 = seeded[i * 2 + 1];
    matches.push({
      round: 1,
      matchNumber: i + 1,
      participants: [p1, p2].filter(Boolean),
      isBye: !p1 || !p2,
      status: (!p1 || !p2) ? 'bye' : 'pending',
    });
  }

  // Create empty matches for rounds 2+
  for (let r = 2; r <= rounds; r++) {
    const matchCount = totalSlots / Math.pow(2, r);
    for (let i = 0; i < matchCount; i++) {
      matches.push({ round: r, matchNumber: i + 1, participants: [], status: 'pending' });
    }
  }

  // Link winner_to_match_id
  linkWinnerAdvancement(matches);

  return matches;
}
```

**Seeding placement (fold algorithm):**
```
For 8 players seeded 1–8:
Round 1 matchups: [1v8], [4v5], [2v7], [3v6]
Ensures top seeds meet as late as possible.
```

### 4.2 Double Elimination

**Algorithm overview:**
```
1. Generate Winner's Bracket (same as single elimination)
2. Generate Loser's Bracket:
   - LB has (2 × WB_rounds - 1) rounds
   - Odd LB rounds receive dropdowns from WB
   - Even LB rounds are LB-vs-LB matches
3. Set loserToMatchId links from WB → LB
4. Create Grand Finals match
   - Optional "bracket reset" if LB winner wins GF
```

**LB structure for 8 players:**
```
WB R1 losers → LB R1 (4 players → 2 matches)
LB R1 winners → LB R2 (vs WB R2 losers) → 2 matches
LB R2 winners → LB R3 (play each other) → 1 match
LB R3 winner → LB R4 (vs WB Semi loser) → 1 match
LB R4 winner → Grand Finals vs WB Winner
```

### 4.3 Round Robin

**Algorithm (Circle Method):**
```typescript
function generateRoundRobin(participants: Participant[], groups: number): Match[] {
  const groupedParticipants = splitIntoGroups(participants, groups);
  const allMatches: Match[] = [];

  for (const group of groupedParticipants) {
    let n = group.length;
    if (n % 2 !== 0) group.push({ id: 'BYE', displayName: 'BYE' }); // odd → add BYE
    n = group.length;

    for (let round = 0; round < n - 1; round++) {
      for (let i = 0; i < n / 2; i++) {
        const p1 = group[i];
        const p2 = group[n - 1 - i];
        allMatches.push({ round: round + 1, participants: [p1, p2], isBye: p2.id === 'BYE' });
      }
      // Rotate players (keep player[0] fixed)
      group.splice(1, 0, group.pop()!);
    }
  }

  return allMatches;
}
```

**Standings calculation:**
```typescript
interface StandingEntry {
  participantId: string;
  wins: number;
  losses: number;
  draws: number;
  pointsFor: number;
  pointsAgainst: number;
}
// Ranking: Win % → Head-to-Head → Point Differential → Points For
```

### 4.4 Swiss System

**Pairing Algorithm (Dutch/Monrad system):**
```
Round 1: Pair by seed (1v2, 3v4, ...) or randomly
Subsequent rounds:
1. Group players by score (most wins first)
2. Within each score group:
   a. Sort by tiebreaker rating
   b. Split into top half and bottom half
   c. Pair top vs bottom (1st vs (middle+1), etc.)
3. Ensure no rematch — swap if rematch detected
4. If odd number in group, float down to next score group
```

**Tiebreaker systems:**

*Default (MTG/Pokémon style):*
1. Match Points (3 win / 1 draw / 0 loss)
2. Opponents' Match-Win % (OMW%)
3. Game-Win % (GW%)
4. Opponents' Game-Win % (OGW%)

*HCT style:*
1. Match Points
2. OMW%
3. Opponents' OMW%

### 4.5 Free-for-All (FFA)

```
1. Divide N players into groups of M (configurable, e.g. 4-8)
2. Each group plays one match → players scored by placement
3. Advance top X from each group to next round
4. Repeat until finals
```

### 4.6 Ladder

```
1. ELO or Glicko-2 rating system
2. Players can challenge ±N positions above/below
3. Win → swap positions (or ELO adjustment)
4. Track streaks, last played, activity
```

---

## Match State Machine

```
                   ┌──────────┐
                   │ PENDING  │
                   └────┬─────┘
                        │ bracket seeded / both participants assigned
                   ┌────▼─────┐
             ┌─────│  READY   │
             │     └────┬─────┘
  match      │          │ check-in enabled
  check-in   │     ┌────▼─────┐
  disabled   │     │ CHECK_IN │
             │     └────┬─────┘
             │          │ both checked in (or timer expired)
             │     ┌────▼──────────┐
             └────►│ IN_PROGRESS   │
                   └────┬──────────┘
                        │ score reported
                   ┌────▼──────────────┐
                   │ SCORE_REPORTED    │
                   └────┬──────────────┘
                        │ confirmed (or admin override)
                   ┌────▼─────┐
                   │COMPLETED │
                   └──────────┘

Special states: BYE (auto-advance), FORFEIT (opponent DQ'd)
```

---

## Cloud Function: Bracket Generation

```typescript
// functions/src/bracket/generateBracket.ts
import * as functions from 'firebase-functions';
import { db } from '../lib/firebase-admin';
import { generateSingleElimination } from './algorithms/singleElim';

export const generateBracket = functions.https.onCall(async (data, context) => {
  if (!context.auth) throw new functions.https.HttpsError('unauthenticated', 'Must be logged in');

  const { tournamentId, bracketId, seedingMethod } = data;

  // Verify caller is org admin
  const tournamentSnap = await db.doc(`tournaments/${tournamentId}`).get();
  const tournament = tournamentSnap.data()!;

  const isAdmin = await verifyOrgAdmin(tournament.orgId, context.auth.uid);
  if (!isAdmin) throw new functions.https.HttpsError('permission-denied', 'Not an org admin');

  // Fetch all checked-in registrations
  const registrationsSnap = await db
    .collection(`tournaments/${tournamentId}/registrations`)
    .where('status', '==', 'checked_in')
    .get();

  const participants = registrationsSnap.docs.map(doc => doc.data());
  const bracketSnap = await db.doc(`tournaments/${tournamentId}/brackets/${bracketId}`).get();
  const bracket = bracketSnap.data()!;

  // Generate matches based on bracket type
  let matches: Match[] = [];
  switch (bracket.type) {
    case 'single_elimination':
      matches = generateSingleElimination(participants, { seedingMethod });
      break;
    // ... other types
  }

  // Batch write all matches to Firestore
  const batch = db.batch();
  for (const match of matches) {
    const matchRef = db
      .collection(`tournaments/${tournamentId}/brackets/${bracketId}/matches`)
      .doc();
    batch.set(matchRef, { ...match, id: matchRef.id, createdAt: new Date() });
  }

  // Update bracket status → 'seeded'
  batch.update(db.doc(`tournaments/${tournamentId}/brackets/${bracketId}`), {
    status: 'seeded',
  });

  await batch.commit();
  return { success: true, matchCount: matches.length };
});
```

---

## Cloud Function: Advance Winner (Firestore Trigger)

```typescript
// functions/src/bracket/onMatchComplete.ts
export const onMatchComplete = functions.firestore
  .document('tournaments/{tournamentId}/brackets/{bracketId}/matches/{matchId}')
  .onUpdate(async (change, context) => {
    const before = change.before.data();
    const after = change.after.data();

    // Only act when status changes to 'completed'
    if (before.status === after.status || after.status !== 'completed') return;

    const { tournamentId, bracketId, matchId } = context.params;

    // Advance winner to next match
    if (after.winnerToMatchId) {
      const nextMatchRef = db.doc(
        `tournaments/${tournamentId}/brackets/${bracketId}/matches/${after.winnerToMatchId}`
      );
      // Determine which slot (0 or 1) to fill in the next match
      const slot = await determineSlot(nextMatchRef, matchId);

      await nextMatchRef.update({
        [`participants.${slot}`]: getWinnerParticipant(after),
        status: isNextMatchReady(after.winnerToMatchId) ? 'ready' : 'pending',
      });
    }

    // Award XP
    await awardXP(getWinnerUserId(after), 'match_win', 25);
    await awardXP(getLoserUserId(after), 'match_played', 10);

    // Check if tournament is complete
    await checkTournamentCompletion(tournamentId, bracketId);
  });
```

---

## Implementation Steps

1. Create `functions/src/bracket/` package as isolated, testable module
2. Implement single elimination first (simplest)
3. Add unit tests for each bracket type
4. Implement double elimination
5. Implement round robin with group support
6. Implement Swiss with both tiebreaker systems
7. Wire Cloud Functions for generation + auto-advancement
8. Build real-time frontend subscribing to `onSnapshot` on matches
9. Test full flow: seed → play → advance → complete
