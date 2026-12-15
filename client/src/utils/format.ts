// The API sends UTC dates; toLocaleString shows them in the browser's time zone
export function formatDate(value: string) {
  return new Date(value).toLocaleString('uk-UA', { dateStyle: 'long' });
}

export function formatDateTime(value: string) {
  return new Date(value).toLocaleString('uk-UA', { dateStyle: 'long', timeStyle: 'short' });
}

// The value a datetime-local input expects ('2026-12-15T10:00'), in the browser's time zone.
// toISOString() is always UTC, so the date is first shifted by the time zone offset
export function toDateTimeInput(value: string) {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

// A date filter's day ('2026-12-15') as the UTC moment its local start or end falls on
export function dayToIso(day: string, end = false) {
  return new Date(`${day}T${end ? '23:59:59.999' : '00:00'}`).toISOString();
}

export function formatDuration(start: string, end: string) {
  const minutes = Math.round((new Date(end).getTime() - new Date(start).getTime()) / 60_000);
  const hours = Math.floor(minutes / 60);
  return (
    [hours && `${hours} год`, minutes % 60 && `${minutes % 60} хв`].filter(Boolean).join(' ') ||
    '0 хв'
  );
}

// A finished booking: it can't be edited any more
export function isPast(value: string) {
  return new Date(value) <= new Date();
}

// A day picked in a calendar (local midnight) as a date filter's day ('2026-12-15')
export function toDay(date: Date) {
  return toDateTimeInput(date.toISOString()).slice(0, 10);
}

// A date filter's day as the local midnight a calendar shows it on
export function fromDay(day: string) {
  return new Date(`${day}T00:00`);
}
