import api from '@/services/api';
import type { Booking, ListParams, PaginatedResponse } from '@/types/api.types';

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
