import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Toaster } from 'react-hot-toast';
import App from '@/App';
import { queryClient } from '@/services/queryClient';
import '@/index.css';

// After a deploy, a tab that stayed open asks for page chunks that no longer exist: reload it
// once to get the new version. Offline, or again within a minute, the error is shown instead
window.addEventListener('vite:preloadError', (event) => {
  const last = Number(sessionStorage.getItem('chunk-reload-at'));
  if (!navigator.onLine || Date.now() - last < 60_000) return;
  sessionStorage.setItem('chunk-reload-at', String(Date.now()));
  event.preventDefault();
  window.location.reload();
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
      {/* Inline styles of the toasts are white; `!` makes the dark theme win */}
      <Toaster toastOptions={{ className: 'dark:bg-gray-800! dark:text-gray-100!' }} />
    </QueryClientProvider>
  </StrictMode>,
);
