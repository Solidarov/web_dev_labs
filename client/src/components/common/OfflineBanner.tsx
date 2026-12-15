import { useSyncExternalStore } from 'react';

function subscribe(onChange: () => void) {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
}

// Explains why requests fail while the device is offline. The status region is always in the
// page, so screen readers announce the text when it appears
export default function OfflineBanner() {
  const isOnline = useSyncExternalStore(subscribe, () => navigator.onLine);

  return (
    <div role="status">
      {!isOnline && (
        <p className="bg-amber-100 px-4 py-2 text-center text-amber-900 dark:bg-amber-900 dark:text-amber-100">
          Немає з’єднання з інтернетом. Показано збережені дані, зміни недоступні.
        </p>
      )}
    </div>
  );
}
