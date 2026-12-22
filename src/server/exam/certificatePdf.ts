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
}

/**
 * Minimalist Learnbit Editorial Palette
 */
const PALETTE = {
  paper: [252, 252, 249] as [number, number, number],       // #FCFCF9
  cardWash: [237, 247, 242] as [number, number, number],    // #EDF7F2
  hairline: [220, 231, 226] as [number, number, number],    // #DCE7E2
  navy: [20, 33, 61] as [number, number, number],           // #14213D
  emerald: [8, 107, 91] as [number, number, number],        // #086B5B
  slate: [71, 85, 105] as [number, number, number],         // #475569
  mutedPillBg: [241, 245, 244] as [number, number, number], // #F1F5F4
};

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
  doc.setDrawColor(...PALETTE.navy);
  for (const stroke of CREATOR_SIGNATURE_STROKES) {
    doc.setLineWidth(Math.max(0.28, stroke.strokeWidth * scale * 1.4));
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
 * Generates a minimalist editorial A4 Landscape (297 × 210 mm) vector PDF certificate
 * with Learnbit's clean palette, shared calligraphy signature, and high-ECC QR code.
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

  const verificationUrl = buildVerificationUrl(
    input.verificationId,
    input.verificationBaseUrl,
  );
  const safeName = toPdfSafeText(input.recipientName);
  const safeCourse = toPdfSafeText(input.courseTitle);
  const issuerName = toPdfSafeText(input.issuerName || CERT_ISSUER_NAME);
  const issuerSignatory = toPdfSafeText(input.issuerSignatory || CERT_ISSUER_SIGNATORY);
  const issuerTitle = toPdfSafeText(input.issuerTitle || CERT_ISSUER_TITLE);
  const disclaimer = toPdfSafeText(input.disclaimer || CERT_DISCLAIMER);
  const issueDateStr = formatIssueDate(input.issuedAt);
  const templateVer = input.templateVersion || CERTIFICATE_TEMPLATE_VERSION;

  // 1. Clean warm off-white editorial surface
  doc.setFillColor(...PALETTE.paper);
  doc.rect(0, 0, W, H, 'F');

  // 2. Subtle hairline outer frame + soft inner card wash
  doc.setDrawColor(...PALETTE.hairline);
  doc.setLineWidth(0.45);
  doc.roundedRect(12, 12, W - 24, H - 24, 4, 4, 'S');

  doc.setFillColor(...PALETTE.cardWash);
  doc.roundedRect(17, 17, W - 34, H - 34, 3, 3, 'F');

  // Clean interior sheet inside card wash
  doc.setFillColor(...PALETTE.paper);
  doc.setDrawColor(...PALETTE.hairline);
  doc.setLineWidth(0.3);
  doc.roundedRect(21, 21, W - 42, H - 42, 2.5, 2.5, 'FD');

  // 3. Top Header Row — Minimalist Learnbit Mark + Clean Kicker
  const logoCx = cx - 18;
  const logoCy = 34;
  doc.setFillColor(...PALETTE.emerald);
  doc.roundedRect(logoCx - 4.8, logoCy - 4.8, 9.6, 9.6, 2, 2, 'F');
  doc.setDrawColor(...PALETTE.paper);
  doc.setLineWidth(0.48);
  doc.line(logoCx - 2.6, logoCy + 1.8, logoCx - 0.2, logoCy + 1.0);
  doc.line(logoCx + 2.6, logoCy + 1.8, logoCx + 0.2, logoCy + 1.0);
  doc.line(logoCx - 2.6, logoCy - 1.4, logoCx - 0.2, logoCy - 2.0);
  doc.line(logoCx + 2.6, logoCy - 1.4, logoCx + 0.2, logoCy - 2.0);
  doc.line(logoCx - 2.6, logoCy - 1.4, logoCx - 2.6, logoCy + 1.8);
  doc.line(logoCx + 2.6, logoCy - 1.4, logoCx + 2.6, logoCy + 1.8);
  doc.line(logoCx, logoCy - 1.9, logoCx, logoCy + 1.1);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(...PALETTE.navy);
  doc.text('Learnbit', cx - 10, 35.8);

  doc.setFont('courier', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(...PALETTE.emerald);
  doc.text('CERTIFICATE OF COMPLETION', cx, 46, { align: 'center' });

  // Quiet top hairline divider
  doc.setDrawColor(...PALETTE.hairline);
  doc.setLineWidth(0.35);
  doc.line(cx - 42, 49.5, cx + 42, 49.5);

  // 4. Center Typography (generous whitespace, zero visual clutter)
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(...PALETTE.slate);
  doc.text('This certifies that', cx, 61, { align: 'center' });

  // Auto-scaling Recipient Name (supports long & Latin-1 Unicode names cleanly)
  let nameFontSize = 35;
  doc.setFont('times', 'bold');
  doc.setFontSize(nameFontSize);
  const maxNameWidth = 216;
  while (doc.getTextWidth(safeName) > maxNameWidth && nameFontSize > 17) {
    nameFontSize -= 1.2;
    doc.setFontSize(nameFontSize);
  }
  doc.setTextColor(...PALETTE.navy);
  doc.text(safeName, cx, 78, { align: 'center' });

  // Clean emerald hairline under recipient name
  const underlineHalf = Math.min(82, Math.max(40, doc.getTextWidth(safeName) * 0.52));
  doc.setDrawColor(...PALETTE.emerald);
  doc.setLineWidth(0.5);
  doc.line(cx - underlineHalf, 82.8, cx + underlineHalf, 82.8);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.2);
  doc.setTextColor(...PALETTE.slate);
  doc.text(
    'has successfully completed the assessment and demonstrated proficiency in',
    cx,
    94,
    { align: 'center' },
  );

  doc.setFont('times', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(...PALETTE.navy);
  const courseLines = doc.splitTextToSize(safeCourse, 210) as string[];
  doc.text(courseLines, cx, 105.5, { align: 'center' });

  const afterCourseY = courseLines.length > 1 ? 120 : 114.5;

  // Date & Optional Score metadata
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...PALETTE.emerald);
  const metaParts: string[] = [`Awarded ${issueDateStr}`];
  if (
    input.showScoreOnPdf !== false &&
    typeof input.scorePercent === 'number' &&
    Number.isFinite(input.scorePercent)
  ) {
    metaParts.push(`Assessment Score: ${input.scorePercent.toFixed(0)}%`);
  }
  metaParts.push(`Issued by ${issuerName}`);
  doc.text(metaParts.join('   ·   '), cx, afterCourseY + 2, { align: 'center' });

  // Quiet neutral sample badge (ONLY when isSample: true — zero giant red diagonal bars)
  if (input.isSample) {
    const pillW = 92;
    const pillH = 6.2;
    const pillX = cx - pillW / 2;
    const pillY = afterCourseY + 6.5;
    doc.setFillColor(...PALETTE.mutedPillBg);
    doc.setDrawColor(...PALETTE.hairline);
    doc.setLineWidth(0.3);
    doc.roundedRect(pillX, pillY, pillW, pillH, 3.1, 3.1, 'FD');
    doc.setFont('courier', 'bold');
    doc.setFontSize(6.6);
    doc.setTextColor(...PALETTE.slate);
    doc.text('SAMPLE PREVIEW - NOT AN ISSUED CREDENTIAL', cx, pillY + 4.1, { align: 'center' });
  }

  // 5. Horizontal Rule above Bottom Signature & Verification Zone
  doc.setDrawColor(...PALETTE.hairline);
  doc.setLineWidth(0.35);
  doc.line(30, 136, W - 30, 136);

  // 6. Bottom-Left: Shared Vector Calligraphy Signature & Metadata
  const sigX = 32;
  drawSignatureVector(doc, sigX, 139.5, 48);

  doc.setDrawColor(...PALETTE.hairline);
  doc.setLineWidth(0.35);
  doc.line(sigX, 155, sigX + 68, 155);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...PALETTE.navy);
  doc.text(issuerSignatory, sigX, 160.2);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...PALETTE.emerald);
  doc.text(issuerTitle, sigX, 164.6);

  doc.setFont('courier', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(...PALETTE.slate);
  doc.text(`Certificate ID: ${input.certificateId}`, sigX, 171.2);
  doc.text(`Verification ID: ${input.verificationId}`, sigX, 175.4);
  doc.text(`Template ${templateVer}`, sigX, 179.6);

  // 7. Bottom-Right: High-Contrast Scannable QR Code (quiet zone = 4 modules)
  const qrSizeMm = 30;
  const qrX = W - 34 - qrSizeMm;
  const qrY = 141.5;

  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(...PALETTE.hairline);
  doc.setLineWidth(0.35);
  doc.roundedRect(qrX - 1.5, qrY - 1.5, qrSizeMm + 3, qrSizeMm + 3, 1.5, 1.5, 'FD');

  const qrPngBuffer = await QRCode.toBuffer(verificationUrl, {
    type: 'png',
    errorCorrectionLevel: 'H',
    margin: 4,
    width: 600,
    color: {
      dark: '#000000',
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
  doc.setFontSize(7.0);
  doc.setTextColor(...PALETTE.navy);
  doc.text('Scan to verify', qrX + qrSizeMm / 2, qrY + qrSizeMm + 4.8, {
    align: 'center',
  });
  doc.setFont('courier', 'normal');
  doc.setFontSize(5.6);
  doc.setTextColor(...PALETTE.slate);
  const shortDisplayUrl = verificationUrl.replace(/^https?:\/\//, '');
  const verifySplitIdx = shortDisplayUrl.indexOf('/verify/');
  const urlLines =
    verifySplitIdx > 0
      ? [
          shortDisplayUrl.slice(0, verifySplitIdx + 8),
          shortDisplayUrl.slice(verifySplitIdx + 8),
        ]
      : (doc.splitTextToSize(shortDisplayUrl, 52) as string[]);
  doc.text(urlLines, qrX + qrSizeMm / 2, qrY + qrSizeMm + 8.0, {
    align: 'center',
    lineHeightFactor: 1.32,
  });

  // 8. Quiet Disclaimer Footer inside sheet
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  doc.setTextColor(...PALETTE.slate);
  doc.text(disclaimer, cx, H - 23.5, { align: 'center' });

  const arrayBuffer = doc.output('arraybuffer');
  const filename = buildCertificateFilename(input.recipientName, input.certificateId);
  return {
    buffer: Buffer.from(arrayBuffer),
    filename,
    verificationUrl,
  };
}
