import { createClient, SupabaseClient } from '@supabase/supabase-js';

interface RuntimeSupabaseConfig {
  supabaseUrl?: string;
  supabaseAnonKey?: string;
}

declare global {
  interface Window {
    __PFD_RUNTIME_CONFIG__?: RuntimeSupabaseConfig;
  }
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

function cleanKey(raw?: string): string {
  return (raw?.trim() || '').replace(/^['"]+|['"]+$/g, '').trim();
}

const buildTimeUrl = normalizeSupabaseUrl(import.meta.env.VITE_SUPABASE_URL as string | undefined);
const buildTimeKey = cleanKey(import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined);

let runtimeUrl = '';
let runtimeKey = '';
let cachedClient: SupabaseClient | null = null;
let cachedClientConfigKey = '';
let runtimeHydratePromise: Promise<void> | null = null;

function resolveActiveCredentials(): { url: string; anonKey: string } {
  const windowConfig =
    typeof window !== 'undefined' ? window.__PFD_RUNTIME_CONFIG__ : undefined;
  const winUrl = normalizeSupabaseUrl(windowConfig?.supabaseUrl);
  const winKey = cleanKey(windowConfig?.supabaseAnonKey);

  const url = runtimeUrl || buildTimeUrl || winUrl;
  const anonKey = runtimeKey || buildTimeKey || winKey;
  return { url, anonKey };
}

export function setRuntimeSupabaseConfig(config?: RuntimeSupabaseConfig | null): void {
  if (!config) return;
  const nextUrl = normalizeSupabaseUrl(config.supabaseUrl);
  const nextKey = cleanKey(config.supabaseAnonKey);
  if (nextUrl) runtimeUrl = nextUrl;
  if (nextKey) runtimeKey = nextKey;

  const nextSignature = `${nextUrl}|${nextKey}`;
  if (cachedClient && nextUrl && nextKey && cachedClientConfigKey !== nextSignature) {
    cachedClient = null;
    cachedClientConfigKey = '';
  }
}

export function isSupabaseClientConfigured(): boolean {
  const { url, anonKey } = resolveActiveCredentials();
  return Boolean(url && anonKey);
}

const memoryFallbackStorage = new Map<string, string>();

const safeAuthStorage = {
  getItem(key: string): string | null {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage.getItem(key);
      }
    } catch {
      // Fallback when third-party storage is restricted in iframe
    }
    return memoryFallbackStorage.get(key) ?? null;
  },
  setItem(key: string, value: string): void {
    memoryFallbackStorage.set(key, value);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, value);
      }
    } catch {
      // Fallback when third-party storage is restricted in iframe
    }
  },
  removeItem(key: string): void {
    memoryFallbackStorage.delete(key);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(key);
      }
    } catch {
      // Fallback when third-party storage is restricted in iframe
    }
  },
};

export function getSupabaseClient(): SupabaseClient | null {
  const { url, anonKey } = resolveActiveCredentials();
  if (!url || !anonKey) {
    return null;
  }

  const signature = `${url}|${anonKey}`;
  if (!cachedClient || cachedClientConfigKey !== signature) {
    try {
      cachedClient = createClient(url, anonKey, {
        auth: {
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: true,
          storage: safeAuthStorage,
        },
      });
      cachedClientConfigKey = signature;
    } catch {
      return null;
    }
  }

  return cachedClient;
}

export async function ensureSupabaseClient(): Promise<SupabaseClient | null> {
  const existing = getSupabaseClient();
  if (existing) {
    return existing;
  }

  if (typeof window === 'undefined') {
    return null;
  }

  if (!runtimeHydratePromise) {
    runtimeHydratePromise = fetch('/api/admin/config-status', { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) return;
        const payload = (await res.json().catch(() => null)) as {
          clientConfig?: RuntimeSupabaseConfig | null;
        } | null;
        if (payload?.clientConfig) {
          setRuntimeSupabaseConfig(payload.clientConfig);
        }
      })
      .catch(() => {
        // Ignore transient config hydration failure
      })
      .finally(() => {
        runtimeHydratePromise = null;
      });
  }

  await runtimeHydratePromise;
  return getSupabaseClient();
}
