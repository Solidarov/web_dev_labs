import api from '@/services/api';
import type { Category, ListParams, PaginatedResponse } from '@/types/api.types';
import type { CategoryValues } from '@/schemas/category.schema';

export async function getCategories(params: ListParams, signal?: AbortSignal) {
  const response = await api.get<PaginatedResponse<Category>>('/categories', { params, signal });
  return response.data;
}

export async function getCategory(id: string, signal?: AbortSignal) {
  const response = await api.get<Category>(`/categories/${id}`, { signal });
  return response.data;
}

export async function createCategory(values: CategoryValues) {
  const response = await api.post<Category>('/categories', values);
  return response.data;
}

export async function updateCategory(id: string, values: CategoryValues) {
  const response = await api.patch<Category>(`/categories/${id}`, values);
  return response.data;
}

export async function deleteCategory(id: string) {
  await api.delete(`/categories/${id}`);
}
