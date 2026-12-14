import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

export const DEFAULT_R2_BUCKET_NAME = 'prizefordice-media';
export const DEFAULT_R2_PUBLIC_URL = 'https://cdn.prizefordice.com';
export const R2_MEDIA_MAX_BYTES = 50 * 1024 * 1024;
export const R2_IMMUTABLE_CACHE_CONTROL = 'public, max-age=31536000, immutable';

const ALLOWED_MEDIA_EXTENSIONS = new Set([
  'png',
  'jpg',
  'jpeg',
  'webp',
  'avif',
  'gif',
  'mp4',
  'webm',
  'mov',
  'm4v',
  'ogv',
  'mp3',
  'wav',
  'm4a',
  'ogg',
  'aac',
]);

const FORBIDDEN_PRIVATE_PATTERNS =
  /(^|\/)(\.env|pfd-system|fan-members|contact-messages|admin-audit-log|client-errors|cms-state|fan-moderation|gallery-comments|translation-cache|site-analytics|mv-view-counter|dice-chart|little-galaxy|fansub-videos|r2-media-registry)(\.|\/|$)|\.(json|sql|env|pem|key|crt|ts|tsx|js|mjs|html|htm|svg|php|sh)$/i;

export interface R2RuntimeConfig {
  configured: boolean;
  accountId: string;
  bucketName: string;
  publicUrl: string;
  endpoint: string;
  endpointHost: string | null;
  region: 'auto';
  storageClass: 'Standard';
  missingVars: string[];
}

export interface R2MediaAssetRecord {
  id: string;
  objectKey: string;
  publicUrl: string;
  bucket: string;
  mimeType: string;
  sizeBytes: number;
  mediaType: 'image' | 'video' | 'audio';
  category: 'admin' | 'fan-gallery' | 'fan-avatar' | 'fansub' | 'migrated';
  uploadedBy?: string | null;
  source: 'r2' | 'migrated-supabase' | 'local-fallback';
  createdAt: string;
  updatedAt: string;
}

export interface R2ListedObject {
  key: string;
  url: string;
  label: string;
  type: 'image' | 'video' | 'audio';
  size: number;
  lastModifiedMs: number;
  etag?: string;
}

let cachedS3Client: { cacheKey: string; client: S3Client } | null = null;
const listCache = new Map<string, { items: R2ListedObject[]; fetchedAt: number }>();
const LIST_CACHE_TTL_MS = 30_000;
let supabaseMediaTableState: { checkedAt: number; ready: boolean } | null = null;

