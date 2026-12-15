import StarterKit from '@tiptap/starter-kit';

// The same schema for the editor and the view: whatever it doesn't know (images, scripts, event
// attributes) is dropped when HTML is loaded. Links are off, so no saved URL can be clicked
export const extensions = [StarterKit.configure({ link: false })];

// Tailwind resets lists and margins; this brings them back inside the editor and the view
export const contentClass =
  'wrap-anywhere [&_ol]:list-decimal [&_ol]:pl-6 [&_p:not(:first-child)]:mt-2 [&_ul]:list-disc [&_ul]:pl-6';
