# 02 — Firestore Data Schema

## Overview

This app uses **Cloud Firestore** (NoSQL). Instead of SQL tables, data is organized as **collections** and **documents**. Key design principles:
- **Subcollections** are used for one-to-many relationships (e.g., tournament → registrations)
- **Denormalization** is used where needed to avoid expensive reads (e.g., storing `organizerName` inside a tournament document)
- **Firestore real-time listeners** replace polling for live data

---

## Collection Reference Map

```
firestore/
├── users/
│   └── {userId}/
│       └── notifications/{notifId}
├── organizations/
│   └── {orgId}/
│       └── members/{userId}
├── games/
│   └── {gameId}
├── tournaments/
│   └── {tournamentId}/
│       ├── registrations/{userId}
│       ├── customFields/{fieldId}
│       ├── brackets/{bracketId}/
│       │   └── matches/{matchId}
│       └── activityLog/{logId}
├── teams/
│   └── {teamId}/
│       └── members/{userId}
└── disputes/
    └── {disputeId}
```

---

## Document Schemas

### 1. `users/{userId}`
```typescript
interface UserDocument {
  id: string;                    // Same as Firebase Auth UID
  email: string;
  username: string;              // Unique, 3-50 chars
  displayName: string;
  avatarUrl?: string;            // Firebase Storage URL
  bannerUrl?: string;            // Firebase Storage URL
  bio?: string;
  country?: string;              // ISO 2-letter code (e.g. 'US')
  timezone?: string;             // e.g. 'America/New_York'
  xp: number;                    // Default: 0
  level: number;                 // Computed from xp
  role: 'user' | 'admin' | 'moderator'; // Global site role
  emailVerified: boolean;
  lastLoginAt: Timestamp;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}
```

### 2. `users/{userId}/notifications/{notifId}`
```typescript
interface NotificationDocument {
  id: string;
  type: string;                  // See notification types in 10-notifications-chat.md
  title: string;
  message?: string;
  link?: string;                 // Deep link route e.g. '/tournament/abc123'
  data?: Record<string, unknown>;
  isRead: boolean;               // Default: false
  createdAt: Timestamp;
}
```

### 3. `organizations/{orgId}`
```typescript
interface OrganizationDocument {
  id: string;
  name: string;
  slug: string;                  // URL-friendly unique identifier
  description?: string;
  logoUrl?: string;
  bannerUrl?: string;
  website?: string;
  socialLinks?: {
    twitter?: string;
    discord?: string;
    twitch?: string;
  };
  ownerId: string;               // userId of creator
  isVerified: boolean;
  followerCount: number;         // Denormalized count
  tournamentCount: number;       // Denormalized count
  createdAt: Timestamp;
  updatedAt: Timestamp;
}
```

### 4. `organizations/{orgId}/members/{userId}`
```typescript
interface OrgMemberDocument {
  userId: string;
  displayName: string;           // Denormalized for display
  avatarUrl?: string;            // Denormalized
  role: 'owner' | 'admin' | 'moderator' | 'member';
  joinedAt: Timestamp;
}
```

### 5. `games/{gameId}`
```typescript
interface GameDocument {
  id: string;
  name: string;
  slug: string;
  iconUrl?: string;
  bannerUrl?: string;
  platform: 'pc' | 'console' | 'mobile' | 'cross-platform';
  isActive: boolean;
  createdAt: Timestamp;
}
```

