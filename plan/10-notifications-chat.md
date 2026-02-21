# 10 — Notifications, Chat & Real-time Messaging

## Overview
Real-time communication uses **Firestore's built-in real-time `onSnapshot` listeners** — no separate WebSocket server needed. Notifications, match chat, and bracket updates all flow through Firestore. Email notifications are triggered by Cloud Function Firestore triggers.

---

## 10.1 Notification System

### Notification Types

| Type | Trigger | Channel |
|---|---|---|
| `registration_confirmed` | Player registers | In-app + Email |
| `checkin_reminder` | Check-in window opens | In-app + Email |
| `bracket_seeded` | Bracket seeded by organizer | In-app |
| `match_ready` | Player's next match is ready | In-app + Email |
| `match_checkin` | Match check-in started | In-app |
| `score_confirmation` | Opponent reported score | In-app |
| `match_result` | Match completed | In-app |
| `dispute_opened` | Dispute on your match | In-app |
| `dispute_resolved` | Admin resolved dispute | In-app + Email |
| `team_invite` | Added to a team | In-app + Email |
| `level_up` | Player leveled up | In-app |
| `tournament_cancelled` | Tournament cancelled | In-app + Email |

### Sending Notifications (Cloud Function)

```typescript
// functions/src/notifications/sendNotification.ts
import { FieldValue } from 'firebase-admin/firestore';
import { db } from '../lib/firebase-admin';

interface NotificationPayload {
  type: string;
  title: string;
  message?: string;
  link?: string;
  data?: Record<string, unknown>;
}

export async function sendNotification(userId: string, payload: NotificationPayload) {
  // Store in Firestore subcollection (client subscribes with onSnapshot)
  await db.collection(`users/${userId}/notifications`).add({
    ...payload,
    isRead: false,
    createdAt: FieldValue.serverTimestamp(),
  });
}

export async function sendBulkNotification(userIds: string[], payload: NotificationPayload) {
  const batch = db.batch();
  for (const userId of userIds) {
    const ref = db.collection(`users/${userId}/notifications`).doc();
    batch.set(ref, { ...payload, isRead: false, createdAt: new Date() });
  }
  await batch.commit();
}
```

### Notification Bell (Frontend — real-time)

```typescript
// src/hooks/useNotifications.ts
import { collection, query, orderBy, limit, onSnapshot, where } from 'firebase/firestore';

export function useNotifications(userId: string) {
  const [notifications, setNotifications] = useState<NotificationDocument[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!userId) return;

    const q = query(
      collection(db, 'users', userId, 'notifications'),
      orderBy('createdAt', 'desc'),
      limit(50)
    );

    const unsubscribe = onSnapshot(q, (snap) => {
      const notifs = snap.docs.map(d => ({ id: d.id, ...d.data() } as NotificationDocument));
      setNotifications(notifs);
      setUnreadCount(notifs.filter(n => !n.isRead).length);
    });

    return () => unsubscribe();
  }, [userId]);

  return { notifications, unreadCount };
}
```

### Mark as Read

```typescript
import { doc, updateDoc } from 'firebase/firestore';

export async function markNotificationRead(userId: string, notifId: string) {
  await updateDoc(doc(db, 'users', userId, 'notifications', notifId), {
    isRead: true,
  });
}

export async function markAllNotificationsRead(userId: string) {
  const q = query(
    collection(db, 'users', userId, 'notifications'),
    where('isRead', '==', false)
  );
  const snap = await getDocs(q);
  const batch = writeBatch(db);
  snap.docs.forEach(d => batch.update(d.ref, { isRead: true }));
  await batch.commit();
}
```

### Notification Bell UI
```
┌────────┐
│ 🔔 (3) │  ← Badge with unread count
└────┬───┘
     │
     ▼
┌─────────────────────────────────────────┐
│ Notifications              [Mark all ✓] │
├─────────────────────────────────────────┤
│ 🟢 Your match is ready!                │
│ Round 2, Match 3 vs PlayerX             │
│ 2 minutes ago                           │
├─────────────────────────────────────────┤
│ 🔵 Score confirmed — you won (2-0)    │
│ 15 minutes ago                          │
├─────────────────────────────────────────┤
│ [View All Notifications →]              │
└─────────────────────────────────────────┘
```

---

## 10.2 Match Chat

Match chat messages are stored in a Firestore subcollection on each match. Firestore's real-time listeners replace WebSockets entirely.

**Collection path:**  
`tournaments/{tId}/brackets/{bId}/matches/{mId}/chat/{messageId}`

### Chat Document Schema

```typescript
interface ChatMessage {
  id: string;
  senderId: string;
  senderDisplayName: string;    // Denormalized
  senderAvatarUrl?: string;     // Denormalized
  message: string;
  messageType: 'text' | 'system' | 'coinflip' | 'image';
  imageUrl?: string;
  isPrivate: boolean;           // For admin-only dispute chat
  createdAt: Timestamp;
}
```

### Chat UI Component

