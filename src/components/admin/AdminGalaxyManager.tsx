import {
  CheckCircle2,
  Database,
  Dices,
  Eye,
  EyeOff,
  Flag,
  Loader2,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import {
  adminBulkDeleteGalaxyMessages,
  adminModerateGalaxyMessage,
  adminResolveGalaxyReport,
  fetchAdminGalaxyOverview,
} from '../../services/galaxyApi';
import type { GalaxyAdminOverviewResponse } from '../../types/galaxy';

const PIP_GRID_DOTS: Record<1 | 2 | 3 | 4 | 5 | 6, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

function getSizeLabel(starSize: number): string {
  if (starSize >= 1.38) return 'ใหญ่';
  if (starSize <= 0.88) return 'เล็ก';
  return 'กลาง';
}

export function AdminGalaxyManager() {
  const { accessToken } = useAdminAuth();
  const [overview, setOverview] = useState<GalaxyAdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'messages' | 'reports'>('messages');
  const [filterKind, setFilterKind] = useState<'all' | 'fan' | 'sample' | 'hidden'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmBulkSamples, setConfirmBulkSamples] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await fetchAdminGalaxyOverview(accessToken);
      setOverview(data);
      setSelectedIds((prev) => {
        const valid = new Set(data.messages.map((m) => m.id));
        const next = new Set<string>();
        prev.forEach((id) => {
          if (valid.has(id)) next.add(id);
        });
        return next;
      });
    } catch {
      setErrorMsg('ไม่สามารถโหลดข้อมูล A Little Galaxy for DICE ได้');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const filteredMessages = useMemo(() => {
    const list = overview?.messages || [];
    const q = searchQuery.trim().toLowerCase();
    return list.filter((msg) => {
      if (filterKind === 'fan' && msg.isSample) return false;
      if (filterKind === 'sample' && !msg.isSample) return false;
      if (filterKind === 'hidden' && !msg.isHidden) return false;
      if (!q) return true;
      return (
        msg.senderName.toLowerCase().includes(q) || msg.message.toLowerCase().includes(q)
      );
    });
  }, [overview?.messages, filterKind, searchQuery]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleModerate = async (id: string, action: 'hide' | 'restore' | 'delete') => {
    if (!accessToken) return;
    setBusyId(id);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await adminModerateGalaxyMessage(accessToken, id, action);
      setConfirmDeleteId(null);
      setStatusMsg(
        action === 'delete'
          ? 'ลบลูกเต๋าออกจากกาแล็กซีเรียบร้อยแล้ว'
          : action === 'hide'
            ? 'ซ่อนลูกเต๋าเรียบร้อยแล้ว'
            : 'แสดงลูกเต๋ากลับเข้าสู่วงโคจรแล้ว'
      );
      await loadOverview();
    } catch {
      setErrorMsg('ไม่สามารถดำเนินการกับลูกเต๋าดวงนี้ได้');
    } finally {
      setBusyId(null);
    }
  };

  const handleBulkDeleteSelected = async () => {
    if (!accessToken || selectedIds.size === 0) return;
    setBusyId('bulk-selected');
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await adminBulkDeleteGalaxyMessages(accessToken, {
        mode: 'ids',
        ids: Array.from(selectedIds),
      });
      setSelectedIds(new Set());
      setStatusMsg(`ลบลูกเต๋าที่เลือกจำนวน ${res.deletedCount} ดวงเรียบร้อยแล้ว`);
      await loadOverview();
    } catch {
      setErrorMsg('ลบลูกเต๋าที่เลือกไม่สำเร็จ');
    } finally {
      setBusyId(null);
    }
  };

  const handleBulkDeleteSamples = async () => {
    if (!accessToken) return;
    setBusyId('bulk-samples');
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await adminBulkDeleteGalaxyMessages(accessToken, { mode: 'samples' });
      setConfirmBulkSamples(false);
      setStatusMsg(`ลบลูกเต๋าข้อความตัวอย่างจำนวน ${res.deletedCount} ดวงเรียบร้อยแล้ว`);
      await loadOverview();
    } catch {
      setErrorMsg('ลบลูกเต๋าข้อความตัวอย่างไม่สำเร็จ');
    } finally {
      setBusyId(null);
    }
  };

  const handleResolveReport = async (
    reportId: string,
    action: 'hide_target' | 'delete_target' | 'dismiss'
  ) => {
    if (!accessToken) return;
    setBusyId(reportId);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await adminResolveGalaxyReport(accessToken, reportId, action);
      setStatusMsg('อัปเดตสถานะรายงานเรียบร้อยแล้ว');
      await loadOverview();
    } catch {
      setErrorMsg('ดำเนินการจัดการรายงานไม่สำเร็จ');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#6D4AFF] dark:text-[#B9A7FF] flex items-center gap-1.5">
              <Dices className="w-3.5 h-3.5" />
              <span>A LITTLE GALAXY FOR DICE STUDIO</span>
            </p>
            <h2 className="text-xl font-bold text-[#22212A] dark:text-[#F4F3F8] mt-1">
              จัดการลูกเต๋าดวงดาวและรายงานความเหมาะสม
            </h2>
          </div>

          <button
            type="button"
            onClick={() => void loadOverview()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#DFD6FF] dark:border-[#342A5E] text-xs font-semibold text-[#4930A8] dark:text-[#D5C9FF] hover:bg-[#EFEAFF] dark:hover:bg-[#241B47] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>รีเฟรช</span>
          </button>
        </div>

        {overview && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-2xl border border-[#EFEAF9] dark:border-[#282438] bg-[#FAF9FE] dark:bg-[#1B172B] p-3.5">
              <p className="text-[11px] text-[#6B6780] dark:text-[#A49EB8]">ลูกเต๋าที่แสดงผล</p>
              <p className="text-xl font-bold text-[#22212A] dark:text-[#F4F3F8] tabular-nums mt-0.5">
                {overview.stats.visibleStars}
              </p>
            </div>
            <div className="rounded-2xl border border-[#EFEAF9] dark:border-[#282438] bg-[#FAF9FE] dark:bg-[#1B172B] p-3.5">
              <p className="text-[11px] text-[#6B6780] dark:text-[#A49EB8]">ซ่อนอยู่</p>
              <p className="text-xl font-bold text-[#22212A] dark:text-[#F4F3F8] tabular-nums mt-0.5">
                {overview.stats.hiddenStars}
              </p>
            </div>
            <div className="rounded-2xl border border-[#EFEAF9] dark:border-[#282438] bg-[#FAF9FE] dark:bg-[#1B172B] p-3.5">
              <p className="text-[11px] text-[#6B6780] dark:text-[#A49EB8]">ลูกเต๋าตัวอย่าง</p>
              <p className="text-xl font-bold text-[#22212A] dark:text-[#F4F3F8] tabular-nums mt-0.5">
                {overview.stats.sampleStars}
              </p>
            </div>
            <div className="rounded-2xl border border-[#EFEAF9] dark:border-[#282438] bg-[#FAF9FE] dark:bg-[#1B172B] p-3.5">
              <p className="text-[11px] text-[#6B6780] dark:text-[#A49EB8]">รายงานรอตรวจ</p>
              <p
                className={`text-xl font-bold tabular-nums mt-0.5 ${
                  overview.stats.openReports > 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {overview.stats.openReports}
              </p>
            </div>
          </div>
        )}

        {overview && (
          <div
            className={`rounded-2xl border px-4 py-3 text-xs flex items-center gap-2.5 ${
              overview.supabaseTablesReady
                ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/20 text-emerald-800 dark:text-emerald-200'
                : 'border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/20 text-amber-800 dark:text-amber-200'
            }`}
          >
            <Database className="w-4 h-4 shrink-0" />
            <span>
              {overview.supabaseTablesReady
                ? 'เชื่อมต่อฐานข้อมูล Supabase PostgreSQL (galaxy_messages / galaxy_reports) สำเร็จแล้ว'
                : 'กำลังทำงานในโหมด Cloud Storage Fallback — ข้อมูลและการลบลูกเต๋าจะถูกบันทึกถาวรในระบบหลังบ้าน'}
            </span>
          </div>
        )}

        {statusMsg && (
          <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-2.5 text-xs text-emerald-700 dark:text-emerald-200">
            {statusMsg}
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 px-4 py-2.5 text-xs text-rose-700 dark:text-rose-200">
            {errorMsg}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center rounded-full border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#15131E] p-1">
          <button
            type="button"
            onClick={() => setActiveTab('messages')}
            className={`px-4 py-2 rounded-full text-xs font-semibold cursor-pointer ${
              activeTab === 'messages'
                ? 'bg-[#6D4AFF] text-white'
                : 'text-[#656278] dark:text-[#A19DB2]'
            }`}
          >
            ลูกเต๋าดวงดาวทั้งหมด ({overview?.messages.length ?? 0})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('reports')}
            className={`px-4 py-2 rounded-full text-xs font-semibold cursor-pointer ${
              activeTab === 'reports'
                ? 'bg-[#6D4AFF] text-white'
                : 'text-[#656278] dark:text-[#A19DB2]'
            }`}
          >
            รายงานความเหมาะสม ({overview?.stats.openReports ?? 0} รอตรวจ)
          </button>
        </div>

        {activeTab === 'messages' && overview && overview.stats.sampleStars > 0 && (
          <div className="flex items-center gap-2">
            {confirmBulkSamples ? (
              <div className="inline-flex items-center gap-2 rounded-full border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 py-1.5 text-xs">
                <span className="text-rose-700 dark:text-rose-200">
                  ยืนยันลบลูกเต๋าตัวอย่าง {overview.stats.sampleStars} ดวง?
                </span>
                <button
                  type="button"
                  disabled={busyId === 'bulk-samples'}
                  onClick={() => void handleBulkDeleteSamples()}
                  className="px-2.5 py-1 rounded-full bg-rose-600 text-white font-semibold cursor-pointer"
                >
                  ลบเลย
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmBulkSamples(false)}
                  className="px-2 py-1 text-[#656278] dark:text-[#A19DB2] cursor-pointer"
                >
                  ยกเลิก
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmBulkSamples(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-rose-200 dark:border-rose-900/60 bg-white dark:bg-[#15131E] text-xs font-semibold text-rose-600 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>ลบลูกเต๋าตัวอย่างทั้งหมด ({overview.stats.sampleStars})</span>
              </button>
            )}
          </div>
        )}
      </div>

      {loading && !overview ? (
        <div className="rounded-3xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-12 flex items-center justify-center gap-2 text-xs text-[#777584]">
          <Loader2 className="w-5 h-5 animate-spin text-[#6D4AFF]" />
          <span>กำลังโหลดข้อมูล...</span>
        </div>
      ) : activeTab === 'messages' ? (
        <div className="space-y-4">
          {/* Filter, Search & Bulk Delete Bar */}
          <div className="rounded-2xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'ทั้งหมด' },
                  { id: 'fan', label: 'แฟนคลับเขียน' },
                  { id: 'sample', label: 'ข้อความตัวอย่าง' },
                  { id: 'hidden', label: 'ซ่อนอยู่' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterKind(tab.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                    filterKind === tab.id
                      ? 'bg-[#EFEAFF] dark:bg-[#2C2159] text-[#4930A8] dark:text-[#E2DAFF]'
                      : 'text-[#656278] dark:text-[#A19DB2] hover:bg-[#F7F5FC] dark:hover:bg-[#1E1A2D]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 flex-1 sm:flex-initial justify-end">
              {selectedIds.size > 0 && (
                <button
                  type="button"
                  disabled={busyId === 'bulk-selected'}
                  onClick={() => void handleBulkDeleteSelected()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>ลบที่เลือก ({selectedIds.size})</span>
                </button>
              )}

              <div className="relative min-w-[200px] flex-1 sm:flex-initial">
                <Search className="w-3.5 h-3.5 text-[#8A85A0] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ค้นหาชื่อหรือข้อความ..."
                  className="w-full rounded-full border border-[#E6E3EF] dark:border-[#2C2740] bg-[#FAF9FE] dark:bg-[#1B172B] pl-8 pr-3.5 py-1.5 text-xs text-[#22212A] dark:text-[#F4F3F8] placeholder:text-[#8A85A0] focus:outline-none focus:ring-1 focus:ring-[#6D4AFF]"
                />
              </div>
            </div>
          </div>

          {filteredMessages.length === 0 ? (
            <div className="rounded-3xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-12 text-center text-xs text-[#777584]">
              ไม่พบลูกเต๋าในหมวดหมู่นี้
            </div>
          ) : (
            <div className="space-y-3">
              {filteredMessages.map((msg) => {
                const isSelected = selectedIds.has(msg.id);
                const isConfirming = confirmDeleteId === msg.id;
                return (
                  <div
                    key={msg.id}
                    className={`rounded-2xl bg-white dark:bg-[#15131E] border p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4 transition-colors ${
                      isSelected
                        ? 'border-[#6D4AFF] bg-[#FAF8FF] dark:bg-[#1C1633]'
                        : 'border-[#E6E3EF] dark:border-[#282438]'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelect(msg.id)}
                        aria-label={`เลือกลูกเต๋าของ ${msg.senderName}`}
                        className="mt-1.5 w-4 h-4 rounded accent-[#6D4AFF] cursor-pointer shrink-0"
                      />

                      {/* Mini Dice Visual Preview */}
                      <div
                        className="w-8 h-8 rounded-xl border border-[#C4B5FD]/50 bg-gradient-to-br from-[#6D4AFF]/25 to-[#2D186B]/55 p-1.5 grid grid-cols-3 grid-rows-3 gap-[1.5px] shrink-0 mt-0.5"
                        aria-hidden="true"
                      >
                        {Array.from({ length: 9 }).map((_, idx) => (
                          <span
                            key={idx}
                            className={`rounded-full ${
                              PIP_GRID_DOTS[msg.diceFace].includes(idx)
                                ? 'bg-[#4930A8] dark:bg-white'
                                : 'bg-transparent'
                            }`}
                          />
                        ))}
                      </div>

                      <div className="space-y-1 min-w-0">
                        <p className="text-[11px] font-semibold text-[#6D4AFF] dark:text-[#B9A7FF] flex flex-wrap items-center gap-1.5">
                          <span>{msg.senderName}</span>
                          <span>· หน้าเต๋า {msg.diceFace}</span>
                          <span>· ขนาด{getSizeLabel(msg.starSize)}</span>
                          <span>· วงโคจร {Math.round(msg.orbitRadius)}</span>
                          {msg.isSample && (
                            <span className="px-2 py-0.5 rounded-full bg-[#EFEAFF] dark:bg-[#2B2054] text-[10px]">
                              ตัวอย่าง
                            </span>
                          )}
                          {msg.isHidden && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 text-[10px]">
                              ซ่อนอยู่
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-[#343140] dark:text-[#DDD9EE] whitespace-pre-line">
                          {msg.message}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0 self-end sm:self-start">
                      {msg.isHidden ? (
                        <button
                          type="button"
                          disabled={busyId === msg.id}
                          onClick={() => void handleModerate(msg.id, 'restore')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-emerald-300 text-emerald-700 dark:text-emerald-300 text-xs font-semibold cursor-pointer hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>แสดงคืน</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busyId === msg.id}
                          onClick={() => void handleModerate(msg.id, 'hide')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-amber-300 text-amber-700 dark:text-amber-300 text-xs font-semibold cursor-pointer hover:bg-amber-50 dark:hover:bg-amber-950/30"
                        >
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>ซ่อน</span>
                        </button>
                      )}

                      {isConfirming ? (
                        <div className="inline-flex items-center gap-1.5 rounded-full border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-2.5 py-1 text-xs">
                          <button
                            type="button"
                            disabled={busyId === msg.id}
                            onClick={() => void handleModerate(msg.id, 'delete')}
                            className="px-2.5 py-0.5 rounded-full bg-rose-600 text-white font-semibold cursor-pointer"
                          >
                            {busyId === msg.id ? 'กำลังลบ...' : 'ยืนยันลบ'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-1.5 py-0.5 text-[#656278] dark:text-[#A19DB2] cursor-pointer"
                          >
                            ยกเลิก
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={busyId === msg.id}
                          onClick={() => setConfirmDeleteId(msg.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-semibold cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>ลบลูกเต๋า</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {(overview?.reports || []).length === 0 ? (
            <div className="rounded-3xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-10 text-center text-xs text-[#777584]">
              ยังไม่มีรายงานข้อความที่ไม่เหมาะสม
            </div>
          ) : (
            (overview?.reports || []).map((rep) => (
              <div
                key={rep.id}
                className="rounded-2xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <p className="text-[11px] font-bold flex items-center gap-1.5">
                    {rep.status === 'open' ? (
                      <ShieldAlert className="w-3.5 h-3.5 text-rose-500" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                    )}
                    <span className="text-[#22212A] dark:text-[#F4F3F8]">สถานะ: {rep.status}</span>
                  </p>
                  <p className="text-xs text-rose-700 dark:text-rose-300">เหตุผล: {rep.reason}</p>
                  {rep.targetPreview && (
                    <p className="text-xs text-[#656278] dark:text-[#A19DB2] truncate">
                      ข้อความ: {rep.targetPreview}
                    </p>
                  )}
                </div>

                {rep.status === 'open' && (
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busyId === rep.id}
                      onClick={() => void handleResolveReport(rep.id, 'hide_target')}
                      className="px-3 py-1.5 rounded-full bg-amber-500 text-white text-xs font-semibold cursor-pointer"
                    >
                      ซ่อนข้อความ
                    </button>
                    <button
                      type="button"
                      disabled={busyId === rep.id}
                      onClick={() => void handleResolveReport(rep.id, 'delete_target')}
                      className="px-3 py-1.5 rounded-full bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      ลบลูกเต๋า
                    </button>
                    <button
                      type="button"
                      disabled={busyId === rep.id}
                      onClick={() => void handleResolveReport(rep.id, 'dismiss')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-[#E6E3EF] text-xs font-semibold text-[#656278] cursor-pointer"
                    >
                      <Flag className="w-3 h-3" />
                      <span>ยกคำร้อง</span>
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
