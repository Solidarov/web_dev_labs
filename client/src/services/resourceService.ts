import api from '@/services/api';
import type { PaginatedResponse, Resource } from '@/types/api.types';

interface ResourceParams {
  page?: number;
  limit?: number;
}

export async function getResources(params: ResourceParams, signal?: AbortSignal) {
  const response = await api.get<PaginatedResponse<Resource>>('/resources', { params, signal });
  return response.data;
}
