import { act, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { useSocketEvent } from '@/hooks/useSocketEvent';
import { listenerCount, serverEmit } from '@/test/socketMock';

vi.mock('@/services/socket', () => import('@/test/socketMock'));

function Counter({ label }: { label: string }) {
  const [count, setCount] = useState(0);
  useSocketEvent('resource:updated', () => setCount((value) => value + 1));
  return (
    <p>
      {label}: {count}
    </p>
  );
}

test('unmounting one subscriber removes only its own handler', () => {
  const first = render(<Counter label="Перший" />);
  render(<Counter label="Другий" />);
  expect(listenerCount('resource:updated')).toBe(2);

  first.unmount();
  expect(listenerCount('resource:updated')).toBe(1);

  act(() => serverEmit('resource:updated', { seq: 1, data: {} }));
  expect(screen.getByText('Другий: 1')).toBeInTheDocument();
});
