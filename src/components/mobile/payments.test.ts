import test from 'node:test';
import assert from 'node:assert/strict';
import { getMobileHeaderMeta, shouldShowMobileBottomNav } from './mobileRoutes';
import { isPublicRoute } from '../../utils/authRedirect';

test('Mobile payment and policy links preserve login boundaries and return paths', () => {
  for (const path of ['/contact', '/refunds']) {
    assert.equal(isPublicRoute(path), true);
    assert.equal(getMobileHeaderMeta(path, false).backTo, '/');
    assert.equal(getMobileHeaderMeta(path, true).backTo, '/profile');
  }
  assert.equal(isPublicRoute('/payments'), false);
  assert.equal(isPublicRoute('/admin/revenue'), false);
  assert.equal(getMobileHeaderMeta('/payments?return=1', true).title, 'My Payments');
  assert.equal(shouldShowMobileBottomNav('/payments', true, false), true);
  assert.equal(shouldShowMobileBottomNav('/certificates/final-exam/ml', true, false), false);
});