```
┌─────────────────────────────────────────┐
│ Match Chat     │   🔒 Private (Admin)  │
├─────────────────────────────────────────┤
│                                          │
│ 🤖 System: Match has started!           │
│                                          │
│ PlayerA: gl hf!                         │
│                                          │
│ 🤖 System: PlayerA used /coinflip       │
│ 🪙 Result: Heads!                       │
│                                          │
├─────────────────────────────────────────┤
│ 📎 [Type a message...       ] [Send ➤] │
└─────────────────────────────────────────┘
```

### Real-time Chat (Client SDK)

```typescript
// src/hooks/useMatchChat.ts
export function useMatchChat(tournamentId: string, bracketId: string, matchId: string) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  useEffect(() => {
    const chatPath = `tournaments/${tournamentId}/brackets/${bracketId}/matches/${matchId}/chat`;
    const q = query(
      collection(db, chatPath),
      orderBy('createdAt', 'asc'),
      limit(100)
    );

    const unsubscribe = onSnapshot(q, (snap) => {
      setMessages(snap.docs.map(d => ({ id: d.id, ...d.data() } as ChatMessage)));
    });

    return () => unsubscribe();
  }, [tournamentId, bracketId, matchId]);

  return messages;
}
```

### Sending a Message

```typescript
// src/lib/chat.ts
export async function sendChatMessage(
  tournamentId: string,
  bracketId: string,
  matchId: string,
  sender: { userId: string; displayName: string; avatarUrl?: string },
  text: string,
  isPrivate = false
) {
  const chatPath = `tournaments/${tournamentId}/brackets/${bracketId}/matches/${matchId}/chat`;
  await addDoc(collection(db, chatPath), {
    senderId: sender.userId,
    senderDisplayName: sender.displayName,
    senderAvatarUrl: sender.avatarUrl ?? null,
    message: text,
    messageType: 'text',
    isPrivate,
    createdAt: serverTimestamp(),
  });
}
```

### Coinflip Command

```typescript
export async function sendCoinflip(
  tournamentId: string,
  bracketId: string,
  matchId: string,
  sender: { userId: string; displayName: string }
) {
  const result = Math.random() < 0.5 ? 'Heads' : 'Tails';
  const chatPath = `tournaments/${tournamentId}/brackets/${bracketId}/matches/${matchId}/chat`;

  await addDoc(collection(db, chatPath), {
    senderId: sender.userId,
    senderDisplayName: sender.displayName,
    message: `🪙 ${sender.displayName} flipped a coin: **${result}!**`,
    messageType: 'coinflip',
    isPrivate: false,
    createdAt: serverTimestamp(),
  });
}
```

### Image Upload in Chat

```typescript
export async function sendChatImage(
  tournamentId: string,
  bracketId: string,
  matchId: string,
  sender: { userId: string; displayName: string },
  file: File
) {
  // 1. Upload to Firebase Storage
  const path = `chat/${tournamentId}/${matchId}/${Date.now()}-${file.name}`;
  const storageRef = ref(storage, path);
  await uploadBytes(storageRef, file);
  const imageUrl = await getDownloadURL(storageRef);

  // 2. Add to Firestore chat
  const chatPath = `tournaments/${tournamentId}/brackets/${bracketId}/matches/${matchId}/chat`;
  await addDoc(collection(db, chatPath), {
    senderId: sender.userId,
    senderDisplayName: sender.displayName,
    message: 'Shared an image',
    messageType: 'image',
    imageUrl,
    isPrivate: false,
    createdAt: serverTimestamp(),
  });
}
```

---

## 10.3 Real-time Architecture Summary

Instead of WebSockets from `socket.io`, all real-time updates flow through **Firestore `onSnapshot` listeners**. This is simpler to maintain and scales automatically with Firebase.

| Feature | Old approach (socket.io) | Firebase approach |
|---|---|---|
| Notifications | `emitToUser(userId, 'notification', data)` | `onSnapshot` on `users/{id}/notifications` |
| Bracket updates | `emit('bracket-update', data)` | `onSnapshot` on matches subcollection |
| Match chat | `io.to('match:id').emit('chat-message', msg)` | `onSnapshot` on match chat subcollection |
| Tournament status | `emit('tournament-update', data)` | `onSnapshot` on tournament document |
| Participant count | `emit('participant-count', count)` | `onSnapshot` on tournament document |

**Cost consideration:** Firestore charges per read. Use `onSnapshot` only on pages/components where real-time data is actually needed, and unsubscribe when unmounting.

---

## 10.4 Email Notifications

Email is sent from Cloud Functions using **Firebase Extensions: Trigger Email from Firestore** or a direct integration with **SendGrid / Resend**.

```typescript
// functions/src/notifications/emailTriggers.ts

// Trigger when a new notification is created with an email-eligible type
export const onNotificationCreated = functions.firestore
  .document('users/{userId}/notifications/{notifId}')
  .onCreate(async (snap, context) => {
    const notif = snap.data();
    const emailTypes = [
      'registration_confirmed', 'checkin_reminder', 'match_ready',
      'dispute_resolved', 'team_invite', 'tournament_cancelled'
    ];

    if (!emailTypes.includes(notif.type)) return;

    const userSnap = await db.doc(`users/${context.params.userId}`).get();
    const user = userSnap.data()!;

    await sendEmail({
      to: user.email,
      subject: notif.title,
      body: buildEmailTemplate(notif.type, notif),
    });
  });
```
