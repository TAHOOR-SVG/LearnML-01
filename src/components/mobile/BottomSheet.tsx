import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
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

let activeSheetLockCount = 0;
let savedBodyOverflow = '';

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
    if (!open || typeof document === 'undefined') return;
    if (activeSheetLockCount === 0) {
      savedBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    activeSheetLockCount += 1;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      activeSheetLockCount = Math.max(0, activeSheetLockCount - 1);
      if (activeSheetLockCount === 0) {
        document.body.style.overflow = savedBodyOverflow;
      }
    };
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[120] flex items-end md:items-center justify-center md:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title || 'Panel'}
      data-testid={testId}
    >
      <div
        className="absolute inset-0 bg-[#141329]/45 backdrop-blur-[2px] anim-backdrop-fade"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative z-10 w-full md:max-w-lg ${maxHeightClass} bg-white rounded-t-[24px] md:rounded-[20px] border border-[#E2DEF0] shadow-[0_-12px_36px_rgba(20,19,41,0.18)] md:shadow-2xl flex flex-col overflow-hidden anim-sheet-up`}
      >
        {/* Drag handle (mobile) */}
        <div className="md:hidden pt-2.5 pb-1 flex justify-center shrink-0" aria-hidden="true">
          <div className="w-10 h-1 rounded-full bg-[#CFCBE0]" />
        </div>

        {(title || subtitle) && (
          <div className="px-5 pt-2.5 pb-3 border-b border-[#E6E3EE] flex items-start justify-between gap-3 shrink-0 bg-white">
            <div className="min-w-0">
              {title && (
                <h2 className="text-base font-bold text-[#141329] tracking-tight truncate">
                  {title}
                </h2>
              )}
              {subtitle && (
                <p className="text-xs text-[#5B5873] mt-0.5 truncate">{subtitle}</p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close panel"
              className="w-9 h-9 -mr-1.5 rounded-full flex items-center justify-center text-[#5B5873] hover:bg-[#F5F2FF] hover:text-[#141329] active:bg-[#EAE5FA] transition-colors shrink-0 cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        )}

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 py-4">
          {children}
        </div>

        {footer && (
          <div className="px-5 py-3 border-t border-[#E6E3EE] bg-[#FCFAF6] safe-bottom-pad shrink-0">
            {footer}
          </div>
        )}
        {!footer && <div className="safe-bottom-pad shrink-0" aria-hidden="true" />}
      </div>
    </div>,
    document.body,
  );
};
