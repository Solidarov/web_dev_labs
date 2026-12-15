import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AuthResponse, Tokens, User } from '@/types/api.types';

interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  login: (response: AuthResponse) => void;
  setTokens: (tokens: Tokens) => void;
  logout: () => void;
}

// Only the session lives here; server data stays in TanStack Query
export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      login: ({ user, accessToken, refreshToken }) => set({ user, accessToken, refreshToken }),
      setTokens: ({ accessToken, refreshToken }) => set({ accessToken, refreshToken }),
      logout: () => set({ user: null, accessToken: null, refreshToken: null }),
    }),
    { name: 'auth-storage' },
  ),
);

// Refresh tokens are single-use: when another tab refreshes or logs out, take its session
// so this tab doesn't send a spent token
window.addEventListener('storage', (event) => {
  if (event.key === 'auth-storage') useAuthStore.persist.rehydrate();
});
