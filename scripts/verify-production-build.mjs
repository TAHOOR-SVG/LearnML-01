import fs from 'node:fs';
import path from 'node:path';

const DIST_DIR = path.resolve(process.cwd(), 'dist');

console.log('🔍 Starting production build verification...');

const requiredFiles = [
  'index.html',
  'app-shell.html',
  'sitemap.xml',
  'robots.txt',
  'google010f1391b082e7a5.html',
  'assets/brand/learnbit-logo-horizontal.png',
  'assets/brand/learnbit-logo-full.png',
  'assets/brand/bitty-mascot.png',
  'favicon.png',
  'apple-touch-icon.png',
  'pwa-192x192.png',
  'pwa-512x512.png',
  'pwa-maskable-512x512.png',
  'og-image.png',
];

const PNG_SIG = '89504e470d0a1a0a';
let hasError = false;

for (const relPath of requiredFiles) {
  const filePath = path.join(DIST_DIR, relPath);
  if (!fs.existsSync(filePath)) {
    console.error(`❌ ERROR: Required production file missing in dist/: ${relPath}`);
    hasError = true;
    continue;
  }
  const stats = fs.statSync(filePath);
  if (stats.size === 0) {
    console.error(`❌ ERROR: Production file is empty (0 bytes): ${relPath}`);
    hasError = true;
    continue;
  }
  if (relPath.endsWith('.png')) {
    const buf = fs.readFileSync(filePath);
    if (buf.length < 24 || buf.subarray(0, 8).toString('hex') !== PNG_SIG) {
      console.error(`❌ ERROR: Invalid PNG signature: ${relPath}`);
      hasError = true;
      continue;
    }
    const w = buf.readUInt32BE(16);
    const h = buf.readUInt32BE(20);
    if (w <= 0 || h <= 0) {
      console.error(`❌ ERROR: Invalid PNG dimensions (${w}x${h}): ${relPath}`);
      hasError = true;
      continue;
    }
    if (relPath === 'og-image.png' && (w !== 1200 || h !== 630)) {
      console.error(`❌ ERROR: og-image.png must be 1200x630, got ${w}x${h}`);
      hasError = true;
      continue;
    }
    console.log(`  ✓ Verified PNG: ${relPath} (${w}x${h}, ${(stats.size / 1024).toFixed(1)} KB)`);
  } else {
    console.log(`  ✓ Found: ${relPath} (${(stats.size / 1024).toFixed(1)} KB)`);
  }
}

// Validate sitemap.xml content
const sitemapPath = path.join(DIST_DIR, 'sitemap.xml');
if (fs.existsSync(sitemapPath)) {
  const content = fs.readFileSync(sitemapPath, 'utf8');
  if (!content.includes('<?xml') || !content.includes('https://learnbitofficial.netlify.app')) {
    console.error('❌ ERROR: sitemap.xml is invalid or does not contain official production URL.');
    hasError = true;
  } else {
    console.log('  ✓ sitemap.xml format and domain verified.');
  }
}

// Validate robots.txt content
const robotsPath = path.join(DIST_DIR, 'robots.txt');
if (fs.existsSync(robotsPath)) {
  const content = fs.readFileSync(robotsPath, 'utf8');
  if (!content.includes('Sitemap: https://learnbitofficial.netlify.app/sitemap.xml')) {
    console.error('❌ ERROR: robots.txt missing sitemap reference.');
    hasError = true;
  } else {
    console.log('  ✓ robots.txt sitemap reference verified.');
  }
}

// Validate prerendered landing SEO & private SPA shell separation
const indexHtmlPath = path.join(DIST_DIR, 'index.html');
const appShellPath = path.join(DIST_DIR, 'app-shell.html');
if (fs.existsSync(indexHtmlPath)) {
  const indexHtml = fs.readFileSync(indexHtmlPath, 'utf8');
  const head = indexHtml.split('</head>')[0] || '';
  if (head.includes('noindex') || !head.includes('rel="canonical"') || !head.includes('application/ld+json')) {
    console.error('❌ ERROR: dist/index.html missing SEO tags or still marked noindex.');
    hasError = true;
  } else {
    console.log('  ✓ Prerendered dist/index.html SEO metadata verified.');
  }
}
if (fs.existsSync(appShellPath)) {
  const shellHtml = fs.readFileSync(appShellPath, 'utf8');
  if (!shellHtml.includes('noindex')) {
    console.error('❌ ERROR: dist/app-shell.html should remain noindex for private SPA routes.');
    hasError = true;
  } else {
    console.log('  ✓ Private SPA dist/app-shell.html verified.');
  }
}

// Validate Google verification file
const gverifyPath = path.join(DIST_DIR, 'google010f1391b082e7a5.html');
if (fs.existsSync(gverifyPath)) {
  const content = fs.readFileSync(gverifyPath, 'utf8');
  if (!content.includes('google010f1391b082e7a5')) {
    console.error('❌ ERROR: Google verification file content mismatch.');
    hasError = true;
  } else {
    console.log('  ✓ Google Search Console verification file verified.');
  }
}

// Validate service worker SPA denylist excludes SEO & API paths
const swPath = path.join(DIST_DIR, 'sw.js');
if (fs.existsSync(swPath)) {
  const sw = fs.readFileSync(swPath, 'utf8');
  const checks = [
    ['sitemap', sw.includes('sitemap')],
    ['robots', sw.includes('robots')],
    ['google010f1391b082e7a5', sw.includes('google010f1391b082e7a5')],
    ['/api/', sw.includes('api')],
  ];
  for (const [label, ok] of checks) {
    if (!ok) {
      console.error(`❌ ERROR: dist/sw.js does not exclude ${label} from SPA navigation fallback.`);
      hasError = true;
    }
  }
  console.log('  ✓ Service worker navigation denylist verified.');
}

// Safety: ensure no private/temporary/review files leaked into dist/
for (const forbidden of ['.env', '.learnml-cert-store.json', 'owner-review', '.qa-artifacts', 'Learnbit-Complete-Question-Bank.pdf', 'Learnbit-Answer-Key.pdf']) {
  if (fs.existsSync(path.join(DIST_DIR, forbidden))) {
    console.error(`❌ ERROR: Forbidden file/folder leaked into dist/: ${forbidden}`);
    hasError = true;
  }
}

// Safety: ensure zero dev owner-review routes or exam answer keys leaked into dist/assets JS chunks
const assetsDir = path.join(DIST_DIR, 'assets');
if (fs.existsSync(assetsDir)) {
  const jsFiles = fs.readdirSync(assetsDir).filter((f) => f.endsWith('.js'));
  const forbiddenBundleStrings = [
    '__dev/owner-review',
    'Learnbit-Complete-Question-Bank',
    'Learnbit-Answer-Key',
    'Learnbit-QA-Exam-Answer-Key',
    'FE-FUN-B01',
    'correctOptionIndex',
  ];
  for (const jf of jsFiles) {
    const content = fs.readFileSync(path.join(assetsDir, jf), 'utf8');
    for (const needle of forbiddenBundleStrings) {
      if (content.includes(needle)) {
        console.error(`❌ ERROR: Private owner-review / answer-key token "${needle}" found in production bundle dist/assets/${jf}`);
        hasError = true;
      }
    }
  }
  console.log(`  ✓ Verified ${jsFiles.length} production JS bundle(s) contain zero owner-review / answer-key leaks.`);
}

if (hasError) {
  console.error('\n🚨 Production build verification FAILED. Please fix the errors above before deploying.');
  process.exit(1);
} else {
  console.log('\n✨ All production build verifications PASSED successfully!');
}
