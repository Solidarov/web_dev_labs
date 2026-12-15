import { render, screen } from '@testing-library/react';
import RichTextView from '@/components/editor/RichTextView';

test('a description with an image handler or a script shows only its text', async () => {
  const { container } = render(
    <RichTextView
      html={'<img src=x onerror="alert(1)"><script>alert(2)</script><p><strong>Зал</strong></p>'}
    />,
  );

  expect(await screen.findByText('Зал')).toBeInTheDocument();
  expect(container.querySelector('img, script, [onerror]')).toBeNull();
  expect(container).not.toHaveTextContent('alert');
});

test('an old plain-text description is shown as paragraphs, markup-like text as text', async () => {
  const { container } = render(<RichTextView html={'Рядок 1\n<b>Рядок 2</b>'} />);

  expect(await screen.findByText('<b>Рядок 2</b>')).toBeInTheDocument();
  expect(container.querySelectorAll('p')).toHaveLength(2);
  expect(container.querySelector('b')).toBeNull();
});
