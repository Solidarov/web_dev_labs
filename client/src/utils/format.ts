// The API sends UTC dates; toLocaleString shows them in the browser's time zone
export function formatDate(value: string) {
  return new Date(value).toLocaleString('uk-UA', { dateStyle: 'long' });
}

export function formatDateTime(value: string) {
  return new Date(value).toLocaleString('uk-UA', { dateStyle: 'long', timeStyle: 'short' });
}
