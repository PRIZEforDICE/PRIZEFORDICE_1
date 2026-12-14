import {
  Activity,
  ArrowLeft,
  Bell,
  Bug,
  CheckCircle2,
  Database,
  Globe,
  History,
  Info,
  Loader2,
  Megaphone,
  MessageSquarePlus,
  Pin,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
  Wrench,
} from 'lucide-react';
import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { cmsStore } from '../services/cmsStore';
import { ChangelogEntry, SystemNoticeItem, SystemNoticeType } from '../types/cms';
import { DiceMark, DicePrismStrip } from './DiceMark';
import { PageCustomBlocks, usePageContent } from './PageCustomBlocks';

interface ServiceStatusItem {
  status: 'operational' | 'degraded';
  label: string;
  configured?: boolean;
  cloudSynced?: boolean;
  fileExists?: boolean;
  starCount?: number;
}

interface SystemStatusPayload {
  status: 'ok' | 'degraded';
  checkedAt: string;
  uptimeSeconds?: number;
  memoryMb?: number;
  pillars?: {
    website?: ServiceStatusItem;
    authentication?: ServiceStatusItem;
    database?: ServiceStatusItem;
    littleGalaxy?: ServiceStatusItem;
  };
  services?: {
    webApi?: ServiceStatusItem;
    cmsStore?: ServiceStatusItem;
    supabaseAuth?: ServiceStatusItem;
    supabaseStorage?: ServiceStatusItem;
    littleGalaxy?: ServiceStatusItem;
    searchAndSeo?: ServiceStatusItem;
  };
  metrics?: {
    totalNews: number;
    totalSchedules: number;
    totalWorks: number;
    totalGalleryItems: number;
    totalMembers: number;
    totalFaqs: number;
    totalGalaxyStars: number;
  };
  notices?: SystemNoticeItem[];
  changelog?: ChangelogEntry[];
}

interface SystemStatusPageProps {
  onNavigate: (path: string) => void;
}

type NoticeFilter = 'all' | SystemNoticeType;
type FeedbackType = 'bug' | 'feature' | 'correction' | 'other';

function formatUptime(seconds?: number, isEn?: boolean): string {
  if (typeof seconds !== 'number' || seconds < 0) return '—';
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (days > 0) return isEn ? `${days}d ${hours}h` : `${days} วัน ${hours} ชม.`;
  if (hours > 0) return isEn ? `${hours}h ${mins}m` : `${hours} ชม. ${mins} นาที`;
  return isEn ? `${mins}m` : `${mins} นาที`;
}

function getNoticeTypeBadge(type: SystemNoticeType, isEn: boolean) {
  switch (type) {
    case 'incident':
      return {
        label: isEn ? 'Incident' : 'แจ้งเหตุขัดข้อง',
        icon: TriangleAlert,
        className:
          'bg-rose-500/10 border-rose-500/25 text-rose-700 dark:text-rose-300',
      };
    case 'maintenance':
      return {
        label: isEn ? 'Maintenance' : 'ปิดปรับปรุง',
        icon: Wrench,
        className:
          'bg-amber-500/10 border-amber-500/25 text-amber-700 dark:text-amber-300',
      };
    case 'reopened':
      return {
        label: isEn ? 'Reopened' : 'เปิดให้บริการแล้ว',
        icon: CheckCircle2,
        className:
          'bg-emerald-500/10 border-emerald-500/25 text-emerald-700 dark:text-emerald-300',
      };
    case 'update':
      return {
        label: isEn ? 'Update' : 'อัปเดตระบบ',
        icon: Sparkles,
        className:
          'bg-[#EFEAFF] dark:bg-[#2A214B] border-[#6D4AFF]/25 text-[#4930A8] dark:text-[#D5C9FF]',
      };
    default:
      return {
        label: isEn ? 'Announcement' : 'ประกาศข่าวสาร',
        icon: Megaphone,
        className:
          'bg-sky-500/10 border-sky-500/25 text-sky-700 dark:text-sky-300',
      };
  }
}

