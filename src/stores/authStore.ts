import { create } from 'zustand';
import type { User } from '../types';

interface AuthState {
  currentUser: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, username: string, displayName: string) => Promise<void>;
  logout: () => void;
  updateProfile: (data: Partial<User>) => void;
}

const mockUsers: User[] = [
  {
    id: 'user-1',
    email: 'demo@example.com',
    username: 'demogamer',
    displayName: 'Demo Gamer',
    avatarUrl: 'https://api.dicebear.com/7.x/avataaars/svg?seed=demo',
    bannerUrl: 'https://images.unsplash.com/photo-1538481199705-c710c4e965fc?w=1200',
    bio: 'Competitive gamer and tournament enthusiast',
    country: 'US',
    xp: 1250,
    level: 12,
    createdAt: new Date('2024-01-15'),
  },
];

export const useAuthStore = create<AuthState>((set, get) => ({
  currentUser: null,
  isAuthenticated: false,
  isLoading: true,

  login: async (email: string, _password: string) => {
    set({ isLoading: true });
    await new Promise(resolve => setTimeout(resolve, 500));
    
    const user = mockUsers.find(u => u.email === email);
    if (user) {
      set({ currentUser: user, isAuthenticated: true, isLoading: false });
    } else {
      const newUser: User = {
        id: `user-${Date.now()}`,
        email,
        username: email.split('@')[0],
        displayName: email.split('@')[0],
        avatarUrl: `https://api.dicebear.com/7.x/avataaars/svg?seed=${email}`,
        xp: 0,
        level: 1,
        createdAt: new Date(),
      };
      set({ currentUser: newUser, isAuthenticated: true, isLoading: false });
    }
  },

  register: async (email: string, _password: string, username: string, displayName: string) => {
    set({ isLoading: true });
    await new Promise(resolve => setTimeout(resolve, 500));
    
    const newUser: User = {
      id: `user-${Date.now()}`,
      email,
      username,
      displayName,
      avatarUrl: `https://api.dicebear.com/7.x/avataaars/svg?seed=${username}`,
      xp: 0,
      level: 1,
      createdAt: new Date(),
    };
    
    set({ currentUser: newUser, isAuthenticated: true, isLoading: false });
  },

  logout: () => {
    set({ currentUser: null, isAuthenticated: false });
  },

  updateProfile: (data: Partial<User>) => {
    const { currentUser } = get();
    if (currentUser) {
      set({ currentUser: { ...currentUser, ...data } });
    }
  },
}));
