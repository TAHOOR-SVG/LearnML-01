import React, { useState } from 'react';
import { ChevronRight, Download, PlusSquare, Share } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { BottomSheet } from './mobile/BottomSheet';

interface PWAInstallButtonProps {
  variant?: 'row' | 'button';
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'row',
  className = '',
}) => {
  const { canPromptInstall, isInstalled, isIosSafari, promptInstall } =
    usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;
  if (!canPromptInstall && !isIosSafari) return null;

  const handleClick = async () => {
    if (canPromptInstall) {
      await promptInstall();
    } else if (isIosSafari) {
      setShowGuide(true);
    }
  };

  return (
    <>
      {variant === 'row' ? (
        <button
          type="button"
          onClick={() => void handleClick()}
          className={`w-full flex items-center gap-3 px-4 py-3.5 text-left active:bg-[#F5F2FB] transition-colors cursor-pointer ${className}`}
        >
          <div className="w-8 h-8 rounded-[9px] bg-[#F1EDFF] flex items-center justify-center shrink-0">
            <Download className="w-4 h-4 text-[#6842FA]" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-semibold text-[#141329]">Install App</p>
            <p className="text-[11.5px] text-[#5C5A76]">
              Add Learnbit to your home screen
            </p>
          </div>
          <ChevronRight className="w-4 h-4 text-[#8A87A4] shrink-0" aria-hidden="true" />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => void handleClick()}
          className={`inline-flex items-center justify-center gap-2 min-h-[42px] px-4 rounded-[12px] border border-[#D2C6FC] bg-[#F1EDFF] text-xs font-bold text-[#6842FA] hover:bg-[#E5DEFF] transition-colors cursor-pointer ${className}`}
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          <span>Install Learnbit</span>
        </button>
      )}

      <BottomSheet
        open={showGuide}
        onClose={() => setShowGuide(false)}
        title="Install Learnbit on iPhone / iPad"
      >
        <div className="space-y-4 text-sm text-[#363450]">
          <p className="leading-relaxed">
            Install Learnbit as a full-screen app on your home screen for quick access.
          </p>
          <ol className="space-y-3">
            <li className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-[9px] bg-[#F1EDFF] flex items-center justify-center shrink-0 mt-0.5">
                <Share className="w-4 h-4 text-[#6842FA]" aria-hidden="true" />
              </div>
              <div>
                <p className="font-semibold text-[#141329]">1. Tap the Share button</p>
                <p className="text-xs text-[#5C5A76]">
                  Find the Share icon in Safari&apos;s bottom toolbar.
                </p>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-[9px] bg-[#F1EDFF] flex items-center justify-center shrink-0 mt-0.5">
                <PlusSquare className="w-4 h-4 text-[#6842FA]" aria-hidden="true" />
              </div>
              <div>
                <p className="font-semibold text-[#141329]">2. Tap &ldquo;Add to Home Screen&rdquo;</p>
                <p className="text-xs text-[#5C5A76]">
                  Scroll down the share sheet, choose Add to Home Screen, then tap Add.
                </p>
              </div>
            </li>
          </ol>
          <button
            type="button"
            onClick={() => setShowGuide(false)}
            className="w-full min-h-[46px] rounded-[12px] bg-[#6842FA] text-white text-sm font-bold cursor-pointer"
          >
            Got it
          </button>
        </div>
      </BottomSheet>
    </>
  );
};
