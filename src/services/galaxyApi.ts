import type {
  GalaxyAdminOverviewResponse,
  GalaxyMessageStar,
  GalaxyMessagesResponse,
  GalaxyStreamEvent,
} from '../types/galaxy';

const GALAXY_CACHE_STORAGE_KEY = 'pfd_galaxy_cache_v1';
const GALAXY_MY_STARS_KEY = 'pfd_my_galaxy_star_ids_v1';
const MAX_PERSISTED_CACHE_STARS = 150;
const MAX_SAVED_MY_STAR_IDS = 50;

interface PersistedGalaxyCache extends GalaxyMessagesResponse {
  cachedAt: number;
}

let memoryGalaxyCache: PersistedGalaxyCache | null = null;
let inFlightDefaultFetch: Promise<GalaxyMessagesResponse> | null = null;

function writeGalaxyCache(data: GalaxyMessagesResponse): void {
  const cached: PersistedGalaxyCache = {
    stars: data.stars.slice(0, MAX_PERSISTED_CACHE_STARS),
    totalCount: data.totalCount,
    hasMore: data.hasMore,
    storageMode: data.storageMode,
    cachedAt: Date.now(),
  };
  memoryGalaxyCache = cached;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(GALAXY_CACHE_STORAGE_KEY, JSON.stringify(cached));
    } catch {
      // Ignore storage quota or private mode failures
    }
  }
}

function appendStarToGalaxyCache(star: GalaxyMessageStar): void {
  const current = getCachedGalaxyMessages();
  if (!current) return;
  if (current.stars.some((s) => s.id === star.id)) return;
  writeGalaxyCache({
    stars: [star, ...current.stars].slice(0, MAX_PERSISTED_CACHE_STARS),
    totalCount: current.totalCount + 1,
    hasMore: current.hasMore || current.stars.length >= MAX_PERSISTED_CACHE_STARS,
    storageMode: current.storageMode,
  });
}

export function getCachedGalaxyMessages(): GalaxyMessagesResponse | null {
  if (memoryGalaxyCache && Array.isArray(memoryGalaxyCache.stars)) {
    return memoryGalaxyCache;
  }
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(GALAXY_CACHE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedGalaxyCache>;
    if (!parsed || !Array.isArray(parsed.stars)) return null;
    const hydrated: PersistedGalaxyCache = {
      stars: parsed.stars,
      totalCount: Number(parsed.totalCount) || parsed.stars.length,
      hasMore: Boolean(parsed.hasMore),
      storageMode:
        parsed.storageMode === 'supabase-postgres'
          ? 'supabase-postgres'
          : 'cloud-storage-fallback',
      cachedAt: Number(parsed.cachedAt) || Date.now(),
    };
    memoryGalaxyCache = hydrated;
    return hydrated;
  } catch {
    return null;
  }
}

export async function prefetchGalaxyMessages(limit = 150): Promise<GalaxyMessagesResponse | null> {
  if (typeof window === 'undefined') return null;
  const cached = memoryGalaxyCache;
  if (cached && Date.now() - cached.cachedAt < 20_000) {
    return cached;
  }
  try {
    return await fetchGalaxyMessages({ limit, offset: 0 });
  } catch {
    return getCachedGalaxyMessages();
  }
}

function buildHeaders(token?: string | null, hasJson = false): Record<string, string> {
  const h: Record<string, string> = {};
  if (hasJson) h['Content-Type'] = 'application/json';
  if (token) h.Authorization = `Bearer ${token}`;
  return h;
}

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `HTTP_${res.status}`);
  }
  return data;
}

