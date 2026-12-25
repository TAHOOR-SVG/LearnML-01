import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { RefreshCw, X } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';

export const PWAUpdateToast: React.FC = () => {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisterError() {
      // Silently ignore registration errors in unsupported/dev environments
    },
  });

  const { pathname } = useLocation();
  // Installed apps can stay open through multiple releases. Prompt on return
  // without reloading a student's active exam or unsaved edits.
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    let checked = 0;
    const check = async (force = false) => {
      if (document.hidden || !navigator.onLine) return;
      if (!force && Date.now() - checked < 2 * 60_000) return;
      checked = Date.now();
      try {
        const registration = await navigator.serviceWorker.getRegistration();
        if (registration?.waiting) setNeedRefresh(true);
        else if (registration?.active) await registration.update();
      } catch { /* Stay usable offline. */ }
    };
    void check(true);
    const onCheck = () => void check(false);
    document.addEventListener('visibilitychange', onCheck);
    window.addEventListener('pageshow', onCheck);
    window.addEventListener('online', onCheck);
    return () => {
      document.removeEventListener('visibilitychange', onCheck);
      window.removeEventListener('pageshow', onCheck);
      window.removeEventListener('online', onCheck);
    };
  }, [setNeedRefresh, pathname]);

  if (!needRefresh || pathname.startsWith('/certificates/final-exam')) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] lg:bottom-5 left-3 right-3 md:left-auto md:right-5 md:w-[360px] z-[70] rounded-[14px] border border-[#BCD2C7] bg-white shadow-[0_14px_34px_rgba(20,33,61,0.14)] p-3.5 flex items-center gap-3"
    >
      <div className="w-9 h-9 rounded-[10px] bg-[#E8F6F0] flex items-center justify-center shrink-0">
        <RefreshCw className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-bold text-[#14213D]">Update available</p>
        <p className="text-[11.5px] text-[#52615D]">Refresh to load the latest Learnbit version.</p>
      </div>
      <button
        type="button"
        onClick={() => void updateServiceWorker(true)}
        className="px-3 min-h-[34px] rounded-[9px] bg-[#086B57] text-white text-xs font-bold shrink-0 cursor-pointer"
      >
        Refresh
      </button>
      <button
        type="button"
        onClick={() => setNeedRefresh(false)}
        aria-label="Dismiss update notification"
        className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[#52615D] hover:bg-[#F3F6F2] shrink-0 cursor-pointer"
      >
        <X className="w-4 h-4" aria-hidden="true" />
      </button>
    </div>
  );
};
