// Supabase Edge Function: dice-chart-sync
// Scheduled / On-Demand Music Metrics Sync for DICE CHART (YouTube Data API v3 & Spotify Public Charts)
// Deploy via: supabase functions deploy dice-chart-sync

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') || '';
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const YOUTUBE_API_KEY = Deno.env.get('YOUTUBE_API_KEY') || '';

interface HistoryRow {
  song_id: string;
  platform_slug: string;
  metric_value: number | null;
  recorded_at: string;
}

function computePeriodGrowth(historyRows: HistoryRow[], latestValue: number | null) {
  if (latestValue === null || historyRows.length === 0) {
    return { dailyGrowth: null, weeklyGrowth: null, monthlyGrowth: null };
  }
  const now = Date.now();
  const findClosestBefore = (msAgo: number): number | null => {
    const target = now - msAgo;
    let best: HistoryRow | null = null;
    for (const pt of historyRows) {
      if (pt.metric_value === null) continue;
      const t = new Date(pt.recorded_at).getTime();
      if (!Number.isFinite(t)) continue;
      if (t <= target && (!best || t > new Date(best.recorded_at).getTime())) {
        best = pt;
      }
    }
    return best?.metric_value ?? null;
  };

  const dayAgo = findClosestBefore(24 * 3600_000);
  const weekAgo = findClosestBefore(7 * 24 * 3600_000);
  const monthAgo = findClosestBefore(30 * 24 * 3600_000);

  return {
    dailyGrowth: dayAgo !== null ? latestValue - dayAgo : null,
    weeklyGrowth: weekAgo !== null ? latestValue - weekAgo : null,
    monthlyGrowth: monthAgo !== null ? latestValue - monthAgo : null,
  };
}

