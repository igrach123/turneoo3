# 07 — User Profiles, XP System, Teams & Free Agents

## Overview
User profiles are the identity layer — showing stats, XP, teams, and tournament history. All data lives in Firestore with real-time listeners.

---

## 7.1 User Profiles

### Profile Page Layout
```
┌──────────────────────────────────────────────────┐
│  [Banner Image - full width]                      │
│  ┌────────┐                                       │
│  │ Avatar │  Display Name          Level 12       │
│  │  img   │  @username              ████░ 2450 XP │
│  └────────┘  🇺🇸 United States                    │
│                                                    │
│  Bio text here...                                  │
│                                                    │
│  [Tournaments]  [Teams]  [Stats]                  │
├──────────────────────────────────────────────────┤
│  Tab Content Area                                  │
└──────────────────────────────────────────────────┘
```

### Profile Data (from Firestore)

```typescript
// src/hooks/useUserProfile.ts
import { doc, onSnapshot } from 'firebase/firestore';

export function useUserProfile(userId: string) {
  const [profile, setProfile] = useState<UserDocument | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onSnapshot(doc(db, 'users', userId), (snap) => {
      if (snap.exists()) {
        setProfile({ id: snap.id, ...snap.data() } as UserDocument);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, [userId]);

  return { profile, loading };
}
```

### Stats Calculation

Tournament history and match stats are queried from Firestore. Since Firestore doesn't support cross-collection aggregations natively, stats can be:
- **Stored denormalized** on the user document (updated via Cloud Function triggers on match completion)
- **Queried at read time** for the profile page (with caching)

**Recommended: Denormalized stats on UserDocument:**
```typescript
interface UserDocument {
  // ...other fields
  stats: {
    tournamentsPlayed: number;
    tournamentsWon: number;
    matchesPlayed: number;
    matchesWon: number;
    currentStreak: number;
    bestStreak: number;
  };
}
```

**Updated via Cloud Function when a match completes:**
```typescript
// functions/src/users/updateStats.ts
export const onMatchCompleted = functions.firestore
  .document('tournaments/{tId}/brackets/{bId}/matches/{mId}')
  .onUpdate(async (change, context) => {
    const after = change.after.data();
    if (after.status !== 'completed') return;

    const [winner, loser] = getWinnerAndLoser(after);

    // Update winner stats
    await db.doc(`users/${winner.userId}`).update({
      'stats.matchesPlayed': FieldValue.increment(1),
      'stats.matchesWon': FieldValue.increment(1),
      'stats.currentStreak': FieldValue.increment(1),
    });

    // Update loser stats
    await db.doc(`users/${loser.userId}`).update({
      'stats.matchesPlayed': FieldValue.increment(1),
      'stats.currentStreak': 0,
    });
  });
```

---

## 7.2 XP & Leveling System

### XP Awards
| Action | XP Earned |
|---|---|
| Register for tournament | 5 |
| Check in | 5 |
| Complete a match (loss) | 10 |
| Win a match | 25 |
| Top 3 finish | 50 |
| Win a tournament | 100 |

### Level Thresholds

```typescript
// src/lib/xp.ts
export function getLevel(xp: number): { level: number; currentXP: number; requiredXP: number } {
  const levelTable = [
    0, 100, 250, 500, 800, 1200, 1700, 2300, 3000, 3800,        // 1-10
    4700, 5700, 6800, 8000, 9300, 10700, 12200, 13800, 15500, 17300, // 11-20
  ];

  let level = 1;
  for (let i = 0; i < levelTable.length; i++) {
    if (xp >= levelTable[i]) level = i + 1;
    else break;
  }

  const currentLevelXP = levelTable[level - 1] ?? 0;
  const nextLevelXP = levelTable[level] ?? levelTable[levelTable.length - 1] + 2000;

  return {
    level,
    currentXP: xp - currentLevelXP,
    requiredXP: nextLevelXP - currentLevelXP,
  };
}
```

### XP Award (Cloud Function — increments atomically)

```typescript
// functions/src/users/awardXP.ts
import { FieldValue } from 'firebase-admin/firestore';

export async function awardXP(userId: string, action: string, amount: number) {
  const userRef = db.doc(`users/${userId}`);
  const before = (await userRef.get()).data()!;
  const oldLevel = getLevel(before.xp).level;

  await userRef.update({
    xp: FieldValue.increment(amount),
    updatedAt: new Date(),
  });

  const after = (await userRef.get()).data()!;
  const newLevel = getLevel(after.xp).level;

  if (newLevel > oldLevel) {
    await sendNotification(userId, {
      type: 'level_up',
      title: `Level Up! You reached Level ${newLevel}! 🎉`,
      message: 'Keep competing to unlock more rewards.',
    });
    await userRef.update({ level: newLevel });
  }
}
```