### 6. `tournaments/{tournamentId}`
```typescript
interface TournamentDocument {
  id: string;
  orgId: string;
  orgName: string;               // Denormalized
  orgLogoUrl?: string;           // Denormalized
  gameId: string;
  gameName: string;              // Denormalized
  gameIconUrl?: string;          // Denormalized

  name: string;
  slug: string;
  description?: string;          // Markdown or plain text
  rules?: string;
  prizes?: string;
  scheduleInfo?: string;
  contactInfo?: string;
  bannerUrl?: string;

  status:
    | 'draft'
    | 'registration_open'
    | 'registration_closed'
    | 'check_in'
    | 'in_progress'
    | 'completed'
    | 'cancelled';

  startDate: Timestamp;
  endDate?: Timestamp;
  registrationOpen?: Timestamp;
  registrationClose?: Timestamp;
  timezone: string;

  // Format & Participation
  maxParticipants?: number;
  teamSizeMin: number;           // Default: 1
  teamSizeMax: number;           // Default: 1 (solo)
  isTeamTournament: boolean;
  region?: string;
  allowedCountries: string[];    // Empty = no restriction
  platform?: string;
  isFree: boolean;
  entryFee: number;              // Default: 0
  prizePool: number;             // Default: 0

  // Check-in settings
  checkinEnabled: boolean;
  checkinStartMinutes: number;   // Minutes before start
  matchCheckinEnabled: boolean;
  matchCheckinTimer: number;     // Minutes

  // Score settings
  scoreReporting: 'players' | 'admins' | 'both';
  requireScoreScreenshot: boolean;
  scoreConfirmation: boolean;

  // Visibility
  isPublic: boolean;
  isFeatured: boolean;
  showCountryFlags: boolean;
  streamUrl?: string;

  // Stats
  registrantCount: number;       // Denormalized count
  checkedInCount: number;        // Denormalized count
  viewCount: number;

  createdAt: Timestamp;
  updatedAt: Timestamp;
}
```

### 7. `tournaments/{tournamentId}/registrations/{userId}`
```typescript
interface RegistrationDocument {
  userId: string;
  displayName: string;           // Denormalized
  avatarUrl?: string;            // Denormalized
  country?: string;              // Denormalized
  teamId?: string;
  teamName?: string;             // Denormalized
  inGameName?: string;
  customFields: Record<string, string | boolean>; // Custom field answers
  status: 'registered' | 'checked_in' | 'disqualified' | 'withdrawn';
  isFreeAgent: boolean;
  seed?: number;
  checkedInAt?: Timestamp;
  registeredAt: Timestamp;
  updatedAt: Timestamp;
}
```

### 8. `tournaments/{tournamentId}/customFields/{fieldId}`
```typescript
interface CustomFieldDocument {
  id: string;
  fieldName: string;             // Label shown to players (e.g. 'Discord Username')
  fieldType: 'text' | 'select' | 'checkbox';
  options: string[];             // For 'select' type
  isRequired: boolean;
  isPrivate: boolean;            // Only organizers can see
  sortOrder: number;
  createdAt: Timestamp;
}
```

### 9. `tournaments/{tournamentId}/brackets/{bracketId}`
```typescript
interface BracketDocument {
  id: string;
  name: string;                  // e.g. 'Main Bracket', 'Losers Bracket'
  type:
    | 'single_elimination'
    | 'double_elimination'
    | 'round_robin'
    | 'swiss'
    | 'ladder'
    | 'ffa';
  status: 'pending' | 'seeded' | 'in_progress' | 'completed';

  // Format settings
  rounds?: number;
  bestOf: number;
  thirdPlaceMatch: boolean;

  // Round Robin
  groupCount: number;
  gamesPerMatchup: number;

  // Swiss
  swissRounds?: number;
  tiebreakerSystem: 'default' | 'hct';

  // Seeding
  seedingMethod: 'manual' | 'random' | 'by_registration' | 'by_points';

  sortOrder: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}
```

### 10. `tournaments/{tournamentId}/brackets/{bracketId}/matches/{matchId}`
```typescript
interface MatchDocument {
  id: string;
  bracketId: string;
  round: number;
  matchNumber: number;

  // Bracket progression links (document IDs)
  winnerToMatchId?: string;
  loserToMatchId?: string;

  // Round Robin
  groupNumber?: number;

  status:
    | 'pending'
    | 'ready'
    | 'check_in'
    | 'in_progress'
    | 'score_reported'
    | 'completed'
    | 'bye'
    | 'forfeit';

  bestOf: number;
  scheduledAt?: Timestamp;
  startedAt?: Timestamp;
  completedAt?: Timestamp;

  // Participants (inline for quick reads)
  participants: {
    userId?: string;
    teamId?: string;
    displayName: string;         // Denormalized
    avatarUrl?: string;          // Denormalized
    seed?: number;
    slot: 0 | 1;
    score: number;
    isWinner: boolean;
    isCheckedIn: boolean;
    checkedInAt?: Timestamp;
  }[];

  // Per-game scores (for best-of-N)
  games: {
    gameNumber: number;
    score0: number;
    score1: number;
    winnerSlot?: 0 | 1;
    screenshotUrl?: string;
    reportedBy?: string;
    confirmedBy?: string;
    status: 'pending' | 'reported' | 'confirmed' | 'disputed';
  }[];

  winnerId?: string;             // userId or teamId
  isBye: boolean;

  // Chat stored as sub-collection for pagination
  // See: matches/{matchId}/chat/{messageId}
  createdAt: Timestamp;
  updatedAt: Timestamp;
}
```

