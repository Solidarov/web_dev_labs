import api from '@/services/api';
import type { ListParams, PaginatedResponse, Resource } from '@/types/api.types';

type CategoryIds = { id: string }[];

// `connect` adds categories (create); `set` replaces them all, so an edit can also remove them
export interface ResourceBody {
  name: string;
  description: string;
  categories: { connect: CategoryIds } | { set: CategoryIds };
}

export async function getResources(
  params: ListParams & { categoryId?: string },
  signal?: AbortSignal,
) {
  const response = await api.get<PaginatedResponse<Resource>>('/resources', { params, signal });
  return response.data;
}

export async function getResource(id: string, signal?: AbortSignal) {
  const response = await api.get<Resource>(`/resources/${id}`, { signal });
  return response.data;
}

export async function createResource(body: ResourceBody) {
  const response = await api.post<Resource>('/resources', body);
  return response.data;
}

export async function updateResource(id: string, body: ResourceBody) {
  const response = await api.patch<Resource>(`/resources/${id}`, body);
  return response.data;
}

export async function deleteResource(id: string) {
  await api.delete(`/resources/${id}`);
}
