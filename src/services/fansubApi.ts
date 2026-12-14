import { DEFAULT_FANSUB_VIDEOS } from '../data/fansubDefaults';
import type { FansubVideo, FansubVideoPayload } from '../types/fansub';

let publicFansubCache: FansubVideo[] | null = null;
let inFlightPublicFetch: Promise<FansubVideo[]> | null = null;

export async function prefetchFansubVideos(): Promise<FansubVideo[]> {
  return fetchPublicFansubVideos();
}

export async function fetchPublicFansubVideos(options?: {
  force?: boolean;
  accessToken?: string | null;
}): Promise<FansubVideo[]> {
  const token = options?.accessToken?.trim() || '';
  if (!options?.force && !token && publicFansubCache) {
    return publicFansubCache;
  }
  if (!options?.force && !token && inFlightPublicFetch) {
    return inFlightPublicFetch;
  }
  const runFetch = async () => {
    try {
      const res = await fetch('/api/fansub/videos', {
        cache: 'no-store',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (res.status === 401 || res.status === 403) {
        publicFansubCache = null;
        return [];
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as { ok?: boolean; videos?: FansubVideo[] };
      const videos = Array.isArray(json.videos) ? json.videos : DEFAULT_FANSUB_VIDEOS;
      publicFansubCache = videos;
      return videos;
    } catch {
      return publicFansubCache ?? DEFAULT_FANSUB_VIDEOS;
    } finally {
      if (!token) {
        inFlightPublicFetch = null;
      }
    }
  };
  if (token) {
    return runFetch();
  }
  inFlightPublicFetch = runFetch();
  return inFlightPublicFetch;
}

export async function fetchAdminFansubVideos(accessToken: string): Promise<FansubVideo[]> {
  const res = await fetch('/api/admin/fansub/videos', {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: 'no-store',
  });
  const json = (await res.json().catch(() => ({}))) as {
    videos?: FansubVideo[];
    message?: string;
  };
  if (!res.ok) {
    throw new Error(json.message || `ไม่สามารถโหลดรายการ FANSUB ได้ (${res.status})`);
  }
  return Array.isArray(json.videos) ? json.videos : [];
}

export async function createFansubVideo(
  accessToken: string,
  payload: FansubVideoPayload
): Promise<FansubVideo> {
  const res = await fetch('/api/admin/fansub/videos', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(payload),
  });
  const json = (await res.json().catch(() => ({}))) as {
    video?: FansubVideo;
    message?: string;
  };
  if (!res.ok || !json.video) {
    throw new Error(json.message || `เพิ่มวิดีโอไม่สำเร็จ (${res.status})`);
  }
  publicFansubCache = null;
  return json.video;
}

export async function updateFansubVideo(
  accessToken: string,
  id: string,
  payload: FansubVideoPayload
): Promise<FansubVideo> {
  const res = await fetch(`/api/admin/fansub/videos/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(payload),
  });
  const json = (await res.json().catch(() => ({}))) as {
    video?: FansubVideo;
    message?: string;
  };
  if (!res.ok || !json.video) {
    throw new Error(json.message || `แก้ไขวิดีโอไม่สำเร็จ (${res.status})`);
  }
  publicFansubCache = null;
  return json.video;
}

export async function deleteFansubVideo(accessToken: string, id: string): Promise<void> {
  const res = await fetch(`/api/admin/fansub/videos/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const json = (await res.json().catch(() => ({}))) as { message?: string };
  if (!res.ok) {
    throw new Error(json.message || `ลบวิดีโอไม่สำเร็จ (${res.status})`);
  }
  publicFansubCache = null;
}

export async function resetFansubDefaults(accessToken: string): Promise<FansubVideo[]> {
  const res = await fetch('/api/admin/fansub/reset-defaults', {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const json = (await res.json().catch(() => ({}))) as {
    videos?: FansubVideo[];
    message?: string;
  };
  if (!res.ok) {
    throw new Error(json.message || `รีเซ็ตข้อมูลตัวอย่างไม่สำเร็จ (${res.status})`);
  }
  publicFansubCache = null;
  return Array.isArray(json.videos) ? json.videos : DEFAULT_FANSUB_VIDEOS;
}
