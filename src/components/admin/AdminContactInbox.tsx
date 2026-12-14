import {
  Archive,
  CheckCircle2,
  ExternalLink,
  Inbox,
  Loader2,
  Mail,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAdminAuth } from '../../context/AdminAuthContext';

type ContactStatus = 'new' | 'read' | 'replied' | 'archived';

interface ContactMessageItem {
  id: string;
  referenceCode: string;
  name: string;
  email: string;
  topic: string;
  otherTopic?: string;
  message: string;
  status: ContactStatus;
  adminNote: string;
  emailDispatched: boolean;
  createdAt: string;
  updatedAt: string;
}

interface ContactInboxResponse {
  messages: ContactMessageItem[];
  counts: {
    total: number;
    newCount: number;
    readCount: number;
    repliedCount: number;
    archivedCount: number;
  };
  emailNotificationConfigured: boolean;
}

const STATUS_LABELS: Record<ContactStatus, string> = {
  new: 'ข้อความใหม่',
  read: 'อ่านแล้ว',
  replied: 'ตอบกลับแล้ว',
  archived: 'จัดเก็บแล้ว',
};

const STATUS_BADGE: Record<ContactStatus, string> = {
  new: 'bg-[#6D4AFF] text-white',
  read: 'bg-sky-100 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300',
  replied: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300',
  archived: 'bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
};

