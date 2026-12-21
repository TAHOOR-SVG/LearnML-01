import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  normalizePath,
  isLessonReaderPath,
  isPythonWorkspacePath,
  isFocusedMobileScreen,
  shouldShowMobileBottomNav,
  getTimeAwareGreeting,
  getMobileHeaderMeta,
} from '../components/mobile/mobileRoutes.ts';

test('normalizePath strips trailing slashes and preserves root', () => {
  assert.equal(normalizePath('/'), '/');
  assert.equal(normalizePath('/learn/'), '/learn');
  assert.equal(normalizePath('/learn/m1/l1///'), '/learn/m1/l1');
  assert.equal(normalizePath(''), '/');
});

test('isLessonReaderPath distinguishes hub/utility pages from individual lessons', () => {
  assert.equal(isLessonReaderPath('/learn'), false);
  assert.equal(isLessonReaderPath('/learn/glossary'), false);
  assert.equal(isLessonReaderPath('/learn/bookmarks'), false);
  assert.equal(isLessonReaderPath('/learn/notes'), false);
  assert.equal(isLessonReaderPath('/learn/revision'), false);
  assert.equal(isLessonReaderPath('/learn/foundations'), true);
  assert.equal(isLessonReaderPath('/learn/foundations/intro-to-ml'), true);
});

test('isPythonWorkspacePath identifies coding environments correctly', () => {
  assert.equal(isPythonWorkspacePath('/build/python'), true);
  assert.equal(isPythonWorkspacePath('/build/notebook'), true);
  assert.equal(isPythonWorkspacePath('/build/projects/titanic'), true);
  assert.equal(isPythonWorkspacePath('/build/projects'), false);
  assert.equal(isPythonWorkspacePath('/studio'), false);
});

test('isFocusedMobileScreen hides global chrome on focused learning and lab routes', () => {
  assert.equal(isFocusedMobileScreen('/learn/m1/l1'), true);
  assert.equal(isFocusedMobileScreen('/build/python'), true);
  assert.equal(isFocusedMobileScreen('/build/notebook'), true);
  assert.equal(isFocusedMobileScreen('/studio/workspace'), true);
  assert.equal(isFocusedMobileScreen('/visualise/linear-regression'), true);
  assert.equal(isFocusedMobileScreen('/experiments/spam-detection'), false);
  assert.equal(isFocusedMobileScreen('/'), false);
  assert.equal(isFocusedMobileScreen('/learn'), false);
  assert.equal(isFocusedMobileScreen('/explore'), false);
  assert.equal(isFocusedMobileScreen('/studio'), false);
  assert.equal(isFocusedMobileScreen('/profile'), false);
});

test('shouldShowMobileBottomNav enforces signed-in, non-focused, non-overlay rules', () => {
  assert.equal(shouldShowMobileBottomNav('/', false, false), false);
  assert.equal(shouldShowMobileBottomNav('/login', false, false), false);
  assert.equal(shouldShowMobileBottomNav('/signup', false, false), false);
  assert.equal(shouldShowMobileBottomNav('/', true, false), true);
  assert.equal(shouldShowMobileBottomNav('/learn', true, false), true);
  assert.equal(shouldShowMobileBottomNav('/explore', true, false), true);
  assert.equal(shouldShowMobileBottomNav('/studio', true, false), true);
  assert.equal(shouldShowMobileBottomNav('/profile', true, false), true);
  assert.equal(shouldShowMobileBottomNav('/progress', true, false), true);
  // Hidden on focused workspaces (prevents double bottom bars)
  assert.equal(shouldShowMobileBottomNav('/learn/m1/l1', true, false), false);
  assert.equal(shouldShowMobileBottomNav('/build/python', true, false), false);
  assert.equal(shouldShowMobileBottomNav('/studio/workspace', true, false), false);
  // Hidden when fullscreen overlay / Ask LearnML is open
  assert.equal(shouldShowMobileBottomNav('/', true, true), false);
  assert.equal(shouldShowMobileBottomNav('/learn', true, true), false);
});

test('getTimeAwareGreeting returns appropriate greeting across day', () => {
  assert.equal(getTimeAwareGreeting(7), 'Good morning');
  assert.equal(getTimeAwareGreeting(14), 'Good afternoon');
  assert.equal(getTimeAwareGreeting(20), 'Good evening');
});

test('getMobileHeaderMeta returns sensible back targets and titles', () => {
  const home = getMobileHeaderMeta('/', true);
  assert.equal(home.mode, 'brand');
  assert.equal(home.title, 'Learnbit');

  const lesson = getMobileHeaderMeta('/learn/foundations/intro', true);
  assert.equal(lesson.backTo, '/learn');

  const vis = getMobileHeaderMeta('/visualise/knn', true);
  assert.equal(vis.backTo, '/explore');

  const about = getMobileHeaderMeta('/about', false);
  assert.equal(about.backTo, '/');
});

test('PWA icon assets exist and vite config excludes API/Firebase/Gemini from SW cache', () => {
  const root = process.cwd();
  for (const file of [
    'public/icon.svg',
    'public/pwa-192x192.png',
    'public/pwa-512x512.png',
    'public/pwa-maskable-512x512.png',
    'public/apple-touch-icon.png',
  ]) {
    const full = path.join(root, file);
    assert.equal(fs.existsSync(full), true, `Missing ${file}`);
    assert.ok(fs.statSync(full).size > 200, `${file} appears empty`);
  }

  const viteConfig = fs.readFileSync(path.join(root, 'vite.config.ts'), 'utf8');
  assert.ok(viteConfig.includes("registerType: 'prompt'"));
  assert.ok(viteConfig.includes('enabled: false'));
  assert.ok(viteConfig.includes('NetworkOnly'));
  assert.ok(viteConfig.includes('identitytoolkit'));
  assert.ok(viteConfig.includes('firestore'));
  assert.ok(viteConfig.includes('generativelanguage'));
  assert.ok(viteConfig.includes('/api/'));
  assert.ok(viteConfig.includes('/.netlify/'));
});

test('Footer is hidden on mobile viewports via responsive CSS', () => {
  const footer = fs.readFileSync(
    path.join(process.cwd(), 'src/components/Footer.tsx'),
    'utf8',
  );
  assert.ok(footer.includes('hidden md:block'));
});
