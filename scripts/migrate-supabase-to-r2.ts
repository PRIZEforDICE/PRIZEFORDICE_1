import 'dotenv/config';
import crypto from 'crypto';
import { existsSync } from 'fs';
import fs from 'fs/promises';
import path from 'path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  buildR2PublicUrl,
  getR2Config,
  headR2Object,
  normalizeSafeR2ObjectKey,
  R2_IMMUTABLE_CACHE_CONTROL,
  recordMediaAssetMetadata,
  uploadBufferToR2,
} from '../serverR2.ts';

interface MigrationCandidate {
  objectKey: string;
  source: 'supabase' | 'local';
  localPath?: string;
  mimeType: string;
  expectedSize?: number;
}

interface MigrationItemResult {
  objectKey: string;
  source: 'supabase' | 'local';
  status: 'migrated' | 'verified-existing' | 'dry-run' | 'skipped' | 'error';
  publicUrl?: string;
  sizeBytes?: number;
  sha256?: string;
  reason?: string;
}

const MIME_BY_EXT: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  avif: 'image/avif',
  gif: 'image/gif',
  mp4: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
  m4v: 'video/x-m4v',
  ogv: 'video/ogg',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  m4a: 'audio/mp4',
  ogg: 'audio/ogg',
  aac: 'audio/aac',
};

const PRIVATE_BUCKET_BLOCKLIST = new Set(['pfd-system', 'private', 'system', 'backups']);
const ALLOWED_PUBLIC_SOURCE_BUCKETS = new Set(['pfd-media']);

function parseCliArgs(argv: string[]) {
  const args = new Set(argv);
  const bucketArg = argv.find((a) => a.startsWith('--bucket='));
  const sourceBucket = bucketArg ? bucketArg.split('=')[1].trim() : 'pfd-media';
  return {
    dryRun: args.has('--dry-run'),
    localOnly: args.has('--local-only'),
    includeLocalUploads: args.has('--include-local-uploads') || args.has('--local-only'),
    stopOnError: args.has('--stop-on-error'),
    skipDbRewrite: args.has('--skip-db-rewrite'),
    sourceBucket,
  };
}

function isSupabaseServiceRestrictedError(message?: unknown, statusCode?: unknown): boolean {
  const msg = String(message || '');
  const status = String(statusCode || '');
  if (status === '402') return true;
  return /exceed_.*quota|exceed_cached_egress|project is restricted|service for this project is restricted|upgrade their plan|spend caps|payment required|egress.*quota|quota.*exceeded/i.test(
    msg
  );
}

function inferMimeType(objectKey: string, fallbackMime?: string): string {
  if (fallbackMime && fallbackMime !== 'application/octet-stream') return fallbackMime;
  const ext = path.extname(objectKey).toLowerCase().replace(/^\./, '');
  return MIME_BY_EXT[ext] || 'application/octet-stream';
}

function inferCategory(objectKey: string): 'admin' | 'fan-gallery' | 'fan-avatar' | 'fansub' | 'migrated' {
  if (objectKey.startsWith('fan-gallery/')) return 'fan-gallery';
  if (objectKey.startsWith('fan-avatars/')) return 'fan-avatar';
  if (objectKey.startsWith('fansub/')) return 'fansub';
  return 'migrated';
}

async function listSupabaseStorageRecursive(
  sb: SupabaseClient,
  bucket: string,
  prefix = ''
): Promise<Array<{ objectKey: string; mimeType: string; size?: number }>> {
  const results: Array<{ objectKey: string; mimeType: string; size?: number }> = [];
  let offset = 0;
  const limit = 100;

  while (true) {
    const { data, error } = await sb.storage.from(bucket).list(prefix, {
      limit,
      offset,
      sortBy: { column: 'name', order: 'asc' },
    });
    if (error) {
      const errStatus =
        (error as { statusCode?: unknown; status?: unknown }).statusCode ??
        (error as { status?: unknown }).status;
      if (isSupabaseServiceRestrictedError(error.message, errStatus)) {
        throw new Error(`SUPABASE_SERVICE_RESTRICTED: ${error.message}`);
      }
      throw new Error(`Supabase list error (${bucket}/${prefix}): ${error.message}`);
    }
    if (!data || data.length === 0) break;

    for (const item of data) {
      const name = String(item.name || '').trim();
      if (!name || name === '.emptyFolderPlaceholder') continue;
      const fullPath = prefix ? `${prefix}/${name}` : name;
      const isFolder = item.id === null && !item.metadata;
      if (isFolder) {
        const nested = await listSupabaseStorageRecursive(sb, bucket, fullPath);
        results.push(...nested);
      } else {
        const meta = (item.metadata || {}) as { mimetype?: string; size?: number };
        results.push({
          objectKey: fullPath,
          mimeType: inferMimeType(fullPath, meta.mimetype),
          size: typeof meta.size === 'number' ? meta.size : undefined,
        });
      }
    }

    if (data.length < limit) break;
    offset += limit;
  }

  return results;
}

