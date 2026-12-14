import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowUpRight,
  Disc3,
  ExternalLink,
  Film,
  ListMusic,
  Music,
  Play,
  Sparkles,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { WorkCategoryBlock, WorkItem, WorkSectionSlug } from '../types/cms';
import { resolveAppAssetUrl, resolveOptimizedImageUrl } from '../utils/assetUrl';
import { DiceMark } from './DiceMark';
import { MediaPlate } from './MediaPlate';
import { ModalPortal } from './ModalPortal';
import { PageCustomBlocks, usePageContent } from './PageCustomBlocks';
import { SmartMedia } from './SmartMedia';

const DICETUBE_LOGO_WHITE = '/assets/aistudio/DICETUBEWT-Photoroom_c644f3c9.png';
const DICETUBE_LOGO_BLACK = '/assets/aistudio/DICETUBEBK-Photoroom_63650f97.png';
const DICETUBE_URL = 'https://dicetube.prizefordice.com';

interface WorksSectionProps {
  blocks: WorkCategoryBlock[];
  items: WorkItem[];
  activeSlug?: WorkSectionSlug;
  selectedWork: WorkItem | null;
  onSelectWork: (item: WorkItem | null) => void;
  onNavigateWorks: (path: string) => void;
  isFullPage?: boolean;
}

const SLUG_ICONS: Record<WorkSectionSlug, typeof Music> = {
  music: Music,
  albums: Disc3,
};