function cleanEnvValue(raw?: string): string {
  return (raw || '').trim().replace(/^['"]+|['"]+$/g, '').trim();
}

function normalizeHttpsUrl(raw: string): string {
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return parsed.origin + parsed.pathname.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

export function getR2Config(): R2RuntimeConfig {
  const accountId = cleanEnvValue(process.env.R2_ACCOUNT_ID);
  const accessKeyId = cleanEnvValue(process.env.R2_ACCESS_KEY_ID);
  const secretAccessKey = cleanEnvValue(process.env.R2_SECRET_ACCESS_KEY);
  const bucketName = cleanEnvValue(process.env.R2_BUCKET_NAME) || DEFAULT_R2_BUCKET_NAME;
  const publicUrl =
    normalizeHttpsUrl(cleanEnvValue(process.env.R2_PUBLIC_URL)) || DEFAULT_R2_PUBLIC_URL;

  const rawEndpoint = cleanEnvValue(process.env.R2_ENDPOINT);
  let resolvedEndpoint = '';
  if (rawEndpoint && !rawEndpoint.includes('<ACCOUNT_ID>')) {
    resolvedEndpoint = normalizeHttpsUrl(rawEndpoint);
  } else if (accountId) {
    resolvedEndpoint = normalizeHttpsUrl(`https://${accountId}.r2.cloudflarestorage.com`);
  }

  let endpointHost: string | null = null;
  if (resolvedEndpoint) {
    try {
      endpointHost = new URL(resolvedEndpoint).hostname;
    } catch {
      endpointHost = null;
    }
  }

  const missingVars: string[] = [];
  if (!accountId && !resolvedEndpoint) missingVars.push('R2_ACCOUNT_ID');
  if (!accessKeyId) missingVars.push('R2_ACCESS_KEY_ID');
  if (!secretAccessKey) missingVars.push('R2_SECRET_ACCESS_KEY');
  if (!bucketName) missingVars.push('R2_BUCKET_NAME');
  if (!publicUrl) missingVars.push('R2_PUBLIC_URL');
  if (!resolvedEndpoint) missingVars.push('R2_ENDPOINT');

  return {
    configured: Boolean(accessKeyId && secretAccessKey && resolvedEndpoint && bucketName && publicUrl),
    accountId,
    bucketName,
    publicUrl,
    endpoint: resolvedEndpoint,
    endpointHost,
    region: 'auto',
    storageClass: 'Standard',
    missingVars,
  };
}

export function getR2Client(): S3Client | null {
  const cfg = getR2Config();
  if (!cfg.configured) return null;

  const accessKeyId = cleanEnvValue(process.env.R2_ACCESS_KEY_ID);
  const secretAccessKey = cleanEnvValue(process.env.R2_SECRET_ACCESS_KEY);
  const cacheKey = `${cfg.endpoint}|${cfg.bucketName}|${crypto
    .createHash('sha256')
    .update(`${accessKeyId}:${secretAccessKey}`)
    .digest('hex')
    .slice(0, 12)}`;

  if (cachedS3Client && cachedS3Client.cacheKey === cacheKey) {
    return cachedS3Client.client;
  }

  const client = new S3Client({
    region: 'auto',
    endpoint: cfg.endpoint,
    forcePathStyle: true,
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
  });
  cachedS3Client = { cacheKey, client };
  return client;
}

export function buildR2PublicUrl(objectKey: string): string {
  const cfg = getR2Config();
  const cleanKey = objectKey.replace(/^\/+/, '');
  return `${cfg.publicUrl.replace(/\/+$/, '')}/${cleanKey
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/')}`;
}

export function normalizeSafeR2ObjectKey(rawKey: string): string | null {
  const normalized = String(rawKey || '')
    .trim()
    .replace(/\\/g, '/')
    .replace(/^\/+/, '');

  if (!normalized || normalized.length > 320) return null;
  if (normalized.includes('..') || normalized.includes('\0') || normalized.includes('//')) {
    return null;
  }
  if (FORBIDDEN_PRIVATE_PATTERNS.test(normalized)) {
    return null;
  }

  const parts = normalized.split('/');
  if (parts.some((p) => !p || p === '.' || p === '..')) return null;

  const lastSeg = parts[parts.length - 1];
  const extMatch = lastSeg.toLowerCase().match(/\.([a-z0-9]+)$/);
  const ext = extMatch?.[1] || '';
  if (!ALLOWED_MEDIA_EXTENSIONS.has(ext)) {
    return null;
  }

  return normalized;
}

export function extractR2ObjectKeyFromUrl(rawUrl: string): string | null {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('/uploads/')) {
    return normalizeSafeR2ObjectKey(trimmed.slice('/uploads/'.length));
  }

  const cfg = getR2Config();
  try {
    const parsed = new URL(trimmed);
    const pubParsed = new URL(cfg.publicUrl);
    if (parsed.hostname.toLowerCase() === pubParsed.hostname.toLowerCase()) {
      const basePath = pubParsed.pathname.replace(/\/+$/, '');
      let rel = parsed.pathname;
      if (basePath && rel.startsWith(basePath)) {
        rel = rel.slice(basePath.length);
      }
      const decoded = decodeURIComponent(rel.replace(/^\/+/, ''));
      return normalizeSafeR2ObjectKey(decoded);
    }
  } catch {
    return null;
  }

  return null;
}

export function detectMediaTypeFromKeyOrMime(
  keyOrName: string,
  mimeType?: string
): 'image' | 'video' | 'audio' {
  const lowerMime = String(mimeType || '').toLowerCase();
  if (lowerMime.startsWith('video/')) return 'video';
  if (lowerMime.startsWith('audio/')) return 'audio';
  const lower = String(keyOrName || '').toLowerCase();
  if (/\.(mp4|webm|mov|m4v|ogv)(\?|#|$)/i.test(lower)) return 'video';
  if (/\.(mp3|wav|m4a|ogg|aac)(\?|#|$)/i.test(lower)) return 'audio';
  return 'image';
}

export function invalidateR2ListCache(): void {
  listCache.clear();
}

export async function uploadBufferToR2(params: {
  objectKey: string;
  buffer: Buffer;
  contentType: string;
  cacheControl?: string;
  metadata?: Record<string, string>;
}): Promise<{ ok: true; key: string; publicUrl: string; etag?: string; size: number } | { ok: false; error: string }> {
  const safeKey = normalizeSafeR2ObjectKey(params.objectKey);
  if (!safeKey) {
    return { ok: false, error: 'INVALID_OBJECT_KEY' };
  }
  const client = getR2Client();
  const cfg = getR2Config();
  if (!client || !cfg.configured) {
    return { ok: false, error: 'R2_NOT_CONFIGURED' };
  }

  try {
    const out = await client.send(
      new PutObjectCommand({
        Bucket: cfg.bucketName,
        Key: safeKey,
        Body: params.buffer,
        ContentType: params.contentType || 'application/octet-stream',
        CacheControl: params.cacheControl || R2_IMMUTABLE_CACHE_CONTROL,
        Metadata: params.metadata,
      })
    );
    invalidateR2ListCache();
    return {
      ok: true,
      key: safeKey,
      publicUrl: buildR2PublicUrl(safeKey),
      etag: out.ETag ? String(out.ETag).replace(/"/g, '') : undefined,
      size: params.buffer.length,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'R2_UPLOAD_FAILED',
    };
  }
}

export async function createR2PresignedPutUrl(params: {
  objectKey: string;
  contentType: string;
  expiresInSeconds?: number;
}): Promise<
  | {
      ok: true;
      uploadUrl: string;
      objectKey: string;
      publicUrl: string;
      headers: Record<string, string>;
      expiresIn: number;
    }
  | { ok: false; error: string }
> {
  const safeKey = normalizeSafeR2ObjectKey(params.objectKey);
  if (!safeKey) {
    return { ok: false, error: 'INVALID_OBJECT_KEY' };
  }
  const client = getR2Client();
  const cfg = getR2Config();
  if (!client || !cfg.configured) {
    return { ok: false, error: 'R2_NOT_CONFIGURED' };
  }

  const expiresIn = Math.min(Math.max(params.expiresInSeconds ?? 300, 60), 900);
  const contentType = params.contentType || 'application/octet-stream';
  const cacheControl = R2_IMMUTABLE_CACHE_CONTROL;

  try {
    const command = new PutObjectCommand({
      Bucket: cfg.bucketName,
      Key: safeKey,
      ContentType: contentType,
      CacheControl: cacheControl,
    });
    const uploadUrl = await getSignedUrl(client, command, { expiresIn });
    return {
      ok: true,
      uploadUrl,
      objectKey: safeKey,
      publicUrl: buildR2PublicUrl(safeKey),
      headers: {
        'Content-Type': contentType,
        'Cache-Control': cacheControl,
      },
      expiresIn,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'R2_PRESIGN_FAILED',
    };
  }
}

export async function headR2Object(objectKey: string): Promise<{
  exists: boolean;
  size: number;
  contentType?: string;
  etag?: string;
  lastModifiedMs?: number;
}> {
  const safeKey = normalizeSafeR2ObjectKey(objectKey);
  if (!safeKey) return { exists: false, size: 0 };
  const client = getR2Client();
  const cfg = getR2Config();
  if (!client || !cfg.configured) return { exists: false, size: 0 };

  try {
    const head = await client.send(
      new HeadObjectCommand({
        Bucket: cfg.bucketName,
        Key: safeKey,
      })
    );
    return {
      exists: true,
      size: Number(head.ContentLength || 0),
      contentType: head.ContentType,
      etag: head.ETag ? String(head.ETag).replace(/"/g, '') : undefined,
      lastModifiedMs: head.LastModified ? head.LastModified.getTime() : undefined,
    };
  } catch {
    return { exists: false, size: 0 };
  }
}

export async function downloadR2ObjectBuffer(objectKey: string): Promise<{
  buffer: Buffer;
  contentType?: string;
  etag?: string;
} | null> {
  const safeKey = normalizeSafeR2ObjectKey(objectKey);
  if (!safeKey) return null;
  const client = getR2Client();
  const cfg = getR2Config();
  if (!client || !cfg.configured) return null;

  try {
    const out = await client.send(
      new GetObjectCommand({
        Bucket: cfg.bucketName,
        Key: safeKey,
      })
    );
    if (!out.Body) return null;
    const bytes = await out.Body.transformToByteArray();
    return {
      buffer: Buffer.from(bytes),
      contentType: out.ContentType,
      etag: out.ETag ? String(out.ETag).replace(/"/g, '') : undefined,
    };
  } catch {
    return null;
  }
}

export async function deleteR2Object(objectKey: string): Promise<{ ok: boolean; error?: string }> {
  const safeKey = normalizeSafeR2ObjectKey(objectKey);
  if (!safeKey) {
    return { ok: false, error: 'INVALID_OBJECT_KEY' };
  }
  const client = getR2Client();
  const cfg = getR2Config();
  if (!client || !cfg.configured) {
    return { ok: false, error: 'R2_NOT_CONFIGURED' };
  }

  try {
    await client.send(
      new DeleteObjectCommand({
        Bucket: cfg.bucketName,
        Key: safeKey,
      })
    );
    invalidateR2ListCache();
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'R2_DELETE_FAILED',
    };
  }
}

export async function listR2MediaObjects(options?: {
  prefix?: string;
  maxKeys?: number;
  forceRefresh?: boolean;
}): Promise<R2ListedObject[]> {
  const client = getR2Client();
  const cfg = getR2Config();
  if (!client || !cfg.configured) return [];

  const prefix = (options?.prefix || '').replace(/^\/+/, '');
  const cacheKey = `${cfg.bucketName}:${prefix}`;
  const cached = listCache.get(cacheKey);
  if (!options?.forceRefresh && cached && Date.now() - cached.fetchedAt < LIST_CACHE_TTL_MS) {
    return cached.items;
  }

  try {
    const out = await client.send(
      new ListObjectsV2Command({
        Bucket: cfg.bucketName,
        Prefix: prefix || undefined,
        MaxKeys: Math.min(Math.max(options?.maxKeys ?? 500, 1), 1000),
      })
    );

    const items: R2ListedObject[] = [];
    for (const obj of out.Contents || []) {
      const rawKey = String(obj.Key || '');
      const safeKey = normalizeSafeR2ObjectKey(rawKey);
      if (!safeKey) continue;
      // Exclude private fan avatars from generic admin media library picker unless prefixed
      if (!prefix && safeKey.startsWith('fan-avatars/')) continue;

      const fileName = path.basename(safeKey);
      items.push({
        key: safeKey,
        url: buildR2PublicUrl(safeKey),
        label: fileName.replace(/^\d+-/, ''),
        type: detectMediaTypeFromKeyOrMime(safeKey),
        size: Number(obj.Size || 0),
        lastModifiedMs: obj.LastModified ? obj.LastModified.getTime() : 0,
        etag: obj.ETag ? String(obj.ETag).replace(/"/g, '') : undefined,
      });
    }

    items.sort((a, b) => b.lastModifiedMs - a.lastModifiedMs);
    listCache.set(cacheKey, { items, fetchedAt: Date.now() });
    return items;
  } catch {
    return cached?.items ?? [];
  }
}

export function getRecommendedR2CorsRules() {
  return [
    {
      AllowedOrigins: [
        'https://prizefordice.com',
        'https://www.prizefordice.com',
        'http://localhost:3000',
      ],
      AllowedMethods: ['GET', 'HEAD', 'PUT'],
      AllowedHeaders: ['Content-Type', 'Cache-Control', 'x-amz-*'],
      ExposeHeaders: ['ETag'],
      MaxAgeSeconds: 3600,
    },
  ];
}

async function isMediaAssetsTableReady(sb: SupabaseClient | null): Promise<boolean> {
  if (!sb) return false;
  const now = Date.now();
  if (supabaseMediaTableState && now - supabaseMediaTableState.checkedAt < 120_000) {
    return supabaseMediaTableState.ready;
  }
  try {
    const { error } = await sb.from('media_assets').select('id').limit(1);
    const ready = !error;
    supabaseMediaTableState = { checkedAt: now, ready };
    return ready;
  } catch {
    supabaseMediaTableState = { checkedAt: now, ready: false };
    return false;
  }
}

async function readLocalRegistry(registryFile: string): Promise<R2MediaAssetRecord[]> {
  try {
    const raw = await fs.readFile(registryFile, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as R2MediaAssetRecord[]) : [];
  } catch {
    return [];
  }
}

async function writeLocalRegistry(registryFile: string, records: R2MediaAssetRecord[]): Promise<void> {
  const dir = path.dirname(registryFile);
  await fs.mkdir(dir, { recursive: true });
  const tmp = `${registryFile}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(records, null, 2), 'utf8');
  await fs.rename(tmp, registryFile);
}

export async function recordMediaAssetMetadata(params: {
  registryFile: string;
  supabaseClient: SupabaseClient | null;
  objectKey: string;
  publicUrl: string;
  mimeType: string;
  sizeBytes: number;
  category: R2MediaAssetRecord['category'];
  uploadedBy?: string | null;
  source?: R2MediaAssetRecord['source'];
}): Promise<R2MediaAssetRecord | null> {
  const safeKey = normalizeSafeR2ObjectKey(params.objectKey);
  if (!safeKey) return null;

  const cfg = getR2Config();
  const nowIso = new Date().toISOString();
  const record: R2MediaAssetRecord = {
    id: `media-${crypto.createHash('sha1').update(safeKey).digest('hex').slice(0, 16)}`,
    objectKey: safeKey,
    publicUrl: params.publicUrl,
    bucket: cfg.bucketName,
    mimeType: params.mimeType || 'application/octet-stream',
    sizeBytes: Math.max(0, Math.floor(params.sizeBytes || 0)),
    mediaType: detectMediaTypeFromKeyOrMime(safeKey, params.mimeType),
    category: params.category,
    uploadedBy: params.uploadedBy || null,
    source: params.source || (cfg.configured ? 'r2' : 'local-fallback'),
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  try {
    const existing = await readLocalRegistry(params.registryFile);
    const filtered = existing.filter((item) => item && item.objectKey !== safeKey);
    const prev = existing.find((item) => item && item.objectKey === safeKey);
    if (prev?.createdAt) record.createdAt = prev.createdAt;
    await writeLocalRegistry(params.registryFile, [record, ...filtered].slice(0, 5000));
  } catch {
    // Non-blocking local registry update
  }

  if (await isMediaAssetsTableReady(params.supabaseClient)) {
    try {
      await params.supabaseClient!.from('media_assets').upsert(
        {
          id: record.id,
          object_key: record.objectKey,
          public_url: record.publicUrl,
          bucket: record.bucket,
          mime_type: record.mimeType,
          size_bytes: record.sizeBytes,
          media_type: record.mediaType,
          category: record.category,
          uploaded_by: record.uploadedBy,
          source: record.source,
          updated_at: record.updatedAt,
        },
        { onConflict: 'object_key' }
      );
    } catch {
      // Local registry preserves record if Supabase DB is temporarily unreachable
    }
  }

  return record;
}

export async function removeMediaAssetMetadata(params: {
  registryFile: string;
  supabaseClient: SupabaseClient | null;
  objectKey: string;
}): Promise<void> {
  const safeKey = normalizeSafeR2ObjectKey(params.objectKey);
  if (!safeKey) return;

  try {
    const existing = await readLocalRegistry(params.registryFile);
    const next = existing.filter((item) => item && item.objectKey !== safeKey);
    if (next.length !== existing.length) {
      await writeLocalRegistry(params.registryFile, next);
    }
  } catch {
    // Ignore local registry delete error
  }

  if (await isMediaAssetsTableReady(params.supabaseClient)) {
    try {
      await params.supabaseClient!.from('media_assets').delete().eq('object_key', safeKey);
    } catch {
      // Ignore DB delete error
    }
  }
}
