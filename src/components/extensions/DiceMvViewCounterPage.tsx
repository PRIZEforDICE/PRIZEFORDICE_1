import {
  Activity,
  AlertTriangle,
  ArrowUpDown,
  BarChart3,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  Film,
  RefreshCw,
  Search,
  Sparkles,
  Target,
  TrendingUp,
  WifiOff,
  Youtube,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  fetchMvCounterPublic,
  refreshMvCounterNow,
  subscribeMvCounterStream,
} from '../../services/mvCounterApi';
import type {
  MvCounterPublicResponse,
  MvHistoryRange,
  MvSortOption,
  MvTrackRecord,
} from '../../types/mvCounter';
import { ExtensionHeaderBar } from './ExtensionHeaderBar';

interface DiceMvViewCounterPageProps {
  onNavigate: (path: string) => void;
}

const RANGE_OPTIONS: { id: MvHistoryRange; label: string }[] = [
  { id: '24h', label: '24 ชั่วโมงล่าสุด' },
  { id: '7d', label: '7 วันล่าสุด' },
  { id: '30d', label: '30 วันล่าสุด' },
];

const SORT_OPTIONS: { id: MvSortOption; label: string }[] = [
  { id: 'views_desc', label: 'ยอดวิวสูงสุด' },
  { id: 'gain_desc', label: 'เพิ่มขึ้นจากรอบก่อนมากสุด' },
  { id: 'progress_desc', label: 'ใกล้ถึงเป้าหมายที่สุด' },
  { id: 'title_asc', label: 'ชื่อเพลง A–Z' },
];

function formatNumber(n: number): string {
  return new Intl.NumberFormat('en-US').format(Math.max(0, Math.round(n)));
}

function formatCompactNumber(n: number): string {
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(Math.round(n));
}

function formatDateTimeTh(iso: string | null | undefined): string {
  if (!iso) return 'ยังไม่มีข้อมูล';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('th-TH', {
    day: '2-digit',
    month: 'short',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function formatAxisTime(iso: string, range: MvHistoryRange): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  if (range === '24h') {
    return d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' });
}

function AnimatedViewCounter({
  value,
  className = '',
}: {
  value: number;
  className?: string;
}) {
  const [displayValue, setDisplayValue] = useState<number>(value);
  const previousRef = useRef<number>(value);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const startVal = previousRef.current;
    const endVal = Math.max(0, Math.round(value));
    if (startVal === endVal) {
      setDisplayValue(endVal);
      return;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      previousRef.current = endVal;
      setDisplayValue(endVal);
      return;
    }

    const duration = 680;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      // Ease-out cubic strictly between previous real snapshot and current real snapshot
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(startVal + (endVal - startVal) * eased);
      setDisplayValue(current);

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        previousRef.current = endVal;
        setDisplayValue(endVal);
      }
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      previousRef.current = endVal;
    };
  }, [value]);

  return <span className={`tabular-nums ${className}`}>{formatNumber(displayValue)}</span>;
}

interface ChartPoint {
  recordedAt: string;
  views: number;
}

