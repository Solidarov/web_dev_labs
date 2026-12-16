// Demo data: npm run db:seed (local DB), or with DATABASE_URL and SEED_PASSWORD set (remote DB)
require('dotenv/config');

// The default password is public, so a remote DB needs its own strong one
const { hostname } = new URL(process.env.DATABASE_URL);
const isLocal = ['localhost', '127.0.0.1'].includes(hostname);
const seedPassword = process.env.SEED_PASSWORD;
if (seedPassword !== undefined && seedPassword.length < 12) {
  console.error('SEED_PASSWORD must be at least 12 characters');
  process.exit(1);
}
if (!isLocal && !seedPassword) {
  console.error(`Refusing to seed ${hostname}: set SEED_PASSWORD to seed a remote DB`);
  process.exit(1);
}

const prisma = require('../src/utils/prisma');
const redis = require('../src/utils/redis');
const cache = require('../src/utils/cache');
const { hashPassword } = require('../src/utils/auth');

const users = [
  { email: 'admin@example.com', name: 'Адміністратор', role: 'admin' },
  { email: 'user@example.com', name: 'Олена Коваль', role: 'user' },
  { email: 'user2@example.com', name: 'Іван Петренко', role: 'user' },
];

const categories = ['Переговорні', 'Аудиторії', 'Лабораторії', 'Обладнання', 'Спорт', 'Коворкінг'];

// [name, description, category indexes]
const resources = [
  ['Переговорна 101', 'Кімната на 6 осіб з телевізором', [0]],
  ['Переговорна 102', 'Кімната на 8 осіб з проєктором', [0, 3, 5]],
  ['Переговорна 201', 'Тиха кімната на 4 особи', [0, 5]],
  ['Переговорна 202', 'Кімната на 10 осіб з відеозв’язком', [0, 3]],
  ['Мала переговорна', 'Кімната на 2 особи для дзвінків', [0, 5]],
  ['Аудиторія 301', 'Лекційна аудиторія на 60 місць', [1]],
  ['Аудиторія 302', 'Аудиторія на 30 місць з дошкою', [1]],
  ['Аудиторія 303', 'Аудиторія на 40 місць з проєктором', [1, 3]],
  ['Актова зала', 'Зала на 200 місць зі сценою', [1]],
  ['Семінарська 105', 'Кімната на 20 місць для семінарів', [1, 0]],
  ['Комп’ютерний клас 1', '20 комп’ютерів з Linux', [2, 1, 3]],
  ['Комп’ютерний клас 2', '16 комп’ютерів з Windows', [2, 1]],
  ['Лабораторія електроніки', 'Паяльні станції та осцилографи', [2]],
  ['Лабораторія робототехніки', 'Набори Arduino і 3D-принтер', [2, 3]],
  ['Хімічна лабораторія', 'Витяжні шафи та реактиви', [2]],
  ['Проєктор Epson', 'Переносний проєктор з HDMI', [3]],
  ['Ноутбук Lenovo', 'Ноутбук для презентацій', [3]],
  ['Камера Sony', 'Відеокамера зі штативом', [3]],
  ['Мікрофон Rode', 'USB-мікрофон для записів', [3]],
  ['VR-шолом Quest', 'Шолом віртуальної реальності', [3, 2, 5]],
  ['Спортзал', 'Великий зал для ігор з м’ячем', [4]],
  ['Тренажерний зал', 'Тренажери та вільні ваги', [4]],
  ['Тенісний корт', 'Відкритий корт з покриттям хард', [4]],
  ['Басейн, доріжка 1', 'Доріжка 25 метрів', [4]],
  ['Зал для йоги', 'Килимки та дзеркала', [4, 5]],
  ['Коворкінг, стіл 1', 'Стіл біля вікна з монітором', [5]],
  ['Коворкінг, стіл 2', 'Стіл з двома моніторами', [5, 3]],
  ['Коворкінг, стіл 3', 'Стоячий стіл', [5]],
  ['Кабінка для дзвінків', 'Звукоізольована кабінка на одну особу', [5, 0]],
  ['Лаунж-зона', 'Дивани та кавомашина', [5]],
];

// [message, type, priority], cycled to 25 notifications per user, newest first
const notificationTemplates = [
  ['Booking confirmed', 'booking', 'normal'],
  ['Your booking starts in 1 hour', 'booking', 'normal'],
  ['Your booking was changed by an administrator', 'booking', 'high'],
  ['Scheduled maintenance tonight from 22:00 to 23:00', 'system', 'low'],
  ['New login to your account', 'security', 'normal'],
  ['Your booking was cancelled by an administrator', 'booking', 'high'],
  ['New resources were added to the catalog', 'system', 'low'],
  ['Your password was changed', 'security', 'high'],
  ['Please rate your last booking', 'system', 'low'],
];

const HOUR = 3600000;
const DAY = 24 * HOUR;
const today = new Date(new Date().toISOString().slice(0, 10)); // midnight UTC

// 12 bookings per user, from 6 days ago to 5 days ahead; every booking has its own resource
const bookingsFor = (userId, offset, resourceIds) =>
  Array.from({ length: 12 }, (_, i) => {
    const startTime = new Date(today.getTime() + (i - 6) * DAY + (8 + (i % 4) * 2) * HOUR);
    return {
      userId,
      resourceId: resourceIds[offset + i],
      startTime,
      endTime: new Date(startTime.getTime() + (1 + (i % 2)) * HOUR),
    };
  });

const seed = async () => {
  const password = await hashPassword(seedPassword ?? 'password123');
  const saved = [];
  for (const user of users)
    saved.push(
      await prisma.user.upsert({
        where: { email: user.email },
        update: { password, role: user.role },
        create: { ...user, password },
      }),
    );
  const shown = seedPassword ? 'SEED_PASSWORD' : 'password123';
  console.log(`Users: ${users.map((u) => u.email).join(', ')} (password: ${shown})`);

  for (const user of saved) {
    if (await prisma.notification.count({ where: { userId: user.id } })) {
      console.log(`Notifications for ${user.email} already exist: skipped`);
      continue;
    }
    // Spread over the last 30 days; the oldest third is already read
    const { count } = await prisma.notification.createMany({
      data: Array.from({ length: 25 }, (_, i) => {
        const [message, type, priority] = notificationTemplates[i % notificationTemplates.length];
        const createdAt = new Date(Date.now() - i * 29 * HOUR);
        return { userId: user.id, message, type, priority, read: i >= 17, createdAt };
      }),
    });
    console.log(`Created ${count} notifications for ${user.email}`);
  }

  if ((await prisma.resource.count()) || (await prisma.category.count())) {
    console.log('Catalog already exists: categories, resources and bookings skipped');
    return;
  }
  const cats = await prisma.category.createManyAndReturn({
    data: categories.map((name) => ({ name })),
  });
  const resourceIds = [];
  for (const [name, description, indexes] of resources) {
    const connect = indexes.map((i) => ({ id: cats[i].id }));
    resourceIds.push(
      (await prisma.resource.create({ data: { name, description, categories: { connect } } })).id,
    );
  }
  const [, user, user2] = saved;
  const { count } = await prisma.booking.createMany({
    data: [...bookingsFor(user.id, 0, resourceIds), ...bookingsFor(user2.id, 12, resourceIds)],
  });
  console.log(
    `Created ${cats.length} categories, ${resourceIds.length} resources, ${count} bookings`,
  );
};

seed()
  .then(() => cache.invalidate())
  .catch((err) => {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => Promise.all([prisma.$disconnect(), redis.disconnect()]));
