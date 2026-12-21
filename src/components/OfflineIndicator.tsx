import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="bg-[#FFF0E3] border-b border-[#E8C5AB] text-[#9A3412] text-xs font-semibold px-4 py-1.5 flex items-center justify-center gap-2"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>You&apos;re offline — cloud sync and Ask LearnML require a connection.</span>
    </div>
  );
};
