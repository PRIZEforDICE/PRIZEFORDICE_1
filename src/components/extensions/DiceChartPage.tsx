import {
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Disc3,
  ExternalLink,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { fetchDiceChartOverview, subscribeDiceChartStream } from '../../services/diceChartApi';
import type {
  DiceChartExternalChartEntry,
  DiceChartExternalChartFeed,
  DiceChartOverviewResponse,
} from '../../types/diceChart';
import { resolveOptimizedImageUrl } from '../../utils/assetUrl';
import { DiceMark } from '../DiceMark';
import { ExtensionHeaderBar } from './ExtensionHeaderBar';

interface DiceChartPageProps {
  pathname?: string;
  onNavigate: (path: string) => void;
}

function formatDateTime(iso: string | null | undefined, isEn: boolean): string {
  if (!iso) return isEn ? 'Not synced yet' : 'ยังไม่มีการอัปเดต';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(isEn ? 'en-US' : 'th-TH', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function formatCompactCount(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 10_000) return `${(value / 1_000).toFixed(1)}K`;
  return value.toLocaleString();
}

function formatSignedCompact(value: number): string {
  const abs = Math.abs(value);
  const formatted =
    abs >= 1_000_000
      ? `${(abs / 1_000_000).toFixed(1)}M`
      : abs >= 10_000
        ? `${(abs / 1_000).toFixed(1)}K`
        : abs.toLocaleString();
  return value > 0 ? `+${formatted}` : `-${formatted}`;
}

function SpotifyPlatformMark({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="11" fill="#1DB954" />
      <path
        d="M7.2 9.45c3.2-.95 7-.78 9.85.56M7.95 12.2c2.65-.78 5.65-.62 8 .48M8.65 14.85c2.1-.6 4.45-.48 6.35.38"
        stroke="#FFFFFF"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

function YouTubePlatformMark({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <rect x="2" y="5" width="20" height="14" rx="4.2" fill="#FF0033" />
      <path d="M10.2 9.15L15.4 12l-5.2 2.85V9.15z" fill="#FFFFFF" />
    </svg>
  );
}

function FeedPlatformIcon({
  feed,
  className = 'w-4 h-4',
}: {
  feed: DiceChartExternalChartFeed;
  className?: string;
}) {
  if (feed.platform === 'youtube') {
    return <YouTubePlatformMark className={`${className} shrink-0`} />;
  }
  return <SpotifyPlatformMark className={`${className} shrink-0`} />;
}

function getCategoryMeta(
  feed: DiceChartExternalChartFeed,
  isEn: boolean
): {
  shortLabel: string;
  mobilePlatform: string;
  mobileTimeframe: string;
  timeframeLabel: string;
  metricUnit: string;
} {
  switch (feed.id) {
    case 'spotify-th-daily':
      return {
        shortLabel: isEn ? 'Spotify · Daily' : 'Spotify ไทย · รายวัน',
        mobilePlatform: 'Spotify',
        mobileTimeframe: isEn ? 'Daily' : 'รายวัน',
        timeframeLabel: isEn ? 'Daily Top 100' : 'รายวัน Top 100',
        metricUnit: isEn ? 'Daily Streams' : 'สตรีม / วัน',
      };
    case 'spotify-th-weekly':
      return {
        shortLabel: isEn ? 'Spotify · Weekly' : 'Spotify ไทย · รายสัปดาห์',
        mobilePlatform: 'Spotify',
        mobileTimeframe: isEn ? 'Weekly' : 'รายสัปดาห์',
        timeframeLabel: isEn ? 'Weekly Top 100' : 'รายสัปดาห์ Top 100',
        metricUnit: isEn ? 'Weekly Streams' : 'สตรีม / สัปดาห์',
      };
    case 'youtube-th-weekly':
      return {
        shortLabel: isEn ? 'YouTube · Weekly' : 'YouTube ไทย · รายสัปดาห์',
        mobilePlatform: 'YouTube',
        mobileTimeframe: isEn ? 'Weekly' : 'รายสัปดาห์',
        timeframeLabel: isEn ? 'Weekly Top 100' : 'รายสัปดาห์ Top 100',
        metricUnit:
          feed.entries[0]?.metricLabel === 'YouTube Views'
            ? isEn
              ? 'YouTube Views'
              : 'ยอดวิว MV รวม'
            : isEn
              ? 'Chart Rank'
              : 'อันดับชาร์ต',
      };
    default:
      return {
        shortLabel: feed.title,
        mobilePlatform: feed.platform === 'youtube' ? 'YouTube' : 'Spotify',
        mobileTimeframe:
          feed.timeframe === 'weekly'
            ? isEn
              ? 'Weekly'
              : 'รายสัปดาห์'
            : isEn
              ? 'Daily'
              : 'รายวัน',
        timeframeLabel:
          feed.timeframe === 'weekly'
            ? isEn
              ? 'Weekly'
              : 'รายสัปดาห์'
            : isEn
              ? 'Daily'
              : 'รายวัน',
        metricUnit: feed.entries[0]?.metricLabel || (isEn ? 'Plays' : 'ยอดเล่น'),
      };
  }
}

function RankDeltaText({
  rankDelta,
  rankDirection,
  isNew,
  isReEntry,
}: {
  rankDelta: number | null;
  rankDirection?: 'up' | 'down' | 'same';
  isNew: boolean;
  isReEntry?: boolean;
}) {
  if (isReEntry) {
    return (
      <span className="text-[11px] font-bold tracking-wide text-[#5B3DF5] dark:text-[#C8B9FF] tabular-nums">
        RE
      </span>
    );
  }
  if (isNew) {
    return (
      <span className="text-[11px] font-bold tracking-wide text-[#5B3DF5] dark:text-[#C8B9FF]">
        NEW
      </span>
    );
  }
  if (rankDelta !== null && rankDelta !== 0) {
    if (rankDelta > 0) {
      return (
        <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
          ↑{rankDelta}
        </span>
      );
    }
    return (
      <span className="text-xs font-bold text-rose-600 dark:text-rose-400 tabular-nums">
        ↓{Math.abs(rankDelta)}
      </span>
    );
  }
  if (rankDirection === 'up') {
    return (
      <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
        ↑
      </span>
    );
  }
  if (rankDirection === 'down') {
    return (
      <span className="text-xs font-bold text-rose-600 dark:text-rose-400">
        ↓
      </span>
    );
  }
  return (
    <span className="text-xs font-medium text-[#8B879B] dark:text-[#8E89A3] tabular-nums">
      —
    </span>
  );
}

function TrackCoverThumb({
  coverUrl,
  youtubeVideoId,
  title,
  size = 'sm',
}: {
  coverUrl?: string;
  youtubeVideoId?: string;
  title: string;
  size?: 'sm' | 'md';
}) {
  const primarySrc = resolveOptimizedImageUrl(coverUrl, 120);
  const ytFallbackSrc =
    youtubeVideoId && /^[a-zA-Z0-9_-]{11}$/.test(youtubeVideoId)
      ? `https://i.ytimg.com/vi/${youtubeVideoId}/hqdefault.jpg`
      : '';
  const [useFallback, setUseFallback] = useState(false);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setUseFallback(false);
    setImgError(false);
  }, [primarySrc, ytFallbackSrc]);

  const activeSrc = !useFallback && primarySrc ? primarySrc : ytFallbackSrc;
  const sizeClass = size === 'md' ? 'w-11 h-11 rounded-xl' : 'w-10 h-10 rounded-lg';

  if (activeSrc && !imgError) {
    return (
      <img
        src={activeSrc}
        alt={title}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => {
          if (!useFallback && ytFallbackSrc && primarySrc !== ytFallbackSrc) {
            setUseFallback(true);
          } else {
            setImgError(true);
          }
        }}
        className={`${sizeClass} object-cover bg-[#F1EEFB] dark:bg-[#221D35] border border-[#E6E3EF] dark:border-[#2C2740] shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} bg-[#F1EEFB] dark:bg-[#221D35] border border-[#E6E3EF] dark:border-[#2C2740] shrink-0 flex items-center justify-center text-[#6D4AFF] dark:text-[#B9A7FF]`}
      aria-hidden="true"
    >
      <Disc3 className="w-4 h-4" />
    </div>
  );
}

function getRankToneClass(rank: number, isDice: boolean): string {
  if (isDice) return 'text-[#5B3DF5] dark:text-[#C8B9FF]';
  if (rank === 1) return 'text-amber-600 dark:text-amber-400';
  if (rank === 2) return 'text-slate-600 dark:text-slate-300';
  if (rank === 3) return 'text-amber-700 dark:text-amber-500';
  return 'text-[#22212A] dark:text-[#F4F3F8]';
}

export function DiceChartPage({ onNavigate }: DiceChartPageProps) {
  const { isEn } = useLanguage();
  const leaderboardTopRef = useRef<HTMLDivElement | null>(null);

  const [overview, setOverview] = useState<DiceChartOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const [selectedFeedId, setSelectedFeedId] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState('');
  const [diceOnly, setDiceOnly] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const loadOverview = useCallback(async (fresh = false) => {
    try {
      if (fresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      const data = await fetchDiceChartOverview(fresh);
      setOverview(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลชาร์ตจริงได้');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview(false);
  }, [loadOverview]);

  useEffect(() => {
    const unsubscribe = subscribeDiceChartStream(() => {
      void loadOverview(true);
    });
    return unsubscribe;
  }, [loadOverview]);

  const feeds = useMemo(() => overview?.externalCharts || [], [overview]);

  useEffect(() => {
    if (feeds.length > 0 && !feeds.some((f) => f.id === selectedFeedId)) {
      setSelectedFeedId(feeds[0].id);
      setPage(1);
    }
  }, [feeds, selectedFeedId]);

  const activeFeed = useMemo(
    () => feeds.find((f) => f.id === selectedFeedId) || feeds[0] || null,
    [feeds, selectedFeedId]
  );

  const activeMeta = useMemo(
    () => (activeFeed ? getCategoryMeta(activeFeed, isEn) : null),
    [activeFeed, isEn]
  );

  const allDicePlacements = useMemo(() => {
    const rows: Array<{
      feedId: string;
      feedShortLabel: string;
      entry: DiceChartExternalChartEntry;
    }> = [];
    for (const feed of feeds) {
      const meta = getCategoryMeta(feed, isEn);
      for (const entry of feed.entries) {
        if (entry.isDiceArtist) {
          rows.push({
            feedId: feed.id,
            feedShortLabel: meta.shortLabel,
            entry,
          });
        }
      }
    }
    rows.sort((a, b) => a.entry.rank - b.entry.rank);
    return rows;
  }, [feeds, isEn]);

  const diceEntriesOnActive = useMemo(
    () => (activeFeed ? activeFeed.entries.filter((e) => e.isDiceArtist) : []),
    [activeFeed]
  );

  const filteredEntries = useMemo(() => {
    if (!activeFeed) return [];
    const q = searchTerm.trim().toLowerCase();
    return activeFeed.entries.filter((entry) => {
      if (diceOnly && !entry.isDiceArtist) return false;
      if (!q) return true;
      return (
        entry.title.toLowerCase().includes(q) ||
        entry.artist.toLowerCase().includes(q) ||
        String(entry.rank).includes(q)
      );
    });
  }, [activeFeed, searchTerm, diceOnly]);

  const totalPages = Math.max(1, Math.ceil(filteredEntries.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const visibleEntries = filteredEntries.slice((safePage - 1) * pageSize, safePage * pageSize);

  const hasPeakCol = activeFeed ? activeFeed.entries.some((e) => e.peakRank !== null) : false;
  const hasStreamsCol = activeFeed ? activeFeed.entries.some((e) => e.metricValue !== null) : false;
  const hasTotalCol = activeFeed ? activeFeed.entries.some((e) => e.totalValue !== null) : false;
  const hasDaysCol = activeFeed ? activeFeed.entries.some((e) => e.daysOnChart !== null) : false;

  const handleSelectFeed = (feedId: string) => {
    setSelectedFeedId(feedId);
    setPage(1);
  };

  const scrollToLeaderboardTop = () => {
    leaderboardTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <section className="pt-20 sm:pt-28 pb-16 sm:pb-24">
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 space-y-5 sm:space-y-6">
        <ExtensionHeaderBar activeSlug="dice-chart" onNavigate={onNavigate} />

        {/* ================================================================ */}
        {/* OPEN EDITORIAL HEADER (NO EXTRA BOX WRAPPERS)                    */}
        {/* ================================================================ */}
        <header className="space-y-3 pb-1">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#6E6B7B] dark:text-[#A19DB2]">
                <DiceMark className="w-4 h-4 shrink-0" pips={1} colorful />
                <span className="font-semibold text-[#6D4AFF] dark:text-[#B9A7FF]">
                  PRIZE FOR DICE
                </span>
                <span aria-hidden="true">·</span>
                <span>{isEn ? 'Thailand Real-Time Charts' : 'ชาร์ตเพลงจริงประเทศไทย'}</span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#22212A] dark:text-[#F4F3F8] [text-wrap:balance]">
                DICE CHART
              </h1>

              <p className="text-xs sm:text-sm text-[#5E5B6C] dark:text-[#A19DB2]">
                {isEn
                  ? 'Real chart rankings in Thailand · Updated '
                  : 'อันดับชาร์ตเพลงจริงในไทย · อัปเดตล่าสุด '}
                <span className="tabular-nums font-medium text-[#22212A] dark:text-[#F4F3F8]">
                  {formatDateTime(overview?.lastUpdated, isEn)}
                </span>
              </p>
            </div>

            <button
              type="button"
              onClick={() => void loadOverview(true)}
              disabled={refreshing}
              className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3.5 sm:px-4 rounded-xl bg-[#6D4AFF] hover:bg-[#5B3DF5] active:scale-[0.98] text-white text-xs sm:text-sm font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${refreshing ? 'animate-spin' : ''}`} />
              <span>{isEn ? 'Refresh' : 'รีเฟรช'}</span>
            </button>
          </div>

          {/* Unboxed Inline DICE Highlights */}
          {!loading && allDicePlacements.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs sm:text-sm text-[#4C4959] dark:text-[#C5C0D8]">
              <span className="font-bold text-[#5B3DF5] dark:text-[#C8B9FF]">
                {isEn ? 'DICE Charting Now:' : 'เพลง DICE ที่ติดชาร์ต:'}
              </span>
              {allDicePlacements.map((item, idx) => (
                <span key={`${item.feedId}-${item.entry.rank}`} className="inline-flex items-center gap-2">
                  {idx > 0 && <span className="text-[#C7C2D8] dark:text-[#423B5C]" aria-hidden="true">/</span>}
                  <button
                    type="button"
                    onClick={() => {
                      handleSelectFeed(item.feedId);
                      scrollToLeaderboardTop();
                    }}
                    className="inline-flex items-center gap-1 font-semibold text-[#22212A] dark:text-[#F4F3F8] hover:text-[#6D4AFF] dark:hover:text-[#C8B9FF] transition-colors cursor-pointer tabular-nums"
                  >
                    <span className="text-[#6D4AFF] dark:text-[#B9A7FF]">#{item.entry.rank}</span>
                    <span>{item.entry.title}</span>
                    <span className="text-xs font-normal text-[#777584] dark:text-[#9893AB]">
                      ({item.feedShortLabel})
                    </span>
                  </button>
                </span>
              ))}
            </div>
          )}
        </header>

        {error && (
          <div className="rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/25 px-4 py-3 text-xs sm:text-sm text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        {/* ================================================================ */}
        {/* SINGLE CLEAN LEADERBOARD WITH DIRECT CATEGORY TABS               */}
        {/* ================================================================ */}
        {loading && !overview ? (
          <div className="rounded-2xl border border-[#E6E3EF] dark:border-[#282438] bg-white/95 dark:bg-[#15131E]/95 p-6 sm:p-10 space-y-3">
            <div className="h-5 w-52 rounded bg-[#EFEBF8] dark:bg-[#241F35] animate-pulse" />
            <div className="h-14 w-full rounded-xl bg-[#F6F4FB] dark:bg-[#1B1828] animate-pulse" />
            <div className="h-14 w-full rounded-xl bg-[#F6F4FB] dark:bg-[#1B1828] animate-pulse" />
            <div className="h-14 w-full rounded-xl bg-[#F6F4FB] dark:bg-[#1B1828] animate-pulse" />
          </div>
        ) : feeds.length === 0 || !activeFeed || !activeMeta ? (
          <div className="rounded-2xl border border-[#E6E3EF] dark:border-[#282438] bg-white/95 dark:bg-[#15131E]/95 p-8 sm:p-10 text-center space-y-2">
            <h2 className="text-base font-bold text-[#22212A] dark:text-[#F4F3F8]">
              {isEn ? 'No Chart Data Available Yet' : 'ยังไม่มีข้อมูลชาร์ตจริงในขณะนี้'}
            </h2>
            <p className="text-xs sm:text-sm text-[#777584] dark:text-[#A19DB2]">
              {isEn
                ? 'Tap Refresh above to fetch the latest Spotify & YouTube Thailand charts.'
                : 'กดปุ่มรีเฟรชด้านบนเพื่อดึงชาร์ตจริงล่าสุดจาก Spotify และ YouTube'}
            </p>
          </div>
        ) : (
          <div ref={leaderboardTopRef} className="scroll-mt-24 space-y-3.5">
            {/* Direct Category Switcher Bar (Clean, No Heavy Cards) */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              {/* Mobile 3-col Thumb Tabs / Desktop Single-Line Segmented Tabs */}
              <div
                className="grid grid-cols-3 sm:inline-flex items-center gap-1.5 sm:gap-1 p-1 rounded-xl bg-[#F1EEF8] dark:bg-[#1B1729] border border-[#E6E3EF] dark:border-[#282438]"
                role="tablist"
                aria-label={isEn ? 'Chart categories' : 'หมวดหมู่ชาร์ต'}
              >
                {feeds.map((feed) => {
                  const isSelected = feed.id === activeFeed.id;
                  const meta = getCategoryMeta(feed, isEn);
                  return (
                    <button
                      key={feed.id}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      onClick={() => handleSelectFeed(feed.id)}
                      className={`min-h-[44px] sm:min-h-[36px] px-2.5 sm:px-3.5 py-1.5 rounded-lg transition-all cursor-pointer flex items-center justify-center sm:justify-start gap-2 ${
                        isSelected
                          ? 'bg-white dark:bg-[#2C2542] text-[#22212A] dark:text-[#F4F3F8] shadow-xs'
                          : 'text-[#6E6B7B] dark:text-[#A19DB2] hover:text-[#22212A] dark:hover:text-[#F4F3F8]'
                      }`}
                    >
                      <FeedPlatformIcon feed={feed} />
                      <span className="hidden sm:inline text-xs font-semibold whitespace-nowrap">
                        {meta.shortLabel}
                      </span>
                      <span className="sm:hidden text-left leading-tight min-w-0">
                        <span className="block text-[11px] font-bold truncate">
                          {meta.mobilePlatform}
                        </span>
                        <span className="block text-[10px] opacity-80 truncate">
                          {meta.mobileTimeframe}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Search + DICE Filter */}
              <div className="flex items-center gap-2 shrink-0">
                <div className="relative flex-1 sm:w-60">
                  <Search
                    className="w-4 h-4 text-[#8B879B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchTerm}
                    onChange={(e) => {
                      setSearchTerm(e.target.value);
                      setPage(1);
                    }}
                    placeholder={isEn ? 'Search song or artist...' : 'ค้นหาเพลง / ศิลปิน...'}
                    aria-label={isEn ? 'Search chart tracks' : 'ค้นหาเพลงในชาร์ต'}
                    className="w-full min-h-[44px] sm:min-h-[38px] pl-9 pr-9 py-2 sm:py-1.5 rounded-xl border border-[#E6E3EF] dark:border-[#2C2740] bg-white dark:bg-[#15131E] text-base sm:text-xs text-[#22212A] dark:text-[#F4F3F8] focus:outline-none focus:border-[#6D4AFF]"
                  />
                  {searchTerm && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchTerm('');
                        setPage(1);
                      }}
                      aria-label={isEn ? 'Clear search' : 'ล้างคำค้นหา'}
                      className="absolute right-0.5 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] sm:min-w-[34px] sm:min-h-[34px] flex items-center justify-center text-[#777584] hover:text-[#22212A] dark:hover:text-[#F4F3F8] cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setDiceOnly((v) => !v);
                    setPage(1);
                  }}
                  className={`min-h-[44px] sm:min-h-[38px] px-3.5 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    diceOnly
                      ? 'bg-[#6D4AFF] text-white border-[#6D4AFF]'
                      : 'bg-white dark:bg-[#15131E] border-[#E6E3EF] dark:border-[#2C2740] text-[#4C4959] dark:text-[#C5C0D8] hover:border-[#6D4AFF]/50'
                  }`}
                >
                  {isEn ? 'DICE Only' : 'เฉพาะ DICE'}
                  {diceEntriesOnActive.length > 0 ? ` (${diceEntriesOnActive.length})` : ''}
                </button>
              </div>
            </div>

            {/* Single Clean Leaderboard Sheet */}
            <div className="rounded-2xl border border-[#E6E3EF] dark:border-[#282438] bg-white/95 dark:bg-[#15131E]/95 overflow-hidden">
              {/* Active Chart Title Line */}
              <div className="px-4 sm:px-6 py-3.5 border-b border-[#ECE9F4] dark:border-[#262235] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <FeedPlatformIcon feed={activeFeed} className="w-5 h-5" />
                  <h2 className="text-sm sm:text-base font-bold text-[#22212A] dark:text-[#F4F3F8] truncate">
                    {activeFeed.title}
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#777584] dark:text-[#A19DB2] tabular-nums">
                  <span>
                    {activeMeta.timeframeLabel}
                    {activeFeed.chartDate
                      ? ` · ${isEn ? 'Date' : 'วันที่'} ${activeFeed.chartDate}`
                      : ''}
                    {` · ${activeFeed.totalEntries.toLocaleString()} ${isEn ? 'tracks' : 'อันดับ'}`}
                  </span>
                  {activeFeed.sourceUrl && (
                    <a
                      href={activeFeed.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#5B3DF5] dark:text-[#C8B9FF] hover:underline"
                    >
                      <span>{isEn ? 'YouTube Charts' : 'ดูชาร์ตต้นทาง'}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>

              {/* Empty Filter State */}
              {visibleEntries.length === 0 ? (
                <div className="py-12 px-4 text-center space-y-3">
                  <p className="text-sm font-medium text-[#5E5B6C] dark:text-[#C5C0D8]">
                    {diceOnly
                      ? isEn
                        ? 'No DICE tracks appeared on this chart round.'
                        : 'ยังไม่มีเพลง DICE ติดอันดับในชาร์ตนี้รอบล่าสุด'
                      : isEn
                        ? 'No tracks matched your search on this chart.'
                        : 'ไม่พบเพลงที่ตรงกับคำค้นหาในชาร์ตนี้'}
                  </p>
                  {(diceOnly || searchTerm) && (
                    <button
                      type="button"
                      onClick={() => {
                        setDiceOnly(false);
                        setSearchTerm('');
                        setPage(1);
                      }}
                      className="inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-xl border border-[#E6E3EF] dark:border-[#2C2740] text-xs font-semibold text-[#4930A8] dark:text-[#C8B9FF] hover:bg-[#FAF8FF] dark:hover:bg-[#1E1A2B] cursor-pointer"
                    >
                      {isEn ? 'Show all tracks' : 'แสดงเพลงทั้งหมดในชาร์ต'}
                    </button>
                  )}
                </div>
              ) : (
                <>
                  {/* MOBILE VIEW: Touch-First List Rows */}
                  <div className="md:hidden divide-y divide-[#F0EEF7] dark:divide-[#231F31]">
                    {visibleEntries.map((entry) => (
                      <div
                        key={`m-${activeFeed.id}-${entry.rank}-${entry.title}`}
                        className={`px-3.5 py-3 flex items-center gap-3 ${
                          entry.isDiceArtist
                            ? 'bg-[#F5F1FF] dark:bg-[#221B3A]/90'
                            : 'bg-transparent'
                        }`}
                      >
                        <div className="w-9 shrink-0 text-center">
                          <div
                            className={`text-base font-bold tabular-nums leading-tight ${getRankToneClass(
                              entry.rank,
                              entry.isDiceArtist
                            )}`}
                          >
                            #{entry.rank}
                          </div>
                          <div className="mt-0.5 leading-none">
                            <RankDeltaText
                              rankDelta={entry.rankDelta}
                              rankDirection={entry.rankDirection}
                              isNew={entry.isNew}
                              isReEntry={entry.isReEntry}
                            />
                          </div>
                        </div>

                        <TrackCoverThumb
                          coverUrl={entry.coverUrl}
                          youtubeVideoId={entry.youtubeVideoId}
                          title={entry.title}
                          size="md"
                        />

                        <div className="min-w-0 flex-1">
                          <a
                            href={entry.externalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`text-[15px] font-semibold leading-snug line-clamp-2 hover:underline ${
                              entry.isDiceArtist
                                ? 'text-[#4930A8] dark:text-[#D5C9FF]'
                                : 'text-[#22212A] dark:text-[#F4F3F8]'
                            }`}
                          >
                            {entry.title}
                            {entry.isDiceArtist && (
                              <span className="ml-1.5 text-[11px] font-bold text-[#6D4AFF] dark:text-[#B9A7FF]">
                                · DICE
                              </span>
                            )}
                          </a>
                          <p className="text-xs text-[#6E6B7B] dark:text-[#A19DB2] truncate mt-0.5">
                            {entry.artist}
                          </p>
                          {(entry.peakRank || entry.daysOnChart || entry.totalValue) && (
                            <p className="text-[11px] text-[#777584] dark:text-[#9893AB] tabular-nums mt-0.5 truncate">
                              {entry.peakRank ? `Peak #${entry.peakRank}` : ''}
                              {entry.peakRank && entry.daysOnChart ? ' · ' : ''}
                              {entry.daysOnChart
                                ? `${entry.daysOnChart} ${
                                    activeFeed.timeframe === 'weekly'
                                      ? isEn
                                        ? 'wks'
                                        : 'สัปดาห์'
                                      : isEn
                                        ? 'days'
                                        : 'วัน'
                                  }`
                                : ''}
                              {(entry.peakRank || entry.daysOnChart) && entry.totalValue ? ' · ' : ''}
                              {entry.totalValue
                                ? `${isEn ? 'Total' : 'สะสม'} ${formatCompactCount(entry.totalValue)}`
                                : ''}
                            </p>
                          )}
                        </div>

                        <div className="shrink-0 flex items-center gap-1.5">
                          {entry.metricValue !== null && (
                            <div className="text-right">
                              <p className="text-xs font-bold text-[#22212A] dark:text-[#F4F3F8] tabular-nums">
                                {formatCompactCount(entry.metricValue)}
                              </p>
                              {entry.metricDelta !== null && entry.metricDelta !== 0 ? (
                                <p
                                  className={`text-[11px] font-medium tabular-nums ${
                                    entry.metricDelta > 0
                                      ? 'text-emerald-700 dark:text-emerald-400'
                                      : 'text-rose-600 dark:text-rose-400'
                                  }`}
                                >
                                  {formatSignedCompact(entry.metricDelta)}
                                </p>
                              ) : (
                                <p className="text-[10px] text-[#8B879B] dark:text-[#8E89A3]">
                                  {activeFeed.platform === 'youtube'
                                    ? isEn
                                      ? 'views'
                                      : 'วิว'
                                    : isEn
                                      ? 'streams'
                                      : 'สตรีม'}
                                </p>
                              )}
                            </div>
                          )}

                          <a
                            href={entry.externalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={isEn ? `Listen to ${entry.title}` : `เปิดฟัง ${entry.title}`}
                            className="min-w-[44px] min-h-[44px] rounded-xl border border-[#E6E3EF] dark:border-[#2E2942] bg-[#FAF9FD] dark:bg-[#1B1827] flex items-center justify-center text-[#5E5B6C] dark:text-[#C5C0D8] active:scale-95 transition-transform"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* DESKTOP VIEW: High-Density Data Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#ECE9F4] dark:border-[#262235] text-xs font-semibold text-[#777584] dark:text-[#9893AB]">
                          <th className="py-3 pl-6 pr-2 w-16 text-center">
                            {isEn ? 'Pos' : 'อันดับ'}
                          </th>
                          <th className="py-3 px-2 w-16 text-center">{isEn ? 'Move' : 'ขยับ'}</th>
                          {hasPeakCol && <th className="py-3 px-2 w-16 text-center">Peak</th>}
                          {hasDaysCol && (
                            <th className="py-3 px-2 w-20 text-center">
                              {activeFeed.timeframe === 'weekly'
                                ? isEn
                                  ? 'Weeks'
                                  : 'สัปดาห์'
                                : isEn
                                  ? 'Days'
                                  : 'วัน'}
                            </th>
                          )}
                          <th className="py-3 px-3">{isEn ? 'Track & Artist' : 'เพลง / ศิลปิน'}</th>
                          {hasStreamsCol && (
                            <th className="py-3 px-3 text-right whitespace-nowrap">
                              {activeMeta.metricUnit}
                            </th>
                          )}
                          {hasTotalCol && (
                            <th className="py-3 px-3 text-right hidden lg:table-cell whitespace-nowrap">
                              {isEn ? 'Total Streams' : 'ยอดสะสม'}
                            </th>
                          )}
                          <th className="py-3 pr-6 pl-2 text-right w-20">
                            {isEn ? 'Open' : 'เปิดฟัง'}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F0EEF7] dark:divide-[#231F31] text-sm">
                        {visibleEntries.map((entry) => (
                          <tr
                            key={`d-${activeFeed.id}-${entry.rank}-${entry.title}`}
                            className={
                              entry.isDiceArtist
                                ? 'bg-[#F5F1FF] dark:bg-[#221B3A]/90 hover:bg-[#EFE8FF] dark:hover:bg-[#292046] transition-colors'
                                : 'hover:bg-[#FAF8FF] dark:hover:bg-[#1B1827] transition-colors'
                            }
                          >
                            <td
                              className={`py-3 pl-6 pr-2 text-center font-bold text-sm tabular-nums ${getRankToneClass(
                                entry.rank,
                                entry.isDiceArtist
                              )}`}
                            >
                              #{entry.rank}
                            </td>
                            <td className="py-3 px-2 text-center">
                              <RankDeltaText
                                rankDelta={entry.rankDelta}
                                rankDirection={entry.rankDirection}
                                isNew={entry.isNew}
                                isReEntry={entry.isReEntry}
                              />
                            </td>
                            {hasPeakCol && (
                              <td className="py-3 px-2 text-center text-xs font-medium text-[#777584] dark:text-[#9893AB] tabular-nums">
                                {entry.peakRank ? `#${entry.peakRank}` : '—'}
                              </td>
                            )}
                            {hasDaysCol && (
                              <td className="py-3 px-2 text-center text-xs text-[#777584] dark:text-[#9893AB] tabular-nums">
                                {entry.daysOnChart ?? '—'}
                              </td>
                            )}
                            <td className="py-3 px-3">
                              <div className="flex items-center gap-3 min-w-0">
                                <TrackCoverThumb
                                  coverUrl={entry.coverUrl}
                                  youtubeVideoId={entry.youtubeVideoId}
                                  title={entry.title}
                                />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <a
                                      href={entry.externalUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className={`font-semibold truncate hover:underline ${
                                        entry.isDiceArtist
                                          ? 'text-[#4930A8] dark:text-[#D5C9FF]'
                                          : 'text-[#22212A] dark:text-[#F4F3F8]'
                                      }`}
                                    >
                                      {entry.title}
                                    </a>
                                    {entry.isDiceArtist && (
                                      <span className="text-[11px] font-bold text-[#6D4AFF] dark:text-[#B9A7FF] shrink-0">
                                        · DICE
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-xs text-[#777584] dark:text-[#A19DB2] truncate">
                                    {entry.artist}
                                  </p>
                                </div>
                              </div>
                            </td>
                            {hasStreamsCol && (
                              <td className="py-3 px-3 text-right whitespace-nowrap">
                                <div className="font-semibold text-[#22212A] dark:text-[#F4F3F8] tabular-nums">
                                  {entry.metricValue !== null ? entry.metricValue.toLocaleString() : '—'}
                                </div>
                                {entry.metricDelta !== null && entry.metricDelta !== 0 && (
                                  <div
                                    className={`text-[11px] font-medium tabular-nums ${
                                      entry.metricDelta > 0
                                        ? 'text-emerald-700 dark:text-emerald-400'
                                        : 'text-rose-600 dark:text-rose-400'
                                    }`}
                                  >
                                    {entry.metricDelta > 0
                                      ? `+${entry.metricDelta.toLocaleString()}`
                                      : entry.metricDelta.toLocaleString()}
                                  </div>
                                )}
                              </td>
                            )}
                            {hasTotalCol && (
                              <td className="py-3 px-3 text-right hidden lg:table-cell text-xs font-medium text-[#5E5B6C] dark:text-[#C5C0D8] tabular-nums whitespace-nowrap">
                                {entry.totalValue !== null ? entry.totalValue.toLocaleString() : '—'}
                              </td>
                            )}
                            <td className="py-3 pr-6 pl-2 text-right whitespace-nowrap">
                              <a
                                href={entry.externalUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center justify-center gap-1 min-h-[36px] px-2.5 rounded-lg border border-[#E6E3EF] dark:border-[#2E2942] text-xs font-medium text-[#5E5B6C] dark:text-[#C5C0D8] hover:text-[#6D4AFF] hover:border-[#6D4AFF]/50 transition-colors"
                                aria-label={isEn ? `Open ${entry.title}` : `เปิดฟัง ${entry.title}`}
                              >
                                <span>{isEn ? 'Play' : 'ฟัง'}</span>
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              {/* Clean Pagination Footer */}
              {(filteredEntries.length > pageSize || visibleEntries.length >= 10) && (
                <div className="px-4 sm:px-6 py-3 border-t border-[#ECE9F4] dark:border-[#262235] bg-[#FAF9FD] dark:bg-[#181523] flex flex-wrap items-center justify-between gap-3 text-xs text-[#777584] dark:text-[#A19DB2]">
                  <span className="tabular-nums">
                    {isEn
                      ? `Showing ${(safePage - 1) * pageSize + 1}–${Math.min(safePage * pageSize, filteredEntries.length)} of ${filteredEntries.length}`
                      : `อันดับ ${(safePage - 1) * pageSize + 1}–${Math.min(safePage * pageSize, filteredEntries.length)} จาก ${filteredEntries.length}`}
                  </span>

                  <div className="flex items-center gap-2 ml-auto">
                    {filteredEntries.length > pageSize && (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={safePage <= 1}
                          onClick={() => {
                            setPage((p) => Math.max(1, p - 1));
                            scrollToLeaderboardTop();
                          }}
                          aria-label={isEn ? 'Previous page' : 'หน้าก่อนหน้า'}
                          className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] px-2.5 rounded-xl border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#15131E] text-[#22212A] dark:text-[#F4F3F8] disabled:opacity-40 cursor-pointer hover:bg-[#F7F6FA] dark:hover:bg-[#1E1A2B] inline-flex items-center justify-center"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <span className="tabular-nums font-semibold text-[#22212A] dark:text-[#F4F3F8] px-1.5">
                          {safePage} / {totalPages}
                        </span>
                        <button
                          type="button"
                          disabled={safePage >= totalPages}
                          onClick={() => {
                            setPage((p) => Math.min(totalPages, p + 1));
                            scrollToLeaderboardTop();
                          }}
                          aria-label={isEn ? 'Next page' : 'หน้าถัดไป'}
                          className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] px-2.5 rounded-xl border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#15131E] text-[#22212A] dark:text-[#F4F3F8] disabled:opacity-40 cursor-pointer hover:bg-[#F7F6FA] dark:hover:bg-[#1E1A2B] inline-flex items-center justify-center"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={scrollToLeaderboardTop}
                      className="md:hidden min-h-[44px] px-3 rounded-xl border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#15131E] text-[#4930A8] dark:text-[#C8B9FF] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Top' : 'ขึ้นด้านบน'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
