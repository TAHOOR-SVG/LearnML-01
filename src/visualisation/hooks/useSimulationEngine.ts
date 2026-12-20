import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PlaybackSpeed, SimulationStep } from '../types/visualiser';

export const PLAYBACK_SPEEDS: PlaybackSpeed[] = [0.25, 0.5, 1, 1.5, 2, 4];

export interface SimulationEngineOptions<TState> {
  steps: SimulationStep<TState>[];
  baseIntervalMs?: number;
  autoPlay?: boolean;
  startAtEnd?: boolean;
  onStepChange?: (step: SimulationStep<TState>, index: number) => void;
}

export interface SimulationEngineApi<TState> {
  steps: SimulationStep<TState>[];
  currentIndex: number;
  currentStep: SimulationStep<TState> | null;
  totalSteps: number;
  isPlaying: boolean;
  speed: PlaybackSpeed;
  reducedMotion: boolean;
  play: () => void;
  pause: () => void;
  togglePlay: () => void;
  nextStep: () => void;
  prevStep: () => void;
  restart: () => void;
  reset: () => void;
  replay: () => void;
  seekTo: (index: number) => void;
  setSpeed: (speed: PlaybackSpeed) => void;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function useSimulationEngine<TState>({
  steps,
  baseIntervalMs = 750,
  autoPlay = false,
  startAtEnd = false,
  onStepChange,
}: SimulationEngineOptions<TState>): SimulationEngineApi<TState> {
  const [currentIndex, setCurrentIndex] = useState(() =>
    startAtEnd && steps.length > 0 ? steps.length - 1 : 0,
  );
  const [isPlaying, setIsPlaying] = useState(autoPlay && !prefersReducedMotion());
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);
  const [reducedMotion, setReducedMotion] = useState<boolean>(prefersReducedMotion);

  const timerRef = useRef<number | null>(null);
  const onStepChangeRef = useRef(onStepChange);
  onStepChangeRef.current = onStepChange;

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handler = () => setReducedMotion(mq.matches);
    mq.addEventListener?.('change', handler);
    return () => mq.removeEventListener?.('change', handler);
  }, []);

  // Invalidate outdated position safely when step sequence updates due to parameter changes
  const stepsLength = steps.length;
  useEffect(() => {
    setIsPlaying(false);
    setCurrentIndex((prev) => {
      if (stepsLength === 0) return 0;
      return Math.min(prev, stepsLength - 1);
    });
  }, [steps, stepsLength]);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  // Stop background simulation timer immediately on unmount
  useEffect(() => {
    return () => {
      clearTimer();
    };
  }, [clearTimer]);

  useEffect(() => {
    if (steps[currentIndex]) {
      onStepChangeRef.current?.(steps[currentIndex], currentIndex);
    }
  }, [steps, currentIndex]);

  useEffect(() => {
    clearTimer();
    if (!isPlaying || stepsLength === 0) return;
    if (currentIndex >= stepsLength - 1) {
      setIsPlaying(false);
      return;
    }
    const effectiveSpeed = reducedMotion ? Math.max(speed, 2) : speed;
    const delay = Math.max(60, Math.round(baseIntervalMs / effectiveSpeed));
    timerRef.current = window.setTimeout(() => {
      setCurrentIndex((prev) => {
        if (prev + 1 >= stepsLength - 1) {
          setIsPlaying(false);
          return Math.max(0, stepsLength - 1);
        }
        return prev + 1;
      });
    }, delay);
    return clearTimer;
  }, [isPlaying, currentIndex, stepsLength, speed, baseIntervalMs, reducedMotion, clearTimer]);

  const play = useCallback(() => {
    if (stepsLength === 0) return;
    setCurrentIndex((prev) => (prev >= stepsLength - 1 ? 0 : prev));
    setIsPlaying(true);
  }, [stepsLength]);

  const pause = useCallback(() => {
    clearTimer();
    setIsPlaying(false);
  }, [clearTimer]);

  const togglePlay = useCallback(() => {
    if (isPlaying) pause();
    else play();
  }, [isPlaying, pause, play]);

  const nextStep = useCallback(() => {
    pause();
    setCurrentIndex((prev) => Math.min(Math.max(0, stepsLength - 1), prev + 1));
  }, [pause, stepsLength]);

  const prevStep = useCallback(() => {
    pause();
    setCurrentIndex((prev) => Math.max(0, prev - 1));
  }, [pause]);

  const restart = useCallback(() => {
    pause();
    setCurrentIndex(0);
  }, [pause]);

  const reset = useCallback(() => {
    clearTimer();
    setIsPlaying(false);
    setCurrentIndex(0);
  }, [clearTimer]);

  const replay = useCallback(() => {
    clearTimer();
    setCurrentIndex(0);
    if (stepsLength > 1) {
      setIsPlaying(true);
    }
  }, [clearTimer, stepsLength]);

  const seekTo = useCallback(
    (index: number) => {
      pause();
      const clamped = Math.max(0, Math.min(Math.max(0, stepsLength - 1), Math.round(index)));
      setCurrentIndex(clamped);
    },
    [pause, stepsLength],
  );

  const currentStep = useMemo(() => {
    if (stepsLength === 0) return null;
    return steps[Math.min(currentIndex, stepsLength - 1)] ?? null;
  }, [steps, currentIndex, stepsLength]);

  return {
    steps,
    currentIndex,
    currentStep,
    totalSteps: stepsLength,
    isPlaying,
    speed,
    reducedMotion,
    play,
    pause,
    togglePlay,
    nextStep,
    prevStep,
    restart,
    reset,
    replay,
    seekTo,
    setSpeed,
  };
}
