# 05 — Registration & Check-in System

## Overview
Handles the complete flow: tournament discovery → registration → check-in → bracket placement. Registration data is stored in `tournaments/{tournamentId}/registrations/{userId}`.

---

## 5.1 Tournament Registration

### Registration Flow
```
Player finds tournament → Clicks "Join"
  → Registration form appears
  → Enters in-game name + custom fields
  → Selects team (if team tournament) or registers as free agent
  → Submits → Firestore document created
  → Status: 'registered' → registrantCount incremented
```

### Registration Types

**Solo Registration:**
1. Player fills registration form
2. Firestore document created at `tournaments/{id}/registrations/{userId}`
3. Tournament `registrantCount` incremented (via Cloud Function trigger)

**Team Registration:**
1. Team captain registers the team
2. Validates team meets `teamSizeMin` and `teamSizeMax`
3. Creates registration linked to `teamId`

**Free Agent Registration:**
1. Player registers with `isFreeAgent: true` in a team tournament
2. Organizer can draft free agents into teams before bracket start

### Registration in Firestore (Client SDK)

```typescript
// src/lib/tournaments.ts
import { doc, setDoc, runTransaction, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';

export async function registerForTournament(
  tournamentId: string,
  userId: string,
  data: RegistrationData
) {
  await runTransaction(db, async (transaction) => {
    const tournamentRef = doc(db, 'tournaments', tournamentId);
    const registrationRef = doc(db, 'tournaments', tournamentId, 'registrations', userId);
    const tournament = (await transaction.get(tournamentRef)).data()!;

    // Validations
    if (tournament.status !== 'registration_open') throw new Error('Registration not open');
    if (tournament.maxParticipants && tournament.registrantCount >= tournament.maxParticipants) {
      throw new Error('Tournament is full');
    }

    const alreadyRegistered = (await transaction.get(registrationRef)).exists();
    if (alreadyRegistered) throw new Error('Already registered');

    // Write registration document
    transaction.set(registrationRef, {
      userId,
      displayName: data.displayName,
      avatarUrl: data.avatarUrl ?? null,
      country: data.country ?? null,
      teamId: data.teamId ?? null,
      inGameName: data.inGameName ?? null,
      customFields: data.customFields ?? {},
      status: 'registered',
      isFreeAgent: data.isFreeAgent ?? false,
      registeredAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Increment count
    transaction.update(tournamentRef, {
      registrantCount: tournament.registrantCount + 1,
    });
  });
}

export async function withdrawFromTournament(tournamentId: string, userId: string) {
  await runTransaction(db, async (transaction) => {
    const tournamentRef = doc(db, 'tournaments', tournamentId);
    const registrationRef = doc(db, 'tournaments', tournamentId, 'registrations', userId);

    const registration = await transaction.get(registrationRef);
    if (!registration.exists()) throw new Error('Not registered');

    const tournament = (await transaction.get(tournamentRef)).data()!;

    transaction.delete(registrationRef);
    transaction.update(tournamentRef, {
      registrantCount: Math.max(0, tournament.registrantCount - 1),
    });
  });
}
```

### Custom Registration Fields

Organizers create custom fields in `tournaments/{id}/customFields/{fieldId}`:

| Property | Description |
|---|---|
| `fieldName` | Label shown to the player (e.g. "Discord Username") |
| `fieldType` | `text`, `select`, `checkbox` |
| `options` | For `select`: `["NA", "EU", "OCE"]` |
| `isRequired` | If `true`, must be filled to complete registration |
| `isPrivate` | Only organizers can see (e.g. email for prize distribution) |

---

## 5.2 Check-in System

### Tournament-Level Check-in

**How it works:**
1. Organizer enables check-in with a window (e.g. 30 min before start)
2. A **Cloud Function (`scheduledCheckInOpen`)** triggers at `startDate - checkinStartMinutes`
3. Tournament status updates to `'check_in'`
4. Players see a "Check In" button on the tournament page
5. At tournament start, only `checked_in` players are seeded into the bracket