async function fetchWithRetry(url: string, init?: RequestInit, retries = 2): Promise<Response> {
  let lastError: unknown;
  for (let i = 0; i <= retries; i += 1) {
    try {
      const res = await fetch(url, init);
      if (res.ok || (res.status >= 400 && res.status < 500 && res.status !== 429)) {
        return res;
      }
      lastError = new Error(`HTTP ${res.status}`);
    } catch (err) {
      lastError = err;
    }
    if (i < retries) {
      await new Promise((r) => setTimeout(r, 400 * (i + 1)));
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Request failed');
}

Deno.serve(async (_req) => {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    return new Response(JSON.stringify({ ok: false, error: 'SUPABASE_NOT_CONFIGURED' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
  const nowIso = new Date().toISOString();

  const [
    { data: platforms },
    { data: links },
    { data: songs },
    { data: existingRankings },
    { data: existingHistory },
  ] = await Promise.all([
    supabase.from('platforms').select('*'),
    supabase.from('song_platform_links').select('*').eq('is_active', true),
    supabase.from('songs').select('id, cover_url'),
    supabase.from('chart_rankings').select('*').eq('entry_type', 'api'),
    supabase.from('chart_history').select('song_id, platform_slug, metric_value, recorded_at'),
  ]);

  const songMap = new Map((songs || []).map((s) => [s.id as string, s]));
  const summary: Record<string, unknown> = {};

  // 1. YouTube Data API v3
  const ytPlatform = (platforms || []).find((p) => p.slug === 'youtube');
  if (ytPlatform?.enabled) {
    if (!YOUTUBE_API_KEY) {
      await supabase
        .from('platforms')
        .update({ last_status: 'not_connected', last_error: null, updated_at: nowIso })
        .eq('slug', 'youtube');
      await supabase.from('sync_logs').insert({
        id: `log-yt-${Date.now()}`,
        platform_slug: 'youtube',
        status: 'skipped',
        trigger_type: 'scheduled',
        songs_processed: 0,
        records_updated: 0,
        message: 'YOUTUBE_API_KEY is not configured',
        created_at: nowIso,
      });
      summary.youtube = 'not_connected';
    } else {
      const ytLinks = (links || []).filter((l) => l.platform_slug === 'youtube' && l.platform_track_id);
      const videoIds = ytLinks
        .map((l) => l.platform_track_id as string)
        .filter((id) => /^[a-zA-Z0-9_-]{11}$/.test(id));
      if (videoIds.length === 0) {
        await supabase
          .from('platforms')
          .update({
            last_synced_at: nowIso,
            last_status: 'connected',
            last_error: null,
            updated_at: nowIso,
          })
          .eq('slug', 'youtube');
        await supabase.from('sync_logs').insert({
          id: `log-yt-${Date.now()}`,
          platform_slug: 'youtube',
          status: 'skipped',
          trigger_type: 'scheduled',
          songs_processed: 0,
          records_updated: 0,
          message: 'YouTube API connected but no songs have a YouTube Video ID linked',
          created_at: nowIso,
        });
        summary.youtube = 'no_linked_songs';
      } else {
        try {
          const fetchedItems: Array<{
            id: string;
            statistics?: { viewCount?: string; likeCount?: string; commentCount?: string };
            snippet?: {
              thumbnails?: {
                maxres?: { url?: string };
                high?: { url?: string };
                medium?: { url?: string };
              };
            };
          }> = [];

          for (let i = 0; i < videoIds.length; i += 50) {
            const batch = videoIds.slice(i, i + 50);
            const url = `https://www.googleapis.com/youtube/v3/videos?part=statistics,snippet&id=${encodeURIComponent(
              batch.join(',')
            )}&key=${encodeURIComponent(YOUTUBE_API_KEY)}`;
            const res = await fetchWithRetry(url);
            if (!res.ok) throw new Error(`YouTube API HTTP ${res.status}`);
            const payload = await res.json();
            if (Array.isArray(payload.items)) {
              fetchedItems.push(...payload.items);
            }
          }

          let updated = 0;
          const ranked = fetchedItems
            .map((vid) => {
              const link = ytLinks.find((l) => l.platform_track_id === vid.id);
              if (!link) return null;
              const thumb =
                vid.snippet?.thumbnails?.maxres?.url ||
                vid.snippet?.thumbnails?.high?.url ||
                vid.snippet?.thumbnails?.medium?.url ||
                null;
              return {
                songId: link.song_id as string,
                views: Number(vid.statistics?.viewCount || 0),
                likes: Number(vid.statistics?.likeCount || 0),
                comments: Number(vid.statistics?.commentCount || 0),
                thumbnail: thumb,
              };
            })
            .filter((x): x is NonNullable<typeof x> => x !== null)
            .sort((a, b) => b.views - a.views);

          const ytPrevRankings = (existingRankings || []).filter(
            (r) => r.platform_slug === 'youtube'
          );

          for (let i = 0; i < ranked.length; i += 1) {
            const row = ranked[i];
            const newRank = i + 1;
            const prevRow = ytPrevRankings.find((r) => r.song_id === row.songId);
            const previousRank = prevRow ? (prevRow.rank as number) : null;
            const peakRank = prevRow ? Math.min(prevRow.peak_rank as number, newRank) : newRank;
            const rankDelta = previousRank !== null ? previousRank - newRank : null;

            const songHist = (existingHistory || []).filter(
              (h) => h.song_id === row.songId && h.platform_slug === 'youtube'
            ) as HistoryRow[];
            const growth = computePeriodGrowth(songHist, row.views);

            const songMeta = songMap.get(row.songId);
            if (
              row.thumbnail &&
              songMeta &&
              (!songMeta.cover_url || String(songMeta.cover_url).startsWith('/src/assets/'))
            ) {
              await supabase
                .from('songs')
                .update({ cover_url: row.thumbnail, updated_at: nowIso })
                .eq('id', row.songId);
            }

            await supabase.from('streaming_statistics').insert({
              id: `stat-yt-${row.songId}-${Date.now()}-${i}`,
              song_id: row.songId,
              platform_slug: 'youtube',
              recorded_at: nowIso,
              youtube_views: row.views,
              youtube_likes: row.likes,
              youtube_comments: row.comments,
              daily_growth: growth.dailyGrowth,
              weekly_growth: growth.weeklyGrowth,
              monthly_growth: growth.monthlyGrowth,
              entry_type: 'api',
              source_note: 'YouTube Data API v3',
            });
            await supabase.from('chart_history').insert({
              id: `hist-yt-${row.songId}-${Date.now()}-${i}`,
              song_id: row.songId,
              platform_slug: 'youtube',
              rank: newRank,
              metric_value: row.views,
              entry_type: 'api',
              recorded_at: nowIso,
            });
            await supabase.from('chart_rankings').upsert({
              id: `rank-yt-api-${row.songId}`,
              song_id: row.songId,
              platform_slug: 'youtube',
              chart_category: 'YouTube Views Ranking',
              country: ytPlatform.country_scope || 'TH',
              timeframe: 'daily',
              rank: newRank,
              previous_rank: previousRank,
              peak_rank: peakRank,
              rank_delta: rankDelta,
              is_new: !prevRow,
              entry_type: 'api',
              metric_label: 'YouTube Views',
              metric_value: row.views,
              source_note: 'YouTube Data API v3',
              recorded_at: nowIso,
            });
            updated += 1;
          }

          await supabase
            .from('platforms')
            .update({
              last_synced_at: nowIso,
              last_status: 'connected',
              last_error: null,
              updated_at: nowIso,
            })
            .eq('slug', 'youtube');
          await supabase.from('sync_logs').insert({
            id: `log-yt-${Date.now()}`,
            platform_slug: 'youtube',
            status: 'success',
            trigger_type: 'scheduled',
            songs_processed: videoIds.length,
            records_updated: updated,
            message: `Synced ${updated} YouTube tracks`,
            created_at: nowIso,
          });
          summary.youtube = { updated };
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'YouTube sync error';
          await supabase
            .from('platforms')
            .update({ last_status: 'error', last_error: msg, updated_at: nowIso })
            .eq('slug', 'youtube');
          await supabase.from('sync_logs').insert({
            id: `log-yt-${Date.now()}`,
            platform_slug: 'youtube',
            status: 'error',
            trigger_type: 'scheduled',
            songs_processed: videoIds.length,
            records_updated: 0,
            message: msg,
            created_at: nowIso,
          });
          summary.youtube = { error: msg };
        }
      }
    }
  }

  // 2. Spotify Public Charts (No API Key Required; main Node server syncs public TH/Global charts)
  const spPlatform = (platforms || []).find((p) => p.slug === 'spotify');
  if (spPlatform?.enabled) {
    await supabase
      .from('api_connections')
      .update({
        provider_name: 'Spotify Public Charts (No Key Required)',
        auth_mode: 'public_feed',
        updated_at: nowIso,
      })
      .eq('platform_slug', 'spotify');
    await supabase
      .from('platforms')
      .update({
        last_synced_at: nowIso,
        last_status: 'connected',
        last_error: null,
        updated_at: nowIso,
      })
      .eq('slug', 'spotify');
    await supabase.from('sync_logs').insert({
      id: `log-sp-${Date.now()}`,
      platform_slug: 'spotify',
      status: 'success',
      trigger_type: 'scheduled',
      songs_processed: 0,
      records_updated: 0,
      message: 'Spotify Public Charts active (no API key required)',
      created_at: nowIso,
    });
    summary.spotify = 'public_charts_active_no_key_required';
  }

  return new Response(JSON.stringify({ ok: true, syncedAt: nowIso, summary }), {
    headers: { 'Content-Type': 'application/json' },
  });
});
