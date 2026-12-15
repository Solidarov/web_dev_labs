import { publicApiPattern } from '@/utils/apiCache';

const pattern = publicApiPattern('https://api.example.com');

test('the service worker caches public resources and categories of the API', () => {
  for (const path of [
    '/resources',
    '/resources?page=1&limit=10',
    '/resources/4f1c2a',
    '/categories',
    '/categories/1?x=1',
  ]) {
    expect(pattern.test(`https://api.example.com${path}`), path).toBe(true);
  }
});

test('the service worker never caches private API data or other sites', () => {
  for (const url of [
    'https://api.example.com/bookings?page=1',
    'https://api.example.com/bookings/1/attachments/photo.jpg',
    'https://api.example.com/auth/login',
    'https://api.example.com/auth/me',
    'https://api.example.com/users',
    'https://api.example.com/notifications?read=false',
    'https://api.example.com/resourcesx',
    'https://api.example.com/resources/1/bookings',
    'https://api.example.com/socket.io/?EIO=4&transport=websocket',
    'https://api.example.com.evil.com/resources',
    'https://apixexample.com/resources',
    'https://other.example.com/resources',
  ]) {
    expect(pattern.test(url), url).toBe(false);
  }
});
