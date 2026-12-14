import { existsSync, statSync } from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

if (!process.env.NODE_ENV) {
  process.env.NODE_ENV = 'production';
}
if (!process.env.RAYON_NUM_THREADS) {
  process.env.RAYON_NUM_THREADS = '1';
}
if (!process.env.UV_THREADPOOL_SIZE) {
  process.env.UV_THREADPOOL_SIZE = '2';
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const bundlePath = path.join(__dirname, 'server.bundle.mjs');
const tsEntryPath = path.join(__dirname, 'server.ts');

async function importWithBootFilter(targetUrl) {
  const originalWarn = console.warn;
  console.warn = (...args) => {
    if (
      typeof args[0] === 'string' &&
      args[0].includes('Node.js 20 and below are deprecated')
    ) {
      return;
    }
    return originalWarn.apply(console, args);
  };
  try {
    return await import(targetUrl);
  } finally {
    console.warn = originalWarn;
  }
}

async function startEntry() {
  let bundleStale = false;
  if (existsSync(bundlePath) && existsSync(tsEntryPath)) {
    try {
      bundleStale = statSync(tsEntryPath).mtimeMs > statSync(bundlePath).mtimeMs;
    } catch {
      bundleStale = false;
    }
  }
  const shouldBuildBundle =
    existsSync(tsEntryPath) &&
    (!existsSync(bundlePath) || bundleStale || process.env.FORCE_REBUILD_SERVER === '1');

  if (shouldBuildBundle) {
    try {
      const esbuild = await import('esbuild');
      await esbuild.build({
        entryPoints: [tsEntryPath],
        bundle: true,
        platform: 'node',
        format: 'esm',
        packages: 'external',
        outfile: bundlePath,
      });
    } catch {
      // Fall back to direct TS / tsx execution below
    }
  }

  if (existsSync(bundlePath)) {
    await importWithBootFilter(pathToFileURL(bundlePath).href);
    return;
  }

  try {
    await importWithBootFilter(pathToFileURL(tsEntryPath).href);
  } catch {
    const { register } = await import('tsx/esm/api');
    register();
    await importWithBootFilter(pathToFileURL(tsEntryPath).href);
  }
}

startEntry().catch((err) => {
  console.error('Failed to start server entry:', err);
  process.exit(1);
});
