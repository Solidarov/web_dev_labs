import api from '@/services/api';
import type { Attachment, Booking, ListParams, PaginatedResponse } from '@/types/api.types';

// Times are UTC ISO strings. An edit always sends both: the API doesn't check one new time
// against the stored other one
export interface BookingBody {
  resourceId: string;
  startTime: string;
  endTime: string;
}

export interface BookingListParams extends ListParams {
  resourceId?: string;
  from?: string;
  to?: string;
}

export async function getBookings(params: BookingListParams, signal?: AbortSignal) {
  const response = await api.get<PaginatedResponse<Booking>>('/bookings', { params, signal });
  return response.data;
}

export async function getBooking(id: string, signal?: AbortSignal) {
  const response = await api.get<Booking>(`/bookings/${id}`, { signal });
  return response.data;
}

export async function createBooking(body: BookingBody) {
  const response = await api.post<Booking>('/bookings', body);
  return response.data;
}

export async function updateBooking(id: string, body: BookingBody) {
  const response = await api.patch<Booking>(`/bookings/${id}`, body);
  return response.data;
}

export async function deleteBooking(id: string) {
  await api.delete(`/bookings/${id}`);
}

// Attachments are private: only the booking's owner or an admin gets them, others get 404.
// The answer is the booking's full list of attachments
export async function uploadAttachment(bookingId: string, file: Blob, fileName: string) {
  const body = new FormData();
  body.append('files', file, fileName);
  const response = await api.post<Attachment[]>(`/bookings/${bookingId}/attachments`, body);
  return response.data;
}

// A file needs the bearer token, so it is loaded as a blob, never through <img src>
export async function downloadAttachment(bookingId: string, fileId: string, signal?: AbortSignal) {
  const response = await api.get<Blob>(`/bookings/${bookingId}/attachments/${fileId}`, {
    responseType: 'blob',
    signal,
  });
  return response.data;
}

export async function deleteAttachment(bookingId: string, fileId: string) {
  await api.delete(`/bookings/${bookingId}/attachments/${fileId}`);
}
