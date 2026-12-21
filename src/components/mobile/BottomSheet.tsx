import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  maxHeightClass?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  testId?: string;
}

export const BottomSheet: React.FC<BottomSheetProps> = ({
  open,
  onClose,
  title,
  subtitle,
  maxHeightClass = 'max-h-[86dvh]',
  children,
  footer,
  testId,
}) => {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center"
      role="dialog"
      aria-modal="true"
      aria-label={title || 'Panel'}
      data-testid={testId}
    >
      <div
        className="absolute inset-0 bg-[#14213D]/35 backdrop-blur-[2px] anim-backdrop-fade"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={`relative w-full md:max-w-lg ${maxHeightClass} bg-white rounded-t-[24px] md:rounded-[20px] border border-[#DCE4DF] shadow-[0_-8px_32px_rgba(20,33,61,0.14)] md:shadow-2xl flex flex-col overflow-hidden anim-sheet-up`}
      >
        {/* Drag handle (mobile) */}
        <div className="md:hidden pt-2.5 pb-1 flex justify-center shrink-0" aria-hidden="true">
          <div className="w-10 h-1 rounded-full bg-[#CBD5D0]" />
        </div>

        {(title || subtitle) && (
          <div className="px-5 pt-2 pb-3 border-b border-[#E7EEEA] flex items-start justify-between gap-3 shrink-0">
            <div className="min-w-0">
              {title && (
                <h2 className="text-base font-bold text-[#14213D] tracking-tight truncate">
                  {title}
                </h2>
              )}
              {subtitle && (
                <p className="text-xs text-[#52615D] mt-0.5 truncate">{subtitle}</p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close panel"
              className="w-9 h-9 -mr-1.5 rounded-full flex items-center justify-center text-[#52615D] hover:bg-[#EEF3EF] active:bg-[#E2EBE5] transition-colors shrink-0 cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>

        {footer && (
          <div className="px-5 py-3 border-t border-[#E7EEEA] bg-[#F9FAF7] safe-bottom-pad shrink-0">
            {footer}
          </div>
        )}
        {!footer && <div className="safe-bottom-pad shrink-0" aria-hidden="true" />}
      </div>
    </div>
  );
};
