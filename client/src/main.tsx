import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Toaster } from 'react-hot-toast';
import App from '@/App';
import { queryClient } from '@/services/queryClient';
import '@/index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
      {/* Inline styles of the toasts are white; `!` makes the dark theme win */}
      <Toaster toastOptions={{ className: 'dark:bg-gray-800! dark:text-gray-100!' }} />
    </QueryClientProvider>
  </StrictMode>,
);
