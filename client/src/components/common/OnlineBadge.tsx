import { usePresenceStore } from '@/stores/presenceStore';

interface OnlineBadgeProps {
  userId: string;
  // Shows the text next to the dot; otherwise only screen readers and the tooltip have it
  withLabel?: boolean;
}

// Green dot while the user has an open tab
export default function OnlineBadge({ userId, withLabel = false }: OnlineBadgeProps) {
  const isOnline = usePresenceStore((state) => state.online.includes(userId));
  const label = isOnline ? 'онлайн' : 'не в мережі';

  return (
    <span title={label} className="inline-flex items-center">
      <span
        aria-hidden="true"
        className={`size-2.5 shrink-0 rounded-full ${isOnline ? 'bg-green-500' : 'bg-gray-400 dark:bg-gray-500'}`}
      />
      <span className={withLabel ? 'ml-2' : 'sr-only'}>{label}</span>
    </span>
  );
}
