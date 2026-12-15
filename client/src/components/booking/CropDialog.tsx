import { useId, useState } from 'react';
import Cropper, { type Area, type Point } from 'react-easy-crop';
import toast from 'react-hot-toast';
import Button from '@/components/common/Button';
import Modal from '@/components/common/Modal';
import { cropImage } from '@/utils/cropImage';
import { getErrorMessage } from '@/utils/errors';

interface CropDialogProps {
  // Object URL of the picked file; the parent creates and revokes it
  image: string;
  onClose: () => void;
  onSave: (blob: Blob) => Promise<unknown>;
}

const ASPECT = 4 / 3;

// Drag or use the arrow keys to move the frame, the slider or the mouse wheel to zoom.
// The preview shows exactly the part that will be uploaded
export default function CropDialog({ image, onClose, onSave }: CropDialogProps) {
  const zoomId = useId();
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [area, setArea] = useState<{ percent: Area; pixels: Area } | null>(null);
  // Set in the click itself and kept until the upload ends, so a double click sends one request.
  // A failed upload keeps the dialog open with the same crop
  const [isSaving, setIsSaving] = useState(false);

  const save = async () => {
    if (!area) return;
    setIsSaving(true);
    try {
      await onSave(await cropImage(image, area.pixels));
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setIsSaving(false);
    }
  };

  // The preview is the same image moved and scaled so only the cropped part shows
  const scale = area ? 100 / area.percent.width : 1;
  const previewStyle = area && {
    width: '100%',
    transform: `translate(${-area.percent.x * scale}%, ${-area.percent.y * scale}%) scale(${scale})`,
  };

  return (
    // Closing is blocked while the upload runs, so a finished upload can't land unnoticed
    <Modal
      open
      title="Обрізати зображення"
      onClose={isSaving ? () => {} : onClose}
      className="max-w-2xl"
    >
      <div className="relative mt-4 h-64 overflow-hidden rounded bg-gray-900 sm:h-80">
        <Cropper
          image={image}
          crop={crop}
          zoom={zoom}
          aspect={ASPECT}
          onCropChange={setCrop}
          onZoomChange={setZoom}
          onCropAreaChange={(percent, pixels) => setArea({ percent, pixels })}
        />
      </div>
      <div className="mt-4 flex flex-wrap items-end gap-4">
        <div className="grow">
          <label htmlFor={zoomId} className="mb-1 block font-medium">
            Масштаб
          </label>
          <input
            id={zoomId}
            type="range"
            min={1}
            max={3}
            step={0.1}
            value={zoom}
            onChange={(event) => setZoom(Number(event.target.value))}
            className="w-full accent-primary-600"
          />
        </div>
        <figure>
          <figcaption className="mb-1 font-medium">Попередній перегляд</figcaption>
          <div className="relative aspect-4/3 w-32 overflow-hidden rounded border border-gray-300 dark:border-gray-700">
            {previewStyle && (
              <img
                src={image}
                alt="Обрізане зображення"
                className="absolute top-0 left-0 max-w-none origin-top-left"
                style={previewStyle}
              />
            )}
          </div>
        </figure>
      </div>
      <div className="mt-6 flex justify-end gap-3">
        <Button variant="secondary" onClick={onClose} disabled={isSaving}>
          Скасувати
        </Button>
        <Button onClick={save} isLoading={isSaving} disabled={!area}>
          Завантажити
        </Button>
      </div>
    </Modal>
  );
}
