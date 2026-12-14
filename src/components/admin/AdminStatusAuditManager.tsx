import {
  AlertTriangle,
  Archive,
  Bell,
  CheckCircle2,
  ClipboardList,
  Download,
  History,
  Loader2,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Upload,
} from 'lucide-react';
import { ChangeEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { cmsStore } from '../../services/cmsStore';
import {
  ChangelogCategory,
  ChangelogEntry,
  SystemNoticeItem,
  SystemNoticeSeverity,
  SystemNoticeType,
} from '../../types/cms';
import {
  AdminSaveBar,
  useAdminDirtySync,
  useAdminDraft,
} from './AdminSaveControls';

interface StatusBundleDraft {
  notices: SystemNoticeItem[];
  changelogs: ChangelogEntry[];
}

export function AdminStatusCenterManager() {
  const [activeTab, setActiveTab] = useState<'notices' | 'changelog'>('notices');
  const [isSaving, setIsSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);

  const readCommitted = useCallback(
    (): StatusBundleDraft => ({
      notices: cmsStore.getSystemNotices(),
      changelogs: cmsStore.getChangelogEntries(),
    }),
    []
  );

  const { draft, setDraft, markSaved, discard, isDirty } =
    useAdminDraft<StatusBundleDraft>(readCommitted);
  useAdminDirtySync(isDirty);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await Promise.all([
        cmsStore.saveSystemNotices(draft.notices),
        cmsStore.saveChangelogEntries(draft.changelogs),
      ]);
      markSaved(draft);
      setLastSavedAt(Date.now());
    } finally {
      setIsSaving(false);
    }
  };

  const addNotice = () => {
    const today = new Date().toISOString().slice(0, 10);
    const next: SystemNoticeItem = {
      id: `notice-${Date.now()}`,
      type: 'announcement',
      severity: 'info',
      title: 'ประกาศใหม่จากทีมงาน PRIZE FOR DICE',
      titleEn: 'New Update from PRIZE FOR DICE',
      summary: 'รายละเอียดประกาศเพิ่มเติม...',
      summaryEn: 'Details...',
      date: today,
      isPinned: false,
      isVisible: true,
    };
    setDraft((prev) => ({ ...prev, notices: [next, ...prev.notices] }));
  };

  const updateNotice = (id: string, patch: Partial<SystemNoticeItem>) => {
    setDraft((prev) => ({
      ...prev,
      notices: prev.notices.map((n) => (n.id === id ? { ...n, ...patch } : n)),
    }));
  };

  const removeNotice = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      notices: prev.notices.filter((n) => n.id !== id),
    }));
  };

  const addChangelog = () => {
    const today = new Date().toISOString().slice(0, 10);
    const next: ChangelogEntry = {
      id: `chg-${Date.now()}`,
      version: 'v2.4.1',
      date: today,
      title: 'อัปเดตความเสถียรและแก้ไขปัญหา',
      titleEn: 'Stability & Bug Fix Release',
      category: 'fix',
      items: ['ปรับปรุงประสิทธิภาพการโหลดหน้าเว็บและการแสดงผล'],
      itemsEn: ['Improved page loading speed and responsiveness'],
      isVisible: true,
    };
    setDraft((prev) => ({ ...prev, changelogs: [next, ...prev.changelogs] }));
  };

  const updateChangelog = (id: string, patch: Partial<ChangelogEntry>) => {
    setDraft((prev) => ({
      ...prev,
      changelogs: prev.changelogs.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
  };

  const removeChangelog = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      changelogs: prev.changelogs.filter((c) => c.id !== id),
    }));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#14121C] border border-[#E6E3EF] dark:border-[#282438]">
          <button
            type="button"
            onClick={() => setActiveTab('notices')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              activeTab === 'notices'
                ? 'bg-[#6D4AFF] text-white'
                : 'text-[#6A6778] dark:text-[#A5A0B8] hover:text-[#22212A] dark:hover:text-white'
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            <span>ศูนย์ประกาศ ({draft.notices.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('changelog')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              activeTab === 'changelog'
                ? 'bg-[#6D4AFF] text-white'
                : 'text-[#6A6778] dark:text-[#A5A0B8] hover:text-[#22212A] dark:hover:text-white'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Changelog ({draft.changelogs.length})</span>
          </button>
        </div>

        <button
          type="button"
          onClick={activeTab === 'notices' ? addNotice : addChangelog}
          className="h-9 px-4 rounded-xl bg-[#6D4AFF] hover:bg-[#5734E6] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{activeTab === 'notices' ? 'เพิ่มประกาศใหม่' : 'เพิ่มเวอร์ชันใหม่'}</span>
        </button>
      </div>

      {activeTab === 'notices' ? (
        <div className="space-y-3.5">
          {draft.notices.map((notice) => (
            <div
              key={notice.id}
              className="rounded-2xl bg-white dark:bg-[#14121C] border border-[#E6E3EF] dark:border-[#282438] p-4 sm:p-5 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-[#777584]">ประเภทประกาศ</span>
                  <select
                    value={notice.type}
                    onChange={(e) =>
                      updateNotice(notice.id, { type: e.target.value as SystemNoticeType })
                    }
                    className="w-full h-9 px-2.5 rounded-lg bg-[#FAF9FC] dark:bg-[#100E18] border border-[#E6E3EF] dark:border-[#2C2640] text-xs"
                  >
                    <option value="announcement">ประกาศข่าวสาร</option>
                    <option value="update">อัปเดตระบบ</option>
                    <option value="incident">แจ้งเหตุขัดข้อง</option>
                    <option value="maintenance">ปิดปรับปรุง</option>
                    <option value="reopened">เปิดให้บริการแล้ว</option>
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-[#777584]">ระดับ</span>
                  <select
                    value={notice.severity}
                    onChange={(e) =>
                      updateNotice(notice.id, {
                        severity: e.target.value as SystemNoticeSeverity,
                      })
                    }
                    className="w-full h-9 px-2.5 rounded-lg bg-[#FAF9FC] dark:bg-[#100E18] border border-[#E6E3EF] dark:border-[#2C2640] text-xs"
                  >
                    <option value="info">ทั่วไป (Info)</option>
                    <option value="success">สำเร็จ (Success)</option>
                    <option value="warning">แจ้งเตือน (Warning)</option>
                    <option value="critical">เร่งด่วน (Critical)</option>
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-[#777584]">วันที่ (YYYY-MM-DD)</span>
                  <input
                    type="date"
                    value={notice.date}
                    onChange={(e) => updateNotice(notice.id, { date: e.target.value })}
                    className="w-full h-9 px-2.5 rounded-lg bg-[#FAF9FC] dark:bg-[#100E18] border border-[#E6E3EF] dark:border-[#2C2640] text-xs"
                  />
                </label>

                <div className="flex items-end justify-between gap-2 pb-1">
                  <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(notice.isPinned)}
                      onChange={(e) => updateNotice(notice.id, { isPinned: e.target.checked })}
                    />
                    <span>ปักหมุด</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={notice.isVisible !== false}
                      onChange={(e) => updateNotice(notice.id, { isVisible: e.target.checked })}
                    />
                    <span>แสดง</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => removeNotice(notice.id)}
                    aria-label="ลบประกาศ"
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={notice.title}
                  onChange={(e) => updateNotice(notice.id, { title: e.target.value })}
                  placeholder="หัวข้อประกาศ (TH)"
                  className="h-9 px-3 rounded-lg bg-[#FAF9FC] dark:bg-[#100E18] border border-[#E6E3EF] dark:border-[#2C2640] text-xs font-semibold"
                />
                <input
                  type="text"
                  value={notice.titleEn || ''}
                  onChange={(e) => updateNotice(notice.id, { titleEn: e.target.value })}
                  placeholder="Announcement Title (EN)"
                  className="h-9 px-3 rounded-lg bg-[#FAF9FC] dark:bg-[#100E18] border border-[#E6E3EF] dark:border-[#2C2640] text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <textarea
                  rows={2}
                  value={notice.summary}
                  onChange={(e) => updateNotice(notice.id, { summary: e.target.value })}
                  placeholder="รายละเอียดประกาศ (TH)"
                  className="p-2.5 rounded-lg bg-[#FAF9FC] dark:bg-[#100E18] border border-[#E6E3EF] dark:border-[#2C2640] text-xs"
                />
                <textarea
                  rows={2}
                  value={notice.summaryEn || ''}
                  onChange={(e) => updateNotice(notice.id, { summaryEn: e.target.value })}
                  placeholder="Announcement Details (EN)"
                  className="p-2.5 rounded-lg bg-[#FAF9FC] dark:bg-[#100E18] border border-[#E6E3EF] dark:border-[#2C2640] text-xs"
                />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-3.5">
          {draft.changelogs.map((entry) => (
            <div
              key={entry.id}
              className="rounded-2xl bg-white dark:bg-[#14121C] border border-[#E6E3EF] dark:border-[#282438] p-4 sm:p-5 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input
                  type="text"
                  value={entry.version}
                  onChange={(e) => updateChangelog(entry.id, { version: e.target.value })}
                  placeholder="v2.4.0"
                  className="h-9 px-3 rounded-lg bg-[#FAF9FC] dark:bg-[#100E18] border border-[#E6E3EF] dark:border-[#2C2640] text-xs font-mono font-bold"
                />
                <select
                  value={entry.category}
                  onChange={(e) =>
                    updateChangelog(entry.id, {
                      category: e.target.value as ChangelogCategory,
                    })
                  }
                  className="h-9 px-2.5 rounded-lg bg-[#FAF9FC] dark:bg-[#100E18] border border-[#E6E3EF] dark:border-[#2C2640] text-xs"
                >
                  <option value="release">Release (เวอร์ชันหลัก)</option>
                  <option value="feature">Feature (ฟีเจอร์ใหม่)</option>
                  <option value="fix">Fix (แก้ไขปัญหา)</option>
                  <option value="security">Security (ความปลอดภัย)</option>
                </select>
                <input
                  type="date"
                  value={entry.date}
                  onChange={(e) => updateChangelog(entry.id, { date: e.target.value })}
                  className="h-9 px-2.5 rounded-lg bg-[#FAF9FC] dark:bg-[#100E18] border border-[#E6E3EF] dark:border-[#2C2640] text-xs"
                />
                <div className="flex items-center justify-end gap-3">
                  <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={entry.isVisible !== false}
                      onChange={(e) => updateChangelog(entry.id, { isVisible: e.target.checked })}
                    />
                    <span>แสดง</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => removeChangelog(entry.id)}
                    aria-label="ลบเวอร์ชัน"
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={entry.title}
                  onChange={(e) => updateChangelog(entry.id, { title: e.target.value })}
                  placeholder="ชื่อเวอร์ชัน (TH)"
                  className="h-9 px-3 rounded-lg bg-[#FAF9FC] dark:bg-[#100E18] border border-[#E6E3EF] dark:border-[#2C2640] text-xs font-semibold"
                />
                <input
                  type="text"
                  value={entry.titleEn || ''}
                  onChange={(e) => updateChangelog(entry.id, { titleEn: e.target.value })}
                  placeholder="Release Title (EN)"
                  className="h-9 px-3 rounded-lg bg-[#FAF9FC] dark:bg-[#100E18] border border-[#E6E3EF] dark:border-[#2C2640] text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-[11px] text-[#777584]">รายการเปลี่ยนแปลง (TH · 1 บรรทัด/ข้อ)</span>
                  <textarea
                    rows={4}
                    value={entry.items.join('\n')}
                    onChange={(e) =>
                      updateChangelog(entry.id, {
                        items: e.target.value
                          .split('\n')
                          .map((s) => s.trim())
                          .filter(Boolean),
                      })
                    }
                    className="w-full p-2.5 rounded-lg bg-[#FAF9FC] dark:bg-[#100E18] border border-[#E6E3EF] dark:border-[#2C2640] text-xs"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] text-[#777584]">Changes (EN · 1 line per item)</span>
                  <textarea
                    rows={4}
                    value={(entry.itemsEn || []).join('\n')}
                    onChange={(e) =>
                      updateChangelog(entry.id, {
                        itemsEn: e.target.value
                          .split('\n')
                          .map((s) => s.trim())
                          .filter(Boolean),
                      })
                    }
                    className="w-full p-2.5 rounded-lg bg-[#FAF9FC] dark:bg-[#100E18] border border-[#E6E3EF] dark:border-[#2C2640] text-xs"
                  />
                </label>
              </div>
            </div>
          ))}
        </div>
      )}

      <AdminSaveBar
        isDirty={isDirty}
        isSaving={isSaving}
        lastSavedAt={lastSavedAt}
        onSave={handleSave}
        onDiscard={discard}
      />
    </div>
  );
}

interface AdminAuditEntry {
  id: string;
  createdAt: number;
  actorId: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  target?: string;
  summary: string;
}

interface ClientErrorEntry {
  id: string;
  createdAt: number;
  message: string;
  stack?: string;
  path: string;
  source: string;
}

export function AdminAuditBackupManager() {
  const { accessToken, adminUser } = useAdminAuth();
  const isSuperAdmin = adminUser?.role === 'Super Admin';
  const [subTab, setSubTab] = useState<'audit' | 'errors' | 'backup'>('audit');

  const [auditEntries, setAuditEntries] = useState<AdminAuditEntry[]>([]);
  const [clientErrors, setClientErrors] = useState<ClientErrorEntry[]>([]);
  const [auditQuery, setAuditQuery] = useState('');
  const [loading, setLoading] = useState(false);

  const [exporting, setExporting] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [pendingRestorePayload, setPendingRestorePayload] = useState<Record<string, unknown> | null>(
    null
  );
  const [restoreFileName, setRestoreFileName] = useState<string>('');
  const [statusMessage, setStatusMessage] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  const fetchLogs = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const [auditRes, errRes] = await Promise.all([
        fetch('/api/admin/audit-log', {
          headers: { Authorization: `Bearer ${accessToken}` },
          cache: 'no-store',
        }),
        fetch('/api/admin/client-errors', {
          headers: { Authorization: `Bearer ${accessToken}` },
          cache: 'no-store',
        }),
      ]);
      if (auditRes.ok) {
        const j = (await auditRes.json()) as { entries?: AdminAuditEntry[] };
        setAuditEntries(Array.isArray(j.entries) ? j.entries : []);
      }
      if (errRes.ok) {
        const j = (await errRes.json()) as { errors?: ClientErrorEntry[] };
        setClientErrors(Array.isArray(j.errors) ? j.errors : []);
      }
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void fetchLogs();
  }, [fetchLogs]);

  const filteredAudit = useMemo(() => {
    const q = auditQuery.trim().toLowerCase();
    if (!q) return auditEntries;
    return auditEntries.filter(
      (e) =>
        e.actorEmail.toLowerCase().includes(q) ||
        e.action.toLowerCase().includes(q) ||
        e.summary.toLowerCase().includes(q) ||
        (e.target || '').toLowerCase().includes(q)
    );
  }, [auditEntries, auditQuery]);

  const handleExportBackup = async () => {
    if (!accessToken || !isSuperAdmin) return;
    setExporting(true);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/admin/backup', {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: 'no-store',
      });
      if (!res.ok) {
        setStatusMessage({ type: 'err', text: 'ไม่สามารถส่งออกไฟล์สำรองได้ (ต้องใช้สิทธิ์ Super Admin)' });
        return;
      }
      const json = await res.json();
      const blob = new Blob([JSON.stringify(json, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `prizefordice-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setStatusMessage({ type: 'ok', text: 'ดาวน์โหลดไฟล์สำรองข้อมูลเรียบร้อยแล้ว' });
      void fetchLogs();
    } catch {
      setStatusMessage({ type: 'err', text: 'เกิดข้อผิดพลาดระหว่างส่งออกไฟล์สำรอง' });
    } finally {
      setExporting(false);
    }
  };

  const handleSelectRestoreFile = async (e: ChangeEvent<HTMLInputElement>) => {
    setStatusMessage(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const rawText = await file.text();
      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        setStatusMessage({ type: 'err', text: 'ไฟล์ JSON ไม่ใช่รูปแบบ Backup ของเว็บไซต์' });
        return;
      }
      setPendingRestorePayload(parsed);
      setRestoreFileName(file.name);
    } catch {
      setStatusMessage({ type: 'err', text: 'ไม่สามารถอ่านไฟล์ JSON ที่เลือกได้' });
    } finally {
      e.target.value = '';
    }
  };

  const handleConfirmRestore = async () => {
    if (!accessToken || !isSuperAdmin || !pendingRestorePayload) return;
    setRestoring(true);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/admin/backup/restore', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(pendingRestorePayload),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        restoredKeys?: string[];
        message?: string;
      };
      if (!res.ok || !json.ok) {
        setStatusMessage({ type: 'err', text: json.message || 'กู้คืนข้อมูลไม่สำเร็จ' });
        return;
      }
      setStatusMessage({
        type: 'ok',
        text: `กู้คืนข้อมูลสำเร็จ (${json.restoredKeys?.length || 0} หมวดหมู่) — กำลังซิงก์ข้อมูลล่าสุด`,
      });
      setPendingRestorePayload(null);
      setRestoreFileName('');
      void cmsStore.hydrateFromServer({ force: true });
      void fetchLogs();
    } catch {
      setStatusMessage({ type: 'err', text: 'เกิดข้อผิดพลาดระหว่างกู้คืนข้อมูล' });
    } finally {
      setRestoring(false);
    }
  };

  const handleClearClientErrors = async () => {
    if (!accessToken || !isSuperAdmin) return;
    try {
      const res = await fetch('/api/admin/client-errors', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (res.ok) {
        setClientErrors([]);
        setStatusMessage({ type: 'ok', text: 'ล้างบันทึก Client Errors เรียบร้อยแล้ว' });
        void fetchLogs();
      }
    } catch {
      // Ignore transient failures
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#14121C] border border-[#E6E3EF] dark:border-[#282438]">
          <button
            type="button"
            onClick={() => setSubTab('audit')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              subTab === 'audit'
                ? 'bg-[#6D4AFF] text-white'
                : 'text-[#6A6778] dark:text-[#A5A0B8] hover:text-[#22212A] dark:hover:text-white'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" />
            <span>ประวัติการแก้ไข (Audit Log · {auditEntries.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('errors')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              subTab === 'errors'
                ? 'bg-[#6D4AFF] text-white'
                : 'text-[#6A6778] dark:text-[#A5A0B8] hover:text-[#22212A] dark:hover:text-white'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Error Monitoring ({clientErrors.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('backup')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              subTab === 'backup'
                ? 'bg-[#6D4AFF] text-white'
                : 'text-[#6A6778] dark:text-[#A5A0B8] hover:text-[#22212A] dark:hover:text-white'
            }`}
          >
            <Archive className="w-3.5 h-3.5" />
            <span>สำรอง & กู้คืนข้อมูล</span>
          </button>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void fetchLogs()}
          className="h-9 px-3.5 rounded-xl bg-white dark:bg-[#14121C] border border-[#E6E3EF] dark:border-[#282438] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:border-[#6D4AFF]"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>รีเฟรช</span>
        </button>
      </div>

      {statusMessage && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs flex items-center gap-2 ${
            statusMessage.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/50 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/50 text-rose-700 dark:text-rose-300'
          }`}
        >
          {statusMessage.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      {subTab === 'audit' && (
        <div className="rounded-2xl bg-white dark:bg-[#14121C] border border-[#E6E3EF] dark:border-[#282438] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold">ประวัติการแก้ไขข้อมูลในระบบ (Audit Log)</h2>
              <p className="text-xs text-[#777584] dark:text-[#A19DB2]">
                บันทึกทุกครั้งที่มีการแก้ไข CMS เปลี่ยนสิทธิ์ผู้ใช้ หรือสำรอง/กู้คืนข้อมูล
              </p>
            </div>
            <input
              type="search"
              value={auditQuery}
              onChange={(e) => setAuditQuery(e.target.value)}
              placeholder="ค้นหาอีเมลผู้แก้, action..."
              className="h-9 px-3 rounded-xl bg-[#FAF9FC] dark:bg-[#100E18] border border-[#E6E3EF] dark:border-[#2C2640] text-xs w-full sm:w-64"
            />
          </div>

          {filteredAudit.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#777584]">ยังไม่มีประวัติการแก้ไขที่บันทึกไว้</p>
          ) : (
            <div className="divide-y divide-[#ECE9F4] dark:divide-[#262236]">
              {filteredAudit.map((entry) => (
                <div key={entry.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-[#EFEAFF] dark:bg-[#241D3D] text-[#4930A8] dark:text-[#D5C9FF] font-mono text-[10px] font-bold">
                        {entry.action}
                      </span>
                      <span className="text-xs font-semibold text-[#22212A] dark:text-[#F4F3F8]">
                        {entry.summary}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#777584] dark:text-[#A19DB2]">
                      โดย {entry.actorEmail} ({entry.actorRole})
                      {entry.target ? ` · เป้าหมาย: ${entry.target}` : ''}
                    </p>
                  </div>
                  <time className="text-[11px] font-mono text-[#777584] shrink-0 tabular-nums">
                    {new Date(entry.createdAt).toLocaleString('th-TH', {
                      dateStyle: 'short',
                      timeStyle: 'medium',
                    })}
                  </time>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {subTab === 'errors' && (
        <div className="rounded-2xl bg-white dark:bg-[#14121C] border border-[#E6E3EF] dark:border-[#282438] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold">Client Error Monitoring (บันทึกจากเบราว์เซอร์)</h2>
              <p className="text-xs text-[#777584] dark:text-[#A19DB2]">
                ตรวจจับ Runtime Error หรือ Promise Rejection ที่เกิดขึ้นกับผู้เข้าชมเว็บไซต์แบบอัตโนมัติ
              </p>
            </div>
            {isSuperAdmin && clientErrors.length > 0 && (
              <button
                type="button"
                onClick={() => void handleClearClientErrors()}
                className="h-8 px-3 rounded-lg border border-rose-200 dark:border-rose-900/50 text-rose-600 dark:text-rose-400 text-xs font-semibold hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
              >
                ล้างรายการทั้งหมด
              </button>
            )}
          </div>

          {clientErrors.length === 0 ? (
            <p className="py-6 text-center text-xs text-emerald-600 dark:text-emerald-400">
              ยังไม่พบ Runtime Error จากผู้ใช้งาน — ระบบทำงานปกติ
            </p>
          ) : (
            <div className="space-y-3">
              {clientErrors.map((err) => (
                <div
                  key={err.id}
                  className="rounded-xl bg-[#FAF9FC] dark:bg-[#191625] border border-[#E8E5F1] dark:border-[#2C2640] p-3.5 space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-rose-500/10 text-rose-600 dark:text-rose-300 font-mono text-[10px] font-bold">
                        {err.source}
                      </span>
                      <span className="text-xs font-mono text-[#6D4AFF]">{err.path}</span>
                    </div>
                    <time className="text-[11px] font-mono text-[#777584]">
                      {new Date(err.createdAt).toLocaleString('th-TH', {
                        dateStyle: 'short',
                        timeStyle: 'medium',
                      })}
                    </time>
                  </div>
                  <p className="text-xs font-semibold text-[#22212A] dark:text-[#F4F3F8]">
                    {err.message}
                  </p>
                  {err.stack && (
                    <pre className="text-[10px] font-mono text-[#6E6A7C] dark:text-[#A19DB2] whitespace-pre-wrap break-all bg-white/80 dark:bg-black/25 p-2 rounded-lg max-h-28 overflow-y-auto">
                      {err.stack}
                    </pre>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {subTab === 'backup' && (
        <div className="rounded-2xl bg-white dark:bg-[#14121C] border border-[#E6E3EF] dark:border-[#282438] p-5 space-y-5">
          <div>
            <h2 className="text-sm font-bold">สำรองและกู้คืนข้อมูลเว็บไซต์ (Backup & Recovery)</h2>
            <p className="text-xs text-[#777584] dark:text-[#A19DB2] mt-0.5">
              ส่งออกข้อมูล CMS ตารางงาน ข่าวสาร ผลงาน ศิลปิน แกลเลอรี และ Little Galaxy เป็นไฟล์ JSON (ไม่รวมข้อมูลรหัสผ่านสมาชิก)
            </p>
          </div>

          {!isSuperAdmin ? (
            <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 p-4 text-xs text-amber-800 dark:text-amber-200">
              ฟังก์ชันส่งออกและกู้คืนไฟล์สำรองข้อมูลทั้งระบบสงวนสิทธิ์ไว้เฉพาะผู้ดูแลระดับ Super Admin เท่านั้น
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-2xl bg-[#FAF9FC] dark:bg-[#191625] border border-[#E8E5F1] dark:border-[#2C2640] p-4 space-y-3">
                <h3 className="text-xs font-bold">1. ส่งออกไฟล์สำรองข้อมูล (Export JSON)</h3>
                <p className="text-[11px] text-[#777584] dark:text-[#A19DB2]">
                  ดาวน์โหลดชุดข้อมูลล่าสุดทั้งหมดของเว็บไซต์เก็บไว้เป็นจุดกู้คืนก่อนอัปเดตใหญ่
                </p>
                <button
                  type="button"
                  disabled={exporting}
                  onClick={() => void handleExportBackup()}
                  className="h-9 px-4 rounded-xl bg-[#6D4AFF] hover:bg-[#5734E6] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {exporting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  <span>ดาวน์โหลดไฟล์ Backup (.json)</span>
                </button>
              </div>

              <div className="rounded-2xl bg-[#FAF9FC] dark:bg-[#191625] border border-[#E8E5F1] dark:border-[#2C2640] p-4 space-y-3">
                <h3 className="text-xs font-bold">2. กู้คืนข้อมูล CMS จากไฟล์สำรอง (Restore)</h3>
                <p className="text-[11px] text-[#777584] dark:text-[#A19DB2]">
                  เลือกไฟล์ .json ที่ส่งออกจากระบบนี้เพื่อเขียนทับข้อมูล CMS กลับไปยังสภาพเดิมอย่างปลอดภัย
                </p>
                <label className="h-9 px-4 rounded-xl border border-[#6D4AFF]/35 bg-white dark:bg-[#14121C] text-[#4930A8] dark:text-[#D5C9FF] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:border-[#6D4AFF]">
                  <Upload className="w-3.5 h-3.5" />
                  <span>เลือกไฟล์ Backup JSON</span>
                  <input
                    type="file"
                    accept="application/json,.json"
                    onChange={(e) => void handleSelectRestoreFile(e)}
                    className="sr-only"
                  />
                </label>

                {pendingRestorePayload && (
                  <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 p-3 space-y-2">
                    <p className="text-[11px] font-semibold text-amber-900 dark:text-amber-200">
                      พร้อมกู้คืนจากไฟล์: {restoreFileName}
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={restoring}
                        onClick={() => void handleConfirmRestore()}
                        className="h-8 px-3 rounded-lg bg-[#6D4AFF] text-white text-[11px] font-semibold cursor-pointer disabled:opacity-60"
                      >
                        {restoring ? 'กำลังกู้คืน...' : 'ยืนยันกู้คืนข้อมูล CMS'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPendingRestorePayload(null);
                          setRestoreFileName('');
                        }}
                        className="h-8 px-3 rounded-lg border border-[#E6E3EF] text-[11px] cursor-pointer"
                      >
                        ยกเลิก
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
