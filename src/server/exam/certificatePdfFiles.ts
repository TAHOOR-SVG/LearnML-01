import { createHash } from 'node:crypto';
import { getDeployStore, getStore } from '@netlify/blobs';
import type { StoredCertificate } from '../certStore';
import {
  buildCertificateFilename,
  generateCertificatePdfBuffer,
  type CertificatePdfInput,
} from './certificatePdf';
import { resolvePublicSiteUrl } from './programs';

// Bump this when the PDF renderer or its bundled artwork changes.
const PDF_PREFIX = 'certificate-pdfs/v1';

function pdfStorageScope() {
  if (process.env.NETLIFY_DEV === 'true' || process.env.CONTEXT === 'dev') return 'dev';
  if (process.env.CONTEXT === 'production') return 'production';
  if (process.env.CONTEXT === 'deploy-preview' || process.env.CONTEXT === 'branch-deploy') {
    return 'deploy';
  }
  return null;
}

function openPdfStore(scope: NonNullable<ReturnType<typeof pdfStorageScope>>) {
  if (scope === 'deploy') return getDeployStore('certificate-files');
  return getStore(`learnbit-certificate-files-${scope}`);
}

export async function getCertificatePdf(
  cert: StoredCertificate,
  issuedAt: string,
): Promise<{ buffer: Buffer; filename: string }> {
  const input: CertificatePdfInput = {
    certificateId: cert.certificateId,
    verificationId: cert.verificationId,
    recipientName: cert.recipientName,
    courseTitle: cert.courseTitle,
    issuedAt,
    scorePercent: cert.showScorePublicly ? cert.scorePercent : undefined,
    showScoreOnPdf: cert.showScorePublicly,
    issuerName: cert.issuerName,
    issuerTitle: cert.issuerTitle,
    disclaimer: cert.disclaimer,
    templateVersion: cert.templateVersion,
    isSample: false,
    verificationBaseUrl: resolvePublicSiteUrl(),
  };
  const scope = pdfStorageScope();
  if (!scope) return generateCertificatePdfBuffer(input);

  // Include the render inputs so a privacy change or a new verification URL never reuses stale bytes.
  const version = createHash('sha256').update(JSON.stringify(input)).digest('hex');
  const key = `${PDF_PREFIX}/${encodeURIComponent(cert.certificateId)}/${version}.pdf`;
  let store;
  try {
    store = openPdfStore(scope);
    const bytes = await store.get(key, { type: 'arrayBuffer' });
    if (bytes) {
      return {
        buffer: Buffer.from(bytes),
        filename: buildCertificateFilename(cert.recipientName, cert.certificateId),
      };
    }
  } catch {
    // A cache failure must not block an authorized download.
    return generateCertificatePdfBuffer(input);
  }

  const pdf = await generateCertificatePdfBuffer(input);
  try {
    await store.set(key, new Blob([new Uint8Array(pdf.buffer)], { type: 'application/pdf' }), {
      onlyIfNew: true,
    });
  } catch {
    // Serve the PDF and let a later download retry the write.
  }
  return pdf;
}

export async function probeCertificatePdfStorage() {
  const scope = pdfStorageScope();
  if (!scope) return 'disabled';
  try {
    await openPdfStore(scope).getMetadata(`${PDF_PREFIX}/__health_probe__`);
    return 'reachable';
  } catch {
    return 'unavailable';
  }
}
