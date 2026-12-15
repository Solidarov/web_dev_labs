import { EditorContent, useEditor } from '@tiptap/react';
import { contentClass, extensions } from '@/components/editor/extensions';
import { toEditorHtml } from '@/utils/richText';

// Shows a saved description through the editor's read-only mode, never as raw HTML
export default function RichTextView({ html }: { html: string }) {
  const editor = useEditor(
    {
      extensions,
      content: toEditorHtml(html),
      editable: false,
      editorProps: { attributes: { class: contentClass } },
    },
    // A new editor when the description changes (e.g. after a live update)
    [html],
  );

  return <EditorContent editor={editor} />;
}
