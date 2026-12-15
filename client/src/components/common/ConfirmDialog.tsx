import { useState } from 'react';
import Button from '@/components/common/Button';
import Modal from '@/components/common/Modal';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onClose: () => void;
}

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Видалити',
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  // Set in the click itself: a mutation's isPending arrives a moment later, and a double click
  // in between would send a second request. The parent closes the dialog when it is done
  const [isConfirmed, setIsConfirmed] = useState(false);
  if (!open && isConfirmed) setIsConfirmed(false);
  // Callers often clear what the message is built from on close; keep it while the dialog fades out
  const [shownMessage, setShownMessage] = useState(message);
  if (open && message !== shownMessage) setShownMessage(message);

  return (
    <Modal open={open} title={title} onClose={onClose}>
      <p className="mt-3 wrap-anywhere">{shownMessage}</p>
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
    </Modal>
  );
}
