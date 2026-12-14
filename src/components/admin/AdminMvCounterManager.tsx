import {
  Activity,
  AlertTriangle,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Database,
  Edit3,
  ExternalLink,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  WifiOff,
  Youtube,
} from 'lucide-react';
import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import {
  createAdminMvTrack,
  deleteAdminMvTrack,
  discoverAdminDiceMvs,
  fetchAdminMvCounterState,
  triggerAdminMvRefresh,
  updateAdminMvTrack,
} from '../../services/mvCounterApi';
import type {
  MvCounterAdminResponse,
  MvHistoryRange,
  MvTrackRecord,
  MvViewHistoryPoint,
} from '../../types/mvCounter';

function formatNumber(n: number): string {
  return new Intl.NumberFormat('en-US').format(Math.max(0, Math.round(n)));
}

function formatDateTimeTh(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('th-TH', {
    day: '2-digit',
    month: 'short',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

const MIGRATION_SQL_SNIPPET = `-- รันคำสั่งนี้ใน Supabase Dashboard -> SQL Editor เพื่อสร้างตารางเก็บ MV และประวัติยอดวิว
-- ไฟล์เต็ม: supabase/migrations/20261211_dice_mv_counter.sql
CREATE TABLE IF NOT EXISTS public.mv_tracks (
  id TEXT PRIMARY KEY,
  video_id TEXT NOT NULL UNIQUE,
  youtube_url TEXT NOT NULL,
  song_title TEXT NOT NULL,
  mv_title TEXT NOT NULL,
  artist_name TEXT NOT NULL DEFAULT 'DICE',
  thumbnail_url TEXT NOT NULL DEFAULT '',
  current_views BIGINT NOT NULL DEFAULT 0 CHECK (current_views >= 0),
  previous_views BIGINT NOT NULL DEFAULT 0 CHECK (previous_views >= 0),
  target_views BIGINT NOT NULL DEFAULT 1000000 CHECK (target_views >= 1000),
  is_active BOOLEAN NOT NULL DEFAULT true,
  published_at TEXT NULL,
  last_synced_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.mv_view_history (
  id TEXT PRIMARY KEY,
  mv_id TEXT NOT NULL REFERENCES public.mv_tracks(id) ON DELETE CASCADE,
  video_id TEXT NOT NULL,
  view_count BIGINT NOT NULL CHECK (view_count >= 0),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);`;

function AdminMiniHistoryChart({ points }: { points: MvViewHistoryPoint[] }) {
  if (points.length < 2) {
    return (
      <p className="text-xs text-[#777584] dark:text-[#A19DB2] py-3">
        มีข้อมูล Snapshot จริง {points.length} จุด — รอระบบซิงก์รอบถัดไปเพื่อวาดกราฟแนวโน้ม
      </p>
    );
  }

  const width = 560;
  const height = 140;
  const padX = 16;
  const padY = 14;
  const values = points.map((p) => p.viewCount);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const span = Math.max(1, maxVal - minVal);

  const coords = points.map((pt, i) => {
    const x = padX + (i / (points.length - 1)) * (width - padX * 2);
    const y = padY + (height - padY * 2) - ((pt.viewCount - minVal) / span) * (height - padY * 2);
    return { x, y };
  });
  const path = coords.map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-36">
      <path d={path} fill="none" stroke="#6D4AFF" strokeWidth={2.5} strokeLinecap="round" />
      {coords.map((c, i) => (
        <circle key={i} cx={c.x} cy={c.y} r={3} fill="#6D4AFF" />
      ))}
    </svg>
  );
}

export function AdminMvCounterManager() {
  const { accessToken } = useAdminAuth();

  const [state, setState] = useState<MvCounterAdminResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Add MV form
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [songTitle, setSongTitle] = useState('');
  const [artistName, setArtistName] = useState('DICE');
  const [targetViewsInput, setTargetViewsInput] = useState('');

  // Filter & Editing
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState({
    songTitle: '',
    mvTitle: '',
    artistName: '',
    targetViews: '',
  });
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);
  const [historyRange, setHistoryRange] = useState<MvHistoryRange>('7d');
  const [showSetupGuide, setShowSetupGuide] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  const loadState = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const res = await fetchAdminMvCounterState(accessToken);
      setState(res);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลระบบ MV View Counter ได้',
      });
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void loadState();
  }, [loadState]);

  const handleRefreshNow = async () => {
    if (!accessToken || busyAction) return;
    setBusyAction('refresh');
    setFeedback(null);
    try {
      const res = await triggerAdminMvRefresh(accessToken);
      setState(res);
      setFeedback({
        type: res.apiStatus.connected ? 'success' : 'error',
        text: res.apiStatus.connected
          ? 'อัปเดตยอดวิวล่าสุดจาก YouTube Data API เรียบร้อยแล้ว'
          : res.apiStatus.message,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'ไม่สามารถซิงก์ข้อมูลได้',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleDiscoverOfficial = async () => {
    if (!accessToken || busyAction) return;
    setBusyAction('discover');
    setFeedback(null);
    try {
      const res = await discoverAdminDiceMvs(accessToken);
      await loadState();
      setFeedback({
        type: 'success',
        text: `ค้นหา MV ทางการจากช่อง DICE สำเร็จ (เพิ่มใหม่ ${res.added} รายการ, อัปเดต ${res.updated} รายการ)`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'ค้นหา MV ทางการไม่สำเร็จ',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleAddTrack = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken || busyAction) return;
    const trimmedUrl = youtubeUrl.trim();
    if (!trimmedUrl) {
      setFeedback({ type: 'error', text: 'กรุณากรอกลิงก์ YouTube MV หรือ Video ID' });
      return;
    }

    const rawTargetInput = targetViewsInput.replace(/,/g, '').trim();
    const parsedTarget = rawTargetInput ? Number(rawTargetInput) : undefined;
    const targetViews =
      parsedTarget !== undefined && Number.isFinite(parsedTarget) && parsedTarget >= 1000
        ? Math.floor(parsedTarget)
        : undefined;

    setBusyAction('add');
    setFeedback(null);
    try {
      const res = await createAdminMvTrack(accessToken, {
        youtubeUrl: trimmedUrl,
        songTitle: songTitle.trim() || undefined,
        artistName: artistName.trim() || 'DICE',
        ...(targetViews !== undefined ? { targetViews } : {}),
        isActive: true,
      });
      setYoutubeUrl('');
      setSongTitle('');
      setTargetViewsInput('');
      setFeedback({
        type: 'success',
        text: `เพิ่ม "${res.track.songTitle}" เข้าสู่ระบบติดตามแล้ว (${formatNumber(
          res.track.currentViews
        )} วิว)`,
      });
      await loadState();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'เพิ่ม MV ไม่สำเร็จ',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const startEdit = (track: MvTrackRecord) => {
    setEditingId(track.id);
    setEditDraft({
      songTitle: track.songTitle,
      mvTitle: track.mvTitle,
      artistName: track.artistName,
      targetViews: String(track.targetViews),
    });
  };

  const saveEdit = async (id: string) => {
    if (!accessToken || busyAction) return;
    const targetViews = Number(editDraft.targetViews.replace(/,/g, '').trim());
    if (!Number.isFinite(targetViews) || targetViews < 1000) {
      setFeedback({ type: 'error', text: 'เป้าหมายยอดวิวต้องมีค่าอย่างน้อย 1,000' });
      return;
    }

    setBusyAction(`edit-${id}`);
    setFeedback(null);
    try {
      await updateAdminMvTrack(accessToken, id, {
        songTitle: editDraft.songTitle.trim(),
        mvTitle: editDraft.mvTitle.trim(),
        artistName: editDraft.artistName.trim(),
        targetViews: Math.floor(targetViews),
      });
      setEditingId(null);
      setFeedback({ type: 'success', text: 'บันทึกการแก้ไข MV เรียบร้อยแล้ว' });
      await loadState();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'บันทึกการแก้ไขไม่สำเร็จ',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleActive = async (track: MvTrackRecord) => {
    if (!accessToken || busyAction) return;
    setBusyAction(`toggle-${track.id}`);
    try {
      await updateAdminMvTrack(accessToken, track.id, { isActive: !track.isActive });
      await loadState();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'เปลี่ยนสถานะการติดตามไม่สำเร็จ',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!accessToken || busyAction) return;
    setBusyAction(`del-${id}`);
    try {
      await deleteAdminMvTrack(accessToken, id);
      setConfirmDeleteId(null);
      setFeedback({ type: 'success', text: 'ลบรายการ MV ออกจากระบบติดตามแล้ว' });
      await loadState();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'ลบรายการ MV ไม่สำเร็จ',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const copySql = async () => {
    try {
      await navigator.clipboard.writeText(MIGRATION_SQL_SNIPPET);
      setCopiedSql(true);
      window.setTimeout(() => setCopiedSql(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const tracks = state?.tracks ?? [];
  const filteredTracks = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return tracks;
    return tracks.filter(
      (t) =>
        t.songTitle.toLowerCase().includes(q) ||
        t.mvTitle.toLowerCase().includes(q) ||
        t.videoId.toLowerCase().includes(q)
    );
  }, [tracks, search]);

  const filterHistoryByRange = (pts: MvViewHistoryPoint[]): MvViewHistoryPoint[] => {
    const msWindow =
      historyRange === '30d'
        ? 30 * 24 * 60 * 60 * 1000
        : historyRange === '7d'
          ? 7 * 24 * 60 * 60 * 1000
          : 24 * 60 * 60 * 1000;
    const cutoff = Date.now() - msWindow;
    return pts.filter((p) => {
      const t = new Date(p.recordedAt).getTime();
      return !Number.isNaN(t) && t >= cutoff;
    });
  };

  const apiStatus = state?.apiStatus;

  return (
    <div className="space-y-6">
      {/* Header & Top Actions */}
      <div className="rounded-3xl border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#15131E] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#6D4AFF] dark:text-[#C4B5FF]">
              <Youtube className="w-4 h-4" />
              <span>DICE LIVE COUNT · ADMIN CONSOLE</span>
            </div>
            <h2 className="text-xl font-bold text-[#22212A] dark:text-[#F4F3F8]">
              จัดการรายการ Music Video และเป้าหมายยอดวิว
            </h2>
            <p className="text-xs text-[#777584] dark:text-[#A19DB2]">
              โหมดจัดเก็บ:{' '}
              <strong className="text-[#22212A] dark:text-[#F4F3F8]">
                {apiStatus?.storageMode === 'supabase'
                  ? 'Supabase PostgreSQL'
                  : 'Cloud Backup (พร้อมอัปเกรดขึ้น Supabase SQL)'}
              </strong>{' '}
              · อัปเดตล่าสุด: {formatDateTimeTh(state?.summary.lastUpdatedAt)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href="/extension/dice-live-count"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 min-h-[42px] rounded-xl border border-[#DFD6FF] dark:border-[#392E63] text-xs font-semibold text-[#4930A8] dark:text-[#D5C9FF] hover:bg-[#F4F1FF] dark:hover:bg-[#221C3A] transition-colors"
            >
              <span>เปิดหน้า DICE LIVE COUNT</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>

            <button
              type="button"
              onClick={handleDiscoverOfficial}
              disabled={Boolean(busyAction)}
              className="inline-flex items-center gap-1.5 px-4 min-h-[42px] rounded-xl bg-[#EFEAFF] hover:bg-[#E2D8FF] dark:bg-[#251D40] dark:hover:bg-[#312654] text-xs font-semibold text-[#4930A8] dark:text-[#E5DEFF] transition-colors cursor-pointer disabled:opacity-55"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                {busyAction === 'discover'
                  ? 'กำลังค้นหา MV...'
                  : 'ค้นหา MV ทางการจากช่อง DICE'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleRefreshNow}
              disabled={Boolean(busyAction)}
              className="inline-flex items-center gap-1.5 px-4 min-h-[42px] rounded-xl bg-[#6D4AFF] hover:bg-[#5B3DF5] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-55"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${busyAction === 'refresh' ? 'animate-spin' : ''}`}
              />
              <span>{busyAction === 'refresh' ? 'กำลังซิงก์...' : 'ซิงก์ยอดวิวจาก YouTube ทันที'}</span>
            </button>
          </div>
        </div>

        {/* Status Chips */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          <div className="rounded-2xl border border-[#EFEBF7] dark:border-[#26203B] bg-[#FAF9FE] dark:bg-[#191529] px-4 py-3 flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] text-[#777584] dark:text-[#A19DB2]">YouTube Data API v3</p>
              <p className="text-xs font-bold text-[#22212A] dark:text-[#F4F3F8] mt-0.5">
                {apiStatus?.connected
                  ? 'เชื่อมต่อและซิงก์ปกติ'
                  : apiStatus?.status === 'missing_key'
                    ? 'ยังไม่ได้ตั้งค่า YOUTUBE_API_KEY'
                    : 'พบข้อผิดพลาดในการซิงก์'}
              </p>
            </div>
            {apiStatus?.connected ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
            ) : (
              <WifiOff className="w-5 h-5 text-amber-500 shrink-0" />
            )}
          </div>

          <div className="rounded-2xl border border-[#EFEBF7] dark:border-[#26203B] bg-[#FAF9FE] dark:bg-[#191529] px-4 py-3 flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] text-[#777584] dark:text-[#A19DB2]">ยอดวิวรวม MV ที่เปิดใช้งาน</p>
              <p className="text-sm font-bold tabular-nums text-[#22212A] dark:text-[#F4F3F8] mt-0.5">
                {formatNumber(state?.summary.totalViews ?? 0)} วิว
              </p>
            </div>
            <Activity className="w-5 h-5 text-[#6D4AFF] shrink-0" />
          </div>

          <div className="rounded-2xl border border-[#EFEBF7] dark:border-[#26203B] bg-[#FAF9FE] dark:bg-[#191529] px-4 py-3 flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] text-[#777584] dark:text-[#A19DB2]">ตาราง Supabase (`mv_tracks`)</p>
              <p className="text-xs font-bold text-[#22212A] dark:text-[#F4F3F8] mt-0.5">
                {apiStatus?.supabaseTableReady
                  ? 'พร้อมใช้งานบน Supabase'
                  : 'ยังไม่ได้รัน Migration SQL (ใช้ Cloud Backup)'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowSetupGuide((prev) => !prev)}
              className="text-xs font-semibold text-[#6D4AFF] hover:underline cursor-pointer shrink-0"
            >
              {showSetupGuide ? 'ซ่อนคู่มือ' : 'คู่มือตั้งค่า'}
            </button>
          </div>
        </div>

        {/* Setup Guide for API Key / Supabase SQL Migration */}
        {(showSetupGuide || apiStatus?.status === 'missing_key') && (
          <div className="rounded-2xl border border-[#DFD6FF] dark:border-[#392E63] bg-[#F8F5FF] dark:bg-[#1A152C] p-4 space-y-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <p className="font-bold text-[#4930A8] dark:text-[#E5DEFF] flex items-center gap-1.5">
                <Database className="w-4 h-4" />
                <span>คู่มือการเชื่อมต่อ YouTube Data API v3 และ Supabase SQL</span>
              </p>
              <button
                type="button"
                onClick={copySql}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-[#251D40] border border-[#DFD6FF] dark:border-[#392E63] font-semibold text-[#4930A8] dark:text-[#E5DEFF] cursor-pointer"
              >
                {copiedSql ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedSql ? 'คัดลอกแล้ว' : 'คัดลอก SQL'}</span>
              </button>
            </div>
            <ol className="list-decimal pl-5 space-y-1 text-[#554E6B] dark:text-[#C2BBD8]">
              <li>
                ตั้งค่า Environment Variable ชื่อ <code>YOUTUBE_API_KEY</code> บนฝั่ง Server เท่านั้น
                (ห้ามใส่ Key ลงใน Frontend)
              </li>
              <li>
                เปิด Supabase Dashboard → SQL Editor แล้วรันสคริปต์จาก{' '}
                <code>supabase/migrations/20261211_dice_mv_counter.sql</code> เพื่อเปิดตาราง{' '}
                <code>mv_tracks</code> และ <code>mv_view_history</code>
              </li>
            </ol>
            <pre className="p-3 rounded-xl bg-[#151221] text-[#D8D0F5] overflow-x-auto text-[11px] leading-relaxed">
              {MIGRATION_SQL_SNIPPET}
            </pre>
          </div>
        )}

        {feedback && (
          <div
            className={`rounded-2xl px-4 py-3 text-xs sm:text-sm font-medium flex items-center gap-2 ${
              feedback.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300'
                : 'bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}
      </div>

      {/* Main Split: Add Form + MV List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Add MV Form */}
        <form
          onSubmit={handleAddTrack}
          className="lg:col-span-4 rounded-3xl border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#15131E] p-5 space-y-4"
        >
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-[#F4F1FF] dark:bg-[#251D40] text-[#6D4AFF] flex items-center justify-center">
              <Plus className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#22212A] dark:text-[#F4F3F8]">
                เพิ่ม MV ใหม่เข้าสู่ระบบติดตาม
              </h3>
              <p className="text-[11px] text-[#777584] dark:text-[#A19DB2]">
                วางลิงก์ YouTube เพื่อดึงชื่อ รูปปก และยอดวิวจริงอัตโนมัติ
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-[#3C394A] dark:text-[#D5D1E4] mb-1">
                ลิงก์ YouTube MV หรือ Video ID *
              </label>
              <input
                type="text"
                required
                value={youtubeUrl}
                onChange={(e) => setYoutubeUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                className="w-full px-3 min-h-[42px] rounded-xl border border-[#E6E3EF] dark:border-[#2D2745] bg-[#FAF9FE] dark:bg-[#1B172A] text-base sm:text-xs text-[#22212A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6D4AFF]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3C394A] dark:text-[#D5D1E4] mb-1">
                ชื่อเพลง (เว้นว่างไว้เพื่อดึงจากชื่อ YouTube อัตโนมัติ)
              </label>
              <input
                type="text"
                value={songTitle}
                onChange={(e) => setSongTitle(e.target.value)}
                placeholder="เช่น Mona Lisa หรือ Trap U"
                className="w-full px-3 min-h-[42px] rounded-xl border border-[#E6E3EF] dark:border-[#2D2745] bg-[#FAF9FE] dark:bg-[#1B172A] text-base sm:text-xs text-[#22212A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6D4AFF]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#3C394A] dark:text-[#D5D1E4] mb-1">
                  ศิลปิน / ยูนิต
                </label>
                <input
                  type="text"
                  value={artistName}
                  onChange={(e) => setArtistName(e.target.value)}
                  className="w-full px-3 min-h-[42px] rounded-xl border border-[#E6E3EF] dark:border-[#2D2745] bg-[#FAF9FE] dark:bg-[#1B172A] text-base sm:text-xs text-[#22212A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6D4AFF]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3C394A] dark:text-[#D5D1E4] mb-1">
                  เป้าหมายยอดวิว (เว้นว่าง = อัตโนมัติ)
                </label>
                <input
                  type="number"
                  min={1000}
                  step={1000}
                  value={targetViewsInput}
                  onChange={(e) => setTargetViewsInput(e.target.value)}
                  placeholder="อัตโนมัติ (100K, 500K, 1M...)"
                  className="w-full px-3 min-h-[42px] rounded-xl border border-[#E6E3EF] dark:border-[#2D2745] bg-[#FAF9FE] dark:bg-[#1B172A] text-base sm:text-xs tabular-nums text-[#22212A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6D4AFF]"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={Boolean(busyAction)}
            className="w-full min-h-[44px] rounded-xl bg-[#6D4AFF] hover:bg-[#5B3DF5] text-white text-xs sm:text-sm font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-55"
          >
            {busyAction === 'add' ? 'กำลังดึงข้อมูลจาก YouTube...' : 'เพิ่ม MV เข้าสู่ระบบติดตาม'}
          </button>
        </form>

        {/* Managed MV List */}
        <div className="lg:col-span-8 rounded-3xl border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#15131E] p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <h3 className="text-sm sm:text-base font-bold text-[#22212A] dark:text-[#F4F3F8]">
              รายการ MV ทั้งหมดในระบบ ({filteredTracks.length})
            </h3>
            <div className="relative">
              <Search className="w-4 h-4 text-[#8D899E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ค้นหาชื่อเพลง หรือ Video ID..."
                className="w-full sm:w-64 pl-9 pr-3 min-h-[40px] rounded-xl border border-[#E6E3EF] dark:border-[#2D2745] bg-[#FAF9FE] dark:bg-[#1B172A] text-base sm:text-xs text-[#22212A] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#6D4AFF]"
              />
            </div>
          </div>

          {loading ? (
            <p className="text-xs text-[#777584] py-8 text-center">กำลังโหลดรายการ MV...</p>
          ) : filteredTracks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#DFD6FF] dark:border-[#392E63] p-8 text-center space-y-2">
              <p className="text-sm font-semibold text-[#22212A] dark:text-[#F4F3F8]">
                ยังไม่มีรายการ MV ในระบบ
              </p>
              <p className="text-xs text-[#777584] dark:text-[#A19DB2]">
                กดปุ่ม "ค้นหา MV ทางการจากช่อง DICE" ด้านบน หรือกรอกลิงก์ YouTube เพื่อเพิ่มรายการแรก
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredTracks.map((track) => {
                const isEditing = editingId === track.id;
                const isExpanded = expandedHistoryId === track.id;
                const mvPoints = filterHistoryByRange(state?.historyByMv[track.id] ?? []);

                return (
                  <div
                    key={track.id}
                    className={`rounded-2xl border p-3.5 sm:p-4 space-y-3 transition-colors ${
                      track.isActive
                        ? 'border-[#E6E3EF] dark:border-[#2C2642] bg-[#FCFBFF] dark:bg-[#191625]'
                        : 'border-[#E6E3EF]/60 dark:border-[#262038] bg-[#F5F4F8] dark:bg-[#13111B] opacity-75'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <img
                          src={
                            track.thumbnailUrl ||
                            `https://i.ytimg.com/vi/${encodeURIComponent(track.videoId)}/hqdefault.jpg`
                          }
                          alt={track.songTitle}
                          className="w-24 aspect-video rounded-xl object-cover shrink-0 bg-[#120F1D]"
                        />
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-[#22212A] dark:text-white truncate">
                              {track.songTitle}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                                track.isActive
                                  ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-zinc-500/15 text-zinc-600 dark:text-zinc-300'
                              }`}
                            >
                              {track.isActive ? 'กำลังติดตาม' : 'ปิดติดตาม'}
                            </span>
                          </div>
                          <p className="text-xs text-[#777584] dark:text-[#A19DB2] line-clamp-1">
                            {track.mvTitle}
                          </p>
                          <p className="text-xs font-semibold tabular-nums text-[#4930A8] dark:text-[#C5B7FF]">
                            ยอดวิวปัจจุบัน: {formatNumber(track.currentViews)} · เป้าหมาย:{' '}
                            {formatNumber(track.targetViews)} ({track.progressPercent.toFixed(1)}%)
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(track)}
                          disabled={Boolean(busyAction)}
                          className="px-3 min-h-[36px] rounded-xl border border-[#DFD6FF] dark:border-[#392E63] text-xs font-semibold text-[#4930A8] dark:text-[#D5C9FF] hover:bg-[#F4F1FF] dark:hover:bg-[#251D40] cursor-pointer"
                        >
                          {track.isActive ? 'พักติดตาม' : 'เปิดติดตาม'}
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setExpandedHistoryId(isExpanded ? null : track.id)
                          }
                          className="inline-flex items-center gap-1 px-3 min-h-[36px] rounded-xl border border-[#E6E3EF] dark:border-[#2F294A] text-xs font-semibold text-[#3C394A] dark:text-[#E2DFF0] hover:bg-[#F4F2FA] dark:hover:bg-[#221D36] cursor-pointer"
                        >
                          <BarChart3 className="w-3.5 h-3.5 text-[#6D4AFF]" />
                          <span>ประวัติ</span>
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => (isEditing ? setEditingId(null) : startEdit(track))}
                          className="inline-flex items-center gap-1 px-3 min-h-[36px] rounded-xl border border-[#E6E3EF] dark:border-[#2F294A] text-xs font-semibold text-[#3C394A] dark:text-[#E2DFF0] hover:bg-[#F4F2FA] dark:hover:bg-[#221D36] cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>แก้ไข</span>
                        </button>

                        {confirmDeleteId === track.id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleDelete(track.id)}
                              disabled={Boolean(busyAction)}
                              className="px-2.5 min-h-[36px] rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
                            >
                              ยืนยันลบ
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2.5 min-h-[36px] rounded-xl border border-[#E6E3EF] dark:border-[#2F294A] text-xs font-semibold cursor-pointer"
                            >
                              ยกเลิก
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(track.id)}
                            aria-label={`ลบ ${track.songTitle}`}
                            className="inline-flex items-center justify-center w-9 h-9 rounded-xl border border-rose-200 dark:border-rose-900/50 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Inline Edit Panel */}
                    {isEditing && (
                      <div className="pt-3 border-t border-[#EAE5F6] dark:border-[#2A2440] grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-[#777584] mb-1">
                            ชื่อเพลง
                          </label>
                          <input
                            type="text"
                            value={editDraft.songTitle}
                            onChange={(e) =>
                              setEditDraft((prev) => ({ ...prev, songTitle: e.target.value }))
                            }
                            className="w-full px-3 min-h-[38px] rounded-xl border border-[#E6E3EF] dark:border-[#2D2745] bg-white dark:bg-[#15131E] text-base sm:text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#777584] mb-1">
                            เป้าหมายยอดวิว
                          </label>
                          <input
                            type="number"
                            min={1000}
                            value={editDraft.targetViews}
                            onChange={(e) =>
                              setEditDraft((prev) => ({ ...prev, targetViews: e.target.value }))
                            }
                            className="w-full px-3 min-h-[38px] rounded-xl border border-[#E6E3EF] dark:border-[#2D2745] bg-white dark:bg-[#15131E] text-base sm:text-xs tabular-nums"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-semibold text-[#777584] mb-1">
                            ชื่อ MV เต็ม
                          </label>
                          <input
                            type="text"
                            value={editDraft.mvTitle}
                            onChange={(e) =>
                              setEditDraft((prev) => ({ ...prev, mvTitle: e.target.value }))
                            }
                            className="w-full px-3 min-h-[38px] rounded-xl border border-[#E6E3EF] dark:border-[#2D2745] bg-white dark:bg-[#15131E] text-base sm:text-xs"
                          />
                        </div>
                        <div className="sm:col-span-2 flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="px-4 min-h-[36px] rounded-xl border border-[#E6E3EF] dark:border-[#2D2745] text-xs font-semibold cursor-pointer"
                          >
                            ยกเลิก
                          </button>
                          <button
                            type="button"
                            onClick={() => saveEdit(track.id)}
                            disabled={Boolean(busyAction)}
                            className="px-4 min-h-[36px] rounded-xl bg-[#6D4AFF] hover:bg-[#5B3DF5] text-white text-xs font-semibold cursor-pointer"
                          >
                            บันทึกการแก้ไข
                          </button>
                        </div>
                      </div>
                    )}

                    {/* History & Per-MV Growth Panel */}
                    {isExpanded && (
                      <div className="pt-3 border-t border-[#EAE5F6] dark:border-[#2A2440] space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#22212A] dark:text-[#F4F3F8]">
                            ประวัติ Snapshot ยอดวิวจริง ({mvPoints.length} จุด)
                          </span>
                          <div className="inline-flex gap-1">
                            {(['24h', '7d', '30d'] as MvHistoryRange[]).map((r) => (
                              <button
                                key={r}
                                type="button"
                                onClick={() => setHistoryRange(r)}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                                  historyRange === r
                                    ? 'bg-[#6D4AFF] text-white'
                                    : 'bg-[#F1ECFF] dark:bg-[#251D40] text-[#4930A8] dark:text-[#D5C9FF]'
                                }`}
                              >
                                {r.toUpperCase()}
                              </button>
                            ))}
                          </div>
                        </div>

                        <AdminMiniHistoryChart points={mvPoints} />

                        {mvPoints.length > 0 && (
                          <div className="max-h-44 overflow-y-auto rounded-xl border border-[#EAE5F6] dark:border-[#2A2440]">
                            <table className="w-full text-left text-xs">
                              <thead className="bg-[#F6F4FC] dark:bg-[#201A34] text-[#777584] dark:text-[#A19DB2]">
                                <tr>
                                  <th className="px-3 py-2 font-semibold">เวลาที่บันทึก</th>
                                  <th className="px-3 py-2 font-semibold text-right">ยอดวิวจริง</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[#EFEBF7] dark:divide-[#27213E]">
                                {[...mvPoints]
                                  .reverse()
                                  .slice(0, 30)
                                  .map((pt) => (
                                    <tr key={pt.id}>
                                      <td className="px-3 py-1.5 text-[#554E6B] dark:text-[#C2BBD8] tabular-nums">
                                        {formatDateTimeTh(pt.recordedAt)}
                                      </td>
                                      <td className="px-3 py-1.5 text-right font-semibold tabular-nums text-[#22212A] dark:text-white">
                                        {formatNumber(pt.viewCount)}
                                      </td>
                                    </tr>
                                  ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
