import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react';
import { contentClass, extensions } from '@/components/editor/extensions';
import { toEditorHtml } from '@/utils/richText';

interface RichTextEditorProps {
  // Read once, when the editor is created: afterwards only the editor changes it
  value: string;
  onChange: (html: string) => void;
  labelId: string;
  errorId: string;
}

const tools = [
  {
    name: 'bold',
    label: 'Жирний',
    text: 'B',
    style: 'font-bold',
    run: (e: Editor) => e.chain().focus().toggleBold(),
  },
  {
    name: 'italic',
    label: 'Курсив',
    text: 'I',
    style: 'italic',
    run: (e: Editor) => e.chain().focus().toggleItalic(),
  },
  {
    name: 'bulletList',
    label: 'Маркований список',
    text: '•',
    style: '',
    run: (e: Editor) => e.chain().focus().toggleBulletList(),
  },
  {
    name: 'orderedList',
    label: 'Нумерований список',
    text: '1.',
    style: '',
    run: (e: Editor) => e.chain().focus().toggleOrderedList(),
  },
];

// HTML editor with a small toolbar. An emptied editor reports '', not '<p></p>'
export default function RichTextEditor({ value, onChange, labelId, errorId }: RichTextEditorProps) {
  const editor = useEditor({
    extensions,
    content: toEditorHtml(value),
    editorProps: {
      attributes: {
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-labelledby': labelId,
        // Points nowhere until an error is shown
        'aria-describedby': errorId,
        class: `min-h-32 px-3 py-2 focus:outline-2 focus:outline-primary-500 ${contentClass}`,
      },
    },
    onUpdate: ({ editor }) => onChange(editor.isEmpty ? '' : editor.getHTML()),
  });
  // Re-renders the toolbar only when the active marks or lists change
  const active = useEditorState({
    editor,
    selector: ({ editor }) => tools.map((tool) => editor.isActive(tool.name)),
  });

  return (
    <div className="rounded border border-gray-500 dark:bg-gray-800">
      <div
        role="group"
        aria-label="Форматування"
        className="flex gap-1 border-b border-gray-500 p-1"
      >
        {tools.map((tool, i) => (
          <button
            key={tool.name}
            type="button"
            aria-label={tool.label}
            title={tool.label}
            aria-pressed={active[i]}
            onClick={() => tool.run(editor).run()}
            className={`min-w-9 cursor-pointer rounded px-2 py-1 hover:bg-gray-200 aria-pressed:bg-primary-600 aria-pressed:text-white dark:hover:bg-gray-700 ${tool.style}`}
          >
            {tool.text}
          </button>
        ))}
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}
