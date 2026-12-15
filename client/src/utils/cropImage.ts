import type { Area } from 'react-easy-crop';

const MAX_FILE_SIZE = 5 * 1024 * 1024;
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
// Larger crops are scaled down: enough for a photo of a document, far below the size limit
const MAX_SIDE = 2000;

const toJpeg = (canvas: HTMLCanvasElement, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));

// Checked before cropping, so a wrong file never reaches the crop dialog or the API.
// Returns the message for the user, '' when the file is fine
export function checkImage(file: File) {
  if (!IMAGE_TYPES.includes(file.type)) return 'Підтримуються JPEG, PNG, WebP.';
  if (file.size > MAX_FILE_SIZE) return 'Файл більший за 5 МБ.';
  return '';
}

// The cropped part of an image (an object URL) as a JPEG no larger than the API's 5 MB limit
export async function cropImage(src: string, area: Area) {
  const image = new Image();
  image.src = src;
  await image.decode();

  const scale = Math.min(1, MAX_SIDE / Math.max(area.width, area.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(area.width * scale);
  canvas.height = Math.round(area.height * scale);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas is not available');
  // JPEG has no transparency: transparent PNG parts become white, not black
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(
    image,
    area.x,
    area.y,
    area.width,
    area.height,
    0,
    0,
    canvas.width,
    canvas.height,
  );

  for (const quality of [0.9, 0.75, 0.6]) {
    const blob = await toJpeg(canvas, quality);
    if (blob && blob.size <= MAX_FILE_SIZE) return blob;
  }
  throw new Error('Cropped image is too large');
}
