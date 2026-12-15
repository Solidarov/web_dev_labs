import type { Notification } from '@/types/api.types';

// The server writes notifications in English; texts it doesn't know (an admin's batch
// message) are shown as they are
const MESSAGES: Record<string, string> = {
  'Booking confirmed': 'Бронювання підтверджено',
  'Your booking starts in 1 hour': 'Ваше бронювання почнеться за годину',
  'Your booking was changed by an administrator': 'Адміністратор змінив ваше бронювання',
  'Your booking was cancelled by an administrator': 'Адміністратор скасував ваше бронювання',
  'Your password was changed': 'Ваш пароль змінено',
  'New login to your account': 'Новий вхід у ваш обліковий запис',
  'Scheduled maintenance tonight from 22:00 to 23:00':
    'Планові технічні роботи сьогодні з 22:00 до 23:00',
  'New resources were added to the catalog': 'До каталогу додано нові ресурси',
  'Please rate your last booking': 'Оцініть ваше останнє бронювання',
};

export function notificationText(message: string) {
  return MESSAGES[message] ?? message;
}

export const NOTIFICATION_TYPES: Record<Notification['type'], string> = {
  booking: 'Бронювання',
  security: 'Безпека',
  system: 'Система',
};

export const NOTIFICATION_PRIORITIES = {
  low: { label: 'Низький пріоритет', variant: 'neutral' },
  normal: { label: 'Звичайний пріоритет', variant: 'primary' },
  high: { label: 'Високий пріоритет', variant: 'danger' },
} as const;
