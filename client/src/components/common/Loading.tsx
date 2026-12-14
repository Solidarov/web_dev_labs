export default function Loading() {
  return (
    <div role="status" className="flex items-center justify-center gap-3 py-8">
      <span className="size-6 animate-spin rounded-full border-2 border-primary-500 border-t-transparent" />
      Завантаження...
    </div>
  );
}
