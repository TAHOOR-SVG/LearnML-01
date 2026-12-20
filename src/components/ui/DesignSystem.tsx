import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  X,
} from 'lucide-react';

/* -------------------------------------------------------------------------- */
/*  1. Buttons                                                                */
/* -------------------------------------------------------------------------- */

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg';
}

export const PrimaryButton: React.FC<ButtonProps> = ({
  children,
  className = '',
  size = 'md',
  ...props
}) => {
  const sizes = {
    sm: 'px-3.5 py-2 text-xs min-h-[38px] rounded-[10px]',
    md: 'px-5 py-2.5 text-sm min-h-[44px] rounded-[12px]',
    lg: 'px-6 py-3 text-base min-h-[48px] rounded-[12px]',
  };
  return (
    <button
      {...props}
      className={`cta-lime inline-flex items-center justify-center gap-2 font-bold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${sizes[size]} ${className}`}
    >
      {children}
    </button>
  );
};

export const PrimaryLinkButton: React.FC<{
  to: string;
  children: React.ReactNode;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}> = ({ to, children, className = '', size = 'md' }) => {
  const sizes = {
    sm: 'px-3.5 py-2 text-xs min-h-[38px] rounded-[10px]',
    md: 'px-5 py-2.5 text-sm min-h-[44px] rounded-[12px]',
    lg: 'px-6 py-3 text-base min-h-[48px] rounded-[12px]',
  };
  return (
    <Link
      to={to}
      className={`cta-lime inline-flex items-center justify-center gap-2 font-bold whitespace-nowrap shrink-0 ${sizes[size]} ${className}`}
    >
      {children}
    </Link>
  );
};

export const SecondaryButton = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ children, className = '', size = 'md', ...props }, ref) => {
    const sizes = {
      sm: 'px-3 py-1.5 text-xs min-h-[38px] rounded-[10px]',
      md: 'px-4 py-2.5 text-sm min-h-[44px] rounded-[12px]',
      lg: 'px-5 py-3 text-sm sm:text-base min-h-[48px] rounded-[12px]',
    };
    return (
      <button
        ref={ref}
        {...props}
        className={`inline-flex items-center justify-center gap-2 border border-[#DCE4DF] bg-white text-[#14213D] hover:border-[#086B57] hover:bg-[#F9FAF7] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${sizes[size]} ${className}`}
      >
        {children}
      </button>
    );
  },
);
SecondaryButton.displayName = 'SecondaryButton';

export const IconButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }
> = ({ children, label, className = '', ...props }) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    {...props}
    className={`inline-flex items-center justify-center w-11 h-11 rounded-[10px] border border-[#DCE4DF] bg-white text-[#14213D] hover:border-[#086B57] hover:bg-[#E8F6F0] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${className}`}
  >
    {children}
  </button>
);

/* -------------------------------------------------------------------------- */
/*  2. Page Header                                                            */
/* -------------------------------------------------------------------------- */

export const PageHeader: React.FC<{
  kicker?: string;
  titleBefore: string;
  titleAccent?: string;
  titleAfter?: string;
  subtitle?: string;
  action?: React.ReactNode;
}> = ({ kicker, titleBefore, titleAccent, titleAfter = '', subtitle, action }) => (
  <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#DCE4DF]">
    <div className="space-y-2 max-w-2xl">
      {kicker ? (
        <p className="text-[11px] sm:text-xs font-mono font-semibold uppercase tracking-[0.08em] text-[#086B57]">
          {kicker}
        </p>
      ) : null}
      <h1 className="text-[30px] sm:text-[42px] font-extrabold tracking-[-0.025em] text-[#14213D] leading-[1.08]">
        {titleBefore}
        {titleAccent ? (
          <>
            {' '}
            <span className="editorial-accent">{titleAccent}</span>
          </>
        ) : null}
        {titleAfter}
      </h1>
      {subtitle ? (
        <p className="text-[15px] sm:text-base text-[#334155] leading-relaxed">
          {subtitle}
        </p>
      ) : null}
    </div>
    {action ? <div className="shrink-0">{action}</div> : null}
  </header>
);

/* -------------------------------------------------------------------------- */
/*  3. Surfaces & Cards                                                       */
/* -------------------------------------------------------------------------- */

