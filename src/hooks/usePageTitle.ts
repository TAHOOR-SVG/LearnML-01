import { useEffect, useState } from 'react';

export function usePageTitle(title: string, description?: string) {
  useEffect(() => {
    document.title = `${title} — Learnbit`;
    if (description) {
      const meta = document.querySelector('meta[name="description"]');
      if (meta) {
        meta.setAttribute('content', description);
      }
    }
  }, [title, description]);
}

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) {
      return false;
    }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) {
      return;
    }
    const mq = window.matchMedia('(prefers-color-scheme: reduce)');
    // Wait - query prefers-reduced-motion properly
    const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handler = (event: MediaQueryListEvent) => setReduced(event.matches);
    setReduced(motionMq.matches);
    motionMq.addEventListener('change', handler);
    void mq;
    return () => motionMq.removeEventListener('change', handler);
  }, []);

  return reduced;
}
