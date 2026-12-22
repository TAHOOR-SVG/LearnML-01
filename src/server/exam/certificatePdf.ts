import fs from 'node:fs';
import path from 'node:path';
import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import {
  CERT_DISCLAIMER,
  CERT_ISSUER_NAME,
  CERT_ISSUER_SIGNATORY,
  CERT_ISSUER_TITLE,
  CERTIFICATE_TEMPLATE_VERSION,
  buildVerificationUrl,
} from './programs';
import {
  CREATOR_SIGNATURE_STROKES,
  SIGNATURE_VIEWBOX_HEIGHT,
  SIGNATURE_VIEWBOX_WIDTH,
} from '../../shared/signatureStrokes';

export interface CertificatePdfInput {
  certificateId: string;
  verificationId: string;
  recipientName: string;
  courseTitle: string;
  issuedAt: string;
  scorePercent?: number | null;
  showScoreOnPdf?: boolean;
  issuerName?: string;
  issuerSignatory?: string;
  issuerTitle?: string;
  disclaimer?: string;
  templateVersion?: string;
  isSample?: boolean;
  verificationBaseUrl?: string;
  signedToken?: string;
}

/**
 * Official Learnbit Brand Palette — Minimalist Editorial Certificate of Achievement (v3.0.0)
 */
const PALETTE = {
  paper: [252, 250, 246] as [number, number, number],        // Warm White #FCFAF6
  cardSurface: [255, 255, 255] as [number, number, number],  // Crisp White #FFFFFF
  softTint: [245, 242, 255] as [number, number, number],     // Subtle Violet Wash #F5F2FF
  hairline: [226, 222, 240] as [number, number, number],     // Fine Border #E2DEF0
  midnight: [20, 19, 41] as [number, number, number],        // Midnight Black #141329
  violet: [104, 66, 250] as [number, number, number],        // Electric Violet #6842FA
  lime: [193, 250, 72] as [number, number, number],          // Neon Lime #C1FA48
  slate: [75, 73, 98] as [number, number, number],           // Secondary Ink #4B4962
  mutedPillBg: [244, 242, 250] as [number, number, number],  // Neutral Sample Pill
};

let cachedHorizontalLogoDataUrl: string | null | undefined;
let cachedLogoAspect = 1200 / 419;

function loadHorizontalLogo(): { dataUrl: string; aspect: number } | null {
  if (cachedHorizontalLogoDataUrl !== undefined) {
    return cachedHorizontalLogoDataUrl
      ? { dataUrl: cachedHorizontalLogoDataUrl, aspect: cachedLogoAspect }
      : null;
  }
  const candidates = [
    path.resolve(process.cwd(), 'public/assets/brand/learnbit-logo-horizontal.png'),
    path.resolve(process.cwd(), 'dist/assets/brand/learnbit-logo-horizontal.png'),
  ];
  for (const file of candidates) {
    try {
      if (!fs.existsSync(file)) continue;
      const buf = fs.readFileSync(file);
      if (buf.length < 32 || buf.readUInt32BE(0) !== 0x89504e47) continue;
      const w = buf.readUInt32BE(16);
      const h = buf.readUInt32BE(20);
      if (w > 0 && h > 0) cachedLogoAspect = w / h;
      cachedHorizontalLogoDataUrl = `data:image/png;base64,${buf.toString('base64')}`;
      return { dataUrl: cachedHorizontalLogoDataUrl, aspect: cachedLogoAspect };
    } catch {
      continue;
    }
  }
  cachedHorizontalLogoDataUrl = null;
  return null;
}

/**
 * Sanitises PDF filenames cleanly:
 * Learnbit_Certificate_StudentName_CertificateID.pdf
 */
export function buildCertificateFilename(recipientName: string, certificateId: string): string {
  const safeName =
    recipientName
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 48) || 'Student';
  const safeId = certificateId.replace(/[^a-zA-Z0-9-]+/g, '').slice(0, 32) || 'ID';
  return `Learnbit_Certificate_${safeName}_${safeId}.pdf`;
}

/**
 * Standard built-in PDF fonts support WinAnsi / Latin-1 accents (e.g. José Álvarez, Müller).
 * Characters outside Latin-1 are gracefully transliterated via NFKD fallback so PDFs never corrupt glyphs.
 */
function toPdfSafeText(input: string): string {
  const cleaned = input.replace(/[\u0000-\u001F\u007F]/g, '').trim();
  let out = '';
  for (const ch of cleaned) {
    const code = ch.charCodeAt(0);
    if ((code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff)) {
      out += ch;
    } else if (ch === '—' || ch === '–') {
      out += '-';
    } else if (ch === '’' || ch === '‘') {
      out += "'";
    } else if (ch === '“' || ch === '”') {
      out += '"';
    } else {
      const folded = ch.normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
      out += /^[\x20-\x7e\xa0-\xff]*$/.test(folded) ? folded : '';
    }
  }
  return out || 'Learnbit Learner';
}

function formatIssueDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function drawSignatureVector(doc: jsPDF, x: number, y: number, targetWidthMm: number) {
  const scale = targetWidthMm / SIGNATURE_VIEWBOX_WIDTH;
  doc.setDrawColor(...PALETTE.midnight);
  for (const stroke of CREATOR_SIGNATURE_STROKES) {
    doc.setLineWidth(Math.max(0.28, stroke.strokeWidth * scale * 1.45));
    const pts = stroke.points;
    for (let i = 0; i < pts.length - 1; i++) {
      doc.line(
        x + pts[i][0] * scale,
        y + pts[i][1] * scale,
        x + pts[i + 1][0] * scale,
        y + pts[i + 1][1] * scale,
      );
    }
  }
  return SIGNATURE_VIEWBOX_HEIGHT * scale;
}

/**
 * Draws a subtle geometric Learnbit seal (no cartoon clipart, clean academic authority).
 */
function drawGeometricSeal(doc: jsPDF, cx: number, cy: number, r: number) {
  doc.setDrawColor(...PALETTE.violet);
  doc.setFillColor(...PALETTE.softTint);
  doc.setLineWidth(0.45);
  doc.circle(cx, cy, r, 'FD');

  doc.setDrawColor(...PALETTE.violet);
  doc.setLineWidth(0.2);
  doc.circle(cx, cy, r - 1.9, 'S');

  // Subtle Neon Lime accent arc dots around cardinal points
  doc.setFillColor(...PALETTE.lime);
  doc.circle(cx, cy - r + 0.95, 0.55, 'F');
  doc.circle(cx, cy + r - 0.95, 0.55, 'F');
  doc.circle(cx - r + 0.95, cy, 0.55, 'F');
  doc.circle(cx + r - 0.95, cy, 0.55, 'F');

  doc.setFont('courier', 'bold');
  doc.setFontSize(5.0);
  doc.setTextColor(...PALETTE.violet);
  doc.text('VERIFIED', cx, cy - 0.8, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(4.4);
  doc.setTextColor(...PALETTE.midnight);
  doc.text('LEARNBIT', cx, cy + 2.4, { align: 'center' });
}

/**
 * Generates Learnbit's official minimalist A4 Landscape (297 × 210 mm) vector PDF
 * Certificate of Achievement with embedded horizontal logo, calligraphy signature,
 * geometric verification seal, and high-ECC scannable QR code.
 */
export async function generateCertificatePdfBuffer(
  input: CertificatePdfInput,
): Promise<{ buffer: Buffer; filename: string; verificationUrl: string }> {
  const W = 297;
  const H = 210;
  const cx = W / 2;

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const baseVerificationUrl = buildVerificationUrl(
    input.verificationId,
    input.verificationBaseUrl,
  );
  const qrVerificationUrl =
    input.signedToken && input.signedToken.trim()
      ? `${baseVerificationUrl}?sig=${encodeURIComponent(input.signedToken.trim())}`
      : baseVerificationUrl;

  const safeName = toPdfSafeText(input.recipientName);
  const safeCourse = toPdfSafeText(input.courseTitle);
  const issuerName = toPdfSafeText(input.issuerName || CERT_ISSUER_NAME);
  const issuerSignatory = toPdfSafeText(input.issuerSignatory || CERT_ISSUER_SIGNATORY);
  const issuerTitle = toPdfSafeText(input.issuerTitle || CERT_ISSUER_TITLE);
  const disclaimer = toPdfSafeText(input.disclaimer || CERT_DISCLAIMER);
  const issueDateStr = formatIssueDate(input.issuedAt);
  const templateVer = input.templateVersion || CERTIFICATE_TEMPLATE_VERSION;

  // 1. Warm White editorial paper backdrop
  doc.setFillColor(...PALETTE.paper);
  doc.rect(0, 0, W, H, 'F');

  // 2. Crisp slim dual-accent top edge ribbon (Electric Violet + Neon Lime micro-accent)
  doc.setFillColor(...PALETTE.violet);
  doc.rect(0, 0, W * 0.84, 3.2, 'F');
  doc.setFillColor(...PALETTE.lime);
  doc.rect(W * 0.84, 0, W * 0.16, 3.2, 'F');

  // 3. Architectural double hairline border around clean white certificate sheet
  doc.setDrawColor(...PALETTE.hairline);
  doc.setLineWidth(0.45);
  doc.roundedRect(11, 12.5, W - 22, H - 23.5, 3.5, 3.5, 'S');

  doc.setFillColor(...PALETTE.cardSurface);
  doc.setDrawColor(...PALETTE.violet);
  doc.setLineWidth(0.28);
  doc.roundedRect(15.5, 17, W - 31, H - 32.5, 2.5, 2.5, 'FD');

  // Subtle corner bracket hairlines
  const bLen = 8;
  doc.setDrawColor(...PALETTE.violet);
  doc.setLineWidth(0.75);
  // Top-left
  doc.line(18.5, 20, 18.5 + bLen, 20);
  doc.line(18.5, 20, 18.5, 20 + bLen);
  // Top-right
  doc.line(W - 18.5, 20, W - 18.5 - bLen, 20);
  doc.line(W - 18.5, 20, W - 18.5, 20 + bLen);
  // Bottom-left
  doc.line(18.5, H - 18.5, 18.5 + bLen, H - 18.5);
  doc.line(18.5, H - 18.5, 18.5, H - 18.5 - bLen);
  // Bottom-right
  doc.line(W - 18.5, H - 18.5, W - 18.5 - bLen, H - 18.5);
  doc.line(W - 18.5, H - 18.5, W - 18.5, H - 18.5 - bLen);

  // 4. Official Horizontal Learnbit Logo + Certificate Kicker
  const logo = loadHorizontalLogo();
  if (logo) {
    const logoH = 12.2;
    const logoW = logoH * logo.aspect;
    doc.addImage(logo.dataUrl, 'PNG', cx - logoW / 2, 24.5, logoW, logoH);
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.setTextColor(...PALETTE.midnight);
    doc.text('Learnbit', cx, 33, { align: 'center' });
  }

  doc.setFont('courier', 'bold');
  doc.setFontSize(9.4);
  doc.setTextColor(...PALETTE.violet);
  doc.text('C E R T I F I C A T E   O F   A C H I E V E M E N T', cx, 44.2, {
    align: 'center',
  });

  // Quiet hairline divider with tiny lime diamond
  doc.setDrawColor(...PALETTE.hairline);
  doc.setLineWidth(0.35);
  doc.line(cx - 58, 48.5, cx - 3.5, 48.5);
  doc.line(cx + 3.5, 48.5, cx + 58, 48.5);
  doc.setFillColor(...PALETTE.lime);
  doc.setDrawColor(...PALETTE.violet);
  doc.setLineWidth(0.25);
  doc.circle(cx, 48.5, 1.35, 'FD');

  // 5. Center Presentation Typography (generous whitespace)
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.8);
  doc.setTextColor(...PALETTE.slate);
  doc.text('This certificate is proudly presented to', cx, 61.5, { align: 'center' });

  // Auto-scaling Recipient Name (supports long & Latin-1 Unicode names cleanly with zero clipping)
  let nameFontSize = 36;
  doc.setFont('times', 'bold');
  doc.setFontSize(nameFontSize);
  const maxNameWidth = 224;
  while (doc.getTextWidth(safeName) > maxNameWidth && nameFontSize > 15) {
    nameFontSize -= 1.0;
    doc.setFontSize(nameFontSize);
  }
  doc.setTextColor(...PALETTE.midnight);
  doc.text(safeName, cx, 78.5, { align: 'center' });

  // Electric Violet underline under recipient name
  const underlineHalf = Math.min(92, Math.max(44, doc.getTextWidth(safeName) * 0.54));
  doc.setDrawColor(...PALETTE.violet);
  doc.setLineWidth(0.55);
  doc.line(cx - underlineHalf, 83.2, cx + underlineHalf, 83.2);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.4);
  doc.setTextColor(...PALETTE.slate);
  doc.text('for successfully demonstrating proficiency in', cx, 94.5, { align: 'center' });

  doc.setFont('times', 'bold');
  doc.setFontSize(20.5);
  doc.setTextColor(...PALETTE.midnight);
  const courseLines = doc.splitTextToSize(safeCourse, 224) as string[];
  doc.text(courseLines, cx, 105.5, { align: 'center' });

  const afterCourseY = courseLines.length > 1 ? 119.5 : 114.2;

  // Score & Final Assessment sentence
  const hasScore =
    input.showScoreOnPdf !== false &&
    typeof input.scorePercent === 'number' &&
    Number.isFinite(input.scorePercent);
  const assessmentLine = hasScore
    ? `by passing the Learnbit Final Assessment with a score of ${input.scorePercent!.toFixed(0)}%.`
    : 'by passing the Learnbit Final Assessment.';

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.0);
  doc.setTextColor(...PALETTE.slate);
  doc.text(assessmentLine, cx, afterCourseY + 1.5, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.4);
  doc.setTextColor(...PALETTE.violet);
  doc.text(`Issued ${issueDateStr}   ·   Issuer: ${issuerName}`, cx, afterCourseY + 7.8, {
    align: 'center',
  });

  // Subtle Sample Preview pill (ONLY when isSample: true)
  if (input.isSample) {
    const pillW = 88;
    const pillH = 5.8;
    const pillX = cx - pillW / 2;
    const pillY = afterCourseY + 11.4;
    doc.setFillColor(...PALETTE.mutedPillBg);
    doc.setDrawColor(...PALETTE.hairline);
    doc.setLineWidth(0.3);
    doc.roundedRect(pillX, pillY, pillW, pillH, 2.9, 2.9, 'FD');
    doc.setFont('courier', 'bold');
    doc.setFontSize(6.2);
    doc.setTextColor(...PALETTE.slate);
    doc.text('SAMPLE PREVIEW - NOT AN ISSUED CREDENTIAL', cx, pillY + 3.9, { align: 'center' });
  }

  // 6. Horizontal Rule above Bottom Signature / Seal / Verification Zone
  doc.setDrawColor(...PALETTE.hairline);
  doc.setLineWidth(0.35);
  doc.line(26, 138, W - 26, 138);

  // 7. Bottom-Left: Official Calligraphy Signature & Credential Metadata
  const sigX = 28;
  drawSignatureVector(doc, sigX, 141.5, 48);

  doc.setDrawColor(...PALETTE.hairline);
  doc.setLineWidth(0.35);
  doc.line(sigX, 157.5, sigX + 70, 157.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.2);
  doc.setTextColor(...PALETTE.midnight);
  doc.text(issuerSignatory, sigX, 162.8);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.4);
  doc.setTextColor(...PALETTE.violet);
  doc.text(issuerTitle, sigX, 167.2);

  doc.setFont('courier', 'normal');
  doc.setFontSize(7.1);
  doc.setTextColor(...PALETTE.slate);
  doc.text(`Certificate ID: ${input.certificateId}`, sigX, 173.8);
  doc.text(`Verification ID: ${input.verificationId}`, sigX, 177.8);
  doc.text(`Template ${templateVer}`, sigX, 181.8);

  // 8. Bottom-Center: Refined Geometric Verification Seal
  drawGeometricSeal(doc, cx, 160.5, 11.2);

  // 9. Bottom-Right: Crisp High-Contrast QR Code (quiet zone = 4 modules, ECC Level H)
  const qrSizeMm = 28;
  const qrX = W - 30 - qrSizeMm;
  const qrY = 143;

  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(...PALETTE.hairline);
  doc.setLineWidth(0.35);
  doc.roundedRect(qrX - 1.8, qrY - 1.8, qrSizeMm + 3.6, qrSizeMm + 3.6, 1.5, 1.5, 'FD');

  const qrPngBuffer = await QRCode.toBuffer(qrVerificationUrl, {
    type: 'png',
    errorCorrectionLevel: 'H',
    margin: 4,
    width: 600,
    color: {
      dark: '#141329',
      light: '#FFFFFF',
    },
  });

  doc.addImage(
    `data:image/png;base64,${qrPngBuffer.toString('base64')}`,
    'PNG',
    qrX,
    qrY,
    qrSizeMm,
    qrSizeMm,
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.9);
  doc.setTextColor(...PALETTE.midnight);
  doc.text('Scan to verify', qrX + qrSizeMm / 2, qrY + qrSizeMm + 4.8, {
    align: 'center',
  });
  doc.setFont('courier', 'normal');
  doc.setFontSize(5.4);
  doc.setTextColor(...PALETTE.slate);
  const shortDisplayUrl = baseVerificationUrl.replace(/^https?:\/\//, '');
  const verifySplitIdx = shortDisplayUrl.indexOf('/verify/');
  const urlLines =
    verifySplitIdx > 0
      ? [
          shortDisplayUrl.slice(0, verifySplitIdx + 8),
          shortDisplayUrl.slice(verifySplitIdx + 8),
        ]
      : (doc.splitTextToSize(shortDisplayUrl, 50) as string[]);
  doc.text(urlLines, qrX + qrSizeMm / 2, qrY + qrSizeMm + 7.9, {
    align: 'center',
    lineHeightFactor: 1.32,
  });

  // 10. Quiet Disclaimer Footer inside sheet
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.7);
  doc.setTextColor(...PALETTE.slate);
  doc.text(disclaimer, cx, H - 21.5, { align: 'center' });

  const arrayBuffer = doc.output('arraybuffer');
  const filename = buildCertificateFilename(input.recipientName, input.certificateId);
  return {
    buffer: Buffer.from(arrayBuffer),
    filename,
    verificationUrl: baseVerificationUrl,
  };
}
