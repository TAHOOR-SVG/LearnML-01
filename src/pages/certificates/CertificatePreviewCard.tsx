import React, { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { BrandIcon } from '../../brand/BrandIcon';
import { CreatorSignature } from '../../assets/CreatorSignature';

interface CertificatePreviewCardProps {
  recipientName: string;
  courseTitle: string;
  issuedAt?: string | null;
  scorePercent?: number | null;
  showScore?: boolean;
  certificateId?: string | null;
  verificationId?: string | null;
  isSample?: boolean;
  compact?: boolean;
  /** Controls whether the bottom-right QR/verification block renders (e.g. false on /about showcase). */
  showQr?: boolean;
}

/**
 * Minimalist editorial preview matching Learnbit's real A4 Landscape vector PDF template (v3.0.0).
 * Official brand palette: Warm White #FCFAF6, Electric Violet #6842FA, Midnight Black #141329,
 * and subtle Neon Lime #C1FA48 accents.
 */
export const CertificatePreviewCard: React.FC<CertificatePreviewCardProps> = ({
  recipientName,
  courseTitle,
  issuedAt,
  scorePercent,
  showScore = true,
  certificateId,
  verificationId,
  isSample = false,
  compact = false,
  showQr = true,
}) => {
  const [logoError, setLogoError] = useState(false);

  const dateLabel = issuedAt
    ? new Date(issuedAt).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      })
    : 'Issued upon passing';

  const hasScore = showScore && typeof scorePercent === 'number' && Number.isFinite(scorePercent);

  return (
    <div
      className="relative w-full aspect-[297/210] rounded-[14px] bg-[#FCFAF6] border border-[#E2DEF0] shadow-[0_10px_28px_rgba(20,19,41,0.06)] overflow-hidden select-none"
      aria-label={isSample ? 'Sample certificate preview' : `Certificate for ${recipientName}`}
    >
      {/* Slim dual-accent top bar */}
      <div className="flex w-full h-[3px] sm:h-[4px]">
        <div className="w-[84%] bg-[#6842FA]" />
        <div className="w-[16%] bg-[#C1FA48]" />
      </div>

      <div className={`w-full h-[calc(100%-4px)] ${compact ? 'p-2' : 'p-3 sm:p-4'}`}>
        <div
          className={`relative w-full h-full rounded-[8px] bg-white border border-[#6842FA]/30 flex flex-col items-center justify-between ${
            compact ? 'px-3 py-2' : 'px-4 py-3 sm:px-7 sm:py-4'
          }`}
        >
          {/* Corner brackets */}
          <span className="pointer-events-none absolute top-1.5 left-1.5 w-3 h-3 border-t-2 border-l-2 border-[#6842FA]" />
          <span className="pointer-events-none absolute top-1.5 right-1.5 w-3 h-3 border-t-2 border-r-2 border-[#6842FA]" />
          <span className="pointer-events-none absolute bottom-1.5 left-1.5 w-3 h-3 border-b-2 border-l-2 border-[#6842FA]" />
          <span className="pointer-events-none absolute bottom-1.5 right-1.5 w-3 h-3 border-b-2 border-r-2 border-[#6842FA]" />

          {/* Top Brand Header */}
          <div className="text-center space-y-1">
            <div className="inline-flex items-center justify-center">
              {!logoError ? (
                <img
                  src="/assets/brand/learnbit-logo-horizontal.png"
                  alt="Learnbit"
                  onError={() => setLogoError(true)}
                  className={compact ? 'h-4 w-auto object-contain' : 'h-6 sm:h-7 w-auto object-contain'}
                />
              ) : (
                <div className="inline-flex items-center gap-1.5">
                  <BrandIcon className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4 sm:w-5 sm:h-5'} />
                  <span
                    className={`font-extrabold tracking-tight text-[#141329] ${
                      compact ? 'text-[10px]' : 'text-xs sm:text-sm'
                    }`}
                  >
                    Learnbit
                  </span>
                </div>
              )}
            </div>
            <p
              className={`font-mono uppercase tracking-[0.16em] text-[#6842FA] font-bold ${
                compact ? 'text-[6.5px]' : 'text-[8px] sm:text-[9.5px]'
              }`}
            >
              Certificate of Achievement
            </p>
            <div className="mx-auto flex items-center justify-center gap-1.5 w-24 sm:w-36">
              <span className="flex-1 h-[1px] bg-[#E2DEF0]" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#C1FA48] border border-[#6842FA]" />
              <span className="flex-1 h-[1px] bg-[#E2DEF0]" />
            </div>
          </div>

          {/* Center Typography */}
          <div className="text-center space-y-1 sm:space-y-1.5 max-w-[94%]">
            <p
              className={`text-[#4B4962] ${
                compact ? 'text-[6px]' : 'text-[8px] sm:text-[10px]'
              }`}
            >
              This certificate is proudly presented to
            </p>
            <p
              className={`font-serif font-bold text-[#141329] leading-tight break-words line-clamp-1 ${
                compact ? 'text-[12px]' : 'text-[17px] sm:text-[26px]'
              }`}
            >
              {recipientName || 'Your Full Name'}
            </p>
            <div className="mx-auto w-24 sm:w-44 h-[1px] bg-[#6842FA]/70" />
            <p
              className={`text-[#4B4962] ${
                compact ? 'text-[6px]' : 'text-[8px] sm:text-[10px]'
              }`}
            >
              for successfully demonstrating proficiency in
            </p>
            <p
              className={`font-serif font-bold text-[#141329] leading-snug ${
                compact ? 'text-[8.5px]' : 'text-[11px] sm:text-[15px]'
              }`}
            >
              {courseTitle}
            </p>
            {!compact && (
              <p className="text-[8px] sm:text-[9.5px] text-[#4B4962]">
                {hasScore
                  ? `by passing the Learnbit Final Assessment with a score of ${scorePercent!.toFixed(0)}%.`
                  : 'by passing the Learnbit Final Assessment.'}
              </p>
            )}
            {!compact && (
              <p className="font-semibold text-[7.5px] sm:text-[9px] text-[#6842FA]">
                {dateLabel} · Issuer: Learnbit
              </p>
            )}
            {isSample && !compact && (
              <div className="pt-0.5">
                <span className="inline-block px-2 py-0.5 rounded-full bg-[#F4F2FA] border border-[#E2DEF0] font-mono text-[6.5px] sm:text-[7.5px] font-semibold tracking-wider text-[#4B4962] uppercase">
                  Sample Preview — Not an Issued Credential
                </span>
              </div>
            )}
          </div>

          {/* Bottom Signature, Seal & Verification Row */}
          <div className={`w-full flex items-end justify-between gap-3 pt-1.5 border-t border-[#E2DEF0] ${compact ? '' : 'px-1.5 pb-1'}`}>
            <div className="text-left min-w-0">
              <CreatorSignature
                className={compact ? 'h-4 w-auto mb-0.5' : 'h-5 sm:h-6 w-auto mb-0.5'}
                strokeColor="#141329"
              />
              <p
                className={`font-bold text-[#141329] truncate ${
                  compact ? 'text-[6.5px]' : 'text-[8px] sm:text-[9.5px]'
                }`}
              >
                Mulla Tahoor Irfan
              </p>
              <p
                className={`font-medium text-[#6842FA] truncate ${
                  compact ? 'text-[5.5px]' : 'text-[7px] sm:text-[8px]'
                }`}
              >
                Creator &amp; Developer, Learnbit
              </p>
              {!isSample && certificateId && !compact && (
                <p className="font-mono text-[6px] sm:text-[7px] text-[#4B4962] truncate">
                  ID: {certificateId}
                </p>
              )}
            </div>

            {!compact && (
              <div
                className={`hidden sm:flex flex-col items-center justify-center w-10 h-10 rounded-full bg-[#F5F2FF] border border-[#6842FA]/60 shrink-0 ${
                  showQr ? '' : 'mr-1 mb-0.5'
                }`}
                aria-hidden="true"
              >
                <span className="font-mono text-[5px] font-bold text-[#6842FA] leading-none">
                  VERIFIED
                </span>
                <span className="font-bold text-[5.5px] text-[#141329] leading-tight mt-0.5">
                  LEARNBIT
                </span>
              </div>
            )}

            {showQr && (
              <div className="text-right shrink-0">
                {isSample ? (
                  <div className="px-2 py-1 border border-[#E2DEF0] rounded bg-[#FCFAF6] text-[6px] sm:text-[7px] font-mono text-[#4B4962] text-center">
                    QR generated
                    <br />
                    upon passing
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#E2DEF0] bg-[#FCFAF6] text-[7px] sm:text-[8px] font-mono text-[#6842FA]">
                    <ShieldCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>{verificationId ? 'Verifiable' : 'Ready'}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
