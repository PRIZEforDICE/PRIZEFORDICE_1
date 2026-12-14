import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { execFile, spawn } from 'child_process';
import crypto from 'crypto';
import { existsSync } from 'fs';
import fs from 'fs/promises';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { promisify } from 'util';
import zlib from 'zlib';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { createClient } from '@supabase/supabase-js';
import { lookupUiTranslation } from './src/data/uiTranslations.ts';
import {
  acceptsMarkdown,
  buildLinkHeader,
  buildLlmsTxt,
  buildMcpServerCard,
  buildRobotsTxt,
  buildSitemapXml,
  escapeHtml,
  handleMcpJsonRpc,
  injectSeoAndSsrIntoHtml,
  isCrawlerOrBotUserAgent,
  isKnownSpaRoute,
  isStaticFileLikePath,
  normalizeRoutePath,
  renderMarkdownForRoute,
  resolveSiteOrigin,
} from './serverAgentSeo.ts';
import { artistMembers as defaultArtistMembers } from './src/data/artists.ts';
import { defaultFaqs } from './src/data/faqs.ts';
import { galleryItems as defaultGalleryItems } from './src/data/gallery.ts';
import { newsItems as defaultNewsItems } from './src/data/news.ts';
import { scheduleEvents as defaultSchedules } from './src/data/schedules.ts';
import { defaultChangelogEntries, defaultSystemNotices } from './src/data/siteSettings.ts';
import { workItems as defaultWorkItems } from './src/data/works.ts';
import { registerGalaxyRoutes } from './serverGalaxy.ts';
import { registerContactRoutes } from './serverContact.ts';
import { registerDiceChartRoutes } from './serverDiceChart.ts';
import { registerMvCounterRoutes } from './serverMvCounter.ts';
import { registerFansubRoutes } from './serverFansub.ts';
import { FEATURE_FLAGS } from './src/config/features.ts';
import {
  buildR2PublicUrl,
  createR2PresignedPutUrl,
  deleteR2Object,
  detectMediaTypeFromKeyOrMime,
  downloadR2ObjectBuffer,
  extractR2ObjectKeyFromUrl,
  getR2Config,
  getRecommendedR2CorsRules,
  headR2Object,
  listR2MediaObjects,
  normalizeSafeR2ObjectKey,
  recordMediaAssetMetadata,
  removeMediaAssetMetadata,
  R2_MEDIA_MAX_BYTES,
  uploadBufferToR2,
} from './serverR2.ts';

const gzipAsync = promisify(zlib.gzip);
const brotliAsync = promisify(zlib.brotliCompress);
const execFileAsync = promisify(execFile);
const scryptAsync = promisify(crypto.scrypt) as (
  password: string | Buffer,
  salt: string | Buffer,
  keylen: number
) => Promise<Buffer>;
const GEMINI_TEXT_MODELS = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'] as const;
const geminiModelCooldownMap = new Map<string, number>();
const geminiClientPool = new Map<string, GoogleGenAI>();
function getGeminiClient(apiKey: string): GoogleGenAI {
  let client = geminiClientPool.get(apiKey);
  if (!client) {
    if (geminiClientPool.size >= 4) {
      geminiClientPool.clear();
    }
    client = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    geminiClientPool.set(apiKey, client);
  }
  return client;
}
let serverGtxCooldownUntilMs = 0;
let serverMyMemoryCooldownUntilMs = 0;

type SharpFactory = (input: string | Buffer) => {
  rotate: () => any;
  resize: (opts: { width: number; withoutEnlargement?: boolean }) => any;
  webp: (opts: { quality?: number; effort?: number }) => any;
  avif: (opts: { quality?: number; effort?: number }) => any;
  toFile: (file: string) => Promise<unknown>;
};

let sharpFactoryPromise: Promise<SharpFactory | null> | null = null;
async function getSharpFactory(): Promise<SharpFactory | null> {
  if (!sharpFactoryPromise) {
    sharpFactoryPromise = import('sharp')
      .then((mod) => {
        const fn = (mod && 'default' in mod ? (mod as { default: unknown }).default : mod) as unknown;
        if (typeof fn === 'function') {
          try {
            const sharpMod = fn as unknown as {
              concurrency?: (n?: number) => number;
              cache?: (opts?: { memory?: number; files?: number; items?: number } | boolean) => unknown;
            };
            sharpMod.concurrency?.(1);
            sharpMod.cache?.({ memory: 24, files: 10, items: 40 });
          } catch {
            // Ignore sharp tuning errors
          }
          return fn as SharpFactory;
        }
        return null;
      })
      .catch(() => null);
  }
  return sharpFactoryPromise;
}

async function remuxMp4FastStart(buffer: Buffer, ext: string): Promise<Buffer> {
  if (!['mp4', 'm4v', 'mov'].includes(ext.toLowerCase())) {
    return buffer;
  }
  // Quick check: if moov atom is already in the first 64KB, skip spawning ffmpeg
  if (buffer.subarray(0, Math.min(buffer.length, 65536)).includes(Buffer.from('moov'))) {
    return buffer;
  }
  const tmpId = `${process.pid}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  const tmpIn = path.join('/tmp', `pfd-in-${tmpId}.${ext}`);
  const tmpOut = path.join('/tmp', `pfd-out-${tmpId}.mp4`);
  try {
    await fs.writeFile(tmpIn, buffer);
    await execFileAsync(
      'ffmpeg',
      ['-y', '-i', tmpIn, '-c', 'copy', '-movflags', '+faststart', tmpOut],
      { timeout: 15000 }
    );
    const remuxed = await fs.readFile(tmpOut);
    return remuxed.length > 0 ? remuxed : buffer;
  } catch {
    return buffer;
  } finally {
    await fs.unlink(tmpIn).catch(() => {});
    await fs.unlink(tmpOut).catch(() => {});
  }
}

function safeSetHeader(res: Response, name: string, value: string): void {
  if (!res.headersSent && !res.writableEnded) {
    res.setHeader(name, value);
  }
}

async function withTimeout<T>(promise: PromiseLike<T>, timeoutMs: number, fallbackMessage = 'Timeout'): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      Promise.resolve(promise),
      new Promise<T>((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error(fallbackMessage)), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function isGeminiQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '');
  return /429|RESOURCE_EXHAUSTED|quota|rate[- ]?limit/i.test(msg);
}

function getAvailableGeminiModels(): string[] {
  const now = Date.now();
  return GEMINI_TEXT_MODELS.filter((m) => now >= (geminiModelCooldownMap.get(m) ?? 0));
}

function noteGeminiModelCooldown(model: string, err: unknown): void {
  const msg = err instanceof Error ? err.message : String(err || '');
  if (isGeminiQuotaError(err)) {
    const delayMatch = msg.match(/"retryDelay"\s*:\s*"(\d+)s"/i);
    const delaySec = delayMatch ? Math.min(Math.max(Number(delayMatch[1]) || 1800, 60), 3600) : 1800;
    const until = Date.now() + delaySec * 1000;
    geminiModelCooldownMap.set(model, Math.max(geminiModelCooldownMap.get(model) ?? 0, until));
  }
}

function hasThaiScriptServer(text: string): boolean {
  return /[\u0E00-\u0E7F]/.test(text);
}

function detectTextSourceLangServer(text: string): string {
  if (hasThaiScriptServer(text)) return 'th';
  if (/[\u3040-\u30FF]/.test(text)) return 'ja';
  if (/[\uAC00-\uD7AF\u1100-\u11FF]/.test(text)) return 'ko';
  if (/[\u4E00-\u9FFF]/.test(text)) return 'zh';
  return 'en';
}

function decodeBasicHtmlEntitiesServer(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'");
}

function isUntranslatedIdentity(orig: string, translated: string, targetLang: string): boolean {
  const a = orig.trim();
  const b = translated.trim();
  if (!b) return true;
  if (/MYMEMORY WARNING|QUERY LENGTH LIMIT|PLEASE SELECT TWO DISTINCT|NO QUERY SPECIFIED/i.test(b)) {
    return true;
  }
  if (a === b && targetLang !== 'th') {
    if (hasThaiScriptServer(a)) return true;
  }
  return false;
}

interface SerializedPayloadCache {
  raw: Buffer;
  brotli: Buffer | null;
  gzip: Buffer | null;
  etag: string;
  builtAt: number;
}

function matchesIfNoneMatch(headerVal: string | undefined, etag: string): boolean {
  if (!headerVal) return false;
  if (headerVal.trim() === '*') return true;
  const normalizedTarget = etag.replace(/^W\//, '');
  return headerVal
    .split(',')
    .some((token) => token.trim().replace(/^W\//, '') === normalizedTarget);
}

async function compressBufferBoth(
  raw: Buffer,
  brotliQuality = 4
): Promise<{ brotli: Buffer | null; gzip: Buffer | null }> {
  if (raw.length <= 512) {
    return { brotli: null, gzip: null };
  }
  const [brotli, gzip] = await Promise.all([
    brotliAsync(raw, {
      params: { [zlib.constants.BROTLI_PARAM_QUALITY]: brotliQuality },
    }).catch(() => null),
    gzipAsync(raw, { level: 5 }).catch(() => null),
  ]);
  return {
    brotli: brotli && brotli.length < raw.length ? brotli : null,
    gzip: gzip && gzip.length < raw.length ? gzip : null,
  };
}

async function buildSerializedPayload(data: unknown): Promise<SerializedPayloadCache> {
  const json = JSON.stringify(data);
  const raw = Buffer.from(json, 'utf8');
  const etag = `"${crypto.createHash('sha1').update(raw).digest('hex')}"`;
  const { brotli, gzip } = await compressBufferBoth(raw, 4);
  return { raw, brotli, gzip, etag, builtAt: Date.now() };
}

function sendCachedBufferResponse(
  req: Request,
  res: Response,
  cached: SerializedPayloadCache,
  contentType = 'application/json; charset=utf-8',
  statusCode = 200
): void {
  if (res.headersSent || res.writableEnded) return;
  if (!res.getHeader('Vary')) {
    safeSetHeader(res, 'Vary', 'Accept-Encoding');
  }
  safeSetHeader(res, 'ETag', cached.etag);
  if (matchesIfNoneMatch(typeof req.headers['if-none-match'] === 'string' ? req.headers['if-none-match'] : undefined, cached.etag)) {
    res.status(304).end();
    return;
  }
  safeSetHeader(res, 'Content-Type', contentType);
  if (req.method === 'HEAD') {
    res.status(statusCode).end();
    return;
  }
  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  if (cached.brotli && /\bbr\b/i.test(acceptEncoding)) {
    safeSetHeader(res, 'Content-Encoding', 'br');
    res.status(statusCode).send(cached.brotli);
    return;
  }
  if (cached.gzip && /\bgzip\b/i.test(acceptEncoding)) {
    safeSetHeader(res, 'Content-Encoding', 'gzip');
    res.status(statusCode).send(cached.gzip);
    return;
  }
  res.status(statusCode).send(cached.raw);
}

async function sendCompressedJson(req: Request, res: Response, payload: unknown): Promise<void> {
  if (res.headersSent || res.writableEnded) return;
  const json = JSON.stringify(payload);
  const raw = Buffer.from(json, 'utf8');
  safeSetHeader(res, 'Vary', 'Accept-Encoding');
  safeSetHeader(res, 'Content-Type', 'application/json; charset=utf-8');
  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  if (raw.length > 512) {
    if (/\bbr\b/i.test(acceptEncoding)) {
      try {
        const br = await brotliAsync(raw, {
          params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 },
        });
        if (res.headersSent || res.writableEnded) return;
        safeSetHeader(res, 'Content-Encoding', 'br');
        res.send(br);
        return;
      } catch {
        // Fallback below
      }
    }
    if (/\bgzip\b/i.test(acceptEncoding)) {
      try {
        const gz = await gzipAsync(raw, { level: 6 });
        if (res.headersSent || res.writableEnded) return;
        safeSetHeader(res, 'Content-Encoding', 'gzip');
        res.send(gz);
        return;
      } catch {
        // Fallback to plain JSON
      }
    }
  }
  if (res.headersSent || res.writableEnded) return;
  res.send(raw);
}

async function sendTextOrHtmlWithGzip(
  req: Request,
  res: Response,
  statusCode: number,
  body: string,
  contentType: string
): Promise<void> {
  if (res.headersSent || res.writableEnded) return;
  const buf = Buffer.from(body, 'utf8');
  if (!res.getHeader('Vary')) {
    safeSetHeader(res, 'Vary', 'Accept-Encoding');
  }
  safeSetHeader(res, 'Content-Type', contentType);
  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  if (buf.length > 512) {
    if (/\bbr\b/i.test(acceptEncoding)) {
      try {
        const br = await brotliAsync(buf, {
          params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 },
        });
        if (res.headersSent || res.writableEnded) return;
        safeSetHeader(res, 'Content-Encoding', 'br');
        res.status(statusCode).send(br);
        return;
      } catch {
        // Fallback below
      }
    }
    if (/\bgzip\b/i.test(acceptEncoding)) {
      try {
        const gz = await gzipAsync(buf, { level: 6 });
        if (res.headersSent || res.writableEnded) return;
        safeSetHeader(res, 'Content-Encoding', 'gzip');
        res.status(statusCode).send(gz);
        return;
      } catch {
        // Fallback uncompressed
      }
    }
  }
  if (res.headersSent || res.writableEnded) return;
  res.status(statusCode).send(buf);
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_ADMIN_ROLES = new Set(['Admin', 'Super Admin']);

function normalizeAdminRole(rawRole: unknown): 'Admin' | 'Super Admin' | null {
  if (typeof rawRole !== 'string') return null;
  const cleaned = rawRole.trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
  if (cleaned === 'admin') return 'Admin';
  if (cleaned === 'super admin' || cleaned === 'superadmin') return 'Super Admin';
  return null;
}

interface VerifiedAdminUser {
  id: string;
  email: string;
  role: 'Admin' | 'Super Admin';
  displayName: string;
  avatarUrl: string | null;
}

interface AuthenticatedRequest extends Request {
  adminUser?: VerifiedAdminUser;
}

function normalizeSupabaseUrl(raw?: string): string {
  const unquoted = (raw?.trim() || '').replace(/^['"]+|['"]+$/g, '').trim();
  if (!unquoted) return '';

  const candidate =
    !/^https?:\/\//i.test(unquoted) && /^[a-z0-9-]+\.supabase\.(co|in|net)/i.test(unquoted)
      ? `https://${unquoted}`
      : unquoted;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.origin;
    }
    return '';
  } catch {
    return '';
  }
}

function classifySupabaseKey(
  key: string
): 'service_role_jwt' | 'anon_jwt' | 'sb_secret' | 'sb_publishable' | 'other' | 'none' {
  if (!key) return 'none';
  if (key.startsWith('sb_secret_')) return 'sb_secret';
  if (key.startsWith('sb_publishable_')) return 'sb_publishable';
  if (key.startsWith('eyJ')) {
    try {
      const parts = key.split('.');
      if (parts.length >= 2) {
        const payloadJson = Buffer.from(parts[1], 'base64url').toString('utf8');
        const payload = JSON.parse(payloadJson) as { role?: string };
        if (payload.role === 'service_role') return 'service_role_jwt';
        if (payload.role === 'anon') return 'anon_jwt';
      }
    } catch {
      // Ignore malformed JWT payload
    }
  }
  return 'other';
}

function getSupabaseConfig() {
  const url = normalizeSupabaseUrl(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL);
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '')
    .trim()
    .replace(/^['"]+|['"]+$/g, '');
  const anonKey = (
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    ''
  )
    .trim()
    .replace(/^['"]+|['"]+$/g, '');
  const clientUrl = normalizeSupabaseUrl(
    process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL
  );
  const serviceKeyKind = classifySupabaseKey(serviceRoleKey);
  const anonKeyKind = classifySupabaseKey(anonKey);

  // Only treat SUPABASE_SERVICE_ROLE_KEY as an actual privileged key if it is a service_role JWT or sb_secret_* key
  const hasPrivilegedServiceKey =
    serviceKeyKind === 'service_role_jwt' || serviceKeyKind === 'sb_secret';
  const serverKey = (hasPrivilegedServiceKey ? serviceRoleKey : '') || anonKey || serviceRoleKey;

  let urlHost: string | null = null;
  if (url) {
    try {
      urlHost = new URL(url).hostname;
    } catch {
      urlHost = null;
    }
  }

  const missingVars: string[] = [];
  if (!url && !clientUrl) missingVars.push('VITE_SUPABASE_URL / SUPABASE_URL');
  if (!anonKey) missingVars.push('VITE_SUPABASE_ANON_KEY');
  if (!serviceRoleKey) missingVars.push('SUPABASE_SERVICE_ROLE_KEY');

  return {
    url,
    clientUrl,
    urlHost,
    serverKey,
    anonKey,
    serviceRoleKey,
    serviceKeyKind,
    anonKeyKind,
    hasClientConfig: Boolean(clientUrl && anonKey),
    hasServerConfig: Boolean(url && serverKey),
    usesServiceRole: hasPrivilegedServiceKey,
    missingVars,
  };
}

const SYSTEM_CLOUD_BUCKET = 'pfd-system';
const CLOUD_CACHE_TTL_MS = 120_000;
const CLOUD_STALE_TTL_MS = 3_600_000;
const SSR_CACHE_TTL_MS = 1_800_000;
const MAX_SSR_CACHE_ENTRIES = 250;
const MAX_SSE_CLIENTS = 40;
const SUPABASE_DOWN_COOLDOWN_MS = 60_000;
const SUPABASE_QUOTA_COOLDOWN_MS = 30 * 60_000;
const HIGH_CHURN_CLOUD_SYNC_MIN_INTERVAL_MS = 5 * 60_000;
const HIGH_CHURN_CLOUD_KEYS = new Set([
  'site-analytics.json',
  'mv-view-counter.json',
  'translation-cache.json',
  'client-errors.json',
  'admin-audit-log.json',
]);
let systemBucketReady = false;
let supabaseDownUntilMs = 0;
let supabaseQuotaRestrictedUntilMs = 0;
let supabaseQuotaLastLoggedUntilMs = 0;

function isSupabaseCooldownActive(): boolean {
  return Date.now() < Math.max(supabaseDownUntilMs, supabaseQuotaRestrictedUntilMs);
}

function isSupabaseQuotaOrRestrictionError(message?: unknown, statusCode?: unknown): boolean {
  const msg = String(message || '');
  const status = String(statusCode || '');
  if (status === '402') return true;
  return /exceed_.*quota|exceed_cached_egress|project is restricted|service for this project is restricted|upgrade their plan|spend caps|payment required|egress.*quota|quota.*exceeded/i.test(
    msg
  );
}

function tripSupabaseQuotaCooldown(context?: string): void {
  const now = Date.now();
  supabaseQuotaRestrictedUntilMs = Math.max(
    supabaseQuotaRestrictedUntilMs,
    now + SUPABASE_QUOTA_COOLDOWN_MS
  );
  supabaseDownUntilMs = Math.max(supabaseDownUntilMs, supabaseQuotaRestrictedUntilMs);
  if (now >= supabaseQuotaLastLoggedUntilMs) {
    supabaseQuotaLastLoggedUntilMs = supabaseQuotaRestrictedUntilMs;
    console.info(
      `[Supabase] Cloud sync paused for 30m (quota/egress restriction on ${context || 'storage'}); using durable local JSON storage.`
    );
  }
}

function createServerSupabaseClient(options?: { accessToken?: string; forceAnon?: boolean }) {
  const { url, serverKey, anonKey, usesServiceRole } = getSupabaseConfig();
  const keyToUse = options?.forceAnon ? anonKey || serverKey : serverKey;
  if (!url || !keyToUse) {
    return null;
  }

  const isPrivileged = !options?.forceAnon && usesServiceRole;
  const isNewKey = keyToUse.startsWith('sb_secret_') || keyToUse.startsWith('sb_publishable_');

  // For new-format sb_secret_/sb_publishable_ keys, Supabase recommends sending them ONLY in the
  // `apikey` header (not as `Authorization: Bearer sb_...`) when no user JWT is attached.
  const customFetch: typeof fetch = async (input, init) => {
    const headers = new Headers(init?.headers);
    if (options?.accessToken && !isPrivileged) {
      headers.set('Authorization', `Bearer ${options.accessToken}`);
    } else if (isNewKey && headers.get('Authorization') === `Bearer ${keyToUse}`) {
      headers.delete('Authorization');
    }
    const response = await fetch(input, { ...init, headers });
    if (
      !response.ok &&
      response.status !== 404 &&
      !options?.accessToken &&
      (response.headers.get('content-type') || '').includes('json')
    ) {
      try {
        const preview = await response.clone().text();
        if (isSupabaseQuotaOrRestrictionError(preview, response.status)) {
          tripSupabaseQuotaCooldown('api');
        }
      } catch {
        // Ignore clone/read failure
      }
    }
    return response;
  };

  try {
    const realtimeTransport =
      typeof globalThis.WebSocket !== 'undefined'
        ? globalThis.WebSocket
        : (class ServerNoopWebSocket {} as unknown as typeof WebSocket);

    return createClient(url, keyToUse, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
      realtime: {
        transport: realtimeTransport,
      },
      global: {
        fetch: customFetch,
      },
    });
  } catch (err) {
    console.error(
      'Failed to initialize server Supabase client:',
      err instanceof Error ? err.message : err
    );
    return null;
  }
}

async function verifyAdminBearerToken(
  token: string
): Promise<
  | { ok: true; user: VerifiedAdminUser }
  | {
      ok: false;
      status: number;
      body: Record<string, unknown>;
    }
> {
  const config = getSupabaseConfig();
  if (!config.hasServerConfig) {
    return {
      ok: false,
      status: 503,
      body: {
        error: 'SUPABASE_NOT_CONFIGURED',
        message: 'Supabase server configuration is missing.',
      },
    };
  }
  if (!token) {
    return {
      ok: false,
      status: 401,
      body: {
        error: 'UNAUTHORIZED',
        message: 'Authentication token is empty.',
      },
    };
  }

  try {
    const supabase = createServerSupabaseClient({ accessToken: token });
    if (!supabase) {
      return {
        ok: false,
        status: 503,
        body: {
          error: 'SUPABASE_NOT_CONFIGURED',
          message: 'Supabase client could not be initialized.',
        },
      };
    }

    let {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token);

    if ((authError || !user) && config.usesServiceRole && config.anonKey) {
      const anonClient = createServerSupabaseClient({
        accessToken: token,
        forceAnon: true,
      });
      if (anonClient) {
        const anonRes = await anonClient.auth.getUser(token);
        if (anonRes.data.user && !anonRes.error) {
          user = anonRes.data.user;
          authError = null;
        }
      }
    }

    if (authError || !user) {
      return {
        ok: false,
        status: 401,
        body: {
          error: 'INVALID_SESSION',
          message: authError?.message
            ? `Session verification failed (${authError.message}). Please sign in again.`
            : 'Session is invalid or expired. Please sign in again.',
        },
      };
    }

    let { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();

    if ((!profile || profileError) && config.usesServiceRole && config.anonKey) {
      const userScopedClient = createServerSupabaseClient({
        accessToken: token,
        forceAnon: true,
      });
      if (userScopedClient) {
        const fallbackRes = await userScopedClient
          .from('profiles')
          .select('*')
          .eq('id', user.id)
          .maybeSingle();
        if (fallbackRes.data) {
          profile = fallbackRes.data;
          profileError = null;
        }
      }
    }

    const isMissingProfilesTable =
      profileError && (profileError.code === 'PGRST205' || profileError.code === '42P01');

    if (profileError && !isMissingProfilesTable) {
      return {
        ok: false,
        status: 403,
        body: {
          error: 'FORBIDDEN_ROLE',
          reason: 'PROFILE_QUERY_ERROR',
          diagnosticCode: profileError.code || null,
          diagnosticDetail: profileError.message || null,
          serviceKeyKind: config.serviceKeyKind,
          userId: user.id,
          role: 'Unknown',
          message: `ไม่สามารถอ่านตาราง profiles จาก Supabase ได้ (${profileError.code || 'ERROR'}: ${profileError.message})`,
        },
      };
    }

    const rawProfileRole = typeof profile?.role === 'string' ? profile.role.trim() : undefined;
    const rawAppRole =
      typeof user.app_metadata?.role === 'string' ? user.app_metadata.role.trim() : undefined;
    const resolvedRole = normalizeAdminRole(rawProfileRole) || normalizeAdminRole(rawAppRole);

    if (!resolvedRole || !ALLOWED_ADMIN_ROLES.has(resolvedRole)) {
      const reason = isMissingProfilesTable
        ? 'PROFILES_TABLE_MISSING'
        : !profile
          ? config.usesServiceRole
            ? 'PROFILE_NOT_FOUND'
            : config.serviceKeyKind === 'sb_publishable' || config.serviceKeyKind === 'anon_jwt'
              ? 'WRONG_SERVICE_KEY_TYPE'
              : 'PROFILE_NOT_FOUND_OR_RLS'
          : 'INSUFFICIENT_ROLE';

      return {
        ok: false,
        status: 403,
        body: {
          error: 'FORBIDDEN_ROLE',
          reason,
          serviceKeyKind: config.serviceKeyKind,
          userId: user.id,
          role: rawProfileRole || rawAppRole || 'Member',
          message: !profile
            ? 'ไม่พบแถวข้อมูลสำหรับ User UID นี้ในตาราง profiles (หรือติดสิทธิ์ RLS)'
            : 'Access denied. Only Admin or Super Admin accounts may access /admin.',
        },
      };
    }

    return {
      ok: true,
      user: {
        id: user.id,
        email: user.email || '',
        role: resolvedRole,
        displayName:
          (typeof profile?.display_name === 'string' && profile.display_name) ||
          (typeof profile?.username === 'string' && profile.username) ||
          user.email ||
          'Admin User',
        avatarUrl: typeof profile?.avatar_url === 'string' ? profile.avatar_url : null,
      },
    };
  } catch {
    return {
      ok: false,
      status: 500,
      body: {
        error: 'VERIFICATION_ERROR',
        message: 'An unexpected error occurred while verifying admin access.',
      },
    };
  }
}

interface StoredAdminKeyAuth {
  version: 1;
  salt: string;
  hash: string;
  createdAt: number;
  updatedAt: number;
}

const RUNTIME_ADMIN_KEY_SECRET =
  (process.env.ADMIN_SESSION_SECRET || process.env.MEMBER_SESSION_SECRET || '').trim() ||
  crypto.randomBytes(32).toString('hex');
const ADMIN_KEY_TOKEN_TTL_MS = 12 * 60 * 60 * 1000;
const revokedAdminKeyTokens = new Map<string, number>();

function getConfiguredEnvAdminKey(): string {
  return (process.env.ADMIN_ACCESS_KEY || '').trim();
}

function verifyEnvAdminKey(candidate: string): boolean {
  const expected = getConfiguredEnvAdminKey();
  if (!expected || !candidate) return false;
  const a = crypto.createHash('sha256').update(candidate, 'utf8').digest();
  const b = crypto.createHash('sha256').update(expected, 'utf8').digest();
  return crypto.timingSafeEqual(a, b);
}

async function hashAdminKeyWithSalt(adminKey: string): Promise<{ salt: string; hash: string }> {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = await scryptAsync(adminKey, salt, 64);
  return { salt, hash: derived.toString('hex') };
}

async function verifyAdminKeyAgainstHash(
  adminKey: string,
  salt: string,
  expectedHexHash: string
): Promise<boolean> {
  if (!adminKey || !salt || !expectedHexHash) return false;
  try {
    const derived = await scryptAsync(adminKey, salt, 64);
    const expectedBuf = Buffer.from(expectedHexHash, 'hex');
    if (derived.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(derived, expectedBuf);
  } catch {
    return false;
  }
}

function signAdminKeySessionToken(): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: 'admin-key',
      role: 'Super Admin',
      jti: crypto.randomBytes(8).toString('hex'),
      exp: Date.now() + ADMIN_KEY_TOKEN_TTL_MS,
    }),
    'utf8'
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', RUNTIME_ADMIN_KEY_SECRET)
    .update(payload)
    .digest('base64url');
  return `ak1.${payload}.${sig}`;
}

function revokeAdminKeySessionToken(token: string): void {
  if (!token || !token.startsWith('ak1.')) return;
  const now = Date.now();
  if (revokedAdminKeyTokens.size > 1000) {
    for (const [k, exp] of revokedAdminKeyTokens.entries()) {
      if (exp <= now) revokedAdminKeyTokens.delete(k);
    }
  }
  revokedAdminKeyTokens.set(token, now + ADMIN_KEY_TOKEN_TTL_MS);
}

function verifyAdminKeySessionToken(token: string): VerifiedAdminUser | null {
  if (!token || !token.startsWith('ak1.')) return null;
  const revokedUntil = revokedAdminKeyTokens.get(token);
  if (revokedUntil !== undefined) {
    if (Date.now() <= revokedUntil) return null;
    revokedAdminKeyTokens.delete(token);
  }
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== 'ak1') return null;
  const [, payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', RUNTIME_ADMIN_KEY_SECRET)
    .update(payload)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub?: string;
      role?: string;
      exp?: number;
    };
    if (parsed.sub !== 'admin-key' || !parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    return {
      id: 'admin-key',
      email: 'admin@prizefordice.com',
      role: 'Super Admin',
      displayName: 'Admin Key',
      avatarUrl: null,
    };
  } catch {
    return null;
  }
}

async function requireAdminRole(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      error: 'UNAUTHORIZED',
      message: 'Authentication token is required.',
    });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  const keyUser = verifyAdminKeySessionToken(token);
  if (keyUser) {
    req.adminUser = keyUser;
    next();
    return;
  }

  if (token.startsWith('ak1.')) {
    res.status(401).json({
      error: 'INVALID_SESSION',
      message: 'Admin Key session expired or invalid. Please sign in again.',
    });
    return;
  }

  const result = await verifyAdminBearerToken(token);
  if (!result.ok) {
    res.status(result.status).json(result.body);
    return;
  }

  req.adminUser = result.user;
  next();
}

function requireSuperAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.adminUser || req.adminUser.role !== 'Super Admin') {
    res.status(403).json({
      error: 'FORBIDDEN_SUPER_ADMIN',
      message: 'ต้องใช้สิทธิ์ระดับ Super Admin เท่านั้น',
    });
    return;
  }
  next();
}

const ALLOWED_UPLOAD_MIME_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
  'video/x-m4v': 'm4v',
  'video/m4v': 'm4v',
  'video/ogg': 'ogv',
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/ogg': 'ogg',
  'audio/aac': 'aac',
};

const EXT_FALLBACK_MIME: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  mp4: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
  m4v: 'video/mp4',
  ogv: 'video/ogg',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  m4a: 'audio/mp4',
  ogg: 'audio/ogg',
  aac: 'audio/aac',
};

function sanitizeBaseName(rawName: string): string {
  const withoutExt = rawName.replace(/\.[^/.]+$/, '');
  const cleaned = withoutExt
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return cleaned || 'media';
}

const FAN_UPLOAD_MIME_EXT: Record<string, { ext: string; kind: 'image' | 'video' }> = {
  'image/png': { ext: 'png', kind: 'image' },
  'image/jpeg': { ext: 'jpg', kind: 'image' },
  'image/jpg': { ext: 'jpg', kind: 'image' },
  'image/webp': { ext: 'webp', kind: 'image' },
  'video/mp4': { ext: 'mp4', kind: 'video' },
  'video/webm': { ext: 'webm', kind: 'video' },
};

function matchesMediaMagicBytes(buf: Buffer, ext: string): boolean {
  if (buf.length < 12) return false;
  if (ext === 'png') {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (ext === 'jpg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (ext === 'webp') {
    return (
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  if (ext === 'mp4') {
    return buf.subarray(4, 8).toString('ascii') === 'ftyp';
  }
  if (ext === 'webm') {
    return buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3;
  }
  return false;
}

const fanRateBuckets = new Map<string, number[]>();
const fanRateBucketExpiry = new Map<string, number>();
let lastRateBucketPruneAt = Date.now();
function pruneFanRateBuckets(now: number): void {
  lastRateBucketPruneAt = now;
  for (const [k, exp] of fanRateBucketExpiry.entries()) {
    if (exp <= now) {
      fanRateBucketExpiry.delete(k);
      fanRateBuckets.delete(k);
    }
  }
  while (fanRateBuckets.size > 10_000) {
    const oldestKey = fanRateBuckets.keys().next().value;
    if (!oldestKey) break;
    fanRateBuckets.delete(oldestKey);
    fanRateBucketExpiry.delete(oldestKey);
  }
}
function checkFanUploadRateLimit(key: string, maxRequests = 20, windowMs = 15 * 60 * 1000): boolean {
  const now = Date.now();
  if (now - lastRateBucketPruneAt > 5 * 60 * 1000 || fanRateBuckets.size > 4000) {
    pruneFanRateBuckets(now);
  }
  const prev = fanRateBuckets.get(key) ?? [];
  const recent = prev.filter((ts) => now - ts < windowMs);
  fanRateBucketExpiry.set(key, now + windowMs);
  if (recent.length >= maxRequests) {
    fanRateBuckets.set(key, recent);
    return false;
  }
  recent.push(now);
  fanRateBuckets.set(key, recent);
  return true;
}

function sanitizeFanText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[<>]/g, '').trim().slice(0, maxLen);
}

// ---------------------------------------------------------------------------
// Member Authentication (Isolated from /api/admin Supabase RBAC)
// ---------------------------------------------------------------------------

type MemberAuthProvider = 'email' | 'google' | 'x';

interface StoredFanMember {
  id: string;
  displayName: string;
  email: string;
  provider?: MemberAuthProvider;
  googleUid?: string;
  googleEmail?: string;
  xUserId?: string;
  xUsername?: string;
  avatarUrl?: string;
  passwordHash: string;
  salt: string;
  recoveryHash?: string;
  recoverySalt?: string;
  lastRenamedAt?: number;
  createdAt: number;
}

interface VerifiedMemberUser {
  id: string;
  displayName: string;
  email: string;
  provider?: MemberAuthProvider;
  googleEmail?: string;
  xUsername?: string;
  linkedProviders?: MemberAuthProvider[];
  avatarUrl?: string;
  lastRenamedAt?: number;
  nextRenameAt?: number;
  hasRecoveryKey?: boolean;
  createdAt: number;
}

interface MemberRequest extends Request {
  memberUser?: VerifiedMemberUser;
  memberToken?: string;
}

const RUNTIME_MEMBER_SECRET =
  (process.env.MEMBER_SESSION_SECRET || '').trim() || crypto.randomBytes(32).toString('hex');
const revokedMemberTokens = new Map<string, number>();
const MEMBER_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const RENAME_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;
const MEMBER_SESSION_COOKIE = 'pfd_member_session';

function revokeMemberToken(token: string): void {
  if (!token) return;
  const now = Date.now();
  if (revokedMemberTokens.size > 5000) {
    for (const [k, exp] of revokedMemberTokens.entries()) {
      if (exp <= now) revokedMemberTokens.delete(k);
    }
    while (revokedMemberTokens.size >= 10_000) {
      const oldestKey = revokedMemberTokens.keys().next().value;
      if (!oldestKey) break;
      revokedMemberTokens.delete(oldestKey);
    }
  }
  revokedMemberTokens.set(token, now + MEMBER_TOKEN_TTL_MS);
}

function toPublicMemberUser(member: StoredFanMember): VerifiedMemberUser {
  const nextRenameAt =
    typeof member.lastRenamedAt === 'number'
      ? member.lastRenamedAt + RENAME_COOLDOWN_MS
      : undefined;
  const linkedSet = new Set<MemberAuthProvider>();
  if (member.provider === 'x' || member.xUserId) {
    linkedSet.add('x');
  }
  if (member.provider === 'google' || member.googleUid) {
    linkedSet.add('google');
  }
  if (
    member.provider === 'email' ||
    !member.provider ||
    Boolean(member.passwordHash && member.salt)
  ) {
    if (!member.email.endsWith('@x.prizefordice.local') || Boolean(member.passwordHash && member.salt)) {
      linkedSet.add('email');
    }
  }
  if (linkedSet.size === 0) {
    linkedSet.add(member.provider || 'email');
  }

  return {
    id: member.id,
    displayName: member.displayName,
    email: member.email,
    provider: member.provider || 'email',
    googleEmail: member.googleEmail,
    xUsername: member.xUsername,
    linkedProviders: Array.from(linkedSet),
    avatarUrl: member.avatarUrl,
    lastRenamedAt: member.lastRenamedAt,
    nextRenameAt:
      nextRenameAt && nextRenameAt > Date.now() ? nextRenameAt : undefined,
    hasRecoveryKey: Boolean(member.recoveryHash && member.recoverySalt),
    createdAt: member.createdAt,
  };
}

function signMemberToken(user: VerifiedMemberUser): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: user.id,
      email: user.email,
      displayName: user.displayName,
      provider: user.provider || 'email',
      createdAt: user.createdAt,
      exp: Date.now() + MEMBER_TOKEN_TTL_MS,
    }),
    'utf8'
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', RUNTIME_MEMBER_SECRET)
    .update(payload)
    .digest('base64url');
  return `m1.${payload}.${sig}`;
}

function verifyMemberToken(token: string): VerifiedMemberUser | null {
  if (!token) return null;
  const revokedUntil = revokedMemberTokens.get(token);
  if (revokedUntil !== undefined) {
    if (Date.now() <= revokedUntil) return null;
    revokedMemberTokens.delete(token);
  }
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== 'm1') return null;
  const [, payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', RUNTIME_MEMBER_SECRET)
    .update(payload)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub?: string;
      email?: string;
      displayName?: string;
      provider?: MemberAuthProvider;
      createdAt?: number;
      exp?: number;
    };
    if (!parsed.sub || !parsed.email || !parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    return {
      id: parsed.sub,
      email: parsed.email,
      displayName: parsed.displayName || parsed.email,
      provider: parsed.provider || 'email',
      createdAt: parsed.createdAt || Date.now(),
    };
  } catch {
    return null;
  }
}

function parseCookieHeader(cookieHeader?: string): Record<string, string> {
  const map: Record<string, string> = {};
  if (!cookieHeader) return map;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) {
      try {
        map[k] = decodeURIComponent(v);
      } catch {
        map[k] = v;
      }
    }
  }
  return map;
}

function extractMemberToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const t = authHeader.slice('Bearer '.length).trim();
    if (t) return t;
  }
  const cookies = parseCookieHeader(req.headers.cookie);
  return cookies[MEMBER_SESSION_COOKIE] || null;
}

function setMemberSessionCookie(req: Request, res: Response, token: string): void {
  const isHttps =
    req.secure ||
    (typeof req.headers['x-forwarded-proto'] === 'string' &&
      req.headers['x-forwarded-proto'].includes('https'));
  const parts = [
    `${MEMBER_SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${Math.floor(MEMBER_TOKEN_TTL_MS / 1000)}`,
    isHttps ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (isHttps) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearMemberSessionCookie(req: Request, res: Response): void {
  const isHttps =
    req.secure ||
    (typeof req.headers['x-forwarded-proto'] === 'string' &&
      req.headers['x-forwarded-proto'].includes('https'));
  const parts = [
    `${MEMBER_SESSION_COOKIE}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    isHttps ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (isHttps) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

const cloudJsonCache = new Map<string, { data: unknown; fetchedAt: number }>();
const inFlightCloudReads = new Map<string, Promise<unknown>>();
const inFlightCloudBgRefresh = new Set<string>();
const fileWriteQueues = new Map<string, Promise<unknown>>();
const fileMutationLocks = new Map<string, Promise<unknown>>();
const cmsSseClients = new Set<Response>();

async function withFileLock<T>(filePath: string, fn: () => Promise<T>): Promise<T> {
  const prev = fileMutationLocks.get(filePath) ?? Promise.resolve();
  const resultPromise = prev.catch(() => undefined).then(fn);
  const tail = resultPromise.then(
    () => {
      if (fileMutationLocks.get(filePath) === tail) {
        fileMutationLocks.delete(filePath);
      }
    },
    () => {
      if (fileMutationLocks.get(filePath) === tail) {
        fileMutationLocks.delete(filePath);
      }
    }
  );
  fileMutationLocks.set(filePath, tail);
  return resultPromise;
}

interface SsrHtmlCacheEntry extends SerializedPayloadCache {
  statusCode: number;
  contentType: string;
  linkHeader: string;
}

let cmsResponseCache: SerializedPayloadCache | null = null;
let cmsLiteResponseCache: SerializedPayloadCache | null = null;
let cmsTranslationsResponseCache: SerializedPayloadCache | null = null;
let cmsVersionResponseCache: SerializedPayloadCache | null = null;
let galleryResponseCache: SerializedPayloadCache | null = null;
let inFlightCmsBuild: Promise<SerializedPayloadCache> | null = null;
let inFlightCmsLiteBuild: Promise<SerializedPayloadCache> | null = null;
let inFlightCmsTranslationsBuild: Promise<SerializedPayloadCache> | null = null;
let inFlightCmsVersionBuild: Promise<SerializedPayloadCache> | null = null;
let inFlightGalleryBuild: Promise<SerializedPayloadCache> | null = null;
const ssrHtmlCache = new Map<string, SsrHtmlCacheEntry>();
const inFlightSsrBuilds = new Map<string, Promise<SsrHtmlCacheEntry | null>>();
const seoTextResponseCache = new Map<string, SerializedPayloadCache>();

function invalidateCmsResponseCaches(): void {
  cmsResponseCache = null;
  cmsLiteResponseCache = null;
  cmsTranslationsResponseCache = null;
  cmsVersionResponseCache = null;
  galleryResponseCache = null;
  ssrHtmlCache.clear();
  seoTextResponseCache.clear();
}

function broadcastCmsEvent(eventName: string, payload: unknown) {
  if (cmsSseClients.size === 0) return;
  const frame = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const client of cmsSseClients) {
    if (client.writableEnded || client.destroyed) {
      cmsSseClients.delete(client);
      continue;
    }
    try {
      client.write(frame);
    } catch {
      cmsSseClients.delete(client);
    }
  }
}

const DEFAULT_WEBSITE_SOCIAL_LINKS = [
  { label: 'TikTok', handle: 'PRIZEFORDICE', url: 'https://www.tiktok.com/@PRIZEFORDICE' },
  { label: 'Facebook', handle: 'PRIZEFORDICE', url: 'https://www.facebook.com/PRIZEFORDICE' },
  { label: 'X', handle: 'PRIZEFORDICE', url: 'https://x.com/PRIZEFORDICE' },
  { label: 'Instagram', handle: 'prizefordice_th', url: 'https://www.instagram.com/prizefordice_th/' },
];

const LEGACY_WEBSITE_BANNER_LOGOS = new Set([
  '/assets/aistudio/WEBSITEBK-Photoroom_f41ea50a.png',
  '/assets/aistudio/WEBSITEWT-Photoroom_3e750556.png',
]);
const DEFAULT_MAIN_WEBSITE_LOGO = '/assets/aistudio/PRIZEFORDICEBKnoBG_f582355f.png';
const LEGACY_SAMPLE_GALLERY_IDS = new Set(['gal-1', 'gal-2', 'gal-3', 'gal-4', 'gal-5', 'gal-6']);

function migrateLegacyCmsState(state: Record<string, unknown>): Record<string, unknown> {
  let nextState = state;

  const settings = state.siteSettings;
  if (settings && typeof settings === 'object' && !Array.isArray(settings)) {
    const sObj = { ...(settings as Record<string, unknown>) };
    let settingsChanged = false;
    const links = Array.isArray(sObj.socialLinks) ? (sObj.socialLinks as Array<Record<string, unknown>>) : null;
    if (
      links &&
      links.length > 0 &&
      links.every((l) => {
        const handle = typeof l?.handle === 'string' ? l.handle.toLowerCase() : '';
        return handle.includes('dice.sonray') || handle.includes('dice_sonray');
      })
    ) {
      sObj.socialLinks = DEFAULT_WEBSITE_SOCIAL_LINKS;
      settingsChanged = true;
    }

    const rawLogo = typeof sObj.websiteLogo === 'string' ? sObj.websiteLogo.trim() : '';
    if (!rawLogo || LEGACY_WEBSITE_BANNER_LOGOS.has(rawLogo)) {
      sObj.websiteLogo = DEFAULT_MAIN_WEBSITE_LOGO;
      settingsChanged = true;
    }

    for (const legacyKey of ['preLaunchEnabled', 'countdownTargetIso', 'countdownDashMode'] as const) {
      if (legacyKey in sObj) {
        delete sObj[legacyKey];
        settingsChanged = true;
      }
    }

    if (settingsChanged) {
      nextState = { ...nextState, siteSettings: sObj };
    }
  }

  if (Array.isArray(nextState.galleryItems)) {
    const stripped = (nextState.galleryItems as Array<Record<string, unknown>>).filter(
      (item) => item && !LEGACY_SAMPLE_GALLERY_IDS.has(String(item.id || ''))
    );
    if (stripped.length !== nextState.galleryItems.length) {
      nextState = { ...nextState, galleryItems: stripped };
    }
  }

  if (nextState.prizeGuide && typeof nextState.prizeGuide === 'object' && !Array.isArray(nextState.prizeGuide)) {
    const pg = { ...(nextState.prizeGuide as Record<string, unknown>) };
    let pgChanged = false;
    if (pg.documentaryButtonLabel === 'สารคดีน้องไดซ์') {
      pg.documentaryButtonLabel = 'DOCUMENTARY OF DICE';
      pgChanged = true;
    }
    if (!FEATURE_FLAGS.galleryEnabled && Array.isArray(pg.banners)) {
      pg.banners = (pg.banners as Array<Record<string, unknown>>).filter(
        (b) => b && b.id !== 'pg-gallery' && b.href !== '/gallery'
      );
      pgChanged = true;
    }
    if (pgChanged) {
      nextState = { ...nextState, prizeGuide: pg };
    }
  }

  if (!FEATURE_FLAGS.littleGalaxyEnabled && Array.isArray(nextState.homepageSections)) {
    nextState = {
      ...nextState,
      homepageSections: (nextState.homepageSections as Array<Record<string, unknown>>).map((sec) =>
        sec && sec.id === 'little-galaxy' ? { ...sec, visible: false } : sec
      ),
    };
  }

  if (Array.isArray(nextState.menus)) {
    const filteredMenus = (nextState.menus as Array<Record<string, unknown>>).filter(
      (m) =>
        m &&
        m.id !== 'nav-dicetube' &&
        m.id !== 'nav-contact' &&
        m.href !== '/contact' &&
        m.id !== 'nav-social-update' &&
        m.href !== '/social-update' &&
        m.id !== 'nav-universe' &&
        m.href !== '/universe' &&
        m.id !== 'nav-memory-chain' &&
        m.href !== '/memory-chain'
    );
    const hasPrizeGuide = filteredMenus.some(
      (m) => m.id === 'nav-prize-guide' || m.href === '/prize-guide'
    );
    if (!hasPrizeGuide) {
      filteredMenus.push({
        id: 'nav-prize-guide',
        label: 'คู่มือพี่ไพรซ์',
        href: '/prize-guide',
        order: 4,
        isVisible: true,
        hasMegaMenu: false,
      });
    }
    const hasExtensionNav = filteredMenus.some(
      (m) => m.id === 'nav-extension' || m.href === '/extension'
    );
    if (!hasExtensionNav) {
      filteredMenus.push({
        id: 'nav-extension',
        label: 'Extension',
        href: '/extension',
        order: 7,
        isVisible: true,
        hasMegaMenu: false,
      });
    } else {
      for (const m of filteredMenus) {
        if (m.id === 'nav-extension' || m.href === '/extension') {
          m.isVisible = true;
        }
      }
    }
    const hasGalleryNav = filteredMenus.some(
      (m) => m.id === 'nav-gallery' || m.href === '/gallery'
    );
    if (!hasGalleryNav) {
      filteredMenus.push({
        id: 'nav-gallery',
        label: 'Gallery',
        href: '/gallery',
        order: 8,
        isVisible: true,
        hasMegaMenu: false,
      });
    }
    const hasLittleGalaxyNav = filteredMenus.some(
      (m) => m.id === 'nav-little-galaxy' || m.href === '/little-galaxy'
    );
    if (!hasLittleGalaxyNav) {
      filteredMenus.push({
        id: 'nav-little-galaxy',
        label: 'A Little Galaxy',
        href: '/little-galaxy',
        order: 9,
        isVisible: true,
        hasMegaMenu: false,
      });
    }
    filteredMenus.sort((a, b) => Number(a.order ?? 99) - Number(b.order ?? 99));
    nextState = { ...nextState, menus: filteredMenus };
  }

  if (Array.isArray(nextState.megaMenuColumns)) {
    const cleanedColumns = (nextState.megaMenuColumns as Array<Record<string, unknown>>).map((col) => {
      if (!col || !Array.isArray(col.links)) return col;
      const filteredLinks = (col.links as Array<Record<string, unknown>>).filter(
        (lnk) =>
          lnk &&
          lnk.id !== 'mm-all-social-update' &&
          lnk.href !== '/social-update' &&
          lnk.id !== 'mm-ext-fansub' &&
          lnk.href !== '/extension/fansub' &&
          !(col.id === 'col-works' && (lnk.id === 'mm-w-fansub' || lnk.href === '/fansub'))
      );
      if (col.id === 'col-dice') {
        const hasGalleryLink = filteredLinks.some(
          (lnk) => lnk.id === 'mm-d-gallery' || lnk.href === '/gallery'
        );
        if (!hasGalleryLink) {
          filteredLinks.push({
            id: 'mm-d-gallery',
            label: 'Gallery',
            href: '/gallery',
            isVisible: true,
          });
        }
      }
      if (col.id === 'col-prize') {
        const hasGalaxyLink = filteredLinks.some(
          (lnk) => lnk.id === 'mm-p-galaxy' || lnk.href === '/little-galaxy'
        );
        if (!hasGalaxyLink) {
          filteredLinks.unshift({
            id: 'mm-p-galaxy',
            label: 'A Little Galaxy',
            href: '/little-galaxy',
            isVisible: true,
          });
        }
        const hasFansubLink = filteredLinks.some(
          (lnk) => lnk.id === 'mm-p-fansub' || lnk.href === '/fansub'
        );
        if (!hasFansubLink) {
          filteredLinks.push({
            id: 'mm-p-fansub',
            label: 'FANSUB',
            href: '/fansub',
            isVisible: true,
          });
        }
      }
      if (col.id === 'col-all-pages') {
        const hasDocumentary = filteredLinks.some(
          (lnk) =>
            lnk.id === 'mm-all-documentary' ||
            String(lnk.href || '').includes('documentary.prizefordice.com')
        );
        if (!hasDocumentary) {
          const docEntry = {
            id: 'mm-all-documentary',
            label: 'สารคดีน้องไดซ์',
            href: 'https://documentary.prizefordice.com',
            isVisible: true,
          };
          const dicetubeIdx = filteredLinks.findIndex((lnk) => lnk.id === 'mm-all-dicetube');
          if (dicetubeIdx >= 0) {
            filteredLinks.splice(dicetubeIdx + 1, 0, docEntry);
          } else {
            filteredLinks.push(docEntry);
          }
        }
        const cleanedLinks = filteredLinks.filter(
          (lnk) =>
            lnk.id !== 'mm-all-universe' &&
            lnk.href !== '/universe' &&
            lnk.id !== 'mm-all-memory-chain' &&
            lnk.href !== '/memory-chain'
        );
        const hasLittleGalaxy = cleanedLinks.some(
          (lnk) => lnk.id === 'mm-all-little-galaxy' || lnk.href === '/little-galaxy'
        );
        if (!hasLittleGalaxy) {
          const galEntry = {
            id: 'mm-all-little-galaxy',
            label: 'A Little Galaxy for DICE',
            href: '/little-galaxy',
            isVisible: true,
          };
          const worksIdx = cleanedLinks.findIndex(
            (lnk) => lnk.id === 'mm-all-works' || lnk.href === '/works'
          );
          if (worksIdx >= 0) {
            cleanedLinks.splice(worksIdx + 1, 0, galEntry);
          } else {
            cleanedLinks.unshift(galEntry);
          }
        }
        filteredLinks.splice(0, filteredLinks.length, ...cleanedLinks);
      }
      return {
        ...col,
        links: filteredLinks,
      };
    });
    nextState = { ...nextState, megaMenuColumns: cleanedColumns };
  }

  for (const artistKey of ['artists', 'artistMembers'] as const) {
    const rawList = nextState[artistKey];
    if (Array.isArray(rawList)) {
      let artistsChanged = false;
      const normalized = (rawList as Array<Record<string, unknown>>).map((member) => {
        if (!member || typeof member !== 'object') return member;
        const id = typeof member.id === 'string' ? member.id : '';
        const tag = typeof member.hashtag === 'string' ? member.hashtag.trim() : '';
        if (tag === '#OTTOsippavich' || (id === 'mem-otto' && !tag)) {
          artistsChanged = true;
          return { ...member, hashtag: '#OTTOsippavitch' };
        }
        if (tag === '#FRAMEthanannat' || tag === '#FRAMEthanapat' || (id === 'mem-frame' && !tag)) {
          artistsChanged = true;
          return { ...member, hashtag: '#FRAMEtanannat' };
        }
        return member;
      });
      if (artistsChanged) {
        nextState = { ...nextState, [artistKey]: normalized };
      }
    }
  }

  return nextState;
}

function hasMeaningfulJsonData(val: unknown): boolean {
  if (Array.isArray(val)) return val.length > 0;
  return Boolean(val && typeof val === 'object' && Object.keys(val as Record<string, unknown>).length > 0);
}

const bgCloudSyncPendingData = new Map<string, { filePath: string; data: unknown }>();
const bgCloudSyncInFlight = new Map<string, Promise<void>>();
const bgCloudLastSyncAt = new Map<string, number>();
const bgCloudThrottleTimers = new Map<string, ReturnType<typeof setTimeout>>();

function serializeJsonForCloud(cloudKey: string, data: unknown): Buffer {
  const compact =
    cloudKey === 'little-galaxy.json' ||
    cloudKey === 'translation-cache.json' ||
    cloudKey === 'fan-gallery-backup.json';
  return Buffer.from(compact ? JSON.stringify(data) : JSON.stringify(data, null, 2), 'utf8');
}

async function uploadJsonToSupabaseStorage(
  cloudKey: string,
  data: unknown
): Promise<boolean> {
  if (isSupabaseCooldownActive()) {
    return false;
  }
  const sbConfig = getSupabaseConfig();
  if (!sbConfig.hasServerConfig || !sbConfig.usesServiceRole) {
    return false;
  }
  const sb = createServerSupabaseClient();
  if (!sb) return false;

  const buf = serializeJsonForCloud(cloudKey, data);
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const bucketOk = await withTimeout(
        ensureSystemCloudBucket(sb),
        4500,
        `Supabase bucket timeout (${cloudKey})`
      );
      if (!bucketOk) {
        return false;
      }
      const res = await withTimeout(
        sb.storage
          .from(SYSTEM_CLOUD_BUCKET)
          .upload(cloudKey, buf, { contentType: 'application/json', upsert: true }),
        12000,
        `Supabase upload timeout (${cloudKey})`
      );
      if (!res.error) {
        supabaseDownUntilMs = 0;
        supabaseQuotaRestrictedUntilMs = 0;
        bgCloudLastSyncAt.set(cloudKey, Date.now());
        return true;
      }
      const errMsg = res.error.message || '';
      const errStatus =
        (res.error as { statusCode?: unknown; status?: unknown }).statusCode ??
        (res.error as { status?: unknown }).status;
      if (isSupabaseQuotaOrRestrictionError(errMsg, errStatus)) {
        tripSupabaseQuotaCooldown(cloudKey);
        return false;
      }
      const isTransient = /fetch|timeout|network|ECONN|ENOTFOUND|ETIMEDOUT|50[0234]|429/i.test(
        errMsg
      );
      if (isTransient && attempt === 0) {
        await new Promise((resolve) => setTimeout(resolve, 350));
        continue;
      }
      if (isTransient) {
        supabaseDownUntilMs = Date.now() + SUPABASE_DOWN_COOLDOWN_MS;
      }
      console.warn(`Supabase cloud sync error (${cloudKey}):`, errMsg);
      return false;
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err || '');
      if (isSupabaseQuotaOrRestrictionError(errMsg)) {
        tripSupabaseQuotaCooldown(cloudKey);
        return false;
      }
      if (attempt === 0) {
        await new Promise((resolve) => setTimeout(resolve, 350));
        continue;
      }
      supabaseDownUntilMs = Date.now() + SUPABASE_DOWN_COOLDOWN_MS;
      console.warn(
        `Supabase cloud sync exception (${cloudKey}):`,
        err instanceof Error ? err.message : err
      );
      return false;
    }
  }
  return false;
}

function startBackgroundCloudSyncRunner(cloudKey: string): void {
  if (bgCloudSyncInFlight.has(cloudKey) || isSupabaseCooldownActive()) return;

  const runner = (async () => {
    try {
      while (bgCloudSyncPendingData.has(cloudKey)) {
        if (isSupabaseCooldownActive()) {
          bgCloudSyncPendingData.delete(cloudKey);
          break;
        }
        const latest = bgCloudSyncPendingData.get(cloudKey);
        bgCloudSyncPendingData.delete(cloudKey);
        if (!latest) break;
        await uploadJsonToSupabaseStorage(cloudKey, latest.data);
      }
    } finally {
      bgCloudSyncInFlight.delete(cloudKey);
      if (bgCloudSyncPendingData.has(cloudKey) && !isSupabaseCooldownActive()) {
        const next = bgCloudSyncPendingData.get(cloudKey);
        if (next) {
          scheduleBackgroundCloudSync(cloudKey, next.filePath, next.data);
        }
      }
    }
  })();
  bgCloudSyncInFlight.set(cloudKey, runner);
}

function scheduleBackgroundCloudSync(cloudKey: string, filePath: string, data: unknown): void {
  if (isSupabaseCooldownActive()) {
    bgCloudSyncPendingData.delete(cloudKey);
    return;
  }
  bgCloudSyncPendingData.set(cloudKey, { filePath, data });
  if (bgCloudSyncInFlight.has(cloudKey)) return;

  if (HIGH_CHURN_CLOUD_KEYS.has(cloudKey)) {
    const lastSync = bgCloudLastSyncAt.get(cloudKey) ?? 0;
    const elapsed = Date.now() - lastSync;
    if (elapsed < HIGH_CHURN_CLOUD_SYNC_MIN_INTERVAL_MS) {
      if (!bgCloudThrottleTimers.has(cloudKey)) {
        const waitMs = Math.max(1000, HIGH_CHURN_CLOUD_SYNC_MIN_INTERVAL_MS - elapsed);
        const timer = setTimeout(() => {
          bgCloudThrottleTimers.delete(cloudKey);
          if (!isSupabaseCooldownActive() && bgCloudSyncPendingData.has(cloudKey)) {
            startBackgroundCloudSyncRunner(cloudKey);
          }
        }, waitMs);
        timer.unref();
        bgCloudThrottleTimers.set(cloudKey, timer);
      }
      return;
    }
  }

  startBackgroundCloudSyncRunner(cloudKey);
}

async function flushPendingBackgroundCloudSyncs(maxWaitMs = 4000): Promise<void> {
  for (const timer of bgCloudThrottleTimers.values()) {
    clearTimeout(timer);
  }
  bgCloudThrottleTimers.clear();
  if (isSupabaseCooldownActive()) {
    bgCloudSyncPendingData.clear();
    return;
  }
  if (bgCloudSyncPendingData.size === 0 && bgCloudSyncInFlight.size === 0) return;
  for (const [cloudKey] of bgCloudSyncPendingData.entries()) {
    if (!bgCloudSyncInFlight.has(cloudKey)) {
      startBackgroundCloudSyncRunner(cloudKey);
    }
  }
  const tasks = Array.from(bgCloudSyncInFlight.values());
  if (tasks.length === 0) return;
  await Promise.race([
    Promise.allSettled(tasks),
    new Promise<void>((resolve) => setTimeout(resolve, maxWaitMs)),
  ]);
}

async function ensureSystemCloudBucket(sb: NonNullable<ReturnType<typeof createServerSupabaseClient>>): Promise<boolean> {
  if (systemBucketReady) return true;
  if (isSupabaseCooldownActive()) return false;
  try {
    const { data, error } = await withTimeout(
      sb.storage.getBucket(SYSTEM_CLOUD_BUCKET),
      4500,
      'Supabase getBucket timeout'
    );
    if (error) {
      const errStatus =
        (error as { statusCode?: unknown; status?: unknown }).statusCode ??
        (error as { status?: unknown }).status;
      if (isSupabaseQuotaOrRestrictionError(error.message, errStatus)) {
        tripSupabaseQuotaCooldown('bucket');
        return false;
      }
      if (/fetch|timeout|network|ECONN|ENOTFOUND|ETIMEDOUT|50[0234]|429/i.test(error.message || '')) {
        supabaseDownUntilMs = Date.now() + SUPABASE_DOWN_COOLDOWN_MS;
        return false;
      }
    }
    if (!data) {
      const created = await withTimeout(
        sb.storage.createBucket(SYSTEM_CLOUD_BUCKET, { public: false }),
        4500,
        'Supabase createBucket timeout'
      );
      if (created.error) {
        const createStatus =
          (created.error as { statusCode?: unknown; status?: unknown }).statusCode ??
          (created.error as { status?: unknown }).status;
        if (isSupabaseQuotaOrRestrictionError(created.error.message, createStatus)) {
          tripSupabaseQuotaCooldown('bucket');
          return false;
        }
      }
    }
    systemBucketReady = true;
    return true;
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err || '');
    if (isSupabaseQuotaOrRestrictionError(errMsg)) {
      tripSupabaseQuotaCooldown('bucket');
    } else {
      supabaseDownUntilMs = Date.now() + SUPABASE_DOWN_COOLDOWN_MS;
    }
    return false;
  }
}

async function readLocalJsonFallback<T>(filePath: string, fallback: T): Promise<T> {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function fetchCloudJsonFromStorage<T>(
  filePath: string,
  fallback: T,
  options?: { syncToLocal?: boolean }
): Promise<T> {
  const cloudKey = path.basename(filePath);
  const sbConfig = getSupabaseConfig();
  if (sbConfig.hasServerConfig && sbConfig.usesServiceRole && !isSupabaseCooldownActive()) {
    const sb = createServerSupabaseClient();
    if (sb) {
      try {
        const bucketOk = await ensureSystemCloudBucket(sb);
        if (bucketOk) {
          let dl: { data: Blob | null; error: { message?: string } | null } = {
            data: null,
            error: null,
          };
          for (let attempt = 0; attempt < 2; attempt++) {
            try {
              dl = await withTimeout(
                sb.storage.from(SYSTEM_CLOUD_BUCKET).download(cloudKey),
                6500,
                `Supabase download timeout (${cloudKey})`
              );
              if (
                dl.error &&
                /fetch|timeout|network|ECONN|ENOTFOUND|ETIMEDOUT/i.test(dl.error.message || '') &&
                attempt === 0
              ) {
                await new Promise((resolve) => setTimeout(resolve, 250));
                continue;
              }
              break;
            } catch (dlErr) {
              if (attempt === 0) {
                await new Promise((resolve) => setTimeout(resolve, 250));
                continue;
              }
              throw dlErr;
            }
          }
          if (!dl.error && dl.data) {
            const text = await dl.data.text();
            const parsed = JSON.parse(text) as T;
            const prev = cloudJsonCache.get(cloudKey);
            cloudJsonCache.set(cloudKey, { data: parsed, fetchedAt: Date.now() });
            if (
              prev &&
              (cloudKey === 'cms-state.json' || cloudKey === 'fan-gallery-backup.json')
            ) {
              const prevUpdated =
                prev.data && typeof prev.data === 'object' && !Array.isArray(prev.data)
                  ? (prev.data as Record<string, unknown>)._updatedAt
                  : undefined;
              const nextUpdated =
                parsed && typeof parsed === 'object' && !Array.isArray(parsed)
                  ? (parsed as Record<string, unknown>)._updatedAt
                  : undefined;
              if (prevUpdated !== nextUpdated || cloudKey === 'fan-gallery-backup.json') {
                invalidateCmsResponseCaches();
              }
            }
            if (options?.syncToLocal) {
              writeLocalJsonOnly(filePath, parsed).catch(() => {});
            }
            return parsed;
          }

          const dlMsg = String(dl.error?.message || '');
          const dlStatus = String((dl.error as { statusCode?: unknown; status?: unknown } | null)?.statusCode || (dl.error as { status?: unknown } | null)?.status || '');
          if (dl.error && isSupabaseQuotaOrRestrictionError(dlMsg, dlStatus)) {
            tripSupabaseQuotaCooldown(cloudKey);
          } else {
            const isExplicitMissing = dlStatus === '404' || /not[\s_-]?found|no such object|404/i.test(dlMsg);
            if (isExplicitMissing) {
              const localData = await readLocalJsonFallback<T>(filePath, fallback);
              if (hasMeaningfulJsonData(localData) && !isSupabaseCooldownActive()) {
                const buf = serializeJsonForCloud(cloudKey, localData);
                void withTimeout(
                  sb.storage
                    .from(SYSTEM_CLOUD_BUCKET)
                    .upload(cloudKey, buf, { contentType: 'application/json', upsert: true }),
                  5000,
                  'Supabase seed timeout'
                ).catch(() => {});
              }
              cloudJsonCache.set(cloudKey, { data: localData, fetchedAt: Date.now() });
              return localData;
            }
            if (
              dl.error &&
              /fetch|timeout|network|ECONN|ENOTFOUND|ETIMEDOUT|50[0234]|429/i.test(dlMsg)
            ) {
              supabaseDownUntilMs = Date.now() + SUPABASE_DOWN_COOLDOWN_MS;
            }
          }
        }
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : String(err || '');
        if (isSupabaseQuotaOrRestrictionError(errMsg)) {
          tripSupabaseQuotaCooldown(cloudKey);
        } else {
          supabaseDownUntilMs = Date.now() + SUPABASE_DOWN_COOLDOWN_MS;
        }
        const prev = cloudJsonCache.get(cloudKey);
        if (prev) {
          cloudJsonCache.set(cloudKey, { data: prev.data, fetchedAt: Date.now() });
          return prev.data as T;
        }
      }
    }
  }

  const cachedPrev = cloudJsonCache.get(cloudKey);
  if (cachedPrev && hasMeaningfulJsonData(cachedPrev.data)) {
    return cachedPrev.data as T;
  }

  const localData = await readLocalJsonFallback<T>(filePath, fallback);
  cloudJsonCache.set(cloudKey, { data: localData, fetchedAt: Date.now() });
  return localData;
}

async function readCloudBackedJson<T>(
  filePath: string,
  fallback: T,
  options?: { bypassCache?: boolean }
): Promise<T> {
  const cloudKey = path.basename(filePath);
  const now = Date.now();
  const cached = cloudJsonCache.get(cloudKey);
  if (!options?.bypassCache && cached) {
    const age = now - cached.fetchedAt;
    if (age < CLOUD_CACHE_TTL_MS || isSupabaseCooldownActive()) {
      return cached.data as T;
    }
    if (!inFlightCloudBgRefresh.has(cloudKey)) {
      inFlightCloudBgRefresh.add(cloudKey);
      void fetchCloudJsonFromStorage<T>(filePath, fallback, { syncToLocal: true }).finally(() => {
        inFlightCloudBgRefresh.delete(cloudKey);
      });
    }
    return cached.data as T;
  }

  // On cold start, serve durable local JSON immediately (<1ms) if present and sync Supabase in background
  if (!options?.bypassCache && existsSync(filePath)) {
    const localData = await readLocalJsonFallback<T>(filePath, fallback);
    if (hasMeaningfulJsonData(localData) || isSupabaseCooldownActive()) {
      cloudJsonCache.set(cloudKey, {
        data: localData,
        fetchedAt: now - CLOUD_CACHE_TTL_MS - 1,
      });
      if (!isSupabaseCooldownActive() && !inFlightCloudBgRefresh.has(cloudKey)) {
        inFlightCloudBgRefresh.add(cloudKey);
        void fetchCloudJsonFromStorage<T>(filePath, fallback, { syncToLocal: true }).finally(() => {
          inFlightCloudBgRefresh.delete(cloudKey);
        });
      }
      return localData;
    }
  }

  const inflightKey = `${cloudKey}:${options?.bypassCache ? 'fresh' : 'cached'}`;
  const existingPromise = inFlightCloudReads.get(inflightKey);
  if (existingPromise) {
    return existingPromise as Promise<T>;
  }

  const task = fetchCloudJsonFromStorage<T>(filePath, fallback, {
    syncToLocal: Boolean(options?.bypassCache),
  }).finally(() => {
    inFlightCloudReads.delete(inflightKey);
  });

  inFlightCloudReads.set(inflightKey, task);
  return task;
}

async function writeLocalJsonOnly(filePath: string, data: unknown): Promise<void> {
  const cloudKey = path.basename(filePath);
  const compact =
    cloudKey === 'little-galaxy.json' ||
    cloudKey === 'translation-cache.json' ||
    cloudKey === 'fan-gallery-backup.json';
  const tmpPath = `${filePath}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  await fs.writeFile(
    tmpPath,
    compact ? JSON.stringify(data) : JSON.stringify(data, null, 2),
    'utf8'
  );
  await fs.rename(tmpPath, filePath);
}

async function relayCmsStateToPeer(state: unknown): Promise<void> {
  const remoteBase = (process.env.REMOTE_CMS_SYNC_URL || '').trim().replace(/\/+$/, '');
  const secret = (process.env.CMS_SYNC_SECRET || '').trim();
  if (!remoteBase || !secret) return;
  try {
    const parsed = new URL(remoteBase);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return;
    await fetch(`${parsed.origin}/api/cms/relay`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-PFD-Sync-Secret': secret,
        'X-PFD-Relay-Hop': '1',
      },
      body: JSON.stringify(state),
      signal: AbortSignal.timeout(6000),
    });
  } catch {
    // Best-effort peer sync; Supabase & local JSON stay authoritative
  }
}

async function writeJsonAtomic(
  filePath: string,
  data: unknown,
  options?: { skipRelay?: boolean; backgroundCloudSync?: boolean }
): Promise<boolean> {
  const previousTask = fileWriteQueues.get(filePath) ?? Promise.resolve();
  const nextTask = previousTask
    .catch(() => {})
    .then(async (): Promise<boolean> => {
      const cloudKey = path.basename(filePath);
      await writeLocalJsonOnly(filePath, data);
      cloudJsonCache.set(cloudKey, { data, fetchedAt: Date.now() });
      if (cloudKey === 'cms-state.json' || cloudKey === 'fan-gallery-backup.json') {
        invalidateCmsResponseCaches();
      }

      let cloudOk = true;
      const sbConfig = getSupabaseConfig();
      if (sbConfig.hasServerConfig && sbConfig.usesServiceRole && !isSupabaseCooldownActive()) {
        if (options?.backgroundCloudSync) {
          scheduleBackgroundCloudSync(cloudKey, filePath, data);
        } else {
          cloudOk = await uploadJsonToSupabaseStorage(cloudKey, data);
        }
      } else {
        cloudOk = false;
      }

      if (cloudKey === 'cms-state.json') {
        const obj =
          data && typeof data === 'object' && !Array.isArray(data)
            ? (data as Record<string, unknown>)
            : {};
        broadcastCmsEvent('cms_updated', {
          _updatedAt: obj._updatedAt ?? Date.now(),
          _meta: obj._meta ?? {},
        });
        if (!options?.skipRelay) {
          void relayCmsStateToPeer(data);
        }
      }

      return cloudOk;
    });

  const cleanupTask = nextTask.finally(() => {
    if (fileWriteQueues.get(filePath) === cleanupTask) {
      fileWriteQueues.delete(filePath);
    }
  });
  fileWriteQueues.set(filePath, cleanupTask);
  return nextTask;
}

async function readFanMembersFile(
  filePath: string,
  options?: { bypassCache?: boolean }
): Promise<StoredFanMember[]> {
  const parsed = await readCloudBackedJson<unknown>(filePath, [], options);
  return Array.isArray(parsed) ? (parsed as StoredFanMember[]) : [];
}

function createRequireMemberSession(fanMembersFile: string) {
  return async function requireMemberSession(
    req: MemberRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    const token = extractMemberToken(req);
    if (!token) {
      res.status(401).json({
        error: 'MEMBER_AUTH_REQUIRED',
        message: 'กรุณาสมัครสมาชิกหรือเข้าสู่ระบบ พี่ไพรซ์ (PRIZE) ก่อนใช้งาน',
      });
      return;
    }
    const decoded = verifyMemberToken(token);
    if (!decoded) {
      res.status(401).json({
        error: 'MEMBER_SESSION_INVALID',
        message: 'เซสชันหมดอายุหรือไม่ถูกต้อง กรุณาเข้าสู่ระบบใหม่อีกครั้ง',
      });
      return;
    }

    const members = await readFanMembersFile(fanMembersFile);
    const stored = members.find((m) => m.id === decoded.id);
    if (!stored) {
      res.status(401).json({
        error: 'MEMBER_NOT_FOUND',
        message: 'ไม่พบบัญชีสมาชิก กรุณาเข้าสู่ระบบใหม่อีกครั้ง',
      });
      return;
    }

    req.memberUser = toPublicMemberUser(stored);
    req.memberToken = token;
    next();
  };
}

function generateRecoveryCode(): string {
  return crypto.randomBytes(4).toString('hex').toUpperCase();
}

async function hashSecretValue(value: string): Promise<{ hash: string; salt: string }> {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = await scryptAsync(value, salt, 64);
  return { hash: derived.toString('hex'), salt };
}

async function verifySecretValue(value: string, hash: string, salt: string): Promise<boolean> {
  if (!hash || !salt) return false;
  const candidateBuf = await scryptAsync(value, salt, 64);
  const storedBuf = Buffer.from(hash, 'hex');
  return candidateBuf.length === storedBuf.length && crypto.timingSafeEqual(candidateBuf, storedBuf);
}

// Google / Firebase ID Token JWKS verification
interface GoogleJwkEntry {
  kid: string;
  kty: string;
  n: string;
  e: string;
  alg?: string;
  use?: string;
}

let cachedFirebaseProjectId: string | null = null;
async function getFirebaseProjectId(): Promise<string> {
  if (cachedFirebaseProjectId) return cachedFirebaseProjectId;
  try {
    const raw = await fs.readFile(path.resolve(__dirname, 'firebase-applet-config.json'), 'utf8');
    const parsed = JSON.parse(raw) as { projectId?: string };
    cachedFirebaseProjectId = parsed.projectId?.trim() || '';
  } catch {
    cachedFirebaseProjectId = '';
  }
  return cachedFirebaseProjectId;
}

let cachedGoogleJwks: { keys: GoogleJwkEntry[]; expiresAt: number } | null = null;
async function fetchGoogleFirebaseJwks(): Promise<GoogleJwkEntry[]> {
  if (cachedGoogleJwks && Date.now() < cachedGoogleJwks.expiresAt) {
    return cachedGoogleJwks.keys;
  }
  const resp = await fetch(
    'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) {
    throw new Error('Failed to fetch Google JWKS');
  }
  const data = (await resp.json()) as { keys?: GoogleJwkEntry[] };
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const ttlMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 60 * 60 * 1000;
  const keys = Array.isArray(data.keys) ? data.keys : [];
  cachedGoogleJwks = { keys, expiresAt: Date.now() + ttlMs };
  return keys;
}

async function verifyFirebaseGoogleIdToken(idToken: string): Promise<{
  uid: string;
  email: string;
  name: string;
  picture?: string;
} | null> {
  const projectId = await getFirebaseProjectId();
  if (!projectId) return null;
  const parts = idToken.split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;
  let header: { alg?: string; kid?: string };
  let payload: {
    iss?: string;
    aud?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
    name?: string;
    picture?: string;
  };
  try {
    header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8'));
    payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
  } catch {
    return null;
  }

  if (header.alg !== 'RS256' || !header.kid) return null;
  const jwks = await fetchGoogleFirebaseJwks();
  const jwk = jwks.find((k) => k.kid === header.kid);
  if (!jwk) return null;

  const publicKey = crypto.createPublicKey({ key: jwk as unknown as crypto.JsonWebKey, format: 'jwk' });
  const isValidSig = crypto.verify(
    'RSA-SHA256',
    Buffer.from(`${headerB64}.${payloadB64}`),
    publicKey,
    Buffer.from(sigB64, 'base64url')
  );
  if (!isValidSig) return null;

  const nowSec = Math.floor(Date.now() / 1000);
  if (
    payload.aud !== projectId ||
    payload.iss !== `https://securetoken.google.com/${projectId}` ||
    !payload.sub ||
    !payload.exp ||
    payload.exp <= nowSec ||
    !payload.email ||
    payload.email_verified !== true
  ) {
    return null;
  }

  return {
    uid: payload.sub,
    email: payload.email.toLowerCase(),
    name: payload.name || payload.email.split('@')[0] || 'PRIZE',
    picture: payload.picture,
  };
}

function resolveAppBaseUrl(req: Request): string {
  const configured = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (configured && /^https?:\/\//i.test(configured) && !configured.includes('MY_APP_URL')) {
    return configured;
  }
  const proto =
    (typeof req.headers['x-forwarded-proto'] === 'string' &&
      req.headers['x-forwarded-proto'].split(',')[0].trim()) ||
    req.protocol ||
    'http';
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'localhost:3000';
  return `${proto}://${host}`;
}

function resolveOAuthBaseUrl(req: Request): string {
  const forwardedHostRaw = req.headers['x-forwarded-host'];
  const forwardedHost = Array.isArray(forwardedHostRaw)
    ? forwardedHostRaw[0]
    : forwardedHostRaw;
  const hostCandidate = (forwardedHost || req.headers.host || '').split(',')[0].trim();
  const proto =
    (typeof req.headers['x-forwarded-proto'] === 'string' &&
      req.headers['x-forwarded-proto'].split(',')[0].trim()) ||
    req.protocol ||
    'https';

  if (
    hostCandidate &&
    !/^(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?$/i.test(hostCandidate) &&
    !hostCandidate.endsWith('.internal')
  ) {
    const safeProto = hostCandidate.endsWith('.run.app') ? 'https' : proto;
    return `${safeProto}://${hostCandidate}`;
  }
  return resolveAppBaseUrl(req);
}

const xOAuthStates = new Map<
  string,
  { codeVerifier: string; redirectUri: string; openerOrigin: string; expiresAt: number }
>();
const emailOtpResetMap = new Map<string, { otpHash: string; otpSalt: string; expiresAt: number }>();

const ORPHAN_UPLOAD_FALLBACK_ASSETS: Array<{ match: RegExp; target: string }> = [
  { match: /banner-teachme/i, target: 'BANNER-TEACHME_04fa8716.png' },
  { match: /banner-sister/i, target: 'BANNER-SISTER_d2d2decb.png' },
  { match: /vloglightasone/i, target: 'VLOGLIGHTASONE_80dbe443.png' },
  { match: /bts[_-]?sister/i, target: 'BTS_SISTER_fbd6989a.jpg' },
  { match: /dicepurple/i, target: 'DICEPURPLE_1fa45834.png' },
  { match: /diceblue/i, target: 'DICEBLUE_fa3c7675.png' },
  { match: /dicered/i, target: 'DICERED_41e8cdc1.png' },
  { match: /diceis10-2024/i, target: 'DICEIS10-2024_3e6124c3.png' },
  { match: /prizefordiceposter/i, target: 'PRIZEFORDICE_00b9e014.png' },
  { match: /roadmap/i, target: 'ROADMAP_c21460b4.jpg' },
  { match: /prizegallerywt/i, target: 'PRIZEGALLERYWT-Photoroom_35bede9d.png' },
  { match: /prizegallerybk/i, target: 'PRIZEGALLERYBK-Photoroom_61b5153e.png' },
  { match: /\balex-[a-f0-9]+\./i, target: 'ALEX_47ed7159.png' },
  { match: /\bapo-[a-f0-9]+\./i, target: 'APO_7ea5e976.png' },
  { match: /\bcheese-[a-f0-9]+\./i, target: 'CHEESE_78fd5ea5.png' },
  { match: /\bframe-[a-f0-9]+\./i, target: 'FRAME_77d21d59.png' },
  { match: /\bjay-[a-f0-9]+\./i, target: 'JAY_e5dcc726.png' },
  { match: /\bjisang-[a-f0-9]+\./i, target: 'JISANG_a066692e.png' },
  { match: /\bmaddoc-[a-f0-9]+\./i, target: 'MADDOC_1dfb81b7.png' },
  { match: /\bmin-[a-f0-9]+\./i, target: 'MIN_6a8944f1.png' },
  { match: /\bobo-[a-f0-9]+\./i, target: 'OBO_0e1036c2.png' },
  { match: /\botto-[a-f0-9]+\./i, target: 'OTTO_b37eaa80.png' },
  { match: /\bdice-[a-f0-9]+\.mp4$/i, target: 'DICE_a9f512bd.mp4' },
  { match: /\bdice-[a-f0-9]+\.png$/i, target: 'DICE_26f69836.png' },
  { match: /yt_teachme/i, target: 'TEACHME300K_4729778a.mp4' },
];


// ---------------------------------------------------------------------------
// Spam & NSFW / Adult Content Moderation
// ---------------------------------------------------------------------------

const SPAM_OR_EXPLICIT_PATTERNS: RegExp[] = [
  /https?:\/\//i,
  /www\.[a-z0-9-]+\.[a-z]{2,}/i,
  /\b(t\.me|line\.me|bit\.ly|tinyurl|casino|betting|slot|baccarat|พนัน|บาคาร่า|เว็บตรง|สล็อต|เครดิตฟรี|ขายบริการ|18\+|nsfw|porn|xxx|hentai|onlyfans|nude)\b/i,
  /(.)\1{39,}/,
];

function detectTextSpamOrAdultKeyword(text: string): string | null {
  for (const rx of SPAM_OR_EXPLICIT_PATTERNS) {
    if (rx.test(text)) {
      return 'ข้อความหรือชื่อไฟล์มีคำต้องห้าม ลิงก์โฆษณา หรือรูปแบบสแปมที่ไม่อนุญาต';
    }
  }
  return null;
}

interface ModerationRecord {
  recentHashes: { hash: string; memberId: string; uploadedAt: number }[];
  lastUploadByMember: Record<string, number>;
  recentTitlesByMember: Record<string, { title: string; at: number }[]>;
}

async function readModerationFile(
  filePath: string,
  options?: { bypassCache?: boolean }
): Promise<ModerationRecord> {
  const parsed = await readCloudBackedJson<Partial<ModerationRecord>>(filePath, {}, options);
  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
    return {
      recentHashes: Array.isArray(parsed.recentHashes) ? parsed.recentHashes : [],
      lastUploadByMember:
        parsed.lastUploadByMember && typeof parsed.lastUploadByMember === 'object'
          ? parsed.lastUploadByMember
          : {},
      recentTitlesByMember:
        parsed.recentTitlesByMember && typeof parsed.recentTitlesByMember === 'object'
          ? parsed.recentTitlesByMember
          : {},
    };
  }
  return { recentHashes: [], lastUploadByMember: {}, recentTitlesByMember: {} };
}

async function runGeminiModeration(params: {
  mediaBuffer?: Buffer;
  mimeType?: string;
  textSummary: string;
}): Promise<{ ok: true; aiModerated: boolean } | { ok: false; status: number; error: string; message: string }> {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  const availableModels = getAvailableGeminiModels();
  if (!apiKey || availableModels.length === 0) {
    return { ok: true, aiModerated: false };
  }

  try {
    const ai = getGeminiClient(apiKey);

    const parts: Array<
      | { text: string }
      | { inlineData: { data: string; mimeType: string } }
    > = [
      {
        text:
          'You are a strict community safety moderator for a K-POP/T-POP music fan gallery (DICE). ' +
          'Inspect the provided media and/or text. Flag ANY nudity, sexually explicit/NSFW/pornographic/lingerie-explicit content, graphic gore/violence, self-harm, hate speech, or spam/gambling/scam advertisement. ' +
          `Context text: ${params.textSummary}`,
      },
    ];

    if (params.mediaBuffer && params.mimeType && params.mediaBuffer.length <= 18 * 1024 * 1024) {
      parts.push({
        inlineData: {
          data: params.mediaBuffer.toString('base64'),
          mimeType: params.mediaBuffer ? params.mimeType : 'image/jpeg',
        },
      });
    }

    let response: Awaited<ReturnType<typeof ai.models.generateContent>> | null = null;
    for (const modelName of availableModels) {
      try {
        response = await ai.models.generateContent({
          model: modelName,
          contents: [{ role: 'user', parts }],
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                isSafe: { type: Type.BOOLEAN },
                isNsfwOrExplicit: { type: Type.BOOLEAN },
                isSpam: { type: Type.BOOLEAN },
                reasonTh: { type: Type.STRING },
              },
              required: ['isSafe', 'isNsfwOrExplicit', 'isSpam', 'reasonTh'],
            },
          },
        });
        break;
      } catch (modelErr) {
        noteGeminiModelCooldown(modelName, modelErr);
        if (!isGeminiQuotaError(modelErr)) {
          return { ok: true, aiModerated: false };
        }
      }
    }

    if (!response) {
      return { ok: true, aiModerated: false };
    }

    const blockReason = (response as unknown as {
      promptFeedback?: { blockReason?: string };
      candidates?: Array<{ finishReason?: string }>;
    }).promptFeedback?.blockReason;
    const finishReason = (response as unknown as {
      candidates?: Array<{ finishReason?: string }>;
    }).candidates?.[0]?.finishReason;

    if (
      blockReason === 'SAFETY' ||
      blockReason === 'PROHIBITED_CONTENT' ||
      finishReason === 'SAFETY' ||
      finishReason === 'PROHIBITED_CONTENT'
    ) {
      return {
        ok: false,
        status: 422,
        error: 'MODERATION_NSFW_REJECTED',
        message: 'ตรวจพบเนื้อหาหรือภาพที่ไม่เหมาะสม/อนาจาร ระบบไม่อนุญาตให้อัปโหลด',
      };
    }

    let parsed: {
      isSafe?: boolean;
      isNsfwOrExplicit?: boolean;
      isSpam?: boolean;
      reasonTh?: string;
    } = {};
    try {
      parsed = JSON.parse(response.text || '{}') as typeof parsed;
    } catch {
      return { ok: true, aiModerated: false };
    }

    if (parsed.isSafe === false || parsed.isNsfwOrExplicit || parsed.isSpam) {
      const reason =
        parsed.reasonTh?.trim() ||
        (parsed.isNsfwOrExplicit
          ? 'ตรวจพบเนื้อหาหรือภาพที่ไม่เหมาะสม/อนาจาร ระบบไม่อนุญาตให้อัปโหลด'
          : 'ตรวจพบข้อความหรือสื่อที่เข้าข่ายสแปม ระบบไม่อนุญาตให้อัปโหลด');
      return {
        ok: false,
        status: 422,
        error: parsed.isNsfwOrExplicit ? 'MODERATION_NSFW_REJECTED' : 'MODERATION_SPAM_REJECTED',
        message: reason,
      };
    }

    return { ok: true, aiModerated: true };
  } catch {
    return { ok: true, aiModerated: false };
  }
}

const LOCKED_SITE_COPYRIGHT = 'Copyright © 2026 prizefordice.com. All Rights Reserved.';

const ALLOWED_CMS_KEYS = new Set([
  'banners',
  'todayUpdates',
  'dicePicks',
  'news',
  'schedules',
  'communitySchedules',
  'works',
  'workCategoryBlocks',
  'diceCategoryBlocks',
  'galleryItems',
  'fanGalleryItems',
  'galleryAlbums',
  'artists',
  'artistFacts',
  'charts',
  'liveCounters',
  'trends',
  'menus',
  'spotlights',
  'siteSettings',
  'homepageSections',
  'prizeGuide',
  'pageOverrides',
  'customBlocks',
  'cmsTranslations',
  'faqs',
  'systemNotices',
  'changelogEntries',
  'notificationCenter',
]);

const SUPPORTED_TRANSLATE_LANGS = new Map<string, string>([
  ['th', 'Thai'],
  ['en', 'English'],
  ['zh', 'Simplified Chinese'],
  ['ja', 'Japanese'],
  ['ko', 'Korean'],
  ['id', 'Indonesian'],
  ['vi', 'Vietnamese'],
  ['ms', 'Malay'],
]);

async function readCmsStateFile(
  filePath: string,
  options?: { bypassCache?: boolean }
): Promise<Record<string, unknown>> {
  const parsed = await readCloudBackedJson<unknown>(filePath, {}, options);
  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
    return migrateLegacyCmsState(parsed as Record<string, unknown>);
  }
  return {};
}

async function readFanGalleryBackup(
  filePath: string,
  options?: { bypassCache?: boolean }
): Promise<Array<Record<string, unknown>>> {
  const parsed = await readCloudBackedJson<unknown>(filePath, [], options);
  return Array.isArray(parsed)
    ? (parsed.filter((item) => item && typeof item === 'object') as Array<Record<string, unknown>>)
    : [];
}

function mergeFanGalleryArrays(
  primary: unknown,
  backup: Array<Record<string, unknown>>
): Array<Record<string, unknown>> {
  const primaryList = Array.isArray(primary)
    ? (primary.filter((item) => item && typeof item === 'object') as Array<Record<string, unknown>>)
    : [];
  const seen = new Set<string>();
  const merged: Array<Record<string, unknown>> = [];
  for (const item of [...primaryList, ...backup]) {
    const id = typeof item.id === 'string' ? item.id : '';
    if (!id || seen.has(id)) continue;
    seen.add(id);
    merged.push(item);
  }
  return merged;
}

async function syncUploadSubdirBidirectional(dirA: string, dirB: string): Promise<void> {
  const copyMissing = async (srcDir: string, dstDir: string) => {
    const entries = await fs.readdir(srcDir, { withFileTypes: true }).catch(() => []);
    for (const ent of entries) {
      const srcPath = path.join(srcDir, ent.name);
      const dstPath = path.join(dstDir, ent.name);
      if (ent.isDirectory()) {
        await fs.mkdir(dstPath, { recursive: true }).catch(() => {});
        await copyMissing(srcPath, dstPath);
      } else if (ent.isFile() && !existsSync(dstPath)) {
        await fs.copyFile(srcPath, dstPath).catch(() => {});
      }
    }
  };
  await copyMissing(dirA, dirB);
  await copyMissing(dirB, dirA);
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use((_req: Request, res: Response, next: NextFunction) => {
    safeSetHeader(res, 'X-Content-Type-Options', 'nosniff');
    safeSetHeader(res, 'Referrer-Policy', 'strict-origin-when-cross-origin');
    safeSetHeader(res, 'Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.path === '/api/health') {
      next();
      return;
    }
    const rawHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
      .split(',')[0]
      .trim()
      .toLowerCase()
      .replace(/:\d+$/, '');
    const forwardedProtos = String(req.headers['x-forwarded-proto'] || '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const rawForwardedProto = forwardedProtos[0] || '';
    const rawForwardedSsl = String(req.headers['x-forwarded-ssl'] || '').trim().toLowerCase();
    const rawForwardedPort = String(req.headers['x-forwarded-port'] || '').trim();
    const rawCfVisitor = String(req.headers['cf-visitor'] || '').toLowerCase();
    const isBehindHttpsProxy =
      req.secure ||
      forwardedProtos.includes('https') ||
      rawForwardedSsl === 'on' ||
      rawForwardedPort === '443' ||
      rawCfVisitor.includes('"scheme":"https"');
    if (
      rawHost === 'www.prizefordice.com' ||
      (rawHost === 'prizefordice.com' && rawForwardedProto === 'http' && !isBehindHttpsProxy)
    ) {
      const targetUrl = `https://prizefordice.com${req.originalUrl || '/'}`;
      res.redirect(301, targetUrl);
      return;
    }
    next();
  });
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (
      (process.env.MAINTENANCE_MODE || '').trim().toLowerCase() === 'true' &&
      req.path !== '/api/health'
    ) {
      safeSetHeader(res, 'Cache-Control', 'no-store, no-cache, must-revalidate');
      safeSetHeader(res, 'Retry-After', '300');
      if (req.path.startsWith('/api/')) {
        res.status(503).json({
          error: 'MAINTENANCE_MODE',
          message: 'เว็บไซต์อยู่ระหว่างปรับปรุงชั่วคราว',
        });
        return;
      }
      res.status(503).send('เว็บไซต์อยู่ระหว่างปรับปรุงชั่วคราว');
      return;
    }
    next();
  });
  const PORT = Number(process.env.PORT) || 3000;
  const HOST = (process.env.HOST || '0.0.0.0').trim() || '0.0.0.0';
  const uploadsDir = path.resolve(__dirname, 'public', 'uploads');
  const fanUploadsDir = path.resolve(uploadsDir, 'fan-gallery');
  const fanAvatarsDir = path.resolve(uploadsDir, 'fan-avatars');
  const dataDir = process.env.DATA_DIR
    ? path.resolve(process.env.DATA_DIR)
    : path.resolve(__dirname, 'data');
  const dataUploadsDir = path.resolve(dataDir, 'uploads');
  const dataFanUploadsDir = path.resolve(dataUploadsDir, 'fan-gallery');
  const dataFanAvatarsDir = path.resolve(dataUploadsDir, 'fan-avatars');
  const aistudioAssetsDir = path.resolve(__dirname, 'public', 'assets', 'aistudio');
  const cmsStateFile = path.resolve(dataDir, 'cms-state.json');
  const fanGalleryBackupFile = path.resolve(dataDir, 'fan-gallery-backup.json');
  const fanMembersFile = path.resolve(dataDir, 'fan-members.json');
  const galleryCommentsFile = path.resolve(dataDir, 'gallery-comments.json');
  const moderationFile = path.resolve(dataDir, 'fan-moderation.json');
  const translationCacheFile = path.resolve(dataDir, 'translation-cache.json');
  const galaxyFile = path.resolve(dataDir, 'little-galaxy.json');
  const contactMessagesFile = path.resolve(dataDir, 'contact-messages.json');
  const analyticsFile = path.resolve(dataDir, 'site-analytics.json');
  const adminAuditLogFile = path.resolve(dataDir, 'admin-audit-log.json');
  const clientErrorsFile = path.resolve(dataDir, 'client-errors.json');
  const diceChartFile = path.resolve(dataDir, 'dice-chart.json');
  const mvCounterFile = path.resolve(dataDir, 'mv-view-counter.json');
  const fansubFile = path.resolve(dataDir, 'fansub-videos.json');
  const r2RegistryFile = path.resolve(dataDir, 'r2-media-registry.json');
  const adminKeyAuthFile = path.resolve(dataDir, 'admin-auth.json');

  interface StoredAdminAuditEntry {
    id: string;
    createdAt: number;
    actorId: string;
    actorEmail: string;
    actorRole: string;
    action: string;
    target?: string;
    summary: string;
  }

  interface StoredClientErrorEntry {
    id: string;
    createdAt: number;
    message: string;
    stack?: string;
    path: string;
    source: string;
  }

  const readAdminAuditLogs = async (options?: {
    bypassCache?: boolean;
  }): Promise<StoredAdminAuditEntry[]> => {
    const raw = await readCloudBackedJson<{ entries?: StoredAdminAuditEntry[] }>(
      adminAuditLogFile,
      { entries: [] },
      options
    ).catch(() => ({ entries: [] }));
    return Array.isArray(raw?.entries) ? raw.entries : [];
  };

  const appendAdminAuditLog = async (entry: Omit<StoredAdminAuditEntry, 'id' | 'createdAt'>) => {
    try {
      await withFileLock(adminAuditLogFile, async () => {
        const existing = await readAdminAuditLogs({ bypassCache: true });
        const nextEntry: StoredAdminAuditEntry = {
          id: `audit-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
          createdAt: Date.now(),
          actorId: sanitizeFanText(entry.actorId, 80),
          actorEmail: sanitizeFanText(entry.actorEmail, 120),
          actorRole: sanitizeFanText(entry.actorRole, 40),
          action: sanitizeFanText(entry.action, 60),
          target: entry.target ? sanitizeFanText(entry.target, 120) : undefined,
          summary: sanitizeFanText(entry.summary, 300),
        };
        const updated = [nextEntry, ...existing].slice(0, 300);
        await writeJsonAtomic(adminAuditLogFile, { entries: updated }, { backgroundCloudSync: true });
      });
    } catch {
      // Non-blocking audit persistence
    }
  };

  const readClientErrors = async (options?: {
    bypassCache?: boolean;
  }): Promise<StoredClientErrorEntry[]> => {
    const raw = await readCloudBackedJson<{ errors?: StoredClientErrorEntry[] }>(
      clientErrorsFile,
      { errors: [] },
      options
    ).catch(() => ({ errors: [] }));
    return Array.isArray(raw?.errors) ? raw.errors : [];
  };

  const appendClientError = async (entry: Omit<StoredClientErrorEntry, 'id' | 'createdAt'>) => {
    await withFileLock(clientErrorsFile, async () => {
      const existing = await readClientErrors({ bypassCache: true });
      const nextErr: StoredClientErrorEntry = {
        id: `cerr-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        createdAt: Date.now(),
        message: entry.message,
        stack: entry.stack,
        path: entry.path,
        source: entry.source,
      };
      const updated = [nextErr, ...existing].slice(0, 250);
      await writeJsonAtomic(clientErrorsFile, { errors: updated }, { backgroundCloudSync: true });
    });
  };

  interface StoredGalleryComment {
    id: string;
    galleryItemId: string;
    authorId: string;
    authorName: string;
    authorAvatar?: string;
    isVerifiedMember: boolean;
    text: string;
    createdAt: number;
  }

  const FORBIDDEN_MAP_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
  const isSafeRecordKey = (val: string): boolean =>
    Boolean(val) && val.length <= 100 && !FORBIDDEN_MAP_KEYS.has(val) && !val.includes('..');

  const readGalleryCommentsMap = async (options?: {
    bypassCache?: boolean;
  }): Promise<Record<string, StoredGalleryComment[]>> => {
    const raw = await readCloudBackedJson<Record<string, unknown>>(
      galleryCommentsFile,
      {},
      options
    );
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    const out: Record<string, StoredGalleryComment[]> = {};
    for (const [k, list] of Object.entries(raw)) {
      if (!isSafeRecordKey(k) || !Array.isArray(list)) continue;
      out[k] = list.filter(
        (entry): entry is StoredGalleryComment =>
          Boolean(entry) &&
          typeof entry === 'object' &&
          typeof (entry as StoredGalleryComment).id === 'string' &&
          typeof (entry as StoredGalleryComment).text === 'string'
      );
    }
    return out;
  };

  const enrichGalleryItemsWithMetrics = (
    items: Array<Record<string, unknown>>,
    cmsState: Record<string, unknown>,
    commentsMap: Record<string, StoredGalleryComment[]>
  ): Array<Record<string, unknown>> => {
    const engBucket =
      cmsState.engagementMetrics &&
      typeof cmsState.engagementMetrics === 'object' &&
      !Array.isArray(cmsState.engagementMetrics)
        ? (cmsState.engagementMetrics as Record<string, unknown>)
        : {};
    const galleryEng =
      engBucket.gallery && typeof engBucket.gallery === 'object' && !Array.isArray(engBucket.gallery)
        ? (engBucket.gallery as Record<string, Record<string, unknown>>)
        : {};

    return items.map((item) => {
      const id = typeof item.id === 'string' ? item.id : '';
      if (!id || !isSafeRecordKey(id)) return item;
      const metrics = Object.hasOwn(galleryEng, id) ? galleryEng[id] : undefined;
      const commentsList = Object.hasOwn(commentsMap, id) ? commentsMap[id] : undefined;
      const likesCount =
        typeof metrics?.likesCount === 'number'
          ? metrics.likesCount
          : typeof item.likesCount === 'number'
            ? item.likesCount
            : 0;
      const sharesCount =
        typeof metrics?.sharesCount === 'number'
          ? metrics.sharesCount
          : typeof item.sharesCount === 'number'
            ? item.sharesCount
            : 0;
      const commentsCount = Array.isArray(commentsList)
        ? commentsList.length
        : typeof metrics?.commentsCount === 'number'
          ? metrics.commentsCount
          : typeof item.commentsCount === 'number'
            ? item.commentsCount
            : 0;
      return {
        ...item,
        likesCount,
        sharesCount,
        commentsCount,
      };
    });
  };
  await Promise.all([
    fs.mkdir(uploadsDir, { recursive: true }),
    fs.mkdir(fanUploadsDir, { recursive: true }),
    fs.mkdir(fanAvatarsDir, { recursive: true }),
    fs.mkdir(dataDir, { recursive: true }),
    fs.mkdir(dataUploadsDir, { recursive: true }),
    fs.mkdir(dataFanUploadsDir, { recursive: true }),
    fs.mkdir(dataFanAvatarsDir, { recursive: true }),
  ]);
  setTimeout(() => {
    void syncUploadSubdirBidirectional(uploadsDir, dataUploadsDir).catch(() => {});
  }, 15_000).unref();

  const requireMemberSession = createRequireMemberSession(fanMembersFile);

  // Persist uploaded media to Cloudflare R2 (primary CDN) + local /uploads & /data/uploads backup
  const persistUploadedMedia = async (
    relSubPath: string,
    buffer: Buffer,
    mimeType: string,
    options?: {
      category?: 'admin' | 'fan-gallery' | 'fan-avatar' | 'fansub' | 'migrated';
      uploadedBy?: string | null;
    }
  ): Promise<{
    url: string;
    objectKey: string;
    publicUrl: string | null;
    storage: 'r2' | 'local';
  }> => {
    const cleanRel = relSubPath.replace(/\\/g, '/').replace(/^\/+/, '');
    const safeKey = normalizeSafeR2ObjectKey(cleanRel);
    if (!safeKey) {
      throw new Error('Invalid media path');
    }

    const publicTarget = path.resolve(uploadsDir, safeKey);
    const dataTarget = path.resolve(dataUploadsDir, safeKey);
    if (!publicTarget.startsWith(uploadsDir + path.sep) || !dataTarget.startsWith(dataUploadsDir + path.sep)) {
      throw new Error('Invalid media path');
    }
    await fs.mkdir(path.dirname(publicTarget), { recursive: true });
    await fs.mkdir(path.dirname(dataTarget), { recursive: true });
    await fs.writeFile(publicTarget, buffer);
    await fs.writeFile(dataTarget, buffer);

    const r2Cfg = getR2Config();
    if (r2Cfg.configured) {
      const r2Result = await uploadBufferToR2({
        objectKey: safeKey,
        buffer,
        contentType: mimeType,
      });
      if (r2Result.ok) {
        await recordMediaAssetMetadata({
          registryFile: r2RegistryFile,
          supabaseClient: createServerSupabaseClient(),
          objectKey: safeKey,
          publicUrl: r2Result.publicUrl,
          mimeType,
          sizeBytes: buffer.length,
          category: options?.category || 'admin',
          uploadedBy: options?.uploadedBy || null,
          source: 'r2',
        });
        return {
          url: r2Result.publicUrl,
          objectKey: safeKey,
          publicUrl: r2Result.publicUrl,
          storage: 'r2',
        };
      }
    }

    const localUrl = `/uploads/${safeKey}`;
    await recordMediaAssetMetadata({
      registryFile: r2RegistryFile,
      supabaseClient: createServerSupabaseClient(),
      objectKey: safeKey,
      publicUrl: localUrl,
      mimeType,
      sizeBytes: buffer.length,
      category: options?.category || 'admin',
      uploadedBy: options?.uploadedBy || null,
      source: 'local-fallback',
    });
    return {
      url: localUrl,
      objectKey: safeKey,
      publicUrl: null,
      storage: 'local',
    };
  };

  const missingR2MediaCache = new Map<string, number>();
  const inFlightR2MediaDownloads = new Map<string, Promise<string | null>>();
  const downloadR2MediaDedup = async (rel: string): Promise<string | null> => {
    const safeKey = normalizeSafeR2ObjectKey(rel);
    if (!safeKey) return null;

    const now = Date.now();
    const missingUntil = missingR2MediaCache.get(safeKey);
    if (missingUntil && now < missingUntil) return null;
    if (missingUntil) missingR2MediaCache.delete(safeKey);

    const existingJob = inFlightR2MediaDownloads.get(safeKey);
    if (existingJob) return existingJob;

    if (!getR2Config().configured) {
      return null;
    }

    const job = (async (): Promise<string | null> => {
      try {
        const downloaded = await withTimeout(
          downloadR2ObjectBuffer(safeKey),
          4000,
          `R2 media download timeout (${safeKey})`
        );
        if (downloaded && downloaded.buffer.length > 0) {
          const targetPublic = path.resolve(uploadsDir, safeKey);
          const targetData = path.resolve(dataUploadsDir, safeKey);
          let savedPath: string | null = null;
          if (targetPublic.startsWith(uploadsDir + path.sep)) {
            await fs.mkdir(path.dirname(targetPublic), { recursive: true });
            await fs.writeFile(targetPublic, downloaded.buffer);
            savedPath = targetPublic;
          }
          if (targetData.startsWith(dataUploadsDir + path.sep)) {
            await fs.mkdir(path.dirname(targetData), { recursive: true });
            await fs.writeFile(targetData, downloaded.buffer);
            if (!savedPath) savedPath = targetData;
          }
          return savedPath;
        }
        if (missingR2MediaCache.size >= 1000) {
          const oldestKey = missingR2MediaCache.keys().next().value;
          if (oldestKey) missingR2MediaCache.delete(oldestKey);
        }
        missingR2MediaCache.set(safeKey, Date.now() + 300_000);
        return null;
      } catch {
        return null;
      } finally {
        inFlightR2MediaDownloads.delete(safeKey);
      }
    })();

    inFlightR2MediaDownloads.set(safeKey, job);
    return job;
  };

  const deleteManagedMediaUrls = async (urls: Iterable<string>): Promise<void> => {
    const sb = createServerSupabaseClient();
    const r2Configured = getR2Config().configured;
    for (const rawUrl of urls) {
      const objectKey = extractR2ObjectKeyFromUrl(rawUrl);
      if (!objectKey) continue;
      const unlinkTasks: Promise<unknown>[] = [];
      for (const baseDir of [uploadsDir, dataUploadsDir]) {
        const candidate = path.resolve(baseDir, objectKey);
        if (candidate.startsWith(baseDir + path.sep)) {
          unlinkTasks.push(fs.unlink(candidate).catch(() => {}));
        }
      }
      if (r2Configured) {
        unlinkTasks.push(deleteR2Object(objectKey).catch(() => {}));
      }
      unlinkTasks.push(
        removeMediaAssetMetadata({
          registryFile: r2RegistryFile,
          supabaseClient: sb,
          objectKey,
        }).catch(() => {})
      );
      await Promise.allSettled(unlinkTasks);
    }
  };

  app.use(express.json({ limit: '15mb' }));
  app.use(
    '/assets/aistudio',
    express.static(aistudioAssetsDir, {
      maxAge: '30d',
      setHeaders: (res) => {
        res.setHeader('Cache-Control', 'public, max-age=2592000, stale-while-revalidate=604800');
      },
    })
  );
  app.use(
    '/uploads',
    express.static(uploadsDir, {
      maxAge: '7d',
      setHeaders: (res) => {
        res.setHeader('Cache-Control', 'public, max-age=604800, stale-while-revalidate=2592000');
      },
    })
  );
  app.use(
    '/uploads',
    express.static(dataUploadsDir, {
      maxAge: '7d',
      setHeaders: (res) => {
        res.setHeader('Cache-Control', 'public, max-age=604800, stale-while-revalidate=2592000');
      },
    })
  );
  // Fallback lookup if file matches Cloudflare R2 object storage or a bundled aistudio asset
  app.use('/uploads', async (req: Request, res: Response) => {
    const rel = req.path.replace(/^\/+/, '').replace(/\\/g, '/');
    if (!rel || rel.includes('..')) {
      if (!res.headersSent) res.status(404).type('text/plain; charset=utf-8').send('Not Found');
      return;
    }

    const savedFilePath = await downloadR2MediaDedup(rel);
    if (savedFilePath && !res.headersSent && !res.writableEnded) {
      safeSetHeader(res, 'Cache-Control', 'public, max-age=604800, stale-while-revalidate=2592000');
      safeSetHeader(res, 'Accept-Ranges', 'bytes');
      res.sendFile(savedFilePath, (err) => {
        if (err && !res.headersSent && !res.writableEnded) {
          res.status(404).type('text/plain; charset=utf-8').send('Not Found');
        }
      });
      return;
    }

    if (res.headersSent || res.writableEnded) return;

    for (const rule of ORPHAN_UPLOAD_FALLBACK_ASSETS) {
      if (rule.match.test(rel)) {
        const assetPath = path.resolve(aistudioAssetsDir, rule.target);
        if (assetPath.startsWith(aistudioAssetsDir + path.sep) && existsSync(assetPath)) {
          safeSetHeader(res, 'Cache-Control', 'public, max-age=604800, stale-while-revalidate=2592000');
          res.sendFile(assetPath, (err) => {
            if (err && !res.headersSent && !res.writableEnded) {
              res.status(404).type('text/plain; charset=utf-8').send('Not Found');
            }
          });
          return;
        }
      }
    }
    if (!res.headersSent && !res.writableEnded) {
      res.status(404).type('text/plain; charset=utf-8').send('Not Found');
    }
  });

  // On-demand resized WebP cache endpoint with worker concurrency cap + bounded RAM hot cache
  const mediaCacheDir = path.resolve(dataDir, 'media-cache');
  const srcAssetsImagesDir = path.resolve(__dirname, 'src', 'assets', 'images');
  await fs.mkdir(mediaCacheDir, { recursive: true });
  const inFlightMediaOpt = new Map<string, Promise<string | null>>();
  const MEDIA_OPT_BUCKETS = [160, 480, 800, 1280, 1600] as const;
  const MAX_MEDIA_OPT_WORKERS = 1;
  let activeMediaOptWorkers = 0;
  const mediaOptWaitQueue: Array<() => void> = [];
  const acquireMediaOptSlot = (waitTimeoutMs = 5000): Promise<boolean> => {
    if (activeMediaOptWorkers < MAX_MEDIA_OPT_WORKERS) {
      activeMediaOptWorkers += 1;
      return Promise.resolve(true);
    }
    if (mediaOptWaitQueue.length >= 24) {
      return Promise.resolve(false);
    }
    return new Promise((resolve) => {
      let settled = false;
      const grant = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        activeMediaOptWorkers += 1;
        resolve(true);
      };
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        const idx = mediaOptWaitQueue.indexOf(grant);
        if (idx >= 0) mediaOptWaitQueue.splice(idx, 1);
        resolve(false);
      }, waitTimeoutMs);
      mediaOptWaitQueue.push(grant);
    });
  };
  const releaseMediaOptSlot = () => {
    activeMediaOptWorkers = Math.max(0, activeMediaOptWorkers - 1);
    const next = mediaOptWaitQueue.shift();
    if (next) next();
  };

  const MEDIA_OPT_RAM_MAX_BYTES = 96 * 1024 * 1024;
  const MEDIA_OPT_RAM_MAX_ENTRY_BYTES = 1024 * 1024;
  let mediaOptRamBytes = 0;
  const mediaOptRamCache = new Map<string, { buf: Buffer; etag: string }>();
  const setMediaOptRamCache = (key: string, buf: Buffer, etag: string) => {
    if (buf.length > MEDIA_OPT_RAM_MAX_ENTRY_BYTES) return;
    const existing = mediaOptRamCache.get(key);
    if (existing) {
      mediaOptRamBytes -= existing.buf.length;
      mediaOptRamCache.delete(key);
    }
    while (mediaOptRamBytes + buf.length > MEDIA_OPT_RAM_MAX_BYTES && mediaOptRamCache.size > 0) {
      const oldestKey = mediaOptRamCache.keys().next().value;
      if (!oldestKey) break;
      const oldestVal = mediaOptRamCache.get(oldestKey);
      mediaOptRamCache.delete(oldestKey);
      if (oldestVal) mediaOptRamBytes -= oldestVal.buf.length;
    }
    mediaOptRamCache.set(key, { buf, etag });
    mediaOptRamBytes += buf.length;
  };

  const snapMediaWidth = (rawW: unknown): number => {
    const n = Number(rawW) || 800;
    for (const b of MEDIA_OPT_BUCKETS) {
      if (n <= b) return b;
    }
    return 1600;
  };

  const ensureMediaOptCache = async (
    cleanSrc: string,
    sourcePath: string,
    bucketW: number,
    targetFormat: 'avif' | 'webp' = 'webp'
  ): Promise<{
    cacheKey: string;
    cacheFile: string;
    etag: string;
    contentType: 'image/avif' | 'image/webp';
  } | null> => {
    const stat = await fs.stat(sourcePath);
    let actualFormat: 'avif' | 'webp' = targetFormat;
    const makeCacheKey = (fmt: 'avif' | 'webp') =>
      crypto
        .createHash('sha1')
        .update(`${cleanSrc}:${Math.round(stat.mtimeMs)}:${bucketW}:${fmt}`)
        .digest('hex');

    let cacheKey = makeCacheKey(actualFormat);
    let cacheFile = path.resolve(mediaCacheDir, `${cacheKey}.${actualFormat}`);
    let etag = `"opt-${cacheKey}"`;

    if (!existsSync(cacheFile)) {
      let job = inFlightMediaOpt.get(cacheKey);
      if (!job) {
        job = (async () => {
          const acquired = await acquireMediaOptSlot(5000);
          if (!acquired) return null;
          const tmpFile = `${cacheFile}.${process.pid}.${Date.now()}.tmp.${actualFormat}`;
          try {
            if (!existsSync(cacheFile)) {
              const sharpFn = await getSharpFactory();
              let convertedWithSharp = false;
              if (sharpFn) {
                try {
                  const pipeline = sharpFn(sourcePath)
                    .rotate()
                    .resize({ width: bucketW, withoutEnlargement: true });
                  if (actualFormat === 'avif') {
                    await withTimeout(
                      pipeline.avif({ quality: 55, effort: 2 }).toFile(tmpFile),
                      10000,
                      'Sharp AVIF optimization timeout'
                    );
                  } else {
                    await withTimeout(
                      pipeline.webp({ quality: 80, effort: 2 }).toFile(tmpFile),
                      8000,
                      'Sharp optimization timeout'
                    );
                  }
                  convertedWithSharp = true;
                } catch {
                  convertedWithSharp = false;
                  await fs.unlink(tmpFile).catch(() => {});
                }
              }
              if (!convertedWithSharp) {
                if (actualFormat === 'avif') {
                  return null;
                }
                await execFileAsync(
                  'convert',
                  [
                    sourcePath,
                    '-auto-orient',
                    '-resize',
                    `${bucketW}x>`,
                    '-strip',
                    '-quality',
                    '82',
                    '-define',
                    'webp:method=3',
                    tmpFile,
                  ],
                  { timeout: 8000 }
                );
              }
              await fs.rename(tmpFile, cacheFile);
            }
            return cacheFile;
          } catch {
            await fs.unlink(tmpFile).catch(() => {});
            return null;
          } finally {
            releaseMediaOptSlot();
            inFlightMediaOpt.delete(cacheKey);
          }
        })();
        inFlightMediaOpt.set(cacheKey, job);
      }
      const produced = await job;
      if (!produced && actualFormat === 'avif') {
        return ensureMediaOptCache(cleanSrc, sourcePath, bucketW, 'webp');
      }
    }

    if (!existsSync(cacheFile)) {
      if (actualFormat === 'avif') {
        return ensureMediaOptCache(cleanSrc, sourcePath, bucketW, 'webp');
      }
      return null;
    }

    return {
      cacheKey,
      cacheFile,
      etag,
      contentType: actualFormat === 'avif' ? 'image/avif' : 'image/webp',
    };
  };

  // Gentle delayed background warm-up ONLY for tiny essential brand marks & 160px avatars (never blocks boot)
  const warmCoreMediaOptCache = async () => {
    const coreTargets: Array<{ file: string; width: number }> = [
      { file: 'PRIZEFORDICEBKnoBG_f582355f.png', width: 160 },
      { file: 'PRIZEFORDICEWTnoBG_29681887.png', width: 160 },
      { file: 'DICEPURPLE_1fa45834.png', width: 160 },
      { file: 'ALEX_47ed7159.png', width: 160 },
      { file: 'APO_7ea5e976.png', width: 160 },
      { file: 'CHEESE_78fd5ea5.png', width: 160 },
      { file: 'FRAME_77d21d59.png', width: 160 },
      { file: 'JAY_e5dcc726.png', width: 160 },
      { file: 'JISANG_a066692e.png', width: 160 },
      { file: 'MADDOC_1dfb81b7.png', width: 160 },
      { file: 'MIN_6a8944f1.png', width: 160 },
      { file: 'OBO_0e1036c2.png', width: 160 },
      { file: 'OTTO_b37eaa80.png', width: 160 },
    ];
    const sharpAvailable = await getSharpFactory();
    if (!sharpAvailable) return;
    for (const item of coreTargets) {
      const cleanSrc = `/assets/aistudio/${item.file}`;
      const absPath = path.resolve(aistudioAssetsDir, item.file);
      if (absPath.startsWith(aistudioAssetsDir + path.sep) && existsSync(absPath)) {
        try {
          const resCache = await ensureMediaOptCache(cleanSrc, absPath, item.width, 'webp');
          if (resCache && mediaOptRamBytes < MEDIA_OPT_RAM_MAX_BYTES * 0.45) {
            const buf = await fs.readFile(resCache.cacheFile).catch(() => null);
            if (buf) setMediaOptRamCache(resCache.cacheKey, buf, resCache.etag);
          }
        } catch {
          // Ignore non-critical warm-up failures
        }
      }
      await new Promise((r) => setTimeout(r, 150));
    }
  };
  setTimeout(() => {
    void warmCoreMediaOptCache();
  }, 15_000).unref();

  app.get('/api/media/opt', async (req: Request, res: Response) => {
    const rawSrc = typeof req.query.src === 'string' ? req.query.src.trim() : '';
    if (!rawSrc || rawSrc.includes('..') || rawSrc.includes('\0')) {
      res.status(400).send('Invalid media path');
      return;
    }
    const cleanSrc = rawSrc.split('?')[0].split('#')[0];
    const bucketW = snapMediaWidth(req.query.w);
    const acceptHeader = String(req.headers.accept || '').toLowerCase();
    const rawFmt = typeof req.query.fmt === 'string' ? req.query.fmt.trim().toLowerCase() : '';
    const targetFormat: 'avif' | 'webp' =
      rawFmt === 'webp'
        ? 'webp'
        : rawFmt === 'avif' || acceptHeader.includes('image/avif')
          ? 'avif'
          : 'webp';

    let candidatePaths: string[] = [];
    let r2ObjectKey: string | null = null;
    if (cleanSrc.startsWith('/assets/aistudio/')) {
      const rel = cleanSrc.slice('/assets/aistudio/'.length);
      const resolved = path.resolve(aistudioAssetsDir, rel);
      if (resolved.startsWith(aistudioAssetsDir + path.sep)) candidatePaths = [resolved];
    } else if (cleanSrc.startsWith('/uploads/')) {
      const rel = cleanSrc.slice('/uploads/'.length);
      r2ObjectKey = normalizeSafeR2ObjectKey(rel);
      const r1 = path.resolve(uploadsDir, rel);
      const r2 = path.resolve(dataUploadsDir, rel);
      if (r1.startsWith(uploadsDir + path.sep)) candidatePaths.push(r1);
      if (r2.startsWith(dataUploadsDir + path.sep)) candidatePaths.push(r2);
    } else if (cleanSrc.startsWith('/src/assets/images/')) {
      const rel = cleanSrc.slice('/src/assets/images/'.length);
      const resolved = path.resolve(srcAssetsImagesDir, rel);
      if (resolved.startsWith(srcAssetsImagesDir + path.sep)) candidatePaths = [resolved];
    } else {
      r2ObjectKey = extractR2ObjectKeyFromUrl(cleanSrc);
      if (r2ObjectKey) {
        const r1 = path.resolve(uploadsDir, r2ObjectKey);
        const r2 = path.resolve(dataUploadsDir, r2ObjectKey);
        if (r1.startsWith(uploadsDir + path.sep)) candidatePaths.push(r1);
        if (r2.startsWith(dataUploadsDir + path.sep)) candidatePaths.push(r2);
      }
    }

    let sourcePath = candidatePaths.find((p) => existsSync(p));
    if (!sourcePath && r2ObjectKey) {
      const downloaded = await downloadR2MediaDedup(r2ObjectKey);
      if (downloaded) {
        sourcePath = downloaded;
      }
      if (!sourcePath) {
        for (const rule of ORPHAN_UPLOAD_FALLBACK_ASSETS) {
          if (rule.match.test(r2ObjectKey)) {
            const assetPath = path.resolve(aistudioAssetsDir, rule.target);
            if (assetPath.startsWith(aistudioAssetsDir + path.sep) && existsSync(assetPath)) {
              sourcePath = assetPath;
              break;
            }
          }
        }
      }
    }
    if (!sourcePath) {
      res.status(404).send('Not Found');
      return;
    }

    const ext = path.extname(sourcePath).toLowerCase();
    if (!['.png', '.jpg', '.jpeg', '.webp', '.avif'].includes(ext)) {
      safeSetHeader(res, 'Cache-Control', 'public, max-age=2592000, stale-while-revalidate=604800');
      res.sendFile(sourcePath);
      return;
    }

    try {
      const optEntry = await ensureMediaOptCache(cleanSrc, sourcePath, bucketW, targetFormat);
      if (optEntry) {
        const { cacheKey, cacheFile, etag, contentType } = optEntry;
        safeSetHeader(res, 'Cache-Control', 'public, max-age=31536000, immutable');
        safeSetHeader(res, 'Vary', 'Accept, Accept-Encoding');
        safeSetHeader(res, 'ETag', etag);

        if (
          matchesIfNoneMatch(
            typeof req.headers['if-none-match'] === 'string'
              ? req.headers['if-none-match']
              : undefined,
            etag
          )
        ) {
          res.status(304).end();
          return;
        }

        const ramHit = mediaOptRamCache.get(cacheKey);
        if (ramHit) {
          mediaOptRamCache.delete(cacheKey);
          mediaOptRamCache.set(cacheKey, ramHit);
          res.type(contentType).send(ramHit.buf);
          return;
        }

        const fileStat = await fs.stat(cacheFile).catch(() => null);
        if (fileStat && fileStat.size <= MEDIA_OPT_RAM_MAX_ENTRY_BYTES) {
          const buf = await fs.readFile(cacheFile).catch(() => null);
          if (buf) {
            setMediaOptRamCache(cacheKey, buf, etag);
            res.type(contentType).send(buf);
            return;
          }
        }
        res.type(contentType);
        res.sendFile(cacheFile);
        return;
      }
    } catch {
      // Fallback to direct source file below
    }

    safeSetHeader(res, 'Cache-Control', 'public, max-age=604800, stale-while-revalidate=86400');
    res.sendFile(sourcePath);
  });

  // Server health check for Render / Hostinger uptime monitors
  app.get('/api/health', (_req: Request, res: Response) => {
    const sbConfig = getSupabaseConfig();
    const r2Cfg = getR2Config();
    res.json({
      ok: true,
      timestamp: Date.now(),
      uptimeSec: Math.round(process.uptime()),
      cloudSyncConfigured: sbConfig.hasServerConfig && sbConfig.usesServiceRole,
      r2StorageConfigured: r2Cfg.configured,
      relayConfigured: Boolean(
        (process.env.REMOTE_CMS_SYNC_URL || '').trim() && (process.env.CMS_SYNC_SECRET || '').trim()
      ),
    });
  });

  // Public lightweight CMS version check (RAM-cached + stampede-protected for concurrent visitor spikes)
  app.get('/api/cms/version', async (req: Request, res: Response) => {
    try {
      const now = Date.now();
      if (!cmsVersionResponseCache || now - cmsVersionResponseCache.builtAt > CLOUD_CACHE_TTL_MS) {
        if (!inFlightCmsVersionBuild) {
          inFlightCmsVersionBuild = (async () => {
            const state = await readCmsStateFile(cmsStateFile);
            const built = await buildSerializedPayload({
              ok: true,
              _updatedAt: state._updatedAt ?? 0,
              _meta: state._meta ?? {},
            });
            cmsVersionResponseCache = built;
            return built;
          })().finally(() => {
            inFlightCmsVersionBuild = null;
          });
        }
        cmsVersionResponseCache = await inFlightCmsVersionBuild;
      }
      safeSetHeader(res, 'Cache-Control', 'no-cache');
      sendCachedBufferResponse(req, res, cmsVersionResponseCache);
    } catch {
      if (!res.headersSent) res.status(500).json({ error: 'VERSION_CHECK_FAILED' });
    }
  });

  // Real-time Server-Sent Events stream with connection cap for peak-traffic resilience
  app.get('/api/cms/stream', (req: Request, res: Response) => {
    if (cmsSseClients.size >= MAX_SSE_CLIENTS) {
      res.status(503).json({ error: 'STREAM_CAPACITY_REACHED' });
      return;
    }
    req.socket?.setTimeout(0);
    req.socket?.setNoDelay(true);
    safeSetHeader(res, 'Content-Type', 'text/event-stream');
    safeSetHeader(res, 'Cache-Control', 'no-cache, no-transform');
    safeSetHeader(res, 'Connection', 'keep-alive');
    safeSetHeader(res, 'X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    cmsSseClients.add(res);
    try {
      res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, at: Date.now() })}\n\n`);
    } catch {
      cmsSseClients.delete(res);
      return;
    }

    const cleanup = () => {
      clearInterval(heartbeat);
      cmsSseClients.delete(res);
    };

    const heartbeat = setInterval(() => {
      try {
        if (res.writableEnded || res.destroyed) {
          cleanup();
          return;
        }
        res.write(': ping\n\n');
      } catch {
        cleanup();
      }
    }, 25_000);

    req.on('close', cleanup);
    req.on('aborted', cleanup);
    res.on('close', cleanup);
    res.on('error', cleanup);
  });

  // Bidirectional Cross-Platform Sync Relay endpoint (Google AI Studio <-> Render <-> Hostinger)
  app.post('/api/cms/relay', async (req: Request, res: Response) => {
    try {
      const configuredSecret = (process.env.CMS_SYNC_SECRET || '').trim();
      if (!configuredSecret) {
        res.status(503).json({ error: 'RELAY_NOT_CONFIGURED' });
        return;
      }
      const provided = String(req.headers['x-pfd-sync-secret'] || '').trim();
      const expectedBuf = Buffer.from(configuredSecret, 'utf8');
      const providedBuf = Buffer.from(provided, 'utf8');
      const isSecretValid =
        expectedBuf.length > 0 &&
        providedBuf.length === expectedBuf.length &&
        crypto.timingSafeEqual(expectedBuf, providedBuf);
      if (!isSecretValid) {
        res.status(403).json({ error: 'FORBIDDEN_RELAY' });
        return;
      }

      const incoming = req.body as Record<string, unknown>;
      if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) {
        res.status(400).json({ error: 'INVALID_RELAY_PAYLOAD' });
        return;
      }

      const updatedCount = await withFileLock(cmsStateFile, async () => {
        const current = await readCmsStateFile(cmsStateFile, { bypassCache: true });
        const currentMeta =
          current._meta && typeof current._meta === 'object' && !Array.isArray(current._meta)
            ? { ...(current._meta as Record<string, number>) }
            : {};
        const incomingMeta =
          incoming._meta && typeof incoming._meta === 'object' && !Array.isArray(incoming._meta)
            ? (incoming._meta as Record<string, number>)
            : {};

        const nextState: Record<string, unknown> = { ...current };
        let count = 0;

        for (const key of ALLOWED_CMS_KEYS) {
          if (!(key in incoming)) continue;
          const inTs = typeof incomingMeta[key] === 'number' ? incomingMeta[key] : Number(incoming._updatedAt || 0);
          const curTs = typeof currentMeta[key] === 'number' ? currentMeta[key] : 0;
          if (inTs >= curTs) {
            nextState[key] = incoming[key];
            currentMeta[key] = inTs || Date.now();
            count += 1;
          }
        }

        if (count > 0) {
          nextState._meta = currentMeta;
          nextState._updatedAt = Math.max(
            Number(incoming._updatedAt || 0),
            Number(current._updatedAt || 0),
            Date.now()
          );
          await writeJsonAtomic(cmsStateFile, nextState, { skipRelay: true });
          if (Array.isArray(nextState.fanGalleryItems)) {
            await writeJsonAtomic(fanGalleryBackupFile, nextState.fanGalleryItems, { skipRelay: true });
          }
        }
        return count;
      });

      res.json({ ok: true, updatedCount });
    } catch {
      res.status(500).json({ error: 'RELAY_FAILED' });
    }
  });

  // Public CMS read endpoint with pre-serialized Brotli/Gzip RAM cache, ETag, lite mode & stampede protection
  const buildCmsPayload = async (options: {
    bypassCache: boolean;
    lite: boolean;
  }): Promise<SerializedPayloadCache> => {
    const [state, backupFanItems, commentsMap] = await Promise.all([
      readCmsStateFile(cmsStateFile, { bypassCache: options.bypassCache }),
      readFanGalleryBackup(fanGalleryBackupFile, { bypassCache: options.bypassCache }),
      readGalleryCommentsMap({ bypassCache: options.bypassCache }),
    ]);
    const combinedFan = mergeFanGalleryArrays(state.fanGalleryItems, backupFanItems);
    const enrichedFan = enrichGalleryItemsWithMetrics(combinedFan, state, commentsMap);
    if (options.lite) {
      const liteState: Record<string, unknown> = { ...state, fanGalleryItems: enrichedFan };
      delete liteState.cmsTranslations;
      return buildSerializedPayload(liteState);
    }
    state.fanGalleryItems = enrichedFan;
    return buildSerializedPayload(state);
  };

  app.get('/api/cms/translations', async (req: Request, res: Response) => {
    try {
      const bypassCache = req.query.fresh === '1';
      if (
        !bypassCache &&
        cmsTranslationsResponseCache &&
        Date.now() - cmsTranslationsResponseCache.builtAt < CLOUD_CACHE_TTL_MS
      ) {
        safeSetHeader(res, 'Cache-Control', 'no-cache');
        sendCachedBufferResponse(req, res, cmsTranslationsResponseCache);
        return;
      }

      const buildTranslations = async (): Promise<SerializedPayloadCache> => {
        const state = await readCmsStateFile(cmsStateFile, { bypassCache });
        return buildSerializedPayload({
          ok: true,
          _updatedAt: state._updatedAt ?? 0,
          _meta: state._meta ?? {},
          cmsTranslations:
            state.cmsTranslations && typeof state.cmsTranslations === 'object'
              ? state.cmsTranslations
              : {},
        });
      };

      let payload: SerializedPayloadCache;
      if (!bypassCache) {
        if (!inFlightCmsTranslationsBuild) {
          inFlightCmsTranslationsBuild = buildTranslations()
            .then((built) => {
              cmsTranslationsResponseCache = built;
              return built;
            })
            .finally(() => {
              inFlightCmsTranslationsBuild = null;
            });
        }
        payload = await inFlightCmsTranslationsBuild;
      } else {
        payload = await buildTranslations();
      }
      safeSetHeader(res, 'Cache-Control', bypassCache ? 'no-store' : 'no-cache');
      sendCachedBufferResponse(req, res, payload);
    } catch {
      if (!res.headersSent) res.status(500).json({ error: 'CMS_TRANSLATIONS_FAILED' });
    }
  });

  app.get('/api/cms', async (req: Request, res: Response) => {
    try {
      const bypassCache = req.query.fresh === '1';
      const isLite = req.query.lite === '1';

      if (isLite) {
        if (
          !bypassCache &&
          cmsLiteResponseCache &&
          Date.now() - cmsLiteResponseCache.builtAt < CLOUD_CACHE_TTL_MS
        ) {
          safeSetHeader(res, 'Cache-Control', 'no-cache');
          sendCachedBufferResponse(req, res, cmsLiteResponseCache);
          return;
        }
        let payload: SerializedPayloadCache;
        if (!bypassCache) {
          if (!inFlightCmsLiteBuild) {
            inFlightCmsLiteBuild = buildCmsPayload({ bypassCache: false, lite: true })
              .then((built) => {
                cmsLiteResponseCache = built;
                return built;
              })
              .finally(() => {
                inFlightCmsLiteBuild = null;
              });
          }
          payload = await inFlightCmsLiteBuild;
        } else {
          payload = await buildCmsPayload({ bypassCache: true, lite: true });
        }
        safeSetHeader(res, 'Cache-Control', bypassCache ? 'no-store' : 'no-cache');
        sendCachedBufferResponse(req, res, payload);
        return;
      }

      if (!bypassCache && cmsResponseCache && Date.now() - cmsResponseCache.builtAt < CLOUD_CACHE_TTL_MS) {
        safeSetHeader(res, 'Cache-Control', 'no-cache');
        sendCachedBufferResponse(req, res, cmsResponseCache);
        return;
      }

      let payload: SerializedPayloadCache;
      if (!bypassCache) {
        if (!inFlightCmsBuild) {
          inFlightCmsBuild = buildCmsPayload({ bypassCache: false, lite: false })
            .then((built) => {
              cmsResponseCache = built;
              return built;
            })
            .finally(() => {
              inFlightCmsBuild = null;
            });
        }
        payload = await inFlightCmsBuild;
      } else {
        payload = await buildCmsPayload({ bypassCache: true, lite: false });
      }
      safeSetHeader(res, 'Cache-Control', bypassCache ? 'no-store' : 'no-cache');
      sendCachedBufferResponse(req, res, payload);
    } catch {
      if (!res.headersSent) res.status(500).json({ error: 'CMS_READ_FAILED' });
    }
  });

  // Public Community Gallery read endpoint with Brotli/Gzip RAM cache & stampede protection
  app.get('/api/gallery/items', async (req: Request, res: Response) => {
    if (!FEATURE_FLAGS.galleryEnabled) {
      safeSetHeader(res, 'Cache-Control', 'no-store');
      res.json({ ok: true, items: [], disabled: true });
      return;
    }
    try {
      const bypassCache = req.query.fresh === '1';
      if (!bypassCache && galleryResponseCache && Date.now() - galleryResponseCache.builtAt < CLOUD_CACHE_TTL_MS) {
        safeSetHeader(res, 'Cache-Control', 'no-cache');
        sendCachedBufferResponse(req, res, galleryResponseCache);
        return;
      }

      const buildPayload = async (): Promise<SerializedPayloadCache> => {
        const [state, backupFanItems, commentsMap] = await Promise.all([
          readCmsStateFile(cmsStateFile, { bypassCache }),
          readFanGalleryBackup(fanGalleryBackupFile, { bypassCache }),
          readGalleryCommentsMap({ bypassCache }),
        ]);
        const mergedItems = mergeFanGalleryArrays(state.fanGalleryItems, backupFanItems);
        const items = enrichGalleryItemsWithMetrics(mergedItems, state, commentsMap);
        return buildSerializedPayload({ ok: true, items });
      };

      let payload: SerializedPayloadCache;
      if (!bypassCache) {
        if (!inFlightGalleryBuild) {
          inFlightGalleryBuild = buildPayload()
            .then((built) => {
              galleryResponseCache = built;
              return built;
            })
            .finally(() => {
              inFlightGalleryBuild = null;
            });
        }
        payload = await inFlightGalleryBuild;
      } else {
        payload = await buildPayload();
      }
      safeSetHeader(res, 'Cache-Control', bypassCache ? 'no-store' : 'no-cache');
      sendCachedBufferResponse(req, res, payload);
    } catch {
      if (!res.headersSent) res.status(500).json({ error: 'GALLERY_READ_FAILED', items: [] });
    }
  });

  // Serialized lock + RAM cache preventing concurrent multi-language writes from overwriting each other
  let translationCacheMem: Record<string, Record<string, string>> | null = null;
  let translationCacheWriteQueue: Promise<unknown> = Promise.resolve();
  const getTranslationCacheSnapshot = async (): Promise<Record<string, Record<string, string>>> => {
    if (translationCacheMem) return translationCacheMem;
    const raw = await readCloudBackedJson<Record<string, Record<string, string>>>(
      translationCacheFile,
      {}
    );
    const sanitized: Record<string, Record<string, string>> = {};
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      for (const [langKey, entries] of Object.entries(raw)) {
        if (!SUPPORTED_TRANSLATE_LANGS.has(langKey) || !entries || typeof entries !== 'object') continue;
        const cleanLang: Record<string, string> = {};
        for (const [k, v] of Object.entries(entries)) {
          if (typeof v === 'string') {
            const decoded = decodeBasicHtmlEntitiesServer(v).trim();
            if (decoded && !isUntranslatedIdentity(k, decoded, langKey)) {
              cleanLang[k] = decoded;
            }
          }
        }
        sanitized[langKey] = cleanLang;
      }
    }
    translationCacheMem = sanitized;
    return sanitized;
  };

  const persistTranslationCacheDelta = (
    targetLang: string,
    delta: Record<string, string>
  ): void => {
    const entriesDelta = Object.entries(delta);
    if (entriesDelta.length === 0) return;
    translationCacheWriteQueue = translationCacheWriteQueue
      .then(async () => {
        const snapshot = await getTranslationCacheSnapshot();
        const mergedLang: Record<string, string> = {
          ...(snapshot[targetLang] ?? {}),
        };
        for (const [k, v] of entriesDelta) {
          if (typeof v === 'string') {
            const decoded = decodeBasicHtmlEntitiesServer(v).trim();
            if (decoded && !isUntranslatedIdentity(k, decoded, targetLang)) {
              mergedLang[k] = decoded;
            }
          }
        }
        const entries = Object.entries(mergedLang);
        const trimmedLang =
          entries.length > 2500
            ? Object.fromEntries(entries.slice(entries.length - 2500))
            : mergedLang;
        snapshot[targetLang] = trimmedLang;
        await writeJsonAtomic(translationCacheFile, snapshot).catch(() => {});
      })
      .catch(() => {});
  };

  // Automatic Multi-Language Translation Endpoint (Instant Phrasebook + Gemini + MyMemory + GTX fallback)
  app.post('/api/translate', async (req: Request, res: Response) => {
    try {
      const clientIp = req.ip || 'unknown';
      if (!checkFanUploadRateLimit(`translate:${clientIp}`, 180, 5 * 60 * 1000)) {
        res.status(429).json({ error: 'RATE_LIMITED', translations: {}, untranslated: [] });
        return;
      }

      const body = req.body as { targetLang?: unknown; texts?: unknown };
      const targetLang = typeof body?.targetLang === 'string' ? body.targetLang.trim().toLowerCase() : '';
      const langName = SUPPORTED_TRANSLATE_LANGS.get(targetLang);
      if (!langName || targetLang === 'th') {
        res.status(400).json({ error: 'UNSUPPORTED_LANGUAGE', translations: {} });
        return;
      }

      const rawTexts = Array.isArray(body?.texts)
        ? body.texts
            .filter((t): t is string => typeof t === 'string')
            .map((t) => t.trim())
            .filter((t) => t.length >= 2 && t.length <= 1200)
        : [];
      const uniqueTexts = Array.from(new Set(rawTexts)).slice(0, 40);
      if (uniqueTexts.length === 0) {
        res.json({ ok: true, targetLang, translations: {}, untranslated: [] });
        return;
      }

      const diskCache = await getTranslationCacheSnapshot();
      const langCache = diskCache[targetLang] ?? {};

      const translations: Record<string, string> = {};
      const missing: string[] = [];
      for (const text of uniqueTexts) {
        const instant = lookupUiTranslation(text, targetLang);
        if (instant && !isUntranslatedIdentity(text, instant, targetLang)) {
          translations[text] = instant;
          continue;
        }
        const cached = langCache[text];
        if (typeof cached === 'string' && !isUntranslatedIdentity(text, cached, targetLang)) {
          translations[text] = cached;
          continue;
        }
        const detectedSrc = detectTextSourceLangServer(text);
        if (detectedSrc === targetLang && !hasThaiScriptServer(text)) {
          translations[text] = text;
          continue;
        }
        missing.push(text);
      }

      const newEntries: Record<string, string> = {};
      const apiKey = (process.env.GEMINI_API_KEY || '').trim();
      const availableGeminiModels = getAvailableGeminiModels();
      if (missing.length > 0 && apiKey && availableGeminiModels.length > 0) {
        const ai = getGeminiClient(apiKey);
        const GEMINI_BATCH = 25;
        for (let offset = 0; offset < missing.length; offset += GEMINI_BATCH) {
          const chunk = missing.slice(offset, offset + GEMINI_BATCH);
          const payloadPrompt =
            `Translate the following UI/editorial strings accurately and naturally into ${langName}, keeping the exact original tone, meaning, and formatting as closely as possible.\n` +
            `STRICT GLOSSARY RULES (NEVER translate or alter these terms/symbols):\n` +
            `- Keep brand/group/member names verbatim: PRIZE FOR DICE, PRIZE, DICE, DICERED, DICEBLUE, SONRAY MUSIC, TADA Entertainment, TADA Labels, DICE.SONRAY, DICETUBE, DOCUMENTARY OF DICE, MIN, ALEX, JAY, APO, JISANG, OBO, CHEESE, MADDOC, OTTO, FRAME.\n` +
            `- Keep all @handles, #hashtags, URLs, emails, and numbers intact.\n` +
            `Input JSON array:\n${JSON.stringify(chunk.map((text, index) => ({ index, text })))}`;

          for (const modelName of availableGeminiModels) {
            try {
              const response = await withTimeout(
                ai.models.generateContent({
                  model: modelName,
                  contents: [{ role: 'user', parts: [{ text: payloadPrompt }] }],
                  config: {
                    thinkingConfig: {
                      thinkingLevel:
                        modelName === 'gemini-3.1-flash-lite'
                          ? ThinkingLevel.MINIMAL
                          : ThinkingLevel.LOW,
                    },
                    responseMimeType: 'application/json',
                    responseSchema: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          index: { type: Type.INTEGER },
                          translated: { type: Type.STRING },
                        },
                        required: ['index', 'translated'],
                      },
                    },
                  },
                }),
                10_000,
                'Gemini translate timeout'
              );

              const rawJson = (response.text || '[]')
                .trim()
                .replace(/^```(?:json)?\s*/i, '')
                .replace(/\s*```$/i, '');
              const parsed = JSON.parse(rawJson) as Array<{
                index?: number;
                translated?: string;
              }>;
              if (Array.isArray(parsed)) {
                for (const entry of parsed) {
                  if (
                    typeof entry?.index === 'number' &&
                    entry.index >= 0 &&
                    entry.index < chunk.length &&
                    typeof entry.translated === 'string'
                  ) {
                    const orig = chunk[entry.index];
                    const tr = decodeBasicHtmlEntitiesServer(entry.translated).trim();
                    if (tr && !isUntranslatedIdentity(orig, tr, targetLang)) {
                      translations[orig] = tr;
                      newEntries[orig] = tr;
                    }
                  }
                }
              }
              break;
            } catch (err) {
              noteGeminiModelCooldown(modelName, err);
              if (!isGeminiQuotaError(err)) {
                // Try next model on model/timeout error as well
                continue;
              }
            }
          }
        }
      }

      // Server-side MyMemory fallback (works reliably from cloud server IPs across all 8 languages)
      const stillMissingForMyMemory = missing.filter((t) => !translations[t]);
      if (stillMissingForMyMemory.length > 0 && Date.now() >= serverMyMemoryCooldownUntilMs) {
        const mmTarget = targetLang === 'zh' ? 'zh-CN' : targetLang;
        const mmSlice = stillMissingForMyMemory.slice(0, 24);
        const MM_CONCURRENCY = 5;
        let mmCursor = 0;
        let mmRateLimited = false;
        const mmWorker = async () => {
          while (mmCursor < mmSlice.length && !mmRateLimited) {
            const idx = mmCursor;
            mmCursor += 1;
            const text = mmSlice[idx];
            if (!text || text.length > 500) continue;
            const srcLang = detectTextSourceLangServer(text);
            const mmSource = srcLang === 'zh' ? 'zh-CN' : srcLang;
            if (mmSource === mmTarget) continue;
            try {
              const mmUrl = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
                text
              )}&langpair=${encodeURIComponent(`${mmSource}|${mmTarget}`)}`;
              const resp = await fetch(mmUrl, {
                signal: AbortSignal.timeout(4500),
                headers: { Accept: 'application/json' },
              });
              if (resp.status === 429) {
                mmRateLimited = true;
                serverMyMemoryCooldownUntilMs = Date.now() + 60_000;
                break;
              }
              if (!resp.ok) continue;
              const json = (await resp.json()) as {
                responseStatus?: number;
                responseData?: { translatedText?: string };
              };
              const candidate =
                typeof json?.responseData?.translatedText === 'string'
                  ? decodeBasicHtmlEntitiesServer(json.responseData.translatedText).trim()
                  : '';
              if (/MYMEMORY WARNING|QUERY LENGTH LIMIT|PLEASE SELECT TWO DISTINCT/i.test(candidate)) {
                if (/MYMEMORY WARNING|QUERY LENGTH LIMIT/i.test(candidate)) {
                  mmRateLimited = true;
                  serverMyMemoryCooldownUntilMs = Date.now() + 5 * 60_000;
                  break;
                }
                continue;
              }
              if (
                json?.responseStatus === 200 &&
                candidate &&
                !isUntranslatedIdentity(text, candidate, targetLang)
              ) {
                translations[text] = candidate;
                newEntries[text] = candidate;
              }
            } catch {
              // Fall through gracefully
            }
          }
        };
        await Promise.all(
          Array.from({ length: Math.min(MM_CONCURRENCY, mmSlice.length) }, () => mmWorker())
        );
      }

      // Tertiary server-side GTX fallback for remaining untranslated items when not rate-limited
      const stillMissingForServer = missing.filter((t) => !translations[t]);
      if (stillMissingForServer.length > 0 && Date.now() >= serverGtxCooldownUntilMs) {
        const gtxTarget = targetLang === 'zh' ? 'zh-CN' : targetLang;
        for (const text of stillMissingForServer.slice(0, 12)) {
          try {
            const gtxUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(
              gtxTarget
            )}&dt=t&q=${encodeURIComponent(text)}`;
            const resp = await fetch(gtxUrl, { signal: AbortSignal.timeout(3000) });
            if (resp.status === 429) {
              serverGtxCooldownUntilMs = Date.now() + 5 * 60_000;
              break;
            }
            if (!resp.ok) continue;
            const json = (await resp.json()) as unknown;
            if (Array.isArray(json) && Array.isArray(json[0])) {
              const tr = decodeBasicHtmlEntitiesServer(
                (json[0] as unknown[])
                  .map((part) => (Array.isArray(part) && typeof part[0] === 'string' ? part[0] : ''))
                  .join('')
              ).trim();
              if (tr && !isUntranslatedIdentity(text, tr, targetLang)) {
                translations[text] = tr;
                newEntries[text] = tr;
              }
            }
          } catch {
            // Continue cleanly; client browser GTX fallback handles any remainder
          }
        }
      }

      persistTranslationCacheDelta(targetLang, newEntries);

      const untranslated = missing.filter((t) => !translations[t]);
      res.json({ ok: true, targetLang, translations, untranslated });
    } catch {
      res.status(500).json({ error: 'TRANSLATE_FAILED', translations: {}, untranslated: [] });
    }
  });

  // Member Auth: Register (Email & Password + Auto Recovery Key)
  app.post('/api/member-auth/register', async (req: Request, res: Response) => {
    try {
      const clientIp = req.ip || 'unknown';
      if (!checkFanUploadRateLimit(`register:${clientIp}`, 12, 15 * 60 * 1000)) {
        res.status(429).json({
          error: 'RATE_LIMITED',
          message: 'สมัครสมาชิกบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่อีกครั้ง',
        });
        return;
      }

      const body = req.body as Record<string, unknown>;
      const displayName = sanitizeFanText(body?.displayName, 40);
      const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
      const password = typeof body?.password === 'string' ? body.password : '';

      if (displayName.length < 2) {
        res.status(400).json({
          error: 'INVALID_DISPLAY_NAME',
          message: 'กรุณากรอกชื่อแสดงผล (พี่ไพรซ์) อย่างน้อย 2 ตัวอักษร',
        });
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({
          error: 'INVALID_EMAIL',
          message: 'รูปแบบอีเมลไม่ถูกต้อง',
        });
        return;
      }
      if (password.length < 8 || password.length > 128) {
        res.status(400).json({
          error: 'WEAK_PASSWORD',
          message: 'รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร',
        });
        return;
      }

      const spamHit = detectTextSpamOrAdultKeyword(displayName);
      if (spamHit) {
        res.status(400).json({ error: 'INVALID_DISPLAY_NAME', message: spamHit });
        return;
      }

      const { hash: passwordHash, salt } = await hashSecretValue(password);
      const recoveryKey = generateRecoveryCode();
      const { hash: recoveryHash, salt: recoverySalt } = await hashSecretValue(recoveryKey);
      const now = Date.now();
      const created: StoredFanMember = {
        id: `mem-user-${now}-${crypto.randomBytes(4).toString('hex')}`,
        displayName,
        email,
        provider: 'email',
        passwordHash,
        salt,
        recoveryHash,
        recoverySalt,
        createdAt: now,
      };

      const registered = await withFileLock(fanMembersFile, async () => {
        const members = await readFanMembersFile(fanMembersFile, { bypassCache: true });
        if (members.some((m) => m.email === email)) {
          return false;
        }
        await writeJsonAtomic(fanMembersFile, [...members, created]);
        return true;
      });
      if (!registered) {
        res.status(409).json({
          error: 'EMAIL_EXISTS',
          message: 'อีเมลนี้ถูกสมัครสมาชิกแล้ว กรุณาเข้าสู่ระบบ',
        });
        return;
      }

      const publicUser = toPublicMemberUser(created);
      const token = signMemberToken(publicUser);
      setMemberSessionCookie(req, res, token);
      res.status(201).json({ ok: true, token, user: publicUser, recoveryKey });
    } catch {
      res.status(500).json({
        error: 'REGISTER_FAILED',
        message: 'ไม่สามารถสมัครสมาชิกได้ กรุณาลองใหม่อีกครั้ง',
      });
    }
  });

  // Member Auth: Login (Email & Password)
  app.post('/api/member-auth/login', async (req: Request, res: Response) => {
    try {
      const clientIp = req.ip || 'unknown';
      if (!checkFanUploadRateLimit(`login:${clientIp}`, 20, 15 * 60 * 1000)) {
        res.status(429).json({
          error: 'RATE_LIMITED',
          message: 'พยายามเข้าสู่ระบบบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่',
        });
        return;
      }

      const body = req.body as Record<string, unknown>;
      const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
      const password = typeof body?.password === 'string' ? body.password : '';

      const members = await readFanMembersFile(fanMembersFile);
      const found = members.find((m) => m.email === email);
      if (!found) {
        res.status(401).json({
          error: 'INVALID_CREDENTIALS',
          message: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง',
        });
        return;
      }

      if (!found.passwordHash || !found.salt) {
        res.status(401).json({
          error: 'SOCIAL_ONLY_ACCOUNT',
          message: `บัญชีนี้ลงทะเบียนผ่าน ${found.provider === 'x' ? 'X' : 'Google'} กรุณากดเข้าสู่ระบบด้วยปุ่ม ${found.provider === 'x' ? 'X' : 'Google'} หรือรีเซ็ตรหัสผ่าน`,
        });
        return;
      }

      if (!(await verifySecretValue(password, found.passwordHash, found.salt))) {
        res.status(401).json({
          error: 'INVALID_CREDENTIALS',
          message: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง',
        });
        return;
      }

      const publicUser = toPublicMemberUser(found);
      const token = signMemberToken(publicUser);
      setMemberSessionCookie(req, res, token);
      res.json({ ok: true, token, user: publicUser });
    } catch {
      res.status(500).json({
        error: 'LOGIN_FAILED',
        message: 'ไม่สามารถเข้าสู่ระบบได้ กรุณาลองใหม่อีกครั้ง',
      });
    }
  });

  // Member Auth: Google Sign-In / Sign-Up (via Verified Firebase ID Token)
  app.post('/api/member-auth/google', async (req: Request, res: Response) => {
    try {
      const clientIp = req.ip || 'unknown';
      if (!checkFanUploadRateLimit(`google-auth:${clientIp}`, 20, 15 * 60 * 1000)) {
        res.status(429).json({
          error: 'RATE_LIMITED',
          message: 'ส่งคำขอเข้าสู่ระบบบ่อยเกินไป กรุณารอสักครู่',
        });
        return;
      }

      const rawToken = req.body?.idToken;
      const idToken =
        typeof rawToken === 'string'
          ? rawToken.trim()
          : rawToken && typeof rawToken === 'object' && typeof rawToken.idToken === 'string'
            ? rawToken.idToken.trim()
            : '';
      if (!idToken) {
        res.status(400).json({ error: 'MISSING_ID_TOKEN', message: 'ไม่พบโทเค็นจาก Google' });
        return;
      }

      const verified = await verifyFirebaseGoogleIdToken(idToken);
      if (!verified) {
        res.status(401).json({
          error: 'INVALID_GOOGLE_TOKEN',
          message: 'ไม่สามารถยืนยันบัญชี Google ได้ กรุณาลองใหม่อีกครั้ง',
        });
        return;
      }

      const existing = await withFileLock(fanMembersFile, async () => {
        const members = await readFanMembersFile(fanMembersFile, { bypassCache: true });
        let record = members.find(
          (m) => m.googleUid === verified.uid || m.email === verified.email
        );
        const now = Date.now();

        if (!record) {
          const cleanName = sanitizeFanText(verified.name, 40) || 'PRIZE';
          record = {
            id: `mem-user-${now}-${crypto.randomBytes(4).toString('hex')}`,
            displayName: cleanName.length >= 2 ? cleanName : 'PRIZE Member',
            email: verified.email,
            provider: 'google',
            googleUid: verified.uid,
            googleEmail: verified.email,
            avatarUrl: verified.picture,
            passwordHash: '',
            salt: '',
            createdAt: now,
          };
          await writeJsonAtomic(fanMembersFile, [...members, record]);
        } else {
          record = {
            ...record,
            googleUid: record.googleUid || verified.uid,
            googleEmail: record.googleEmail || verified.email,
            avatarUrl: record.avatarUrl || verified.picture,
            provider: record.provider || 'google',
          };
          await writeJsonAtomic(
            fanMembersFile,
            members.map((m) => (m.id === record!.id ? record! : m))
          );
        }
        return record;
      });

      const publicUser = toPublicMemberUser(existing);
      const token = signMemberToken(publicUser);
      setMemberSessionCookie(req, res, token);
      res.json({ ok: true, token, user: publicUser });
    } catch {
      res.status(500).json({
        error: 'GOOGLE_AUTH_FAILED',
        message: 'ไม่สามารถเข้าสู่ระบบด้วย Google ได้ กรุณาลองใหม่อีกครั้ง',
      });
    }
  });

  // Member Auth: X (Twitter) OAuth 2.0 Configuration Status
  app.get('/api/auth/x/status', (req: Request, res: Response) => {
    const clientId = (process.env.X_CLIENT_ID || '').trim().replace(/^['"]+|['"]+$/g, '');
    const clientSecret = (process.env.X_CLIENT_SECRET || '').trim().replace(/^['"]+|['"]+$/g, '');
    const baseUrl = resolveOAuthBaseUrl(req);
    res.json({
      configured: Boolean(clientId),
      hasClientSecret: Boolean(clientSecret),
      clientIdPrefix: clientId ? `${clientId.slice(0, 8)}...` : '',
      callbackUrl: `${baseUrl}/api/auth/x/callback`,
    });
  });

  // Member Auth: X (Twitter) OAuth 2.0 PKCE Authorization URL
  app.get('/api/auth/x/url', (req: Request, res: Response) => {
    const clientId = (process.env.X_CLIENT_ID || '').trim().replace(/^['"]+|['"]+$/g, '');
    const baseUrl = resolveOAuthBaseUrl(req);
    const requestedOrigin = typeof req.query.origin === 'string' ? req.query.origin.trim() : '';
    let openerOrigin = baseUrl;
    if (requestedOrigin) {
      try {
        const parsed = new URL(requestedOrigin);
        if (
          parsed.origin === baseUrl ||
          (parsed.protocol === 'https:' && parsed.hostname.endsWith('.run.app'))
        ) {
          openerOrigin = parsed.origin;
        }
      } catch {
        // Fallback to baseUrl
      }
    }

    const redirectUri = `${openerOrigin}/api/auth/x/callback`;
    if (!clientId) {
      res.status(503).json({
        error: 'X_OAUTH_NOT_CONFIGURED',
        callbackUrl: redirectUri,
        message: 'ยังไม่ได้ตั้งค่า X_CLIENT_ID และ X_CLIENT_SECRET ใน Secrets ของระบบ',
      });
      return;
    }

    const state = crypto.randomBytes(24).toString('base64url');
    const codeVerifier = crypto.randomBytes(32).toString('base64url');
    const codeChallenge = crypto
      .createHash('sha256')
      .update(codeVerifier)
      .digest('base64url');

    // Prune expired states and enforce max capacity
    const now = Date.now();
    for (const [k, v] of xOAuthStates.entries()) {
      if (v.expiresAt < now) xOAuthStates.delete(k);
    }
    while (xOAuthStates.size >= 2000) {
      const oldestKey = xOAuthStates.keys().next().value;
      if (!oldestKey) break;
      xOAuthStates.delete(oldestKey);
    }
    xOAuthStates.set(state, { codeVerifier, redirectUri, openerOrigin, expiresAt: now + 10 * 60 * 1000 });

    const params = new URLSearchParams({
      response_type: 'code',
      client_id: clientId,
      redirect_uri: redirectUri,
      scope: 'users.read tweet.read',
      state,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
    });

    res.json({ url: `https://x.com/i/oauth2/authorize?${params.toString()}` });
  });

  // Member Auth: X (Twitter) OAuth 2.0 PKCE Callback (handles with or without trailing slash)
  app.get(['/api/auth/x/callback', '/api/auth/x/callback/'], async (req: Request, res: Response) => {
    let targetOrigin = resolveOAuthBaseUrl(req);
    const sendPopupError = (message: string) => {
      const safeJson = JSON.stringify({ type: 'X_OAUTH_ERROR', message });
      const safeOrigin = JSON.stringify(targetOrigin);
      res.status(400).send(
        `<!doctype html><html><body><script>if(window.opener){window.opener.postMessage(${safeJson},${safeOrigin});}window.close();</script><p>${escapeHtml(message)}</p></body></html>`
      );
    };

    try {
      const code = typeof req.query.code === 'string' ? req.query.code : '';
      const state = typeof req.query.state === 'string' ? req.query.state : '';
      const oauthError = typeof req.query.error === 'string' ? req.query.error : '';

      const savedState = state ? xOAuthStates.get(state) : undefined;
      if (savedState?.openerOrigin) {
        targetOrigin = savedState.openerOrigin;
      }

      if (oauthError) {
        if (state) xOAuthStates.delete(state);
        sendPopupError('การเข้าสู่ระบบด้วย X ถูกยกเลิก');
        return;
      }
      if (!code || !state) {
        sendPopupError('ข้อมูลตอบกลับจาก X ไม่ครบถ้วน');
        return;
      }

      xOAuthStates.delete(state);
      if (!savedState || Date.now() > savedState.expiresAt) {
        sendPopupError('เซสชันการเชื่อมต่อ X หมดอายุ กรุณาลองใหม่');
        return;
      }

      const clientId = (process.env.X_CLIENT_ID || '').trim().replace(/^['"]+|['"]+$/g, '');
      const clientSecret = (process.env.X_CLIENT_SECRET || '').trim().replace(/^['"]+|['"]+$/g, '');
      const redirectUri = savedState.redirectUri || `${resolveOAuthBaseUrl(req)}/api/auth/x/callback`;

      const tokenHeaders: Record<string, string> = {
        'Content-Type': 'application/x-www-form-urlencoded',
      };
      if (clientSecret) {
        const basicCreds = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
        tokenHeaders.Authorization = `Basic ${basicCreds}`;
      }

      const tokenBody = new URLSearchParams({
        code,
        grant_type: 'authorization_code',
        client_id: clientId,
        redirect_uri: redirectUri,
        code_verifier: savedState.codeVerifier,
      });

      const tokenResp = await fetch('https://api.x.com/2/oauth2/token', {
        method: 'POST',
        headers: tokenHeaders,
        body: tokenBody.toString(),
      });
      const tokenData = (await tokenResp.json().catch(() => ({}))) as {
        access_token?: string;
        error?: string;
      };
      if (!tokenResp.ok || !tokenData.access_token) {
        console.warn('X OAuth token exchange failed:', tokenResp.status, tokenData.error || '');
        sendPopupError('ไม่สามารถแลกโทเค็นกับ X ได้ กรุณาตรวจสอบ Callback URI และ X Client Secret');
        return;
      }

      const meResp = await fetch(
        'https://api.x.com/2/users/me?user.fields=profile_image_url,username,name',
        {
          headers: { Authorization: `Bearer ${tokenData.access_token}` },
        }
      );
      const meData = (await meResp.json().catch(() => ({}))) as {
        data?: { id?: string; name?: string; username?: string; profile_image_url?: string };
      };
      const xUser = meData.data;
      if (!meResp.ok || !xUser?.id) {
        sendPopupError('ไม่สามารถดึงข้อมูลผู้ใช้จาก X ได้');
        return;
      }

      const existing = await withFileLock(fanMembersFile, async () => {
        const members = await readFanMembersFile(fanMembersFile, { bypassCache: true });
        const syntheticEmail = `${xUser.username || xUser.id}@x.prizefordice.local`.toLowerCase();
        let record = members.find(
          (m) => m.xUserId === xUser.id || m.email === syntheticEmail
        );
        const now = Date.now();

        if (!record) {
          const rawName = xUser.name || `@${xUser.username}` || 'PRIZE';
          const cleanName = sanitizeFanText(rawName, 40) || 'PRIZE';
          record = {
            id: `mem-user-${now}-${crypto.randomBytes(4).toString('hex')}`,
            displayName: cleanName.length >= 2 ? cleanName : 'PRIZE Member',
            email: syntheticEmail,
            provider: 'x',
            xUserId: xUser.id,
            xUsername: xUser.username || undefined,
            avatarUrl: xUser.profile_image_url,
            passwordHash: '',
            salt: '',
            createdAt: now,
          };
          await writeJsonAtomic(fanMembersFile, [...members, record]);
        } else {
          record = {
            ...record,
            xUserId: record.xUserId || xUser.id,
            xUsername: xUser.username || record.xUsername,
            avatarUrl: record.avatarUrl || xUser.profile_image_url,
          };
          await writeJsonAtomic(
            fanMembersFile,
            members.map((m) => (m.id === record!.id ? record! : m))
          );
        }
        return record;
      });

      const publicUser = toPublicMemberUser(existing);
      const token = signMemberToken(publicUser);
      setMemberSessionCookie(req, res, token);

      const safePayload = JSON.stringify({
        type: 'X_OAUTH_SUCCESS',
        token,
        user: publicUser,
      });
      const safeOrigin = JSON.stringify(targetOrigin);
      res.send(
        `<!doctype html><html><body><script>if(window.opener){window.opener.postMessage(${safePayload},${safeOrigin});}window.close();</script><p>เข้าสู่ระบบสำเร็จ กำลังปิดหน้าต่าง...</p></body></html>`
      );
    } catch {
      sendPopupError('เกิดข้อผิดพลาดระหว่างเชื่อมต่อบัญชี X');
    }
  });

  // Member Auth: Forgot Password (Strict Registered-Email 6-Digit OTP Delivery)
  app.post('/api/member-auth/forgot-password', async (req: Request, res: Response) => {
    try {
      const clientIp = req.ip || 'unknown';
      if (!checkFanUploadRateLimit(`forgot:${clientIp}`, 8, 15 * 60 * 1000)) {
        res.status(429).json({
          error: 'RATE_LIMITED',
          message: 'ส่งคำขอรีเซ็ตรหัสผ่านบ่อยเกินไป กรุณารอสักครู่',
        });
        return;
      }

      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ error: 'INVALID_EMAIL', message: 'รูปแบบอีเมลไม่ถูกต้อง' });
        return;
      }

      const members = await readFanMembersFile(fanMembersFile);
      const found = members.find((m) => m.email === email);

      // Strict check: only previously registered accounts may request OTP
      if (!found) {
        res.status(404).json({
          error: 'EMAIL_NOT_REGISTERED',
          message:
            'ไม่พบอีเมลนี้ในระบบสมาชิก กรุณาใช้อีเมลที่เคยสมัครสมาชิกกับ PRIZE FOR DICE เท่านั้น',
        });
        return;
      }

      if ((found.provider === 'google' || found.provider === 'x') && !found.passwordHash) {
        res.status(400).json({
          error: 'SOCIAL_ONLY_ACCOUNT',
          message: `บัญชีนี้เชื่อมต่อด้วย ${found.provider === 'x' ? 'X' : 'Google'} กรุณาเข้าสู่ระบบผ่านปุ่ม ${found.provider === 'x' ? 'X' : 'Google'}`,
        });
        return;
      }

      const resendKey = (process.env.RESEND_API_KEY || '').trim();
      if (!resendKey) {
        res.status(503).json({
          error: 'EMAIL_SERVICE_NOT_CONFIGURED',
          message:
            'ระบบส่งอีเมล OTP ยังไม่ได้ตั้งค่าบนเซิร์ฟเวอร์ (RESEND_API_KEY) — หากคุณมีรหัสกู้คืนบัญชี (Recovery Key 8 หลัก) สามารถกรอกในส่วนที่ 2 เพื่อตั้งรหัสผ่านใหม่ได้ทันที',
        });
        return;
      }

      const otp = String(crypto.randomInt(100000, 999999));
      const { hash: otpHash, salt: otpSalt } = await hashSecretValue(otp);
      const otpNow = Date.now();
      for (const [k, v] of emailOtpResetMap.entries()) {
        if (v.expiresAt < otpNow) emailOtpResetMap.delete(k);
      }
      while (emailOtpResetMap.size >= 2000) {
        const oldestKey = emailOtpResetMap.keys().next().value;
        if (!oldestKey) break;
        emailOtpResetMap.delete(oldestKey);
      }
      emailOtpResetMap.set(email, {
        otpHash,
        otpSalt,
        expiresAt: otpNow + 15 * 60 * 1000,
      });

      const fromEmail =
        (process.env.RESEND_FROM_EMAIL || '').trim() || 'PRIZE FOR DICE <onboarding@resend.dev>';
      const mailResp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        signal: AbortSignal.timeout(5000),
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [email],
          subject: 'รหัส OTP ตั้งรหัสผ่านใหม่ — PRIZE FOR DICE',
          html: `
            <div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #E6E3EF;border-radius:16px">
              <p style="font-size:12px;letter-spacing:0.12em;color:#6D4AFF;font-weight:700;margin:0 0 8px">PRIZE FOR DICE · PASSWORD RESET</p>
              <h2 style="margin:0 0 12px;color:#22212A">รหัสยืนยันตัวตน (OTP) ของคุณ</h2>
              <p style="color:#555264;line-height:1.6">สวัสดีพี่ไพรซ์ <strong>${escapeHtml(found.displayName)}</strong>,</p>
              <p style="color:#555264;line-height:1.6">กรุณานำรหัส OTP 6 หลักด้านล่างไปกรอกใน <strong>ส่วนที่ 2: ยืนยัน OTP และตั้งรหัสผ่านใหม่</strong> บนเว็บไซต์ (รหัสมีอายุ 15 นาที):</p>
              <div style="margin:20px 0;padding:16px;background:#F6F4FF;border:1px solid #D8CEFF;border-radius:12px;text-align:center">
                <span style="font-family:monospace;font-size:28px;font-weight:700;letter-spacing:6px;color:#4930A8">${otp}</span>
              </div>
              <p style="font-size:12px;color:#777584">หากคุณไม่ได้เป็นผู้ส่งคำขอนี้ สามารถละเว้นอีเมลฉบับนี้ได้ทันที</p>
            </div>
          `,
        }),
      });
      if (!mailResp.ok) {
        emailOtpResetMap.delete(email);
        res.status(502).json({
          error: 'EMAIL_SEND_FAILED',
          message:
            'ไม่สามารถส่งอีเมล OTP ได้ในขณะนี้ กรุณาตรวจสอบอีกครั้งหรือใช้รหัสกู้คืนบัญชี (Recovery Key) แทน',
        });
        return;
      }

      res.json({
        ok: true,
        method: 'otp',
        message: `ส่งรหัส OTP 6 หลักไปยัง ${email} เรียบร้อยแล้ว กรุณานำรหัสจากอีเมลมากรอกในส่วนที่ 2 ด้านล่าง (ใช้ได้ภายใน 15 นาที)`,
      });
    } catch {
      res.status(500).json({
        error: 'FORGOT_PASSWORD_FAILED',
        message: 'ไม่สามารถดำเนินการได้ กรุณาลองใหม่อีกครั้ง',
      });
    }
  });

  app.post('/api/member-auth/reset-password', async (req: Request, res: Response) => {
    try {
      const clientIp = req.ip || 'unknown';
      if (!checkFanUploadRateLimit(`reset-pw:${clientIp}`, 10, 15 * 60 * 1000)) {
        res.status(429).json({
          error: 'RATE_LIMITED',
          message: 'ลองตั้งรหัสผ่านใหม่บ่อยเกินไป กรุณารอสักครู่',
        });
        return;
      }

      const body = req.body as Record<string, unknown>;
      const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
      const code = typeof body?.code === 'string' ? body.code.trim().toUpperCase() : '';
      const newPassword = typeof body?.newPassword === 'string' ? body.newPassword : '';

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ error: 'INVALID_EMAIL', message: 'รูปแบบอีเมลไม่ถูกต้อง' });
        return;
      }
      if (!code || code.length < 6) {
        res.status(400).json({
          error: 'INVALID_RESET_CODE',
          message: 'กรุณากรอกรหัส OTP 6 หลัก หรือ Recovery Key 8 หลักให้ครบถ้วน',
        });
        return;
      }
      if (newPassword.length < 8 || newPassword.length > 128) {
        res.status(400).json({
          error: 'WEAK_PASSWORD',
          message: 'รหัสผ่านใหม่ต้องมีอย่างน้อย 8 ตัวอักษร',
        });
        return;
      }

      const { hash: passwordHash, salt } = await hashSecretValue(newPassword);
      const nextRecoveryKey = generateRecoveryCode();
      const { hash: recoveryHash, salt: recoverySalt } = await hashSecretValue(nextRecoveryKey);

      const resetResult = await withFileLock(fanMembersFile, async () => {
        const members = await readFanMembersFile(fanMembersFile, { bypassCache: true });
        const found = members.find((m) => m.email === email);
        if (!found) {
          return { status: 'not_found' as const };
        }

        let authorized = false;
        const pendingOtp = emailOtpResetMap.get(email);
        if (pendingOtp && Date.now() <= pendingOtp.expiresAt) {
          if (await verifySecretValue(code, pendingOtp.otpHash, pendingOtp.otpSalt)) {
            authorized = true;
            emailOtpResetMap.delete(email);
          }
        }
        if (!authorized && found.recoveryHash && found.recoverySalt) {
          if (await verifySecretValue(code, found.recoveryHash, found.recoverySalt)) {
            authorized = true;
          }
        }

        if (!authorized) {
          return { status: 'mismatch' as const };
        }

        const nextMember: StoredFanMember = {
          ...found,
          passwordHash,
          salt,
          recoveryHash,
          recoverySalt,
        };
        await writeJsonAtomic(
          fanMembersFile,
          members.map((m) => (m.id === found.id ? nextMember : m))
        );
        return { status: 'ok' as const, updated: nextMember };
      });

      if (resetResult.status === 'not_found') {
        res.status(404).json({
          error: 'EMAIL_NOT_REGISTERED',
          message: 'ไม่พบอีเมลนี้ในระบบสมาชิก กรุณาตรวจสอบอีเมลที่เคยสมัครไว้อีกครั้ง',
        });
        return;
      }
      if (resetResult.status === 'mismatch') {
        res.status(400).json({
          error: 'RESET_CODE_MISMATCH',
          message: 'รหัส OTP หรือ Recovery Key ไม่ถูกต้อง หรือหมดอายุแล้ว',
        });
        return;
      }

      const publicUser = toPublicMemberUser(resetResult.updated);
      const token = signMemberToken(publicUser);
      setMemberSessionCookie(req, res, token);
      res.json({
        ok: true,
        token,
        user: publicUser,
        recoveryKey: nextRecoveryKey,
      });
    } catch {
      res.status(500).json({
        error: 'RESET_PASSWORD_ERROR',
        message: 'ไม่สามารถเปลี่ยนรหัสผ่านได้ กรุณาลองใหม่อีกครั้ง',
      });
    }
  });

  app.get(
    '/api/member-auth/me',
    (req: Request, res: Response, next: NextFunction) => {
      if (req.query.optional === '1' && !extractMemberToken(req)) {
        res.json({ ok: false, authenticated: false, user: null });
        return;
      }
      next();
    },
    requireMemberSession,
    (req: MemberRequest, res: Response) => {
      res.json({ ok: true, authenticated: true, user: req.memberUser, token: req.memberToken });
    }
  );

  // Member Auth: Link Google Account to Current Authenticated Member (e.g. signed in via X or Email)
  app.post('/api/member-auth/link-google', requireMemberSession, async (req: MemberRequest, res: Response) => {
    try {
      const clientIp = req.ip || 'unknown';
      if (!checkFanUploadRateLimit(`link-google:${clientIp}`, 15, 15 * 60 * 1000)) {
        res.status(429).json({
          error: 'RATE_LIMITED',
          message: 'ส่งคำขอเชื่อมต่อบัญชีบ่อยเกินไป กรุณารอสักครู่',
        });
        return;
      }

      const rawToken = req.body?.idToken;
      const idToken =
        typeof rawToken === 'string'
          ? rawToken.trim()
          : rawToken && typeof rawToken === 'object' && typeof rawToken.idToken === 'string'
            ? rawToken.idToken.trim()
            : '';
      if (!idToken) {
        res.status(400).json({ error: 'MISSING_ID_TOKEN', message: 'ไม่พบโทเค็นจาก Google' });
        return;
      }

      const verified = await verifyFirebaseGoogleIdToken(idToken);
      if (!verified) {
        res.status(401).json({
          error: 'INVALID_GOOGLE_TOKEN',
          message: 'ไม่สามารถยืนยันบัญชี Google ได้ กรุณาลองใหม่อีกครั้ง',
        });
        return;
      }

      const linkOutcome = await withFileLock(fanMembersFile, async () => {
        const members = await readFanMembersFile(fanMembersFile, { bypassCache: true });
        const currentMember = members.find((m) => m.id === req.memberUser!.id);
        if (!currentMember) {
          return { status: 'not_found' as const };
        }

        const conflict = members.find(
          (m) =>
            m.id !== currentMember.id &&
            (m.googleUid === verified.uid || m.email === verified.email)
        );
        if (conflict) {
          return { status: 'conflict' as const };
        }

        const updatedMember: StoredFanMember = {
          ...currentMember,
          googleUid: verified.uid,
          googleEmail: verified.email,
          avatarUrl: currentMember.avatarUrl || verified.picture,
        };
        await writeJsonAtomic(
          fanMembersFile,
          members.map((m) => (m.id === updatedMember.id ? updatedMember : m))
        );
        return { status: 'ok' as const, updatedMember };
      });

      if (linkOutcome.status === 'not_found') {
        res.status(404).json({ error: 'MEMBER_NOT_FOUND', message: 'ไม่พบบัญชีสมาชิก' });
        return;
      }
      if (linkOutcome.status === 'conflict') {
        res.status(409).json({
          error: 'GOOGLE_ALREADY_LINKED',
          message:
            'บัญชี Google นี้ถูกเชื่อมโยงกับบัญชีสมาชิกอื่นในระบบแล้ว กรุณาใช้อีเมล Google อื่น',
        });
        return;
      }

      const publicUser = toPublicMemberUser(linkOutcome.updatedMember);
      const nextToken = signMemberToken(publicUser);
      setMemberSessionCookie(req, res, nextToken);
      res.json({ ok: true, token: nextToken, user: publicUser });
    } catch {
      res.status(500).json({
        error: 'LINK_GOOGLE_FAILED',
        message: 'ไม่สามารถเชื่อมโยงบัญชี Google ได้ กรุณาลองใหม่อีกครั้ง',
      });
    }
  });

  app.post('/api/member-auth/logout', (req: Request, res: Response) => {
    const token = extractMemberToken(req);
    if (token) {
      revokeMemberToken(token);
    }
    clearMemberSessionCookie(req, res);
    res.json({ ok: true });
  });

  // Member Account Dashboard: Rename Display Name (7-Day Cooldown Enforced)
  app.patch('/api/member-auth/profile', requireMemberSession, async (req: MemberRequest, res: Response) => {
    try {
      const nextName = sanitizeFanText(req.body?.displayName, 40);
      if (nextName.length < 2) {
        res.status(400).json({
          error: 'INVALID_DISPLAY_NAME',
          message: 'กรุณากรอกชื่อแสดงผลอย่างน้อย 2 ตัวอักษร',
        });
        return;
      }

      const spamHit = detectTextSpamOrAdultKeyword(nextName);
      if (spamHit) {
        res.status(400).json({ error: 'INVALID_DISPLAY_NAME', message: spamHit });
        return;
      }

      const profileOutcome = await withFileLock(fanMembersFile, async () => {
        const members = await readFanMembersFile(fanMembersFile, { bypassCache: true });
        const currentMember = members.find((m) => m.id === req.memberUser!.id);
        if (!currentMember) {
          return { status: 'not_found' as const };
        }

        if (nextName === currentMember.displayName) {
          return { status: 'unchanged' as const, member: currentMember };
        }

        const now = Date.now();
        if (
          typeof currentMember.lastRenamedAt === 'number' &&
          now - currentMember.lastRenamedAt < RENAME_COOLDOWN_MS
        ) {
          return {
            status: 'cooldown' as const,
            nextAllowedAt: currentMember.lastRenamedAt + RENAME_COOLDOWN_MS,
          };
        }

        const updatedMember: StoredFanMember = {
          ...currentMember,
          displayName: nextName,
          lastRenamedAt: now,
        };
        await writeJsonAtomic(
          fanMembersFile,
          members.map((m) => (m.id === updatedMember.id ? updatedMember : m))
        );
        return { status: 'updated' as const, updatedMember, now };
      });

      if (profileOutcome.status === 'not_found') {
        res.status(404).json({ error: 'MEMBER_NOT_FOUND', message: 'ไม่พบบัญชีสมาชิก' });
        return;
      }
      if (profileOutcome.status === 'unchanged') {
        res.json({
          ok: true,
          token: req.memberToken,
          user: toPublicMemberUser(profileOutcome.member),
        });
        return;
      }
      if (profileOutcome.status === 'cooldown') {
        const nextDateLabel = new Date(profileOutcome.nextAllowedAt).toLocaleDateString('th-TH', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        });
        res.status(429).json({
          error: 'RENAME_COOLDOWN',
          nextRenameAt: profileOutcome.nextAllowedAt,
          message: `สามารถเปลี่ยนชื่อได้ 1 ครั้งทุก 7 วัน (เปลี่ยนได้อีกครั้งวันที่ ${nextDateLabel})`,
        });
        return;
      }

      const { updatedMember, now } = profileOutcome;

      // Update display name on member's existing community gallery posts cleanly
      await withFileLock(cmsStateFile, async () => {
        const [cmsState, backupFan] = await Promise.all([
          readCmsStateFile(cmsStateFile, { bypassCache: true }),
          readFanGalleryBackup(fanGalleryBackupFile, { bypassCache: true }),
        ]);
        const combinedFan = mergeFanGalleryArrays(cmsState.fanGalleryItems, backupFan);
        if (combinedFan.length > 0) {
          let changed = false;
          const nextFanItems = combinedFan.map((item) => {
            if (item.uploadedById === updatedMember.id) {
              changed = true;
              return {
                ...item,
                uploadedByName: nextName,
                exifMeta: `Verified PRIZE · ${nextName}`,
              };
            }
            return item;
          });
          if (changed) {
            const currentMeta =
              cmsState._meta && typeof cmsState._meta === 'object' && !Array.isArray(cmsState._meta)
                ? { ...(cmsState._meta as Record<string, number>) }
                : {};
            currentMeta.fanGalleryItems = now;
            await Promise.all([
              writeJsonAtomic(cmsStateFile, {
                ...cmsState,
                fanGalleryItems: nextFanItems,
                _meta: currentMeta,
                _updatedAt: now,
              }),
              writeJsonAtomic(fanGalleryBackupFile, nextFanItems),
            ]);
          }
        }
      });

      const publicUser = toPublicMemberUser(updatedMember);
      const nextToken = signMemberToken(publicUser);
      setMemberSessionCookie(req, res, nextToken);
      res.json({ ok: true, token: nextToken, user: publicUser });
    } catch {
      res.status(500).json({
        error: 'PROFILE_UPDATE_FAILED',
        message: 'ไม่สามารถเปลี่ยนชื่อได้ กรุณาลองใหม่อีกครั้ง',
      });
    }
  });

  // Helper to remove old uploaded fan avatar safely (R2 + local disk + metadata)
  const removeOldLocalAvatarFile = async (oldUrl?: string) => {
    if (!oldUrl) return;
    const objectKey = extractR2ObjectKeyFromUrl(oldUrl);
    if (!objectKey || !objectKey.startsWith('fan-avatars/')) return;
    await deleteManagedMediaUrls([oldUrl]);
  };

  const syncMemberAvatarInGallery = async (memberId: string, nextAvatarUrl?: string) => {
    await withFileLock(cmsStateFile, async () => {
      const now = Date.now();
      const [cmsState, backupFan] = await Promise.all([
        readCmsStateFile(cmsStateFile, { bypassCache: true }),
        readFanGalleryBackup(fanGalleryBackupFile, { bypassCache: true }),
      ]);
      const combinedFan = mergeFanGalleryArrays(cmsState.fanGalleryItems, backupFan);
      if (combinedFan.length === 0) return;

      let changed = false;
      const nextFanItems = combinedFan.map((item) => {
        if (item.uploadedById === memberId) {
          changed = true;
          return {
            ...item,
            uploadedByAvatar: nextAvatarUrl || undefined,
          };
        }
        return item;
      });
      if (!changed) return;

      const currentMeta =
        cmsState._meta && typeof cmsState._meta === 'object' && !Array.isArray(cmsState._meta)
          ? { ...(cmsState._meta as Record<string, number>) }
          : {};
      currentMeta.fanGalleryItems = now;
      await Promise.all([
        writeJsonAtomic(cmsStateFile, {
          ...cmsState,
          fanGalleryItems: nextFanItems,
          _meta: currentMeta,
          _updatedAt: now,
        }),
        writeJsonAtomic(fanGalleryBackupFile, nextFanItems),
      ]);
    });
  };

  // Member Account Dashboard: Upload / Update Profile Avatar
  app.post(
    '/api/member-auth/avatar',
    requireMemberSession,
    express.raw({
      type: ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'],
      limit: '5mb',
    }),
    async (req: MemberRequest, res: Response) => {
      try {
        req.setTimeout?.(0);
        const clientIp = req.ip || 'unknown';
        const memberId = req.memberUser!.id;
        if (
          !checkFanUploadRateLimit(`avatar-ip:${clientIp}`, 30, 15 * 60 * 1000) ||
          !checkFanUploadRateLimit(`avatar-user:${memberId}`, 15, 15 * 60 * 1000)
        ) {
          res.status(429).json({
            error: 'RATE_LIMITED',
            message: 'เปลี่ยนรูปโปรไฟล์บ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่อีกครั้ง',
          });
          return;
        }

        const rawMime = (req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
        const mediaSpec = FAN_UPLOAD_MIME_EXT[rawMime];
        if (!mediaSpec || mediaSpec.kind !== 'image') {
          res.status(400).json({
            error: 'UNSUPPORTED_AVATAR_TYPE',
            message: 'รองรับเฉพาะไฟล์รูปภาพ PNG, JPG หรือ WEBP เท่านั้น',
          });
          return;
        }

        if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
          res.status(400).json({ error: 'EMPTY_FILE', message: 'ไม่พบข้อมูลรูปภาพที่อัปโหลด' });
          return;
        }
        if (req.body.length > 5 * 1024 * 1024) {
          res.status(400).json({
            error: 'AVATAR_TOO_LARGE',
            message: 'ขนาดรูปโปรไฟล์ต้องไม่เกิน 5 MB',
          });
          return;
        }
        if (!matchesMediaMagicBytes(req.body, mediaSpec.ext)) {
          res.status(400).json({
            error: 'INVALID_MEDIA_SIGNATURE',
            message: 'ไฟล์รูปภาพไม่ถูกต้องหรือไม่ตรงกับนามสกุลไฟล์',
          });
          return;
        }

        const modCheck = await runGeminiModeration({
          mediaBuffer: req.body,
          mimeType: rawMime === 'image/jpg' ? 'image/jpeg' : rawMime,
          textSummary: `Member profile avatar upload by ${req.memberUser!.displayName}`,
        });
        if (!modCheck.ok) {
          res.status(modCheck.status).json({
            error: modCheck.error,
            message: modCheck.message,
          });
          return;
        }

        const now = Date.now();
        const suffix = crypto.randomBytes(4).toString('hex');
        let finalBuffer = req.body;
        let finalExt = mediaSpec.ext;
        let finalMime = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;

        // Optimize avatar into compact 512x512 square WebP when ImageMagick convert is available
        const tmpIn = path.resolve(mediaCacheDir, `av-in-${now}-${suffix}.${mediaSpec.ext}`);
        const tmpOut = path.resolve(mediaCacheDir, `av-out-${now}-${suffix}.webp`);
        try {
          await fs.writeFile(tmpIn, req.body);
          await execFileAsync(
            'convert',
            [
              tmpIn,
              '-auto-orient',
              '-resize',
              '512x512^',
              '-gravity',
              'center',
              '-extent',
              '512x512',
              '-strip',
              '-quality',
              '85',
              tmpOut,
            ],
            { timeout: 12000 }
          );
          if (existsSync(tmpOut)) {
            const convertedBuf = await fs.readFile(tmpOut);
            if (convertedBuf.length > 0) {
              finalBuffer = convertedBuf;
              finalExt = 'webp';
              finalMime = 'image/webp';
            }
          }
        } catch {
          // Fallback to original validated image buffer cleanly
        } finally {
          await Promise.allSettled([fs.unlink(tmpIn), fs.unlink(tmpOut)]);
        }

        const filename = `avatar-${memberId.replace(/[^a-zA-Z0-9_-]/g, '')}-${now}-${suffix}.${finalExt}`;
        const persistedAvatar = await persistUploadedMedia(
          `fan-avatars/${filename}`,
          finalBuffer,
          finalMime,
          { category: 'fan-avatar', uploadedBy: memberId }
        );

        const nextAvatarUrl = persistedAvatar.url;
        const avatarSaveOutcome = await withFileLock(fanMembersFile, async () => {
          const members = await readFanMembersFile(fanMembersFile, { bypassCache: true });
          const currentMember = members.find((m) => m.id === memberId);
          if (!currentMember) return null;
          const prevAvatarUrl = currentMember.avatarUrl;
          const updatedMember: StoredFanMember = {
            ...currentMember,
            avatarUrl: nextAvatarUrl,
          };
          await writeJsonAtomic(
            fanMembersFile,
            members.map((m) => (m.id === updatedMember.id ? updatedMember : m))
          );
          return { updatedMember, prevAvatarUrl };
        });

        if (!avatarSaveOutcome) {
          res.status(404).json({ error: 'MEMBER_NOT_FOUND', message: 'ไม่พบบัญชีสมาชิก' });
          return;
        }
        await removeOldLocalAvatarFile(avatarSaveOutcome.prevAvatarUrl);
        await syncMemberAvatarInGallery(avatarSaveOutcome.updatedMember.id, nextAvatarUrl);

        const publicUser = toPublicMemberUser(avatarSaveOutcome.updatedMember);
        const nextToken = signMemberToken(publicUser);
        setMemberSessionCookie(req, res, nextToken);
        res.json({ ok: true, token: nextToken, user: publicUser });
      } catch {
        res.status(500).json({
          error: 'AVATAR_UPLOAD_FAILED',
          message: 'ไม่สามารถอัปเดตรูปโปรไฟล์ได้ กรุณาลองใหม่อีกครั้ง',
        });
      }
    }
  );

  // Member Account Dashboard: Remove Profile Avatar
  app.delete('/api/member-auth/avatar', requireMemberSession, async (req: MemberRequest, res: Response) => {
    try {
      const outcome = await withFileLock(fanMembersFile, async () => {
        const members = await readFanMembersFile(fanMembersFile, { bypassCache: true });
        const currentMember = members.find((m) => m.id === req.memberUser!.id);
        if (!currentMember) return null;
        const prevAvatarUrl = currentMember.avatarUrl;
        const updatedMember: StoredFanMember = {
          ...currentMember,
          avatarUrl: undefined,
        };
        await writeJsonAtomic(
          fanMembersFile,
          members.map((m) => (m.id === updatedMember.id ? updatedMember : m))
        );
        return { updatedMember, prevAvatarUrl };
      });
      if (!outcome) {
        res.status(404).json({ error: 'MEMBER_NOT_FOUND', message: 'ไม่พบบัญชีสมาชิก' });
        return;
      }

      await removeOldLocalAvatarFile(outcome.prevAvatarUrl);
      await syncMemberAvatarInGallery(outcome.updatedMember.id, undefined);

      const publicUser = toPublicMemberUser(outcome.updatedMember);
      const nextToken = signMemberToken(publicUser);
      setMemberSessionCookie(req, res, nextToken);
      res.json({ ok: true, token: nextToken, user: publicUser });
    } catch {
      res.status(500).json({
        error: 'AVATAR_DELETE_FAILED',
        message: 'ไม่สามารถลบรูปโปรไฟล์ได้ กรุณาลองใหม่อีกครั้ง',
      });
    }
  });

  // Member Account Dashboard: Regenerate Recovery Key
  app.post('/api/member-auth/recovery-key', requireMemberSession, async (req: MemberRequest, res: Response) => {
    try {
      const nextRecoveryKey = generateRecoveryCode();
      const { hash: recoveryHash, salt: recoverySalt } = await hashSecretValue(nextRecoveryKey);
      const updated = await withFileLock(fanMembersFile, async () => {
        const members = await readFanMembersFile(fanMembersFile, { bypassCache: true });
        const found = members.find((m) => m.id === req.memberUser!.id);
        if (!found) return null;
        const nextMember: StoredFanMember = { ...found, recoveryHash, recoverySalt };
        await writeJsonAtomic(
          fanMembersFile,
          members.map((m) => (m.id === found.id ? nextMember : m))
        );
        return nextMember;
      });
      if (!updated) {
        res.status(404).json({ error: 'MEMBER_NOT_FOUND', message: 'ไม่พบบัญชีสมาชิก' });
        return;
      }
      res.json({ ok: true, recoveryKey: nextRecoveryKey, user: toPublicMemberUser(updated) });
    } catch {
      res.status(500).json({
        error: 'RECOVERY_KEY_ERROR',
        message: 'ไม่สามารถสร้างรหัสกู้คืนใหม่ได้',
      });
    }
  });

  // Member Account Dashboard: List My Posted Gallery Media
  app.get('/api/member-auth/my-posts', requireMemberSession, async (req: MemberRequest, res: Response) => {
    if (!FEATURE_FLAGS.galleryEnabled) {
      res.json({ ok: true, items: [], disabled: true });
      return;
    }
    try {
      const cmsState = await readCmsStateFile(cmsStateFile);
      const fanItems = Array.isArray(cmsState.fanGalleryItems) ? cmsState.fanGalleryItems : [];
      const memberId = req.memberUser!.id;
      const myPosts = fanItems.filter(
        (item) =>
          item &&
          typeof item === 'object' &&
          (item as Record<string, unknown>).uploadedById === memberId
      );
      res.json({ ok: true, items: myPosts });
    } catch {
      res.status(500).json({ error: 'LOAD_POSTS_FAILED', message: 'ไม่สามารถโหลดรายการโพสต์ได้' });
    }
  });

  // Member Account OR Admin: Delete Posted Gallery Media
  app.delete('/api/gallery/items/:id', async (req: MemberRequest, res: Response) => {
    if (!FEATURE_FLAGS.galleryEnabled) {
      res.status(503).json({
        error: 'FEATURE_TEMPORARILY_DISABLED',
        message: 'คลังภาพ Gallery ปิดให้บริการชั่วคราว',
      });
      return;
    }
    try {
      const targetId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
      if (!targetId) {
        res.status(400).json({ error: 'INVALID_ID', message: 'ไม่พบรหัสรายการ' });
        return;
      }

      // Check Admin Bearer JWT first; otherwise verify PRIZE Member session
      let isAdminCaller = false;
      const authHeader = req.headers.authorization;
      if (authHeader && authHeader.startsWith('Bearer ')) {
        const bearerToken = authHeader.slice('Bearer '.length).trim();
        const adminCheck = await verifyAdminBearerToken(bearerToken);
        if (adminCheck.ok) {
          isAdminCaller = true;
        }
      }

      let memberOwnerId: string | null = null;
      if (!isAdminCaller) {
        const memberToken = extractMemberToken(req);
        const decoded = memberToken ? verifyMemberToken(memberToken) : null;
        if (!decoded) {
          res.status(401).json({
            error: 'AUTH_REQUIRED',
            message: 'กรุณาเข้าสู่ระบบสมาชิกหรือแอดมินก่อนลบรายการ',
          });
          return;
        }
        memberOwnerId = decoded.id;
      }

      const deleteOutcome = await withFileLock(cmsStateFile, async () =>
        withFileLock(galleryCommentsFile, async () => {
          const [cmsState, backupFan] = await Promise.all([
            readCmsStateFile(cmsStateFile, { bypassCache: true }),
            readFanGalleryBackup(fanGalleryBackupFile, { bypassCache: true }),
          ]);
          const fanItems = mergeFanGalleryArrays(cmsState.fanGalleryItems, backupFan);
          const match = fanItems.find((item) => item.id === targetId);

          if (!match) {
            return { status: 'not_found' as const };
          }

          if (!isAdminCaller && match.uploadedById !== memberOwnerId) {
            return { status: 'forbidden' as const };
          }

          const now = Date.now();
          const nextFanItems = fanItems.filter((item) => item.id !== targetId);
          const currentMeta =
            cmsState._meta && typeof cmsState._meta === 'object' && !Array.isArray(cmsState._meta)
              ? { ...(cmsState._meta as Record<string, number>) }
              : {};
          currentMeta.fanGalleryItems = now;

          const commentsMap = await readGalleryCommentsMap({ bypassCache: true });
          const hasItemComments = Object.hasOwn(commentsMap, targetId);
          if (hasItemComments) {
            delete commentsMap[targetId];
          }

          await Promise.all([
            writeJsonAtomic(cmsStateFile, {
              ...cmsState,
              fanGalleryItems: nextFanItems,
              _meta: currentMeta,
              _updatedAt: now,
            }),
            writeJsonAtomic(fanGalleryBackupFile, nextFanItems),
            ...(hasItemComments ? [writeJsonAtomic(galleryCommentsFile, commentsMap)] : []),
          ]);
          return { status: 'ok' as const, match, now };
        })
      );

      if (deleteOutcome.status === 'not_found') {
        res.status(404).json({ error: 'POST_NOT_FOUND', message: 'ไม่พบโพสต์ที่ต้องการลบ' });
        return;
      }
      if (deleteOutcome.status === 'forbidden') {
        res.status(403).json({
          error: 'FORBIDDEN_DELETE',
          message: 'คุณสามารถลบได้เฉพาะรูปภาพหรือวิดีโอที่ตนเองโพสต์เท่านั้น',
        });
        return;
      }

      const { match, now } = deleteOutcome;

      const extractFanMediaUrls = (item: Record<string, unknown>): string[] => {
        const urls = new Set<string>();
        if (typeof item.image === 'string') urls.add(item.image);
        if (Array.isArray(item.mediaItems)) {
          for (const entry of item.mediaItems) {
            if (entry && typeof entry === 'object' && typeof (entry as Record<string, unknown>).url === 'string') {
              urls.add(String((entry as Record<string, unknown>).url));
            }
          }
        }
        return Array.from(urls);
      };

      // Safely delete uploaded media files from R2 + local disk + metadata registry
      await deleteManagedMediaUrls(
        extractFanMediaUrls(match).filter((relImg) => {
          const key = extractR2ObjectKeyFromUrl(relImg);
          return Boolean(key && key.startsWith('fan-gallery/'));
        })
      );

      res.json({ ok: true, deletedId: targetId, updatedAt: now });
    } catch {
      res.status(500).json({
        error: 'DELETE_POST_FAILED',
        message: 'ไม่สามารถลบโพสต์ได้ กรุณาลองใหม่อีกครั้ง',
      });
    }
  });

  // Member Account Dashboard: Delete Account & Owned Community Posts
  app.delete('/api/member-auth/account', requireMemberSession, async (req: MemberRequest, res: Response) => {
    try {
      const memberId = req.memberUser!.id;
      await withFileLock(fanMembersFile, async () => {
        const members = await readFanMembersFile(fanMembersFile, { bypassCache: true });
        const remaining = members.filter((m) => m.id !== memberId);
        await writeJsonAtomic(fanMembersFile, remaining);
      });

      const removedItems = await withFileLock(cmsStateFile, async () => {
        const [cmsState, backupFan] = await Promise.all([
          readCmsStateFile(cmsStateFile, { bypassCache: true }),
          readFanGalleryBackup(fanGalleryBackupFile, { bypassCache: true }),
        ]);
        const combinedFan = mergeFanGalleryArrays(cmsState.fanGalleryItems, backupFan);
        if (combinedFan.length === 0) return [] as Array<Record<string, unknown>>;
        const owned = combinedFan.filter((item) => item.uploadedById === memberId);
        if (owned.length === 0) return owned;

        const now = Date.now();
        const nextFanItems = combinedFan.filter((item) => item.uploadedById !== memberId);
        const currentMeta =
          cmsState._meta && typeof cmsState._meta === 'object' && !Array.isArray(cmsState._meta)
            ? { ...(cmsState._meta as Record<string, number>) }
            : {};
        currentMeta.fanGalleryItems = now;
        await Promise.all([
          writeJsonAtomic(cmsStateFile, {
            ...cmsState,
            fanGalleryItems: nextFanItems,
            _meta: currentMeta,
            _updatedAt: now,
          }),
          writeJsonAtomic(fanGalleryBackupFile, nextFanItems),
        ]);
        return owned;
      });

      const urlsToDelete: string[] = [];
      for (const item of removedItems) {
        if (typeof item.image === 'string') urlsToDelete.push(item.image);
        if (Array.isArray(item.mediaItems)) {
          for (const entry of item.mediaItems) {
            if (entry && typeof entry === 'object' && typeof (entry as Record<string, unknown>).url === 'string') {
              urlsToDelete.push(String((entry as Record<string, unknown>).url));
            }
          }
        }
      }
      await deleteManagedMediaUrls(
        urlsToDelete.filter((relImg) => {
          const key = extractR2ObjectKeyFromUrl(relImg);
          return Boolean(key && key.startsWith('fan-gallery/'));
        })
      );

      // Remove comments authored by deleted member or belonging to deleted member posts
      await withFileLock(galleryCommentsFile, async () => {
        const commentsMap = await readGalleryCommentsMap({ bypassCache: true });
        let commentsChanged = false;
        for (const [postId, list] of Object.entries(commentsMap)) {
          const filtered = list.filter((c) => c.authorId !== memberId);
          if (filtered.length !== list.length) {
            commentsChanged = true;
            if (filtered.length === 0) {
              delete commentsMap[postId];
            } else {
              commentsMap[postId] = filtered;
            }
          }
        }
        if (commentsChanged) {
          await writeJsonAtomic(galleryCommentsFile, commentsMap);
        }
      });

      if (req.memberToken) {
        revokeMemberToken(req.memberToken);
      }
      clearMemberSessionCookie(req, res);
      res.json({ ok: true });
    } catch {
      res.status(500).json({
        error: 'DELETE_ACCOUNT_FAILED',
        message: 'ไม่สามารถลบบัญชีได้ กรุณาลองใหม่อีกครั้ง',
      });
    }
  });

  // Public Engagement Metrics Persistence (Likes, Shares & Views for TODAY UPDATE, News & Gallery)
  app.post('/api/engagement', async (req: Request, res: Response) => {
    try {
      const clientIp = req.ip || 'unknown';
      if (!checkFanUploadRateLimit(`engage:${clientIp}`, 240, 5 * 60 * 1000)) {
        res.status(429).json({
          error: 'RATE_LIMITED',
          message: 'ส่งคำขอถี่เกินไป กรุณารอสักครู่',
        });
        return;
      }

      const body = req.body as Record<string, unknown>;
      const scope = body?.scope;
      const id = typeof body?.id === 'string' ? body.id.trim().slice(0, 80) : '';
      const action = body?.action;
      const baselineLikes =
        typeof body?.baselineLikes === 'number' && Number.isFinite(body.baselineLikes)
          ? Math.max(0, Math.floor(body.baselineLikes))
          : 0;
      const baselineViews =
        typeof body?.baselineViews === 'number' && Number.isFinite(body.baselineViews)
          ? Math.max(0, Math.floor(body.baselineViews))
          : 0;
      const baselineShares =
        typeof body?.baselineShares === 'number' && Number.isFinite(body.baselineShares)
          ? Math.max(0, Math.floor(body.baselineShares))
          : 0;

      if ((scope !== 'today-update' && scope !== 'news' && scope !== 'gallery') || !isSafeRecordKey(id)) {
        res.status(400).json({ error: 'INVALID_ENGAGEMENT_PAYLOAD' });
        return;
      }
      if (action !== 'like' && action !== 'unlike' && action !== 'view' && action !== 'share') {
        res.status(400).json({ error: 'INVALID_ENGAGEMENT_ACTION' });
        return;
      }

      const nextEntry = await withFileLock(cmsStateFile, async () => {
        const current = await readCmsStateFile(cmsStateFile, { bypassCache: true });
        const metricsBucket =
          current.engagementMetrics &&
          typeof current.engagementMetrics === 'object' &&
          !Array.isArray(current.engagementMetrics)
            ? {
                ...(current.engagementMetrics as Record<
                  string,
                  Record<string, { likesCount: number; viewsCount: number; sharesCount?: number; commentsCount?: number }>
                >),
              }
            : {};

        const scopeKey =
          scope === 'today-update' ? 'todayUpdates' : scope === 'news' ? 'news' : 'gallery';
        const scopeMap =
          metricsBucket[scopeKey] &&
          typeof metricsBucket[scopeKey] === 'object' &&
          !Array.isArray(metricsBucket[scopeKey])
            ? { ...metricsBucket[scopeKey] }
            : {};

        const listKey =
          scope === 'today-update' ? 'todayUpdates' : scope === 'news' ? 'news' : 'fanGalleryItems';
        const existingList = Array.isArray(current[listKey])
          ? ([...current[listKey]] as Array<Record<string, unknown>>)
          : null;
        const matchedItem = existingList?.find((item) => item && item.id === id);

        const existingEntry = Object.hasOwn(scopeMap, id) ? scopeMap[id] : undefined;
        const prevEntry = {
          likesCount:
            typeof existingEntry?.likesCount === 'number'
              ? existingEntry.likesCount
              : typeof matchedItem?.likesCount === 'number'
                ? matchedItem.likesCount
                : baselineLikes,
          viewsCount:
            typeof existingEntry?.viewsCount === 'number'
              ? existingEntry.viewsCount
              : typeof matchedItem?.viewsCount === 'number'
                ? matchedItem.viewsCount
                : baselineViews,
          sharesCount:
            typeof existingEntry?.sharesCount === 'number'
              ? existingEntry.sharesCount
              : typeof matchedItem?.sharesCount === 'number'
                ? matchedItem.sharesCount
                : baselineShares,
          commentsCount:
            typeof existingEntry?.commentsCount === 'number'
              ? existingEntry.commentsCount
              : typeof matchedItem?.commentsCount === 'number'
                ? matchedItem.commentsCount
                : 0,
        };

        const computed = {
          likesCount:
            action === 'like'
              ? prevEntry.likesCount + 1
              : action === 'unlike'
                ? Math.max(0, prevEntry.likesCount - 1)
                : prevEntry.likesCount,
          viewsCount: action === 'view' ? prevEntry.viewsCount + 1 : prevEntry.viewsCount,
          sharesCount: action === 'share' ? prevEntry.sharesCount + 1 : prevEntry.sharesCount,
          commentsCount: prevEntry.commentsCount,
        };

        scopeMap[id] = computed;
        metricsBucket[scopeKey] = scopeMap;

        const nextState: Record<string, unknown> = {
          ...current,
          engagementMetrics: metricsBucket,
        };

        if (existingList) {
          nextState[listKey] = existingList.map((item) =>
            item && item.id === id
              ? {
                  ...item,
                  likesCount: computed.likesCount,
                  viewsCount: computed.viewsCount,
                  sharesCount: computed.sharesCount,
                }
              : item
          );
        }

        await writeJsonAtomic(cmsStateFile, nextState);
        return computed;
      });

      res.json({
        ok: true,
        scope,
        id,
        likesCount: nextEntry.likesCount,
        viewsCount: nextEntry.viewsCount,
        sharesCount: nextEntry.sharesCount,
        commentsCount: nextEntry.commentsCount,
      });
    } catch {
      res.status(500).json({ error: 'ENGAGEMENT_SAVE_FAILED' });
    }
  });

  // Gallery Post Comments: List comments for an item (hydrated with fresh PRIZE member names/avatars)
  app.get('/api/gallery/items/:id/comments', async (req: Request, res: Response) => {
    if (!FEATURE_FLAGS.galleryEnabled) {
      res.json({
        ok: true,
        itemId: typeof req.params.id === 'string' ? req.params.id.trim().slice(0, 80) : '',
        comments: [],
        total: 0,
        disabled: true,
      });
      return;
    }
    try {
      const itemId = typeof req.params.id === 'string' ? req.params.id.trim().slice(0, 80) : '';
      if (!isSafeRecordKey(itemId)) {
        res.status(400).json({ error: 'INVALID_ID', comments: [] });
        return;
      }

      const [commentsMap, members] = await Promise.all([
        readGalleryCommentsMap(),
        readFanMembersFile(fanMembersFile).catch(() => [] as StoredFanMember[]),
      ]);
      const memberLookup = new Map(members.map((m) => [m.id, m]));
      const rawList = Object.hasOwn(commentsMap, itemId) ? commentsMap[itemId] : [];
      const comments = [...rawList]
        .sort((a, b) => b.createdAt - a.createdAt)
        .map((c) => {
          const liveMember = memberLookup.get(c.authorId);
          return {
            ...c,
            authorName: liveMember?.displayName || c.authorName,
            authorAvatar: liveMember?.avatarUrl ?? c.authorAvatar,
            isVerifiedMember: Boolean(c.isVerifiedMember ?? true),
          };
        });

      res.json({ ok: true, itemId, comments, total: comments.length });
    } catch {
      res.status(500).json({ error: 'COMMENTS_READ_FAILED', comments: [] });
    }
  });

  // Gallery Post Comments: Create comment (PRIZE Member verified + spam/NSFW moderation)
  app.post('/api/gallery/items/:id/comments', requireMemberSession, async (req: MemberRequest, res: Response) => {
    if (!FEATURE_FLAGS.galleryEnabled) {
      res.status(503).json({
        error: 'FEATURE_TEMPORARILY_DISABLED',
        message: 'คลังภาพ Gallery ปิดให้บริการชั่วคราว',
      });
      return;
    }
    try {
      const itemId = typeof req.params.id === 'string' ? req.params.id.trim().slice(0, 80) : '';
      if (!isSafeRecordKey(itemId)) {
        res.status(400).json({ error: 'INVALID_ID', message: 'ไม่พบรหัสโพสต์' });
        return;
      }

      const clientIp = req.ip || 'unknown';
      const member = req.memberUser!;
      if (
        !checkFanUploadRateLimit(`comment-ip:${clientIp}`, 40, 10 * 60 * 1000) ||
        !checkFanUploadRateLimit(`comment-user:${member.id}`, 25, 10 * 60 * 1000)
      ) {
        res.status(429).json({
          error: 'RATE_LIMITED',
          message: 'ส่งความคิดเห็นบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่อีกครั้ง',
        });
        return;
      }

      const body = req.body as Record<string, unknown>;
      const text = sanitizeFanText(body?.text, 500);
      if (!text) {
        res.status(400).json({
          error: 'EMPTY_COMMENT',
          message: 'กรุณาพิมพ์ข้อความความคิดเห็นก่อนส่ง',
        });
        return;
      }

      const spamReason = detectTextSpamOrAdultKeyword(text);
      if (spamReason) {
        res.status(422).json({
          error: 'MODERATION_SPAM_REJECTED',
          message: spamReason,
        });
        return;
      }

      const geminiCheck = await runGeminiModeration({
        textSummary: `Gallery comment text: "${text}"`,
      });
      if (!geminiCheck.ok) {
        res.status(geminiCheck.status).json({
          error: geminiCheck.error,
          message: geminiCheck.message,
        });
        return;
      }

      const commentOutcome = await withFileLock(cmsStateFile, async () =>
        withFileLock(galleryCommentsFile, async () => {
          const now = Date.now();
          const [commentsMap, cmsState] = await Promise.all([
            readGalleryCommentsMap({ bypassCache: true }),
            readCmsStateFile(cmsStateFile, { bypassCache: true }),
          ]);

          const existingComments = Object.hasOwn(commentsMap, itemId) ? commentsMap[itemId] : [];
          if (
            existingComments.some(
              (c) =>
                c.authorId === member.id &&
                now - c.createdAt < 60_000 &&
                c.text.toLowerCase() === text.toLowerCase()
            )
          ) {
            return { status: 'duplicate' as const };
          }

          const newComment: StoredGalleryComment = {
            id: `gal-cmt-${now}-${crypto.randomBytes(3).toString('hex')}`,
            galleryItemId: itemId,
            authorId: member.id,
            authorName: member.displayName,
            authorAvatar: member.avatarUrl || undefined,
            isVerifiedMember: true,
            text,
            createdAt: now,
          };

          const nextComments = [newComment, ...existingComments].slice(0, 500);
          commentsMap[itemId] = nextComments;

          const metricsBucket =
            cmsState.engagementMetrics &&
            typeof cmsState.engagementMetrics === 'object' &&
            !Array.isArray(cmsState.engagementMetrics)
              ? {
                  ...(cmsState.engagementMetrics as Record<
                    string,
                    Record<string, { likesCount: number; viewsCount: number; sharesCount?: number; commentsCount?: number }>
                  >),
                }
              : {};
          const galleryMap =
            metricsBucket.gallery && typeof metricsBucket.gallery === 'object' && !Array.isArray(metricsBucket.gallery)
              ? { ...metricsBucket.gallery }
              : {};
          const prevGalleryEntry = Object.hasOwn(galleryMap, itemId)
            ? galleryMap[itemId]
            : { likesCount: 0, viewsCount: 0, sharesCount: 0 };
          galleryMap[itemId] = {
            ...prevGalleryEntry,
            commentsCount: nextComments.length,
          };
          metricsBucket.gallery = galleryMap;

          await Promise.all([
            writeJsonAtomic(galleryCommentsFile, commentsMap),
            writeJsonAtomic(cmsStateFile, {
              ...cmsState,
              engagementMetrics: metricsBucket,
            }),
          ]);

          return {
            status: 'ok' as const,
            comment: newComment,
            commentsCount: nextComments.length,
          };
        })
      );

      if (commentOutcome.status === 'duplicate') {
        res.status(422).json({
          error: 'DUPLICATE_COMMENT',
          message: 'คุณเพิ่งส่งข้อความเดียวกันไปแล้ว',
        });
        return;
      }

      res.status(201).json({
        ok: true,
        comment: commentOutcome.comment,
        commentsCount: commentOutcome.commentsCount,
      });
    } catch {
      res.status(500).json({
        error: 'COMMENT_SAVE_FAILED',
        message: 'ไม่สามารถบันทึกความคิดเห็นได้ กรุณาลองใหม่อีกครั้ง',
      });
    }
  });

  // Gallery Post Comments: Delete own comment (or post owner / Admin)
  app.delete('/api/gallery/items/:id/comments/:commentId', async (req: Request, res: Response) => {
    if (!FEATURE_FLAGS.galleryEnabled) {
      res.status(503).json({
        error: 'FEATURE_TEMPORARILY_DISABLED',
        message: 'คลังภาพ Gallery ปิดให้บริการชั่วคราว',
      });
      return;
    }
    try {
      const itemId = typeof req.params.id === 'string' ? req.params.id.trim().slice(0, 80) : '';
      const commentId =
        typeof req.params.commentId === 'string' ? req.params.commentId.trim().slice(0, 80) : '';
      if (!isSafeRecordKey(itemId) || !isSafeRecordKey(commentId)) {
        res.status(400).json({ error: 'INVALID_ID', message: 'ข้อมูลไม่ถูกต้อง' });
        return;
      }

      let isAdminCaller = false;
      const authHeader = req.headers.authorization;
      if (authHeader && authHeader.startsWith('Bearer ')) {
        const bearerToken = authHeader.slice('Bearer '.length).trim();
        const adminCheck = await verifyAdminBearerToken(bearerToken);
        if (adminCheck.ok) {
          isAdminCaller = true;
        }
      }

      let memberId: string | null = null;
      if (!isAdminCaller) {
        const memberToken = extractMemberToken(req);
        const decoded = memberToken ? verifyMemberToken(memberToken) : null;
        if (!decoded) {
          res.status(401).json({
            error: 'AUTH_REQUIRED',
            message: 'กรุณาเข้าสู่ระบบก่อนลบความคิดเห็น',
          });
          return;
        }
        memberId = decoded.id;
      }

      const deleteCommentOutcome = await withFileLock(cmsStateFile, async () =>
        withFileLock(galleryCommentsFile, async () => {
          const [commentsMap, cmsState, backupFan] = await Promise.all([
            readGalleryCommentsMap({ bypassCache: true }),
            readCmsStateFile(cmsStateFile, { bypassCache: true }),
            readFanGalleryBackup(fanGalleryBackupFile, { bypassCache: true }),
          ]);

          const existingComments = Object.hasOwn(commentsMap, itemId) ? commentsMap[itemId] : [];
          const targetComment = existingComments.find((c) => c.id === commentId);
          if (!targetComment) {
            return { status: 'not_found' as const };
          }

          const allItems = mergeFanGalleryArrays(cmsState.fanGalleryItems, backupFan);
          const targetPost = allItems.find((it) => it.id === itemId);
          const isPostOwner = Boolean(memberId && targetPost && targetPost.uploadedById === memberId);

          if (!isAdminCaller && targetComment.authorId !== memberId && !isPostOwner) {
            return { status: 'forbidden' as const };
          }

          const nextComments = existingComments.filter((c) => c.id !== commentId);
          if (nextComments.length === 0) {
            delete commentsMap[itemId];
          } else {
            commentsMap[itemId] = nextComments;
          }

          const metricsBucket =
            cmsState.engagementMetrics &&
            typeof cmsState.engagementMetrics === 'object' &&
            !Array.isArray(cmsState.engagementMetrics)
              ? {
                  ...(cmsState.engagementMetrics as Record<
                    string,
                    Record<string, { likesCount: number; viewsCount: number; sharesCount?: number; commentsCount?: number }>
                  >),
                }
              : {};
          const galleryMap =
            metricsBucket.gallery && typeof metricsBucket.gallery === 'object' && !Array.isArray(metricsBucket.gallery)
              ? { ...metricsBucket.gallery }
              : {};
          const prevGalleryEntry = Object.hasOwn(galleryMap, itemId)
            ? galleryMap[itemId]
            : { likesCount: 0, viewsCount: 0, sharesCount: 0 };
          galleryMap[itemId] = {
            ...prevGalleryEntry,
            commentsCount: nextComments.length,
          };
          metricsBucket.gallery = galleryMap;

          await Promise.all([
            writeJsonAtomic(galleryCommentsFile, commentsMap),
            writeJsonAtomic(cmsStateFile, {
              ...cmsState,
              engagementMetrics: metricsBucket,
            }),
          ]);
          return { status: 'ok' as const, commentsCount: nextComments.length };
        })
      );

      if (deleteCommentOutcome.status === 'not_found') {
        res.status(404).json({ error: 'COMMENT_NOT_FOUND', message: 'ไม่พบความคิดเห็นที่ต้องการลบ' });
        return;
      }
      if (deleteCommentOutcome.status === 'forbidden') {
        res.status(403).json({
          error: 'FORBIDDEN_DELETE',
          message: 'คุณสามารถลบได้เฉพาะความคิดเห็นของตนเองหรือโพสต์ของคุณเท่านั้น',
        });
        return;
      }

      res.json({
        ok: true,
        deletedId: commentId,
        commentsCount: deleteCommentOutcome.commentsCount,
      });
    } catch {
      res.status(500).json({
        error: 'COMMENT_DELETE_FAILED',
        message: 'ไม่สามารถลบความคิดเห็นได้ กรุณาลองใหม่อีกครั้ง',
      });
    }
  });

  // Member-Verified Gallery Media Upload (Image PNG/JPG/WEBP <= 10MB & Video MP4/WEBM <= 25MB + Spam & NSFW check)
  app.post(
    '/api/gallery/upload',
    requireMemberSession,
    express.raw({
      type: ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'video/mp4', 'video/webm'],
      limit: '25mb',
    }),
    async (req: MemberRequest, res: Response) => {
      if (!FEATURE_FLAGS.galleryEnabled) {
        res.status(503).json({
          error: 'FEATURE_TEMPORARILY_DISABLED',
          message: 'คลังภาพ Gallery ปิดให้บริการชั่วคราว',
        });
        return;
      }
      try {
        req.setTimeout?.(0);
        const clientIp = req.ip || 'unknown';
        const memberId = req.memberUser!.id;
        if (
          !checkFanUploadRateLimit(`upload-ip:${clientIp}`, 60, 15 * 60 * 1000) ||
          !checkFanUploadRateLimit(`upload-user:${memberId}`, 45, 15 * 60 * 1000)
        ) {
          res.status(429).json({
            error: 'RATE_LIMITED',
            message: 'อัปโหลดบ่อยเกินไป เพื่อป้องกันสแปมกรุณารอสักครู่แล้วลองใหม่อีกครั้ง',
          });
          return;
        }

        const rawMime = (req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
        const mediaSpec = FAN_UPLOAD_MIME_EXT[rawMime];
        if (!mediaSpec) {
          res.status(400).json({
            error: 'UNSUPPORTED_MEDIA_TYPE',
            message: 'รองรับเฉพาะไฟล์รูปภาพ (PNG, JPG, WEBP) และวิดีโอ (MP4, WEBM) เท่านั้น',
          });
          return;
        }

        if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
          res.status(400).json({ error: 'EMPTY_FILE', message: 'ไม่พบข้อมูลไฟล์ที่อัปโหลด' });
          return;
        }

        if (mediaSpec.kind === 'image' && req.body.length > 10 * 1024 * 1024) {
          res.status(400).json({
            error: 'IMAGE_TOO_LARGE',
            message: 'ขนาดไฟล์รูปภาพต้องไม่เกิน 10 MB',
          });
          return;
        }

        if (!matchesMediaMagicBytes(req.body, mediaSpec.ext)) {
          res.status(400).json({
            error: 'INVALID_MEDIA_SIGNATURE',
            message: 'ไฟล์ไม่ถูกต้องหรือไม่ตรงกับนามสกุลไฟล์',
          });
          return;
        }

        const headerName =
          typeof req.headers['x-file-name'] === 'string'
            ? decodeURIComponent(req.headers['x-file-name'])
            : 'fan-media';

        const filenameSpam = detectTextSpamOrAdultKeyword(headerName);
        if (filenameSpam) {
          res.status(422).json({
            error: 'MODERATION_REJECTED',
            message: filenameSpam,
          });
          return;
        }

        // SHA-256 duplicate pre-check across community uploads
        const modPrecheck = await readModerationFile(moderationFile);
        const sha256 = crypto.createHash('sha256').update(req.body).digest('hex');
        if (modPrecheck.recentHashes.some((entry) => entry.hash === sha256)) {
          res.status(422).json({
            error: 'SPAM_DUPLICATE_FILE',
            message: 'ไฟล์นี้ถูกอัปโหลดแล้ว กรุณาหลีกเลี่ยงการอัปโหลดซ้ำเพื่อป้องกันสแปม',
          });
          return;
        }

        // Multimodal NSFW / Adult & Spam check via Gemini when GEMINI_API_KEY is configured
        const modCheck = await runGeminiModeration({
          mediaBuffer: req.body,
          mimeType: rawMime === 'image/jpg' ? 'image/jpeg' : rawMime,
          textSummary: `Uploaded filename: ${headerName} by member ${req.memberUser!.displayName}`,
        });
        if (!modCheck.ok) {
          res.status(modCheck.status).json({
            error: modCheck.error,
            message: modCheck.message,
          });
          return;
        }

        const now = Date.now();
        const isUniqueWrite = await withFileLock(moderationFile, async () => {
          const latestMod = await readModerationFile(moderationFile, { bypassCache: true });
          if (latestMod.recentHashes.some((entry) => entry.hash === sha256)) {
            return false;
          }
          latestMod.recentHashes = [
            { hash: sha256, memberId, uploadedAt: now },
            ...latestMod.recentHashes,
          ].slice(0, 300);
          await writeJsonAtomic(moderationFile, latestMod);
          return true;
        });
        if (!isUniqueWrite) {
          res.status(422).json({
            error: 'SPAM_DUPLICATE_FILE',
            message: 'ไฟล์นี้ถูกอัปโหลดแล้ว กรุณาหลีกเลี่ยงการอัปโหลดซ้ำเพื่อป้องกันสแปม',
          });
          return;
        }

        const safeBase = sanitizeBaseName(headerName);
        const uniqueSuffix = crypto.randomBytes(5).toString('hex');
        const filename = `${now}-${safeBase}-${uniqueSuffix}.${mediaSpec.ext}`;
        const finalBuffer =
          mediaSpec.kind === 'video'
            ? await remuxMp4FastStart(req.body, mediaSpec.ext)
            : req.body;
        const uploadMime = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
        const persisted = await persistUploadedMedia(
          `fan-gallery/${filename}`,
          finalBuffer,
          uploadMime,
          { category: 'fan-gallery', uploadedBy: memberId }
        );

        res.json({
          url: persisted.url,
          objectKey: persisted.objectKey,
          storage: persisted.storage,
          mediaKind: mediaSpec.kind,
          size: finalBuffer.length,
          aiModerated: modCheck.aiModerated,
        });
      } catch {
        res.status(500).json({
          error: 'FAN_UPLOAD_FAILED',
          message: 'ไม่สามารถอัปโหลดสื่อได้ กรุณาลองใหม่อีกครั้ง',
        });
      }
    }
  );

  // Member-Verified Gallery Entry Submission (Only Image / Video categories + Spam & NSFW text check)
  app.post('/api/gallery/items', requireMemberSession, async (req: MemberRequest, res: Response) => {
    if (!FEATURE_FLAGS.galleryEnabled) {
      res.status(503).json({
        error: 'FEATURE_TEMPORARILY_DISABLED',
        message: 'คลังภาพ Gallery ปิดให้บริการชั่วคราว',
      });
      return;
    }
    try {
      const clientIp = req.ip || 'unknown';
      const member = req.memberUser!;
      if (!checkFanUploadRateLimit(`post:${member.id}:${clientIp}`, 12, 15 * 60 * 1000)) {
        res.status(429).json({
          error: 'RATE_LIMITED',
          message: 'ส่งข้อมูลบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่อีกครั้ง',
        });
        return;
      }

      const body = req.body as Record<string, unknown>;
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        res.status(400).json({ error: 'INVALID_BODY', message: 'ข้อมูลไม่ถูกต้อง' });
        return;
      }

      const title = sanitizeFanText(body.title, 120);
      const caption = sanitizeFanText(body.caption, 280);
      const relatedArtist = sanitizeFanText(body.relatedArtist, 80) || 'DICE';
      const sourceCredit = sanitizeFanText(body.sourceCredit, 80) || member.displayName;
      const rawImageUrl = typeof body.image === 'string' ? body.image.trim() : '';
      const rawTags = Array.isArray(body.tags)
        ? body.tags
            .filter((t): t is string => typeof t === 'string')
            .map((t) => sanitizeFanText(t, 40))
            .filter(Boolean)
            .slice(0, 8)
        : [];

      const rawMediaItems = Array.isArray(body.mediaItems) ? body.mediaItems : [];
      const candidateUrls: string[] = [];
      for (const entry of rawMediaItems) {
        if (typeof entry === 'string') {
          candidateUrls.push(entry.trim());
        } else if (entry && typeof entry === 'object' && typeof (entry as Record<string, unknown>).url === 'string') {
          candidateUrls.push(String((entry as Record<string, unknown>).url).trim());
        }
      }
      if (candidateUrls.length === 0 && rawImageUrl) {
        candidateUrls.push(rawImageUrl);
      }

      const seenUrls = new Set<string>();
      const normalizedMediaItems: Array<{ url: string; mediaKind: 'image' | 'video' }> = [];
      for (const url of candidateUrls) {
        if (!url || seenUrls.has(url)) continue;
        const r2Key = extractR2ObjectKeyFromUrl(url);
        if (!r2Key || !r2Key.startsWith('fan-gallery/')) {
          res.status(400).json({
            error: 'INVALID_MEDIA_URL',
            message: 'กรุณาอัปโหลดไฟล์รูปภาพหรือวิดีโอก่อนบันทึก',
          });
          return;
        }
        seenUrls.add(url);
        const isVid = /\.(mp4|webm|mov|m4v|ogv)(\?|#|$)/i.test(url);
        normalizedMediaItems.push({
          url,
          mediaKind: isVid ? 'video' : 'image',
        });
      }

      if (normalizedMediaItems.length === 0) {
        res.status(400).json({
          error: 'INVALID_MEDIA_URL',
          message: 'กรุณาอัปโหลดไฟล์รูปภาพหรือวิดีโออย่างน้อย 1 รายการ',
        });
        return;
      }

      const imageCount = normalizedMediaItems.filter((m) => m.mediaKind === 'image').length;
      const videoCount = normalizedMediaItems.filter((m) => m.mediaKind === 'video').length;
      if (imageCount > 10) {
        res.status(400).json({
          error: 'TOO_MANY_IMAGES',
          message: 'สามารถลงรูปภาพได้ไม่เกิน 10 รูปต่อโพสต์',
        });
        return;
      }
      if (videoCount > 5) {
        res.status(400).json({
          error: 'TOO_MANY_VIDEOS',
          message: 'สามารถลงวิดีโอได้ไม่เกิน 5 คลิปต่อโพสต์',
        });
        return;
      }

      if (!title) {
        res.status(400).json({ error: 'MISSING_TITLE', message: 'กรุณากรอกชื่อรายการ' });
        return;
      }

      const combinedText = `${title} ${caption} ${sourceCredit} ${rawTags.join(' ')}`;
      const textSpamReason = detectTextSpamOrAdultKeyword(combinedText);
      if (textSpamReason) {
        res.status(422).json({
          error: 'MODERATION_SPAM_REJECTED',
          message: textSpamReason,
        });
        return;
      }

      const now = Date.now();
      const postModPre = await readModerationFile(moderationFile);
      const lastPostAtPre = postModPre.lastUploadByMember[member.id] ?? 0;
      if (now - lastPostAtPre < 8000) {
        res.status(429).json({
          error: 'UPLOAD_COOLDOWN',
          message: 'กรุณารออย่างน้อย 8 วินาทีก่อนสร้างโพสต์ถัดไป เพื่อป้องกันสแปม',
        });
        return;
      }
      const recentTitlesPre = (postModPre.recentTitlesByMember[member.id] ?? []).filter(
        (t) => now - t.at < 30 * 60 * 1000
      );
      if (recentTitlesPre.some((t) => t.title.toLowerCase() === title.toLowerCase())) {
        res.status(422).json({
          error: 'SPAM_DUPLICATE_TITLE',
          message: 'คุณเพิ่งโพสต์หัวข้อนี้ไปแล้ว กรุณาไม่ส่งข้อความซ้ำ',
        });
        return;
      }

      const geminiTextCheck = await runGeminiModeration({
        textSummary: `Gallery title: "${title}", caption: "${caption}", credit: "${sourceCredit}", tags: "${rawTags.join(' ')}"`,
      });
      if (!geminiTextCheck.ok) {
        res.status(geminiTextCheck.status).json({
          error: geminiTextCheck.error,
          message: geminiTextCheck.message,
        });
        return;
      }

      const modGate = await withFileLock(moderationFile, async () => {
        const modState = await readModerationFile(moderationFile, { bypassCache: true });
        const checkAt = Date.now();
        const lastPostAt = modState.lastUploadByMember[member.id] ?? 0;
        if (checkAt - lastPostAt < 8000) {
          return 'cooldown' as const;
        }
        const recentTitles = (modState.recentTitlesByMember[member.id] ?? []).filter(
          (t) => checkAt - t.at < 30 * 60 * 1000
        );
        if (recentTitles.some((t) => t.title.toLowerCase() === title.toLowerCase())) {
          return 'duplicate_title' as const;
        }
        modState.lastUploadByMember[member.id] = checkAt;
        modState.recentTitlesByMember[member.id] = [{ title, at: checkAt }, ...recentTitles].slice(0, 15);
        await writeJsonAtomic(moderationFile, modState);
        return 'ok' as const;
      });

      if (modGate === 'cooldown') {
        res.status(429).json({
          error: 'UPLOAD_COOLDOWN',
          message: 'กรุณารออย่างน้อย 8 วินาทีก่อนสร้างโพสต์ถัดไป เพื่อป้องกันสแปม',
        });
        return;
      }
      if (modGate === 'duplicate_title') {
        res.status(422).json({
          error: 'SPAM_DUPLICATE_TITLE',
          message: 'คุณเพิ่งโพสต์หัวข้อนี้ไปแล้ว กรุณาไม่ส่งข้อความซ้ำ',
        });
        return;
      }

      const mediaKind: 'image' | 'video' =
        imageCount === 0 && videoCount > 0 ? 'video' : 'image';
      const albumId = mediaKind === 'video' ? 'alb-video' : 'alb-image';
      const albumTitle = mediaKind === 'video' ? 'Video' : 'Image';
      const coverUrl = normalizedMediaItems[0].url;
      const countSummary =
        normalizedMediaItems.length > 1
          ? ` · ${[
              imageCount > 0 ? `${imageCount} รูป` : '',
              videoCount > 0 ? `${videoCount} คลิป` : '',
            ]
              .filter(Boolean)
              .join(' / ')}`
          : '';

      const newItem = {
        id: `fan-gal-${now}-${crypto.randomBytes(3).toString('hex')}`,
        albumId,
        albumTitle,
        mediaKind,
        title,
        caption: caption || title,
        date: new Date(now).toLocaleDateString('th-TH', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        }),
        category: albumTitle,
        relatedArtist,
        tags: rawTags.length > 0 ? rawTags : ['#DICE_SONRAY'],
        image: coverUrl,
        mediaItems: normalizedMediaItems,
        aspectClass: 'wide' as const,
        sourceCredit,
        exifMeta: `Verified PRIZE · ${member.displayName}${countSummary}`,
        isFanUpload: true,
        uploadedById: member.id,
        uploadedByName: member.displayName,
        uploadedByAvatar: member.avatarUrl || undefined,
        uploadedAt: now,
      };

      await withFileLock(cmsStateFile, async () => {
        const [current, backupFan] = await Promise.all([
          readCmsStateFile(cmsStateFile, { bypassCache: true }),
          readFanGalleryBackup(fanGalleryBackupFile, { bypassCache: true }),
        ]);
        const existingFanItems = mergeFanGalleryArrays(current.fanGalleryItems, backupFan);
        const currentMeta =
          current._meta && typeof current._meta === 'object' && !Array.isArray(current._meta)
            ? { ...(current._meta as Record<string, number>) }
            : {};

        const nextFanItems = [newItem, ...existingFanItems];
        currentMeta.fanGalleryItems = now;

        const nextState: Record<string, unknown> = {
          ...current,
          fanGalleryItems: nextFanItems,
          _meta: currentMeta,
          _updatedAt: now,
        };

        await Promise.all([
          writeJsonAtomic(cmsStateFile, nextState),
          writeJsonAtomic(fanGalleryBackupFile, nextFanItems),
        ]);
      });

      res.status(201).json({ ok: true, item: newItem });
    } catch {
      res.status(500).json({
        error: 'FAN_SAVE_FAILED',
        message: 'ไม่สามารถบันทึกรายการลงคลังสื่อได้ กรุณาลองใหม่อีกครั้ง',
      });
    }
  });

  // Protected Admin CMS sync endpoint
  app.put('/api/admin/cms', requireAdminRole, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const incoming = req.body;
      if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) {
        res.status(400).json({ error: 'INVALID_PAYLOAD', message: 'Invalid CMS payload.' });
        return;
      }

      const saveOutcome = await withFileLock(cmsStateFile, async () => {
        const [current, backupFan] = await Promise.all([
          readCmsStateFile(cmsStateFile, { bypassCache: true }),
          readFanGalleryBackup(fanGalleryBackupFile, { bypassCache: true }),
        ]);
        const currentMeta =
          current._meta && typeof current._meta === 'object' && !Array.isArray(current._meta)
            ? { ...(current._meta as Record<string, number>) }
            : {};
        const nextState: Record<string, unknown> = { ...current };
        const now = Date.now();
        let updatedCount = 0;

        const previousFanList = mergeFanGalleryArrays(current.fanGalleryItems, backupFan);
        const removedUploadPaths: string[] = [];

        const updatedKeys: string[] = [];
        for (const [key, value] of Object.entries(incoming as Record<string, unknown>)) {
          if (!ALLOWED_CMS_KEYS.has(key)) continue;
          if (key === 'siteSettings' && value && typeof value === 'object' && !Array.isArray(value)) {
            nextState[key] = { ...(value as Record<string, unknown>), copyright: LOCKED_SITE_COPYRIGHT };
          } else if (key === 'fanGalleryItems') {
            // Admin edits/deletes of community PRIZE Share gallery items are authoritative
            const nextFan = Array.isArray(value)
              ? (value.filter((item) => item && typeof item === 'object') as Array<Record<string, unknown>>)
              : [];
            const keptIds = new Set(nextFan.map((item) => String(item.id || '')));
            for (const prev of previousFanList) {
              const prevId = String(prev.id || '');
              if (prevId && !keptIds.has(prevId)) {
                if (typeof prev.image === 'string') removedUploadPaths.push(prev.image);
                if (Array.isArray(prev.mediaItems)) {
                  for (const entry of prev.mediaItems) {
                    if (entry && typeof entry === 'object' && typeof (entry as Record<string, unknown>).url === 'string') {
                      removedUploadPaths.push(String((entry as Record<string, unknown>).url));
                    }
                  }
                }
              }
            }
            nextState[key] = nextFan;
          } else {
            nextState[key] = value;
          }
          const prevTs = typeof currentMeta[key] === 'number' && Number.isFinite(currentMeta[key]) ? currentMeta[key] : 0;
          // Monotonic server timestamp prevents browser clock skew between Render, AI Studio, and Hostinger
          currentMeta[key] = Math.max(now, prevTs + 1);
          updatedCount += 1;
          updatedKeys.push(key);
        }

        nextState._meta = currentMeta;
        nextState._updatedBy = req.adminUser?.email || 'admin';
        nextState._updatedAt = now;

        const cloudSynced = await writeJsonAtomic(cmsStateFile, nextState);
        if ('fanGalleryItems' in nextState && Array.isArray(nextState.fanGalleryItems)) {
          await writeJsonAtomic(fanGalleryBackupFile, nextState.fanGalleryItems);
        }
        return { updatedCount, cloudSynced, now, currentMeta, removedUploadPaths, updatedKeys };
      });

      const { updatedCount, cloudSynced, now, currentMeta, removedUploadPaths, updatedKeys } = saveOutcome;

      await deleteManagedMediaUrls(
        removedUploadPaths.filter((relImg) => {
          const key = extractR2ObjectKeyFromUrl(relImg);
          return Boolean(key && key.startsWith('fan-gallery/'));
        })
      );

      if (updatedCount > 0) {
        void appendAdminAuditLog({
          actorId: req.adminUser?.id || '',
          actorEmail: req.adminUser?.email || 'admin',
          actorRole: req.adminUser?.role || 'Admin',
          action: 'cms.update',
          target: updatedKeys.join(', '),
          summary: `อัปเดตข้อมูล CMS (${updatedKeys.join(', ')})`,
        });
      }

      res.json({
        ok: true,
        updatedCount,
        cloudSynced,
        _updatedAt: now,
        _meta: currentMeta,
      });
    } catch {
      res.status(500).json({ error: 'CMS_SAVE_FAILED', message: 'ไม่สามารถบันทึกข้อมูล CMS ลงเซิร์ฟเวอร์ได้' });
    }
  });

  // Public health & non-sensitive Supabase configuration status (20s cached probe)
  let configStatusProbeCache: {
    checkedAt: number;
    profilesAccessible: boolean | null;
    profilesErrorCode: string | null;
  } | null = null;

  app.get('/api/admin/config-status', async (_req: Request, res: Response) => {
    const config = getSupabaseConfig();
    let profilesAccessible: boolean | null = null;
    let profilesErrorCode: string | null = null;

    if (config.hasServerConfig && config.url && config.serverKey) {
      const now = Date.now();
      if (configStatusProbeCache && now - configStatusProbeCache.checkedAt < 20_000) {
        profilesAccessible = configStatusProbeCache.profilesAccessible;
        profilesErrorCode = configStatusProbeCache.profilesErrorCode;
      } else if (isSupabaseCooldownActive()) {
        profilesAccessible = false;
        profilesErrorCode =
          now < supabaseQuotaRestrictedUntilMs ? 'SUPABASE_QUOTA_RESTRICTED' : 'SUPABASE_COOLDOWN';
      } else {
        const probeClient = createServerSupabaseClient();
        if (probeClient) {
          try {
            const { error } = await withTimeout(
              probeClient.from('profiles').select('id', { count: 'exact', head: true }),
              2500,
              'Profiles config probe timeout'
            );
            profilesAccessible = !error;
            if (error && isSupabaseQuotaOrRestrictionError(error.message, error.code)) {
              tripSupabaseQuotaCooldown('config-status');
              profilesErrorCode = 'SUPABASE_QUOTA_RESTRICTED';
            } else {
              profilesErrorCode = error?.code || null;
            }
          } catch {
            profilesAccessible = false;
            profilesErrorCode = 'PROBE_TIMEOUT';
          }
          configStatusProbeCache = {
            checkedAt: now,
            profilesAccessible,
            profilesErrorCode,
          };
        }
      }
    }

    const readStoredAdminKeyAuth = async (): Promise<StoredAdminKeyAuth | null> => {
      const stored = await readCloudBackedJson<Partial<StoredAdminKeyAuth> | null>(
        adminKeyAuthFile,
        null
      ).catch(() => null);
      if (
        stored &&
        typeof stored.salt === 'string' &&
        stored.salt.length > 0 &&
        typeof stored.hash === 'string' &&
        stored.hash.length > 0
      ) {
        return {
          version: 1,
          salt: stored.salt,
          hash: stored.hash,
          createdAt: typeof stored.createdAt === 'number' ? stored.createdAt : Date.now(),
          updatedAt: typeof stored.updatedAt === 'number' ? stored.updatedAt : Date.now(),
        };
      }
      return null;
    };

    const getAdminKeyStatusSummary = async () => {
      const envConfigured = Boolean(getConfiguredEnvAdminKey());
      const stored = envConfigured ? null : await readStoredAdminKeyAuth();
      const claimed = Boolean(stored);
      const needsSetup = !envConfigured && !claimed;
      return {
        configured: !needsSetup,
        needsSetup,
        envConfigured,
        claimed,
      };
    };

    const keyStatus = await getAdminKeyStatusSummary();

    safeSetHeader(res, 'Cache-Control', 'no-store, no-cache, must-revalidate');
    res.json({
      configured: true,
      hasClientConfig: config.hasClientConfig,
      hasServerConfig: config.hasServerConfig,
      usesServiceRole: config.usesServiceRole,
      cloudStorageEnabled: config.hasServerConfig && config.usesServiceRole,
      profilesAccessible,
      profilesErrorCode,
      missingVars: config.missingVars,
      adminKey: keyStatus,
      clientConfig: config.hasClientConfig
        ? {
            supabaseUrl: config.clientUrl,
            supabaseAnonKey: config.anonKey,
          }
        : null,
    });
  });

  const readStoredAdminKeyRecord = async (): Promise<StoredAdminKeyAuth | null> => {
    const stored = await readCloudBackedJson<Partial<StoredAdminKeyAuth> | null>(
      adminKeyAuthFile,
      null
    ).catch(() => null);
    if (
      stored &&
      typeof stored.salt === 'string' &&
      stored.salt.length > 0 &&
      typeof stored.hash === 'string' &&
      stored.hash.length > 0
    ) {
      return {
        version: 1,
        salt: stored.salt,
        hash: stored.hash,
        createdAt: typeof stored.createdAt === 'number' ? stored.createdAt : Date.now(),
        updatedAt: typeof stored.updatedAt === 'number' ? stored.updatedAt : Date.now(),
      };
    }
    return null;
  };

  let adminKeySetupLock = false;

  app.get('/api/admin/key-status', async (_req: Request, res: Response) => {
    const envConfigured = Boolean(getConfiguredEnvAdminKey());
    const stored = envConfigured ? null : await readStoredAdminKeyRecord();
    const claimed = Boolean(stored);
    const needsSetup = !envConfigured && !claimed;
    safeSetHeader(res, 'Cache-Control', 'no-store, no-cache, must-revalidate');
    res.json({
      configured: !needsSetup,
      needsSetup,
      envConfigured,
      claimed,
    });
  });

  app.post('/api/admin/key-setup', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkFanUploadRateLimit(`admin-key-setup:${clientIp}`, 10, 15 * 60 * 1000)) {
      res.status(429).json({
        error: 'TOO_MANY_REQUESTS',
        message: 'ดำเนินการบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่อีกครั้ง',
      });
      return;
    }

    if (adminKeySetupLock) {
      res.status(409).json({
        error: 'SETUP_IN_PROGRESS',
        message: 'กำลังตั้งค่า KEY ADMIN กรุณารอสักครู่',
      });
      return;
    }

    adminKeySetupLock = true;
    try {
      const envConfigured = Boolean(getConfiguredEnvAdminKey());
      const existing = envConfigured ? null : await readStoredAdminKeyRecord();
      if (envConfigured || existing) {
        res.status(409).json({
          error: 'ALREADY_CONFIGURED',
          message: 'KEY ADMIN ถูกตั้งค่าไว้แล้ว กรุณาเข้าสู่ระบบด้วย KEY ADMIN',
        });
        return;
      }

      const rawKey = typeof req.body?.adminKey === 'string' ? req.body.adminKey.trim() : '';
      if (rawKey.length < 4 || rawKey.length > 128) {
        res.status(400).json({
          error: 'INVALID_ADMIN_KEY_FORMAT',
          message: 'กรุณากำหนด KEY ADMIN ความยาว 4–128 ตัวอักษร',
        });
        return;
      }

      const { salt, hash } = await hashAdminKeyWithSalt(rawKey);
      const now = Date.now();
      const record: StoredAdminKeyAuth = {
        version: 1,
        salt,
        hash,
        createdAt: now,
        updatedAt: now,
      };
      await writeJsonAtomic(adminKeyAuthFile, record, { backgroundCloudSync: true });

      const token = signAdminKeySessionToken();
      safeSetHeader(res, 'Cache-Control', 'no-store, no-cache, must-revalidate');
      res.status(201).json({
        ok: true,
        token,
        user: {
          id: 'admin-key',
          email: 'admin@prizefordice.com',
          role: 'Super Admin',
          displayName: 'Admin Key',
          avatarUrl: null,
        },
      });
    } catch {
      res.status(500).json({
        error: 'ADMIN_KEY_SETUP_FAILED',
        message: 'ไม่สามารถบันทึก KEY ADMIN ได้ กรุณาลองใหม่อีกครั้ง',
      });
    } finally {
      adminKeySetupLock = false;
    }
  });

  app.post('/api/admin/key-login', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkFanUploadRateLimit(`admin-key-login:${clientIp}`, 15, 15 * 60 * 1000)) {
      res.status(429).json({
        error: 'TOO_MANY_REQUESTS',
        message: 'กรอก KEY ADMIN ผิดบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่อีกครั้ง',
      });
      return;
    }

    const rawKey = typeof req.body?.adminKey === 'string' ? req.body.adminKey.trim() : '';
    if (!rawKey) {
      res.status(400).json({
        error: 'MISSING_ADMIN_KEY',
        message: 'กรุณากรอก KEY ADMIN',
      });
      return;
    }

    const envConfigured = Boolean(getConfiguredEnvAdminKey());
    if (envConfigured) {
      if (!verifyEnvAdminKey(rawKey)) {
        res.status(401).json({
          error: 'INVALID_ADMIN_KEY',
          message: 'KEY ADMIN ไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง',
        });
        return;
      }
    } else {
      const stored = await readStoredAdminKeyRecord();
      if (!stored) {
        res.status(409).json({
          error: 'ADMIN_KEY_NOT_SET',
          needsSetup: true,
          message: 'ยังไม่ได้ตั้งค่า KEY ADMIN กรุณากำหนด KEY ADMIN ก่อนใช้งาน',
        });
        return;
      }
      const ok = await verifyAdminKeyAgainstHash(rawKey, stored.salt, stored.hash);
      if (!ok) {
        res.status(401).json({
          error: 'INVALID_ADMIN_KEY',
          message: 'KEY ADMIN ไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง',
        });
        return;
      }
    }

    const token = signAdminKeySessionToken();
    safeSetHeader(res, 'Cache-Control', 'no-store, no-cache, must-revalidate');
    res.json({
      ok: true,
      token,
      user: {
        id: 'admin-key',
        email: 'admin@prizefordice.com',
        role: 'Super Admin',
        displayName: 'Admin Key',
        avatarUrl: null,
      },
    });
  });

  app.post('/api/admin/key-change', requireAdminRole, async (req: AuthenticatedRequest, res: Response) => {
    if (getConfiguredEnvAdminKey()) {
      res.status(400).json({
        error: 'ENV_KEY_CONTROLLED',
        message: 'ระบบใช้ ADMIN_ACCESS_KEY จาก Environment Secrets อยู่ จึงไม่สามารถแก้ไขจากหน้าเว็บได้',
      });
      return;
    }

    const currentKey = typeof req.body?.currentKey === 'string' ? req.body.currentKey.trim() : '';
    const newKey = typeof req.body?.newKey === 'string' ? req.body.newKey.trim() : '';
    if (newKey.length < 4 || newKey.length > 128) {
      res.status(400).json({
        error: 'INVALID_ADMIN_KEY_FORMAT',
        message: 'กรุณากำหนด KEY ADMIN ใหม่ความยาว 4–128 ตัวอักษร',
      });
      return;
    }

    const existing = await readStoredAdminKeyRecord();
    if (existing) {
      const ok = await verifyAdminKeyAgainstHash(currentKey, existing.salt, existing.hash);
      if (!ok) {
        res.status(401).json({
          error: 'INVALID_CURRENT_KEY',
          message: 'KEY ADMIN ปัจจุบันไม่ถูกต้อง',
        });
        return;
      }
    }

    const { salt, hash } = await hashAdminKeyWithSalt(newKey);
    const now = Date.now();
    await writeJsonAtomic(
      adminKeyAuthFile,
      {
        version: 1,
        salt,
        hash,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      } satisfies StoredAdminKeyAuth,
      { backgroundCloudSync: true }
    );

    const token = signAdminKeySessionToken();
    safeSetHeader(res, 'Cache-Control', 'no-store, no-cache, must-revalidate');
    res.json({ ok: true, token });
  });

  app.post('/api/admin/key-logout', (req: Request, res: Response) => {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      revokeAdminKeySessionToken(authHeader.slice('Bearer '.length).trim());
    }
    res.json({ ok: true });
  });

  // Protected endpoint verifying Admin Key session or Supabase JWT + 'Admin' / 'Super Admin' role
  app.get('/api/admin/session', requireAdminRole, (req: AuthenticatedRequest, res: Response) => {
    res.json({
      authorized: true,
      user: req.adminUser,
    });
  });

  // List all uploaded media files from Cloudflare R2 + local backup so AdminMediaUploader preserves uploaded library across sessions
  app.get('/api/admin/uploads', requireAdminRole, async (_req: AuthenticatedRequest, res: Response) => {
    try {
      const r2Cfg = getR2Config();
      const byKey = new Map<
        string,
        {
          url: string;
          key: string;
          label: string;
          type: 'image' | 'video' | 'audio';
          size: number;
          storage: 'r2' | 'local';
          mtimeMs: number;
        }
      >();

      if (r2Cfg.configured) {
        const r2Items = await listR2MediaObjects({ maxKeys: 500 });
        for (const item of r2Items) {
          byKey.set(item.key, {
            url: item.url,
            key: item.key,
            label: item.label,
            type: item.type,
            size: item.size,
            storage: 'r2',
            mtimeMs: item.lastModifiedMs,
          });
        }
      }

      for (const dir of [dataUploadsDir, uploadsDir]) {
        const entries = await fs.readdir(dir, { withFileTypes: true }).catch(() => []);
        for (const ent of entries) {
          if (!ent.isFile()) continue;
          const safeKey = normalizeSafeR2ObjectKey(ent.name);
          if (!safeKey || byKey.has(safeKey)) continue;
          const stat = await fs.stat(path.join(dir, ent.name)).catch(() => null);
          byKey.set(safeKey, {
            url: r2Cfg.configured ? buildR2PublicUrl(safeKey) : `/uploads/${safeKey}`,
            key: safeKey,
            label: ent.name.replace(/^\d+-/, ''),
            type: detectMediaTypeFromKeyOrMime(safeKey),
            size: stat?.size ?? 0,
            storage: r2Cfg.configured ? 'r2' : 'local',
            mtimeMs: stat?.mtimeMs ?? 0,
          });
        }
      }

      const files = Array.from(byKey.values()).sort((a, b) => b.mtimeMs - a.mtimeMs);
      res.json({
        ok: true,
        r2Configured: r2Cfg.configured,
        r2PublicUrl: r2Cfg.publicUrl,
        files,
      });
    } catch {
      res.json({ ok: true, r2Configured: getR2Config().configured, files: [] });
    }
  });

  // Protected Admin Cloudflare R2 configuration & CORS guide endpoint (no secrets exposed)
  app.get('/api/admin/r2/status', requireAdminRole, (_req: AuthenticatedRequest, res: Response) => {
    const r2Cfg = getR2Config();
    safeSetHeader(res, 'Cache-Control', 'no-store, no-cache, must-revalidate');
    res.json({
      ok: true,
      configured: r2Cfg.configured,
      bucketName: r2Cfg.bucketName,
      publicUrl: r2Cfg.publicUrl,
      endpointHost: r2Cfg.endpointHost,
      region: r2Cfg.region,
      storageClass: r2Cfg.storageClass,
      missingVars: r2Cfg.missingVars,
      recommendedCors: getRecommendedR2CorsRules(),
    });
  });

  // Protected Admin R2 Presigned PUT URL generator for direct browser-to-R2 upload with progress bar
  app.post('/api/admin/r2/presign', requireAdminRole, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const r2Cfg = getR2Config();
      if (!r2Cfg.configured) {
        res.json({
          ok: true,
          configured: false,
          fallbackUploadEndpoint: '/api/admin/upload',
        });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const rawName = typeof body.fileName === 'string' ? body.fileName.trim() : 'upload';
      let rawMime = typeof body.contentType === 'string' ? body.contentType.split(';')[0].trim().toLowerCase() : '';
      const sizeBytes = Number(body.sizeBytes || 0);
      const rawFolder = typeof body.folder === 'string' ? body.folder.trim().toLowerCase() : '';

      if (!ALLOWED_UPLOAD_MIME_EXT[rawMime]) {
        const extMatch = rawName.toLowerCase().match(/\.([a-z0-9]+)$/);
        const fallbackMime = extMatch?.[1] ? EXT_FALLBACK_MIME[extMatch[1]] : undefined;
        if (fallbackMime) {
          rawMime = fallbackMime;
        }
      }
      const ext = ALLOWED_UPLOAD_MIME_EXT[rawMime];
      if (!ext) {
        res.status(400).json({
          error: 'UNSUPPORTED_MEDIA_TYPE',
          message: 'รองรับเฉพาะรูปภาพ (PNG, JPG, WEBP, GIF), วิดีโอ (MP4, WEBM, MOV, M4V) และเสียง (MP3, WAV, M4A, OGG)',
        });
        return;
      }
      if (!Number.isFinite(sizeBytes) || sizeBytes <= 0 || sizeBytes > R2_MEDIA_MAX_BYTES) {
        res.status(400).json({
          error: 'INVALID_FILE_SIZE',
          message: 'ขนาดไฟล์ต้องอยู่ระหว่าง 1 ไบต์ ถึง 50 MB',
        });
        return;
      }

      const safeFolder =
        rawFolder === 'fansub' || rawFolder === 'gallery' || rawFolder === 'uploads'
          ? rawFolder
          : '';
      const safeBase = sanitizeBaseName(rawName);
      const uniqueSuffix = crypto.randomBytes(4).toString('hex');
      const filename = `${Date.now()}-${safeBase}-${uniqueSuffix}.${ext}`;
      const candidateKey = safeFolder ? `${safeFolder}/${filename}` : filename;

      const presign = await createR2PresignedPutUrl({
        objectKey: candidateKey,
        contentType: rawMime,
        expiresInSeconds: 300,
      });
      if (!presign.ok) {
        res.status(502).json({
          error: presign.error,
          message: 'ไม่สามารถสร้างลิงก์อัปโหลดตรงไปยัง Cloudflare R2 ได้',
        });
        return;
      }

      res.json({
        ok: true,
        configured: true,
        uploadUrl: presign.uploadUrl,
        objectKey: presign.objectKey,
        publicUrl: presign.publicUrl,
        headers: presign.headers,
        expiresIn: presign.expiresIn,
      });
    } catch {
      res.status(500).json({
        error: 'PRESIGN_FAILED',
        message: 'ไม่สามารถสร้างลิงก์อัปโหลด Cloudflare R2 ได้',
      });
    }
  });

  // Verify direct browser-to-R2 PUT via HeadObject and record in Supabase media_assets table
  app.post('/api/admin/r2/complete', requireAdminRole, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const rawKey = typeof body.objectKey === 'string' ? body.objectKey.trim() : '';
      const rawMime = typeof body.contentType === 'string' ? body.contentType.split(';')[0].trim().toLowerCase() : '';
      const safeKey = normalizeSafeR2ObjectKey(rawKey);
      if (!safeKey) {
        res.status(400).json({ error: 'INVALID_OBJECT_KEY', message: 'Object Key ไม่ถูกต้อง' });
        return;
      }

      const head = await headR2Object(safeKey);
      if (!head.exists || head.size <= 0 || head.size > R2_MEDIA_MAX_BYTES) {
        res.status(404).json({
          error: 'R2_OBJECT_NOT_FOUND',
          message: 'ไม่พบไฟล์บน Cloudflare R2 หรือขนาดไฟล์ไม่ถูกต้อง',
        });
        return;
      }

      const publicUrl = buildR2PublicUrl(safeKey);
      const mimeType = head.contentType || rawMime || 'application/octet-stream';
      const mediaType = detectMediaTypeFromKeyOrMime(safeKey, mimeType);

      await recordMediaAssetMetadata({
        registryFile: r2RegistryFile,
        supabaseClient: createServerSupabaseClient(),
        objectKey: safeKey,
        publicUrl,
        mimeType,
        sizeBytes: head.size,
        category: safeKey.startsWith('fansub/') ? 'fansub' : 'admin',
        uploadedBy: req.adminUser?.id || req.adminUser?.email || null,
        source: 'r2',
      });

      void appendAdminAuditLog({
        actorId: req.adminUser?.id || '',
        actorEmail: req.adminUser?.email || 'admin',
        actorRole: req.adminUser?.role || 'Admin',
        action: 'media.upload.r2',
        target: safeKey,
        summary: `อัปโหลดไฟล์ไปยัง Cloudflare R2 (${safeKey})`,
      });

      res.json({
        ok: true,
        url: publicUrl,
        objectKey: safeKey,
        publicUrl,
        mediaType,
        size: head.size,
        storage: 'r2',
      });
    } catch {
      res.status(500).json({
        error: 'R2_COMPLETE_FAILED',
        message: 'ไม่สามารถยืนยันไฟล์บน Cloudflare R2 ได้',
      });
    }
  });

  // Delete an uploaded admin media object from Cloudflare R2 + local disk + metadata
  const handleAdminDeleteMedia = async (req: AuthenticatedRequest, res: Response) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const rawKey =
        typeof body.key === 'string'
          ? body.key
          : typeof body.objectKey === 'string'
            ? body.objectKey
            : typeof req.query.key === 'string'
              ? req.query.key
              : '';
      const rawUrl =
        typeof body.url === 'string'
          ? body.url
          : typeof req.query.url === 'string'
            ? req.query.url
            : '';

      const objectKey =
        (rawKey ? normalizeSafeR2ObjectKey(rawKey) : null) ||
        (rawUrl ? extractR2ObjectKeyFromUrl(rawUrl) : null);

      if (!objectKey) {
        res.status(400).json({
          error: 'INVALID_MEDIA_TARGET',
          message: 'ไม่พบ Object Key หรือ URL ของไฟล์ที่ต้องการลบ',
        });
        return;
      }

      const targetUrl = rawUrl || (getR2Config().configured ? buildR2PublicUrl(objectKey) : `/uploads/${objectKey}`);
      await deleteManagedMediaUrls([targetUrl, `/uploads/${objectKey}`]);

      void appendAdminAuditLog({
        actorId: req.adminUser?.id || '',
        actorEmail: req.adminUser?.email || 'admin',
        actorRole: req.adminUser?.role || 'Admin',
        action: 'media.delete',
        target: objectKey,
        summary: `ลบไฟล์สื่อ (${objectKey})`,
      });

      res.json({ ok: true, deletedKey: objectKey });
    } catch {
      res.status(500).json({
        error: 'MEDIA_DELETE_FAILED',
        message: 'ไม่สามารถลบไฟล์สื่อได้ กรุณาลองใหม่อีกครั้ง',
      });
    }
  };
  app.delete('/api/admin/uploads', requireAdminRole, handleAdminDeleteMedia);
  app.delete('/api/admin/r2/object', requireAdminRole, handleAdminDeleteMedia);

  // Protected direct file upload endpoint for images, video clips, and audio teasers (MP3/WAV/M4A/OGG)
  app.post(
    '/api/admin/upload',
    requireAdminRole,
    express.raw({
      type: [
        'image/*',
        'video/mp4',
        'video/webm',
        'video/quicktime',
        'video/x-m4v',
        'video/m4v',
        'video/ogg',
        'audio/*',
        'application/octet-stream',
      ],
      limit: '50mb',
    }),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        req.setTimeout?.(0);
        const headerName =
          typeof req.headers['x-file-name'] === 'string'
            ? decodeURIComponent(req.headers['x-file-name'])
            : 'upload';
        let rawMime = (req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
        if (!ALLOWED_UPLOAD_MIME_EXT[rawMime]) {
          const extMatch = headerName.toLowerCase().match(/\.([a-z0-9]+)$/);
          const fallbackMime = extMatch?.[1] ? EXT_FALLBACK_MIME[extMatch[1]] : undefined;
          if (fallbackMime) {
            rawMime = fallbackMime;
          }
        }
        const ext = ALLOWED_UPLOAD_MIME_EXT[rawMime];
        if (!ext) {
          res.status(400).json({
            error: 'UNSUPPORTED_MEDIA_TYPE',
            message: 'รองรับเฉพาะรูปภาพ (PNG, JPG, WEBP, GIF), วิดีโอ (MP4, WEBM, MOV, M4V) และเสียง (MP3, WAV, M4A, OGG)',
          });
          return;
        }

        if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
          res.status(400).json({
            error: 'EMPTY_FILE',
            message: 'ไม่พบข้อมูลไฟล์ที่อัปโหลด',
          });
          return;
        }

        if (req.body.length > R2_MEDIA_MAX_BYTES) {
          res.status(400).json({
            error: 'FILE_TOO_LARGE',
            message: 'ขนาดไฟล์ต้องไม่เกิน 50 MB',
          });
          return;
        }

        if (['png', 'jpg', 'webp', 'mp4', 'webm'].includes(ext) && !matchesMediaMagicBytes(req.body, ext)) {
          res.status(400).json({
            error: 'INVALID_MEDIA_SIGNATURE',
            message: 'ไฟล์ไม่ถูกต้องหรือไม่ตรงกับนามสกุลไฟล์',
          });
          return;
        }

        const safeBase = sanitizeBaseName(headerName);
        const uniqueSuffix = crypto.randomBytes(4).toString('hex');
        const filename = `${Date.now()}-${safeBase}-${uniqueSuffix}.${ext}`;
        const finalBuffer = rawMime.startsWith('video/')
          ? await remuxMp4FastStart(req.body, ext)
          : req.body;

        const persisted = await persistUploadedMedia(filename, finalBuffer, rawMime, {
          category: 'admin',
          uploadedBy: req.adminUser?.id || req.adminUser?.email || null,
        });

        void appendAdminAuditLog({
          actorId: req.adminUser?.id || '',
          actorEmail: req.adminUser?.email || 'admin',
          actorRole: req.adminUser?.role || 'Admin',
          action: 'media.upload',
          target: persisted.objectKey,
          summary: `อัปโหลดไฟล์สื่อผ่าน Admin (${persisted.objectKey} · ${persisted.storage})`,
        });

        res.json({
          ok: true,
          url: persisted.url,
          objectKey: persisted.objectKey,
          publicUrl: persisted.publicUrl,
          mediaType: detectMediaTypeFromKeyOrMime(filename, rawMime),
          size: finalBuffer.length,
          storage: persisted.storage,
        });
      } catch {
        res.status(500).json({
          error: 'UPLOAD_FAILED',
          message: 'เกิดข้อผิดพลาดในการบันทึกไฟล์ กรุณาลองใหม่อีกครั้ง',
        });
      }
    }
  );

  interface SiteAnalyticsStore {
    totalPageviews: number;
    daily: Record<string, number>;
    paths: Record<string, number>;
    updatedAt: number;
  }

  let analyticsMemoryStore: SiteAnalyticsStore | null = null;
  let analyticsSaveTimer: ReturnType<typeof setTimeout> | null = null;

  const getBangkokTodayIso = (): string =>
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Bangkok',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());

  const readAnalyticsStore = async (): Promise<SiteAnalyticsStore> => {
    if (analyticsMemoryStore) return analyticsMemoryStore;
    const raw = await readCloudBackedJson<Partial<SiteAnalyticsStore>>(analyticsFile, {
      totalPageviews: 0,
      daily: {},
      paths: {},
      updatedAt: Date.now(),
    });
    const daily: Record<string, number> = {};
    if (raw?.daily && typeof raw.daily === 'object' && !Array.isArray(raw.daily)) {
      for (const [k, v] of Object.entries(raw.daily)) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(k) && typeof v === 'number' && Number.isFinite(v) && v >= 0) {
          daily[k] = Math.floor(v);
        }
      }
    }
    const paths: Record<string, number> = {};
    if (raw?.paths && typeof raw.paths === 'object' && !Array.isArray(raw.paths)) {
      for (const [k, v] of Object.entries(raw.paths)) {
        if (
          k.startsWith('/') &&
          k.length <= 120 &&
          !FORBIDDEN_MAP_KEYS.has(k) &&
          typeof v === 'number' &&
          Number.isFinite(v) &&
          v >= 0
        ) {
          paths[k] = Math.floor(v);
        }
      }
    }
    analyticsMemoryStore = {
      totalPageviews:
        typeof raw?.totalPageviews === 'number' && Number.isFinite(raw.totalPageviews) && raw.totalPageviews >= 0
          ? Math.floor(raw.totalPageviews)
          : 0,
      daily,
      paths,
      updatedAt: typeof raw?.updatedAt === 'number' ? raw.updatedAt : Date.now(),
    };
    return analyticsMemoryStore;
  };

  const scheduleAnalyticsPersist = () => {
    if (analyticsSaveTimer) return;
    analyticsSaveTimer = setTimeout(() => {
      analyticsSaveTimer = null;
      if (!analyticsMemoryStore) return;
      void writeJsonAtomic(analyticsFile, analyticsMemoryStore, {
        skipRelay: true,
        backgroundCloudSync: true,
      }).catch(() => {});
    }, 3500);
    analyticsSaveTimer.unref();
  };

  const computeServerMetricsSummary = async () => {
    const [cmsState, fanBackup, galaxyRaw, contactRaw, analytics] = await Promise.all([
      readCmsStateFile(cmsStateFile).catch(() => ({} as Record<string, unknown>)),
      FEATURE_FLAGS.galleryEnabled
        ? readFanGalleryBackup(fanGalleryBackupFile).catch(() => [])
        : Promise.resolve([]),
      FEATURE_FLAGS.littleGalaxyEnabled
        ? readCloudBackedJson<{ messages?: unknown[] }>(galaxyFile, { messages: [] }).catch(() => ({
            messages: [],
          }))
        : Promise.resolve({ messages: [] }),
      readCloudBackedJson<{ messages?: Array<{ status?: string }> }>(contactMessagesFile, {
        messages: [],
      }).catch(() => ({ messages: [] })),
      readAnalyticsStore().catch(
        (): SiteAnalyticsStore => ({
          totalPageviews: 0,
          daily: {},
          paths: {},
          updatedAt: Date.now(),
        })
      ),
    ]);

    const newsList = Array.isArray(cmsState.news)
      ? (cmsState.news as Array<Record<string, unknown>>)
      : (defaultNewsItems as unknown as Array<Record<string, unknown>>);
    const scheduleList = Array.isArray(cmsState.schedules)
      ? (cmsState.schedules as Array<Record<string, unknown>>)
      : (defaultSchedules as unknown as Array<Record<string, unknown>>);
    const worksList = Array.isArray(cmsState.works)
      ? (cmsState.works as Array<Record<string, unknown>>)
      : (defaultWorkItems as unknown as Array<Record<string, unknown>>);
    const officialGalleryList = Array.isArray(cmsState.galleryItems)
      ? (cmsState.galleryItems as Array<Record<string, unknown>>)
      : (defaultGalleryItems as unknown as Array<Record<string, unknown>>);
    const fanGalleryList = mergeFanGalleryArrays(cmsState.fanGalleryItems, fanBackup);
    const artistList = Array.isArray(cmsState.artists)
      ? (cmsState.artists as Array<Record<string, unknown>>)
      : (defaultArtistMembers as unknown as Array<Record<string, unknown>>);
    const faqsList = Array.isArray(cmsState.faqs)
      ? (cmsState.faqs as Array<Record<string, unknown>>)
      : (defaultFaqs as unknown as Array<Record<string, unknown>>);
    const todayUpdatesList = Array.isArray(cmsState.todayUpdates)
      ? (cmsState.todayUpdates as Array<Record<string, unknown>>)
      : [];

    const publishedNews = newsList.filter((n) => n?.status !== 'draft').length;
    const draftNews = newsList.length - publishedNews;

    const todayIso = getBangkokTodayIso();
    let upcomingEvents = 0;
    let pastEvents = 0;
    for (const ev of scheduleList) {
      const endOrDate =
        typeof ev?.endDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(ev.endDate)
          ? ev.endDate
          : typeof ev?.date === 'string'
            ? ev.date
            : '';
      if (endOrDate && endOrDate < todayIso) {
        pastEvents += 1;
      } else {
        upcomingEvents += 1;
      }
    }

    const engBucket =
      cmsState.engagementMetrics &&
      typeof cmsState.engagementMetrics === 'object' &&
      !Array.isArray(cmsState.engagementMetrics)
        ? (cmsState.engagementMetrics as Record<string, Record<string, Record<string, unknown>>>)
        : {};

    let totalEngagementViews = 0;
    let totalEngagementLikes = 0;
    const sumEngagementScope = (
      items: Array<Record<string, unknown>>,
      scopeKey: 'news' | 'todayUpdates' | 'gallery'
    ) => {
      const scopeMap = engBucket[scopeKey] || {};
      for (const item of items) {
        const id = typeof item?.id === 'string' ? item.id : '';
        const entry = id && Object.hasOwn(scopeMap, id) ? scopeMap[id] : undefined;
        const v =
          typeof entry?.viewsCount === 'number'
            ? entry.viewsCount
            : typeof item?.viewsCount === 'number'
              ? item.viewsCount
              : 0;
        const l =
          typeof entry?.likesCount === 'number'
            ? entry.likesCount
            : typeof item?.likesCount === 'number'
              ? item.likesCount
              : 0;
        if (Number.isFinite(v) && v > 0) totalEngagementViews += v;
        if (Number.isFinite(l) && l > 0) totalEngagementLikes += l;
      }
    };
    sumEngagementScope(newsList, 'news');
    sumEngagementScope(todayUpdatesList, 'todayUpdates');
    sumEngagementScope([...officialGalleryList, ...fanGalleryList], 'gallery');

    const galaxyMessages = Array.isArray((galaxyRaw as { messages?: unknown[] })?.messages)
      ? (galaxyRaw as { messages: Array<Record<string, unknown>> }).messages
      : [];
    const galaxyReports = Array.isArray((galaxyRaw as { reports?: unknown[] })?.reports)
      ? (galaxyRaw as { reports: Array<Record<string, unknown>> }).reports
      : [];
    const openGalaxyReports = galaxyReports.filter((r) => r?.status === 'open').length;

    const contactMessages = Array.isArray(contactRaw?.messages) ? contactRaw.messages : [];
    const unreadContactMessages = contactMessages.filter((m) => m?.status === 'new').length;

    return {
      totalNews: newsList.length,
      publishedNews,
      draftNews,
      totalSchedules: scheduleList.length,
      upcomingEvents,
      pastEvents,
      totalWorks: worksList.length,
      totalGalleryImages: officialGalleryList.length + fanGalleryList.length,
      totalMembers: artistList.length,
      totalFaqs: faqsList.length,
      totalGalaxyStars: galaxyMessages.length,
      openGalaxyReports,
      totalContactMessages: contactMessages.length,
      unreadContactMessages,
      totalPageviews: analytics.totalPageviews,
      todayPageviews: analytics.daily[todayIso] || 0,
      totalEngagementViews,
      totalEngagementLikes,
    };
  };

  // Lightweight public pageview tracking (no PII, rate-limited)
  app.post('/api/analytics/pageview', async (req: Request, res: Response) => {
    try {
      const clientIp = req.ip || 'unknown';
      if (!checkFanUploadRateLimit(`pv:${clientIp}`, 120, 60_000)) {
        res.status(200).json({ ok: true, throttled: true });
        return;
      }
      const rawPath = typeof req.body?.path === 'string' ? req.body.path.trim() : '/';
      const cleanPath = rawPath.split('?')[0].split('#')[0] || '/';
      if (
        !cleanPath.startsWith('/') ||
        cleanPath.length > 120 ||
        cleanPath.startsWith('/admin') ||
        cleanPath.startsWith('/api') ||
        isStaticFileLikePath(cleanPath)
      ) {
        res.status(200).json({ ok: true, ignored: true });
        return;
      }

      const store = await readAnalyticsStore();
      const todayIso = getBangkokTodayIso();
      store.totalPageviews += 1;
      store.daily[todayIso] = (store.daily[todayIso] || 0) + 1;
      const dailyKeys = Object.keys(store.daily).sort();
      if (dailyKeys.length > 45) {
        for (const oldKey of dailyKeys.slice(0, dailyKeys.length - 45)) {
          delete store.daily[oldKey];
        }
      }
      if (!FORBIDDEN_MAP_KEYS.has(cleanPath)) {
        if (Object.hasOwn(store.paths, cleanPath) || Object.keys(store.paths).length < 100) {
          store.paths[cleanPath] = (store.paths[cleanPath] || 0) + 1;
        }
      }
      store.updatedAt = Date.now();
      scheduleAnalyticsPersist();
      res.status(200).json({ ok: true });
    } catch {
      res.status(200).json({ ok: false });
    }
  });

  // Public non-sensitive system diagnostics & content summary endpoint (/status)
  app.get('/api/status', async (_req: Request, res: Response) => {
    try {
      const sbConfig = getSupabaseConfig();
      const mem = process.memoryUsage();
      const [metrics, cmsState] = await Promise.all([
        computeServerMetricsSummary(),
        readCmsStateFile(cmsStateFile).catch(() => ({} as Record<string, unknown>)),
      ]);
      const r2Cfg = getR2Config();
      const authReady = sbConfig.hasClientConfig && sbConfig.hasServerConfig;
      const storageReady = r2Cfg.configured || (sbConfig.hasServerConfig && sbConfig.usesServiceRole);
      const status = authReady ? 'ok' : 'degraded';

      const noticesRaw = Array.isArray(cmsState.systemNotices)
        ? cmsState.systemNotices
        : defaultSystemNotices;
      const notices = noticesRaw.filter(
        (n) => n && typeof n === 'object' && (n as { isVisible?: boolean }).isVisible !== false
      );

      const changelogRaw = Array.isArray(cmsState.changelogEntries)
        ? cmsState.changelogEntries
        : defaultChangelogEntries;
      const changelog = changelogRaw.filter(
        (c) => c && typeof c === 'object' && (c as { isVisible?: boolean }).isVisible !== false
      );

      safeSetHeader(res, 'Cache-Control', 'no-store, no-cache, must-revalidate');
      res.json({
        status,
        checkedAt: new Date().toISOString(),
        uptimeSeconds: Math.round(process.uptime()),
        memoryMb: Math.round((mem.rss / 1024 / 1024) * 10) / 10,
        pillars: {
          website: { status: 'operational', label: 'Website' },
          authentication: {
            status: authReady ? 'operational' : 'degraded',
            label: 'Authentication',
            configured: authReady,
          },
          database: {
            status: storageReady || existsSync(cmsStateFile) ? 'operational' : 'degraded',
            label: 'Database & Storage',
            cloudSynced: storageReady,
          },
          littleGalaxy: FEATURE_FLAGS.littleGalaxyEnabled
            ? {
                status: 'operational',
                label: 'Little Galaxy',
                starCount: metrics.totalGalaxyStars,
              }
            : {
                status: 'degraded',
                label: 'Little Galaxy (Paused)',
                starCount: 0,
                disabled: true,
              },
        },
        services: {
          webApi: { status: 'operational', label: 'Web API & SSR' },
          cmsStore: {
            status: 'operational',
            label: 'Content Engine & Local Backup',
            fileExists: existsSync(cmsStateFile),
          },
          supabaseAuth: {
            status: authReady ? 'operational' : 'degraded',
            label: 'Authentication (Supabase)',
            configured: authReady,
          },
          supabaseStorage: {
            status: storageReady ? 'operational' : 'degraded',
            label: r2Cfg.configured ? 'Cloudflare R2 Media Storage' : 'Cloud Storage Sync',
            configured: storageReady,
          },
          r2Storage: {
            status: r2Cfg.configured ? 'operational' : 'degraded',
            label: 'Cloudflare R2 Media CDN',
            configured: r2Cfg.configured,
          },
          littleGalaxy: FEATURE_FLAGS.littleGalaxyEnabled
            ? {
                status: 'operational',
                label: 'A Little Galaxy 3D',
                starCount: metrics.totalGalaxyStars,
              }
            : {
                status: 'degraded',
                label: 'A Little Galaxy 3D (Paused)',
                starCount: 0,
                disabled: true,
              },
          searchAndSeo: {
            status: 'operational',
            label: 'Search, Sitemap & SEO',
          },
        },
        metrics: {
          totalNews: metrics.totalNews,
          totalSchedules: metrics.totalSchedules,
          totalWorks: metrics.totalWorks,
          totalGalleryItems: metrics.totalGalleryImages,
          totalMembers: metrics.totalMembers,
          totalFaqs: metrics.totalFaqs,
          totalGalaxyStars: metrics.totalGalaxyStars,
        },
        notices,
        changelog,
      });
    } catch {
      res.status(500).json({
        status: 'degraded',
        checkedAt: new Date().toISOString(),
      });
    }
  });

  // Public Client Error Monitoring (rate-limited, non-blocking)
  app.post('/api/client-errors', async (req: Request, res: Response) => {
    try {
      const clientIp = req.ip || 'unknown';
      if (!checkFanUploadRateLimit(`cerr:${clientIp}`, 15, 60_000)) {
        res.status(429).json({ ok: false, error: 'RATE_LIMITED' });
        return;
      }

      const rawMessage = sanitizeFanText(req.body?.message, 400);
      if (!rawMessage) {
        res.status(400).json({ ok: false, error: 'INVALID_ERROR_REPORT' });
        return;
      }

      const rawStack = sanitizeFanText(req.body?.stack, 1200) || undefined;
      const rawPath = sanitizeFanText(req.body?.path, 200) || '/';
      const rawSource = sanitizeFanText(req.body?.source, 80) || 'runtime';

      await appendClientError({
        message: rawMessage,
        stack: rawStack,
        path: rawPath.startsWith('/') ? rawPath : '/',
        source: rawSource,
      });

      res.status(201).json({ ok: true });
    } catch {
      res.status(500).json({ ok: false, error: 'ERROR_LOG_FAILED' });
    }
  });

  // Protected dashboard overview stats endpoint (100% live server-computed data)
  app.get('/api/admin/overview', requireAdminRole, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const metrics = await computeServerMetricsSummary();
      safeSetHeader(res, 'Cache-Control', 'no-store');
      res.json({
        verifiedBy: req.adminUser?.role,
        stats: {
          ...metrics,
          totalQuestions: metrics.totalFaqs,
          pendingContent: metrics.draftNews + metrics.unreadContactMessages + metrics.openGalaxyReports,
        },
        permissions: {
          canManageContent: true,
          canManageUsers: req.adminUser?.role === 'Super Admin',
          canManageMenus: true,
          canManageSettings: req.adminUser?.role === 'Super Admin',
          canManagePermissions: req.adminUser?.role === 'Super Admin',
        },
      });
    } catch {
      res.status(500).json({ error: 'OVERVIEW_LOAD_FAILED' });
    }
  });

  // Super Admin RBAC: List users & roles from Supabase profiles + auth
  app.get(
    '/api/admin/users',
    requireAdminRole,
    requireSuperAdmin,
    async (_req: AuthenticatedRequest, res: Response) => {
      const sbConfig = getSupabaseConfig();
      if (!sbConfig.hasServerConfig || !sbConfig.usesServiceRole) {
        res.json({
          users: [],
          requiresServiceRole: true,
        });
        return;
      }

      const sb = createServerSupabaseClient();
      if (!sb) {
        res.status(503).json({
          error: 'SUPABASE_UNAVAILABLE',
          message: 'ไม่สามารถเชื่อมต่อ Supabase ได้ในขณะนี้',
        });
        return;
      }

      try {
        const { data: profilesData, error: profilesErr } = await withTimeout(
          sb
            .from('profiles')
            .select('id, email, display_name, username, role, avatar_url, created_at, updated_at')
            .order('created_at', { ascending: false })
            .limit(200),
          6000,
          'Profiles query timeout'
        );

        if (profilesErr) {
          res.status(500).json({
            error: 'PROFILES_QUERY_FAILED',
            message: profilesErr.message || 'ไม่สามารถอ่านตาราง profiles ได้',
          });
          return;
        }

        const emailById = new Map<string, string>();
        try {
          const authList = await withTimeout(
            sb.auth.admin.listUsers({ page: 1, perPage: 200 }),
            5000,
            'Auth listUsers timeout'
          );
          for (const u of authList.data?.users || []) {
            if (u.id && u.email) emailById.set(u.id, u.email);
          }
        } catch {
          // Best effort enrichment
        }

        const rows = (Array.isArray(profilesData) ? profilesData : []).map(
          (row: Record<string, unknown>) => {
            const id = typeof row.id === 'string' ? row.id : '';
            const rawRole = typeof row.role === 'string' ? row.role : 'Member';
            return {
              id,
              email:
                (typeof row.email === 'string' && row.email) || emailById.get(id) || '',
              displayName:
                typeof row.display_name === 'string' ? row.display_name : '',
              username: typeof row.username === 'string' ? row.username : '',
              role:
                rawRole === 'Super Admin' || rawRole === 'Admin' || rawRole === 'Member'
                  ? rawRole
                  : 'Member',
              avatarUrl: typeof row.avatar_url === 'string' ? row.avatar_url : null,
              createdAt: typeof row.created_at === 'string' ? row.created_at : null,
              updatedAt: typeof row.updated_at === 'string' ? row.updated_at : null,
            };
          }
        );

        safeSetHeader(res, 'Cache-Control', 'no-store');
        res.json({ users: rows, requiresServiceRole: false });
      } catch {
        res.status(500).json({
          error: 'USERS_FETCH_FAILED',
          message: 'เกิดข้อผิดพลาดระหว่างดึงรายชื่อผู้ใช้',
        });
      }
    }
  );

  // Super Admin RBAC: Update user role safely (prevents self-demotion & validates UUID/role)
  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const ALLOWED_RBAC_ROLES = new Set(['Member', 'Admin', 'Super Admin']);

  app.patch(
    '/api/admin/users/:userId/role',
    requireAdminRole,
    requireSuperAdmin,
    async (req: AuthenticatedRequest, res: Response) => {
      const userId = typeof req.params.userId === 'string' ? req.params.userId.trim() : '';
      const nextRole = typeof req.body?.role === 'string' ? req.body.role.trim() : '';

      if (!UUID_RE.test(userId)) {
        res.status(400).json({ error: 'INVALID_USER_ID', message: 'รหัสผู้ใช้ไม่ถูกต้อง' });
        return;
      }
      if (!ALLOWED_RBAC_ROLES.has(nextRole)) {
        res.status(400).json({ error: 'INVALID_ROLE', message: 'สิทธิ์ที่เลือกไม่ถูกต้อง' });
        return;
      }
      if (req.adminUser?.id === userId) {
        res.status(400).json({
          error: 'CANNOT_CHANGE_OWN_ROLE',
          message: 'ไม่สามารถเปลี่ยนสิทธิ์บัญชีของตนเองได้ เพื่อป้องกันการถูกล็อกออกจากระบบ',
        });
        return;
      }

      const sbConfig = getSupabaseConfig();
      if (!sbConfig.hasServerConfig || !sbConfig.usesServiceRole) {
        res.status(503).json({
          error: 'SERVICE_ROLE_REQUIRED',
          message: 'ต้องตั้งค่า SUPABASE_SERVICE_ROLE_KEY บนเซิร์ฟเวอร์ก่อนแก้ไขสิทธิ์ผู้ใช้',
        });
        return;
      }

      const sb = createServerSupabaseClient();
      if (!sb) {
        res.status(503).json({ error: 'SUPABASE_UNAVAILABLE' });
        return;
      }

      try {
        const nowIso = new Date().toISOString();
        const { data: updatedProfile, error: updateErr } = await withTimeout(
          sb
            .from('profiles')
            .update({ role: nextRole, updated_at: nowIso })
            .eq('id', userId)
            .select('id, email, display_name, username, role, avatar_url, created_at, updated_at')
            .maybeSingle(),
          5000,
          'Profile role update timeout'
        );

        if (updateErr) {
          res.status(500).json({
            error: 'ROLE_UPDATE_FAILED',
            message: updateErr.message || 'ไม่สามารถอัปเดตสิทธิ์ในตาราง profiles ได้',
          });
          return;
        }
        if (!updatedProfile) {
          res.status(404).json({ error: 'USER_NOT_FOUND', message: 'ไม่พบบัญชีผู้ใช้นี้' });
          return;
        }

        try {
          const authLookup = await sb.auth.admin.getUserById(userId);
          const existingUserMeta = authLookup.data?.user?.user_metadata || {};
          const existingAppMeta = authLookup.data?.user?.app_metadata || {};
          await sb.auth.admin.updateUserById(userId, {
            user_metadata: { ...existingUserMeta, role: nextRole },
            app_metadata: { ...existingAppMeta, role: nextRole },
          });
        } catch {
          // Best-effort auth metadata sync
        }

        void appendAdminAuditLog({
          actorId: req.adminUser?.id || '',
          actorEmail: req.adminUser?.email || 'super-admin',
          actorRole: req.adminUser?.role || 'Super Admin',
          action: 'rbac.role_update',
          target: String(updatedProfile.email || userId),
          summary: `เปลี่ยนสิทธิ์ผู้ใช้ ${updatedProfile.email || userId} เป็น ${updatedProfile.role}`,
        });

        res.json({
          ok: true,
          user: {
            id: updatedProfile.id,
            email: updatedProfile.email || '',
            displayName: updatedProfile.display_name || '',
            username: updatedProfile.username || '',
            role: updatedProfile.role,
            avatarUrl: updatedProfile.avatar_url || null,
            createdAt: updatedProfile.created_at || null,
            updatedAt: updatedProfile.updated_at || nowIso,
          },
        });
      } catch {
        res.status(500).json({
          error: 'ROLE_UPDATE_ERROR',
          message: 'เกิดข้อผิดพลาดระหว่างบันทึกสิทธิ์ผู้ใช้',
        });
      }
    }
  );

  // Admin Audit Log endpoint (Admin / Super Admin)
  app.get('/api/admin/audit-log', requireAdminRole, async (_req: AuthenticatedRequest, res: Response) => {
    try {
      const entries = await readAdminAuditLogs();
      safeSetHeader(res, 'Cache-Control', 'no-store');
      res.json({ ok: true, entries });
    } catch {
      res.status(500).json({ ok: false, error: 'AUDIT_LOG_READ_FAILED' });
    }
  });

  // Admin Client Error Logs endpoints
  app.get('/api/admin/client-errors', requireAdminRole, async (_req: AuthenticatedRequest, res: Response) => {
    try {
      const errors = await readClientErrors();
      safeSetHeader(res, 'Cache-Control', 'no-store');
      res.json({ ok: true, errors });
    } catch {
      res.status(500).json({ ok: false, error: 'CLIENT_ERRORS_READ_FAILED' });
    }
  });

  app.delete(
    '/api/admin/client-errors',
    requireAdminRole,
    requireSuperAdmin,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        await withFileLock(clientErrorsFile, async () => {
          await writeJsonAtomic(clientErrorsFile, { errors: [] }, { backgroundCloudSync: true });
        });
        void appendAdminAuditLog({
          actorId: req.adminUser?.id || '',
          actorEmail: req.adminUser?.email || 'super-admin',
          actorRole: req.adminUser?.role || 'Super Admin',
          action: 'errors.clear',
          summary: 'ล้างรายการบันทึก Client Errors ทั้งหมด',
        });
        res.json({ ok: true });
      } catch {
        res.status(500).json({ ok: false, error: 'CLIENT_ERRORS_CLEAR_FAILED' });
      }
    }
  );

  // Super Admin Backup Export (excludes sensitive credential/member secret stores)
  app.get(
    '/api/admin/backup',
    requireAdminRole,
    requireSuperAdmin,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const [cmsState, fanBackup, galaxyRaw, contactRaw, analytics, auditEntries] = await Promise.all([
          readCmsStateFile(cmsStateFile, { bypassCache: true }).catch(() => ({})),
          readFanGalleryBackup(fanGalleryBackupFile, { bypassCache: true }).catch(() => []),
          readCloudBackedJson<Record<string, unknown>>(galaxyFile, { messages: [], reports: [] }).catch(() => ({
            messages: [],
            reports: [],
          })),
          readCloudBackedJson<Record<string, unknown>>(contactMessagesFile, { messages: [] }).catch(() => ({
            messages: [],
          })),
          readAnalyticsStore().catch(() => null),
          readAdminAuditLogs().catch(() => []),
        ]);

        void appendAdminAuditLog({
          actorId: req.adminUser?.id || '',
          actorEmail: req.adminUser?.email || 'super-admin',
          actorRole: req.adminUser?.role || 'Super Admin',
          action: 'backup.export',
          summary: 'ส่งออกไฟล์สำรองข้อมูลเว็บไซต์ (CMS, Gallery, Galaxy, Contact, Audit)',
        });

        safeSetHeader(res, 'Cache-Control', 'no-store');
        res.json({
          ok: true,
          version: '1.0',
          exportedAt: new Date().toISOString(),
          exportedBy: req.adminUser?.email || 'super-admin',
          cmsState,
          fanGalleryBackup: fanBackup,
          littleGalaxy: galaxyRaw,
          contactMessages: contactRaw,
          analytics,
          auditLogCount: auditEntries.length,
        });
      } catch {
        res.status(500).json({
          error: 'BACKUP_EXPORT_FAILED',
          message: 'ไม่สามารถสร้างไฟล์สำรองข้อมูลได้',
        });
      }
    }
  );

  // Super Admin CMS Backup Restore
  app.post(
    '/api/admin/backup/restore',
    requireAdminRole,
    requireSuperAdmin,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const rawBody = req.body;
        const incomingCms =
          rawBody && typeof rawBody === 'object' && !Array.isArray(rawBody)
            ? rawBody.cmsState && typeof rawBody.cmsState === 'object' && !Array.isArray(rawBody.cmsState)
              ? (rawBody.cmsState as Record<string, unknown>)
              : (rawBody as Record<string, unknown>)
            : null;

        if (!incomingCms) {
          res.status(400).json({
            error: 'INVALID_BACKUP_FORMAT',
            message: 'รูปแบบไฟล์สำรองข้อมูลไม่ถูกต้อง',
          });
          return;
        }

        const restoredKeys: string[] = [];
        const now = Date.now();
        await withFileLock(cmsStateFile, async () => {
          const current = await readCmsStateFile(cmsStateFile, { bypassCache: true });
          const currentMeta =
            current._meta && typeof current._meta === 'object' && !Array.isArray(current._meta)
              ? { ...(current._meta as Record<string, number>) }
              : {};
          const nextState: Record<string, unknown> = { ...current };

          for (const [key, value] of Object.entries(incomingCms)) {
            if (!ALLOWED_CMS_KEYS.has(key)) continue;
            if (key === 'siteSettings' && value && typeof value === 'object' && !Array.isArray(value)) {
              nextState[key] = { ...(value as Record<string, unknown>), copyright: LOCKED_SITE_COPYRIGHT };
            } else {
              nextState[key] = value;
            }
            const prevTs = typeof currentMeta[key] === 'number' ? currentMeta[key] : 0;
            currentMeta[key] = Math.max(now, prevTs + 1);
            restoredKeys.push(key);
          }

          if (restoredKeys.length === 0) {
            return;
          }

          nextState._meta = currentMeta;
          nextState._updatedBy = req.adminUser?.email || 'super-admin';
          nextState._updatedAt = now;
          await writeJsonAtomic(cmsStateFile, nextState);
          if ('fanGalleryItems' in nextState && Array.isArray(nextState.fanGalleryItems)) {
            await writeJsonAtomic(fanGalleryBackupFile, nextState.fanGalleryItems);
          }
        });

        if (restoredKeys.length === 0) {
          res.status(400).json({
            error: 'NO_VALID_CMS_KEYS',
            message: 'ไม่พบชุดข้อมูล CMS ที่รองรับการกู้คืนในไฟล์นี้',
          });
          return;
        }

        void appendAdminAuditLog({
          actorId: req.adminUser?.id || '',
          actorEmail: req.adminUser?.email || 'super-admin',
          actorRole: req.adminUser?.role || 'Super Admin',
          action: 'backup.restore',
          target: restoredKeys.join(', '),
          summary: `กู้คืนข้อมูล CMS จากไฟล์สำรอง (${restoredKeys.length} หมวดหมู่)`,
        });

        res.json({
          ok: true,
          restoredKeys,
          restoredAt: now,
        });
      } catch {
        res.status(500).json({
          error: 'BACKUP_RESTORE_FAILED',
          message: 'ไม่สามารถกู้คืนข้อมูลจากไฟล์สำรองได้',
        });
      }
    }
  );

  // Agent-ready & Machine-Readable Endpoints (mounted before Vite & static catch-all)
  app.get('/favicon.ico', async (_req: Request, res: Response) => {
    const logoCandidates = [
      path.resolve(__dirname, 'public', 'favicon.ico'),
      path.resolve(process.cwd(), 'public', 'favicon.ico'),
      path.resolve(__dirname, 'dist', 'favicon.ico'),
    ];
    const iconFile = logoCandidates.find((p) => existsSync(p));
    if (iconFile) {
      safeSetHeader(res, 'Cache-Control', 'public, max-age=86400');
      safeSetHeader(res, 'Content-Type', 'image/x-icon');
      res.sendFile(iconFile, (err) => {
        if (err && !res.headersSent) {
          res.status(404).end();
        }
      });
      return;
    }
    res.status(404).end();
  });

  const sendCachedSeoText = async (
    req: Request,
    res: Response,
    cacheKey: string,
    buildBody: () => Promise<string>,
    contentType: string
  ) => {
    let entry = seoTextResponseCache.get(cacheKey);
    if (!entry || Date.now() - entry.builtAt > CLOUD_CACHE_TTL_MS) {
      const text = await buildBody();
      const raw = Buffer.from(text, 'utf8');
      const etag = `"seo-${crypto.createHash('sha1').update(raw).digest('hex')}"`;
      const { brotli, gzip } = await compressBufferBoth(raw, 4);
      entry = { raw, brotli, gzip, etag, builtAt: Date.now() };
      if (seoTextResponseCache.size >= 32) {
        const oldestKey = seoTextResponseCache.keys().next().value;
        if (oldestKey) seoTextResponseCache.delete(oldestKey);
      }
      seoTextResponseCache.set(cacheKey, entry);
    }
    safeSetHeader(res, 'Cache-Control', 'public, max-age=3600');
    sendCachedBufferResponse(req, res, entry, contentType, 200);
  };

  app.get('/robots.txt', async (req: Request, res: Response) => {
    const origin = resolveSiteOrigin(req);
    await sendCachedSeoText(
      req,
      res,
      `robots:${origin}`,
      async () => buildRobotsTxt(origin),
      'text/plain; charset=utf-8'
    );
  });

  app.get('/sitemap.xml', async (req: Request, res: Response) => {
    const origin = resolveSiteOrigin(req);
    await sendCachedSeoText(
      req,
      res,
      `sitemap:${origin}`,
      async () => {
        const cmsState = await readCmsStateFile(cmsStateFile).catch(() => ({}));
        return buildSitemapXml(origin, cmsState);
      },
      'application/xml; charset=utf-8'
    );
  });

  app.get('/llms.txt', async (req: Request, res: Response) => {
    const origin = resolveSiteOrigin(req);
    await sendCachedSeoText(
      req,
      res,
      `llms:${origin}`,
      async () => {
        const cmsState = await readCmsStateFile(cmsStateFile).catch(() => ({}));
        return buildLlmsTxt(origin, cmsState);
      },
      'text/plain; charset=utf-8'
    );
  });

  app.get('/.well-known/mcp/server-card.json', async (req: Request, res: Response) => {
    const origin = resolveSiteOrigin(req);
    safeSetHeader(res, 'Cache-Control', 'public, max-age=3600');
    safeSetHeader(res, 'Access-Control-Allow-Origin', '*');
    await sendCompressedJson(req, res, buildMcpServerCard(origin));
  });

  app.post('/api/mcp', async (req: Request, res: Response) => {
    try {
      const origin = resolveSiteOrigin(req);
      const cmsState = await readCmsStateFile(cmsStateFile).catch(() => ({}));
      const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const rpcResponse = handleMcpJsonRpc(origin, body, cmsState);
      res.json(rpcResponse);
    } catch {
      res.status(500).json({ jsonrpc: '2.0', id: null, error: { code: -32603, message: 'Internal error' } });
    }
  });

  const resolveOptionalGalaxyMember = async (req: Request) => {
    const token = extractMemberToken(req);
    if (!token) return null;
    const decoded = verifyMemberToken(token);
    if (!decoded) return null;
    try {
      const members = await withTimeout(
        readFanMembersFile(fanMembersFile),
        1500,
        'Member lookup timeout'
      );
      const stored = members.find((m) => m.id === decoded.id);
      if (!stored) {
        return {
          id: decoded.id,
          displayName: decoded.displayName,
        };
      }
      const pub = toPublicMemberUser(stored);
      return {
        id: pub.id,
        displayName: pub.displayName,
      };
    } catch {
      return {
        id: decoded.id,
        displayName: decoded.displayName,
      };
    }
  };

  const getActiveServerSupabaseAdminClient = () => {
    if (isSupabaseCooldownActive()) return null;
    const sbConfig = getSupabaseConfig();
    if (!sbConfig.hasServerConfig || !sbConfig.usesServiceRole) return null;
    return createServerSupabaseClient();
  };

  registerGalaxyRoutes({
    app,
    galaxyFile,
    readCloudBackedJson,
    writeJsonAtomic,
    getSupabaseAdminClient: getActiveServerSupabaseAdminClient,
    resolveOptionalMember: resolveOptionalGalaxyMember,
    requireAdminRole,
    getAdminFromReq: (req: Request) => {
      const a = (req as AuthenticatedRequest).adminUser;
      return a ? { id: a.id, email: a.email, role: a.role } : undefined;
    },
    checkRateLimit: checkFanUploadRateLimit,
    detectSpamKeyword: detectTextSpamOrAdultKeyword,
    sanitizeText: sanitizeFanText,
  });

  registerContactRoutes({
    app,
    contactFile: contactMessagesFile,
    readCloudBackedJson,
    writeJsonAtomic,
    withFileLock,
    requireAdminRole,
    checkRateLimit: checkFanUploadRateLimit,
    detectSpamKeyword: detectTextSpamOrAdultKeyword,
    sanitizeText: sanitizeFanText,
  });

  registerDiceChartRoutes({
    app,
    diceChartFile,
    readCloudBackedJson,
    writeJsonAtomic,
    withFileLock,
    getSupabaseAdminClient: getActiveServerSupabaseAdminClient,
    requireAdminRole,
    getAdminFromReq: (req: Request) => {
      const a = (req as AuthenticatedRequest).adminUser;
      return a ? { id: a.id, email: a.email, role: a.role } : undefined;
    },
    checkRateLimit: checkFanUploadRateLimit,
    sanitizeText: sanitizeFanText,
  });

  registerMvCounterRoutes({
    app,
    mvCounterFile,
    readCloudBackedJson,
    writeJsonAtomic,
    withFileLock,
    getSupabaseAdminClient: getActiveServerSupabaseAdminClient,
    requireAdminRole,
    checkRateLimit: checkFanUploadRateLimit,
    sanitizeText: sanitizeFanText,
  });

  registerFansubRoutes({
    app,
    fansubFile,
    readCloudBackedJson,
    writeJsonAtomic,
    withFileLock,
    requireAdminRole,
    checkRateLimit: checkFanUploadRateLimit,
    sanitizeText: sanitizeFanText,
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API_NOT_FOUND' });
  });

  const isDevLifecycle = process.env.npm_lifecycle_event === 'dev';
  const isRunningTsx = process.execArgv.some((arg) => arg.includes('tsx'));
  const isRunningBundledServer =
    path.basename(process.argv[1] || '').includes('server.bundle') ||
    path.basename(fileURLToPath(import.meta.url)).includes('server.bundle');
  const distIndexExists = existsSync(path.resolve(__dirname, 'dist', 'index.html'));
  const isProductionMode =
    process.env.NODE_ENV === 'production' ||
    ((isRunningBundledServer || process.env.npm_lifecycle_event === 'start') && distIndexExists) ||
    (!isDevLifecycle && !isRunningTsx && distIndexExists);

  const httpServer = http.createServer(app);
  let warmHomeSsrCache: (() => Promise<void>) | null = null;

  if (!isProductionMode) {
    const hmrEnabled = process.env.DISABLE_HMR !== 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrEnabled,
        ws: hmrEnabled ? { server: httpServer } : false,
      },
      appType: 'spa',
    });

    if (!hmrEnabled) {
      app.get('/@vite/client', async (_req: Request, res: Response, next: NextFunction) => {
        try {
          const transformed = await vite.transformRequest('/@vite/client');
          if (!transformed?.code) {
            next();
            return;
          }
          const patched = transformed.code.replace(
            /let wsTransport = createWebSocketModuleRunnerTransport\(\{[\s\S]*?\}\);/,
            'const wsTransport = { async connect() {}, async disconnect() {}, send() {} };'
          );
          safeSetHeader(res, 'Content-Type', 'application/javascript; charset=utf-8');
          safeSetHeader(res, 'Cache-Control', 'no-cache');
          res.send(patched);
        } catch {
          next();
        }
      });
    }

    // Serve Vite assets/modules directly, then handle SSR/Markdown/Link/404 for HTML document routes
    app.use((req: Request, res: Response, next: NextFunction) => {
      const reqPath = normalizeRoutePath(req.path);
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        vite.middlewares(req, res, next);
        return;
      }
      if (isStaticFileLikePath(reqPath)) {
        vite.middlewares(req, res, next);
        return;
      }
      next();
    });

    app.get('*', async (req: Request, res: Response, next: NextFunction) => {
      const pathname = normalizeRoutePath(req.path);
      if (isStaticFileLikePath(pathname)) {
        vite.middlewares(req, res, next);
        return;
      }
      try {
        const origin = resolveSiteOrigin(req);
        const cmsState = await readCmsStateFile(cmsStateFile).catch(() => ({}));
        const isNotFound = !isKnownSpaRoute(pathname, cmsState);
        const statusCode = isNotFound ? 404 : 200;

        const isCrawler = isCrawlerOrBotUserAgent(req.headers['user-agent']);

        safeSetHeader(res, 'Vary', 'Accept, Accept-Encoding, User-Agent');
        safeSetHeader(res, 'Link', buildLinkHeader(origin, pathname));
        safeSetHeader(res, 'Cache-Control', 'no-cache');

        if (acceptsMarkdown(req)) {
          const md = renderMarkdownForRoute(origin, pathname, cmsState, isNotFound);
          await sendTextOrHtmlWithGzip(req, res, statusCode, md, 'text/markdown; charset=utf-8');
          return;
        }

        const sbRuntime = getSupabaseConfig();
        const runtimeClientConfig = sbRuntime.hasClientConfig
          ? { supabaseUrl: sbRuntime.clientUrl, supabaseAnonKey: sbRuntime.anonKey }
          : null;
        const rawTemplate = await fs.readFile(path.resolve(__dirname, 'index.html'), 'utf8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawTemplate);
        const html = injectSeoAndSsrIntoHtml(
          transformed,
          origin,
          pathname,
          cmsState,
          isNotFound,
          runtimeClientConfig,
          { includeVisibleSsrBody: isCrawler }
        );
        await sendTextOrHtmlWithGzip(req, res, statusCode, html, 'text/html; charset=utf-8');
      } catch (err) {
        if (!res.headersSent && !res.writableEnded) {
          vite.middlewares(req, res, next);
        } else {
          next(err);
        }
      }
    });
  } else {
    const candidateDistPaths = [
      path.resolve(__dirname, 'dist'),
      path.resolve(process.cwd(), 'dist'),
    ];
    const distPath =
      candidateDistPaths.find((p) => existsSync(path.join(p, 'index.html'))) ||
      candidateDistPaths[0];
    const assetsPath = path.join(distPath, 'assets');
    const publicPath = existsSync(path.resolve(__dirname, 'public'))
      ? path.resolve(__dirname, 'public')
      : path.resolve(process.cwd(), 'public');

    let cachedDistIndexHtml: string | null = null;
    const readDistIndexTemplate = async (): Promise<string | null> => {
      if (cachedDistIndexHtml) return cachedDistIndexHtml;
      const indexPath = path.join(distPath, 'index.html');
      if (!existsSync(indexPath)) return null;
      cachedDistIndexHtml = await fs.readFile(indexPath, 'utf8');
      return cachedDistIndexHtml;
    };

    // Pre-compressed RAM cache for static JS/CSS/SVG/JSON assets in dist/assets (Brotli + Gzip + 304 ETag)
    const STATIC_RAM_CACHE_MAX_BYTES = 48 * 1024 * 1024;
    const STATIC_RAM_MAX_FILE_BYTES = 3 * 1024 * 1024;
    const COMPRESSIBLE_MIME_BY_EXT: Record<string, string> = {
      '.js': 'application/javascript; charset=utf-8',
      '.mjs': 'application/javascript; charset=utf-8',
      '.css': 'text/css; charset=utf-8',
      '.svg': 'image/svg+xml; charset=utf-8',
      '.json': 'application/json; charset=utf-8',
      '.webmanifest': 'application/manifest+json; charset=utf-8',
    };
    let staticRamCacheBytes = 0;
    const staticAssetRamCache = new Map<string, SerializedPayloadCache & { contentType: string; size: number }>();

    const getOrBuildCompressedAsset = async (
      absFilePath: string,
      contentType: string
    ): Promise<(SerializedPayloadCache & { contentType: string; size: number }) | null> => {
      const existing = staticAssetRamCache.get(absFilePath);
      if (existing) return existing;
      try {
        const stat = await fs.stat(absFilePath);
        if (!stat.isFile() || stat.size > STATIC_RAM_MAX_FILE_BYTES) return null;
        const raw = await fs.readFile(absFilePath);
        const { brotli, gzip } = await compressBufferBoth(raw, 4);
        const etag = `"sa-${Math.round(stat.mtimeMs).toString(36)}-${stat.size.toString(36)}"`;
        const entrySize = raw.length + (brotli?.length ?? 0) + (gzip?.length ?? 0);
        while (staticRamCacheBytes + entrySize > STATIC_RAM_CACHE_MAX_BYTES && staticAssetRamCache.size > 0) {
          const oldestKey = staticAssetRamCache.keys().next().value;
          if (!oldestKey) break;
          const oldestVal = staticAssetRamCache.get(oldestKey);
          staticAssetRamCache.delete(oldestKey);
          if (oldestVal) staticRamCacheBytes -= oldestVal.size;
        }
        const entry: SerializedPayloadCache & { contentType: string; size: number } = {
          raw,
          brotli,
          gzip,
          etag,
          builtAt: Date.now(),
          contentType,
          size: entrySize,
        };
        staticAssetRamCache.set(absFilePath, entry);
        staticRamCacheBytes += entrySize;
        return entry;
      } catch {
        return null;
      }
    };

    // Assets are compressed & cached in RAM on first request so boot CPU stays idle for instant HTML TTFB.
    const prewarmStaticAssetsCache = async () => {};

    app.use('/assets', async (req: Request, res: Response, next: NextFunction) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        next();
        return;
      }
      const rel = req.path.replace(/^\/+/, '').replace(/\\/g, '/');
      if (!rel || rel.includes('..')) {
        next();
        return;
      }
      const ext = path.extname(rel).toLowerCase();
      const mime = COMPRESSIBLE_MIME_BY_EXT[ext];
      if (!mime) {
        next();
        return;
      }
      const absPath = path.resolve(assetsPath, rel);
      if (!absPath.startsWith(assetsPath + path.sep)) {
        next();
        return;
      }
      const cached = await getOrBuildCompressedAsset(absPath, mime);
      if (!cached) {
        next();
        return;
      }
      safeSetHeader(res, 'Cache-Control', 'public, max-age=31536000, immutable');
      sendCachedBufferResponse(req, res, cached, cached.contentType);
    });

    app.use(
      '/assets',
      express.static(assetsPath, {
        maxAge: '365d',
        immutable: true,
      })
    );
    app.use(
      express.static(distPath, {
        index: false,
        maxAge: '1h',
        setHeaders: (res, filePath) => {
          const base = path.basename(filePath);
          if (base === 'manifest.webmanifest') {
            res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          } else if (base === 'sw.js' || /^workbox-.*\.js$/i.test(base) || base === 'offline.html') {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          }
        },
      })
    );

    let isAutoBuildingDist = false;
    const ensureBackgroundDistBuild = () => {
      const indexFile = path.join(distPath, 'index.html');
      if (existsSync(indexFile) || isAutoBuildingDist) return;
      const viteCli = path.resolve(__dirname, 'node_modules', 'vite', 'bin', 'vite.js');
      if (!existsSync(viteCli)) return;
      isAutoBuildingDist = true;
      console.log('dist/index.html missing — building frontend in background...');
      const child = spawn(process.execPath, [viteCli, 'build', '--bypass-lock'], {
        cwd: path.dirname(distPath),
        env: {
          ...process.env,
          RAYON_NUM_THREADS: process.env.RAYON_NUM_THREADS || '1',
          UV_THREADPOOL_SIZE: process.env.UV_THREADPOOL_SIZE || '1',
        },
        stdio: 'inherit',
      });
      child.on('exit', () => {
        cachedDistIndexHtml = null;
        staticAssetRamCache.clear();
        staticRamCacheBytes = 0;
        ssrHtmlCache.clear();
        isAutoBuildingDist = false;
        void prewarmStaticAssetsCache();
      });
      child.on('error', () => {
        isAutoBuildingDist = false;
      });
    };
    if (process.env.AUTO_BUILD_DIST === 'true' || !existsSync(path.join(distPath, 'index.html'))) {
      ensureBackgroundDistBuild();
    }

    app.use(express.static(publicPath, { index: false, maxAge: '1d' }));

    warmHomeSsrCache = async () => {
      const templateHtml = await readDistIndexTemplate();
      if (!templateHtml) return;
      const cmsState = await readCmsStateFile(cmsStateFile).catch(() => ({}));
      const sbRuntime = getSupabaseConfig();
      const runtimeClientConfig = sbRuntime.hasClientConfig
        ? { supabaseUrl: sbRuntime.clientUrl, supabaseAnonKey: sbRuntime.anonKey }
        : null;
      const warmOrigins = [`https://prizefordice.com`, `http://127.0.0.1:${PORT}`];
      for (const origin of warmOrigins) {
        const ssrKey = `${origin}|/|html|200`;
        if (ssrHtmlCache.has(ssrKey)) continue;
        const body = injectSeoAndSsrIntoHtml(
          templateHtml,
          origin,
          '/',
          cmsState,
          false,
          runtimeClientConfig,
          { includeVisibleSsrBody: false }
        );
        const raw = Buffer.from(body, 'utf8');
        const etag = `"${crypto.createHash('sha1').update(raw).digest('hex')}"`;
        const { brotli, gzip } = await compressBufferBoth(raw, 4);
        ssrHtmlCache.set(ssrKey, {
          raw,
          brotli,
          gzip,
          etag,
          builtAt: Date.now(),
          statusCode: 200,
          contentType: 'text/html; charset=utf-8',
          linkHeader: buildLinkHeader(origin, '/'),
        });
      }
    };

    app.get('*', async (req: Request, res: Response) => {
      try {
        const pathname = normalizeRoutePath(req.path);
        const origin = resolveSiteOrigin(req);

        // Missing static file (e.g. broken .jpg/.png/.js) returns real 404 instead of SPA HTML
        if (isStaticFileLikePath(pathname) && pathname !== '/index.html') {
          if (!res.headersSent) res.status(404).type('text/plain; charset=utf-8').send('Not Found');
          return;
        }

        const effectivePath = pathname === '/index.html' ? '/' : pathname;
        const isAdminPage = effectivePath === '/admin' || effectivePath.startsWith('/admin/');
        const wantsMd = acceptsMarkdown(req);
        const isCrawler = !wantsMd && isCrawlerOrBotUserAgent(req.headers['user-agent']);
        const needsDynamicCmsCheck =
          effectivePath.startsWith('/news/') || effectivePath.startsWith('/schedule/');
        const preloadedCmsState = needsDynamicCmsCheck
          ? await readCmsStateFile(cmsStateFile).catch(() => ({}))
          : undefined;
        const isNotFound =
          !isKnownSpaRoute(pathname, preloadedCmsState) && pathname !== '/index.html';
        const statusCode = isNotFound ? 404 : 200;
        const ssrKey = `${origin}|${effectivePath}|${wantsMd ? 'md' : isCrawler ? 'bot-html' : 'html'}|${statusCode}`;

        const cachedSsr = !isAdminPage ? ssrHtmlCache.get(ssrKey) : undefined;
        if (cachedSsr && Date.now() - cachedSsr.builtAt < SSR_CACHE_TTL_MS) {
          safeSetHeader(res, 'Vary', 'Accept, Accept-Encoding, User-Agent');
          safeSetHeader(res, 'Link', cachedSsr.linkHeader);
          safeSetHeader(res, 'Cache-Control', 'no-cache');
          sendCachedBufferResponse(req, res, cachedSsr, cachedSsr.contentType, cachedSsr.statusCode);
          return;
        }

        let buildPromise = inFlightSsrBuilds.get(ssrKey);
        if (!buildPromise) {
          buildPromise = (async (): Promise<SsrHtmlCacheEntry | null> => {
            const [cmsState, templateHtml] = await Promise.all([
              preloadedCmsState
                ? Promise.resolve(preloadedCmsState)
                : readCmsStateFile(cmsStateFile).catch(() => ({})),
              wantsMd ? Promise.resolve('md') : readDistIndexTemplate(),
            ]);
            if (!wantsMd && !templateHtml) {
              return null;
            }
            const sbRuntime = getSupabaseConfig();
            const runtimeClientConfig = sbRuntime.hasClientConfig
              ? { supabaseUrl: sbRuntime.clientUrl, supabaseAnonKey: sbRuntime.anonKey }
              : null;
            const linkHeader = buildLinkHeader(origin, effectivePath);
            const contentType = wantsMd
              ? 'text/markdown; charset=utf-8'
              : 'text/html; charset=utf-8';
            const body = wantsMd
              ? renderMarkdownForRoute(origin, effectivePath, cmsState, isNotFound)
              : injectSeoAndSsrIntoHtml(
                  templateHtml as string,
                  origin,
                  effectivePath,
                  cmsState,
                  isNotFound,
                  runtimeClientConfig,
                  { includeVisibleSsrBody: isCrawler }
                );
            const raw = Buffer.from(body, 'utf8');
            const etag = `"${crypto.createHash('sha1').update(raw).digest('hex')}"`;
            const { brotli, gzip } = await compressBufferBoth(raw, 4);
            const entry: SsrHtmlCacheEntry = {
              raw,
              brotli,
              gzip,
              etag,
              builtAt: Date.now(),
              statusCode,
              contentType,
              linkHeader,
            };
            if (!isAdminPage) {
              if (ssrHtmlCache.size >= MAX_SSR_CACHE_ENTRIES) {
                const oldestKey = ssrHtmlCache.keys().next().value;
                if (oldestKey) ssrHtmlCache.delete(oldestKey);
              }
              ssrHtmlCache.set(ssrKey, entry);
            }
            return entry;
          })().finally(() => {
            inFlightSsrBuilds.delete(ssrKey);
          });
          inFlightSsrBuilds.set(ssrKey, buildPromise);
        }

        const builtSsr = await buildPromise;
        if (!builtSsr) {
          ensureBackgroundDistBuild();
          safeSetHeader(res, 'Retry-After', '2');
          if (!res.headersSent) {
            res
              .status(503)
              .send(
                isAutoBuildingDist
                  ? '<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="refresh" content="2"></head><body style="font-family:sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;background:#0d0c12;color:#f4f3f8"><p>กำลังเตรียมหน้าเว็บไซต์สักครู่...</p></body></html>'
                  : 'Application build not found. Run "npm run build" before starting production server.'
              );
          }
          return;
        }

        safeSetHeader(res, 'Vary', 'Accept, Accept-Encoding, User-Agent');
        safeSetHeader(res, 'Link', builtSsr.linkHeader);
        safeSetHeader(
          res,
          'Cache-Control',
          isAdminPage ? 'no-store, no-cache, must-revalidate' : 'no-cache'
        );
        sendCachedBufferResponse(req, res, builtSsr, builtSsr.contentType, builtSsr.statusCode);
      } catch {
        if (!res.headersSent && !res.writableEnded) {
          res.status(500).type('text/plain; charset=utf-8').send('Internal Server Error');
        }
      }
    });
  }

  // Express terminal error handler preventing ERR_HTTP_HEADERS_SENT crashes
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    console.error('Express error:', err instanceof Error ? err.message : err);
    if (res.headersSent || res.writableEnded) {
      next(err);
      return;
    }
    res.status(500).json({ error: 'INTERNAL_SERVER_ERROR' });
  });

  httpServer.keepAliveTimeout = 61_000;
  httpServer.headersTimeout = 65_000;
  httpServer.requestTimeout = 30_000;

  let shuttingDown = false;
  const gracefulShutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[Server] Received ${signal}, closing connections gracefully...`);
    for (const client of cmsSseClients) {
      try {
        client.end();
      } catch {
        // ignore
      }
    }
    cmsSseClients.clear();
    void flushPendingBackgroundCloudSyncs(4000).finally(() => {
      httpServer.close(() => {
        process.exit(0);
      });
    });
    setTimeout(() => {
      process.exit(0);
    }, 5000).unref();
  };
  process.once('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.once('SIGINT', () => gracefulShutdown('SIGINT'));

  httpServer.listen(PORT, HOST, () => {
    console.log(`PRIZE FOR DICE server running on http://${HOST}:${PORT}`);
    // Gently warm local CMS state, homepage SSR HTML cache & API payloads after boot so cold requests stay responsive
    setTimeout(() => {
      void (async () => {
        try {
          const state = await readCmsStateFile(cmsStateFile).catch(
            () => ({} as Record<string, unknown>)
          );
          if (warmHomeSsrCache) {
            await warmHomeSsrCache().catch(() => {});
          }
          cmsVersionResponseCache = await buildSerializedPayload({
            ok: true,
            _updatedAt: state._updatedAt ?? 0,
            _meta: state._meta ?? {},
          });
          setTimeout(() => {
            void (async () => {
              try {
                await readGalleryCommentsMap().catch(() => ({}));
                cmsLiteResponseCache = await buildCmsPayload({ bypassCache: false, lite: true });
              } catch {
                // Non-fatal background warm-up
              }
            })();
          }, 1200).unref();
        } catch {
          // Non-fatal background warm-up
        }
      })();
    }, 50).unref();
  });
}

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Promise Rejection:', reason instanceof Error ? reason.stack || reason.message : reason);
});

process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err instanceof Error ? err.stack || err.message : err);
});

startServer();
