import { create } from 'zustand';
import type { User } from 'firebase/auth';
import type { UserDocument } from '../types';

interface AuthState {
  firebaseUser: User | null;
  userDoc: UserDocument | null;
  isLoading: boolean;
  isAuthenticated: boolean;

  setFirebaseUser: (user: User | null) => void;
  setUserDoc: (doc: UserDocument | null) => void;
  setLoading: (loading: boolean) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  firebaseUser: null,
  userDoc: null,
  isLoading: true,
  isAuthenticated: false,

  setFirebaseUser: (user) =>
    set({ firebaseUser: user, isAuthenticated: !!user }),
  setUserDoc: (doc) => set({ userDoc: doc }),
  setLoading: (loading) => set({ isLoading: loading }),
}));
