import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

/**
 * Ensures OpenNext deduplicates repeated client-reference sections for both
 * `page_client-reference-manifest.js` AND `route_client-reference-manifest.js`,
 * keeping the compiled Cloudflare Worker well within the 3 MiB Free Plan gzip limit.
 */
const loadManifestPluginPath = path.join(
  process.cwd(),
  'node_modules/@opennextjs/cloudflare/dist/cli/build/patches/plugins/load-manifest.js',
);

if (fs.existsSync(loadManifestPluginPath)) {
  const source = fs.readFileSync(loadManifestPluginPath, 'utf8');
  const originalCondition = 'if (path.endsWith("page_client-reference-manifest.js")) {';
  const patchedCondition = 'if (path.endsWith("_client-reference-manifest.js")) {';
  if (source.includes(originalCondition)) {
    fs.writeFileSync(
      loadManifestPluginPath,
      source.replace(originalCondition, patchedCondition),
      'utf8',
    );
    console.log('Applied OpenNext route_client-reference-manifest factoring optimization.');
  }
}

const bin = path.join(
  process.cwd(),
  'node_modules/@opennextjs/cloudflare/dist/cli/index.js',
);

const result = spawnSync(process.execPath, [bin, 'build', ...process.argv.slice(2)], {
  stdio: 'inherit',
  env: {
    ...process.env,
    NEXT_IMAGE_UNOPTIMIZED: process.env.NEXT_IMAGE_UNOPTIMIZED ?? 'true',
    NEXT_PUBLIC_APP_ENV: process.env.NEXT_PUBLIC_APP_ENV ?? 'staging',
    NEXT_PUBLIC_SITE_URL:
      process.env.NEXT_PUBLIC_SITE_URL ?? 'https://elitehospital.dsecops88.online',
    TRUSTED_PROXY_PLATFORM: process.env.TRUSTED_PROXY_PLATFORM ?? 'cloudflare',
  },
});

process.exit(result.status ?? 1);
