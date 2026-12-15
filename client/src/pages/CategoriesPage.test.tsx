import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import CategoriesPage from '@/pages/CategoriesPage';
import { deleteCategory, getCategories } from '@/services/categoryService';
import { queryClient } from '@/services/queryClient';
import type { ListParams } from '@/types/api.types';

vi.mock('@/services/categoryService');

// 12 categories, 10 per page
vi.mocked(getCategories).mockImplementation(async (params: ListParams) => {
  const page = params.page ?? 1;
  const all = Array.from({ length: 12 }, (_, i) => ({
    id: `c${i + 1}`,
    name: `Категорія ${i + 1}`,
  }));
  return {
    data: all.slice((page - 1) * 10, page * 10),
    meta: { page, limit: 10, total: 12, totalPages: 2 },
  };
});

beforeEach(() => queryClient.clear());

function renderPage() {
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/categories']}>
        <CategoriesPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

test('shows page 1 and loads page 2 on "Далі"', async () => {
  const user = userEvent.setup();
  renderPage();
  expect(await screen.findByText('Категорія 1')).toBeInTheDocument();
  expect(screen.getByText('Сторінка 1 з 2')).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Далі' }));

  expect(await screen.findByText('Категорія 11')).toBeInTheDocument();
  expect(screen.queryByText('Категорія 1')).not.toBeInTheDocument();
  expect(getCategories).toHaveBeenLastCalledWith(
    expect.objectContaining({ page: 2 }),
    expect.anything(),
  );
});

test('deletes a category only after confirmation', async () => {
  const user = userEvent.setup();
  renderPage();
  const row = (await screen.findByText('Категорія 2')).parentElement!;

  await user.click(within(row).getByRole('button', { name: 'Видалити' }));
  expect(deleteCategory).not.toHaveBeenCalled();
  const dialog = screen.getByRole('dialog', { name: 'Видалити категорію?' });

  await user.click(within(dialog).getByRole('button', { name: 'Видалити' }));
  expect(deleteCategory).toHaveBeenCalledTimes(1);
  expect(deleteCategory).toHaveBeenCalledWith('c2');
});