export const ExperimentPanel: React.FC<{
  children: React.ReactNode;
  className?: string;
  id?: string;
}> = ({ children, className = '', id }) => (
  <section
    id={id}
    className={`rounded-[18px] border border-[#DCE4DF] bg-white p-4 sm:p-6 shadow-[0_2px_10px_rgba(20,33,61,0.03)] ${className}`}
  >
    {children}
  </section>
);

export const ResultPanel: React.FC<{
  children: React.ReactNode;
  tone?: 'mint' | 'peach' | 'lavender' | 'yellow' | 'blue' | 'white' | 'rose';
  className?: string;
}> = ({ children, tone = 'mint', className = '' }) => {
  const toneClasses: Record<string, string> = {
    mint: 'bg-[#E8F6F0] border-[#BCD2C7]',
    peach: 'bg-[#FFF0E3] border-[#E8C5AB]',
    lavender: 'bg-[#F0EBFF] border-[#CEC2EF]',
    yellow: 'bg-[#FFF6D9] border-[#E5CF8B]',
    blue: 'bg-[#EAF2FF] border-[#C5D8F5]',
    rose: 'bg-[#FCEBF2] border-[#EABBC9]',
    white: 'bg-white border-[#DCE4DF]',
  };
  return (
    <section
      aria-live="polite"
      className={`rounded-[18px] border p-4 sm:p-6 ${toneClasses[tone]} ${className}`}
    >
      {children}
    </section>
  );
};

export const ActivityCard: React.FC<{
  to: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  accent?: 'mint' | 'peach' | 'lavender' | 'yellow' | 'blue' | 'pink';
  done?: boolean;
  recommended?: boolean;
  meta?: string;
}> = ({
  to,
  title,
  description,
  icon,
  accent = 'mint',
  done = false,
  recommended = false,
  meta,
}) => {
  const accentBg: Record<string, string> = {
    mint: 'bg-[#E8F6F0] text-[#086B57] border-[#BCD2C7]',
    peach: 'bg-[#FFF0E3] text-[#B45309] border-[#E8C5AB]',
    lavender: 'bg-[#F0EBFF] text-[#4C1D95] border-[#CEC2EF]',
    yellow: 'bg-[#FFF6D9] text-[#92400E] border-[#E5CF8B]',
    blue: 'bg-[#EAF2FF] text-[#1E3A8A] border-[#C5D8F5]',
    pink: 'bg-[#FCEBF2] text-[#9D174D] border-[#EABBC9]',
  };

  return (
    <Link
      to={to}
      className={`group rounded-[16px] border p-4 sm:p-5 transition-all hover:-translate-y-0.5 flex items-start justify-between gap-4 ${
        recommended
          ? 'border-[#086B57] bg-[#F3F6F2]/70 ring-1 ring-[#086B57]/20 shadow-[0_4px_14px_rgba(8,107,87,0.08)]'
          : done
            ? 'border-[#BCD2C7] bg-white shadow-[0_2px_10px_rgba(8,107,87,0.05)]'
            : 'border-[#DCE4DF] bg-white hover:border-[#086B57]'
      }`}
    >
      <div className="flex items-start gap-3.5 min-w-0">
        <div
          className={`w-11 h-11 rounded-[12px] border flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105 ${accentBg[accent]}`}
        >
          {icon}
        </div>
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            {meta ? (
              <span className="text-[11px] font-mono font-semibold text-[#52615D] tabular-nums">
                {meta}
              </span>
            ) : null}
            {recommended && !done ? (
              <span className="inline-flex items-center px-2 py-0.5 rounded-[6px] bg-[#C4EF91] border border-[#94C66A] text-[10px] font-mono font-bold text-[#143A25]">
                NEXT UP
              </span>
            ) : null}
            {done ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-[#087F5B]">
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                Done
              </span>
            ) : null}
          </div>
          <h3 className="text-base sm:text-[18px] font-bold text-[#14213D] group-hover:text-[#086B57] transition-colors">
            {title}
          </h3>
          <p className="text-sm text-[#334155] leading-relaxed line-clamp-2">
            {description}
          </p>
        </div>
      </div>
      <ArrowRight
        className="w-4 h-4 text-[#52615D] group-hover:text-[#086B57] group-hover:translate-x-0.5 transition-all shrink-0 mt-1"
        aria-hidden="true"
      />
    </Link>
  );
};