export async function fetchGalaxyMessages(params?: {
  limit?: number;
  offset?: number;
}): Promise<GalaxyMessagesResponse> {
  const limit = params?.limit ?? 150;
  const offset = params?.offset ?? 0;
  const isDefaultTopQuery = offset === 0 && limit === 150;
  if (isDefaultTopQuery && inFlightDefaultFetch) {
    return inFlightDefaultFetch;
  }

  const qs = new URLSearchParams();
  if (params?.limit) qs.set('limit', String(params.limit));
  if (params?.offset) qs.set('offset', String(params.offset));
  const q = qs.toString();
  const url = `/api/galaxy/messages${q ? `?${q}` : ''}`;

  const runFetch = async (): Promise<GalaxyMessagesResponse> => {
    let lastError: unknown = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timeoutId = controller ? window.setTimeout(() => controller.abort(), 7000) : null;
      try {
        const res = await fetch(url, {
          cache: 'no-cache',
          signal: controller?.signal,
        });
        if (timeoutId !== null) window.clearTimeout(timeoutId);
        const data = await parseJsonOrThrow<GalaxyMessagesResponse>(res);
        if (offset === 0) {
          writeGalaxyCache(data);
        }
        return data;
      } catch (err) {
        if (timeoutId !== null) window.clearTimeout(timeoutId);
        lastError = err;
        if (attempt < 2) {
          await new Promise((resolve) => window.setTimeout(resolve, 250 * (attempt + 1)));
        }
      }
    }
    throw lastError instanceof Error ? lastError : new Error('FAILED_TO_LOAD_GALAXY_MESSAGES');
  };

  if (isDefaultTopQuery) {
    inFlightDefaultFetch = runFetch().finally(() => {
      inFlightDefaultFetch = null;
    });
    return inFlightDefaultFetch;
  }
  return runFetch();
}

export async function searchGalaxyMessages(
  query: string,
  options?: { limit?: number; signal?: AbortSignal }
): Promise<GalaxyMessagesResponse> {
  const clean = query.trim();
  if (!clean) {
    return {
      stars: [],
      totalCount: 0,
      hasMore: false,
      storageMode: 'cloud-storage-fallback',
    };
  }
  const qs = new URLSearchParams();
  qs.set('q', clean);
  if (options?.limit) qs.set('limit', String(options.limit));

  const controller = !options?.signal && typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = controller ? window.setTimeout(() => controller.abort(), 8000) : null;
  try {
    const res = await fetch(`/api/galaxy/messages?${qs.toString()}`, {
      cache: 'no-store',
      signal: options?.signal ?? controller?.signal,
    });
    if (timeoutId !== null) window.clearTimeout(timeoutId);
    return await parseJsonOrThrow<GalaxyMessagesResponse>(res);
  } catch (err) {
    if (timeoutId !== null) window.clearTimeout(timeoutId);
    throw err;
  }
}

export function getMyGalaxyStarIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(GALAXY_MY_STARS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === 'string' && /^[a-zA-Z0-9_-]{4,80}$/.test(item))
      .slice(0, MAX_SAVED_MY_STAR_IDS);
  } catch {
    return [];
  }
}

