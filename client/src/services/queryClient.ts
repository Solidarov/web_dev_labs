import { QueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { useAuthStore } from '@/stores/authStore';

// 4xx answers won't change on a retry; network and server errors may
function isClientError(error: Error) {
  const status = axios.isAxiosError(error) ? error.response?.status : undefined;
  return status !== undefined && status < 500;
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: (failureCount, error) => failureCount < 1 && !isClientError(error),
    },
  },
});

// Logout, an ended session or another user logging in: nobody sees the previous user's data
useAuthStore.subscribe((state, prev) => {
  if (state.user?.id !== prev.user?.id) queryClient.clear();
});