**Cloud Function (Scheduled):**
```typescript
// functions/src/scheduled/checkInTimer.ts
import * as functions from 'firebase-functions';
import { db } from '../lib/firebase-admin';

// Runs every minute to check for tournaments that need check-in opened
export const checkCheckInSchedule = functions.pubsub
  .schedule('every 1 minutes')
  .onRun(async () => {
    const now = new Date();
    const checkInThreshold = new Date(now.getTime() + 30 * 60 * 1000); // 30 min window

    const tournamentsSnap = await db
      .collection('tournaments')
      .where('status', '==', 'registration_closed')
      .where('checkinEnabled', '==', true)
      .where('startDate', '<=', checkInThreshold)
      .get();

    for (const doc of tournamentsSnap.docs) {
      const t = doc.data();
      const checkInOpensAt = t.startDate.toDate().getTime() - t.checkinStartMinutes * 60 * 1000;
      if (now.getTime() >= checkInOpensAt) {
        await doc.ref.update({ status: 'check_in' });
        await notifyAllRegistrants(doc.id, 'checkin_reminder');
      }
    }
  });
```

**Player checks in (Client SDK):**
```typescript
import { doc, updateDoc, serverTimestamp, runTransaction } from 'firebase/firestore';

export async function checkInToTournament(tournamentId: string, userId: string) {
  await runTransaction(db, async (transaction) => {
    const tournamentRef = doc(db, 'tournaments', tournamentId);
    const registrationRef = doc(db, 'tournaments', tournamentId, 'registrations', userId);

    const tournament = (await transaction.get(tournamentRef)).data()!;
    if (tournament.status !== 'check_in') throw new Error('Check-in not open');

    const registration = (await transaction.get(registrationRef)).data()!;
    if (!registration) throw new Error('Not registered');
    if (registration.status === 'checked_in') throw new Error('Already checked in');

    transaction.update(registrationRef, {
      status: 'checked_in',
      checkedInAt: serverTimestamp(),
    });

    transaction.update(tournamentRef, {
      checkedInCount: tournament.checkedInCount + 1,
    });
  });
}
```

### Match-Level Check-in

**How it works:**
1. When a match becomes `'ready'`, both participants receive a notification
2. Each player must click "Check In" on the match page
3. A **Cloud Function trigger** monitors match updates and starts a countdown timer
4. If timer expires and a player hasn't checked in → auto-forfeit

**Match Check-in (Client SDK):**
```typescript
export async function checkInToMatch(
  tournamentId: string,
  bracketId: string,
  matchId: string,
  userId: string,
  slot: 0 | 1
) {
  const matchRef = doc(db, `tournaments/${tournamentId}/brackets/${bracketId}/matches/${matchId}`);

  await runTransaction(db, async (transaction) => {
    const match = (await transaction.get(matchRef)).data()!;
    if (match.status !== 'check_in') throw new Error('Check-in not open for this match');

    // Update the participant's check-in status
    const updatedParticipants = [...match.participants];
    updatedParticipants[slot] = {
      ...updatedParticipants[slot],
      isCheckedIn: true,
      checkedInAt: new Date(),
    };

    const allCheckedIn = updatedParticipants.every(p => p.isCheckedIn);

    transaction.update(matchRef, {
      participants: updatedParticipants,
      status: allCheckedIn ? 'in_progress' : 'check_in',
      ...(allCheckedIn && { startedAt: serverTimestamp() }),
    });
  });
}
```

**Auto-forfeit Cloud Function (triggered when match→status becomes 'check_in'):**
```typescript
export const onMatchCheckInStarted = functions.firestore
  .document('tournaments/{tId}/brackets/{bId}/matches/{mId}')
  .onUpdate(async (change, context) => {
    const before = change.before.data();
    const after = change.after.data();

    if (before.status === after.status || after.status !== 'check_in') return;

    const timer = after.matchCheckinTimer ?? 10; // minutes

    // Schedule forfeit check (via Cloud Tasks or a scheduled check)
    await scheduleMatchForfeitCheck({
      ...context.params,
      delayMinutes: timer,
    });
  });
```

---

## 5.3 Firestore Queries

**List participants for a tournament:**
```typescript
import { collection, query, orderBy, getDocs } from 'firebase/firestore';

const participantsQuery = query(
  collection(db, 'tournaments', tournamentId, 'registrations'),
  orderBy('registeredAt', 'asc')
);
```

**Real-time registration count:**
```typescript
import { doc, onSnapshot } from 'firebase/firestore';

onSnapshot(doc(db, 'tournaments', tournamentId), (snap) => {
  const { registrantCount, checkedInCount } = snap.data()!;
  // Update UI
});
```
