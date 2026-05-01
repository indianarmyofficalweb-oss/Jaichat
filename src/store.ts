import { create } from 'zustand';
import { User as FirebaseUser } from 'firebase/auth';

interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  status?: string;
  walletBalance?: number;
}

interface AppState {
  user: FirebaseUser | null;
  profile: UserProfile | null;
  setUser: (user: FirebaseUser | null) => void;
  setProfile: (profile: UserProfile | null) => void;
  isOnline: boolean;
  setIsOnline: (isOnline: boolean) => void;
}

export const useStore = create<AppState>((set) => ({
  user: null,
  profile: null,
  setUser: (user) => set({ user }),
  setProfile: (profile) => set({ profile }),
  isOnline: true,
  setIsOnline: (isOnline) => set({ isOnline }),
}));
