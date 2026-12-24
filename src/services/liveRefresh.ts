import { useEffect, useRef, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db } from './firebase';

export type LiveRefreshConnectivity = 'connected' | 'polling_fallback' | 'offline';

// A single pair of listeners per signed-in browser. Revisions never carry business data.
const observers = new Set<(topic: string) => void>();
const statusListeners = new Set<(status: LiveRefreshConnectivity) => void>();
let currentConnectivity: LiveRefreshConnectivity =
  typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'polling_fallback';

function setConnectivity(next: LiveRefreshConnectivity) {
  if (currentConnectivity === next) return;
  currentConnectivity = next;
  statusListeners.forEach((fn) => fn(next));
}

function emit(topic: string) {
  observers.forEach((observer) => observer(topic));
}

export function getLiveRefreshConnectivity(): LiveRefreshConnectivity {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return 'offline';
  return currentConnectivity;
}

export function useLiveRefreshConnectivity(): LiveRefreshConnectivity {
  const [status, setStatus] = useState<LiveRefreshConnectivity>(() => getLiveRefreshConnectivity());
  useEffect(() => {
    statusListeners.add(setStatus);
    const syncOnline = () => {
      setConnectivity(navigator.onLine ? currentConnectivity === 'connected' ? 'connected' : 'polling_fallback' : 'offline');
    };
    window.addEventListener('online', syncOnline);
    window.addEventListener('offline', syncOnline);
    return () => {
      statusListeners.delete(setStatus);
      window.removeEventListener('online', syncOnline);
      window.removeEventListener('offline', syncOnline);
    };
  }, []);
  return status;
}

export function watchRevisions(uid: string) {
  const database = db;
  if (!database || !uid) {
    setConnectivity('polling_fallback');
    return;
  }

  let closed = false;
  const stops = [`learnbitLive/${uid}`, 'learnbitBroadcast/current'].map((docPath) => {
    let seen: string | undefined;
    const started = Date.now();
    return onSnapshot(
      doc(database, docPath),
      (snapshot) => {
        if (closed || auth?.currentUser?.uid !== uid) return;
        setConnectivity(navigator.onLine ? 'connected' : 'offline');
        const value = snapshot.data();
        const revision = value?.revision;
        if (revision && seen !== revision && (seen !== undefined || value?.time >= started - 2000)) {
          emit(value?.topic || '*');
        }
        if (!snapshot.metadata.fromCache || revision) seen = revision || '';
      },
      () => {
        // Missing optional rules, permission denial, or offline: fall back honestly to periodic polling.
        setConnectivity(navigator.onLine ? 'polling_fallback' : 'offline');
      },
    );
  });

  return () => {
    closed = true;
    stops.forEach((stop) => stop());
    setConnectivity(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'polling_fallback');
  };
}

// Coalesce bursts. Never poll a hidden tab or start a second background refresh in flight.
export function useLiveRefresh(topics: string, reload: () => unknown, safetySeconds = 0) {
  const latest = useRef(reload);
  latest.current = reload;
  useEffect(() => {
    let timer = 0,
      pending = false,
      running = false,
      closed = false;
    const request = () => {
      if (closed || document.hidden || !navigator.onLine) return;
      clearTimeout(timer);
      timer = window.setTimeout(async () => {
        if (running) {
          pending = true;
          return;
        }
        running = true;
        try {
          await latest.current();
        } catch {
          /* Page owns error presentation. */
        } finally {
          running = false;
          if (pending) {
            pending = false;
            request();
          }
        }
      }, 350);
    };
    const observe = (topic: string) => {
      if (topics === '*' || topic === '*' || topics.split(' ').includes(topic)) request();
    };
    observers.add(observe);
    document.addEventListener('visibilitychange', request);
    window.addEventListener('online', request);
    const interval = safetySeconds ? window.setInterval(request, safetySeconds * 1000) : 0;
    return () => {
      closed = true;
      observers.delete(observe);
      document.removeEventListener('visibilitychange', request);
      window.removeEventListener('online', request);
      clearTimeout(timer);
      clearInterval(interval);
    };
  }, [topics, safetySeconds]);
}
