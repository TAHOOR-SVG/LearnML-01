import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { LearnMLLogo } from '../../assets/LearnMLLogo';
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
 * Minimalist editorial preview matching LearnML's real A4 Landscape vector PDF template.
 * Uses #FCFCF9 warm off-white paper, #EDF7F2 soft emerald card wash, #DCE7E2 hairline borders,
 * #14213D deep navy, #086B5B emerald, and shared calligraphy signature strokes.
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
  const dateLabel = issuedAt
    ? new Date(issuedAt).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      })
    : 'Issued upon completion';

  return (
    <div
      className={`relative w-full aspect-[297/210] rounded-[14px] bg-[#FCFCF9] border border-[#DCE7E2] shadow-[0_10px_28px_rgba(20,33,61,0.06)] overflow-hidden select-none ${
        compact ? 'p-2' : 'p-3 sm:p-4'
      }`}
      aria-label={isSample ? 'Sample certificate preview' : `Certificate for ${recipientName}`}
    >
      {/* Subtle emerald card wash framing clean paper sheet */}
      <div className="w-full h-full rounded-[10px] bg-[#EDF7F2] p-1.5 sm:p-2.5">
        <div
          className={`w-full h-full rounded-[8px] bg-[#FCFCF9] border border-[#DCE7E2] flex flex-col items-center justify-between ${
            compact ? 'px-3 py-2.5' : 'px-4 py-3.5 sm:px-8 sm:py-5'
          }`}
        >
          {/* Top Brand Row */}
          <div className="text-center space-y-1">
            <div className="inline-flex items-center gap-1.5 justify-center">
              <LearnMLLogo className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4 sm:w-5 sm:h-5'} />
              <span
                className={`font-extrabold tracking-tight text-[#14213D] ${
                  compact ? 'text-[10px]' : 'text-xs sm:text-sm'
                }`}
              >
                LearnML
              </span>
            </div>
            <p
              className={`font-mono uppercase tracking-[0.16em] text-[#086B5B] font-bold ${
                compact ? 'text-[7px]' : 'text-[8px] sm:text-[9.5px]'
              }`}
            >
              Certificate of Completion
            </p>
            <div className="mx-auto w-16 sm:w-24 h-[1px] bg-[#DCE7E2]" />
          </div>

          {/* Center Typography */}
          <div className="text-center space-y-1 sm:space-y-1.5 max-w-[92%]">
            <p
              className={`text-[#475569] ${
                compact ? 'text-[6.5px]' : 'text-[8.5px] sm:text-[10.5px]'
              }`}
            >
              This certifies that
            </p>
            <p
              className={`font-serif font-bold text-[#14213D] leading-tight truncate ${
                compact ? 'text-[13px]' : 'text-[18px] sm:text-[26px]'
              }`}
            >
              {recipientName || 'Your Full Name'}
            </p>
            <div className="mx-auto w-24 sm:w-40 h-[1px] bg-[#086B5B]/60" />
            <p
              className={`text-[#475569] ${
                compact ? 'text-[6.5px]' : 'text-[8.5px] sm:text-[10px]'
              }`}
            >
              has demonstrated proficiency in
            </p>
            <p
              className={`font-serif font-bold text-[#14213D] leading-snug ${
                compact ? 'text-[8.5px]' : 'text-[11px] sm:text-[15.5px]'
              }`}
            >
              {courseTitle}
            </p>
            {!compact && (
              <p className="font-semibold text-[8.5px] sm:text-[10px] text-[#086B5B]">
                {dateLabel}
                {showScore && typeof scorePercent === 'number'
                  ? ` · Score: ${scorePercent.toFixed(0)}%`
                  : ''}
              </p>
            )}
            {isSample && !compact && (
              <div className="pt-0.5">
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#F1F5F4] border border-[#DCE7E2] font-mono text-[7px] sm:text-[8px] font-semibold tracking-wider text-[#475569] uppercase">
                  Sample Preview — Not an Issued Credential
                </span>
              </div>
            )}
          </div>

          {/* Bottom Signature & Verification Row */}
          <div className="w-full flex items-end justify-between gap-2 pt-2 border-t border-[#DCE7E2]">
            <div className="text-left min-w-0">
              <CreatorSignature
                className={compact ? 'h-4 w-auto mb-0.5' : 'h-6 sm:h-7 w-auto mb-0.5'}
                strokeColor="#14213D"
              />
              <p
                className={`font-bold text-[#14213D] truncate ${
                  compact ? 'text-[7px]' : 'text-[8.5px] sm:text-[10px]'
                }`}
              >
                Mulla Tahoor Irfan
              </p>
              <p
                className={`font-medium text-[#086B5B] truncate ${
                  compact ? 'text-[6px]' : 'text-[7px] sm:text-[8.5px]'
                }`}
              >
                Creator &amp; Developer, LearnML
              </p>
              {!isSample && certificateId && !compact && (
                <p className="font-mono text-[6.5px] sm:text-[7.5px] text-[#475569] truncate">
                  ID: {certificateId}
                </p>
              )}
            </div>

            {showQr && (
              <div className="text-right shrink-0">
                {isSample ? (
                  <div className="px-2 py-1 border border-[#DCE7E2] rounded bg-[#FFFFFF] text-[6.5px] sm:text-[7.5px] font-mono text-[#475569] text-center">
                    QR generated
                    <br />
                    upon passing
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#DCE7E2] bg-[#FFFFFF] text-[7px] sm:text-[8px] font-mono text-[#086B5B]">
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
