import api from '@/services/api';
import type { ListParams, PaginatedResponse, User, UserDetails } from '@/types/api.types';

export interface UserBody {
  name: string;
  email: string;
  role: User['role'];
}

// The password is set only on create; it is never returned
export interface NewUserBody extends UserBody {
  password: string;
  bio?: string;
}

export async function getUsers(params: ListParams & { role?: string }, signal?: AbortSignal) {
  const response = await api.get<PaginatedResponse<UserDetails>>('/users', { params, signal });
  return response.data;
}

export async function getUser(id: string, signal?: AbortSignal) {
  const response = await api.get<UserDetails>(`/users/${id}`, { signal });
  return response.data;
}

export async function createUser(body: NewUserBody) {
  const response = await api.post<UserDetails>('/users', body);
  return response.data;
}

export async function updateUser(id: string, body: UserBody) {
  const response = await api.patch<UserDetails>(`/users/${id}`, body);
  return response.data;
}

export async function deleteUser(id: string) {
  await api.delete(`/users/${id}`);
}
