import { motion } from 'motion/react';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Copy,
  ExternalLink,
  GraduationCap,
  Hash,
  Headphones,
  Mail,
  User,
  Users,
  Youtube,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import {
  OFFICIAL_DICE_STREAMING_LINKS,
  OFFICIAL_DICE_YOUTUBE_CHANNELS,
  OFFICIAL_SONRAY_EMAILS,
} from '../data/artists';
import { ArtistMember, MEMBER_HASHTAGS, OFFICIAL_DICE_TAGS } from '../types/cms';
import { resolveAppAssetUrl, resolveOptimizedImageUrl } from '../utils/assetUrl';
import { DiceMark, DicePrismStrip } from './DiceMark';
import { PageCustomBlocks, usePageContent } from './PageCustomBlocks';
import { SmartMedia } from './SmartMedia';

interface ArtistInfoSectionProps {
  members: ArtistMember[];
  facts: { label: string; value: string }[];
  socialLinks: { label: string; handle: string; url: string }[];
  artistLogo: string;
  isFullPage?: boolean;
  onOpenFullPage?: () => void;
}

export function ArtistInfoSection({
  members,
  facts,
  socialLinks,
  artistLogo,
  isFullPage = false,
  onOpenFullPage,
}: ArtistInfoSectionProps) {
  const { isEn } = useLanguage();
  const [copiedTag, setCopiedTag] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const pageContent = usePageContent('information', {
    eyebrow: 'ARTIST INFORMATION · SONRAY MUSIC (TADA Entertainment)',
    heading: isEn ? "P'PRIZE, Meet DICE!" : 'มารู้จักกับน้องไดซ์ (DICE) กันค้าบ',
    subtitle: isEn
      ? "Nong Web-PRIZE is here to introduce our 10-member T-POP boy group under SONRAY MUSIC (TADA Entertainment), who debuted on March 19, 2024 with “Mona Lisa”."
      : 'น้องเว็บไพรซ์ขอพาพี่ไพรซ์มาทำความรู้จักบอยกรุ๊ป T-POP ทั้ง 10 คน ภายใต้สังกัด SONRAY MUSIC (TADA Entertainment) ที่เดบิวต์เมื่อวันที่ 19 มีนาคม 2567 ด้วยซิงเกิล “Mona Lisa” ค้าบ',
  });
  if (pageContent.isHidden) return null;

  const handleCopyTag = async (tag: string) => {
    try {
      await navigator.clipboard.writeText(tag);
      setCopiedTag(tag);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => {
        copyTimerRef.current = null;
        setCopiedTag((prev) => (prev === tag ? null : prev));
      }, 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <section
      id="information"
      className={
        isFullPage
          ? 'pt-20 sm:pt-28 pb-12 sm:pb-16'
          : 'pfd-cv-section py-9 sm:py-16 border-t border-[#E6E3EF] dark:border-[#282438]'
      }
    >
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.05 }}
        transition={{ duration: 0.32 }}
        className="max-w-7xl mx-auto px-3.5 sm:px-6 space-y-6 sm:space-y-10"
      >
        {/* DICE Group Header + Uploaded Artist Logo */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-8 items-center">
          <div className="lg:col-span-6 flex items-start gap-3.5 sm:gap-5">
            <img
              src={resolveOptimizedImageUrl(artistLogo, 160)}
              alt="DICE Official Purple Logo"
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={(e) => {
                const el = e.currentTarget;
                const direct = resolveAppAssetUrl(artistLogo);
                if (el.dataset.fb !== '1' && direct && el.src !== direct) {
                  el.dataset.fb = '1';
                  el.src = direct;
                }
              }}
              className="w-16 h-16 sm:w-24 sm:h-24 rounded-2xl object-cover border border-[#E6E3EF] dark:border-[#282438] shrink-0 shadow-[0_14px_34px_-10px_rgba(109,74,255,0.35)]"
            />
            <div className="space-y-1.5 sm:space-y-2 min-w-0">
              <p className="inline-flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-semibold tracking-wider text-emerald-600 dark:text-emerald-400">
                <DiceMark className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" pips={6} colorful />
                <span className="truncate">{pageContent.eyebrow}</span>
              </p>
              <h2 className="text-xl sm:text-3xl font-bold tracking-tight text-[#22212A] dark:text-[#F4F3F8]">
                {pageContent.heading}
              </h2>
              <p className="text-xs sm:text-sm text-[#777584] dark:text-[#A19DB2] leading-relaxed">
                {pageContent.subtitle}
              </p>
            </div>
          </div>

          <dl className="lg:col-span-6 grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-[#F8F5FF] via-white to-[#EFF7FF] dark:from-[#171326] dark:via-[#15131E] dark:to-[#121A2B] border border-[#E6E3EF] dark:border-[#282438] shadow-xs">
            {facts.map((fact) => (
              <div key={fact.label}>
                <dt className="text-[11px] sm:text-xs text-[#777584] dark:text-[#A19DB2]">{fact.label}</dt>
                <dd className="text-xs sm:text-sm font-bold text-[#22212A] dark:text-[#F4F3F8] mt-1 tabular-nums">
                  {fact.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        {/* HOMEPAGE COMPACT VIEW — Sleek Member Preview Strip + Full Page CTA */}
        {!isFullPage ? (
          <div className="relative overflow-hidden rounded-3xl bg-white/96 dark:bg-[#15131E]/96 border border-[#E6E3EF] dark:border-[#282438] shadow-[0_20px_50px_-20px_rgba(73,48,168,0.16)] p-5 sm:p-6 space-y-5">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-[#6D4AFF] via-[#0EA5E9] via-[#F43F5E] to-[#10B981]"
            />
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-0.5">
              <div className="flex items-center gap-2.5 text-xs font-semibold text-[#22212A] dark:text-[#F4F3F8]">
                <Users className="w-4 h-4 text-[#6D4AFF]" />
                <span>
                  {isEn
                    ? `Meet All ${members.length} DICE Members`
                    : `สมาชิกทั้ง ${members.length} คนของวง DICE`}
                </span>
                <DicePrismStrip size="xs" className="hidden sm:inline-flex" />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {socialLinks.map((link) => (
                  <a
                    key={link.label}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#EFEAFF]/80 dark:bg-[#231C3E]/80 border border-[#DFD6FF]/80 dark:border-[#392E63] text-[11px] font-semibold text-[#4930A8] dark:text-[#D5C9FF] hover:bg-[#E4DBFF] transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>
                      {link.label}: {link.handle}
                    </span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ))}
                {OFFICIAL_DICE_YOUTUBE_CHANNELS.map((ch) => (
                  <a
                    key={ch.id}
                    href={ch.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-[11px] font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/50 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Youtube className="w-3 h-3" />
                    <span>{ch.label}</span>
                  </a>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-3 sm:gap-3.5">
              {members.map((member) => (
                <a
                  key={member.id}
                  href="/dice/members"
                  onClick={(e) => {
                    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && onOpenFullPage) {
                      e.preventDefault();
                      onOpenFullPage();
                    }
                  }}
                  className="group flex flex-col items-center text-center p-2.5 rounded-2xl border border-transparent hover:border-[#DFD6FF] dark:hover:border-[#342B59] hover:bg-[#F8F5FF]/70 dark:hover:bg-[#1B172C]/70 transition-[transform,background-color,border-color] duration-200 hover:-translate-y-0.5 cursor-pointer"
                >
                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full overflow-hidden border-2 border-[#DFD6FF] dark:border-[#392E63] bg-[#F1ECFF] dark:bg-[#1E1833] shadow-xs group-hover:border-[#6D4AFF] transition-colors shrink-0">
                    {member.photo ? (
                      <SmartMedia
                        src={member.photo}
                        alt={`${member.stageName}${member.thaiName ? ` (${member.thaiName})` : ''} — DICE`}
                        optWidth={160}
                        className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[#A19DB2]">
                        <User className="w-5 h-5" />
                      </div>
                    )}
                  </div>
                  <div className="mt-2 w-full space-y-0.5">
                    <p className="text-xs font-bold text-[#22212A] dark:text-[#F4F3F8] group-hover:text-[#6D4AFF] dark:group-hover:text-[#B9A7FF] truncate">
                      {member.stageName}
                    </p>
                    <p className="text-[10px] text-[#777584] dark:text-[#A19DB2] tabular-nums">
                      #{String(member.signatureNumber).padStart(2, '0')}
                    </p>
                    {(member.hashtag || MEMBER_HASHTAGS[member.id]) && (
                      <p className="text-[9px] font-medium text-[#6D4AFF] dark:text-[#B9A7FF] truncate">
                        {member.hashtag || MEMBER_HASHTAGS[member.id]}
                      </p>
                    )}
                  </div>
                </a>
              ))}
            </div>

            <div className="pt-2 border-t border-[#F0EEF5] dark:border-[#242034] flex flex-wrap items-center justify-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#777584] dark:text-[#A19DB2] mr-1">
                <Hash className="w-3 h-3 text-[#6D4AFF]" />
                <span>{isEn ? 'Official Tags:' : 'แท็กทางการ:'}</span>
              </span>
              {OFFICIAL_DICE_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => void handleCopyTag(tag)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EFEAFF]/75 dark:bg-[#231C3E]/75 border border-[#DFD6FF]/80 dark:border-[#392E63] text-[11px] font-semibold text-[#4930A8] dark:text-[#C5B6FF] hover:bg-[#E4DBFF] cursor-pointer"
                >
                  {copiedTag === tag ? <Check className="w-2.5 h-2.5" /> : <Copy className="w-2.5 h-2.5 opacity-70" />}
                  <span>{tag}</span>
                </button>
              ))}
            </div>

            {onOpenFullPage && (
              <div className="pt-1 flex justify-center">
                <a
                  href="/dice/members"
                  onClick={(e) => {
                    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                      e.preventDefault();
                      onOpenFullPage();
                    }
                  }}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#6D4AFF]/90 hover:bg-[#5B35F0] text-white text-xs sm:text-sm font-semibold shadow-[0_12px_28px_-10px_rgba(109,74,255,0.55)] transition-colors cursor-pointer"
                >
                  <span>
                    {isEn
                      ? `Explore Full Profiles of All ${members.length} Members`
                      : `เข้าดูข้อมูลศิลปินวง DICE ครบทั้ง ${members.length} คนแบบเต็ม`}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </a>
              </div>
            )}
          </div>
        ) : (
          /* FULL ARTIST PROFILE PAGE */
          <>
            {/* Official Channels Bar */}
            <div className="rounded-3xl bg-[#F7F7FA] dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-5 sm:p-6 space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#22212A] dark:text-[#F4F3F8]">
                  <span>
                    {isEn ? `All ${members.length} DICE Members` : `สมาชิกทั้ง ${members.length} คนของ DICE`}
                  </span>
                  <span aria-hidden="true" className="text-[#777584] dark:text-[#A19DB2]">
                    ·
                  </span>
                  <span className="font-normal text-[#777584] dark:text-[#A19DB2]">
                    {isEn ? 'Profile data as of March 17, 2024' : 'ข้อมูล ณ วันที่ 17 มีนาคม 2024'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {socialLinks.map((link) => (
                    <a
                      key={link.label}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white dark:bg-[#1E1A2D] border border-[#E6E3EF] dark:border-[#282438] text-xs font-medium text-[#22212A] dark:text-[#F4F3F8] hover:border-[#6D4AFF] hover:text-[#6D4AFF] transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>
                        {link.label}: {link.handle}
                      </span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ))}
                </div>
              </div>

              {/* YouTube, Streaming & SONRAY MUSIC Official Links */}
              <div className="pt-4 border-t border-[#E6E3EF] dark:border-[#282438] grid grid-cols-1 lg:grid-cols-3 gap-3.5">
                <div className="rounded-2xl bg-white dark:bg-[#1B1729] border border-[#E6E3EF] dark:border-[#282438] p-3.5 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#22212A] dark:text-[#F4F3F8]">
                    <Youtube className="w-4 h-4 text-rose-500" />
                    <span>YouTube Channels</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {OFFICIAL_DICE_YOUTUBE_CHANNELS.map((ch) => (
                      <a
                        key={ch.id}
                        href={ch.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FAF8FF] dark:bg-[#14111F] border border-[#E6E0F5] dark:border-[#2C2545] text-xs font-medium text-[#4930A8] dark:text-[#D5C9FF] hover:border-[#6D4AFF] transition-colors whitespace-nowrap shrink-0"
                      >
                        <span>{ch.label}</span>
                        <ArrowUpRight className="w-3 h-3 opacity-75" />
                      </a>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl bg-white dark:bg-[#1B1729] border border-[#E6E3EF] dark:border-[#282438] p-3.5 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#22212A] dark:text-[#F4F3F8]">
                    <Headphones className="w-4 h-4 text-[#6D4AFF]" />
                    <span>Streaming Platforms</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {OFFICIAL_DICE_STREAMING_LINKS.map((st) => (
                      <a
                        key={st.id}
                        href={st.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FAF8FF] dark:bg-[#14111F] border border-[#E6E0F5] dark:border-[#2C2545] text-xs font-medium text-[#4930A8] dark:text-[#D5C9FF] hover:border-[#6D4AFF] transition-colors whitespace-nowrap shrink-0"
                      >
                        <span>{st.label}</span>
                        <ArrowUpRight className="w-3 h-3 opacity-75" />
                      </a>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl bg-white dark:bg-[#1B1729] border border-[#E6E3EF] dark:border-[#282438] p-3.5 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#22212A] dark:text-[#F4F3F8]">
                    <Mail className="w-4 h-4 text-[#6D4AFF]" />
                    <span>SONRAY MUSIC Emails</span>
                  </div>
                  <div className="space-y-1 text-[11px]">
                    {OFFICIAL_SONRAY_EMAILS.map((em) => (
                      <div key={em.id} className="flex items-center justify-between gap-2">
                        <span className="text-[#777584] dark:text-[#A19DB2] truncate">{em.department}</span>
                        <a
                          href={`mailto:${em.email}`}
                          className="font-mono font-medium text-[#4930A8] dark:text-[#C5B6FF] hover:underline shrink-0"
                        >
                          {em.email}
                        </a>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Full Member Photo Roster Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {members.map((member) => (
                <article
                  key={member.id}
                  className="group rounded-3xl border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#15131E] p-3 flex flex-col justify-between transition-[border-color,box-shadow] hover:border-[#CBBDFB] dark:hover:border-[#4B3B82] hover:shadow-[0_18px_38px_-16px_rgba(109,74,255,0.2)]"
                >
                  <div className="space-y-4">
                    <div className="aspect-[3/4] w-full rounded-2xl overflow-hidden bg-[#171326] relative">
                      {member.photo ? (
                        <SmartMedia
                          src={member.photo}
                          alt={`${member.stageName} — DICE`}
                          optWidth={480}
                          className="w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-[#A19DB2]">
                          <User className="w-10 h-10" />
                          <span className="text-xs font-medium">{member.stageName}</span>
                        </div>
                      )}
                    </div>

                    <div className="px-2 space-y-4">
                      <div className="space-y-1.5">
                        <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#F3EFFF] dark:bg-[#231C3E] text-xs font-semibold text-[#5B3DF5] dark:text-[#C5B6FF] tabular-nums">
                          #{String(member.signatureNumber).padStart(2, '0')} · {member.position}
                        </span>
                        <h3 className="text-xl font-bold text-[#22212A] dark:text-[#F4F3F8] pt-1">
                          {member.stageName}
                        </h3>
                        <p className="text-xs sm:text-[13px] leading-relaxed text-[#656278] dark:text-[#B4AFC7]">
                          {member.thaiName}
                          <span className="block text-xs text-[#777584] dark:text-[#9691A8]">
                            ({member.fullName})
                          </span>
                        </p>
                        {(member.hashtag || MEMBER_HASHTAGS[member.id]) && (
                          <div className="pt-1">
                            <button
                              type="button"
                              onClick={() => void handleCopyTag(member.hashtag || MEMBER_HASHTAGS[member.id])}
                              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F3EFFF] dark:bg-[#231C3D] text-xs font-semibold text-[#5B3DF5] dark:text-[#C5B6FF] hover:bg-[#E7DFFF] cursor-pointer transition-colors"
                            >
                              {copiedTag === (member.hashtag || MEMBER_HASHTAGS[member.id]) ? (
                                <Check className="w-3.5 h-3.5" />
                              ) : (
                                <Hash className="w-3.5 h-3.5" />
                              )}
                              <span>{member.hashtag || MEMBER_HASHTAGS[member.id]}</span>
                            </button>
                          </div>
                        )}
                      </div>

                      <dl className="grid grid-cols-2 gap-3.5 p-4 rounded-2xl bg-[#FAF8FF] dark:bg-[#191529] border border-[#EAE6F5] dark:border-[#2C2644]">
                        <div className="space-y-0.5">
                          <dt className="text-[11px] font-medium text-[#777584] dark:text-[#A19DB2]">
                            {isEn ? 'Birthday' : 'วันเกิด'}
                          </dt>
                          <dd className="text-[13px] font-semibold text-[#22212A] dark:text-[#F4F3F8] leading-snug">
                            {member.birthday} {member.birthYear}
                          </dd>
                        </div>
                        {member.trainingStartDate && (
                          <div className="space-y-0.5">
                            <dt className="text-[11px] font-medium text-[#777584] dark:text-[#A19DB2]">
                              {isEn ? 'Trainee Since' : 'เริ่มเทรนนิ่ง'}
                            </dt>
                            <dd className="text-[13px] font-semibold text-[#22212A] dark:text-[#F4F3F8] leading-snug">
                              {member.trainingStartDate}
                            </dd>
                          </div>
                        )}
                        {(member.weight || member.height) && (
                          <div className="space-y-0.5">
                            <dt className="text-[11px] font-medium text-[#777584] dark:text-[#A19DB2]">
                              {isEn ? 'Weight / Height' : 'น้ำหนัก / ส่วนสูง'}
                            </dt>
                            <dd className="text-[13px] font-semibold text-[#22212A] dark:text-[#F4F3F8] leading-snug">
                              {member.weight ?? '-'} · {member.height ?? '-'}
                            </dd>
                          </div>
                        )}
                        {(member.bloodType || member.zodiac) && (
                          <div className="space-y-0.5">
                            <dt className="text-[11px] font-medium text-[#777584] dark:text-[#A19DB2]">
                              {isEn ? 'Blood / Zodiac' : 'กรุ๊ปเลือด / ราศี'}
                            </dt>
                            <dd className="text-[13px] font-semibold text-[#22212A] dark:text-[#F4F3F8] leading-snug">
                              {member.bloodType ?? '-'} ·{' '}
                              {isEn ? member.zodiac ?? '-' : `ราศี${member.zodiac ?? '-'}`}
                            </dd>
                          </div>
                        )}
                      </dl>

                      {member.education && (
                        <div className="flex items-start gap-2.5 rounded-2xl bg-[#F7F6FB] dark:bg-[#191527] px-3.5 py-2.5 text-xs text-[#5E5B6E] dark:text-[#B4AFC7]">
                          <GraduationCap className="w-4 h-4 text-[#6D4AFF] dark:text-[#B9A7FF] shrink-0 mt-0.5" />
                          <span className="leading-relaxed">{member.education}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="px-2 pt-3.5 pb-1.5 mt-4 border-t border-[#EFEBF7] dark:border-[#262138] flex flex-wrap items-center gap-2 text-xs">
                    {member.xHandle && (
                      <a
                        href={`https://x.com/${member.xHandle.replace('@', '')}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#EFEAFF]/75 dark:bg-[#231C3E]/75 border border-[#DFD6FF]/80 dark:border-[#392E63] font-semibold text-[#4930A8] dark:text-[#D5C9FF] hover:bg-[#E4DBFF] transition-colors"
                      >
                        <span>X: {member.xHandle}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {member.igHandle && (
                      <a
                        href={`https://www.instagram.com/${member.igHandle.replace('@', '')}/`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#EFEAFF]/75 dark:bg-[#231C3E]/75 border border-[#DFD6FF]/80 dark:border-[#392E63] font-semibold text-[#4930A8] dark:text-[#D5C9FF] hover:bg-[#E4DBFF] transition-colors"
                      >
                        <span>IG: {member.igHandle}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </motion.div>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 mt-6">
        <PageCustomBlocks pageKey="information" />
      </div>
    </section>
  );
}
