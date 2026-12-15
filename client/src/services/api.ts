import axios, { type InternalAxiosRequestConfig } from 'axios';
import toast from 'react-hot-toast';
import { useAuthStore } from '@/stores/authStore';
import type { Tokens } from '@/types/api.types';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  timeout: 10_000,
  // Every request goes to baseURL, so the token can't be sent to another site
  allowAbsoluteUrls: false,
});

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Refresh tokens are single-use, so only one refresh may run at a time, in all tabs together.
// Requests that waited for the lock find a new token and only retry. Returns whether to retry.
function refreshTokens(sentAuthorization: unknown) {
  const refresh = async () => {
    // Another tab may have refreshed or logged out while this one waited
    await useAuthStore.persist.rehydrate();
    const { accessToken, refreshToken, setTokens, logout } = useAuthStore.getState();
    if (!refreshToken) return false;
    if (sentAuthorization !== `Bearer ${accessToken}`) return true;
    try {
      const { data } = await api.post<Tokens>('/auth/refresh', { refreshToken });
      setTokens(data);
      return true;
    } catch (error) {
      if (!axios.isAxiosError(error) || error.response?.status !== 401) throw error;
      logout();
      toast.error('Сесія завершилась. Увійдіть знову.');
      return false;
    }
  };
  // Web Locks exist only on HTTPS and localhost; over plain HTTP (a phone on the LAN IP)
  // the refresh runs without the cross-tab lock
  return navigator.locks ? navigator.locks.request('auth-refresh', refresh) : refresh();
}

// The socket refreshes through the same lock, so it and the HTTP 401s share one refresh call.
// `usedToken` is the access token that was rejected: if the store already has a newer one,
// nothing is sent
export function refreshSession(usedToken: string) {
  return refreshTokens(`Bearer ${usedToken}`);
}

type RetryConfig = InternalAxiosRequestConfig & { retried?: boolean };

// 401 means the access token expired, except in /auth/*, where it can mean a wrong password
api.interceptors.response.use(undefined, async (error) => {
  const config: RetryConfig | undefined = error.config;
  if (
    error.response?.status !== 401 ||
    !config ||
    config.retried ||
    config.url?.startsWith('/auth/') ||
    !useAuthStore.getState().refreshToken
  ) {
    throw error;
  }
  config.retried = true;
  if (!(await refreshTokens(config.headers.Authorization))) throw error;
  return api(config);
});

export default api;