export function AdminContactInbox() {
  const { accessToken } = useAdminAuth();
  const [data, setData] = useState<ContactInboxResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<'all' | ContactStatus>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const loadMessages = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/admin/contact-messages', {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: 'no-store',
      });
      if (!res.ok) throw new Error('Failed to load');
      const json = (await res.json()) as ContactInboxResponse;
      setData(json);
    } catch {
      setErrorMsg('ไม่สามารถโหลดข้อความจากหน้าติดต่อได้');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void loadMessages();
  }, [loadMessages]);

  const handleUpdateStatus = async (id: string, status: ContactStatus) => {
    if (!accessToken) return;
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/contact-messages/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error('Update failed');
      await loadMessages();
    } catch {
      setErrorMsg('อัปเดตสถานะข้อความไม่สำเร็จ');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!accessToken) return;
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/contact-messages/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!res.ok) throw new Error('Delete failed');
      setConfirmDeleteId(null);
      await loadMessages();
    } catch {
      setErrorMsg('ลบข้อความไม่สำเร็จ');
    } finally {
      setBusyId(null);
    }
  };

  const filtered = useMemo(() => {
    const list = data?.messages ?? [];
    if (filterStatus === 'all') return list;
    return list.filter((m) => m.status === filterStatus);
  }, [data, filterStatus]);

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#EFEAFF] dark:bg-[#241C42] text-[#6D4AFF] dark:text-[#B9A7FF] flex items-center justify-center shrink-0">
            <Inbox className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[#22212A] dark:text-[#F4F3F8]">
              กล่องข้อความติดต่อ (Contact Inbox)
            </h2>
            <p className="text-xs text-[#777584] dark:text-[#A19DB2] mt-0.5">
              ข้อความที่ส่งจากหน้า /contact ทั้งหมดจะถูกบันทึกไว้ที่นี่ ({data?.counts.total ?? 0}{' '}
              ข้อความ · ใหม่ {data?.counts.newCount ?? 0} ข้อความ)
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadMessages()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#E6E3EF] dark:border-[#282438] bg-[#FAF8FF] dark:bg-[#1B172B] text-xs font-semibold text-[#4930A8] dark:text-[#D5C9FF] hover:border-[#6D4AFF] cursor-pointer disabled:opacity-50 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>รีเฟรช</span>
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/35 px-4 py-3 text-xs text-rose-700 dark:text-rose-200">
          {errorMsg}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'all', label: `ทั้งหมด (${data?.counts.total ?? 0})` },
            { id: 'new', label: `ข้อความใหม่ (${data?.counts.newCount ?? 0})` },
            { id: 'read', label: `อ่านแล้ว (${data?.counts.readCount ?? 0})` },
            { id: 'replied', label: `ตอบกลับแล้ว (${data?.counts.repliedCount ?? 0})` },
            { id: 'archived', label: `จัดเก็บ (${data?.counts.archivedCount ?? 0})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilterStatus(tab.id)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
              filterStatus === tab.id
                ? 'bg-[#6D4AFF] border-[#6D4AFF] text-white'
                : 'bg-white dark:bg-[#15131E] border-[#E6E3EF] dark:border-[#282438] text-[#555168] dark:text-[#C5C0D8] hover:border-[#6D4AFF]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading && !data ? (
        <div className="rounded-2xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-10 text-center text-xs text-[#777584] flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-[#6D4AFF]" />
          <span>กำลังโหลดกล่องข้อความ...</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-10 text-center text-xs text-[#777584]">
          ยังไม่มีข้อความติดต่อในหมวดหมู่นี้
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => {
            const topicLabel =
              item.topic === 'อื่นๆ (โปรดระบุ)' && item.otherTopic
                ? `${item.topic}: ${item.otherTopic}`
                : item.topic;
            const mailtoSubject = encodeURIComponent(
              `Re: [${item.referenceCode}] ${topicLabel} — PRIZE FOR DICE`
            );
            const mailtoBody = encodeURIComponent(
              `สวัสดีคุณ ${item.name},\n\nตอบกลับข้อความอ้างอิง #${item.referenceCode}:\n`
            );

            return (
              <article
                key={item.id}
                className="rounded-2xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${STATUS_BADGE[item.status]}`}
                      >
                        {STATUS_LABELS[item.status]}
                      </span>
                      <span className="text-xs font-mono font-bold text-[#6D4AFF] dark:text-[#B9A7FF]">
                        #{item.referenceCode}
                      </span>
                      <span className="text-xs font-semibold text-[#22212A] dark:text-[#F4F3F8]">
                        {topicLabel}
                      </span>
                    </div>
                    <p className="text-xs text-[#777584] dark:text-[#A19DB2]">
                      จาก <strong className="text-[#22212A] dark:text-[#F4F3F8]">{item.name}</strong> (
                      {item.email}) · {new Date(item.createdAt).toLocaleString('th-TH')}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <a
                      href={`mailto:${item.email}?subject=${mailtoSubject}&body=${mailtoBody}`}
                      onClick={() => {
                        if (item.status === 'new') void handleUpdateStatus(item.id, 'replied');
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#6D4AFF] hover:bg-[#5734E6] text-white text-[11px] font-semibold transition-colors"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>ตอบกลับทางอีเมล</span>
                      <ExternalLink className="w-3 h-3 opacity-80" />
                    </a>

                    {item.status !== 'read' && (
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleUpdateStatus(item.id, 'read')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[#E6E3EF] dark:border-[#282438] text-[11px] font-semibold hover:border-[#6D4AFF] cursor-pointer disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-sky-500" />
                        <span>อ่านแล้ว</span>
                      </button>
                    )}

                    {item.status !== 'replied' && (
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleUpdateStatus(item.id, 'replied')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[#E6E3EF] dark:border-[#282438] text-[11px] font-semibold hover:border-emerald-500 cursor-pointer disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                        <span>ตอบแล้ว</span>
                      </button>
                    )}

                    {item.status !== 'archived' && (
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleUpdateStatus(item.id, 'archived')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[#E6E3EF] dark:border-[#282438] text-[11px] font-semibold hover:border-zinc-500 cursor-pointer disabled:opacity-50"
                      >
                        <Archive className="w-3.5 h-3.5 text-zinc-500" />
                        <span>จัดเก็บ</span>
                      </button>
                    )}

                    {confirmDeleteId === item.id ? (
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleDelete(item.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-600 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                      >
                        <span>ยืนยันลบ</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-rose-200 dark:border-rose-900/50 text-rose-600 dark:text-rose-400 text-[11px] font-semibold hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>ลบ</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="rounded-xl bg-[#FAF8FF] dark:bg-[#0D0C12] border border-[#EDE8FA] dark:border-[#252036] p-3.5 text-xs sm:text-sm text-[#22212A] dark:text-[#E9E6F5] whitespace-pre-wrap leading-relaxed">
                  {item.message}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