/* -------------------------------------------------------------------------- */
/*  4. Progress & Status                                                      */
/* -------------------------------------------------------------------------- */

export const ProgressIndicator: React.FC<{
  completed: number;
  total: number;
  to?: string;
}> = ({ completed, total, to = '/recap' }) => {
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
  return (
    <Link
      to={to}
      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[10px] border border-[#DCE4DF] bg-white hover:border-[#086B57] text-xs font-semibold text-[#14213D] transition-colors whitespace-nowrap shrink-0 min-h-[38px]"
      aria-label={`Learning progress ${completed} of ${total} steps completed`}
    >
      <span
        className="w-4 h-4 rounded-full grid place-items-center shrink-0"
        style={{
          background: `conic-gradient(#086B57 ${pct}%, #DCE4DF 0)`,
        }}
        aria-hidden="true"
      >
        <span className="w-2.5 h-2.5 rounded-full bg-white" />
      </span>
      <span className="tabular-nums font-mono">
        {completed}/{total}
      </span>
    </Link>
  );
};

export const StatusBadge: React.FC<{
  children: React.ReactNode;
  tone?: 'success' | 'warning' | 'error' | 'neutral' | 'mint';
}> = ({ children, tone = 'mint' }) => {
  const classes: Record<string, string> = {
    mint: 'bg-[#E8F6F0] text-[#075447] border-[#BCD2C7]',
    success: 'bg-[#C4EF91]/55 text-[#143A25] border-[#94C66A]',
    warning: 'bg-[#FFF0E3] text-[#9A3412] border-[#E8C5AB]',
    error: 'bg-[#FCEBF2] text-[#9F1239] border-[#EABBC9]',
    neutral: 'bg-[#F9FAF7] text-[#334155] border-[#DCE4DF]',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-[8px] border text-[11px] font-mono font-semibold whitespace-nowrap ${classes[tone]}`}
    >
      {children}
    </span>
  );
};

/* -------------------------------------------------------------------------- */
/*  5. Form Controls                                                          */
/* -------------------------------------------------------------------------- */

export const InputField: React.FC<
  React.InputHTMLAttributes<HTMLInputElement> & { label?: string }
> = ({ label, className = '', id, ...props }) => {
  const inputEl = (
    <input
      id={id}
      {...props}
      className={`w-full rounded-[10px] border border-[#DCE4DF] bg-[#F9FAF7] px-3.5 py-2.5 text-sm text-[#14213D] placeholder:text-[#52615D]/70 focus:outline-none focus:bg-white focus:border-[#086B57] min-h-[42px] ${className}`}
    />
  );
  if (!label) return inputEl;
  return (
    <label className="block space-y-1.5 text-xs font-semibold text-[#14213D]">
      <span>{label}</span>
      {inputEl}
    </label>
  );
};

export const SelectField: React.FC<
  React.SelectHTMLAttributes<HTMLSelectElement> & { label?: string }
> = ({ label, className = '', children, ...props }) => {
  const selectEl = (
    <select
      {...props}
      className={`rounded-[10px] border border-[#DCE4DF] bg-white px-3 py-2 text-xs sm:text-sm font-semibold text-[#14213D] focus:outline-none focus:border-[#086B57] min-h-[40px] ${className}`}
    >
      {children}
    </select>
  );
  if (!label) return selectEl;
  return (
    <label className="block space-y-1.5 text-xs font-semibold text-[#14213D]">
      <span>{label}</span>
      {selectEl}
    </label>
  );
};

export const Slider: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
}> = ({ label, value, min, max, step = 1, unit = '', onChange }) => (
  <label className="block space-y-1.5">
    <div className="flex items-center justify-between text-xs font-semibold text-[#14213D]">
      <span>{label}</span>
      <span className="font-mono text-[#086B57] tabular-nums">
        {value}
        {unit}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full accent-[#086B57] cursor-pointer"
    />
  </label>
);

export const Toggle: React.FC<{
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
}> = ({ checked, onChange, label, description }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={() => onChange(!checked)}
    className="flex items-center justify-between gap-3 w-full text-left cursor-pointer py-1"
  >
    <div>
      <p className="text-xs sm:text-sm font-semibold text-[#14213D]">{label}</p>
      {description ? (
        <p className="text-xs text-[#52615D]">{description}</p>
      ) : null}
    </div>
    <span
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
        checked
          ? 'bg-[#086B57] border-[#075447]'
          : 'bg-[#DCE4DF] border-[#BCD2C7]'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
          checked ? 'translate-x-5' : 'translate-x-1'
        }`}
      />
    </span>
  </button>
);

/* -------------------------------------------------------------------------- */
/*  6. Navigation Tabs, Accordion, Pagination                                 */
/* -------------------------------------------------------------------------- */

export const Tabs: React.FC<{
  items: { id: string; label: string }[];
  activeId: string;
  onChange: (id: string) => void;
}> = ({ items, activeId, onChange }) => (
  <div
    role="tablist"
    className="inline-flex flex-wrap items-center gap-1 rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] p-1"
  >
    {items.map((item) => {
      const active = item.id === activeId;
      return (
        <button
          key={item.id}
          role="tab"
          aria-selected={active}
          type="button"
          onClick={() => onChange(item.id)}
          className={`px-3 py-1.5 rounded-[9px] text-xs font-bold transition-colors whitespace-nowrap min-h-[36px] cursor-pointer ${
            active
              ? 'bg-white text-[#086B57] border border-[#BCD2C7]'
              : 'text-[#334155] hover:text-[#14213D] border border-transparent'
          }`}
        >
          {item.label}
        </button>
      );
    })}
  </div>
);

export const Accordion: React.FC<{
  title: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}> = ({ title, children, defaultOpen = false }) => (
  <details
    open={defaultOpen}
    className="rounded-[16px] border border-[#DCE4DF] bg-white p-4 sm:p-5 group"
  >
    <summary className="flex items-center justify-between gap-3 cursor-pointer font-bold text-sm sm:text-base text-[#14213D] list-none">
      <span>{title}</span>
      <ChevronDown
        className="w-5 h-5 text-[#52615D] transition-transform group-open:rotate-180 shrink-0"
        aria-hidden="true"
      />
    </summary>
    <div className="mt-4 pt-4 border-t border-[#DCE4DF] text-sm text-[#334155] space-y-4">
      {children}
    </div>
  </details>
);

export const Pagination: React.FC<{
  page: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
}> = ({ page, totalPages, onPageChange }) => {
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-between gap-3 pt-2">
      <SecondaryButton
        size="sm"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
      >
        <ChevronLeft className="w-4 h-4" aria-hidden="true" />
        <span>Previous</span>
      </SecondaryButton>
      <span className="text-xs font-mono font-semibold text-[#52615D] tabular-nums">
        Page {page} of {totalPages}
      </span>
      <SecondaryButton
        size="sm"
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
      >
        <span>Next</span>
        <ChevronRight className="w-4 h-4" aria-hidden="true" />
      </SecondaryButton>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*  7. Modals, Confirmation Dialog, Bottom Sheet & Feedback                   */
/* -------------------------------------------------------------------------- */

export const ConfirmationDialog: React.FC<{
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
  onConfirm: () => void;
  onCancel: () => void;
}> = ({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger',
  onConfirm,
  onCancel,
}) => {
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#14213D]/35 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      onClick={onCancel}
    >
      <div
        className="w-full sm:max-w-md rounded-t-[20px] sm:rounded-[18px] border border-[#DCE4DF] bg-white p-5 sm:p-6 shadow-xl safe-bottom-pad space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              className={`w-9 h-9 rounded-[10px] border flex items-center justify-center shrink-0 ${
                tone === 'danger'
                  ? 'bg-[#FCEBF2] border-[#EABBC9] text-[#B91C1C]'
                  : 'bg-[#E8F6F0] border-[#BCD2C7] text-[#086B57]'
              }`}
            >
              <AlertTriangle className="w-4 h-4" aria-hidden="true" />
            </span>
            <h2
              id="confirm-dialog-title"
              className="text-base font-extrabold text-[#14213D]"
            >
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close confirmation"
            className="p-2 rounded-lg text-[#52615D] hover:bg-[#F9FAF7]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <p className="text-sm text-[#334155] leading-relaxed">{message}</p>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <SecondaryButton ref={cancelRef} size="sm" onClick={onCancel}>
            {cancelLabel}
          </SecondaryButton>
          {tone === 'danger' ? (
            <button
              type="button"
              onClick={onConfirm}
              className="px-4 py-2 rounded-[10px] border border-[#EABBC9] bg-[#FCEBF2] hover:bg-[#f9d9e6] text-[#B91C1C] text-xs font-bold min-h-[38px] cursor-pointer"
            >
              {confirmLabel}
            </button>
          ) : (
            <PrimaryButton size="sm" onClick={onConfirm}>
              {confirmLabel}
            </PrimaryButton>
          )}
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*  8. Loading, Error, Empty, Table, Tooltip & Toast                          */
/* -------------------------------------------------------------------------- */

export const LoadingState: React.FC<{ message?: string }> = ({
  message = 'Loading model weights…',
}) => (
  <div className="max-w-md mx-auto my-10 rounded-[18px] border border-[#DCE4DF] bg-white p-8 flex flex-col items-center justify-center gap-3 text-center">
    <div className="w-11 h-11 rounded-[12px] bg-[#E8F6F0] border border-[#BCD2C7] flex items-center justify-center">
      <LoaderCircle className="w-5 h-5 animate-spin text-[#086B57]" aria-hidden="true" />
    </div>
    <p className="text-sm font-semibold text-[#14213D]">{message}</p>
  </div>
);

export const ErrorState: React.FC<{
  message?: string;
  onRetry?: () => void;
}> = ({ message = 'Could not load model data.', onRetry }) => (
  <div className="max-w-md mx-auto my-10 rounded-[18px] border border-[#EABBC9] bg-[#FCEBF2]/50 p-7 flex flex-col items-center justify-center gap-3 text-center">
    <AlertTriangle className="w-6 h-6 text-[#B91C1C]" aria-hidden="true" />
    <p className="text-sm font-semibold text-[#14213D]">{message}</p>
    {onRetry ? (
      <PrimaryButton size="sm" onClick={onRetry}>
        Try Again
      </PrimaryButton>
    ) : null}
  </div>
);

export const EmptyState: React.FC<{
  illustration?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ illustration, title, description, action }) => (
  <div className="rounded-[18px] border border-[#DCE4DF] bg-white p-8 sm:p-10 text-center space-y-3 flex flex-col items-center">
    {illustration ? <div className="mb-1">{illustration}</div> : null}
    <h2 className="text-lg font-extrabold text-[#14213D]">{title}</h2>
    <p className="text-sm text-[#334155] max-w-md leading-relaxed">
      {description}
    </p>
    {action ? <div className="pt-2">{action}</div> : null}
  </div>
);

export const DataTable: React.FC<{
  headers: string[];
  rows: React.ReactNode[][];
}> = ({ headers, rows }) => (
  <div className="overflow-x-auto rounded-[12px] border border-[#DCE4DF] bg-white">
    <table className="w-full text-left border-collapse text-xs sm:text-sm">
      <thead>
        <tr className="bg-[#F9FAF7] border-b border-[#DCE4DF]">
          {headers.map((h) => (
            <th
              key={h}
              className="px-3 py-2.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#52615D]"
            >
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-[#DCE4DF]">
        {rows.map((cells, idx) => (
          <tr key={idx} className="hover:bg-[#F9FAF7]/60">
            {cells.map((cell, cIdx) => (
              <td key={cIdx} className="px-3 py-2.5 text-[#14213D] tabular-nums">
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

export const Tooltip: React.FC<{
  text: string;
  children: React.ReactNode;
}> = ({ text, children }) => (
  <span className="relative group inline-flex items-center">
    {children}
    <span
      role="tooltip"
      className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2.5 py-1.5 rounded-[8px] border border-[#BCD2C7] bg-white text-[11px] font-medium text-[#14213D] shadow-md whitespace-nowrap z-30"
    >
      {text}
    </span>
  </span>
);

export const ToastBanner: React.FC<{
  message: string | null;
  tone?: 'success' | 'neutral';
}> = ({ message, tone = 'success' }) => {
  if (!message) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className={`rounded-[12px] border px-4 py-2.5 text-xs font-semibold flex items-center gap-2 ${
        tone === 'success'
          ? 'bg-[#E8F6F0] border-[#BCD2C7] text-[#075447]'
          : 'bg-white border-[#DCE4DF] text-[#14213D]'
      }`}
    >
      <Check className="w-4 h-4 shrink-0 text-[#086B57]" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
};
