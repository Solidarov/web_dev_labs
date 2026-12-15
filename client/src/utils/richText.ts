const escapes: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;' };

// Descriptions saved before the editor existed are plain text. One that doesn't start with a tag
// becomes one escaped paragraph per line, so the editor and the view show it as it was typed
export function toEditorHtml(text: string) {
  if (!text || /^\s*</.test(text)) return text;
  return text
    .split(/\r?\n/)
    .map((line) => `<p>${line.replace(/[&<>]/g, (char) => escapes[char])}</p>`)
    .join('');
}

// The words of a description for a card. DOMParser builds an inert document: its scripts don't
// run and its images don't load. Only the text comes out, and it is rendered as text, never as HTML
export function htmlToText(html: string) {
  const { body } = new DOMParser().parseFromString(toEditorHtml(html), 'text/html');
  // Code isn't words (the editor never makes it, but the API accepts any HTML)
  body.querySelectorAll('script, style').forEach((code) => code.remove());
  // Keeps the words of neighbouring paragraphs and list items apart
  body.querySelectorAll('p, li').forEach((block) => block.append(' '));
  return (body.textContent ?? '').replace(/\s+/g, ' ').trim();
}
