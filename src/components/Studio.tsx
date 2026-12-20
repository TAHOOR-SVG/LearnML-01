import { useEffect, useState, type ReactNode } from 'react';
import { ErrorState, LoadingState } from './ui/DesignSystem';

export const labs = [
  [
    'digit-recognition',
    'Handwriting',
    'Can AI read your handwriting?',
    'Draw a digit from 0 to 9 in the box, or tap “Try a sample”.',
    'Neural network',
  ],
  [
    'spam-detection',
    'Spam Filter',
    'Which message looks like spam?',
    'Tap “Prize” and then “Study group”. Compare the two spam scores.',
    'Naive Bayes',
  ],
  [
    'movie-recommendation',
    'Movie Finder',
    'Pick a film, get a recommendation',
    'Pick a film below. Add a second film to see how the suggestions change.',
    'Cosine similarity',
  ],
] as const;

export function Load<T>({
  file,
  children,
}: {
  file: string;
  children: (data: T) => ReactNode;
}) {
  const [value, setValue] = useState<T>();
  const [fail, setFail] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    const inlineEl = document.getElementById('data-' + file);
    (inlineEl
      ? Promise.resolve(JSON.parse(inlineEl.textContent || '{}'))
      : fetch('/models/' + file + '.json').then((r) => {
          if (!r.ok) throw new Error('Model fetch failed');
          return r.json();
        })
    )
      .then((x) => {
        if (active) setValue(x);
      })
      .catch(() => {
        if (active) setFail(true);
      });

    return () => {
      active = false;
    };
  }, [file, retry]);

  if (value) {
    return <>{children(value)}</>;
  }

  if (fail) {
    return (
      <ErrorState
        message="Could not load trained model weights."
        onRetry={() => {
          setFail(false);
          setRetry((r) => r + 1);
        }}
      />
    );
  }

  return <LoadingState message="Loading model weights…" />;
}
