import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import ConfirmDialog from '@/components/common/ConfirmDialog';

// A page that opens the dialog and closes it on onClose, as the real callers do
function Page({ onConfirm }: { onConfirm: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Видалити запис</button>
      <ConfirmDialog
        open={open}
        title="Видалити запис?"
        message="Запис буде видалено."
        onConfirm={onConfirm}
        onClose={() => setOpen(false)}
      />
    </>
  );
}

test('opens on click and confirms once on a double click', async () => {
  const user = userEvent.setup();
  const onConfirm = vi.fn();
  render(<Page onConfirm={onConfirm} />);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Видалити запис' }));
  const dialog = screen.getByRole('dialog', { name: 'Видалити запис?' });
  expect(dialog).toHaveTextContent('Запис буде видалено.');

  await user.dblClick(within(dialog).getByRole('button', { name: 'Видалити' }));
  expect(onConfirm).toHaveBeenCalledTimes(1);
});

test('Escape closes the dialog without confirming', async () => {
  const user = userEvent.setup();
  const onConfirm = vi.fn();
  render(<Page onConfirm={onConfirm} />);
  await user.click(screen.getByRole('button', { name: 'Видалити запис' }));
  expect(screen.getByRole('dialog')).toBeInTheDocument();

  await user.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(onConfirm).not.toHaveBeenCalled();
});
