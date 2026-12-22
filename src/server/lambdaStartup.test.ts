import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

test('Netlify Lambda without require(ESM) starts and protects student routes', () => {
  execFileSync(process.execPath, ['--no-experimental-require-module', '--import', 'tsx', '--input-type=module', '-e', `
    import assert from 'node:assert/strict';
    import handler from './netlify/functions/tutor.ts';
    const invoke = path => handler(new Request('https://learnbitofficial.netlify.app' + path), {});
    const health = await invoke('/api/tutor/health');
    assert.equal(health.status, 200);
    assert.equal((await health.json()).ok, true);
    for (const path of ['/api/tutor/usage', '/api/exam/eligibility', '/api/certificates/mine']) {
      const res = await invoke(path);
      assert.equal(res.status, 401, path);
      assert.match(res.headers.get('content-type') || '', /application\\/json/);
    }
  `], { timeout: 30000 });
});
