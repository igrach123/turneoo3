import { create } from 'zustand';
import type { Tournament, Game, Bracket, Match, Registration, Organization } from '../types';

interface TournamentState {
  tournaments: Tournament[];
  games: Game[];
  organizations: Organization[];
  currentTournament: Tournament | null;
  brackets: Bracket[];
  registrations: Registration[];
  isLoading: boolean;
  
  fetchTournaments: () => Promise<void>;
  fetchTournament: (id: string) => Promise<void>;
  createTournament: (tournament: Omit<Tournament, 'id' | 'createdAt' | 'updatedAt' | 'participantCount' | 'checkedInCount'>) => Promise<Tournament>;
  updateTournament: (id: string, data: Partial<Tournament>) => void;
  deleteTournament: (id: string) => void;
  
  registerForTournament: (tournamentId: string, userId: string) => Promise<void>;
  withdrawFromTournament: (tournamentId: string, userId: string) => void;
  checkIn: (tournamentId: string, userId: string) => Promise<void>;
  
  generateBracket: (tournamentId: string) => void;
  updateMatch: (matchId: string, data: Partial<Match>) => void;
}

const mockGames: Game[] = [
  { id: 'game-1', name: 'Valorant', icon: '🎮' },
  { id: 'game-2', name: 'League of Legends', icon: '🎮' },
  { id: 'game-3', name: 'Counter-Strike 2', icon: '🎮' },
  { id: 'game-4', name: 'Rocket League', icon: '🎮' },
  { id: 'game-5', name: 'Fortnite', icon: '🎮' },
  { id: 'game-6', name: 'Apex Legends', icon: '🎮' },
];

const mockOrganizations: Organization[] = [
  {
    id: 'org-1',
    name: 'Turneo Gaming',
    slug: 'turneo-gaming',
    description: 'Premier esports tournament organizer',
    avatarUrl: 'https://api.dicebear.com/7.x/identicon/svg?seed=turneo',
    ownerId: 'user-1',
    memberIds: ['user-1'],
    createdAt: new Date('2024-01-01'),
  },
];

const mockTournaments: Tournament[] = [
  {
    id: 'tournament-1',
    name: 'Winter Championship 2026',
    slug: 'winter-championship-2026',
    description: 'The biggest Valorant tournament of the winter season',
    gameId: 'game-1',
    gameName: 'Valorant',
    organizationId: 'org-1',
    organizationName: 'Turneo Gaming',
    organizerId: 'user-1',
    bannerUrl: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=1200',
    status: 'registration_open',
    format: 'single_elimination',
    visibility: 'public',
    maxTeams: 32,
    teamSize: 5,
    registrationStart: new Date('2026-01-01'),
    registrationEnd: new Date('2026-02-20'),
    startDate: new Date('2026-02-21'),
    prizePool: '$5,000',
    region: 'North America',
    participantCount: 24,
    checkedInCount: 18,
    createdAt: new Date('2024-12-01'),
    updatedAt: new Date('2024-12-15'),
  },
  {
    id: 'tournament-2',
    name: 'Weekend Warrior Cup',
    slug: 'weekend-warrior-cup',
    description: 'Casual weekend tournament for all skill levels',
    gameId: 'game-4',
    gameName: 'Rocket League',
    organizerId: 'user-1',
    bannerUrl: 'https://images.unsplash.com/photo-1511512578047-dfb367046420?w=1200',
    status: 'in_progress',
    format: 'double_elimination',
    visibility: 'public',
    maxTeams: 16,
    teamSize: 3,
    startDate: new Date('2026-02-15'),
    prizePool: '$500',
    region: 'Europe',
    participantCount: 16,
    checkedInCount: 16,
    createdAt: new Date('2024-11-15'),
    updatedAt: new Date('2026-02-15'),
  },
  {
    id: 'tournament-3',
    name: 'Pro League Qualifier',
    slug: 'pro-league-qualifier',
    description: 'Qualifier for the Spring Pro League',
    gameId: 'game-2',
    gameName: 'League of Legends',
    organizationId: 'org-1',
    organizationName: 'Turneo Gaming',
    organizerId: 'user-1',
    bannerUrl: 'https://images.unsplash.com/photo-1542751110-97427bbecf20?w=1200',
    status: 'registration_open',
    format: 'swiss',
    visibility: 'public',
    maxTeams: 64,
    teamSize: 5,
    registrationEnd: new Date('2026-03-01'),
    startDate: new Date('2026-03-15'),
    prizePool: '$10,000',
    region: 'North America',
    participantCount: 48,
    checkedInCount: 0,
    createdAt: new Date('2024-12-20'),
    updatedAt: new Date('2024-12-20'),
  },
  {
    id: 'tournament-4',
    name: 'CS2 Community Night',
    slug: 'cs2-community-night',
    description: 'Weekly community event for CS2 enthusiasts',
    gameId: 'game-3',
    gameName: 'Counter-Strike 2',
    organizerId: 'user-1',
    bannerUrl: 'https://images.unsplash.com/photo-1624138784614-87fd1b6528f8?w=1200',
    status: 'completed',
    format: 'single_elimination',
    visibility: 'public',
    maxTeams: 8,
    teamSize: 5,
    startDate: new Date('2026-02-01'),
    endDate: new Date('2026-02-01'),
    region: 'Europe',
    participantCount: 8,
    checkedInCount: 8,
    createdAt: new Date('2024-10-15'),
    updatedAt: new Date('2026-02-01'),
  },
];