> **Note:** Chat messages for a match are stored as a `chat` sub-collection on the match document:  
> `tournaments/{tournamentId}/brackets/{bracketId}/matches/{matchId}/chat/{messageId}`

### 11. `teams/{teamId}`
```typescript
interface TeamDocument {
  id: string;
  name: string;
  tag?: string;                  // Short team abbreviation
  logoUrl?: string;
  bannerUrl?: string;
  captainId: string;
  isPersistent: boolean;         // Persistent team vs tournament-only
  memberCount: number;           // Denormalized
  tournamentCount: number;       // Denormalized
  createdAt: Timestamp;
  updatedAt: Timestamp;
}
```

### 12. `teams/{teamId}/members/{userId}`
```typescript
interface TeamMemberDocument {
  userId: string;
  displayName: string;           // Denormalized
  avatarUrl?: string;            // Denormalized
  role: 'captain' | 'member' | 'substitute';
  joinedAt: Timestamp;
}
```

### 13. `disputes/{disputeId}`
```typescript
interface DisputeDocument {
  id: string;
  tournamentId: string;
  bracketId: string;
  matchId: string;
  reportedBy: string;            // userId
  assignedTo?: string;           // Admin userId
  reason: string;
  evidenceUrls: string[];        // Firebase Storage URLs
  status: 'open' | 'in_progress' | 'resolved' | 'dismissed';
  resolution?: string;
  createdAt: Timestamp;
  resolvedAt?: Timestamp;
}
```

### 14. `tournaments/{tournamentId}/activityLog/{logId}`
```typescript
interface ActivityLogDocument {
  id: string;
  userId?: string;
  userDisplayName?: string;      // Denormalized
  action: string;                // e.g. 'player_registered', 'bracket_seeded'
  description: string;
  metadata?: Record<string, unknown>;
  createdAt: Timestamp;
}
```

---

## Firestore Indexes (Required for Queries)

Firestore requires composite indexes for multi-field queries. These are defined in `firestore.indexes.json`:

```json
{
  "indexes": [
    {
      "collectionGroup": "tournaments",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "isPublic", "order": "ASCENDING" },
        { "fieldPath": "status", "order": "ASCENDING" },
        { "fieldPath": "startDate", "order": "ASCENDING" }
      ]
    },
    {
      "collectionGroup": "tournaments",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "orgId", "order": "ASCENDING" },
        { "fieldPath": "startDate", "order": "ASCENDING" }
      ]
    },
    {
      "collectionGroup": "tournaments",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "gameId", "order": "ASCENDING" },
        { "fieldPath": "status", "order": "ASCENDING" },
        { "fieldPath": "startDate", "order": "ASCENDING" }
      ]
    },
    {
      "collectionGroup": "notifications",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "isRead", "order": "ASCENDING" },
        { "fieldPath": "createdAt", "order": "DESCENDING" }
      ]
    }
  ]
}
```

---

## Firestore Security Rules Overview

Full rules are defined in `firestore.rules`. Key principles:

```
- Users can read their own data; update profile fields only
- Org owners/admins can write to their org's tournaments
- Tournament registrations: authenticated users can register themselves
- Match scores: participants can write their own match scores
- Brackets/Matches: public read; org admins can write
- Notifications: only the target user can read/update their notifications
- Disputes: participants + org admins can read; only org admins can resolve
```
