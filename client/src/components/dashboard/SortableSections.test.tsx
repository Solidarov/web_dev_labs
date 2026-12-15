import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import SortableSections from '@/components/dashboard/SortableSections';
import { SECTIONS } from '@/constants/navigation';
import { useDashboardStore } from '@/stores/dashboardStore';

// A regular user's sections: resources, bookings, notifications
const userSections = SECTIONS.filter((section) => !section.adminOnly);

// The order saved by an earlier visit on this device, as zustand's persist stores it
async function savedOrder(order: string[]) {
  localStorage.setItem('dashboard-order', JSON.stringify({ state: { order }, version: 0 }));
  await useDashboardStore.persist.rehydrate();
}

function cardTitles() {
  render(
    <MemoryRouter>
      <SortableSections sections={userSections} />
    </MemoryRouter>,
  );
  return screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent);
}

test('restores the saved order after a reload', async () => {
  await savedOrder(['/notifications', '/bookings', '/resources']);
  expect(cardTitles()).toEqual(['Сповіщення', 'Бронювання', 'Ресурси']);
});

test("drops paths the user can't see and appends sections missing from the saved order", async () => {
  // Saved by an admin on this device, before "Сповіщення" existed, with a removed page
  await savedOrder(['/users', '/bookings', '/old-page', '/categories', '/resources']);
  expect(cardTitles()).toEqual(['Бронювання', 'Ресурси', 'Сповіщення']);
});