export function saveMyGalaxyStarId(starId: string): string[] {
  if (typeof window === 'undefined' || !/^[a-zA-Z0-9_-]{4,80}$/.test(starId)) {
    return getMyGalaxyStarIds();
  }
  const existing = getMyGalaxyStarIds().filter((id) => id !== starId);
  const next = [starId, ...existing].slice(0, MAX_SAVED_MY_STAR_IDS);
  try {
    window.localStorage.setItem(GALAXY_MY_STARS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota or private mode failures
  }
  return next;
}

export async function fetchMyGalaxyStars(
  memberToken?: string | null,
  localFallbackStars: GalaxyMessageStar[] = []
): Promise<GalaxyMessagesResponse> {
  const ids = getMyGalaxyStarIds();
  if (ids.length === 0 && !memberToken) {
    return {
      stars: [],
      totalCount: 0,
      hasMore: false,
      storageMode: 'cloud-storage-fallback',
    };
  }

  const qs = new URLSearchParams();
  if (ids.length > 0) qs.set('ids', ids.join(','));
  const url = `/api/galaxy/my-stars${qs.toString() ? `?${qs.toString()}` : ''}`;

  try {
    const res = await fetch(url, {
      cache: 'no-store',
      headers: buildHeaders(memberToken),
    });
    return await parseJsonOrThrow<GalaxyMessagesResponse>(res);
  } catch {
    const idSet = new Set(ids);
    const localMatched = localFallbackStars.filter((s) => idSet.has(s.id));
    return {
      stars: localMatched,
      totalCount: localMatched.length,
      hasMore: false,
      storageMode: 'cloud-storage-fallback',
    };
  }
}

export async function submitGalaxyMessage(
  payload: { senderName: string; message: string },
  memberToken?: string | null
): Promise<{ star: GalaxyMessageStar }> {
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId = controller ? window.setTimeout(() => controller.abort(), 18_000) : null;
    try {
      const res = await fetch('/api/galaxy/messages', {
        method: 'POST',
        credentials: 'include',
        headers: buildHeaders(memberToken, true),
        body: JSON.stringify(payload),
        signal: controller?.signal,
      });
      if (timeoutId !== null) window.clearTimeout(timeoutId);

      // Retry once if reverse proxy / cold-start node worker briefly returned 502/503/504
      if ((res.status === 502 || res.status === 503 || res.status === 504) && attempt === 0) {
        await new Promise((resolve) => window.setTimeout(resolve, 650));
        continue;
      }

      const data = await parseJsonOrThrow<{ star: GalaxyMessageStar }>(res);
      saveMyGalaxyStarId(data.star.id);
      appendStarToGalaxyCache(data.star);
      return data;
    } catch (err) {
      if (timeoutId !== null) window.clearTimeout(timeoutId);
      lastError = err;
      const msg = err instanceof Error ? err.message : '';
      const isAbort = err instanceof Error && err.name === 'AbortError';
      const isTransientNetwork =
        !isAbort &&
        (err instanceof TypeError || /failed to fetch|network|load failed|HTTP_50[234]/i.test(msg));
      if (isTransientNetwork && attempt === 0) {
        await new Promise((resolve) => window.setTimeout(resolve, 650));
        continue;
      }
      if (isAbort) {
        throw new Error('REQUEST_TIMEOUT');
      }
      throw err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('FAILED_TO_SAVE_GALAXY_MESSAGE');
}

export async function reportGalaxyMessage(payload: {
  messageId: string;
  reason: string;
}): Promise<{ ok: boolean }> {
  const res = await fetch('/api/galaxy/reports', {
    method: 'POST',
    headers: buildHeaders(null, true),
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow<{ ok: boolean }>(res);
}

export function subscribeGalaxyStream(
  onEvent: (evt: GalaxyStreamEvent) => void,
  onStatusChange?: (connected: boolean) => void
): () => void {
  if (typeof window === 'undefined' || typeof EventSource === 'undefined') {
    onStatusChange?.(false);
    return () => {};
  }
  let es: EventSource | null = null;
  let reconnectTimer: number | null = null;
  let retryDelayMs = 2000;
  let closed = false;

  const closeStream = () => {
    if (reconnectTimer !== null) {
      window.clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    try {
      es?.close();
    } catch {
      // ignore
    }
    es = null;
    onStatusChange?.(false);
  };

  const connect = () => {
    if (closed || es) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    try {
      es = new EventSource('/api/galaxy/stream');
      es.addEventListener('open', () => {
        retryDelayMs = 2000;
        onStatusChange?.(true);
      });
      es.addEventListener('galaxy-update', (msg) => {
        if (closed) return;
        try {
          const parsed = JSON.parse((msg as MessageEvent).data) as GalaxyStreamEvent;
          if (parsed && parsed.type !== 'connected') {
            onEvent(parsed);
          }
        } catch {
          // ignore
        }
      });
      es.onerror = () => {
        closeStream();
        if (closed || (typeof document !== 'undefined' && document.visibilityState === 'hidden')) {
          return;
        }
        const wait = retryDelayMs;
        retryDelayMs = Math.min(20_000, Math.round(retryDelayMs * 1.6));
        reconnectTimer = window.setTimeout(() => {
          reconnectTimer = null;
          connect();
        }, wait);
      };
    } catch {
      es = null;
      onStatusChange?.(false);
    }
  };

  const onVisibility = () => {
    if (closed) return;
    if (document.visibilityState === 'hidden') {
      closeStream();
    } else if (document.visibilityState === 'visible') {
      connect();
    }
  };

  const onPageHide = () => {
    closeStream();
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibility);
  }
  window.addEventListener('pagehide', onPageHide);
  connect();

  return () => {
    closed = true;
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', onVisibility);
    }
    window.removeEventListener('pagehide', onPageHide);
    closeStream();
  };
}

export async function fetchAdminGalaxyOverview(
  adminToken: string
): Promise<GalaxyAdminOverviewResponse> {
  const res = await fetch('/api/admin/galaxy/overview', {
    headers: buildHeaders(adminToken),
    cache: 'no-store',
  });
  return parseJsonOrThrow<GalaxyAdminOverviewResponse>(res);
}

export async function adminModerateGalaxyMessage(
  adminToken: string,
  messageId: string,
  action: 'hide' | 'restore' | 'delete'
): Promise<{ ok: boolean }> {
  const res = await fetch(
    `/api/admin/galaxy/messages/${encodeURIComponent(messageId)}/moderate`,
    {
      method: 'POST',
      headers: buildHeaders(adminToken, true),
      body: JSON.stringify({ action }),
    }
  );
  return parseJsonOrThrow<{ ok: boolean }>(res);
}

export async function adminResolveGalaxyReport(
  adminToken: string,
  reportId: string,
  action: 'hide_target' | 'delete_target' | 'dismiss'
): Promise<{ ok: boolean }> {
  const res = await fetch(
    `/api/admin/galaxy/reports/${encodeURIComponent(reportId)}/resolve`,
    {
      method: 'POST',
      headers: buildHeaders(adminToken, true),
      body: JSON.stringify({ action }),
    }
  );
  return parseJsonOrThrow<{ ok: boolean }>(res);
}

export async function adminBulkDeleteGalaxyMessages(
  adminToken: string,
  payload: { mode: 'samples' | 'hidden' | 'ids'; ids?: string[] }
): Promise<{ ok: boolean; deletedCount: number }> {
  const res = await fetch('/api/admin/galaxy/messages/bulk-delete', {
    method: 'POST',
    headers: buildHeaders(adminToken, true),
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow<{ ok: boolean; deletedCount: number }>(res);
}

export function translateGalaxyError(code: string, isEn = false): string {
  if (isEn) {
    switch (code) {
      case 'RATE_LIMITED':
        return 'You are sending stars a bit quickly—please wait a moment before sending another.';
      case 'SPAM_OR_RESTRICTED_CONTENT':
        return 'Your message contains restricted words or links. Please adjust it gently and try again.';
      case 'DUPLICATE_MESSAGE':
        return 'This message was already sent up into the galaxy. Look around the orbits to find it.';
      case 'ALREADY_REPORTED':
        return 'You have already reported this message. Thank you.';
      case 'INVALID_GALAXY_MESSAGE':
        return 'Please enter your name and a message of at least 3 characters for DICE.';
      case 'REQUEST_TIMEOUT':
      case 'GALAXY_CLOUD_TEMPORARILY_UNAVAILABLE':
        return 'The connection to the galaxy took a bit long. Please tap send again in a moment.';
      default:
        return 'Unable to send your message to the stars right now. Please try again.';
    }
  }

  switch (code) {
    case 'RATE_LIMITED':
      return 'ส่งข้อความถี่เกินไปนิดนึง ลองรอสักครู่แล้วฝากดาวดวงใหม่นะ';
    case 'SPAM_OR_RESTRICTED_CONTENT':
      return 'ข้อความมีคำไม่เหมาะสมหรือลิงก์ต้องห้าม กรุณาปรับข้อความเล็กน้อยนะ';
    case 'DUPLICATE_MESSAGE':
      return 'ข้อความนี้เพิ่งถูกส่งขึ้นไปบนดาวแล้ว ลองมองหาดูในวงโคจรนะ';
    case 'ALREADY_REPORTED':
      return 'คุณได้แจ้งตรวจสอบข้อความนี้ไปแล้ว ขอบคุณนะคะ';
    case 'INVALID_GALAXY_MESSAGE':
      return 'กรุณากรอกชื่อและข้อความถึงน้องไดซ์อย่างน้อย 3 ตัวอักษร';
    case 'REQUEST_TIMEOUT':
    case 'GALAXY_CLOUD_TEMPORARILY_UNAVAILABLE':
      return 'การเชื่อมต่อใช้เวลานานกว่าปกติเล็กน้อย ลองกดส่งใหม่อีกครั้งนะ';
    default:
      return 'ไม่สามารถส่งข้อความขึ้นสู่ดวงดาวได้ในขณะนี้ ลองใหม่อีกครั้งนะ';
  }
}
