export const NAV_LINKS = [
  { to: '/', label: 'Головна' },
  { to: '/about', label: 'Про сервіс' },
];

// Dashboard sections: sidebar links and dashboard cards. Hiding a link is not access control
export const SECTIONS = [
  { to: '/resources', label: 'Ресурси', description: 'Перегляд ресурсів і пошук за категоріями.' },
  { to: '/bookings', label: 'Бронювання', description: 'Ваші бронювання: створення та зміна.' },
  { to: '/notifications', label: 'Сповіщення', description: 'Нові та прочитані сповіщення.' },
  {
    to: '/categories',
    label: 'Категорії',
    description: 'Керування категоріями ресурсів.',
    adminOnly: true,
  },
  { to: '/users', label: 'Користувачі', description: 'Облікові записи та ролі.', adminOnly: true },
];
