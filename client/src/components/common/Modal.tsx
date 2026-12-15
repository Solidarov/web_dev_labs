import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from '@headlessui/react';
import type { ReactNode } from 'react';

interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  className?: string;
  children: ReactNode;
}

// Headless UI keeps focus inside, closes on Escape or a click outside and returns focus to
// the button that opened it. Fades in and out unless the user prefers reduced motion
export default function Modal({
  open,
  title,
  onClose,
  className = 'max-w-md',
  children,
}: ModalProps) {
  return (
    <Dialog open={open} onClose={onClose} className="relative z-50">
      <DialogBackdrop
        transition
        className="fixed inset-0 bg-black/50 data-closed:opacity-0 motion-safe:transition-opacity"
      />
      <div className="fixed inset-0 flex items-center justify-center overflow-y-auto p-4">
        <DialogPanel
          transition
          className={`w-full rounded-lg bg-white p-6 text-gray-900 shadow-xl data-closed:scale-95 data-closed:opacity-0 motion-safe:transition dark:bg-gray-900 dark:text-gray-100 ${className}`}
        >
          <DialogTitle className="text-xl font-semibold wrap-anywhere">{title}</DialogTitle>
          {children}
        </DialogPanel>
      </div>
    </Dialog>
  );
}
