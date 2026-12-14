/**
 * Copy the monorepo design tokens into vendor/design-tokens.
 *
 * Vercel deploys this repo on its own, without the monorepo, so a
 * `file:../../packages/design-tokens` dependency cannot resolve there.
 * The vendored copy keeps the deploy self-contained; run this script in
 * the monorepo after changing packages/design-tokens.
 */
import { cpSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const from = join(here, '../../../packages/design-tokens');
const to = join(here, '../vendor/design-tokens');

try {
  rmSync(to, { recursive: true, force: true });
  cpSync(from, to, {
    recursive: true,
    filter: (src) => !/[\\/](node_modules|\.git)([\\/]|$)/.test(src),
  });
  console.log(`copied ${from} -> ${to}`);
} catch (error) {
  console.error('design token copy failed:', error instanceof Error ? error.message : error);
  process.exit(1);
}
