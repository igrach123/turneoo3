# 06 — Match Management, Scoring & Dispute Resolution

## Overview
Handles the full lifecycle of a match: `ready` → `check_in` → `in_progress` → `score_reported` → `completed`. Score data is written to Firestore by the client and validated/processed by Cloud Functions.

---

## 6.1 Score Reporting

### Three Reporting Modes (set per tournament)

| Mode | Description |
|---|---|
| `players` | Either player reports; opponent confirms |
| `admins` | Only org admins can report |
| `both` | Players or admins can report |

### Reporting a Score (Client SDK)

```typescript
// src/lib/matches.ts
import { doc, updateDoc, arrayUnion, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';

export async function reportMatchScore(
  tournamentId: string,
  bracketId: string,
  matchId: string,
  reporterId: string,
  gameScores: { gameNumber: number; score0: number; score1: number; screenshotUrl?: string }[]
) {
  const matchRef = doc(db, `tournaments/${tournamentId}/brackets/${bracketId}/matches/${matchId}`);

  const games = gameScores.map(g => ({
    ...g,
    winnerSlot: g.score0 > g.score1 ? 0 : 1,
    reportedBy: reporterId,
    status: 'reported',
  }));

  await updateDoc(matchRef, {
    games,
    status: 'score_reported',
    updatedAt: serverTimestamp(),
  });
}
```

### Score Confirmation (Client SDK)

```typescript
export async function confirmMatchScore(
  tournamentId: string,
  bracketId: string,
  matchId: string,
  userId: string,
  confirmed: boolean
) {
  const matchRef = doc(db, `tournaments/${tournamentId}/brackets/${bracketId}/matches/${matchId}`);

  if (confirmed) {
    // Trigger Cloud Function to complete the match
    const completeMatch = httpsCallable(functions, 'completeMatch');
    await completeMatch({ tournamentId, bracketId, matchId });
  } else {
    // Open a dispute
    await createDispute({ tournamentId, bracketId, matchId, reportedBy: userId, reason: 'Score disagreement' });
    await updateDoc(matchRef, { status: 'in_progress' }); // revert to allow re-reporting
  }
}
```

### Cloud Function: Complete Match

```typescript
// functions/src/matches/completeMatch.ts
export const completeMatch = functions.https.onCall(async (data, context) => {
  if (!context.auth) throw new functions.https.HttpsError('unauthenticated', '');

  const { tournamentId, bracketId, matchId } = data;
  const matchRef = db.doc(`tournaments/${tournamentId}/brackets/${bracketId}/matches/${matchId}`);
  const matchSnap = await matchRef.get();
  const match = matchSnap.data()!;

  // Calculate overall winner
  const slot0Wins = match.games.filter((g: any) => g.winnerSlot === 0).length;
  const slot1Wins = match.games.filter((g: any) => g.winnerSlot === 1).length;
  const winnerSlot = slot0Wins > slot1Wins ? 0 : 1;
  const winner = match.participants[winnerSlot];

  const batch = db.batch();

  // Update match as completed
  batch.update(matchRef, {
    status: 'completed',
    winnerId: winner.userId ?? winner.teamId,
    completedAt: new Date(),
    updatedAt: new Date(),
  });

  // Advance winner (if there is a next match)
  if (match.winnerToMatchId) {
    const nextMatchRef = db.doc(
      `tournaments/${tournamentId}/brackets/${bracketId}/matches/${match.winnerToMatchId}`
    );
    const slot = await determineNextSlot(nextMatchRef);
    batch.update(nextMatchRef, {
      [`participants.${slot}`]: winner,
      status: 'pending',
    });
    await checkIfMatchReady(nextMatchRef, batch);
  }

  // Loser bracket advancement (double elimination)
  if (match.loserToMatchId) {
    const loser = match.participants[winnerSlot === 0 ? 1 : 0];
    const loserMatchRef = db.doc(
      `tournaments/${tournamentId}/brackets/${bracketId}/matches/${match.loserToMatchId}`
    );
    const slot = await determineNextSlot(loserMatchRef);
    batch.update(loserMatchRef, { [`participants.${slot}`]: loser });
  }

  await batch.commit();

  // Award XP (via a separate trigger or here)
  await awardXP(winner.userId, 'match_win', 25);
  const loser = match.participants[winnerSlot === 0 ? 1 : 0];
  await awardXP(loser.userId, 'match_played', 10);

  return { success: true };
});
```

---

## 6.2 Screenshot Upload

If `requireScoreScreenshot = true`, players must upload a screenshot per game:

