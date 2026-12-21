import fs from 'node:fs';
import path from 'node:path';

const DIST_DIR = path.resolve(process.cwd(), 'dist');

console.log('🔍 Starting production build verification...');

const requiredFiles = [
  'index.html',
  'sitemap.xml',
  'robots.txt',
  'google010f1391b082e7a5.html',
  'assets/brand/learnbit-logo-horizontal.png',
  'assets/brand/learnbit-logo-full.png',
  'assets/brand/bitty-mascot.png',
  'favicon.png',
  'apple-touch-icon.png',
  'og-image.png'
];

let hasError = false;

for (const relPath of requiredFiles) {
  const filePath = path.join(DIST_DIR, relPath);
  if (!fs.existsSync(filePath)) {
    console.error(`❌ ERROR: Required production file missing in dist/: ${relPath}`);
    hasError = true;
  } else {
    const stats = fs.statSync(filePath);
    if (stats.size === 0) {
      console.error(`❌ ERROR: Production file is empty (0 bytes): ${relPath}`);
      hasError = true;
    } else {
      console.log(`  ✓ Found: ${relPath} (${(stats.size / 1024).toFixed(1)} KB)`);
    }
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

if (hasError) {
  console.error('\n🚨 Production build verification FAILED. Please fix the errors above before deploying.');
  process.exit(1);
} else {
  console.log('\n✨ All production build verifications PASSED successfully!');
}
