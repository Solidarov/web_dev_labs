import { create } from 'zustand';

interface PresenceState {
  online: string[];
  setOnline: (userIds: string[]) => void;
  setStatus: (userId: string, online: boolean) => void;
  clear: () => void;
}

// Ids of users with at least one open socket; filled and updated by the server's presence events
export const usePresenceStore = create<PresenceState>()((set) => ({
  online: [],
  setOnline: (userIds) => set({ online: userIds }),
  setStatus: (userId, online) =>
    set((state) => ({
      online: online
        ? [...state.online.filter((id) => id !== userId), userId]
        : state.online.filter((id) => id !== userId),
    })),
  clear: () => set({ online: [] }),
}));
