import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Clock,
  ExternalLink,
  Globe,
  RefreshCw,
  Search,
  ShieldCheck,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import {
  fetchAdminDiceChartState,
  triggerDiceChartSync,
  updateDiceChartPlatform,
} from '../../services/diceChartApi';
import type {
  DiceChartAdminStateResponse,
  DiceChartPlatformSlug,
} from '../../types/diceChart';

type AdminConsoleTab = 'charts' | 'sync';

function formatLogTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' });
}

export function AdminDiceChartConsole() {
  const { accessToken, adminUser } = useAdminAuth();

  const [activeTab, setActiveTab] = useState<AdminConsoleTab>('charts');
  const [state, setState] = useState<DiceChartAdminStateResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Live chart inspector state
  const [selectedFeedId, setSelectedFeedId] = useState<string>('');
  const [chartSearch, setChartSearch] = useState('');

  // Platform settings drafts
  const [platformDrafts, setPlatformDrafts] = useState<
    Record<
      DiceChartPlatformSlug,
      { enabled: boolean; syncIntervalMinutes: number; countryScope: string }
    >
  >({
    youtube: { enabled: true, syncIntervalMinutes: 60, countryScope: 'TH' },
    spotify: { enabled: true, syncIntervalMinutes: 60, countryScope: 'TH' },
  });

  const loadState = useCallback(async () => {
    if (!accessToken) return;
    try {
      setLoading(true);
      const data = await fetchAdminDiceChartState(accessToken);
      setState(data);
      const nextDrafts = { ...platformDrafts };
      for (const plat of data.platforms) {
        nextDrafts[plat.platform] = {
          enabled: plat.enabled,
          syncIntervalMinutes: plat.syncIntervalMinutes,
          countryScope: plat.countryScope,
        };
      }
      setPlatformDrafts(nextDrafts);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูล DICE CHART Admin ได้',
      });
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken]);

  useEffect(() => {
    void loadState();
  }, [loadState]);

  const feeds = useMemo(() => state?.externalCharts || [], [state?.externalCharts]);

  useEffect(() => {
    if (feeds.length > 0 && !feeds.some((f) => f.id === selectedFeedId)) {
      setSelectedFeedId(feeds[0].id);
    }
  }, [feeds, selectedFeedId]);

  const activeFeed = useMemo(
    () => feeds.find((f) => f.id === selectedFeedId) || feeds[0] || null,
    [feeds, selectedFeedId]
  );

  const filteredChartEntries = useMemo(() => {
    if (!activeFeed) return [];
    const q = chartSearch.trim().toLowerCase();
    const list = q
      ? activeFeed.entries.filter(
          (e) =>
            e.title.toLowerCase().includes(q) ||
            e.artist.toLowerCase().includes(q) ||
            String(e.rank).includes(q)
        )
      : activeFeed.entries;
    return list.slice(0, 30);
  }, [activeFeed, chartSearch]);

  const handleSavePlatformConfig = async (slug: DiceChartPlatformSlug) => {
    if (!accessToken) return;
    try {
      setBusyAction(`plat-${slug}`);
      setFeedback(null);
      await updateDiceChartPlatform(accessToken, slug, platformDrafts[slug]);
      setFeedback({ type: 'success', text: `บันทึกการตั้งค่า ${slug.toUpperCase()} เรียบร้อยแล้ว` });
      await loadState();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'บันทึกการตั้งค่าแพลตฟอร์มไม่สำเร็จ',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleRunSync = async (target: DiceChartPlatformSlug | 'all') => {
    if (!accessToken) return;
    try {
      setBusyAction(`sync-${target}`);
      setFeedback(null);
      const res = await triggerDiceChartSync(accessToken, target);
      const list = Array.isArray(res.results)
        ? res.results
        : Object.entries((res.results || {}) as Record<string, { status?: string }>).map(
            ([platform, info]) => ({
              platform,
              status: info?.status || 'unknown',
            })
          );
      const summary =
        list.length > 0
          ? list.map((r) => `${r.platform.toUpperCase()}: ${r.status}`).join(' · ')
          : 'เสร็จสิ้น';
      setFeedback({
        type: res.ok ? 'success' : 'error',
        text: `ซิงก์ชาร์ตจริงสำเร็จ (${summary})`,
      });
      await loadState();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'ซิงก์ชาร์ตจริงไม่สำเร็จ',
      });
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="rounded-2xl border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#15131E] p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#6D4AFF] dark:text-[#B9A7FF]">
              <BarChart3 className="w-4 h-4" />
              <span>DICE CHART ADMIN CONSOLE</span>
              <span>·</span>
              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                <ShieldCheck className="w-3.5 h-3.5" />
                {adminUser?.role === 'Super Admin' ? 'Super Admin' : 'Admin'}
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-[#22212A] dark:text-[#F4F3F8]">
              จัดการชาร์ตจริง (Spotify &amp; YouTube Thailand Charts)
            </h2>
            <p className="text-xs text-[#777584] dark:text-[#A19DB2]">
              โหมดจัดเก็บ: {state?.storageMode === 'supabase' ? 'Supabase PostgreSQL' : 'Local Store + Cloud Sync'} ·
              อัปเดตล่าสุด: {formatLogTime(state?.lastUpdated)}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2">
            <a
              href="/extension/dice-chart"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[38px] px-3.5 py-2 rounded-xl border border-[#E6E3EF] dark:border-[#2C2740] text-xs font-semibold text-[#4930A8] dark:text-[#C8B9FF] hover:bg-[#F5F2FF] dark:hover:bg-[#221B3A]"
            >
              <span>เปิดหน้า DICE CHART</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <button
              type="button"
              onClick={() => void handleRunSync('all')}
              disabled={busyAction === 'sync-all'}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[38px] px-4 py-2 rounded-xl bg-[#6D4AFF] hover:bg-[#5B3DF5] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${busyAction === 'sync-all' ? 'animate-spin' : ''}`} />
              <span>ซิงก์ชาร์ตจริงทั้งหมดตอนนี้</span>
            </button>
          </div>
        </div>

        {/* Focused Tabs: Live Real Charts + Platform Sync */}
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-1.5 pt-3 border-t border-[#F0EEF7] dark:border-[#242033]">
          {(
            [
              { id: 'charts', label: `ชาร์ตจริงที่ดึงมา (${feeds.length})` },
              { id: 'sync', label: 'แพลตฟอร์ม & Sync Logs' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`min-h-[44px] sm:min-h-[38px] px-3 sm:px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer text-center ${
                activeTab === t.id
                  ? 'bg-[#6D4AFF] text-white'
                  : 'bg-[#F7F6FA] dark:bg-[#1C1928] text-[#4C4959] dark:text-[#C5C0D8] hover:bg-[#EFEAFF] dark:hover:bg-[#26203B]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs flex items-center gap-2 ${
            feedback.type === 'success'
              ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200'
              : 'border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-200'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {loading && !state ? (
        <div className="rounded-2xl border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#15131E] p-10 text-center text-xs text-[#777584]">
          กำลังโหลดข้อมูลชาร์ตจริง...
        </div>
      ) : (
        <>
          {/* ============================================================== */}
          {/* TAB 1: LIVE REAL CHARTS                                        */}
          {/* ============================================================== */}
          {activeTab === 'charts' && (
            <div className="space-y-5">
              {/* Feed Overview Cards */}
              {feeds.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#15131E] p-10 text-center space-y-3">
                  <p className="text-xs text-[#777584] dark:text-[#A19DB2]">
                    ยังไม่มีข้อมูลชาร์ตจริงในแคช กดปุ่ม &quot;ซิงก์ชาร์ตจริงทั้งหมดตอนนี้&quot; ด้านบนเพื่อดึงข้อมูล
                  </p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {feeds.map((feed) => {
                      const diceRows = feed.entries.filter((e) => e.isDiceArtist);
                      const isSelected = feed.id === activeFeed?.id;
                      return (
                        <div
                          key={feed.id}
                          className={`rounded-2xl border p-4 space-y-3 transition-colors ${
                            isSelected
                              ? 'border-[#6D4AFF] bg-[#FAF8FF] dark:bg-[#1C172D]'
                              : 'border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#15131E]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h3 className="text-xs sm:text-sm font-bold text-[#22212A] dark:text-[#F4F3F8] truncate">
                                {feed.title}
                              </h3>
                              <p className="text-[11px] text-[#777584] dark:text-[#A19DB2] tabular-nums">
                                {feed.sourceLabel}
                                {feed.chartDate ? ` · ${feed.chartDate}` : ''}
                              </p>
                            </div>
                            <Globe className="w-4 h-4 text-[#6D4AFF] shrink-0" />
                          </div>

                          <div className="flex items-center justify-between text-xs tabular-nums pt-2 border-t border-[#ECE9F4] dark:border-[#262235]">
                            <span className="text-[#5E5B6C] dark:text-[#C5C0D8]">
                              ทั้งหมด {feed.totalEntries} อันดับ · DICE {diceRows.length} เพลง
                            </span>
                            <button
                              type="button"
                              onClick={() => setSelectedFeedId(feed.id)}
                              className="font-semibold text-[#6D4AFF] dark:text-[#B9A7FF] hover:underline cursor-pointer"
                            >
                              {isSelected ? 'กำลังดู' : 'ดูอันดับ'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Active Feed Table Preview */}
                  {activeFeed && (
                    <div className="rounded-2xl border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#15131E] overflow-hidden">
                      <div className="px-5 py-3.5 border-b border-[#ECE9F4] dark:border-[#262235] flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#FAF9FD] dark:bg-[#181523]">
                        <div>
                          <h3 className="text-sm font-bold text-[#22212A] dark:text-[#F4F3F8]">
                            {activeFeed.title}
                          </h3>
                          <p className="text-[11px] text-[#777584] dark:text-[#A19DB2] tabular-nums">
                            อัปเดตเมื่อ {formatLogTime(activeFeed.syncedAt)} · แสดง 30 อันดับแรกตามตัวกรอง
                          </p>
                        </div>

                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                          <div className="relative w-full sm:w-56">
                            <Search className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-[#8B879B] absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                              type="search"
                              value={chartSearch}
                              onChange={(e) => setChartSearch(e.target.value)}
                              placeholder="ค้นหาเพลง / ศิลปิน..."
                              className="w-full min-h-[44px] sm:min-h-[36px] pl-9 pr-3 py-1.5 rounded-xl border border-[#E6E3EF] dark:border-[#2C2740] bg-white dark:bg-[#15131E] text-base sm:text-xs"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleRunSync(activeFeed.platform)}
                            disabled={busyAction === `sync-${activeFeed.platform}`}
                            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#6D4AFF] text-white text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-60"
                          >
                            <RefreshCw
                              className={`w-3.5 h-3.5 ${
                                busyAction === `sync-${activeFeed.platform}` ? 'animate-spin' : ''
                              }`}
                            />
                            <span>ซิงก์ชาร์ตนี้</span>
                          </button>
                        </div>
                      </div>

                      {/* Mobile List Preview */}
                      <div className="md:hidden divide-y divide-[#F0EEF7] dark:divide-[#231F31]">
                        {filteredChartEntries.map((entry) => (
                          <div
                            key={`am-${activeFeed.id}-${entry.rank}-${entry.title}`}
                            className={`px-4 py-3 flex items-center gap-3 ${
                              entry.isDiceArtist ? 'bg-[#F5F1FF] dark:bg-[#221B3A]/90' : ''
                            }`}
                          >
                            <span className="w-8 text-center font-bold text-sm tabular-nums shrink-0">
                              #{entry.rank}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold text-[#22212A] dark:text-[#F4F3F8] truncate">
                                {entry.title}
                                {entry.isDiceArtist && (
                                  <span className="ml-1.5 text-[11px] font-bold text-[#6D4AFF] dark:text-[#B9A7FF]">
                                    · DICE
                                  </span>
                                )}
                              </p>
                              <p className="text-xs text-[#777584] dark:text-[#A19DB2] truncate">
                                {entry.artist}
                              </p>
                            </div>
                            <span className="text-xs font-semibold tabular-nums shrink-0 text-[#22212A] dark:text-[#F4F3F8]">
                              {entry.metricValue !== null ? entry.metricValue.toLocaleString() : '—'}
                            </span>
                            <a
                              href={entry.externalUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl border border-[#E6E3EF] dark:border-[#2C2740] text-[#5E5B6C] dark:text-[#C5C0D8] shrink-0"
                              aria-label={`เปิด ${entry.title}`}
                            >
                              <ExternalLink className="w-4 h-4" />
                            </a>
                          </div>
                        ))}
                      </div>

                      {/* Desktop Table Preview */}
                      <div className="hidden md:block overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="border-b border-[#ECE9F4] dark:border-[#262235] text-[#777584] dark:text-[#9893AB]">
                              <th className="py-2.5 px-4 w-14 text-center">อันดับ</th>
                              <th className="py-2.5 px-3">เพลง / ศิลปิน</th>
                              <th className="py-2.5 px-3 text-right">สตรีม / วิว</th>
                              <th className="py-2.5 px-4 text-right w-14">ลิงก์</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#F0EEF7] dark:divide-[#231F31]">
                            {filteredChartEntries.map((entry) => (
                              <tr
                                key={`${activeFeed.id}-${entry.rank}-${entry.title}`}
                                className={
                                  entry.isDiceArtist
                                    ? 'bg-[#F5F1FF] dark:bg-[#221B3A]/90'
                                    : 'hover:bg-[#FAF8FF] dark:hover:bg-[#1B1827]'
                                }
                              >
                                <td className="py-2.5 px-4 text-center font-bold tabular-nums">
                                  #{entry.rank}
                                </td>
                                <td className="py-2.5 px-3">
                                  <p className="font-semibold text-[#22212A] dark:text-[#F4F3F8]">
                                    {entry.title}
                                    {entry.isDiceArtist && (
                                      <span className="ml-1.5 text-[11px] font-bold text-[#6D4AFF] dark:text-[#B9A7FF]">
                                        · DICE
                                      </span>
                                    )}
                                  </p>
                                  <p className="text-[11px] text-[#777584] dark:text-[#A19DB2]">
                                    {entry.artist}
                                  </p>
                                </td>
                                <td className="py-2.5 px-3 text-right font-semibold tabular-nums">
                                  {entry.metricValue !== null
                                    ? entry.metricValue.toLocaleString()
                                    : '—'}
                                </td>
                                <td className="py-2.5 px-4 text-right">
                                  <a
                                    href={entry.externalUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex p-1.5 rounded-lg border border-[#E6E3EF] dark:border-[#2C2740] text-[#5E5B6C] dark:text-[#C5C0D8] hover:text-[#6D4AFF]"
                                    aria-label={`เปิด ${entry.title}`}
                                  >
                                    <ExternalLink className="w-3.5 h-3.5" />
                                  </a>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 2: PLATFORMS & SYNC LOGS                                   */}
          {/* ============================================================== */}
          {activeTab === 'sync' && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-[#DFD6FF] dark:border-[#392E63] bg-[#F7F4FF] dark:bg-[#1E1930] p-4 text-xs text-[#4930A8] dark:text-[#D5C9FF] space-y-1">
                <p className="font-bold">การเชื่อมต่อชาร์ตสาธารณะและ API Key</p>
                <p className="leading-relaxed opacity-90">
                  Spotify เชื่อมต่อผ่าน Public Charts โดยตรงและไม่ต้องใช้ API Key ส่วน YouTube ใช้ชาร์ตเพลงจริงประเทศไทยร่วมกับ Server Environment Variable (YOUTUBE_API_KEY)
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(state?.platforms || []).map((plat) => {
                  const draft = platformDrafts[plat.platform];
                  const conn = (state?.apiConnections || []).find(
                    (c) => c.platform === plat.platform
                  );
                  return (
                    <div
                      key={plat.platform}
                      className="rounded-2xl border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#15131E] p-5 space-y-4 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-bold text-[#22212A] dark:text-[#F4F3F8]">
                            {plat.displayName}
                          </h3>
                          <p className="text-[11px] text-[#777584] dark:text-[#A19DB2]">
                            {plat.connectionNote}
                          </p>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${
                            plat.isConnected
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          {plat.isConnected ? (
                            <Wifi className="w-3.5 h-3.5" />
                          ) : (
                            <WifiOff className="w-3.5 h-3.5" />
                          )}
                          <span>{plat.isConnected ? 'Connected' : 'Not Connected'}</span>
                        </span>
                      </div>

                      {conn && (
                        <div className="rounded-xl bg-[#FAF9FC] dark:bg-[#1A1726] border border-[#ECE9F4] dark:border-[#282438] px-3 py-2.5 space-y-1 text-[11px] text-[#5E5B6C] dark:text-[#C5C0D8] tabular-nums">
                          <div className="flex items-center justify-between gap-2">
                            <span>ผู้ให้บริการ: {conn.providerName}</span>
                            <span className="font-semibold text-[#4930A8] dark:text-[#C8B9FF]">
                              {conn.authMode === 'public_feed'
                                ? 'Public Charts Active'
                                : conn.isConfigured
                                  ? 'Env Secret Active'
                                  : 'Secret Missing'}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[#777584] dark:text-[#9893AB]">
                            <span>
                              {conn.authMode === 'public_feed'
                                ? `โหมด: ${conn.envVarHint}`
                                : `ตัวแปร: ${conn.envVarHint}`}
                            </span>
                            {conn.quotaDailyLimit !== null && (
                              <span>โควตา: {conn.quotaDailyLimit.toLocaleString()}/วัน</span>
                            )}
                            {conn.rateLimitRpm !== null && (
                              <span>จำกัด: {conn.rateLimitRpm} req/นาที</span>
                            )}
                          </div>
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block font-semibold mb-1">รอบเวลาซิงก์ (นาที)</label>
                          <input
                            type="number"
                            min={5}
                            max={1440}
                            value={draft.syncIntervalMinutes}
                            onChange={(e) =>
                              setPlatformDrafts({
                                ...platformDrafts,
                                [plat.platform]: {
                                  ...draft,
                                  syncIntervalMinutes: Number(e.target.value) || 60,
                                },
                              })
                            }
                            className="w-full min-h-[44px] sm:min-h-[38px] px-3 py-2 rounded-xl border border-[#E6E3EF] dark:border-[#2C2740] bg-[#FAF9FC] dark:bg-[#1A1726] text-base sm:text-xs tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block font-semibold mb-1">รหัสประเทศ (Country)</label>
                          <input
                            value={draft.countryScope}
                            onChange={(e) =>
                              setPlatformDrafts({
                                ...platformDrafts,
                                [plat.platform]: {
                                  ...draft,
                                  countryScope: e.target.value.toUpperCase(),
                                },
                              })
                            }
                            className="w-full min-h-[44px] sm:min-h-[38px] px-3 py-2 rounded-xl border border-[#E6E3EF] dark:border-[#2C2740] bg-[#FAF9FC] dark:bg-[#1A1726] text-base sm:text-xs"
                          />
                        </div>
                      </div>

                      <label className="inline-flex items-center gap-2.5 min-h-[44px] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draft.enabled}
                          onChange={(e) =>
                            setPlatformDrafts({
                              ...platformDrafts,
                              [plat.platform]: { ...draft, enabled: e.target.checked },
                            })
                          }
                          className="w-4 h-4"
                        />
                        <span>เปิดใช้งานแพลตฟอร์มนี้ใน DICE CHART</span>
                      </label>

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => void handleSavePlatformConfig(plat.platform)}
                          disabled={busyAction === `plat-${plat.platform}`}
                          className="flex-1 min-h-[44px] sm:min-h-[38px] py-2 rounded-xl border border-[#DFD6FF] dark:border-[#392E63] bg-[#F5F2FF] dark:bg-[#221B3A] text-[#4930A8] dark:text-[#D5C9FF] font-semibold cursor-pointer"
                        >
                          บันทึกการตั้งค่า
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleRunSync(plat.platform)}
                          disabled={busyAction === `sync-${plat.platform}`}
                          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[38px] px-4 py-2 rounded-xl bg-[#6D4AFF] text-white font-semibold cursor-pointer"
                        >
                          <RefreshCw
                            className={`w-3.5 h-3.5 ${
                              busyAction === `sync-${plat.platform}` ? 'animate-spin' : ''
                            }`}
                          />
                          <span>ซิงก์ทันที</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Sync Logs */}
              <div className="rounded-2xl border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#15131E] p-4 sm:p-5 space-y-3">
                <h3 className="text-sm font-bold text-[#22212A] dark:text-[#F4F3F8] flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#6D4AFF]" />
                  <span>ประวัติการซิงก์ข้อมูล (Sync Logs)</span>
                </h3>
                {(state?.syncLogs.length || 0) === 0 ? (
                  <p className="text-xs text-[#777584] py-6 text-center">
                    ยังไม่มีบันทึกการซิงก์ข้อมูล กด &quot;ซิงก์ชาร์ตจริงทั้งหมดตอนนี้&quot; เพื่อดึงข้อมูล
                  </p>
                ) : (
                  <>
                    {/* Mobile Sync Logs List */}
                    <div className="md:hidden divide-y divide-[#F0EEF7] dark:divide-[#231F31]">
                      {(state?.syncLogs || []).map((log) => (
                        <div key={`m-${log.id}`} className="py-3 space-y-1 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold uppercase text-[#22212A] dark:text-[#F4F3F8]">
                              {log.platform} · {log.triggerType}
                            </span>
                            <span
                              className={`font-semibold ${
                                log.status === 'success'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : log.status === 'error'
                                    ? 'text-rose-600 dark:text-rose-400'
                                    : 'text-amber-700 dark:text-amber-300'
                              }`}
                            >
                              {log.status}
                            </span>
                          </div>
                          <p className="text-[#5E5B6C] dark:text-[#C5C0D8]">{log.message}</p>
                          <p className="text-[11px] text-[#777584] dark:text-[#9893AB] tabular-nums">
                            {formatLogTime(log.createdAt)} · อัปเดต {log.recordsUpdated}/{log.songsProcessed}
                          </p>
                        </div>
                      ))}
                    </div>

                    {/* Desktop Sync Logs Table */}
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-[#ECE9F4] dark:border-[#262235] text-[#777584] dark:text-[#9893AB]">
                            <th className="py-2 pr-3">เวลา</th>
                            <th className="py-2 px-3">แพลตฟอร์ม</th>
                            <th className="py-2 px-3">สถานะ</th>
                            <th className="py-2 px-3">โหมด</th>
                            <th className="py-2 px-3 text-right">อัปเดต</th>
                            <th className="py-2 pl-3">รายละเอียด</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F0EEF7] dark:divide-[#231F31]">
                          {(state?.syncLogs || []).map((log) => (
                            <tr key={log.id}>
                              <td className="py-2.5 pr-3 whitespace-nowrap tabular-nums text-[#5E5B6C] dark:text-[#C5C0D8]">
                                {formatLogTime(log.createdAt)}
                              </td>
                              <td className="py-2.5 px-3 font-semibold uppercase">{log.platform}</td>
                              <td className="py-2.5 px-3">
                                <span
                                  className={`font-semibold ${
                                    log.status === 'success'
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : log.status === 'error'
                                        ? 'text-rose-600 dark:text-rose-400'
                                        : 'text-amber-700 dark:text-amber-300'
                                  }`}
                                >
                                  {log.status}
                                </span>
                              </td>
                              <td className="py-2.5 px-3">{log.triggerType}</td>
                              <td className="py-2.5 px-3 text-right tabular-nums">
                                {log.recordsUpdated}/{log.songsProcessed}
                              </td>
                              <td className="py-2.5 pl-3 text-[#5E5B6C] dark:text-[#C5C0D8]">
                                {log.message}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
