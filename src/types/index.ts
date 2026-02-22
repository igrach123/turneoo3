export interface UserDocument {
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
  lastLoginAt: any;
  createdAt: any;
  updatedAt: any;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  description?: string;
  avatarUrl?: string;
  bannerUrl?: string;
  ownerId: string;
  memberIds: string[];
  createdAt: Date;
}

export type TournamentStatus = 'draft' | 'registration_open' | 'registration_closed' | 'in_progress' | 'completed' | 'cancelled';
export type TournamentFormat = 'single_elimination' | 'double_elimination' | 'round_robin' | 'swiss' | 'ladder' | 'free_for_all';
export type TournamentVisibility = 'public' | 'unlisted' | 'private';

export interface Tournament {
  id: string;
  name: string;
  slug: string;
  description?: string;
  gameId: string;
  gameName: string;
  gameIcon?: string;
  organizationId?: string;
  organizationName?: string;
  organizerId: string;
  bannerUrl?: string;
  logoUrl?: string;
  status: TournamentStatus;
  format: TournamentFormat;
  visibility: TournamentVisibility;
  maxTeams?: number;
  teamSize: number;
  registrationStart?: Date;
  registrationEnd?: Date;
  startDate?: Date;
  endDate?: Date;
  rules?: string;
  prizePool?: string;
  region?: string;
  country?: string;
  streamUrl?: string;
  participantCount: number;
  checkedInCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface Registration {
  id: string;
  tournamentId: string;
  userId: string;
  teamId?: string;
  status: 'registered' | 'checked_in' | 'withdrawn' | 'disqualified';
  registeredAt: Date;
  checkedInAt?: Date;
}

export type MatchStatus = 'pending' | 'ready' | 'check_in' | 'in_progress' | 'completed' | 'disputed' | 'cancelled';

export interface Match {
  id: string;
  tournamentId: string;
  bracketId: string;
  round: number;
  matchNumber: number;
  player1Id?: string;
  player1Name?: string;
  player2Id?: string;
  player2Name?: string;
  player1Score?: number;
  player2Score?: number;
  winnerId?: string;
  status: MatchStatus;
  nextMatchId?: string;
  scheduledAt?: Date;
  startedAt?: Date;
  completedAt?: Date;
}

export interface Bracket {
  id: string;
  tournamentId: string;
  format: TournamentFormat;
  status: 'pending' | 'generated' | 'in_progress' | 'completed';
  rounds: number;
  matches: Match[];
  createdAt: Date;
}

export interface Team {
  id: string;
  name: string;
  tag: string;
  avatarUrl?: string;
  ownerId: string;
  memberIds: string[];
  createdAt: Date;
}

export interface Game {
  id: string;
  name: string;
  icon?: string;
  bannerUrl?: string;
}

export interface Notification {
  id: string;
  userId: string;
  type: string;
  title: string;
  message: string;
  link?: string;
  read: boolean;
  createdAt: Date;
}

export interface ChatMessage {
  id: string;
  matchId: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  content: string;
  type: 'text' | 'image' | 'system';
  createdAt: Date;
}

export interface CustomRegistrationField {
  id: string;
  label: string;
  type: 'text' | 'textarea' | 'select' | 'checkbox';
  required: boolean;
  options?: string[];
}