export const useTournamentStore = create<TournamentState>((set, get) => ({
  tournaments: mockTournaments,
  games: mockGames,
  organizations: mockOrganizations,
  currentTournament: null,
  brackets: [],
  registrations: [],
  isLoading: false,

  fetchTournaments: async () => {
    set({ isLoading: true });
    await new Promise(resolve => setTimeout(resolve, 300));
    set({ isLoading: false });
  },

  fetchTournament: async (id: string) => {
    set({ isLoading: true });
    await new Promise(resolve => setTimeout(resolve, 200));
    const tournament = get().tournaments.find(t => t.id === id);
    set({ currentTournament: tournament || null, isLoading: false });
  },

  createTournament: async (tournamentData) => {
    set({ isLoading: true });
    await new Promise(resolve => setTimeout(resolve, 500));
    
    const newTournament: Tournament = {
      ...tournamentData,
      id: `tournament-${Date.now()}`,
      participantCount: 0,
      checkedInCount: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    
    set(state => ({
      tournaments: [...state.tournaments, newTournament],
      isLoading: false,
    }));
    
    return newTournament;
  },

  updateTournament: (id: string, data: Partial<Tournament>) => {
    set(state => ({
      tournaments: state.tournaments.map(t =>
        t.id === id ? { ...t, ...data, updatedAt: new Date() } : t
      ),
      currentTournament: state.currentTournament?.id === id
        ? { ...state.currentTournament, ...data, updatedAt: new Date() }
        : state.currentTournament,
    }));
  },

  deleteTournament: (id: string) => {
    set(state => ({
      tournaments: state.tournaments.filter(t => t.id !== id),
    }));
  },

  registerForTournament: async (tournamentId: string, userId: string) => {
    const newRegistration: Registration = {
      id: `reg-${Date.now()}`,
      tournamentId,
      userId,
      status: 'registered',
      registeredAt: new Date(),
    };
    
    set(state => {
      const tournament = state.tournaments.find(t => t.id === tournamentId);
      if (tournament) {
        tournament.participantCount += 1;
      }
      return {
        registrations: [...state.registrations, newRegistration],
        tournaments: [...state.tournaments],
      };
    });
  },

  withdrawFromTournament: (tournamentId: string, userId: string) => {
    set(state => {
      const tournament = state.tournaments.find(t => t.id === tournamentId);
      if (tournament && tournament.participantCount > 0) {
        tournament.participantCount -= 1;
      }
      return {
        registrations: state.registrations.filter(
          r => !(r.tournamentId === tournamentId && r.userId === userId)
        ),
        tournaments: [...state.tournaments],
      };
    });
  },

  checkIn: async (tournamentId: string, userId: string) => {
    set(state => {
      const registration = state.registrations.find(
        r => r.tournamentId === tournamentId && r.userId === userId
      );
      if (registration) {
        registration.status = 'checked_in';
        registration.checkedInAt = new Date();
      }
      
      const tournament = state.tournaments.find(t => t.id === tournamentId);
      if (tournament) {
        tournament.checkedInCount += 1;
      }
      
      return {
        registrations: [...state.registrations],
        tournaments: [...state.tournaments],
      };
    });
  },

  generateBracket: (tournamentId: string) => {
    const tournament = get().tournaments.find(t => t.id === tournamentId);
    if (!tournament) return;

    const numPlayers = tournament.participantCount;
    const numRounds = Math.ceil(Math.log2(numPlayers));
    const matches: Match[] = [];
    
    let matchNumber = 1;
    for (let round = 1; round <= numRounds; round++) {
      const matchesInRound = Math.pow(2, numRounds - round);
      for (let i = 0; i < matchesInRound; i++) {
        matches.push({
          id: `match-${round}-${i}`,
          tournamentId,
          bracketId: `bracket-${tournamentId}`,
          round,
          matchNumber: matchNumber++,
          status: round === 1 ? 'ready' : 'pending',
        });
      }
    }

    const newBracket: Bracket = {
      id: `bracket-${tournamentId}`,
      tournamentId,
      format: tournament.format,
      status: 'generated',
      rounds: numRounds,
      matches,
      createdAt: new Date(),
    };

    set(state => ({
      brackets: [...state.brackets, newBracket],
    }));

    get().updateTournament(tournamentId, { status: 'in_progress' });
  },

  updateMatch: (matchId: string, data: Partial<Match>) => {
    set(state => ({
      brackets: state.brackets.map(bracket => ({
        ...bracket,
        matches: bracket.matches.map(m =>
          m.id === matchId ? { ...m, ...data } : m
        ),
      })),
    }));
  },
}));