export function WorksSection({
  blocks,
  items,
  activeSlug,
  selectedWork,
  onSelectWork,
  onNavigateWorks,
  isFullPage = false,
}: WorksSectionProps) {
  const { isEn } = useLanguage();
  const [activeModalMedia, setActiveModalMedia] = useState<string | null>(null);
  const activeBlock = useMemo(
    () => blocks.find((b) => b.slug === activeSlug),
    [blocks, activeSlug]
  );
  const pageContent = usePageContent('works', {
    eyebrow: 'WORKS & DISCOGRAPHY',
    heading: isEn ? 'DICE Songs & Albums' : 'ผลงานเพลงและอัลบั้มของน้องไดซ์',
    subtitle: isEn
      ? 'Hey P’PRIZE! Explore all DICE singles in All Song and full albums here — plus head to DICETUBE for videos.'
      : 'สวัสดีพี่ไพรซ์ค้าบ มาฟังผลงานเพลงครบทุกซิงเกิลและอัลบั้มของน้องไดซ์กันได้เลย ส่วนคลังวิดีโอแยกไปรับชมต่อที่ DICETUBE นะค้าบ',
  });

  const filteredWorks = useMemo(() => {
    if (!activeSlug) {
      if (isFullPage) return items;
      const homeSelected = items.filter((w) => w.featuredOnHome === true);
      if (homeSelected.length > 0) return homeSelected;
      const fallbackFeatured = items.filter((w) => w.isFeatured);
      return (fallbackFeatured.length > 0 ? fallbackFeatured : items).slice(0, 3);
    }
    return items.filter((w) => w.categorySlug === activeSlug);
  }, [items, activeSlug, isFullPage]);

  const showCategoryHub = isFullPage && !activeSlug;

  if (pageContent.isHidden) return null;

  return (
    <section
      id="works"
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
        transition={{ duration: 0.35 }}
        className="max-w-7xl mx-auto px-3.5 sm:px-6 space-y-6 sm:space-y-8"
      >
        {/* Page / Section Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 sm:gap-5">
          <div className="space-y-1.5 sm:space-y-2 max-w-2xl">
            {activeBlock ? (
              <button
                type="button"
                onClick={() => onNavigateWorks('/works')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6D4AFF] dark:text-[#B9A7FF] hover:underline cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{isEn ? 'Back to All Works' : 'กลับไปหน้ารวมเมนูผลงาน'}</span>
              </button>
            ) : (
              <p className="inline-flex items-center gap-2 text-xs font-semibold tracking-wider text-fuchsia-600 dark:text-fuchsia-400">
                <DiceMark className="w-4 h-4" pips={4} colorful />
                <span>{pageContent.eyebrow}</span>
              </p>
            )}

            {isFullPage ? (
              <h1 className="text-xl sm:text-3xl font-bold tracking-tight text-[#22212A] dark:text-[#F4F3F8]">
                {activeBlock ? activeBlock.label : pageContent.heading}
              </h1>
            ) : (
              <h2 className="text-xl sm:text-3xl font-bold tracking-tight text-[#22212A] dark:text-[#F4F3F8]">
                {activeBlock ? activeBlock.label : pageContent.heading}
              </h2>
            )}
            <p className="text-xs sm:text-sm text-[#777584] dark:text-[#A19DB2] leading-relaxed">
              {activeBlock ? activeBlock.description : pageContent.subtitle}
            </p>
          </div>

          {!isFullPage && (
            <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-end">
              <a
                href={DICETUBE_URL}
                target="_blank"
                rel="noreferrer"
                aria-label="DICETUBE"
                className="group inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#DFD6FF]/90 dark:border-[#392E63] bg-white/95 dark:bg-[#1E1736]/95 hover:border-[#6D4AFF] shadow-xs transition-colors cursor-pointer"
              >
                <span className="w-5 h-5 rounded-full bg-rose-500/15 text-rose-500 inline-flex items-center justify-center shrink-0">
                  <Play className="w-2.5 h-2.5 fill-current ml-0.5" />
                </span>
                <span className="relative block w-[82px] h-[22px] overflow-hidden shrink-0">
                  <img
                    src={resolveOptimizedImageUrl(DICETUBE_LOGO_BLACK, 480)}
                    alt="DICETUBE"
                    loading="lazy"
                    decoding="async"
                    onError={(e) => {
                      const el = e.currentTarget;
                      const direct = resolveAppAssetUrl(DICETUBE_LOGO_BLACK);
                      if (el.dataset.fb !== '1' && direct && el.src !== direct) {
                        el.dataset.fb = '1';
                        el.src = direct;
                      }
                    }}
                    className="w-full h-full object-cover object-center dark:hidden"
                  />
                  <img
                    src={resolveOptimizedImageUrl(DICETUBE_LOGO_WHITE, 480)}
                    alt="DICETUBE"
                    loading="lazy"
                    decoding="async"
                    onError={(e) => {
                      const el = e.currentTarget;
                      const direct = resolveAppAssetUrl(DICETUBE_LOGO_WHITE);
                      if (el.dataset.fb !== '1' && direct && el.src !== direct) {
                        el.dataset.fb = '1';
                        el.src = direct;
                      }
                    }}
                    className="w-full h-full object-cover object-center hidden dark:block"
                  />
                </span>
                <ExternalLink className="w-3 h-3 text-[#6D4AFF] dark:text-[#C5B6FF] group-hover:translate-x-0.5 transition-transform shrink-0" />
              </a>
              <a
                href="/works"
                onClick={(e) => {
                  if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                    e.preventDefault();
                    onNavigateWorks('/works');
                  }
                }}
                className="px-5 py-2.5 rounded-full border border-[#DFD6FF]/85 dark:border-[#392E63] bg-[#EFEAFF] dark:bg-[#251D40] text-xs font-semibold text-[#4930A8] dark:text-[#EFEAFF] hover:bg-[#E4DBFF] transition-colors cursor-pointer inline-flex items-center"
              >
                {isEn ? 'All Song & Album →' : 'ดู All Song & Album →'}
              </a>
            </div>
          )}
        </div>

        {/* /works Hub: Menu Blocks Grid */}
        {showCategoryHub ? (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {blocks.map((block, idx) => {
                const Icon = SLUG_ICONS[block.slug] ?? Music;
                const count = items.filter((i) => i.categorySlug === block.slug).length;
                const faceNum = ((idx % 6) + 1) as 1 | 2 | 3 | 4 | 5 | 6;
                const palette = [
                  {
                    top: 'from-[#6D4AFF] to-[#9D82FF]',
                    iconBg: 'bg-[#F1ECFF] dark:bg-[#221B3A] text-[#6D4AFF] dark:text-[#D5C9FF] group-hover:bg-[#6D4AFF]',
                    accent: 'text-[#6D4AFF] dark:text-[#B9A7FF]',
                  },
                  {
                    top: 'from-[#0EA5E9] to-[#38BDF8]',
                    iconBg: 'bg-sky-50 dark:bg-sky-950/50 text-sky-600 dark:text-sky-300 group-hover:bg-sky-500',
                    accent: 'text-sky-600 dark:text-sky-400',
                  },
                ][idx % 2];

                return (
                  <a
                    key={block.slug}
                    href={block.href}
                    onClick={(e) => {
                      if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                        e.preventDefault();
                        onNavigateWorks(block.href);
                      }
                    }}
                    className="group relative overflow-hidden text-left rounded-3xl border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#15131E] hover:border-[#6D4AFF] flex flex-col justify-between transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 shadow-xs hover:shadow-[0_18px_36px_-14px_rgba(109,74,255,0.2)] cursor-pointer"
                  >
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute top-0 inset-x-0 z-10 h-1 bg-gradient-to-r ${palette.top}`}
                    />

                    {block.coverImage && (
                      <div className="aspect-[16/9] w-full overflow-hidden bg-[#171326] border-b border-[#E6E3EF] dark:border-[#282438]">
                        <SmartMedia
                          src={block.coverImage}
                          alt={block.label}
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                        />
                      </div>
                    )}

                    <div className="p-6 space-y-4 flex-1 flex flex-col justify-between">
                      <div className="flex items-center justify-between pt-0.5">
                        <div
                          className={`w-11 h-11 rounded-2xl inline-flex items-center justify-center group-hover:text-white transition-colors ${palette.iconBg}`}
                        >
                          <Icon className="w-5 h-5" />
                        </div>
                        <div className="inline-flex items-center gap-2">
                          <span className="text-xs font-semibold text-[#777584] dark:text-[#A19DB2] tabular-nums">
                            {block.accentCount} · {count} {isEn ? (count === 1 ? 'item' : 'items') : 'รายการ'}
                          </span>
                          <DiceMark className="w-4 h-4" pips={faceNum} colorful />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <p className={`text-[11px] font-semibold uppercase tracking-wider ${palette.accent}`}>
                          {block.englishLabel}
                        </p>
                        <h3 className="text-xl font-bold text-[#22212A] dark:text-[#F4F3F8] group-hover:text-[#6D4AFF] dark:group-hover:text-[#D5C9FF] transition-colors">
                          {block.label}
                        </h3>
                        <p className="text-xs sm:text-sm text-[#777584] dark:text-[#A19DB2] leading-relaxed">
                          {block.description}
                        </p>
                      </div>

                      <div className={`pt-3 border-t border-[#E6E3EF] dark:border-[#282438] flex items-center justify-between text-xs font-semibold ${palette.accent}`}>
                        <span>{isEn ? `View ${block.label}` : `เข้าสู่หน้า ${block.label}`}</span>
                        <ArrowUpRight className="w-4 h-4 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                      </div>
                    </div>
                  </a>
                );
              })}
            </div>

            {/* Cinematic DICETUBE Video Portal Spotlight */}
            <a
              href={DICETUBE_URL}
              target="_blank"
              rel="noreferrer"
              className="group relative block overflow-hidden rounded-3xl border border-[#3E2C75]/75 bg-gradient-to-br from-[#0F0B1D] via-[#1C1239] to-[#2D144E] p-7 sm:p-9 text-white shadow-[0_24px_56px_-18px_rgba(73,48,168,0.55)] hover:-translate-y-0.5 transition-transform duration-200"
            >
              {/* Ambient Cinema Light Blooms (pure radial gradients — zero blur-3xl) */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-24 -left-16 w-80 h-80 rounded-full opacity-70 group-hover:opacity-100 transition-opacity duration-300"
                style={{
                  background:
                    'radial-gradient(circle, rgba(109,74,255,0.38) 0%, transparent 70%)',
                }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-24 right-8 w-96 h-96 rounded-full opacity-65 group-hover:opacity-100 transition-opacity duration-300"
                style={{
                  background:
                    'radial-gradient(circle, rgba(244,63,94,0.28) 0%, rgba(217,70,239,0.14) 45%, transparent 72%)',
                }}
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-[#6D4AFF] via-rose-500 to-amber-400"
              />

              <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-7">
                <div className="space-y-4 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold tracking-wider uppercase text-rose-300">
                      <Sparkles className="w-3 h-3" />
                      <span>DICE VIDEO PLATFORM</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-xs text-white/70">
                      <Film className="w-3.5 h-3.5 text-[#B9A7FF]" />
                      <span>{isEn ? 'Official & Fan Archive Portal' : 'ศูนย์รวมคลังวิดีโอของ DICE'}</span>
                    </span>
                  </div>

                  {/* Crisp White DICETUBE Wordmark */}
                  <div className="relative w-[220px] sm:w-[270px] h-[60px] sm:h-[74px] overflow-hidden">
                    <img
                      src={resolveOptimizedImageUrl(DICETUBE_LOGO_WHITE, 480)}
                      alt="DICETUBE"
                      loading="lazy"
                      decoding="async"
                      onError={(e) => {
                        const el = e.currentTarget;
                        const direct = resolveAppAssetUrl(DICETUBE_LOGO_WHITE);
                        if (el.dataset.fb !== '1' && direct && el.src !== direct) {
                          el.dataset.fb = '1';
                          el.src = direct;
                        }
                      }}
                      className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  </div>

                  <p className="text-xs sm:text-sm text-white/80 leading-relaxed">
                    {isEn
                      ? 'Watch official Music Videos, Performance Stages, Vlog, Behind the Scenes, Documentary, DICE TO MEET YOU, and REACTION episodes all in one cinema hub.'
                      : 'รับชมคลังวิดีโอครบทุกโมเมนต์ ทั้ง MV, Live Performance, Vlog, BTS, Documentary, DICE TO MEET YOU และ REACTION บนแพลตฟอร์มเฉพาะของ DICE'}
                  </p>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {['MV & Live Stage', 'Vlog & BTS', 'Documentary', 'DICE TO MEET YOU', 'REACTION'].map(
                      (tag) => (
                        <span
                          key={tag}
                          className="px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-medium text-white/90"
                        >
                          {tag}
                        </span>
                      )
                    )}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end gap-4 shrink-0">
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-gradient-to-br from-rose-500 via-fuchsia-500 to-[#6D4AFF] p-0.5 shadow-[0_14px_34px_-6px_rgba(244,63,94,0.65)] group-hover:scale-105 transition-transform duration-300">
                    <div className="w-full h-full rounded-full bg-[#160F2B]/85 flex items-center justify-center">
                      <Play className="w-7 h-7 sm:w-8 sm:h-8 fill-white text-white ml-1" />
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white text-[#1A1333] group-hover:bg-[#EFEAFF] text-xs font-bold shadow-md transition-colors whitespace-nowrap">
                    <span>{isEn ? 'Watch on DICETUBE' : 'เข้าชม DICETUBE'}</span>
                    <ExternalLink className="w-3.5 h-3.5 text-[#6D4AFF]" />
                  </span>
                </div>
              </div>
            </a>
          </div>
        ) : (
          <>
            {/* Quick Category Switcher Strip on Sub-Pages or Homepage Preview */}
            <div className="flex flex-wrap items-center gap-2 pb-1">
              {blocks.map((block) => (
                <button
                  key={block.slug}
                  type="button"
                  onClick={() => onNavigateWorks(block.href)}
                  className={`px-4 py-1.5 rounded-full text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeSlug === block.slug
                      ? 'bg-[#6D4AFF]/90 border-[#6D4AFF] text-white shadow-xs'
                      : 'bg-[#EFEAFF]/75 dark:bg-[#231C3E]/75 border-[#DFD6FF]/80 dark:border-[#392E63] text-[#4930A8] dark:text-[#D5C9FF] hover:bg-[#E4DBFF]'
                  }`}
                >
                  {block.label}
                </button>
              ))}
              <a
                href={DICETUBE_URL}
                target="_blank"
                rel="noreferrer"
                aria-label="DICETUBE"
                className="group inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border bg-white/85 dark:bg-[#1F1736]/85 border-[#DFD6FF]/90 dark:border-[#392E63] hover:border-[#6D4AFF] transition-colors whitespace-nowrap shrink-0"
              >
                <Play className="w-3 h-3 fill-rose-500 text-rose-500 shrink-0" />
                <span className="relative block w-[74px] h-[20px] overflow-hidden shrink-0">
                  <img
                    src={resolveOptimizedImageUrl(DICETUBE_LOGO_BLACK, 480)}
                    alt="DICETUBE"
                    loading="lazy"
                    decoding="async"
                    onError={(e) => {
                      const el = e.currentTarget;
                      const direct = resolveAppAssetUrl(DICETUBE_LOGO_BLACK);
                      if (el.dataset.fb !== '1' && direct && el.src !== direct) {
                        el.dataset.fb = '1';
                        el.src = direct;
                      }
                    }}
                    className="w-full h-full object-cover object-center dark:hidden"
                  />
                  <img
                    src={resolveOptimizedImageUrl(DICETUBE_LOGO_WHITE, 480)}
                    alt="DICETUBE"
                    loading="lazy"
                    decoding="async"
                    onError={(e) => {
                      const el = e.currentTarget;
                      const direct = resolveAppAssetUrl(DICETUBE_LOGO_WHITE);
                      if (el.dataset.fb !== '1' && direct && el.src !== direct) {
                        el.dataset.fb = '1';
                        el.src = direct;
                      }
                    }}
                    className="w-full h-full object-cover object-center hidden dark:block"
                  />
                </span>
                <ExternalLink className="w-3 h-3 text-[#6D4AFF] dark:text-[#C5B6FF]" />
              </a>
            </div>

            {/* Category Cover Banner & Extra Images if uploaded by Admin */}
            {activeBlock && (activeBlock.coverImage || (activeBlock.images && activeBlock.images.length > 0)) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {[activeBlock.coverImage, ...(activeBlock.images ?? [])]
                  .filter((img): img is string => Boolean(img))
                  .map((imgUrl, idx) => (
                    <div
                      key={`${activeBlock.slug}-img-${idx}`}
                      className="aspect-[16/9] rounded-2xl overflow-hidden border border-[#E6E3EF] dark:border-[#282438] bg-[#171326]"
                    >
                      <SmartMedia
                        src={imgUrl}
                        alt={`${activeBlock.label} ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ))}
              </div>
            )}

            {/* Works Items Grid */}
            {filteredWorks.length === 0 ? (
              <div className="rounded-2xl border border-[#E6E3EF] dark:border-[#282438] p-12 text-center text-sm text-[#777584] dark:text-[#A19DB2]">
                {isEn ? 'No items in this category yet.' : 'ยังไม่มีผลงานในหมวดหมู่นี้'}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredWorks.map((work) => (
                  <article
                    key={work.id}
                    onClick={() => {
                      setActiveModalMedia(null);
                      onSelectWork(work);
                    }}
                    className="group rounded-2xl border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#15131E] overflow-hidden flex flex-col cursor-pointer transition-colors hover:border-[#6D4AFF]/50"
                  >
                    <div className="aspect-[4/3] w-full overflow-hidden">
                      <MediaPlate
                        src={work.thumbnail}
                        alt={work.title}
                        variant={work.visualVariant}
                        label={work.category}
                        accentNumber={work.accentNumber}
                        className="w-full h-full"
                        imgClassName="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    </div>

                    <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 text-xs text-[#777584] dark:text-[#A19DB2]">
                          <span className="font-semibold text-[#6D4AFF] dark:text-[#B9A7FF]">
                            {work.category}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{work.releaseDate}</span>
                        </div>

                        <h3 className="text-lg font-bold text-[#22212A] dark:text-[#F4F3F8] group-hover:text-[#6D4AFF] dark:group-hover:text-[#B9A7FF] transition-colors">
                          {work.title}
                        </h3>

                        <p className="text-xs font-medium text-[#4930A8] dark:text-[#D5C9FF]">
                          {work.subtitle}
                        </p>

                        <p className="text-sm text-[#777584] dark:text-[#A19DB2] line-clamp-2 leading-relaxed">
                          {work.description}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-[#E6E3EF] dark:border-[#282438] flex items-center justify-between text-xs">
                        <span className="tabular-nums text-[#777584] dark:text-[#A19DB2]">
                          {work.durationOrFormat}
                        </span>
                        <span className="inline-flex items-center gap-1 font-semibold text-[#6D4AFF] dark:text-[#B9A7FF]">
                          {isEn ? 'Details' : 'รายละเอียด'} <ArrowUpRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}

            {/* Compact DICETUBE Spotlight Banner below homepage / subpage grid */}
            {!activeSlug && (
              <a
                href={DICETUBE_URL}
                target="_blank"
                rel="noreferrer"
                className="group relative block overflow-hidden rounded-3xl border border-[#3E2C75]/65 bg-gradient-to-r from-[#110C22] via-[#1E143D] to-[#2B144C] p-5 sm:p-7 text-white shadow-[0_18px_44px_-16px_rgba(73,48,168,0.45)] hover:-translate-y-0.5 transition-transform duration-200"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-12 -top-16 w-72 h-72 rounded-full opacity-70 group-hover:opacity-100 transition-opacity duration-300"
                  style={{
                    background:
                      'radial-gradient(circle, rgba(244,63,94,0.28) 0%, rgba(217,70,239,0.12) 45%, transparent 72%)',
                  }}
                />
                <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-rose-500 to-[#6D4AFF] text-white inline-flex items-center justify-center shrink-0 shadow-md group-hover:scale-105 transition-transform">
                      <Play className="w-5 h-5 fill-current ml-0.5" />
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <div className="relative w-[135px] sm:w-[155px] h-[36px] sm:h-[42px] overflow-hidden shrink-0">
                          <img
                            src={resolveOptimizedImageUrl(DICETUBE_LOGO_WHITE, 480)}
                            alt="DICETUBE"
                            loading="lazy"
                            decoding="async"
                            onError={(e) => {
                              const el = e.currentTarget;
                              const direct = resolveAppAssetUrl(DICETUBE_LOGO_WHITE);
                              if (el.dataset.fb !== '1' && direct && el.src !== direct) {
                                el.dataset.fb = '1';
                                el.src = direct;
                              }
                            }}
                            className="w-full h-full object-cover object-center"
                          />
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-[10px] font-semibold tracking-wider uppercase text-rose-200">
                          VIDEO ARCHIVE
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-white/80 leading-relaxed max-w-2xl">
                        {isEn
                          ? 'Stream DICE MVs, Vlog, BTS, Documentary, DICE TO MEET YOU & REACTION videos on dicetube.prizefordice.com.'
                          : 'รวมคลิป MV, Vlog, BTS, Documentary, DICE TO MEET YOU และ REACTION ของ DICE ไว้ครบจบที่ dicetube.prizefordice.com'}
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-white text-[#1A1333] group-hover:bg-[#EFEAFF] text-xs font-bold shadow-sm transition-colors whitespace-nowrap shrink-0 self-start md:self-center">
                    <span>{isEn ? 'Open DICETUBE' : 'เปิดดู DICETUBE'}</span>
                    <ExternalLink className="w-3.5 h-3.5 text-[#6D4AFF]" />
                  </span>
                </div>
              </a>
            )}
          </>
        )}
      </motion.div>

      {/* Work Detail Modal */}
      <ModalPortal isLocked={Boolean(selectedWork)}>
        <AnimatePresence>
          {selectedWork && (
            <motion.div
              key="work-detail-modal"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-[#22212A]/50 dark:bg-black/75 backdrop-blur-sm"
              onClick={() => onSelectWork(null)}
              role="dialog"
              aria-modal="true"
              aria-label={selectedWork.title}
            >
            <motion.div
              initial={{ opacity: 0, y: 14, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.98 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] shadow-2xl overflow-hidden"
            >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E6E3EF] dark:border-[#282438] shrink-0">
              <span className="text-xs font-semibold text-[#6D4AFF] dark:text-[#B9A7FF]">
                {selectedWork.category} · {selectedWork.releaseDate}
              </span>
              <button
                type="button"
                onClick={() => onSelectWork(null)}
                aria-label={isEn ? 'Close work details' : 'ปิดรายละเอียดผลงาน'}
                className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[#777584] hover:text-[#22212A] dark:hover:text-[#F4F3F8] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5 overflow-y-auto">
              <div className="aspect-[16/9] rounded-xl overflow-hidden bg-[#171326]">
                <MediaPlate
                  src={activeModalMedia ?? selectedWork.thumbnail}
                  alt={selectedWork.title}
                  variant={selectedWork.visualVariant}
                  label={selectedWork.category}
                  accentNumber={selectedWork.accentNumber}
                  className="w-full h-full"
                />
              </div>

              {selectedWork.images && selectedWork.images.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#777584] dark:text-[#A19DB2]">
                    {isEn ? 'Gallery Photos' : 'รูปภาพประกอบผลงาน'}
                  </p>
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {[selectedWork.thumbnail, ...selectedWork.images]
                      .filter((url): url is string => Boolean(url))
                      .map((url, idx) => {
                        const isSelectedImg = (activeModalMedia ?? selectedWork.thumbnail) === url;
                        return (
                          <button
                            key={`${url}-${idx}`}
                            type="button"
                            onClick={() => setActiveModalMedia(url)}
                            className={`w-20 h-14 rounded-lg overflow-hidden border shrink-0 cursor-pointer transition-[border-color,opacity] ${
                              isSelectedImg
                                ? 'border-[#6D4AFF] ring-2 ring-[#6D4AFF]/40'
                                : 'border-[#E6E3EF] dark:border-[#282438] opacity-80 hover:opacity-100'
                            }`}
                          >
                            <SmartMedia src={url} alt={`${selectedWork.title} ${idx + 1}`} className="w-full h-full object-cover" />
                          </button>
                        );
                      })}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <h3 className="text-2xl font-bold text-[#22212A] dark:text-[#F4F3F8]">
                  {selectedWork.title}
                </h3>
                <p className="text-xs font-semibold text-[#4930A8] dark:text-[#D5C9FF]">
                  {selectedWork.subtitle} · {selectedWork.relatedArtist}
                </p>
                <p className="text-sm leading-relaxed text-[#777584] dark:text-[#A19DB2]">
                  {selectedWork.description}
                </p>
              </div>

              {selectedWork.tracklist && selectedWork.tracklist.length > 0 && (
                <div className="rounded-xl border border-[#E6E3EF] dark:border-[#282438] bg-[#F8F5FF] dark:bg-[#191529] p-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#4930A8] dark:text-[#D5C9FF]">
                    <ListMusic className="w-4 h-4" />
                    <span>
                      {isEn
                        ? `Tracklist (${selectedWork.tracklist.length} tracks)`
                        : `รายชื่อเพลงทั้งหมด (${selectedWork.tracklist.length} เพลง)`}
                    </span>
                  </div>
                  <div className="divide-y divide-[#E6E3EF] dark:divide-[#282438]">
                    {selectedWork.tracklist.map((track) => (
                      <div
                        key={track.number}
                        className="py-2 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-5 h-5 rounded-md bg-white dark:bg-[#221B3A] border border-[#E6E3EF] dark:border-[#30284F] text-[11px] font-bold text-[#6D4AFF] dark:text-[#D5C9FF] inline-flex items-center justify-center shrink-0 tabular-nums">
                            {track.number}
                          </span>
                          <span className="font-medium text-[#22212A] dark:text-[#F4F3F8] truncate">
                            {track.title}
                          </span>
                        </div>
                        {track.linkUrl && (
                          <a
                            href={track.linkUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#EFEAFF]/80 dark:bg-[#231C3E]/80 border border-[#DFD6FF]/80 dark:border-[#392E63] text-[11px] font-semibold text-[#4930A8] dark:text-[#D5C9FF] hover:bg-[#E4DBFF] shrink-0"
                          >
                            <span>{isEn ? 'Listen' : 'ฟังเพลง'}</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-3 border-t border-[#E6E3EF] dark:border-[#282438] flex flex-wrap items-center justify-between gap-4">
                <p className="text-xs text-[#777584] dark:text-[#A19DB2]">
                  {selectedWork.credits.join(' · ')}
                </p>
                <a
                  href={selectedWork.externalUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#6D4AFF]/90 hover:bg-[#5B35F0] text-white text-xs font-semibold shadow-xs transition-colors"
                >
                  <span>
                    {isEn ? `Open on ${selectedWork.platformLabel}` : `เปิดบน ${selectedWork.platformLabel}`}
                  </span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
            </motion.div>
          </motion.div>
          )}
        </AnimatePresence>
      </ModalPortal>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 mt-6">
        <PageCustomBlocks pageKey="works" onNavigate={onNavigateWorks} />
      </div>
    </section>
  );
}
