interface SkeletonProps {
  className?: string;
}

// One grey placeholder block; size and shape come from className
export default function Skeleton({ className = '' }: SkeletonProps) {
  return <div className={`animate-pulse rounded bg-gray-200 dark:bg-gray-700 ${className}`} />;
}

// Placeholder for a list or table: one bar per row
export function ListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div role="status" aria-busy="true" aria-label="Завантаження" className="space-y-3">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-12" />
      ))}
    </div>
  );
}

// Placeholder for a detail page: title and a few lines of text
export function DetailSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Завантаження" className="space-y-4">
      <Skeleton className="h-9 w-2/3" />
      <Skeleton className="h-4" />
      <Skeleton className="h-4" />
      <Skeleton className="h-4 w-1/2" />
    </div>
  );
}
