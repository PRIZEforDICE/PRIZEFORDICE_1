import type {
  MvCounterAdminResponse,
  MvCounterPublicResponse,
  MvHistoryRange,
  MvTrackRecord,
} from '../types/mvCounter';

async function parseJsonResponse<T>(res: Response): Promise<T> {
  const payload = (await res.json().catch(() => ({}))) as T & {
    error?: string;
    message?: string;
  };
  if (!res.ok) {
    throw new Error(payload?.message || payload?.error || `HTTP ${res.status}`);
  }
  return payload;
}

export async function fetchMvCounterPublic(
  range: MvHistoryRange = '24h'
): Promise<MvCounterPublicResponse> {
  const res = await fetch(`/api/mv-counter?range=${encodeURIComponent(range)}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  return parseJsonResponse<MvCounterPublicResponse>(res);
}

export async function refreshMvCounterNow(
  range: MvHistoryRange = '24h'
): Promise<MvCounterPublicResponse> {
  const res = await fetch(`/api/mv-counter/refresh?range=${encodeURIComponent(range)}`, {
    method: 'POST',
    headers: { Accept: 'application/json' },
  });
  return parseJsonResponse<MvCounterPublicResponse>(res);
}

export function subscribeMvCounterStream(onUpdate: () => void): () => void {
  if (typeof window === 'undefined' || typeof EventSource === 'undefined') {
    return () => undefined;
  }
  let source: EventSource | null = null;
  let closed = false;

  const connect = () => {
    if (closed) return;
    source = new EventSource('/api/mv-counter/stream');
    source.addEventListener('mv-updated', () => {
      onUpdate();
    });
    source.onerror = () => {
      source?.close();
      source = null;
    };
  };

  connect();
  return () => {
    closed = true;
    source?.close();
  };
}

// ============================================================================
// Admin Endpoints (Require Authenticated Admin Token)
// ============================================================================

export async function fetchAdminMvCounterState(
  token: string
): Promise<MvCounterAdminResponse> {
  const res = await fetch('/api/admin/mv-counter/state', {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    },
  });
  return parseJsonResponse<MvCounterAdminResponse>(res);
}

export async function createAdminMvTrack(
  token: string,
  payload: {
    youtubeUrl: string;
    songTitle?: string;
    mvTitle?: string;
    artistName?: string;
    targetViews?: number;
    isActive?: boolean;
  }
): Promise<{ ok: boolean; track: MvTrackRecord }> {
  const res = await fetch('/api/admin/mv-counter/tracks', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse<{ ok: boolean; track: MvTrackRecord }>(res);
}

export async function updateAdminMvTrack(
  token: string,
  id: string,
  payload: Partial<{
    songTitle: string;
    mvTitle: string;
    artistName: string;
    targetViews: number;
    isActive: boolean;
  }>
): Promise<{ ok: boolean; track: MvTrackRecord }> {
  const res = await fetch(`/api/admin/mv-counter/tracks/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse<{ ok: boolean; track: MvTrackRecord }>(res);
}

export async function deleteAdminMvTrack(
  token: string,
  id: string
): Promise<{ ok: boolean }> {
  const res = await fetch(`/api/admin/mv-counter/tracks/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  return parseJsonResponse<{ ok: boolean }>(res);
}

export async function triggerAdminMvRefresh(
  token: string
): Promise<MvCounterAdminResponse> {
  const res = await fetch('/api/admin/mv-counter/refresh', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    },
  });
  return parseJsonResponse<MvCounterAdminResponse>(res);
}

export async function discoverAdminDiceMvs(
  token: string
): Promise<{ ok: boolean; added: number; updated: number; tracks: MvTrackRecord[] }> {
  const res = await fetch('/api/admin/mv-counter/discover', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    },
  });
  return parseJsonResponse<{
    ok: boolean;
    added: number;
    updated: number;
    tracks: MvTrackRecord[];
  }>(res);
}
