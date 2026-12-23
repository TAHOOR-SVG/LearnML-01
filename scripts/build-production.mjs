import { spawnSync } from 'node:child_process';
import process from 'node:process';
import path from 'node:path';

/**
 * Cross-platform production build wrapper for Learnbit.
 *
 * Ensures Vite always runs with NODE_ENV=production and --mode production
 * regardless of the caller shell's inherited NODE_ENV, while leaving
 * Netlify's dependency-installation phase untouched so devDependencies remain available.
 */
const buildEnv = {
  ...process.env,
  NODE_ENV: 'production',
};

const steps = [
  { label: 'Generate brand assets', cmd: process.execPath, args: ['scripts/generate-brand-assets.mjs'] },
  {
    label: 'Vite production build',
    cmd: process.execPath,
    args: [path.resolve('node_modules/vite/bin/vite.js'), 'build', '--mode', 'production'],
  },
  {
    label: 'Verify production build & bundle privacy',
    cmd: process.execPath,
    args: ['scripts/verify-production-build.mjs'],
  },
];

for (const step of steps) {
  console.log(`\n▶ ${step.label}...`);
  const result = spawnSync(step.cmd, step.args, {
    stdio: 'inherit',
    env: buildEnv,
  });
  if (result.error) {
    console.error(`Failed to launch "${step.label}":`, result.error.message);
    process.exit(1);
  }
  if (typeof result.status === 'number' && result.status !== 0) {
    console.error(`Step "${step.label}" exited with status ${result.status}.`);
    process.exit(result.status);
  }
}