async function collectLocalUploadFiles(baseDir: string, currentDir = baseDir): Promise<MigrationCandidate[]> {
  if (!existsSync(currentDir)) return [];
  const entries = await fs.readdir(currentDir, { withFileTypes: true }).catch(() => []);
  const out: MigrationCandidate[] = [];

  for (const ent of entries) {
    const full = path.join(currentDir, ent.name);
    if (ent.isDirectory()) {
      out.push(...(await collectLocalUploadFiles(baseDir, full)));
    } else if (ent.isFile()) {
      const rel = path.relative(baseDir, full).replace(/\\/g, '/');
      const safeKey = normalizeSafeR2ObjectKey(rel);
      if (!safeKey) continue;
      const stat = await fs.stat(full).catch(() => null);
      out.push({
        objectKey: safeKey,
        source: 'local',
        localPath: full,
        mimeType: inferMimeType(safeKey),
        expectedSize: stat?.size,
      });
    }
  }
  return out;
}

function replaceUrlsDeep(
  value: unknown,
  urlMap: Map<string, string>
): { next: unknown; replacements: number } {
  if (typeof value === 'string') {
    const mapped = urlMap.get(value.trim());
    if (mapped && mapped !== value) {
      return { next: mapped, replacements: 1 };
    }
    return { next: value, replacements: 0 };
  }
  if (Array.isArray(value)) {
    let total = 0;
    const nextArr = value.map((item) => {
      const r = replaceUrlsDeep(item, urlMap);
      total += r.replacements;
      return r.next;
    });
    return { next: nextArr, replacements: total };
  }
  if (value && typeof value === 'object') {
    let total = 0;
    const outObj: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const r = replaceUrlsDeep(v, urlMap);
      total += r.replacements;
      outObj[k] = r.next;
    }
    return { next: outObj, replacements: total };
  }
  return { next: value, replacements: 0 };
}