---

## 7.3 Team Management

### Team Page Layout
```
┌──────────────────────────────────────────────────┐
│  Team Logo   Team Name        [tag]               │
│              5 Members | 23 Tournaments           │
│                                                    │
│  [Roster]  [Tournaments]  [Stats]                 │
├──────────────────────────────────────────────────┤
│  👑 Captain: PlayerOne                            │
│  🎮 Member: PlayerTwo                             │
│  🎮 Member: PlayerThree                           │
│  🔄 Substitute: PlayerFour                        │
│                                                    │
│  [Invite Player]  [Leave Team]                    │
└──────────────────────────────────────────────────┘
```

### Team CRUD (Firestore)

**Create Team:**
```typescript
export async function createTeam(captainId: string, data: CreateTeamData): Promise<string> {
  const teamRef = await addDoc(collection(db, 'teams'), {
    name: data.name,
    tag: data.tag ?? null,
    captainId,
    isPersistent: data.isPersistent ?? true,
    memberCount: 1,
    tournamentCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Add captain as first member
  await setDoc(doc(db, 'teams', teamRef.id, 'members', captainId), {
    userId: captainId,
    displayName: data.captainDisplayName,
    avatarUrl: data.captainAvatarUrl ?? null,
    role: 'captain',
    joinedAt: serverTimestamp(),
  });

  return teamRef.id;
}
```

**Invite / Add Member:**
```typescript
export async function addTeamMember(teamId: string, userId: string, role: 'member' | 'substitute') {
  await runTransaction(db, async (transaction) => {
    const teamRef = doc(db, 'teams', teamId);
    const memberRef = doc(db, 'teams', teamId, 'members', userId);

    const team = (await transaction.get(teamRef)).data()!;

    transaction.set(memberRef, {
      userId,
      role,
      joinedAt: serverTimestamp(),
    });

    transaction.update(teamRef, {
      memberCount: team.memberCount + 1,
      updatedAt: serverTimestamp(),
    });
  });

  // Send notification
  await sendNotification(userId, {
    type: 'team_invite',
    title: 'You have been added to a team!',
    link: `/teams/${teamId}`,
  });
}
```

### Team Invite Flow
```
Captain adds player → Notification sent to player → Player accepts (or declines)
```

---

## 7.4 Free Agent System

### How It Works
1. Organizer enables "free agents" on a team tournament
2. Solo players register with `isFreeAgent: true`
3. Before bracket generation, organizer:
   - **Manual draft:** Drag-and-drop free agents into teams in the dashboard
   - **Auto-match:** System groups agents by region into teams of `teamSize`

### Auto-Matching (Cloud Function)

```typescript
export const autoMatchFreeAgents = functions.https.onCall(async (data, context) => {
  const { tournamentId } = data;

  const agentsSnap = await db
    .collection(`tournaments/${tournamentId}/registrations`)
    .where('isFreeAgent', '==', true)
    .where('status', '==', 'registered')
    .get();

  const agents = agentsSnap.docs.map(d => d.data());
  const tournamentSnap = await db.doc(`tournaments/${tournamentId}`).get();
  const { teamSizeMin } = tournamentSnap.data()!;

  // Group by country/region, then chunk into teams
  const byRegion = groupBy(agents, 'country');
  const allAgents = Object.values(byRegion).flat();
  const teamChunks = chunk(allAgents, teamSizeMin);

  const batch = db.batch();
  for (let i = 0; i < teamChunks.length; i++) {
    const members = teamChunks[i];
    const teamRef = db.collection('teams').doc();
    batch.set(teamRef, {
      id: teamRef.id,
      name: `Team ${i + 1}`,
      captainId: members[0].userId,
      isPersistent: false,
      memberCount: members.length,
      createdAt: new Date(),
    });

    for (const member of members) {
      const memberRef = db.doc(`teams/${teamRef.id}/members/${member.userId}`);
      batch.set(memberRef, { userId: member.userId, role: member === members[0] ? 'captain' : 'member' });

      // Update registration
      const regRef = db.doc(`tournaments/${tournamentId}/registrations/${member.userId}`);
      batch.update(regRef, { teamId: teamRef.id, isFreeAgent: false });
    }
  }

  await batch.commit();
  return { success: true, teamsCreated: teamChunks.length };
});
```
