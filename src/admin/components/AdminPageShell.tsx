import React from 'react';
import { Link } from 'react-router-dom';

export const ADMIN_SURFACE = 'bg-white border border-[#E6E4EE] rounded-xl';
export const ADMIN_SUBTLE_SURFACE = 'bg-[#FAF9FC] border border-[#E6E4EE] rounded-xl';

export const ADMIN_INPUT =
  'w-full rounded-lg border border-[#DCD9E8] bg-white px-3 py-2 text-[13px] text-[#141329] placeholder:text-[#8A87A0] focus:outline-none focus:border-[#5B38F5] focus:ring-2 focus:ring-[#5B38F5]/15 transition-colors disabled:opacity-60';

export const ADMIN_SELECT =
  'rounded-lg border border-[#DCD9E8] bg-white px-3 py-2 text-[13px] text-[#141329] focus:outline-none focus:border-[#5B38F5] focus:ring-2 focus:ring-[#5B38F5]/15 transition-colors disabled:opacity-60';

export const ADMIN_BTN_PRIMARY =
  'inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#141329] hover:bg-[#262445] text-white text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

export const ADMIN_BTN_ACCENT =
  'inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#5B38F5] hover:bg-[#4B2AD8] text-white text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

export const ADMIN_BTN_SECONDARY =
  'inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-white hover:bg-[#F5F3FA] border border-[#DCD9E8] text-[#2B2942] text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

export const ADMIN_BTN_DANGER =
  'inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] text-[#B91C1C] text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

export function AdminPageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-1">
      <div className="min-w-0">
        <h1 className="text-[22px] sm:text-[26px] font-semibold tracking-[-0.025em] text-[#141329] leading-tight">
          {title}
        </h1>
        {description && (
          <p className="text-[13px] text-[#64617A] mt-1 max-w-2xl leading-relaxed">{description}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

export interface AdminMetricItem {
  label: string;
  value: string | number;
  hint?: string;
  to?: string;
  tone?: 'default' | 'success' | 'warning' | 'danger' | 'accent';
}

const VALUE_TONE: Record<NonNullable<AdminMetricItem['tone']>, string> = {
  default: 'text-[#141329]',
  success: 'text-[#047857]',
  warning: 'text-[#B45309]',
  danger: 'text-[#B91C1C]',
  accent: 'text-[#4C2DD8]',
};

export function AdminMetricStrip({
  items,
  loading = false,
}: {
  items: AdminMetricItem[];
  loading?: boolean;
}) {
  const cols =
    items.length >= 5
      ? 'grid-cols-2 md:grid-cols-3 xl:grid-cols-5'
      : items.length === 4
        ? 'grid-cols-2 lg:grid-cols-4'
        : items.length === 3
          ? 'grid-cols-1 sm:grid-cols-3'
          : 'grid-cols-1 sm:grid-cols-2';

  return (
    <div className={`${ADMIN_SURFACE} overflow-hidden`}>
      <div className={`grid ${cols} divide-y sm:divide-y-0 sm:divide-x divide-[#EAE8F2]`}>
        {items.map((item) => {
          const content = (
            <div className="px-5 py-4 h-full flex flex-col justify-between gap-1.5">
              <span className="text-[12px] font-medium text-[#64617A]">{item.label}</span>
              {loading ? (
                <div className="h-7 w-20 rounded-md bg-[#F3F1F8] animate-pulse mt-0.5" />
              ) : (
                <div
                  className={`text-[24px] font-semibold tracking-[-0.025em] tabular-nums leading-none mt-0.5 ${
                    VALUE_TONE[item.tone || 'default']
                  }`}
                >
                  {item.value}
                </div>
              )}
              {item.hint && (
                <span className="text-[11px] text-[#7D7A94] leading-snug">{item.hint}</span>
              )}
            </div>
          );

          if (item.to) {
            return (
              <Link
                key={item.label}
                to={item.to}
                className="block hover:bg-[#FAF9FC] transition-colors"
              >
                {content}
              </Link>
            );
          }
          return <div key={item.label}>{content}</div>;
        })}
      </div>
    </div>
  );
}

export function AdminToast({
  toast,
}: {
  toast: { kind: 'success' | 'error'; message: string } | null;
}) {
  if (!toast) return null;
  return (
    <div
      role="status"
      className={`fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-lg border shadow-md text-[13px] font-medium ${
        toast.kind === 'success'
          ? 'bg-[#141329] text-white border-[#141329]'
          : 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
      }`}
    >
      {toast.message}
    </div>
  );
}
