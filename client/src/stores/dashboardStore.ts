import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface DashboardState {
  // Section paths in the order the user dragged them to
  order: string[];
  setOrder: (order: string[]) => void;
}

// Kept per device in localStorage: the API has no place for it
export const useDashboardStore = create<DashboardState>()(
  persist(
    (set) => ({
      order: [],
      setOrder: (order) => set({ order }),
    }),
    { name: 'dashboard-order' },
  ),
);

// The saved order first, skipping paths the user can't see or that no longer exist, then the
// sections that are not saved yet (new ones) in their default order
export function sortSections<T extends { to: string }>(sections: T[], order: string[]) {
  const saved = order.flatMap((to) => sections.filter((section) => section.to === to));
  return [...saved, ...sections.filter((section) => !order.includes(section.to))];
}
