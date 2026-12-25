#!/usr/bin/env node
/**
 * Safe one-shot migration tool: Netlify Blobs -> Firebase Firestore (named DB).
 *
 * Usage:
 *   npx tsx scripts/migrate-blobs-to-firestore.mjs --dry-run
 *   npx tsx scripts/migrate-blobs-to-firestore.mjs --prefix cert/
 *   npx tsx scripts/migrate-blobs-to-firestore.mjs --limit 1000
 *
 * Guarantees:
 * - Reads strictly from the configured site-wide Netlify Blobs store (`learnbit-cert-production`).
 * - Writes strictly to the configured named Firestore database (`ai-studio-learnml-f3841504-6597-4aa5-a0ce-c538f6b09006`).
 * - NEVER deletes or modifies Netlify Blobs records.
 * - Uses `onlyIfNew: true` so newer Firestore records are NEVER overwritten.
 */
import process from 'node:process';
import { NetlifyBlobsBackend, hasExplicitNetlifyBlobsEnv, resolveBlobStoreName } from '../src/server/blobAdapter';
import { cloudEnabled } from '../src/server/admin/cloudDirectory';
import { FirestoreBlobBackend, migrateLegacyToFirestore } from '../src/server/firestoreBlobBackend';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const prefixIdx = args.indexOf('--prefix');
const prefix = prefixIdx >= 0 ? args[prefixIdx + 1] : undefined;
const limitIdx = args.indexOf('--limit');
const limit = limitIdx >= 0 ? Number.parseInt(args[limitIdx + 1] || '1000', 10) : 1000;

async function main() {
  if (!cloudEnabled()) {
    console.error('Error: FIREBASE_SERVICE_ACCOUNT_JSON or GOOGLE_APPLICATION_CREDENTIALS is required.');
    process.exit(1);
  }
  if (!hasExplicitNetlifyBlobsEnv()) {
    console.error(
      'Error: Netlify Blobs credentials are required (NETLIFY_SITE_ID + NETLIFY_AUTH_TOKEN, or NETLIFY_BLOBS_CONTEXT).',
    );
    process.exit(1);
  }

  const storeName = process.env.LEARNBIT_LEGACY_BLOBS_STORE?.trim() || resolveBlobStoreName();
  const primary = new FirestoreBlobBackend();
  const legacy = new NetlifyBlobsBackend({ storeName });

  console.log(`Starting ${dryRun ? 'DRY-RUN ' : ''}migration from Netlify Blobs (${storeName}) -> Firestore (${primary.storeName})...`);
  const report = await migrateLegacyToFirestore(primary, legacy, { dryRun, prefix, limit });
  console.log(JSON.stringify(report, null, 2));
  if (report.failed > 0) {
    process.exit(2);
  }
}

main().catch((err) => {
  console.error('Migration failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