```typescript
// src/lib/storage.ts
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from './firebase';

export async function uploadMatchScreenshot(
  tournamentId: string,
  matchId: string,
  gameNumber: number,
  file: File
): Promise<string> {
  const path = `matches/${tournamentId}/${matchId}/game-${gameNumber}-${Date.now()}`;
  const storageRef = ref(storage, path);
  await uploadBytes(storageRef, file);
  return getDownloadURL(storageRef);
}
```

The returned URL is included in the `gameScores` array when calling `reportMatchScore`.

---

## 6.3 Dispute Resolution System

### Dispute Flow
```
Player reports issue → Dispute document created in 'disputes/' collection
  → Org admins notified
  → Admin assigns themselves (updates 'assignedTo')
  → Private chat opens between admin + both players
  → Admin reviews evidence (screenshots, chat logs)
  → Admin resolves: adjust scores, DQ, rematch, or dismiss
```

### Creating a Dispute (Client SDK)

```typescript
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';

export async function createDispute(data: {
  tournamentId: string;
  bracketId: string;
  matchId: string;
  reportedBy: string;
  reason: string;
  evidenceUrls?: string[];
}) {
  const disputeRef = await addDoc(collection(db, 'disputes'), {
    ...data,
    evidenceUrls: data.evidenceUrls ?? [],
    status: 'open',
    createdAt: serverTimestamp(),
  });

  // Notify org admins via Cloud Function trigger on 'disputes' collection
  return disputeRef.id;
}
```

### Cloud Function Trigger: Notify Admins on New Dispute

```typescript
// functions/src/disputes/onDisputeCreated.ts
export const onDisputeCreated = functions.firestore
  .document('disputes/{disputeId}')
  .onCreate(async (snap) => {
    const dispute = snap.data();

    // Pause the match
    const matchRef = db.doc(
      `tournaments/${dispute.tournamentId}/brackets/${dispute.bracketId}/matches/${dispute.matchId}`
    );
    await matchRef.update({ status: 'score_reported' }); // hold it here

    // Get org admins and notify them
    const tournamentSnap = await db.doc(`tournaments/${dispute.tournamentId}`).get();
    const orgId = tournamentSnap.data()!.orgId;

    const membersSnap = await db
      .collection(`organizations/${orgId}/members`)
      .where('role', 'in', ['owner', 'admin'])
      .get();

    const notifPromises = membersSnap.docs.map(memberDoc =>
      sendNotification(memberDoc.id, {
        type: 'dispute_opened',
        title: 'Match dispute reported',
        link: `/dashboard/tournaments/${dispute.tournamentId}/disputes`,
      })
    );
    await Promise.all(notifPromises);
  });
```

### Resolving a Dispute (Cloud Function — called by admin)

```typescript
export const resolveDispute = functions.https.onCall(async (data, context) => {
  if (!context.auth) throw new functions.https.HttpsError('unauthenticated', '');

  const { disputeId, action, scores, disqualifyUserId, notes } = data;
  const disputeSnap = await db.doc(`disputes/${disputeId}`).get();
  const dispute = disputeSnap.data()!;

  switch (action) {
    case 'adjust_score':
      await reportAndCompleteMatch(dispute.tournamentId, dispute.bracketId, dispute.matchId, scores);
      break;
    case 'disqualify':
      await disqualifyPlayer(dispute, disqualifyUserId);
      break;
    case 'rematch':
      await resetMatch(dispute.tournamentId, dispute.bracketId, dispute.matchId);
      break;
    case 'dismiss':
      // No match action — just resolve dispute
      break;
  }

  await db.doc(`disputes/${disputeId}`).update({
    status: 'resolved',
    assignedTo: context.auth.uid,
    resolution: notes,
    resolvedAt: new Date(),
  });

  // Notify both players
  await notifyMatchPlayers(dispute.matchId, {
    type: 'dispute_resolved',
    title: 'Your match dispute has been resolved',
    link: `/tournament/${dispute.tournamentId}`,
  });
});
```

### Dispute Dashboard UI (Organizer)

| Column | Data |
|---|---|
| Match | "Round 2, Match 3" |
| Reported By | Username + avatar |
| Bracket | Bracket name |
| Time Elapsed | "15 min ago" |
| Status | Open / In Progress / Resolved |
| Assigned To | Admin name or "Unassigned" |

Query to fetch open disputes for a tournament:
```typescript
const disputesQuery = query(
  collection(db, 'disputes'),
  where('tournamentId', '==', tournamentId),
  where('status', 'in', ['open', 'in_progress']),
  orderBy('createdAt', 'desc')
);
```