function MvGrowthChart({
  points,
  range,
}: {
  points: ChartPoint[];
  range: MvHistoryRange;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const chartStats = useMemo(() => {
    if (points.length === 0) return null;
    const width = 760;
    const height = 240;
    const padLeft = 58;
    const padRight = 18;
    const padTop = 18;
    const padBottom = 34;

    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const values = points.map((p) => p.views);
    const rawMin = Math.min(...values);
    const rawMax = Math.max(...values);
    const spread = rawMax - rawMin;
    const padding = spread > 0 ? spread * 0.14 : Math.max(100, rawMax * 0.002);
    const minVal = Math.max(0, rawMin - padding);
    const maxVal = rawMax + padding;
    const span = Math.max(1, maxVal - minVal);

    const coords = points.map((pt, idx) => {
      const x =
        points.length === 1
          ? padLeft + plotW / 2
          : padLeft + (idx / (points.length - 1)) * plotW;
      const y = padTop + plotH - ((pt.views - minVal) / span) * plotH;
      return { x, y, ...pt };
    });

    const linePath = coords
      .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(' ');
    const areaPath =
      coords.length > 1
        ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(
            padTop + plotH
          ).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
        : '';

    const yTicks = [0, 0.5, 1].map((t) => {
      const val = minVal + span * (1 - t);
      const y = padTop + plotH * t;
      return { val, y };
    });

    const firstVal = points[0].views;
    const lastVal = points[points.length - 1].views;
    const netGain = lastVal - firstVal;

    return {
      width,
      height,
      padLeft,
      padRight,
      padTop,
      padBottom,
      plotW,
      plotH,
      coords,
      linePath,
      areaPath,
      yTicks,
      netGain,
    };
  }, [points]);

  if (!chartStats || points.length < 2) {
    const latestPoint = points[points.length - 1];
    return (
      <div className="rounded-xl border border-dashed border-[#DFD6FF] dark:border-[#392E63] bg-[#FBF9FF] dark:bg-[#191529]/70 px-4 py-8 text-center space-y-2">
        <div className="w-10 h-10 mx-auto rounded-xl bg-[#EFEAFF] dark:bg-[#251D40] text-[#6D4AFF] dark:text-[#C5B7FF] flex items-center justify-center">
          <BarChart3 className="w-5 h-5" />
        </div>
        <p className="text-sm font-semibold text-[#22212A] dark:text-[#F4F3F8]">
          {latestPoint
            ? `บันทึกข้อมูลจริงรอบแรกแล้ว (${formatNumber(latestPoint.views)} วิว)`
            : 'กำลังรอข้อมูล Snapshot แรกจาก YouTube Data API'}
        </p>
        <p className="text-xs text-[#777584] dark:text-[#A19DB2] max-w-md mx-auto leading-relaxed">
          กราฟจะแสดงข้อมูลที่บันทึกจริงจากระบบเท่านั้น เมื่อระบบตรวจสอบยอดวิวรอบถัดไปทุก 60 วินาที
          เส้นกราฟการเติบโตจะปรากฏโดยอัตโนมัติ
        </p>
      </div>
    );
  }

  const activeIdx =
    hoverIdx !== null && hoverIdx >= 0 && hoverIdx < chartStats.coords.length
      ? hoverIdx
      : chartStats.coords.length - 1;
  const activeCoord = chartStats.coords[activeIdx];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[#F8F6FF] dark:bg-[#1C182D] border border-[#E6E0F8] dark:border-[#2E2747] text-xs">
        <div className="flex items-center gap-2 text-[#4930A8] dark:text-[#D5C9FF]">
          <Clock className="w-3.5 h-3.5 shrink-0" />
          <span className="font-medium">{formatDateTimeTh(activeCoord.recordedAt)}</span>
        </div>
        <div className="flex items-center gap-3 tabular-nums">
          <span className="font-bold text-sm text-[#22212A] dark:text-white">
            {formatNumber(activeCoord.views)} วิว
          </span>
          <span
            className={`font-semibold px-2 py-0.5 rounded-md ${
              chartStats.netGain >= 0
                ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                : 'bg-rose-500/12 text-rose-700 dark:text-rose-300'
            }`}
          >
            ช่วงนี้ {chartStats.netGain >= 0 ? '+' : ''}
            {formatNumber(chartStats.netGain)}
          </span>
        </div>
      </div>

      <div className="w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${chartStats.width} ${chartStats.height}`}
          className="w-full h-auto select-none touch-pan-y"
          role="img"
          aria-label="กราฟสถิติการเติบโตของยอดวิว MV"
          onMouseLeave={() => setHoverIdx(null)}
        >
          <defs>
            <linearGradient id="diceMvAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6D4AFF" stopOpacity="0.26" />
              <stop offset="100%" stopColor="#6D4AFF" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {chartStats.yTicks.map((tick, idx) => (
            <g key={idx}>
              <line
                x1={chartStats.padLeft}
                x2={chartStats.width - chartStats.padRight}
                y1={tick.y}
                y2={tick.y}
                stroke="currentColor"
                strokeOpacity={0.1}
                strokeDasharray="4 4"
              />
              <text
                x={chartStats.padLeft - 8}
                y={tick.y + 4}
                textAnchor="end"
                className="fill-[#777584] dark:fill-[#A19DB2] text-[10px] font-medium"
              >
                {formatCompactNumber(tick.val)}
              </text>
            </g>
          ))}

          {chartStats.areaPath && (
            <path d={chartStats.areaPath} fill="url(#diceMvAreaGrad)" />
          )}

          <path
            d={chartStats.linePath}
            fill="none"
            stroke="#6D4AFF"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          <line
            x1={activeCoord.x}
            x2={activeCoord.x}
            y1={chartStats.padTop}
            y2={chartStats.padTop + chartStats.plotH}
            stroke="#6D4AFF"
            strokeOpacity={0.35}
            strokeDasharray="3 3"
          />

          {chartStats.coords.length <= 36 &&
            chartStats.coords.map((c, idx) => (
              <circle
                key={`${c.recordedAt}-${idx}`}
                cx={c.x}
                cy={c.y}
                r={idx === activeIdx ? 4.5 : 2.5}
                className={
                  idx === activeIdx
                    ? 'fill-[#6D4AFF] stroke-white dark:stroke-[#15131E] stroke-2'
                    : 'fill-[#9D82FF]'
                }
              />
            ))}

          <circle
            cx={activeCoord.x}
            cy={activeCoord.y}
            r={5.5}
            className="fill-[#6D4AFF] stroke-white dark:stroke-[#15131E] stroke-2"
          />

          {/* Interactive hit targets */}
          {chartStats.coords.map((c, idx) => {
            const sliceW = chartStats.plotW / Math.max(1, chartStats.coords.length);
            return (
              <rect
                key={`hit-${idx}`}
                x={Math.max(chartStats.padLeft, c.x - sliceW / 2)}
                y={chartStats.padTop}
                width={Math.max(8, sliceW)}
                height={chartStats.plotH}
                fill="transparent"
                className="cursor-crosshair"
                onMouseEnter={() => setHoverIdx(idx)}
                onClick={() => setHoverIdx(idx)}
              />
            );
          })}

          {/* X-axis edge timestamps */}
          <text
            x={chartStats.padLeft}
            y={chartStats.height - 8}
            textAnchor="start"
            className="fill-[#777584] dark:fill-[#A19DB2] text-[10px]"
          >
            {formatAxisTime(chartStats.coords[0].recordedAt, range)}
          </text>
          {chartStats.coords.length > 2 && (
            <text
              x={chartStats.padLeft + chartStats.plotW / 2}
              y={chartStats.height - 8}
              textAnchor="middle"
              className="fill-[#777584] dark:fill-[#A19DB2] text-[10px]"
            >
              {formatAxisTime(
                chartStats.coords[Math.floor(chartStats.coords.length / 2)].recordedAt,
                range
              )}
            </text>
          )}
          <text
            x={chartStats.width - chartStats.padRight}
            y={chartStats.height - 8}
            textAnchor="end"
            className="fill-[#777584] dark:fill-[#A19DB2] text-[10px]"
          >
            {formatAxisTime(
              chartStats.coords[chartStats.coords.length - 1].recordedAt,
              range
            )}
          </text>
        </svg>
      </div>
    </div>
  );
}

export function DiceMvViewCounterPage({ onNavigate }: DiceMvViewCounterPageProps) {
  const [range, setRange] = useState<MvHistoryRange>('24h');
  const [selectedMvId, setSelectedMvId] = useState<string>('all');
  const [sortBy, setSortBy] = useState<MvSortOption>('views_desc');
  const [searchQuery, setSearchQuery] = useState('');
  const [data, setData] = useState<MvCounterPublicResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [cooldownSec, setCooldownSec] = useState(0);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const loadData = useCallback(
    async (targetRange: MvHistoryRange, silent = false) => {
      if (!silent) setLoading(true);
      try {
        const res = await fetchMvCounterPublic(targetRange);
        setData(res);
        setFetchError(null);
      } catch (err) {
        setFetchError(
          err instanceof Error
            ? err.message
            : 'ไม่สามารถเชื่อมต่อระบบติดตามยอดวิวได้ชั่วคราว'
        );
      } finally {
        if (!silent) setLoading(false);
      }
    },
    []
  );

  // Initial load & range switch
  useEffect(() => {
    void loadData(range, data !== null);
  }, [range, loadData]);

  // Real-time SSE + 60-second automatic polling fallback
  useEffect(() => {
    const unsubscribe = subscribeMvCounterStream(() => {
      void loadData(range, true);
    });
    const timer = window.setInterval(() => {
      void loadData(range, true);
    }, 60_000);

    return () => {
      unsubscribe();
      window.clearInterval(timer);
    };
  }, [range, loadData]);

  // Cooldown countdown tick
  useEffect(() => {
    if (cooldownSec <= 0) return;
    const t = window.setTimeout(() => setCooldownSec((prev) => Math.max(0, prev - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [cooldownSec]);

  const handleManualRefresh = async () => {
    if (refreshing || cooldownSec > 0) return;
    setRefreshing(true);
    try {
      const res = await refreshMvCounterNow(range);
      setData(res);
      setFetchError(null);
      if (typeof res.cooldownRemainingSec === 'number' && res.cooldownRemainingSec > 0) {
        setCooldownSec(res.cooldownRemainingSec);
      } else {
        setCooldownSec(15);
      }
    } catch (err) {
      setFetchError(
        err instanceof Error ? err.message : 'ไม่สามารถอัปเดตข้อมูลล่าสุดจาก YouTube API ได้'
      );
    } finally {
      setRefreshing(false);
    }
  };

  const tracks = data?.tracks ?? [];

  const filteredAndSortedTracks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = tracks.filter((t) => {
      if (!q) return true;
      return (
        t.songTitle.toLowerCase().includes(q) ||
        t.mvTitle.toLowerCase().includes(q) ||
        t.artistName.toLowerCase().includes(q)
      );
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortBy === 'gain_desc') {
        return b.viewsDelta - a.viewsDelta || b.currentViews - a.currentViews;
      }
      if (sortBy === 'progress_desc') {
        return b.progressPercent - a.progressPercent || b.currentViews - a.currentViews;
      }
      if (sortBy === 'title_asc') {
        return a.songTitle.localeCompare(b.songTitle, 'th');
      }
      return b.currentViews - a.currentViews;
    });
    return sorted;
  }, [tracks, searchQuery, sortBy]);

  // Keep selectedMvId valid when track list changes
  useEffect(() => {
    if (selectedMvId !== 'all' && !tracks.some((t) => t.id === selectedMvId)) {
      setSelectedMvId('all');
    }
  }, [tracks, selectedMvId]);

  const activeChartPoints = useMemo<ChartPoint[]>(() => {
    if (!data) return [];
    if (selectedMvId === 'all') {
      return data.aggregateHistory.map((pt) => ({
        recordedAt: pt.recordedAt,
        views: pt.totalViews,
      }));
    }
    const list = data.trackHistories[selectedMvId] ?? [];
    return list.map((pt) => ({
      recordedAt: pt.recordedAt,
      views: pt.viewCount,
    }));
  }, [data, selectedMvId]);

  const apiStatus = data?.apiStatus;
  const summary = data?.summary;

  return (
    <section className="pt-20 sm:pt-28 pb-14 sm:pb-20">
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 space-y-6 sm:space-y-8">
        {/* =================================================================
            1. Header: DICE LIVE COUNT
        ================================================================== */}
        <header className="space-y-4">
          <ExtensionHeaderBar activeSlug="dice-live-count" onNavigate={onNavigate} />

          <div className="rounded-3xl border border-[#E4DDF7] dark:border-[#2C2545] bg-white dark:bg-[#15131E] p-5 sm:p-7 shadow-xs">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#6D4AFF] dark:text-[#C4B5FF]">
                  <Youtube className="w-4 h-4" />
                  <span>PRIZE FOR DICE · YOUTUBE REAL-TIME VIEW COUNTER</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#22212A] dark:text-[#F4F3F8]">
                  DICE LIVE COUNT
                </h1>
                <p className="text-xs sm:text-sm text-[#6B687A] dark:text-[#A5A1B8] max-w-2xl leading-relaxed">
                  ระบบติดตามยอดวิว Music Video อย่างเป็นทางการของวง DICE จาก YouTube Data API v3
                  อัปเดตอัตโนมัติทุก 60 วินาทีด้วยข้อมูลจริง
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                <div
                  className={`inline-flex items-center gap-2 px-3.5 min-h-[44px] rounded-xl border text-xs font-semibold ${
                    apiStatus?.connected
                      ? 'bg-emerald-50/90 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300'
                      : apiStatus?.status === 'missing_key'
                        ? 'bg-amber-50/90 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/60 text-amber-700 dark:text-amber-300'
                        : 'bg-rose-50/90 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {apiStatus?.connected ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <WifiOff className="w-4 h-4 shrink-0" />
                  )}
                  <span>
                    {apiStatus?.connected
                      ? 'YouTube API เชื่อมต่อปกติ'
                      : apiStatus?.status === 'missing_key'
                        ? 'รอตั้งค่า YouTube API Key'
                        : 'API ขัดข้อง (แสดงข้อมูลล่าสุด)'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleManualRefresh}
                  disabled={refreshing || cooldownSec > 0}
                  className="inline-flex items-center justify-center gap-2 px-4 sm:px-5 min-h-[44px] rounded-xl bg-[#6D4AFF] hover:bg-[#5B3DF5] disabled:opacity-60 text-white text-xs sm:text-sm font-semibold shadow-sm transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
                  <span>
                    {refreshing
                      ? 'กำลังตรวจสอบ...'
                      : cooldownSec > 0
                        ? `Refresh Now (${cooldownSec}s)`
                        : 'Refresh Now'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </header>

        {/* Graceful Fallback Error Banner (keeps showing last saved data below) */}
        {(fetchError || (apiStatus && !apiStatus.connected && apiStatus.lastError)) && (
          <div className="rounded-2xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/80 dark:bg-amber-950/25 px-4 py-3 flex items-start gap-3 text-xs sm:text-sm text-amber-900 dark:text-amber-200">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
            <div className="space-y-0.5">
              <p className="font-semibold">
                ไม่สามารถดึงข้อมูลล่าสุดจาก YouTube API ได้ชั่วคราว — ระบบกำลังแสดงข้อมูลบันทึกล่าสุดแทน
              </p>
              <p className="text-xs opacity-85">
                {fetchError || apiStatus?.lastError}
              </p>
            </div>
          </div>
        )}

        {/* =================================================================
            2. ภาพรวมยอดวิวทั้งหมด (Overview Stats)
        ================================================================== */}
        <section aria-labelledby="mv-overview-heading" className="space-y-3">
          <div className="flex items-center justify-between gap-2 px-1">
            <h2
              id="mv-overview-heading"
              className="text-sm sm:text-base font-bold text-[#22212A] dark:text-[#F4F3F8] flex items-center gap-2"
            >
              <Eye className="w-4 h-4 text-[#6D4AFF]" />
              <span>ภาพรวมยอดวิวทั้งหมด</span>
            </h2>
            <span className="text-xs text-[#777584] dark:text-[#A19DB2]">
              อัปเดตอัตโนมัติทุก {apiStatus?.syncIntervalSeconds ?? 60} วินาที
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Primary Total Views Highlight Card */}
            <div className="lg:col-span-5 rounded-3xl bg-gradient-to-br from-[#6D4AFF] via-[#5E3BF2] to-[#4A2CD6] text-white p-5 sm:p-6 shadow-md flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-white/85 uppercase tracking-wider">
                  ยอดวิวรวมทุก MV ที่กำลังติดตาม
                </span>
                <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
                  <Sparkles className="w-4 h-4 text-white" />
                </div>
              </div>

              <div>
                <p className="text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight leading-none">
                  {loading && !data ? (
                    '—'
                  ) : (
                    <AnimatedViewCounter value={summary?.totalViews ?? 0} />
                  )}
                </p>
                <p className="text-xs text-white/80 mt-2">
                  ยอดรวมการรับชมจริงบน YouTube ของ MV ที่เปิดติดตามทั้งหมด
                </p>
              </div>
            </div>

            {/* Secondary Metrics Grid */}
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-4">
              <div className="rounded-2xl border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#15131E] p-4 sm:p-5 flex flex-col justify-between gap-2">
                <div className="flex items-center justify-between text-xs font-semibold text-[#777584] dark:text-[#A19DB2]">
                  <span>จำนวน MV ที่ติดตาม</span>
                  <Film className="w-4 h-4 text-[#6D4AFF]" />
                </div>
                <div>
                  <p className="text-2xl sm:text-3xl font-bold tabular-nums text-[#22212A] dark:text-[#F4F3F8]">
                    {loading && !data ? '—' : formatNumber(summary?.totalTrackedMvs ?? 0)}
                  </p>
                  <p className="text-xs text-[#777584] dark:text-[#A19DB2] mt-1">
                    รายการที่เปิดใช้งาน
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#15131E] p-4 sm:p-5 flex flex-col justify-between gap-2">
                <div className="flex items-center justify-between text-xs font-semibold text-[#777584] dark:text-[#A19DB2]">
                  <span>เพิ่มขึ้นจากรอบก่อน</span>
                  <TrendingUp className="w-4 h-4 text-emerald-500" />
                </div>
                <div>
                  <p
                    className={`text-2xl sm:text-3xl font-bold tabular-nums ${
                      (summary?.totalViewsGain ?? 0) > 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-[#22212A] dark:text-[#F4F3F8]'
                    }`}
                  >
                    {loading && !data
                      ? '—'
                      : `${(summary?.totalViewsGain ?? 0) > 0 ? '+' : ''}${formatNumber(
                          summary?.totalViewsGain ?? 0
                        )}`}
                  </p>
                  <p className="text-xs text-[#777584] dark:text-[#A19DB2] mt-1">
                    เทียบกับการตรวจรอบก่อนหน้า
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#15131E] p-4 sm:p-5 flex flex-col justify-between gap-2">
                <div className="flex items-center justify-between text-xs font-semibold text-[#777584] dark:text-[#A19DB2]">
                  <span>อัปเดตข้อมูลล่าสุด</span>
                  <Clock className="w-4 h-4 text-[#6D4AFF]" />
                </div>
                <div>
                  <p className="text-sm sm:text-base font-bold tabular-nums text-[#22212A] dark:text-[#F4F3F8] leading-snug">
                    {formatDateTimeTh(summary?.lastUpdatedAt)}
                  </p>
                  <p className="text-xs text-[#777584] dark:text-[#A19DB2] mt-1">
                    {apiStatus?.connected ? 'ซิงก์ตรงจาก YouTube' : 'ข้อมูลล่าสุดที่บันทึก'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* =================================================================
            3. กราฟสถิติการเติบโต (Growth Statistics Chart)
        ================================================================== */}
        <section
          aria-labelledby="mv-growth-heading"
          className="rounded-3xl border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#15131E] p-4 sm:p-6 space-y-4 shadow-xs"
        >
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div>
              <h2
                id="mv-growth-heading"
                className="text-base sm:text-lg font-bold text-[#22212A] dark:text-[#F4F3F8] flex items-center gap-2"
              >
                <Activity className="w-4 h-4 text-[#6D4AFF]" />
                <span>กราฟสถิติการเติบโตของยอดวิว</span>
              </h2>
              <p className="text-xs text-[#777584] dark:text-[#A19DB2] mt-0.5">
                แสดงเฉพาะข้อมูล Snapshot จริงที่ระบบบันทึกไว้ (ไม่มีการจำลองตัวเลขย้อนหลัง)
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="เลือกดูกราฟเฉพาะ MV หรือรวมทุกเพลง"
                value={selectedMvId}
                onChange={(e) => setSelectedMvId(e.target.value)}
                className="min-h-[44px] sm:min-h-[38px] px-3 rounded-xl border border-[#E6E3EF] dark:border-[#2D2745] bg-[#F8F7FC] dark:bg-[#1C182D] text-base sm:text-xs font-semibold text-[#22212A] dark:text-[#F4F3F8] focus:outline-none focus:ring-2 focus:ring-[#6D4AFF]"
              >
                <option value="all">รวมยอดวิวทุก MV</option>
                {tracks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.songTitle}
                  </option>
                ))}
              </select>

              <div className="inline-flex items-center p-1 rounded-xl bg-[#F4F1FF] dark:bg-[#1E1A30] border border-[#E4DDF7] dark:border-[#322A52]">
                {RANGE_OPTIONS.map((opt) => {
                  const active = opt.id === range;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setRange(opt.id)}
                      className={`px-3 min-h-[36px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#6D4AFF] text-white shadow-xs'
                          : 'text-[#5A5470] dark:text-[#B9B3CC] hover:text-[#22212A] dark:hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <MvGrowthChart points={activeChartPoints} range={range} />
        </section>

        {/* =================================================================
            4. รายการ Music Video (MV Cards Grid)
        ================================================================== */}
        <section aria-labelledby="mv-list-heading" className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <h2
              id="mv-list-heading"
              className="text-base sm:text-lg font-bold text-[#22212A] dark:text-[#F4F3F8] flex items-center gap-2"
            >
              <Youtube className="w-5 h-5 text-[#6D4AFF]" />
              <span>รายการ Music Video ({filteredAndSortedTracks.length})</span>
            </h2>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <div className="relative">
                <Search className="w-4 h-4 text-[#8D899E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ค้นหาชื่อเพลง หรือชื่อ MV..."
                  className="w-full sm:w-64 pl-9 pr-3 min-h-[44px] sm:min-h-[40px] rounded-xl border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#15131E] text-base sm:text-sm text-[#22212A] dark:text-[#F4F3F8] placeholder:text-[#9894A8] focus:outline-none focus:ring-2 focus:ring-[#6D4AFF]"
                />
              </div>

              <div className="relative flex items-center">
                <ArrowUpDown className="w-4 h-4 text-[#6D4AFF] absolute left-3 pointer-events-none" />
                <select
                  aria-label="เรียงลำดับ Music Video"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as MvSortOption)}
                  className="w-full sm:w-auto pl-9 pr-4 min-h-[44px] sm:min-h-[40px] rounded-xl border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#15131E] text-base sm:text-xs font-semibold text-[#22212A] dark:text-[#F4F3F8] focus:outline-none focus:ring-2 focus:ring-[#6D4AFF]"
                >
                  {SORT_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      เรียงตาม: {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {loading && !data ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className="rounded-3xl border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#15131E] p-4 space-y-4 animate-pulse"
                >
                  <div className="aspect-video rounded-2xl bg-[#EFEAFF] dark:bg-[#231E36]" />
                  <div className="h-5 w-2/3 rounded bg-[#EFEAFF] dark:bg-[#231E36]" />
                  <div className="h-8 w-1/2 rounded bg-[#EFEAFF] dark:bg-[#231E36]" />
                  <div className="h-2.5 w-full rounded-full bg-[#EFEAFF] dark:bg-[#231E36]" />
                </div>
              ))}
            </div>
          ) : filteredAndSortedTracks.length === 0 ? (
            <div className="rounded-3xl border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#15131E] p-8 sm:p-12 text-center space-y-2">
              <p className="text-sm sm:text-base font-semibold text-[#22212A] dark:text-[#F4F3F8]">
                {tracks.length === 0
                  ? 'ยังไม่มีรายการ Music Video ที่กำลังติดตามในระบบ'
                  : 'ไม่พบ Music Video ที่ตรงกับคำค้นหา'}
              </p>
              <p className="text-xs text-[#777584] dark:text-[#A19DB2]">
                {tracks.length === 0
                  ? 'ผู้ดูแลระบบสามารถเพิ่มลิงก์ YouTube MV หรือค้นหา MV ทางการจากช่อง DICE ได้ในหน้าแอดมิน'
                  : 'ลองล้างคำค้นหาเพื่อดูรายการ MV ทั้งหมด'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {filteredAndSortedTracks.map((track: MvTrackRecord, idx: number) => {
                const safeWatchUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(
                  track.videoId
                )}`;
                const fallbackThumb = `https://i.ytimg.com/vi/${encodeURIComponent(
                  track.videoId
                )}/hqdefault.jpg`;
                const progress = Math.min(100, Math.max(0, track.progressPercent));
                const baseViews = Math.max(0, track.milestoneBaseViews ?? 0);
                const remainingViews = Math.max(0, track.targetViews - track.currentViews);

                return (
                  <article
                    key={track.id}
                    className="rounded-3xl border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#15131E] overflow-hidden shadow-xs hover:border-[#6D4AFF]/60 transition-colors flex flex-col"
                  >
                    <div className="relative aspect-video bg-[#120F1D] overflow-hidden">
                      <img
                        src={track.thumbnailUrl || fallbackThumb}
                        alt={track.mvTitle || track.songTitle}
                        loading="lazy"
                        onError={(e) => {
                          if (e.currentTarget.src !== fallbackThumb) {
                            e.currentTarget.src = fallbackThumb;
                          }
                        }}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-black/70 text-white text-xs font-bold tabular-nums">
                        #{idx + 1}
                      </span>
                    </div>

                    <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-4">
                      <div className="space-y-1.5">
                        <p className="text-xs font-semibold text-[#6D4AFF] dark:text-[#B9A7FF]">
                          {track.artistName || 'DICE'}
                        </p>
                        <h3 className="text-base sm:text-lg font-bold text-[#22212A] dark:text-[#F4F3F8] leading-snug line-clamp-1">
                          {track.songTitle}
                        </h3>
                        <p className="text-xs text-[#777584] dark:text-[#A19DB2] line-clamp-2 min-h-[2rem]">
                          {track.mvTitle}
                        </p>
                      </div>

                      <div className="space-y-3">
                        <div className="flex items-end justify-between gap-2">
                          <div>
                            <span className="block text-[11px] font-medium text-[#777584] dark:text-[#A19DB2]">
                              ยอดวิวปัจจุบัน
                            </span>
                            <p className="text-2xl sm:text-[28px] font-bold tracking-tight leading-tight text-[#22212A] dark:text-white">
                              <AnimatedViewCounter value={track.currentViews} />
                            </p>
                          </div>

                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold tabular-nums ${
                              track.viewsDelta > 0
                                ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                                : 'bg-[#F4F2FA] dark:bg-[#221D35] text-[#6B687A] dark:text-[#A5A1B8]'
                            }`}
                          >
                            {track.viewsDelta > 0 ? `+${formatNumber(track.viewsDelta)}` : '0'}{' '}
                            จากรอบก่อน
                          </span>
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="inline-flex items-center gap-1 text-[#6B687A] dark:text-[#A5A1B8]">
                              <Target className="w-3.5 h-3.5 text-[#6D4AFF]" />
                              <span>เป้าหมาย {formatNumber(track.targetViews)}</span>
                            </span>
                            <span className="font-bold tabular-nums text-[#6D4AFF] dark:text-[#C4B5FF]">
                              {progress.toFixed(1)}%
                            </span>
                          </div>
                          <div
                            className="w-full h-2.5 rounded-full bg-[#EFEAFF] dark:bg-[#251D40] overflow-hidden"
                            role="progressbar"
                            aria-valuenow={Math.round(progress)}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-label={`ความคืบหน้าสู่เป้าหมายของ ${track.songTitle}`}
                          >
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#6D4AFF] to-[#9B7DFF] transition-all duration-500"
                              style={{ width: `${progress}%` }}
                            />
                          </div>
                          <div className="flex items-center justify-between text-[11px] tabular-nums text-[#8A859C] dark:text-[#9C96B4]">
                            <span>เริ่มนับ {formatNumber(baseViews)}</span>
                            <span>อีก {formatNumber(remainingViews)} วิว</span>
                          </div>
                        </div>

                        <a
                          href={safeWatchUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#F4F1FF] hover:bg-[#6D4AFF] dark:bg-[#221C3A] dark:hover:bg-[#6D4AFF] text-[#4930A8] hover:text-white dark:text-[#E5DEFF] dark:hover:text-white text-xs sm:text-sm font-semibold transition-colors"
                        >
                          <Youtube className="w-4 h-4 shrink-0" />
                          <span>รับชม MV บน YouTube</span>
                          <ExternalLink className="w-3.5 h-3.5 opacity-80" />
                        </a>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* =================================================================
            5. ข้อมูลการอัปเดตล่าสุด (Latest Sync Information)
        ================================================================== */}
        <section
          aria-labelledby="mv-sync-info-heading"
          className="rounded-3xl border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#15131E] p-5 sm:p-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-[#EFEBF7] dark:border-[#26203B]">
            <h2
              id="mv-sync-info-heading"
              className="text-sm sm:text-base font-bold text-[#22212A] dark:text-[#F4F3F8]"
            >
              ข้อมูลการอัปเดตล่าสุด
            </h2>
            <span className="text-xs font-medium text-[#777584] dark:text-[#A19DB2]">
              แหล่งข้อมูล: YouTube Data API v3 (Server Central Cache)
            </span>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 text-xs sm:text-sm">
            <div>
              <dt className="text-xs text-[#777584] dark:text-[#A19DB2]">ตรวจสอบล่าสุด</dt>
              <dd className="font-semibold text-[#22212A] dark:text-[#F4F3F8] mt-0.5 tabular-nums">
                {formatDateTimeTh(apiStatus?.lastCheckedAt)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#777584] dark:text-[#A19DB2]">ซิงก์สำเร็จล่าสุด</dt>
              <dd className="font-semibold text-[#22212A] dark:text-[#F4F3F8] mt-0.5 tabular-nums">
                {formatDateTimeTh(apiStatus?.lastSuccessAt)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#777584] dark:text-[#A19DB2]">รอบเวลาการอัปเดต</dt>
              <dd className="font-semibold text-[#22212A] dark:text-[#F4F3F8] mt-0.5">
                อัตโนมัติทุก {apiStatus?.syncIntervalSeconds ?? 60} วินาที
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#777584] dark:text-[#A19DB2]">ฐานข้อมูลจัดเก็บ</dt>
              <dd className="font-semibold text-[#22212A] dark:text-[#F4F3F8] mt-0.5">
                {apiStatus?.storageMode === 'supabase'
                  ? 'Supabase PostgreSQL'
                  : 'Cloud Backup Storage'}
              </dd>
            </div>
          </dl>
        </section>
      </div>
    </section>
  );
}
