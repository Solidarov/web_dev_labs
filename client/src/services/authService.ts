import api from '@/services/api';
import { useAuthStore } from '@/stores/authStore';
import type { AuthResponse } from '@/types/api.types';
import type { LoginValues, RegisterValues } from '@/schemas/auth.schema';

export async function login(values: LoginValues) {
  const response = await api.post<AuthResponse>('/auth/login', values);
  return response.data;
}

export async function register({ name, email, password }: RegisterValues) {
  const response = await api.post<AuthResponse>('/auth/register', { name, email, password });
  return response.data;
}

// The local session ends at once; the server call only revokes the refresh token
export function logout() {
  const { refreshToken, logout } = useAuthStore.getState();
  logout();
  if (refreshToken) api.post('/auth/logout', { refreshToken }).catch(() => {});
}
