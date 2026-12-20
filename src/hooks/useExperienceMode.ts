import { useCallback, useEffect, useState } from 'react';

export type ExperienceMode = 'guided' | 'free';

const STORAGE_KEY = 'learnml_experience_mode_v1';
const SYNC_EVENT = 'learnml:experience-mode-change';

function readStoredMode(): ExperienceMode {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return 'guided';
    }
    const val = window.localStorage.getItem(STORAGE_KEY);
    return val === 'free' ? 'free' : 'guided';
  } catch {
    return 'guided';
  }
}

export function setGlobalExperienceMode(next: ExperienceMode): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, next);
      window.dispatchEvent(
        new CustomEvent<ExperienceMode>(SYNC_EVENT, { detail: next }),
      );
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function useExperienceMode() {
  const [mode, setModeState] = useState<ExperienceMode>(() => readStoredMode());

  useEffect(() => {
    const onCustom = (ev: Event) => {
      const detail = (ev as CustomEvent<ExperienceMode>).detail;
      if (detail === 'guided' || detail === 'free') {
        setModeState(detail);
      } else {
        setModeState(readStoredMode());
      }
    };
    const onStorage = (ev: StorageEvent) => {
      if (ev.key === STORAGE_KEY) {
        setModeState(ev.newValue === 'free' ? 'free' : 'guided');
      }
    };
    window.addEventListener(SYNC_EVENT, onCustom);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(SYNC_EVENT, onCustom);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const setMode = useCallback((next: ExperienceMode) => {
    setModeState(next);
    setGlobalExperienceMode(next);
  }, []);

  const toggleMode = useCallback(() => {
    setMode(mode === 'guided' ? 'free' : 'guided');
  }, [mode, setMode]);

  return {
    mode,
    isGuided: mode === 'guided',
    isFree: mode === 'free',
    setMode,
    toggleMode,
  };
}
