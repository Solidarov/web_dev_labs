import { useEffect, useRef, useState } from 'react';
import Button from '@/components/common/Button';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onClose: () => void;
}

// Native <dialog>: showModal() traps focus, darkens the page and closes on Escape
export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Видалити',
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  // Set in the click itself: a mutation's isPending arrives a moment later, and a double click
  // in between would send a second request. The parent closes the dialog when it is done
  const [isConfirmed, setIsConfirmed] = useState(false);
  if (!open && isConfirmed) setIsConfirmed(false);

  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog?.open) dialog?.showModal();
    if (!open && dialog?.open) dialog.close();
  }, [open]);

  return (
    // Escape fires `close` too, so the parent's state follows the dialog
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="confirm-title"
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-lg bg-white p-6 text-gray-900 shadow-xl backdrop:bg-black/50 dark:bg-gray-900 dark:text-gray-100"
    >
      <h2 id="confirm-title" className="text-xl font-semibold">
        {title}
      </h2>
      <p className="mt-3 wrap-anywhere">{message}</p>
      <div className="mt-6 flex justify-end gap-3">
        <Button variant="secondary" onClick={onClose}>
          Скасувати
        </Button>
        <Button
          variant="danger"
          isLoading={isConfirmed}
          onClick={() => {
            setIsConfirmed(true);
            onConfirm();
          }}
        >
          {confirmLabel}
        </Button>
      </div>
    </dialog>
  );
}
