import { useEffect, useEffectEvent, useRef } from 'react';

// Calls onVisible when the returned sentinel element scrolls into view. While `enabled` is
// false (a page is loading) nothing is observed, so a sentinel seen twice loads one page.
// A new observer reports right away, so a sentinel still on screen loads the next page too
export function useInfiniteScroll(onVisible: () => void, enabled: boolean) {
  const sentinel = useRef<HTMLDivElement>(null);
  const onIntersect = useEffectEvent(onVisible);

  useEffect(() => {
    const node = sentinel.current;
    if (!node || !enabled) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) onIntersect();
      },
      { rootMargin: '200px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [enabled]);

  return sentinel;
}
