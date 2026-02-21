import { create } from 'zustand';
import type { Notification } from '../types';

interface UIState {
  isNavbarOpen: boolean;
  isMobileMenuOpen: boolean;
  activeModal: string | null;
  modalData: unknown;
  notifications: Notification[];
  unreadCount: number;
  
  toggleNavbar: () => void;
  toggleMobileMenu: () => void;
  openModal: (modal: string, data?: unknown) => void;
  closeModal: () => void;
  
  addNotification: (notification: Omit<Notification, 'id' | 'createdAt' | 'read'>) => void;
  markAsRead: (notificationId: string) => void;
  markAllAsRead: () => void;
  clearNotifications: () => void;
}

const mockNotifications: Notification[] = [
  {
    id: 'notif-1',
    userId: 'user-1',
    type: 'registration',
    title: 'Registration Confirmed',
    message: 'You have successfully registered for Winter Championship 2026',
    link: '/tournament/tournament-1',
    read: false,
    createdAt: new Date(Date.now() - 1000 * 60 * 30),
  },
  {
    id: 'notif-2',
    userId: 'user-1',
    type: 'match_ready',
    title: 'Match Ready',
    message: 'Your match in Weekend Warrior Cup is starting soon',
    link: '/tournament/tournament-2',
    read: false,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 2),
  },
  {
    id: 'notif-3',
    userId: 'user-1',
    type: 'tournament_start',
    title: 'Tournament Starting',
    message: 'CS2 Community Night has begun!',
    link: '/tournament/tournament-4',
    read: true,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24),
  },
];

export const useUIStore = create<UIState>((set) => ({
  isNavbarOpen: true,
  isMobileMenuOpen: false,
  activeModal: null,
  modalData: null,
  notifications: mockNotifications,
  unreadCount: mockNotifications.filter(n => !n.read).length,

  toggleNavbar: () => set(state => ({ isNavbarOpen: !state.isNavbarOpen })),
  
  toggleMobileMenu: () => set(state => ({ isMobileMenuOpen: !state.isMobileMenuOpen })),
  
  openModal: (modal: string, data?: unknown) => set({ activeModal: modal, modalData: data }),
  
  closeModal: () => set({ activeModal: null, modalData: null }),

  addNotification: (notification) => {
    const newNotification: Notification = {
      ...notification,
      id: `notif-${Date.now()}`,
      read: false,
      createdAt: new Date(),
    };
    set(state => ({
      notifications: [newNotification, ...state.notifications],
      unreadCount: state.unreadCount + 1,
    }));
  },

  markAsRead: (notificationId: string) => {
    set(state => ({
      notifications: state.notifications.map(n =>
        n.id === notificationId ? { ...n, read: true } : n
      ),
      unreadCount: Math.max(0, state.unreadCount - 1),
    }));
  },

  markAllAsRead: () => {
    set(state => ({
      notifications: state.notifications.map(n => ({ ...n, read: true })),
      unreadCount: 0,
    }));
  },

  clearNotifications: () => {
    set({ notifications: [], unreadCount: 0 });
  },
}));
