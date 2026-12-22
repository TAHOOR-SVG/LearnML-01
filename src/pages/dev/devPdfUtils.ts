export interface ValidatedPdfResult {
  bytes: Uint8Array;
  filename: string;
  byteLength: number;
}

const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46, 0x2d]; // %PDF-

export function parsePdfFilenameFromHeader(
  disposition: string | null | undefined,
  fallbackFilename: string,
): string {
  if (!disposition) return fallbackFilename;
  const quoted = disposition.match(/filename="([^"]+)"/i);
  if (quoted?.[1]) return quoted[1];
  const bare = disposition.match(/filename=([^;\s]+)/i);
  if (bare?.[1]) return bare[1].replace(/^['"]|['"]$/g, '');
  return fallbackFilename;
}

export function isValidPdfBytes(bytes: Uint8Array): boolean {
  if (!(bytes instanceof Uint8Array) || bytes.length < 32) {
    return false;
  }
  for (let i = 0; i < PDF_MAGIC.length; i++) {
    if (bytes[i] !== PDF_MAGIC[i]) {
      return false;
    }
  }

  // Explicitly ensure no HTML/JSON wrapper is mistaken for a PDF
  const headText = new TextDecoder('ascii', { fatal: false })
    .decode(bytes.subarray(0, 64))
    .trimStart()
    .toLowerCase();
  if (
    headText.startsWith('<!doctype') ||
    headText.startsWith('<html') ||
    headText.startsWith('{')
  ) {
    return false;
  }

  // Check tail for standard PDF %%EOF trailer
  const tailStart = Math.max(0, bytes.length - 1024);
  const tailText = new TextDecoder('ascii', { fatal: false }).decode(
    bytes.subarray(tailStart),
  );
  return tailText.includes('%%EOF');
}

export async function fetchValidatedPdfBytes(
  url: string,
  fallbackFilename: string,
): Promise<ValidatedPdfResult> {
  const res = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/pdf' },
    cache: 'no-store',
  });

  const contentType = (res.headers.get('content-type') || '').toLowerCase();

  if (!res.ok) {
    if (contentType.includes('application/json')) {
      const json = (await res.json().catch(() => null)) as { error?: string } | null;
      throw new Error(json?.error || `Failed to load PDF (HTTP ${res.status}).`);
    }
    const text = (await res.text().catch(() => '')).trim();
    throw new Error(
      text && !text.startsWith('<')
        ? text.slice(0, 220)
        : `Failed to load PDF (HTTP ${res.status}).`,
    );
  }

  if (contentType.includes('text/html')) {
    throw new Error(
      'Server returned an HTML page instead of PDF binary data. Refresh the page and try again.',
    );
  }

  const buffer = await res.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  if (!isValidPdfBytes(bytes)) {
    throw new Error(
      'Downloaded response failed PDF binary validation (missing %PDF- signature or incomplete file).',
    );
  }

  const filename = parsePdfFilenameFromHeader(
    res.headers.get('content-disposition'),
    fallbackFilename,
  );

  return {
    bytes,
    filename: filename.toLowerCase().endsWith('.pdf') ? filename : `${filename}.pdf`,
    byteLength: bytes.byteLength,
  };
}

export function triggerPdfBlobDownload(bytes: Uint8Array, filename: string): void {
  if (!isValidPdfBytes(bytes)) {
    throw new Error('Cannot download invalid or corrupted PDF data.');
  }
  const safeCopy = new Uint8Array(bytes.byteLength);
  safeCopy.set(bytes);

  const blob = new Blob([safeCopy], { type: 'application/pdf' });
  const blobUrl = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename.toLowerCase().endsWith('.pdf') ? filename : `${filename}.pdf`;
  link.rel = 'noopener noreferrer';
  link.style.display = 'none';

  document.body.appendChild(link);
  link.click();
  link.remove();

  // Keep Object URL alive long enough for iframe download managers to complete reading the Blob
  window.setTimeout(() => {
    URL.revokeObjectURL(blobUrl);
  }, 60_000);
}
