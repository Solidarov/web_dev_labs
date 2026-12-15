import { useMutation } from '@tanstack/react-query';
import { lazy, Suspense, useEffect, useId, useState, type ChangeEvent } from 'react';
import toast from 'react-hot-toast';
import Button from '@/components/common/Button';
import { buttonClass } from '@/components/common/buttonClass';
import ConfirmDialog from '@/components/common/ConfirmDialog';
import { deleteAttachment, downloadAttachment, uploadAttachment } from '@/services/bookingService';
import { queryClient } from '@/services/queryClient';
import type { Attachment } from '@/types/api.types';
import { checkImage, IMAGE_TYPES } from '@/utils/cropImage';
import { getErrorMessage } from '@/utils/errors';

// react-easy-crop is loaded only when the user picks an image
const CropDialog = lazy(() => import('@/components/booking/CropDialog'));

// Files need the bearer token, so a thumbnail is a blob loaded through the API client and
// shown from an object URL, which is revoked when the thumbnail goes away
function Thumbnail({ bookingId, attachment }: { bookingId: string; attachment: Attachment }) {
  const [src, setSrc] = useState('');
  const [isFailed, setIsFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let url = '';
    downloadAttachment(bookingId, attachment.id, controller.signal)
      .then((blob) => {
        url = URL.createObjectURL(blob);
        setSrc(url);
      })
      .catch(() => {
        if (!controller.signal.aborted) setIsFailed(true);
      });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [bookingId, attachment.id]);

  const box = 'aspect-4/3 w-full rounded bg-gray-100 dark:bg-gray-800';
  if (isFailed) {
    return (
      <p className={`${box} flex items-center justify-center p-2 text-center text-sm`}>
        Файл недоступний
      </p>
    );
  }
  if (!src) return <div className={`${box} animate-pulse`} />;
  return (
    <img
      src={src}
      alt={attachment.originalName}
      onError={() => setIsFailed(true)}
      className={`${box} object-cover`}
    />
  );
}

// Other files (PDFs) are only downloaded: the browser saves the blob under its original name
function DownloadButton({ bookingId, attachment }: { bookingId: string; attachment: Attachment }) {
  const [isLoading, setIsLoading] = useState(false);
  const download = async () => {
    setIsLoading(true);
    try {
      const url = URL.createObjectURL(await downloadAttachment(bookingId, attachment.id));
      const link = document.createElement('a');
      link.href = url;
      link.download = attachment.originalName;
      link.click();
      // Some browsers start the download after click() returns
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      toast.error('Файл недоступний');
    } finally {
      setIsLoading(false);
    }
  };
  return (
    <Button
      variant="secondary"
      size="sm"
      isLoading={isLoading}
      onClick={download}
      aria-label={`Зберегти ${attachment.originalName}`}
    >
      Зберегти
    </Button>
  );
}

export default function Attachments({
  bookingId,
  attachments,
}: {
  bookingId: string;
  attachments: Attachment[];
}) {
  const inputId = useId();
  const [checkError, setCheckError] = useState('');
  const [picked, setPicked] = useState<{ url: string; name: string } | null>(null);
  const [toDelete, setToDelete] = useState<Attachment | null>(null);

  // The picked file's object URL lives while the crop dialog is open
  useEffect(() => {
    if (picked) return () => URL.revokeObjectURL(picked.url);
  }, [picked]);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['bookings', bookingId] });
  const remove = useMutation({
    mutationFn: (attachment: Attachment) => deleteAttachment(bookingId, attachment.id),
    onSuccess: () => toast.success('Файл видалено'),
    onError: (error) => toast.error(getErrorMessage(error)),
    // Also after an error: the file may already be gone, deleted in another tab
    onSettled: () => {
      setToDelete(null);
      refresh();
    },
  });

  const pick = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Cleared so picking the same file again fires change again
    event.target.value = '';
    if (!file) return;
    const error = checkImage(file);
    setCheckError(error);
    if (error) return;
    // A renamed or broken file has the right type but no picture: it never reaches the dialog
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.src = url;
    try {
      await image.decode();
    } catch {
      URL.revokeObjectURL(url);
      setCheckError('Не вдалося відкрити зображення.');
      return;
    }
    setPicked({ url, name: file.name });
  };

  // The upload is a JPEG under the picked file's name. Uploads send no live event, so the
  // booking is refreshed here. Errors go back to the dialog, which stays open
  const upload = async (blob: Blob) => {
    if (!picked) return;
    await uploadAttachment(bookingId, blob, `${picked.name.replace(/\.[^.]*$/, '')}.jpg`);
    toast.success('Зображення додано');
    setPicked(null);
    refresh();
  };

  return (
    <section aria-labelledby="attachments-title" className="mt-10">
      <h2 id="attachments-title" className="text-2xl font-semibold">
        Вкладення
      </h2>
      {attachments.length ? (
        <ul className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {attachments.map((attachment) => (
            <li key={attachment.id} className="flex flex-col gap-2">
              {attachment.mimetype.startsWith('image/') ? (
                <Thumbnail bookingId={bookingId} attachment={attachment} />
              ) : (
                <p className="flex aspect-4/3 w-full items-center justify-center rounded bg-gray-100 text-lg font-semibold dark:bg-gray-800">
                  PDF
                </p>
              )}
              <p className="text-sm wrap-anywhere">{attachment.originalName}</p>
              <div className="flex flex-wrap gap-2">
                {!attachment.mimetype.startsWith('image/') && (
                  <DownloadButton bookingId={bookingId} attachment={attachment} />
                )}
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => setToDelete(attachment)}
                  aria-label={`Видалити ${attachment.originalName}`}
                >
                  Видалити
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-gray-600 dark:text-gray-400">Вкладень немає.</p>
      )}

      <div className="mt-6">
        {/* The native file input's text follows the browser's language, so it is hidden
            and its label is the visible button */}
        <label
          className={`${buttonClass()} has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary-500`}
        >
          Додати зображення
          <input
            type="file"
            accept={IMAGE_TYPES.join(',')}
            onChange={pick}
            aria-describedby={`${inputId}-hint ${inputId}-error`}
            aria-invalid={checkError ? true : undefined}
            className="sr-only"
          />
        </label>
        <p id={`${inputId}-hint`} className="mt-1 text-sm text-gray-600 dark:text-gray-400">
          JPEG, PNG або WebP, до 5 МБ.
        </p>
        {checkError && (
          <p
            id={`${inputId}-error`}
            role="alert"
            className="mt-1 text-sm text-red-700 dark:text-red-400"
          >
            {checkError}
          </p>
        )}
      </div>

      {picked && (
        <Suspense fallback={null}>
          <CropDialog image={picked.url} onClose={() => setPicked(null)} onSave={upload} />
        </Suspense>
      )}
      <ConfirmDialog
        open={toDelete !== null}
        title="Видалити файл?"
        message={`Файл «${toDelete?.originalName}» буде видалено.`}
        onConfirm={() => toDelete && remove.mutate(toDelete)}
        onClose={() => setToDelete(null)}
      />
    </section>
  );
}
