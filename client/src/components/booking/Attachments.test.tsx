import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Toaster } from 'react-hot-toast';
import Attachments from '@/components/booking/Attachments';
import { queryClient } from '@/services/queryClient';
import { mockServer } from '@/test/mockServer';
import type { Attachment } from '@/types/api.types';

// jsdom has no layout, image decoding, canvas or object URLs. These stubs stand in for the
// browser; the crop library, the dialog and the upload code run for real
let urls = 0;
const createObjectURL = vi.fn(() => `blob:test/${++urls}`);
const revokeObjectURL = vi.fn();
Object.assign(URL, { createObjectURL, revokeObjectURL });
Element.prototype.getBoundingClientRect = () => new DOMRect(0, 0, 400, 300);
Object.defineProperties(HTMLImageElement.prototype, {
  naturalWidth: { get: () => 800 },
  naturalHeight: { get: () => 600 },
  decode: { value: () => Promise.resolve(), writable: true },
});
Object.assign(HTMLCanvasElement.prototype, {
  getContext: () => ({ fillRect() {}, drawImage() {} }),
  toBlob: (callback: BlobCallback) => callback(new Blob(['jpeg'], { type: 'image/jpeg' })),
});

const photo: Attachment = {
  id: 'f1',
  originalName: 'scan.png',
  mimetype: 'image/png',
  size: 1000,
  uploadedAt: '2026-12-01T10:00:00.000Z',
};

beforeEach(() => {
  queryClient.clear();
  vi.clearAllMocks();
  urls = 0;
});

function renderAttachments(attachments: Attachment[] = []) {
  return render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <Attachments bookingId="b1" attachments={attachments} />
    </QueryClientProvider>,
  );
}

// The user may switch the file dialog to "All files", so `accept` is not relied on
const setup = () => userEvent.setup({ applyAccept: false });
const input = () => screen.getByLabelText('Додати зображення');
const png = new File(['png'], 'photo.png', { type: 'image/png' });

// Opens the crop dialog for a PNG and lets the cropper measure the loaded image
async function openCrop(user: ReturnType<typeof setup>) {
  await user.upload(input(), png);
  const dialog = await screen.findByRole('dialog', { name: 'Обрізати зображення' });
  fireEvent.load(dialog.querySelector('img')!);
  return dialog;
}

test('a GIF or a file over 5 MB is rejected before cropping, nothing is sent', async () => {
  const user = setup();
  const requests = mockServer(() => [201, []]);
  renderAttachments();

  await user.upload(input(), new File(['gif'], 'a.gif', { type: 'image/gif' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Підтримуються JPEG, PNG, WebP.');

  const big = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'big.png', { type: 'image/png' });
  await user.upload(input(), big);
  expect(screen.getByRole('alert')).toHaveTextContent('Файл більший за 5 МБ.');

  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(createObjectURL).not.toHaveBeenCalled();
  expect(requests).toHaveLength(0);
});

test('a file that is not a real image is rejected before cropping and its URL freed', async () => {
  const user = setup();
  const requests = mockServer(() => [201, []]);
  vi.spyOn(HTMLImageElement.prototype, 'decode').mockRejectedValueOnce(new Error('broken'));
  renderAttachments();

  await user.upload(input(), png);

  expect(await screen.findByRole('alert')).toHaveTextContent('Не вдалося відкрити зображення.');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(revokeObjectURL).toHaveBeenCalledWith('blob:test/1');
  expect(requests).toHaveLength(0);
});

test('a double click on "Завантажити" uploads the crop once as a JPEG', async () => {
  const user = setup();
  // The server answers only after both clicks
  let answer = () => {};
  const held = new Promise<void>((resolve) => (answer = resolve));
  const requests = mockServer(async () => {
    await held;
    return [201, []];
  });
  renderAttachments();
  const dialog = await openCrop(user);

  await user.dblClick(within(dialog).getByRole('button', { name: 'Завантажити' }));
  answer();

  expect(await screen.findByText('Зображення додано')).toBeInTheDocument();
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  const posts = requests.filter((request) => request.method === 'post');
  expect(posts).toHaveLength(1);
  expect(posts[0].url).toBe('/bookings/b1/attachments');
  const file = (posts[0].data as FormData).get('files') as File;
  expect(file.name).toBe('photo.jpg');
  expect(file.type).toBe('image/jpeg');
  // The picked file's URL is freed once the dialog is gone
  expect(revokeObjectURL).toHaveBeenCalledWith('blob:test/1');
});

test('a failed upload shows the error and keeps the dialog open', async () => {
  const user = setup();
  mockServer(() => [413, { error: 'File too large' }]);
  renderAttachments();
  const dialog = await openCrop(user);

  await user.click(within(dialog).getByRole('button', { name: 'Завантажити' }));

  expect(await screen.findByText('Файл більший за 5 МБ.')).toBeInTheDocument();
  expect(screen.getByRole('dialog', { name: 'Обрізати зображення' })).toBeInTheDocument();
  expect(within(dialog).getByRole('button', { name: 'Завантажити' })).toBeEnabled();
});

test('Escape closes the crop dialog, uploads nothing and frees the picked file', async () => {
  const user = setup();
  const requests = mockServer(() => [201, []]);
  renderAttachments();
  await openCrop(user);

  await user.keyboard('{Escape}');

  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(revokeObjectURL).toHaveBeenCalledWith('blob:test/1');
  expect(requests).toHaveLength(0);
});

test('a thumbnail is loaded through the API and its URL is revoked on unmount', async () => {
  const requests = mockServer(() => [200, new Blob(['png'], { type: 'image/png' })]);
  const { unmount } = renderAttachments([photo]);

  const image = await screen.findByRole('img', { name: 'scan.png' });
  const url = image.getAttribute('src');
  expect(url).toMatch(/^blob:/);
  expect(requests[0].url).toBe('/bookings/b1/attachments/f1');

  unmount();
  expect(revokeObjectURL).toHaveBeenCalledWith(url);
});

test('deleting asks first and a double click sends one DELETE', async () => {
  const user = userEvent.setup();
  let answer = () => {};
  const held = new Promise<void>((resolve) => (answer = resolve));
  const requests = mockServer(async (config) => {
    if (config.method !== 'delete') return [200, new Blob(['png'], { type: 'image/png' })];
    await held;
    return [204];
  });
  renderAttachments([photo]);

  await user.click(screen.getByRole('button', { name: 'Видалити scan.png' }));
  const dialog = screen.getByRole('dialog', { name: 'Видалити файл?' });
  await user.dblClick(within(dialog).getByRole('button', { name: 'Видалити' }));
  answer();

  expect(await screen.findByText('Файл видалено')).toBeInTheDocument();
  const deletes = requests.filter((request) => request.method === 'delete');
  expect(deletes).toHaveLength(1);
  expect(deletes[0].url).toBe('/bookings/b1/attachments/f1');
});

test('a file missing on the server shows "Файл недоступний"', async () => {
  mockServer(() => [404, { error: 'Not found' }]);
  renderAttachments([photo]);
  expect(await screen.findByText('Файл недоступний')).toBeInTheDocument();
  expect(screen.queryByRole('img')).not.toBeInTheDocument();
});
