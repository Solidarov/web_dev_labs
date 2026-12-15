import { htmlToText, toEditorHtml } from '@/utils/richText';

test('htmlToText gives only the words, never markup', () => {
  expect(htmlToText('<p>Зал <strong>на 20</strong> місць</p><ul><li>проєктор</li></ul>')).toBe(
    'Зал на 20 місць проєктор',
  );
  const text = htmlToText('<img src=x onerror=alert(1)><script>alert(2)</script><p>Опис</p>');
  expect(text).not.toMatch(/[<>]/);
  expect(text).not.toContain('onerror');
  expect(text).toBe('Опис');
});

test('htmlToText keeps an old plain-text description as it was', () => {
  expect(htmlToText('Рядок 1\nx<y && a>b')).toBe('Рядок 1 x<y && a>b');
});

test('toEditorHtml turns plain text into escaped paragraphs and leaves HTML alone', () => {
  expect(toEditorHtml('a<b>c\n<i>&')).toBe('<p>a&lt;b&gt;c</p><p>&lt;i&gt;&amp;</p>');
  expect(toEditorHtml('<p>Опис</p>')).toBe('<p>Опис</p>');
  expect(toEditorHtml('')).toBe('');
});