function getChangelogCategoryBadge(category: ChangelogEntry['category'], isEn: boolean) {
  switch (category) {
    case 'release':
      return {
        label: isEn ? 'Release' : 'เวอร์ชันใหม่',
        className: 'bg-[#6D4AFF] text-white border-[#6D4AFF]',
      };
    case 'security':
      return {
        label: isEn ? 'Security' : 'ความปลอดภัย',
        className:
          'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
      };
    case 'fix':
      return {
        label: isEn ? 'Bug Fix' : 'แก้ไขปัญหา',
        className: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30',
      };
    default:
      return {
        label: isEn ? 'Feature' : 'ฟีเจอร์ใหม่',
        className:
          'bg-[#EFEAFF] dark:bg-[#2A214B] text-[#4930A8] dark:text-[#D5C9FF] border-[#6D4AFF]/25',
      };
  }
}

export function SystemStatusPage({ onNavigate }: SystemStatusPageProps) {
  const { isEn } = useLanguage();
  const [data, setData] = useState<SystemStatusPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const [cmsNotices, setCmsNotices] = useState<SystemNoticeItem[]>(() =>
    cmsStore.getSystemNotices()
  );
  const [cmsChangelog, setCmsChangelog] = useState<ChangelogEntry[]>(() =>
    cmsStore.getChangelogEntries()
  );
  const [noticeFilter, setNoticeFilter] = useState<NoticeFilter>('all');

  // Feedback Center state
  const [feedbackType, setFeedbackType] = useState<FeedbackType>('bug');
  const [fbName, setFbName] = useState('');
  const [fbEmail, setFbEmail] = useState('');
  const [fbMessage, setFbMessage] = useState('');
  const [fbSubmitting, setFbSubmitting] = useState(false);
  const [fbError, setFbError] = useState<string | null>(null);
  const [fbSuccessRef, setFbSuccessRef] = useState<string | null>(null);

  const pageContent = usePageContent('status', {
    eyebrow: 'PRIZE FOR DICE · SYSTEM STATUS & ANNOUNCEMENTS',
    heading: isEn
      ? 'System Status, Announcements & Feedback'
      : 'สถานะระบบ ศูนย์ประกาศ และแจ้งปัญหาเว็บไซต์',
    subtitle: isEn
      ? 'Live operational status across core services, official platform announcements, version changelog, and a direct channel for bug reports or suggestions.'
      : 'ตรวจสอบสถานะบริการหลักของเว็บไซต์ ติดตามประกาศแจ้งเตือน อัปเดตเวอร์ชัน (Changelog) และส่งรายงานปัญหาหรือข้อเสนอแนะถึงทีมดูแลระบบได้โดยตรง',
  });

  const loadStatus = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await fetch('/api/status', { cache: 'no-store' });
      if (!res.ok) throw new Error('status_failed');
      const json = (await res.json()) as SystemStatusPayload;
      setData(json);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
    const syncCms = () => {
      setCmsNotices(cmsStore.getSystemNotices());
      setCmsChangelog(cmsStore.getChangelogEntries());
    };
    window.addEventListener('pfd-cms-updated', syncCms);
    return () => window.removeEventListener('pfd-cms-updated', syncCms);
  }, [loadStatus]);

  const activeNotices = useMemo(() => {
    const source =
      cmsNotices.length > 0
        ? cmsNotices
        : Array.isArray(data?.notices) && data.notices.length > 0
          ? data.notices
          : [];
    return source
      .filter((n) => n.isVisible !== false)
      .filter((n) => (noticeFilter === 'all' ? true : n.type === noticeFilter))
      .sort((a, b) => {
        if (Boolean(a.isPinned) !== Boolean(b.isPinned)) return a.isPinned ? -1 : 1;
        return b.date.localeCompare(a.date);
      });
  }, [cmsNotices, data?.notices, noticeFilter]);

  const activeChangelog = useMemo(() => {
    const source =
      cmsChangelog.length > 0
        ? cmsChangelog
        : Array.isArray(data?.changelog) && data.changelog.length > 0
          ? data.changelog
          : [];
    return source
      .filter((c) => c.isVisible !== false)
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [cmsChangelog, data?.changelog]);

  if (pageContent.isHidden) return null;

  const isHealthy = !error && data?.status === 'ok';
  const checkedTime = data?.checkedAt
    ? new Date(data.checkedAt).toLocaleString(isEn ? 'en-US' : 'th-TH', {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : '—';

  const corePillars = [
    {
      key: 'website',
      icon: Globe,
      title: isEn ? 'Website' : 'Website (เว็บไซต์หลัก)',
      desc: isEn
        ? 'Frontend pages, SSR metadata, search, and core web APIs.'
        : 'หน้าเว็บไซต์ ระบบค้นหา สื่อ และ API หลักทั้งหมด',
      status:
        data?.pillars?.website?.status ??
        data?.services?.webApi?.status ??
        (error ? 'degraded' : 'operational'),
    },
    {
      key: 'authentication',
      icon: ShieldCheck,
      title: isEn ? 'Authentication' : 'Authentication (ระบบสมาชิก)',
      desc: isEn
        ? 'Member & Admin sign-in, session tokens, and RBAC permission verification.'
        : 'ระบบเข้าสู่ระบบสมาชิก/แอดมิน และตรวจสอบสิทธิ์ความปลอดภัย',
      status:
        data?.pillars?.authentication?.status ??
        data?.services?.supabaseAuth?.status ??
        'degraded',
    },
    {
      key: 'database',
      icon: Database,
      title: isEn ? 'Database' : 'Database (ฐานข้อมูล & สำรองข้อมูล)',
      desc: isEn
        ? 'CMS schedules, artist profiles, news, works, and cloud-backed storage.'
        : 'ข้อมูลตารางงาน ข่าวสาร ศิลปิน ผลงาน และระบบสำรองข้อมูล',
      status:
        data?.pillars?.database?.status ??
        data?.services?.cmsStore?.status ??
        (error ? 'degraded' : 'operational'),
    },
    {
      key: 'littleGalaxy',
      icon: Sparkles,
      title: isEn ? 'Little Galaxy' : 'Little Galaxy (กาแล็กซี 3 มิติ)',
      desc: isEn
        ? 'Interactive 3D galaxy canvas, star search, pagination, and message persistence.'
        : 'ระบบกาแล็กซี 3 มิติ ส่งดาวกำลังใจ ค้นหา และแบ่งหน้าโหลดข้อมูล',
      status:
        data?.pillars?.littleGalaxy?.status ??
        data?.services?.littleGalaxy?.status ??
        'operational',
    },
  ];

  const metricTiles = [
    { label: isEn ? 'News Articles' : 'ข่าวสาร', value: data?.metrics?.totalNews },
    { label: isEn ? 'Schedule Events' : 'ตารางงาน', value: data?.metrics?.totalSchedules },
    { label: isEn ? 'Works & Singles' : 'ผลงานเพลง', value: data?.metrics?.totalWorks },
    { label: isEn ? 'Gallery Media' : 'คลังภาพ & คลิป', value: data?.metrics?.totalGalleryItems },
    { label: isEn ? 'DICE Members' : 'สมาชิก DICE', value: data?.metrics?.totalMembers },
    { label: isEn ? 'Galaxy Stars' : 'ดวงดาว Galaxy', value: data?.metrics?.totalGalaxyStars },
  ];

  const handleFeedbackSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFbError(null);
    setFbSuccessRef(null);

    if (!fbName.trim() || !fbEmail.trim() || !fbMessage.trim()) {
      setFbError(
        isEn
          ? 'Please enter your name, email, and details before submitting.'
          : 'กรุณากรอกชื่อ อีเมล และรายละเอียดให้ครบถ้วนก่อนส่งนะค้าบ'
      );
      return;
    }

    const topicLabelMap: Record<FeedbackType, string> = {
      bug: 'แจ้งปัญหา / บั๊กบนเว็บไซต์ (Feedback Center)',
      feature: 'เสนอแนะฟีเจอร์ใหม่ (Feedback Center)',
      correction: 'แจ้งแก้ไขข้อมูลศิลปิน / ตารางงาน (Feedback Center)',
      other: 'ข้อเสนอแนะอื่น ๆ (Feedback Center)',
    };

    setFbSubmitting(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: fbName.trim(),
          email: fbEmail.trim(),
          topic: topicLabelMap[feedbackType],
          message: fbMessage.trim(),
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        referenceCode?: string;
        message?: string;
      };
      if (!res.ok || !json.ok) {
        setFbError(
          json.message ||
            (isEn
              ? 'Unable to send feedback right now. Please try again.'
              : 'ไม่สามารถส่งข้อมูลได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง')
        );
        return;
      }

      setFbSuccessRef(json.referenceCode || 'PFD-FEEDBACK');
      setFbName('');
      setFbEmail('');
      setFbMessage('');
    } catch {
      setFbError(
        isEn
          ? 'Network error while sending report. Please try again.'
          : 'การเชื่อมต่อขัดข้อง กรุณาลองส่งใหม่อีกครั้ง'
      );
    } finally {
      setFbSubmitting(false);
    }
  };

  return (
    <section className="pt-20 sm:pt-28 pb-12 sm:pb-16">
      <div className="max-w-5xl mx-auto px-3.5 sm:px-6 space-y-6 sm:space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-full bg-[#EFEAFF] dark:bg-[#2A214B] hover:bg-[#E2D8FF] text-[#4930A8] dark:text-[#EFEAFF] border border-[#6D4AFF]/25 text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{isEn ? 'Back to Home' : 'กลับหน้าหลัก'}</span>
          </button>
          <DicePrismStrip size="xs" />
        </div>

        {/* Hero Status Banner */}
        <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-white/85 dark:bg-[#15131E]/85 backdrop-blur-xl border border-[#E2DCFF] dark:border-[#2C2645] p-5 sm:p-8 space-y-5 shadow-[0_20px_54px_-24px_rgba(109,74,255,0.22)]">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-[#6D4AFF] via-[#0EA5E9] to-[#F43F5E]"
          />
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-2">
              <p className="inline-flex items-center gap-2 text-[11px] sm:text-xs font-semibold tracking-wider text-[#6D4AFF] dark:text-[#B9A7FF]">
                <DiceMark className="w-4 h-4" pips={6} colorful />
                <span>{pageContent.eyebrow}</span>
              </p>
              <h1 className="text-xl sm:text-3xl font-bold tracking-tight text-[#22212A] dark:text-[#F4F3F8]">
                {pageContent.heading}
              </h1>
              <p className="text-xs sm:text-sm text-[#6E6A7C] dark:text-[#A19DB2] max-w-2xl leading-relaxed">
                {pageContent.subtitle}
              </p>
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={() => void loadStatus()}
              className="self-start inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#EFEAFF] dark:bg-[#2A214B] hover:bg-[#E2D8FF] text-[#4930A8] dark:text-[#EFEAFF] border border-[#6D4AFF]/25 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-55 shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{isEn ? 'Refresh' : 'ตรวจสอบอีกครั้ง'}</span>
            </button>
          </div>

          <div
            className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              isHealthy
                ? 'bg-emerald-50/80 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-900/50 text-emerald-900 dark:text-emerald-200'
                : 'bg-amber-50/80 dark:bg-amber-950/25 border-amber-200 dark:border-amber-900/50 text-amber-900 dark:text-amber-200'
            }`}
          >
            <div className="flex items-center gap-3">
              {isHealthy ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              ) : (
                <TriangleAlert className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
              )}
              <div>
                <p className="text-sm font-bold">
                  {loading
                    ? isEn
                      ? 'Checking platform services...'
                      : 'กำลังตรวจสอบสถานะระบบ...'
                    : isHealthy
                      ? isEn
                        ? 'All Core Systems Operational'
                        : 'ระบบหลักทั้งหมดพร้อมให้บริการตามปกติ'
                      : isEn
                        ? 'Partial Cloud Sync Notice'
                        : 'ระบบเว็บไซต์ใช้งานได้ปกติ (บางส่วนเชื่อมต่อคลาวด์จำกัด)'}
                </p>
                <p className="text-xs opacity-85 mt-0.5 tabular-nums">
                  {isEn ? 'Last checked:' : 'อัปเดตล่าสุด:'} {checkedTime} ·{' '}
                  {isEn ? 'Server uptime:' : 'ระยะเวลาทำงาน:'} {formatUptime(data?.uptimeSeconds, isEn)}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href="#announcements"
                className="px-3 py-1 rounded-full bg-white/80 dark:bg-black/25 text-xs font-semibold hover:underline"
              >
                {isEn ? 'Announcements' : 'ประกาศล่าสุด'}
              </a>
              <a
                href="#changelog"
                className="px-3 py-1 rounded-full bg-white/80 dark:bg-black/25 text-xs font-semibold hover:underline"
              >
                Changelog
              </a>
              <a
                href="#feedback"
                className="px-3 py-1 rounded-full bg-white/80 dark:bg-black/25 text-xs font-semibold hover:underline"
              >
                {isEn ? 'Report Issue' : 'แจ้งปัญหา'}
              </a>
            </div>
          </div>
        </div>

        {/* 1. 4 Core System Status Pillars */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#6D4AFF]" />
            <h2 className="text-base sm:text-lg font-bold text-[#22212A] dark:text-[#F4F3F8]">
              {isEn ? 'Core System Status' : 'สถานะระบบหลัก 4 ส่วน (System Status)'}
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {corePillars.map((svc) => {
              const Icon = svc.icon;
              const ok = svc.status === 'operational';
              return (
                <div
                  key={svc.key}
                  className="rounded-3xl bg-white/85 dark:bg-[#15131E]/85 backdrop-blur-xl border border-[#E6E3EF] dark:border-[#2C2645] p-5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="w-9 h-9 rounded-2xl bg-[#EFEAFF] dark:bg-[#2A214B] text-[#6D4AFF] dark:text-[#D5C9FF] inline-flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                        ok
                          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                          : 'bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {ok
                        ? isEn
                          ? 'Operational'
                          : 'ปกติ'
                        : isEn
                          ? 'Standby'
                          : 'โหมดสำรอง'}
                    </span>
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#22212A] dark:text-[#F4F3F8]">
                      {svc.title}
                    </h3>
                    <p className="text-xs text-[#6E6A7C] dark:text-[#A19DB2] mt-1 leading-relaxed">
                      {svc.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Live Platform Index Counts */}
        <div className="rounded-3xl bg-white/85 dark:bg-[#15131E]/85 backdrop-blur-xl border border-[#E6E3EF] dark:border-[#2C2645] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm sm:text-base font-bold text-[#22212A] dark:text-[#F4F3F8]">
              {isEn ? 'Live Platform Index' : 'สรุปข้อมูลที่พร้อมให้บริการบนเว็บไซต์'}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('/help')}
              className="text-xs font-semibold text-[#6D4AFF] dark:text-[#B9A7FF] hover:underline cursor-pointer"
            >
              {isEn ? 'Open Help & FAQ →' : 'เปิดศูนย์ช่วยเหลือ & FAQ →'}
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {metricTiles.map((tile) => (
              <div
                key={tile.label}
                className="rounded-2xl bg-[#FAF9FC] dark:bg-[#191625] border border-[#EAE6F6] dark:border-[#2B2542] p-3.5 text-center"
              >
                <p className="text-xl font-bold text-[#6D4AFF] dark:text-[#C5B6FF] tabular-nums">
                  {typeof tile.value === 'number' ? tile.value.toLocaleString() : '—'}
                </p>
                <p className="text-[11px] text-[#6E6A7C] dark:text-[#A19DB2] mt-1">
                  {tile.label}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* 2. Announcement Center */}
        <div
          id="announcements"
          className="scroll-mt-24 rounded-3xl bg-white/85 dark:bg-[#15131E]/85 backdrop-blur-xl border border-[#E6E3EF] dark:border-[#2C2645] p-5 sm:p-7 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#6D4AFF]" />
                <h2 className="text-base sm:text-lg font-bold text-[#22212A] dark:text-[#F4F3F8]">
                  {isEn ? 'Announcement Center' : 'ศูนย์ประกาศเว็บไซต์ (Announcement Center)'}
                </h2>
              </div>
              <p className="text-xs text-[#6E6A7C] dark:text-[#A19DB2]">
                {isEn
                  ? 'Platform notices, system updates, maintenance windows, and reopening status.'
                  : 'ติดตามประกาศข่าวสารเว็บไซต์ อัปเดตระบบ แจ้งเหตุขัดข้อง ปิดปรับปรุง และแจ้งกลับมาเปิดให้บริการ'}
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', th: 'ทั้งหมด', en: 'All' },
                  { id: 'announcement', th: 'ประกาศ', en: 'News' },
                  { id: 'update', th: 'อัปเดต', en: 'Update' },
                  { id: 'incident', th: 'เหตุขัดข้อง', en: 'Incident' },
                  { id: 'maintenance', th: 'ปรับปรุง', en: 'Maint.' },
                  { id: 'reopened', th: 'เปิดระบบ', en: 'Reopened' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setNoticeFilter(tab.id)}
                  className={`px-3 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                    noticeFilter === tab.id
                      ? 'bg-[#6D4AFF] border-[#6D4AFF] text-white'
                      : 'bg-[#FAF9FC] dark:bg-[#191625] border-[#E6E3EF] dark:border-[#2C2645] text-[#5B576C] dark:text-[#B4AFC8] hover:border-[#6D4AFF]'
                  }`}
                >
                  {isEn ? tab.en : tab.th}
                </button>
              ))}
            </div>
          </div>

          {activeNotices.length === 0 ? (
            <div className="rounded-2xl bg-[#FAF9FC] dark:bg-[#191625] border border-[#EAE6F6] dark:border-[#2B2542] p-6 text-center text-xs text-[#777584] dark:text-[#A19DB2]">
              {isEn
                ? 'No announcements in this category right now.'
                : 'ยังไม่มีประกาศในหมวดหมู่นี้ในขณะนี้'}
            </div>
          ) : (
            <div className="space-y-3">
              {activeNotices.map((notice) => {
                const badge = getNoticeTypeBadge(notice.type, isEn);
                const BadgeIcon = badge.icon;
                return (
                  <article
                    key={notice.id}
                    className={`rounded-2xl border p-4 sm:p-5 space-y-2 ${
                      notice.isPinned
                        ? 'bg-[#FAF8FF] dark:bg-[#1B172C] border-[#D9CEFF] dark:border-[#392E63]'
                        : 'bg-[#FAF9FC] dark:bg-[#191625] border-[#EAE6F6] dark:border-[#2B2542]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${badge.className}`}
                        >
                          <BadgeIcon className="w-3 h-3" />
                          <span>{badge.label}</span>
                        </span>
                        {notice.isPinned && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#6D4AFF]/10 text-[#6D4AFF] dark:text-[#C5B6FF] text-[10px] font-semibold">
                            <Pin className="w-3 h-3" />
                            <span>{isEn ? 'Pinned' : 'ปักหมุด'}</span>
                          </span>
                        )}
                      </div>
                      <time className="text-[11px] font-mono text-[#777584] dark:text-[#A19DB2] tabular-nums">
                        {notice.date}
                      </time>
                    </div>
                    <h3 className="text-sm sm:text-base font-bold text-[#22212A] dark:text-[#F4F3F8]">
                      {isEn ? notice.titleEn?.trim() || notice.title : notice.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#5C586C] dark:text-[#BEB9D0] leading-relaxed">
                      {isEn ? notice.summaryEn?.trim() || notice.summary : notice.summary}
                    </p>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* 3. Changelog Timeline */}
        <div
          id="changelog"
          className="scroll-mt-24 rounded-3xl bg-white/85 dark:bg-[#15131E]/85 backdrop-blur-xl border border-[#E6E3EF] dark:border-[#2C2645] p-5 sm:p-7 space-y-5"
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-[#6D4AFF]" />
              <h2 className="text-base sm:text-lg font-bold text-[#22212A] dark:text-[#F4F3F8]">
                {isEn ? 'Changelog & Version History' : 'Changelog ประวัติการปรับปรุงเว็บไซต์'}
              </h2>
            </div>
            <p className="text-xs text-[#6E6A7C] dark:text-[#A19DB2]">
              {isEn
                ? 'Version history, feature releases, security hardening, and resolved bug fixes.'
                : 'บันทึกเวอร์ชัน วันที่อัปเดต รายละเอียดฟีเจอร์ใหม่ และการแก้ไขปัญหาทางเทคนิค'}
            </p>
          </div>

          <div className="space-y-4">
            {activeChangelog.map((entry) => {
              const cat = getChangelogCategoryBadge(entry.category, isEn);
              const itemsList =
                isEn && entry.itemsEn && entry.itemsEn.length > 0 ? entry.itemsEn : entry.items;
              return (
                <div
                  key={entry.id}
                  className="rounded-2xl bg-[#FAF9FC] dark:bg-[#191625] border border-[#EAE6F6] dark:border-[#2B2542] p-4 sm:p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-lg bg-[#141724] dark:bg-[#2A214B] text-white font-mono text-xs font-bold">
                        {entry.version}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${cat.className}`}
                      >
                        {cat.label}
                      </span>
                    </div>
                    <time className="text-[11px] font-mono text-[#777584] dark:text-[#A19DB2] tabular-nums">
                      {entry.date}
                    </time>
                  </div>
                  <h3 className="text-sm sm:text-base font-bold text-[#22212A] dark:text-[#F4F3F8]">
                    {isEn ? entry.titleEn?.trim() || entry.title : entry.title}
                  </h3>
                  <ul className="space-y-1.5 pl-4 list-disc marker:text-[#6D4AFF] dark:marker:text-[#B9A7FF]">
                    {itemsList.map((line, i) => (
                      <li
                        key={i}
                        className="text-xs sm:text-sm text-[#5B576C] dark:text-[#C5C0D6] leading-relaxed"
                      >
                        {line}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>

        {/* 4. Feedback Center */}
        <div
          id="feedback"
          className="scroll-mt-24 rounded-3xl bg-white/85 dark:bg-[#15131E]/85 backdrop-blur-xl border border-[#E6E3EF] dark:border-[#2C2645] p-5 sm:p-7 space-y-5"
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <MessageSquarePlus className="w-4 h-4 text-[#6D4AFF]" />
              <h2 className="text-base sm:text-lg font-bold text-[#22212A] dark:text-[#F4F3F8]">
                {isEn
                  ? 'Feedback Center — Report Bugs or Suggest Improvements'
                  : 'ศูนย์รับข้อเสนอแนะและแจ้งปัญหา (Feedback Center)'}
              </h2>
            </div>
            <p className="text-xs text-[#6E6A7C] dark:text-[#A19DB2]">
              {isEn
                ? 'Spotted a broken link, wrong schedule info, or have a feature idea? Send it directly to the PRIZEFORDICE team.'
                : 'พบลิงก์เสีย หน้าเว็บค้าง ข้อมูลศิลปิน/ตารางงานคลาดเคลื่อน หรืออยากเสนอฟีเจอร์ใหม่ สามารถส่งถึงทีมงานได้ทันที'}
            </p>
          </div>

          <form onSubmit={handleFeedbackSubmit} className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(
                [
                  { id: 'bug', icon: Bug, th: 'แจ้งปัญหา / บั๊ก', en: 'Bug Report' },
                  { id: 'correction', icon: Info, th: 'แจ้งแก้ข้อมูล', en: 'Data Fix' },
                  { id: 'feature', icon: Sparkles, th: 'เสนอฟีเจอร์ใหม่', en: 'Suggestion' },
                  { id: 'other', icon: MessageSquarePlus, th: 'เรื่องอื่น ๆ', en: 'Other' },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = feedbackType === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setFeedbackType(item.id)}
                    className={`px-3 py-2.5 rounded-2xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#6D4AFF] border-[#6D4AFF] text-white shadow-xs'
                        : 'bg-[#FAF9FC] dark:bg-[#191625] border-[#E6E3EF] dark:border-[#2C2645] text-[#4C485C] dark:text-[#CEC9DE] hover:border-[#6D4AFF]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{isEn ? item.en : item.th}</span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#22212A] dark:text-[#F4F3F8]">
                  {isEn ? 'Your Name / Nickname' : 'ชื่อหรือนามแฝง'} *
                </span>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={fbName}
                  onChange={(e) => setFbName(e.target.value)}
                  placeholder={isEn ? "e.g. P'PRIZE" : 'เช่น พี่ไพรซ์ / ชื่อเล่น'}
                  className="w-full h-10 px-3.5 rounded-xl bg-[#FAF9FC] dark:bg-[#191625] border border-[#E6E3EF] dark:border-[#2C2645] text-xs sm:text-sm text-[#22212A] dark:text-[#F4F3F8] focus:outline-none focus:border-[#6D4AFF]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#22212A] dark:text-[#F4F3F8]">
                  {isEn ? 'Contact Email' : 'อีเมลสำหรับตอบกลับ'} *
                </span>
                <input
                  type="email"
                  required
                  maxLength={120}
                  value={fbEmail}
                  onChange={(e) => setFbEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full h-10 px-3.5 rounded-xl bg-[#FAF9FC] dark:bg-[#191625] border border-[#E6E3EF] dark:border-[#2C2645] text-xs sm:text-sm text-[#22212A] dark:text-[#F4F3F8] focus:outline-none focus:border-[#6D4AFF]"
                />
              </label>
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#22212A] dark:text-[#F4F3F8]">
                {isEn ? 'Details (Page URL, issue description, or suggestion)' : 'รายละเอียด (ระบุหน้าเว็บที่พบปัญหา หรือข้อเสนอแนะ)'} *
              </span>
              <textarea
                required
                rows={4}
                maxLength={1800}
                value={fbMessage}
                onChange={(e) => setFbMessage(e.target.value)}
                placeholder={
                  isEn
                    ? 'Describe what happened or what data should be updated...'
                    : 'อธิบายปัญหาที่พบ ลิงก์หน้าเว็บ หรือข้อมูลที่อยากให้ปรับปรุง...'
                }
                className="w-full p-3.5 rounded-2xl bg-[#FAF9FC] dark:bg-[#191625] border border-[#E6E3EF] dark:border-[#2C2645] text-xs sm:text-sm text-[#22212A] dark:text-[#F4F3F8] focus:outline-none focus:border-[#6D4AFF] resize-y"
              />
            </label>

            {fbError && (
              <div className="rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 px-4 py-2.5 text-xs text-rose-700 dark:text-rose-300">
                {fbError}
              </div>
            )}

            {fbSuccessRef && (
              <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 px-4 py-3 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  {isEn
                    ? `Thank you! Your report was received cleanly (Ref: ${fbSuccessRef}).`
                    : `ส่งข้อมูลถึงทีมงานเรียบร้อยแล้ว ขอบคุณมากนะค้าบ! (รหัสอ้างอิง: ${fbSuccessRef})`}
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[11px] text-[#777584] dark:text-[#A19DB2]">
                {isEn
                  ? 'Reports go directly into the PRIZEFORDICE admin review inbox.'
                  : 'ข้อมูลที่ส่งจะเข้าสู่กล่องตรวจสอบของทีมงาน PRIZEFORDICE.COM โดยตรง'}
              </p>
              <button
                type="submit"
                disabled={fbSubmitting}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#6D4AFF] hover:bg-[#5734E6] text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer disabled:opacity-60"
              >
                {fbSubmitting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>
                  {fbSubmitting
                    ? isEn
                      ? 'Submitting...'
                      : 'กำลังส่งข้อมูล...'
                    : isEn
                      ? 'Submit Feedback'
                      : 'ส่งรายงาน / ข้อเสนอแนะ'}
                </span>
              </button>
            </div>
          </form>
        </div>

        <PageCustomBlocks pageKey="status" onNavigate={onNavigate} />
      </div>
    </section>
  );
}