async function main() {
  const opts = parseCliArgs(process.argv.slice(2));
  const rootDir = process.cwd();
  const dataDir = process.env.DATA_DIR
    ? path.resolve(process.env.DATA_DIR)
    : path.resolve(rootDir, 'data');

  console.log('====================================================================');
  console.log(' PRIZE FOR DICE — Supabase Storage -> Cloudflare R2 Migration Tool');
  console.log('====================================================================');
  console.log(`Mode          : ${opts.dryRun ? 'DRY RUN (no writes)' : 'LIVE MIGRATION'}`);
  console.log(`Source Bucket : ${opts.localOnly ? 'local-only' : opts.sourceBucket}`);
  console.log(`Include Local : ${opts.includeLocalUploads ? 'yes' : 'no'}`);

  // Safety check: NEVER allow migrating private buckets into public R2 bucket
  if (!opts.localOnly) {
    if (
      PRIVATE_BUCKET_BLOCKLIST.has(opts.sourceBucket.toLowerCase()) ||
      !ALLOWED_PUBLIC_SOURCE_BUCKETS.has(opts.sourceBucket)
    ) {
      console.error(
        `[BLOCKED] Bucket "${opts.sourceBucket}" is not an approved public media bucket. Private/system buckets must NEVER be moved to the public R2 CDN bucket.`
      );
      process.exit(1);
    }
  }

  const r2Cfg = getR2Config();
  if (!r2Cfg.configured) {
    console.error(
      `[CONFIG ERROR] Cloudflare R2 credentials are incomplete. Missing: ${r2Cfg.missingVars.join(', ')}`
    );
    process.exit(1);
  }
  console.log(`Target R2     : bucket=${r2Cfg.bucketName}, cdn=${r2Cfg.publicUrl}`);

  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const supabaseKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const sb: SupabaseClient | null =
    supabaseUrl && supabaseKey
      ? createClient(supabaseUrl, supabaseKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        })
      : null;

  if (!opts.localOnly && !sb) {
    console.error('[CONFIG ERROR] SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required to read Supabase Storage.');
    process.exit(1);
  }

  // 1. Pre-migration Backup
  const backupStamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupDir = path.resolve(dataDir, 'backups', `pre-r2-migration-${backupStamp}`);
  const filesToBackup = [
    'cms-state.json',
    'fan-gallery-backup.json',
    'fan-members.json',
    'fansub-videos.json',
    'r2-media-registry.json',
  ];

  if (!opts.dryRun) {
    await fs.mkdir(backupDir, { recursive: true });
    for (const fileName of filesToBackup) {
      const src = path.resolve(dataDir, fileName);
      if (existsSync(src)) {
        await fs.copyFile(src, path.resolve(backupDir, fileName));
      }
    }
    if (sb) {
      try {
        const { data: profiles } = await sb.from('profiles').select('id, avatar_url').limit(1000);
        if (profiles) {
          await fs.writeFile(
            path.resolve(backupDir, 'supabase-profiles-avatars.json'),
            JSON.stringify(profiles, null, 2),
            'utf8'
          );
        }
      } catch {
        // Non-blocking profile backup
      }
    }
    console.log(`[BACKUP] Snapshot saved to ${backupDir}`);
  } else {
    console.log(`[DRY RUN] Would snapshot JSON & DB avatar references to ${backupDir}`);
  }

  // 2. Collect candidates
  const candidateMap = new Map<string, MigrationCandidate>();
  const skippedItems: MigrationItemResult[] = [];

  if (!opts.localOnly && sb) {
    try {
      const sbObjects = await listSupabaseStorageRecursive(sb, opts.sourceBucket);
      console.log(`[SCAN] Found ${sbObjects.length} object(s) in Supabase bucket "${opts.sourceBucket}".`);
      for (const obj of sbObjects) {
        const safeKey = normalizeSafeR2ObjectKey(obj.objectKey);
        if (!safeKey) {
          skippedItems.push({
            objectKey: obj.objectKey,
            source: 'supabase',
            status: 'skipped',
            reason: 'Skipped private/non-media or unsafe object key',
          });
          continue;
        }
        candidateMap.set(safeKey, {
          objectKey: safeKey,
          source: 'supabase',
          mimeType: obj.mimeType,
          expectedSize: obj.size,
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.startsWith('SUPABASE_SERVICE_RESTRICTED') || isSupabaseServiceRestrictedError(msg)) {
        console.error('');
        console.error('[ABORTED] Supabase Storage service is currently restricted or suspended:');
        console.error(`          ${msg}`);
        console.error('          Please restore Supabase service / upgrade plan or run with --local-only if files are available in local uploads.');
        process.exit(2);
      }
      throw err;
    }
  }

  if (opts.includeLocalUploads) {
    const publicUploadsDir = path.resolve(rootDir, 'public', 'uploads');
    const dataUploadsDir = path.resolve(dataDir, 'uploads');
    for (const dir of [dataUploadsDir, publicUploadsDir]) {
      const localCandidates = await collectLocalUploadFiles(dir);
      for (const item of localCandidates) {
        if (!candidateMap.has(item.objectKey)) {
          candidateMap.set(item.objectKey, item);
        }
      }
    }
  }

  const candidates = Array.from(candidateMap.values());
  console.log(`[QUEUE] ${candidates.length} validated public media object(s) queued (${skippedItems.length} skipped).`);

  // 3. Migrate & verify integrity
  const results: MigrationItemResult[] = [...skippedItems];
  const verifiedUrlRewriteMap = new Map<string, string>();
  const registryFile = path.resolve(dataDir, 'r2-media-registry.json');

  for (let i = 0; i < candidates.length; i += 1) {
    const item = candidates[i];
    const progress = `[${i + 1}/${candidates.length}]`;
    const targetPublicUrl = buildR2PublicUrl(item.objectKey);

    try {
      // Check if already verified in R2 with same size
      const existingHead = await headR2Object(item.objectKey);
      if (
        existingHead.exists &&
        existingHead.size > 0 &&
        (!item.expectedSize || existingHead.size === item.expectedSize)
      ) {
        console.log(`${progress} VERIFIED IN R2: ${item.objectKey} (${existingHead.size} bytes)`);
        results.push({
          objectKey: item.objectKey,
          source: item.source,
          status: 'verified-existing',
          publicUrl: targetPublicUrl,
          sizeBytes: existingHead.size,
        });
        registerUrlRewrites(verifiedUrlRewriteMap, item.objectKey, targetPublicUrl, supabaseUrl, opts.sourceBucket);
        continue;
      }

      if (opts.dryRun) {
        console.log(`${progress} DRY-RUN WOULD MIGRATE (${item.source}): ${item.objectKey} -> ${targetPublicUrl}`);
        results.push({
          objectKey: item.objectKey,
          source: item.source,
          status: 'dry-run',
          publicUrl: targetPublicUrl,
          sizeBytes: item.expectedSize,
        });
        continue;
      }

      let fileBuffer: Buffer | null = null;
      if (item.source === 'local' && item.localPath) {
        fileBuffer = await fs.readFile(item.localPath);
      } else if (sb) {
        const dl = await sb.storage.from(opts.sourceBucket).download(item.objectKey);
        if (dl.error) {
          const errStatus =
            (dl.error as { statusCode?: unknown; status?: unknown }).statusCode ??
            (dl.error as { status?: unknown }).status;
          if (isSupabaseServiceRestrictedError(dl.error.message, errStatus)) {
            console.error('');
            console.error(`[ABORTED] Supabase Storage restricted during download of "${item.objectKey}":`);
            console.error(`          ${dl.error.message}`);
            process.exit(2);
          }
          throw new Error(dl.error.message);
        }
        if (dl.data) {
          fileBuffer = Buffer.from(await dl.data.arrayBuffer());
        }
      }

      if (!fileBuffer || fileBuffer.length === 0) {
        throw new Error('Downloaded file buffer is empty');
      }

      const sha256 = crypto.createHash('sha256').update(fileBuffer).digest('hex');
      const uploadRes = await uploadBufferToR2({
        objectKey: item.objectKey,
        buffer: fileBuffer,
        contentType: item.mimeType,
        cacheControl: R2_IMMUTABLE_CACHE_CONTROL,
        metadata: {
          'migrated-from': item.source,
          sha256,
        },
      });

      if (!uploadRes.ok) {
        throw new Error(uploadRes.error);
      }

      // Integrity verification via HeadObject BEFORE marking URL eligible for rewrite
      const verifyHead = await headR2Object(item.objectKey);
      if (!verifyHead.exists || verifyHead.size !== fileBuffer.length) {
        throw new Error(
          `Integrity mismatch after R2 upload (expected ${fileBuffer.length} bytes, got ${verifyHead.size})`
        );
      }

      await recordMediaAssetMetadata({
        registryFile,
        supabaseClient: sb,
        objectKey: item.objectKey,
        publicUrl: uploadRes.publicUrl,
        mimeType: item.mimeType,
        sizeBytes: fileBuffer.length,
        category: inferCategory(item.objectKey),
        source: item.source === 'supabase' ? 'migrated-supabase' : 'r2',
      });

      registerUrlRewrites(
        verifiedUrlRewriteMap,
        item.objectKey,
        uploadRes.publicUrl,
        supabaseUrl,
        opts.sourceBucket
      );

      console.log(`${progress} MIGRATED & VERIFIED: ${item.objectKey} -> ${uploadRes.publicUrl} (${fileBuffer.length} bytes)`);
      results.push({
        objectKey: item.objectKey,
        source: item.source,
        status: 'migrated',
        publicUrl: uploadRes.publicUrl,
        sizeBytes: fileBuffer.length,
        sha256,
      });
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      console.error(`${progress} ERROR (${item.objectKey}): ${reason}`);
      results.push({
        objectKey: item.objectKey,
        source: item.source,
        status: 'error',
        reason,
      });
      if (opts.stopOnError) {
        console.error('[ABORTED] Stopped due to --stop-on-error.');
        process.exit(1);
      }
    }
  }

  // 4. Rewrite verified URLs in local CMS/JSON files and Supabase DB (ONLY for verified objects)
  let totalJsonRewrites = 0;
  let totalDbProfileRewrites = 0;

  if (!opts.dryRun && !opts.skipDbRewrite && verifiedUrlRewriteMap.size > 0) {
    const jsonTargets = [
      'cms-state.json',
      'fan-gallery-backup.json',
      'fan-members.json',
      'fansub-videos.json',
    ];
    for (const fileName of jsonTargets) {
      const fullPath = path.resolve(dataDir, fileName);
      if (!existsSync(fullPath)) continue;
      try {
        const raw = await fs.readFile(fullPath, 'utf8');
        const parsed = JSON.parse(raw) as unknown;
        const { next, replacements } = replaceUrlsDeep(parsed, verifiedUrlRewriteMap);
        if (replacements > 0) {
          const tmp = `${fullPath}.mig.tmp`;
          await fs.writeFile(tmp, JSON.stringify(next, null, 2), 'utf8');
          await fs.rename(tmp, fullPath);
          totalJsonRewrites += replacements;
          console.log(`[REWRITE] Updated ${replacements} URL(s) in ${fileName}`);
        }
      } catch (err) {
        console.warn(`[REWRITE WARN] Failed updating ${fileName}:`, err instanceof Error ? err.message : err);
      }
    }

    if (sb) {
      try {
        const { data: profiles } = await sb.from('profiles').select('id, avatar_url').limit(1000);
        if (Array.isArray(profiles)) {
          for (const row of profiles) {
            const cur = typeof row.avatar_url === 'string' ? row.avatar_url.trim() : '';
            const mapped = cur ? verifiedUrlRewriteMap.get(cur) : undefined;
            if (mapped && mapped !== cur) {
              const { error: upErr } = await sb
                .from('profiles')
                .update({ avatar_url: mapped, updated_at: new Date().toISOString() })
                .eq('id', row.id);
              if (!upErr) totalDbProfileRewrites += 1;
            }
          }
        }
      } catch {
        // Non-blocking DB rewrite
      }
    }
  }

  const migratedCount = results.filter((r) => r.status === 'migrated').length;
  const verifiedExistingCount = results.filter((r) => r.status === 'verified-existing').length;
  const errorCount = results.filter((r) => r.status === 'error').length;

  if (!opts.dryRun) {
    const reportPath = path.resolve(backupDir, 'migration-report.json');
    await fs.writeFile(
      reportPath,
      JSON.stringify(
        {
          completedAt: new Date().toISOString(),
          targetBucket: r2Cfg.bucketName,
          targetPublicUrl: r2Cfg.publicUrl,
          summary: {
            totalQueued: candidates.length,
            migratedCount,
            verifiedExistingCount,
            skippedCount: skippedItems.length,
            errorCount,
            totalJsonRewrites,
            totalDbProfileRewrites,
          },
          note: 'Source files in Supabase Storage were NOT deleted. Verify production delivery before manual cleanup.',
          results,
        },
        null,
        2
      ),
      'utf8'
    );
    console.log(`[REPORT] Detailed report saved to ${reportPath}`);
  }

  console.log('====================================================================');
  console.log(
    ` Summary: migrated=${migratedCount}, verified=${verifiedExistingCount}, skipped=${skippedItems.length}, errors=${errorCount}`
  );
  console.log(` Rewrites: jsonUrls=${totalJsonRewrites}, supabaseProfiles=${totalDbProfileRewrites}`);
  console.log(' Source files in Supabase Storage remain untouched for safe rollback.');
  console.log('====================================================================');
}

function registerUrlRewrites(
  map: Map<string, string>,
  objectKey: string,
  targetPublicUrl: string,
  supabaseUrl: string,
  sourceBucket: string
): void {
  map.set(`/uploads/${objectKey}`, targetPublicUrl);
  if (supabaseUrl) {
    const cleanBase = supabaseUrl.replace(/\/+$/, '');
    const encodedKey = objectKey.split('/').map((s) => encodeURIComponent(s)).join('/');
    map.set(`${cleanBase}/storage/v1/object/public/${sourceBucket}/${encodedKey}`, targetPublicUrl);
    map.set(`${cleanBase}/storage/v1/object/public/${sourceBucket}/${objectKey}`, targetPublicUrl);
  }
}

main().catch((err) => {
  console.error('Migration failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
