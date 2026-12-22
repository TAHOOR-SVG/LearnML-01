import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { sanitizeInternalRedirect, isPublicRoute } from '../utils/authRedirect';
import { getPlatformStats } from '../utils/platformStats';
import { resolveGeminiApiKey } from '../server/geminiTutor';
import { createTutorApp } from '../server/apiApp';
import { QuotaStore } from '../server/quotaStore';

test('sanitizeInternalRedirect permits valid internal paths and blocks unsafe or looping URLs', () => {
  assert.equal(sanitizeInternalRedirect('/learn'), '/learn');
  assert.equal(sanitizeInternalRedirect('/visualise/linear-regression?step=2#lab'), '/visualise/linear-regression?step=2#lab');
  assert.equal(sanitizeInternalRedirect('/studio/workspace'), '/studio/workspace');

  // Unsafe targets fall back
  assert.equal(sanitizeInternalRedirect('https://evil.example/phish', '/'), '/');
  assert.equal(sanitizeInternalRedirect('//evil.example', '/'), '/');
  assert.equal(sanitizeInternalRedirect('/\\evil.example', '/'), '/');
  assert.equal(sanitizeInternalRedirect('javascript:alert(1)', '/'), '/');
  assert.equal(sanitizeInternalRedirect('/login?next=/learn', '/'), '/');
  assert.equal(sanitizeInternalRedirect('/signup', '/'), '/');
  assert.equal(sanitizeInternalRedirect('/forgot-password', '/'), '/');
  assert.equal(sanitizeInternalRedirect('/reset-password?oobCode=123', '/'), '/');
  assert.equal(sanitizeInternalRedirect('/verify-email', '/'), '/');
  assert.equal(sanitizeInternalRedirect('/learn\r\nSet-Cookie: bad', '/'), '/');
  assert.equal(sanitizeInternalRedirect('', '/progress'), '/progress');
  assert.equal(sanitizeInternalRedirect(null, '/progress'), '/progress');
});

test('isPublicRoute separates public visitor pages from protected student pages', () => {
  for (const pub of ['/', '/about', '/login', '/signup', '/forgot-password', '/reset-password', '/verify-email', '/privacy', '/terms', '/about/']) {
    assert.equal(isPublicRoute(pub), true, `Expected ${pub} to be public`);
  }

  for (const priv of ['/learn', '/learn/m01-intro-ai', '/explore', '/visualise', '/visualise/knn', '/studio', '/build/python', '/progress', '/profile', '/settings', '/quiz', '/practice/interview']) {
    assert.equal(isPublicRoute(priv), false, `Expected ${priv} to be protected`);
  }
});

test('getPlatformStats computes positive real counts from registries', () => {
  const stats = getPlatformStats();
  assert.ok(stats.modules > 0);
  assert.ok(stats.lessons >= stats.modules);
  assert.ok(stats.visualisers > 0);
  assert.ok(stats.codingExercises > 0);
  assert.ok(stats.guidedProjects > 0);
  assert.ok(stats.glossaryTerms > 0);
});

test('resolveGeminiApiKey reads single or comma-separated GEMINI_API_KEYS and rejects placeholders', () => {
  assert.equal(resolveGeminiApiKey(''), '');
  assert.equal(resolveGeminiApiKey('your_gemini_api_key_here'), '');
  assert.equal(resolveGeminiApiKey('AIzaExampleFakeKey123456'), '');
  assert.equal(resolveGeminiApiKey('  test-real-key-987654321  '), 'test-real-key-987654321');
  assert.equal(
    resolveGeminiApiKey('your_gemini_api_key_here, first-valid-key-12345, second-valid-key-67890'),
    'first-valid-key-12345',
  );
});

test('all protected /api/tutor endpoints enforce HTTP 401 when unauthenticated', async () => {
  const store = new QuotaStore({ filePath: null });
  const app = createTutorApp(store);
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const { port } = server.address() as AddressInfo;
  const base = `http://127.0.0.1:${port}`;

  try {
    const health = await fetch(`${base}/api/tutor/health`);
    assert.equal(health.status, 200);

    const protectedGet = ['/api/tutor/usage'];
    for (const route of protectedGet) {
      const res = await fetch(`${base}${route}`);
      assert.equal(res.status, 401, `Expected 401 for GET ${route}`);
    }

    const protectedPost = [
      '/api/tutor/chat',
      '/api/tutor/explain',
      '/api/tutor/hint',
      '/api/tutor/code-review',
      '/api/tutor/generate-practice',
      '/api/tutor/interview',
    ];
    for (const route of protectedPost) {
      const res = await fetch(`${base}${route}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer invalid.token.here' },
        body: JSON.stringify({ prompt: 'test', topic: 'test', taskDescription: 'test' }),
      });
      assert.equal(res.status, 401, `Expected 401 for POST ${route}`);
      const json = (await res.json()) as { code: string; requiresAuth: boolean };
      assert.ok(json.code === 'auth_required' || json.code === 'token_invalid');
      assert.equal(json.requiresAuth, true);
    }
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
