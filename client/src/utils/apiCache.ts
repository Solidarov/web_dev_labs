// URLs of the API that the service worker may cache: only public lists and details of resources
// and categories. Everything else (auth, bookings and their attachments, users, notifications)
// is private and must never end up in a cache shared by everyone who uses the device.
// A RegExp, not a function: Workbox copies it into sw.js, where outside variables don't exist.
export function publicApiPattern(apiUrl: string): RegExp {
  const origin = new URL(apiUrl).origin.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`^${origin}/(resources|categories)(/[^/?#]*)?([?#]|$)`);
}
