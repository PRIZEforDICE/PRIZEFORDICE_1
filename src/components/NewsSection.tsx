import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Bookmark,
  Check,
  Clock,
  ExternalLink,
  Eye,
  Heart,
  LayoutGrid,
  Link2,
  List,
  Search,
  Type,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { cmsStore } from '../services/cmsStore';
import { NewsCategory, NewsItem } from '../types/cms';
import { resolveOptimizedImageUrl } from '../utils/assetUrl';
import { DiceMark } from './DiceMark';
import { MediaPlate } from './MediaPlate';
import { ModalPortal, useBodyScrollLock } from './ModalPortal';
import { PageCustomBlocks, usePageContent } from './PageCustomBlocks';
import { isSafeHttpOrRelativeUrl } from './SmartMedia';

interface NewsSectionProps {
  items: NewsItem[];
  selectedArticle: NewsItem | null;
  onSelectArticle: (item: NewsItem | null) => void;
  isFullPage?: boolean;
  onOpenFullPage?: () => void;
}

export function NewsSection({
  items,
  selectedArticle,
  onSelectArticle,
  isFullPage = false,
  onOpenFullPage,
}: NewsSectionProps) {
  const { isEn } = useLanguage();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<NewsCategory | 'All'>('All');
  useBodyScrollLock(Boolean(selectedArticle));
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [largeReaderText, setLargeReaderText] = useState(false);
  const [featuredIndex, setFeaturedIndex] = useState(0);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);
  const [likedIds, setLikedIds] = useState<Record<string, boolean>>(() =>
    cmsStore.getLikedIds('news')
  );
  const pageContent = usePageContent('news', {
    eyebrow: 'DICE NEWS & UPDATES',
    heading: isEn ? 'Latest DICE News & Stories' : 'ข่าวสารและอัปเดตของน้องไดซ์',
    subtitle: isEn
      ? 'Hey P’PRIZE! Catch up on the latest DICE announcements, highlights, and stories curated for you.'
      : 'สวัสดีพี่ไพรซ์ค้าบ น้องเว็บไพรซ์รวบรวมข่าวสาร ประกาศสำคัญ และเรื่องราวอัปเดตของน้องไดซ์มาให้ติดตามง่าย ๆ ที่นี่เลยค้าบ',
  });

  // Record a read/view count once per session whenever a news article modal is opened
  useEffect(() => {
    if (!selectedArticle) return;
    try {
      const key = `pfd_viewed_news_${selectedArticle.id}`;
      if (window.sessionStorage.getItem(key)) return;
      window.sessionStorage.setItem(key, '1');
    } catch {
      // Ignore sessionStorage restrictions
    }
    void cmsStore.recordEngagement({
      scope: 'news',
      id: selectedArticle.id,
      action: 'view',
      baselineLikes: selectedArticle.likesCount ?? 0,
      baselineViews: selectedArticle.viewsCount ?? 0,
    });
  }, [selectedArticle?.id]);

  const handleCopyArticleLink = async (article: NewsItem) => {
    const slugOrId = encodeURIComponent(article.slug || article.id);
    const shareUrl = `${window.location.origin}/news/${slugOrId}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLinkId(article.id);
      window.setTimeout(() => {
        setCopiedLinkId((prev) => (prev === article.id ? null : prev));
      }, 2200);
    } catch {
      // Clipboard API may be blocked in insecure context
    }
  };

  const handleToggleLike = (item: NewsItem, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const nextLiked = cmsStore.toggleLikedLocal('news', item.id);
    setLikedIds((prev) => ({ ...prev, [item.id]: nextLiked }));
    void cmsStore.recordEngagement({
      scope: 'news',
      id: item.id,
      action: nextLiked ? 'like' : 'unlike',
      baselineLikes: item.likesCount ?? 0,
      baselineViews: item.viewsCount ?? 0,
    });
  };

  const publishedNews = useMemo(
    () => items.filter((item) => item.status !== 'draft'),
    [items]
  );

  const categoryCounts = useMemo(() => {
    const counts = new Map<NewsCategory, number>();
    for (const item of publishedNews) {
      counts.set(item.category, (counts.get(item.category) ?? 0) + 1);
    }
    return Array.from(counts.entries());
  }, [publishedNews]);

  const filteredNews = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return publishedNews.filter((item) => {
      const matchCategory = activeCategory === 'All' || item.category === activeCategory;
      if (!matchCategory) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [publishedNews, activeCategory, searchQuery]);

  const featuredCandidates = useMemo(() => {
    const marked = filteredNews.filter((item) => item.isFeatured);
    return marked.length > 0 ? marked : filteredNews.slice(0, 3);
  }, [filteredNews]);

  const safeFeaturedIndex =
    featuredCandidates.length > 0 ? featuredIndex % featuredCandidates.length : 0;
  const leadStory = featuredCandidates[safeFeaturedIndex] ?? filteredNews[0];
  const listStories = filteredNews
    .filter((item) => item.id !== leadStory?.id)
    .slice(0, isFullPage ? undefined : 4);

  const currentModalIndex = selectedArticle
    ? filteredNews.findIndex((i) => i.id === selectedArticle.id)
    : -1;

  const handleCycleModalArticle = (dir: -1 | 1) => {
    if (filteredNews.length <= 1 || currentModalIndex === -1) return;
    const nextIdx = (currentModalIndex + dir + filteredNews.length) % filteredNews.length;
    onSelectArticle(filteredNews[nextIdx]);
  };

  if (pageContent.isHidden) return null;

  return (
    <section
      id="news"
      className={
        isFullPage
          ? 'pt-20 sm:pt-28 pb-12 sm:pb-16'
          : 'pfd-cv-section py-9 sm:py-16 border-t border-[#E6E3EF] dark:border-[#282438]'
      }
    >
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 space-y-6 sm:space-y-8">
        {/* Clean Header */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.05 }}
          transition={{ duration: 0.35 }}
          className="flex flex-col lg:flex-row lg:items-end justify-between gap-5"
        >
          <div className="space-y-1.5 max-w-2xl">
            <p className="inline-flex items-center gap-2 text-xs font-semibold tracking-wider text-sky-600 dark:text-sky-400">
              <DiceMark className="w-4 h-4" pips={2} colorful />
              <span>{pageContent.eyebrow}</span>
            </p>
            {isFullPage ? (
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#22212A] dark:text-[#F4F3F8]">
                {pageContent.heading}
              </h1>
            ) : (
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#22212A] dark:text-[#F4F3F8]">
                {pageContent.heading}
              </h2>
            )}
            <p className="text-sm text-[#777584] dark:text-[#A19DB2]">
              {pageContent.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {isFullPage && (
              <div className="inline-flex items-center p-1 rounded-full bg-[#EFEAFF] dark:bg-[#1E1833] border border-[#DFD6FF]/80 dark:border-[#342A5B]">
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  aria-label={isEn ? 'Readable list view' : 'มุมมองแบบรายการอ่านง่าย'}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                    viewMode === 'list'
                      ? 'bg-[#6D4AFF]/95 text-white shadow-xs'
                      : 'text-[#4930A8] dark:text-[#D5C9FF]'
                  }`}
                >
                  <List className="w-3.5 h-3.5" />
                  <span>{isEn ? 'List' : 'อ่านง่าย'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  aria-label={isEn ? 'Card grid view' : 'มุมมองแบบการ์ด'}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                    viewMode === 'grid'
                      ? 'bg-[#6D4AFF]/95 text-white shadow-xs'
                      : 'text-[#4930A8] dark:text-[#D5C9FF]'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Cards' : 'การ์ด'}</span>
                </button>
              </div>
            )}

            {!isFullPage && onOpenFullPage && (
              <a
                href="/news"
                onClick={(e) => {
                  if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                    e.preventDefault();
                    onOpenFullPage();
                  }
                }}
                className="px-5 py-2.5 rounded-full border border-[#DFD6FF]/85 dark:border-[#392E63] bg-[#EFEAFF] dark:bg-[#251D40] text-xs font-semibold text-[#4930A8] dark:text-[#EFEAFF] hover:bg-[#E4DBFF] transition-colors cursor-pointer inline-flex items-center"
              >
                {isEn ? 'All News →' : 'อ่านข่าวทั้งหมด →'}
              </a>
            )}
          </div>
        </motion.div>

        {/* Category Chips + Search Input on Full News Page */}
        {isFullPage && (
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <button
                type="button"
                onClick={() => setActiveCategory('All')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeCategory === 'All'
                    ? 'bg-[#6D4AFF] border-[#6D4AFF] text-white shadow-xs'
                    : 'bg-[#EFEAFF] dark:bg-[#231C3E] border-[#DFD6FF]/85 dark:border-[#392E63] text-[#4930A8] dark:text-[#D5C9FF] hover:bg-[#E4DBFF]'
                }`}
              >
                {isEn ? 'All' : 'ทั้งหมด'} ({publishedNews.length})
              </button>
              {categoryCounts.map(([cat, count]) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeCategory === cat
                      ? 'bg-[#6D4AFF] border-[#6D4AFF] text-white shadow-xs'
                      : 'bg-[#EFEAFF] dark:bg-[#231C3E] border-[#DFD6FF]/85 dark:border-[#392E63] text-[#4930A8] dark:text-[#D5C9FF] hover:bg-[#E4DBFF]'
                  }`}
                >
                  {cat} ({count})
                </button>
              ))}
            </div>

            <div className="relative w-full md:w-72 shrink-0">
              <Search className="w-4 h-4 text-[#6D4AFF] absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isEn ? 'Search headlines...' : 'ค้นหาหัวข้อข่าว...'}
                aria-label={isEn ? 'Search headlines' : 'ค้นหาหัวข้อข่าว'}
                className="w-full h-10 pl-10 pr-4 rounded-full bg-white/92 dark:bg-[#15131E]/92 border border-[#DFD6FF] dark:border-[#342B59] text-xs sm:text-sm focus:outline-none focus:border-[#6D4AFF]"
              />
            </div>
          </div>
        )}

        {/* News Content */}
        {filteredNews.length === 0 ? (
          <div className="rounded-2xl border border-[#E6E3EF] dark:border-[#282438] p-12 text-center space-y-3 text-sm text-[#777584] dark:text-[#A19DB2]">
            <p>{isEn ? 'No articles match your filter.' : 'ไม่พบข่าวสารที่ตรงกับเงื่อนไข'}</p>
            {(searchQuery || activeCategory !== 'All') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setActiveCategory('All');
                }}
                className="px-4 py-1.5 rounded-full bg-[#EFEAFF] dark:bg-[#241C40] text-[#4930A8] dark:text-[#D5C9FF] text-xs font-semibold cursor-pointer"
              >
                {isEn ? 'Reset Filters' : 'ล้างตัวกรอง'}
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            {/* Featured News Showcase matching Reference Glass Card Layout */}
            {leadStory && (
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.05 }}
                transition={{ duration: 0.35 }}
                className="relative grid grid-cols-1 lg:grid-cols-12 items-center gap-6 lg:gap-0"
              >
                {/* Right Cover Image */}
                <div className="lg:col-start-5 lg:col-span-8 lg:row-start-1 order-1 lg:order-2 flex justify-center lg:justify-end">
                  <div
                    onClick={() => onSelectArticle(leadStory)}
                    role="button"
                    tabIndex={0}
                    aria-label={leadStory.title}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectArticle(leadStory);
                      }
                    }}
                    className="group relative w-full max-w-full rounded-3xl overflow-hidden border border-[#E6E3EF] dark:border-[#342C54] bg-[#161224] shadow-[0_28px_64px_-18px_rgba(73,48,168,0.22)] dark:shadow-[0_28px_64px_-18px_rgba(0,0,0,0.7)] ring-1 ring-white/40 dark:ring-white/10 cursor-pointer aspect-[16/10] max-h-[380px] sm:max-h-[420px]"
                  >
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={leadStory.id}
                        initial={{ opacity: 0.4, scale: 1.015 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0.4 }}
                        transition={{ duration: 0.28 }}
                        className="w-full h-full"
                      >
                        <MediaPlate
                          src={leadStory.coverImage}
                          alt={leadStory.title}
                          variant={leadStory.editorialPlateVariant}
                          label={leadStory.category}
                          className="w-full h-full"
                          imgClassName="w-full h-full object-cover object-top group-hover:scale-[1.02] transition-transform duration-300"
                        />
                      </motion.div>
                    </AnimatePresence>
                  </div>
                </div>

                {/* Left Overlapping Frosted Card + Prev/Next Controls */}
                <div className="lg:col-start-1 lg:col-end-6 lg:row-start-1 relative z-10 order-2 lg:order-1 space-y-5 -mt-10 mx-2 sm:mx-6 lg:mx-0 lg:mt-0">
                  <AnimatePresence mode="wait">
                    <motion.article
                      key={leadStory.id}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 10 }}
                      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                      onClick={() => onSelectArticle(leadStory)}
                      className="relative overflow-hidden rounded-3xl bg-white/96 dark:bg-[#191529]/96 border border-white/80 dark:border-[#3A315E] shadow-[0_28px_68px_-14px_rgba(109,74,255,0.22)] dark:shadow-[0_28px_68px_-14px_rgba(0,0,0,0.72)] p-6 sm:p-7 space-y-5 cursor-pointer group"
                    >
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-[#6D4AFF] via-[#D946EF] to-[#0EA5E9]"
                      />

                      {/* Kicker + Counter */}
                      <div className="flex items-center justify-between gap-2 text-xs pt-0.5">
                        <span className="inline-flex items-center gap-2 font-semibold tracking-wider text-[#6D4AFF] dark:text-[#B9A7FF] uppercase">
                          <DiceMark className="w-4 h-4 shrink-0" pips={2} colorful />
                          <span>{leadStory.category}</span>
                        </span>
                        <span className="text-[#777584] dark:text-[#A19DB2] tabular-nums">
                          {safeFeaturedIndex + 1} / {featuredCandidates.length}
                        </span>
                      </div>

                      {/* Headline + Summary */}
                      <div className="space-y-2">
                        <h3 className="text-lg sm:text-xl font-bold leading-snug text-[#22212A] dark:text-[#F4F3F8] group-hover:text-[#6D4AFF] dark:group-hover:text-[#B9A7FF] transition-colors line-clamp-2 [text-wrap:balance]">
                          {leadStory.title}
                        </h3>
                        <p className="text-xs sm:text-sm text-[#777584] dark:text-[#A19DB2] leading-relaxed line-clamp-3">
                          {leadStory.description}
                        </p>
                      </div>

                      {/* Publisher Row */}
                      <div className="flex items-center gap-3 pt-1">
                        <div className="w-10 h-10 rounded-xl bg-white dark:bg-[#221B3A] border border-[#E6E3EF] dark:border-[#342C54] p-1.5 flex items-center justify-center shrink-0">
                          <img
                            src={resolveOptimizedImageUrl('/assets/aistudio/PRIZEFORDICEBKnoBG_f582355f.png', 160)}
                            alt="PRIZE FOR DICE"
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-contain dark:invert"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#22212A] dark:text-[#F4F3F8]">
                            <span className="truncate">{leadStory.author || 'PRIZE FOR DICE'}</span>
                            <BadgeCheck className="w-4 h-4 text-[#6D4AFF] shrink-0" />
                          </div>
                          <p className="text-[11px] text-[#777584] dark:text-[#A19DB2] tabular-nums">
                            {leadStory.displayDate}
                          </p>
                        </div>
                      </div>

                      {/* Bottom Engagement Divider */}
                      <div className="pt-3 border-t border-[#E6E3EF]/80 dark:border-[#282438] flex items-center justify-between gap-3 text-xs text-[#777584] dark:text-[#A19DB2]">
                        <div className="flex items-center gap-4">
                          <button
                            type="button"
                            onClick={(e) => handleToggleLike(leadStory, e)}
                            aria-pressed={Boolean(likedIds[leadStory.id])}
                            className={`inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                              likedIds[leadStory.id]
                                ? 'text-rose-600 dark:text-rose-400 font-semibold'
                                : 'hover:text-[#22212A] dark:hover:text-[#F4F3F8]'
                            }`}
                          >
                            <Heart className={`w-4 h-4 ${likedIds[leadStory.id] ? 'fill-current' : ''}`} />
                            <span className="tabular-nums">{leadStory.likesCount ?? 0}</span>
                          </button>

                          <span className="inline-flex items-center gap-1.5 tabular-nums">
                            <Eye className="w-4 h-4" />
                            <span>{leadStory.viewsCount ?? 0}</span>
                          </span>
                        </div>

                        <div className="flex items-center gap-3">
                          <span className="tabular-nums">{leadStory.readTime}</span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSavedIds((prev) => ({
                                ...prev,
                                [leadStory.id]: !prev[leadStory.id],
                              }));
                            }}
                            aria-label={isEn ? 'Bookmark article' : 'บันทึกข่าว'}
                            className={`w-8 h-8 rounded-full border border-[#DFD6FF]/85 dark:border-[#392E63] inline-flex items-center justify-center transition-colors cursor-pointer ${
                              savedIds[leadStory.id]
                                ? 'bg-[#6D4AFF]/95 text-white'
                                : 'bg-[#EFEAFF] dark:bg-[#251D40] text-[#4930A8] dark:text-[#D5C9FF] hover:bg-[#E4DBFF]'
                            }`}
                          >
                            <Bookmark
                              className={`w-3.5 h-3.5 ${savedIds[leadStory.id] ? 'fill-current' : ''}`}
                            />
                          </button>
                        </div>
                      </div>
                    </motion.article>
                  </AnimatePresence>

                  {featuredCandidates.length > 1 && (
                    <div className="flex items-center gap-2.5 pl-2">
                      <button
                        type="button"
                        onClick={() =>
                          setFeaturedIndex(
                            (prev) => (prev - 1 + featuredCandidates.length) % featuredCandidates.length
                          )
                        }
                        aria-label={isEn ? 'Previous news' : 'ข่าวก่อนหน้า'}
                        className="w-10 h-10 rounded-full border border-[#DFD6FF]/85 dark:border-[#392E63] bg-[#EFEAFF] dark:bg-[#251D40] text-[#4930A8] dark:text-[#EFEAFF] hover:bg-[#E4DBFF] inline-flex items-center justify-center transition-colors cursor-pointer shadow-xs"
                      >
                        <ArrowLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setFeaturedIndex((prev) => (prev + 1) % featuredCandidates.length)
                        }
                        aria-label={isEn ? 'Next news' : 'ข่าวถัดไป'}
                        className="w-10 h-10 rounded-full border border-[#DFD6FF]/85 dark:border-[#392E63] bg-[#EFEAFF] dark:bg-[#251D40] text-[#4930A8] dark:text-[#EFEAFF] hover:bg-[#E4DBFF] inline-flex items-center justify-center transition-colors cursor-pointer shadow-xs"
                      >
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </motion.div>
            )}

            {/* Scannable List View (Default) OR Grid View */}
            {viewMode === 'list' ? (
              <div className="rounded-3xl border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#15131E] divide-y divide-[#E6E3EF] dark:divide-[#282438] overflow-hidden">
                {listStories.map((story, idx) => (
                  <motion.article
                    key={story.id}
                    initial={{ opacity: 0, y: 10 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.05 }}
                    transition={{ duration: 0.24, delay: Math.min(idx, 5) * 0.03 }}
                    onClick={() => onSelectArticle(story)}
                    className="group p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-5 cursor-pointer hover:bg-[#F8F5FF]/60 dark:hover:bg-[#1C182B] transition-colors"
                  >
                    {/* Date Badge Column */}
                    <div className="sm:w-32 shrink-0 flex sm:flex-col items-center sm:items-start gap-2 sm:gap-1">
                      <span className="text-sm font-bold text-[#6D4AFF] dark:text-[#B9A7FF] tabular-nums">
                        {story.displayDate}
                      </span>
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-[#F1ECFF] dark:bg-[#221B3A] text-[#4930A8] dark:text-[#D5C9FF]">
                        {story.category}
                      </span>
                    </div>

                    {/* Readable Title + 2-Line Excerpt */}
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <h3 className="text-base sm:text-lg font-bold leading-snug text-[#22212A] dark:text-[#F4F3F8] group-hover:text-[#6D4AFF] dark:group-hover:text-[#B9A7FF] transition-colors">
                        {story.title}
                      </h3>
                      <p className="text-sm text-[#777584] dark:text-[#A19DB2] leading-relaxed line-clamp-2">
                        {story.description}
                      </p>
                      <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-[#777584] dark:text-[#A19DB2]">
                        <button
                          type="button"
                          onClick={(e) => handleToggleLike(story, e)}
                          aria-pressed={Boolean(likedIds[story.id])}
                          className={`inline-flex items-center gap-1 transition-colors cursor-pointer ${
                            likedIds[story.id]
                              ? 'text-rose-600 dark:text-rose-400 font-semibold'
                              : 'hover:text-[#22212A] dark:hover:text-[#F4F3F8]'
                          }`}
                        >
                          <Heart className={`w-3.5 h-3.5 ${likedIds[story.id] ? 'fill-current' : ''}`} />
                          <span className="tabular-nums">{story.likesCount ?? 0}</span>
                        </button>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Eye className="w-3.5 h-3.5" />
                          <span>{story.viewsCount ?? 0}</span>
                        </span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {story.readTime}
                        </span>
                        <span className="hidden sm:inline">·</span>
                        <span className="hidden sm:inline">{story.tags.slice(0, 3).join(' · ')}</span>
                        {story.sourceUrl && isSafeHttpOrRelativeUrl(story.sourceUrl) && (
                          <a
                            href={story.sourceUrl}
                            target="_blank"
                            rel="noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 font-semibold text-[#6D4AFF] dark:text-[#B9A7FF] hover:underline"
                          >
                            <span>{story.sourceName || (isEn ? 'External Link' : 'ลิงก์เพิ่มเติม')}</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>

                    {/* Clean Thumbnail */}
                    <div className="flex items-center gap-4 shrink-0">
                      <div className="w-full sm:w-36 aspect-[16/10] rounded-xl overflow-hidden border border-[#E6E3EF] dark:border-[#282438]">
                        <MediaPlate
                          src={story.coverImage}
                          alt={story.title}
                          variant={story.editorialPlateVariant}
                          label={story.category}
                          className="w-full h-full"
                          imgClassName="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                        />
                      </div>
                      <ArrowUpRight className="hidden sm:block w-4 h-4 text-[#777584] group-hover:text-[#6D4AFF] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-[color,transform]" />
                    </div>
                  </motion.article>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {listStories.map((story, idx) => (
                  <motion.article
                    key={story.id}
                    initial={{ opacity: 0, y: 12 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.05 }}
                    transition={{ duration: 0.24, delay: Math.min(idx, 5) * 0.03 }}
                    onClick={() => onSelectArticle(story)}
                    className="group rounded-2xl border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#15131E] overflow-hidden flex flex-col cursor-pointer hover:border-[#6D4AFF]/60 transition-colors"
                  >
                    <div className="aspect-[16/10] w-full overflow-hidden">
                      <MediaPlate
                        src={story.coverImage}
                        alt={story.title}
                        variant={story.editorialPlateVariant}
                        label={story.category}
                        className="w-full h-full"
                        imgClassName="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    </div>
                    <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 text-xs text-[#777584] dark:text-[#A19DB2]">
                          <span className="font-semibold text-[#6D4AFF] dark:text-[#B9A7FF]">
                            {story.category}
                          </span>
                          <span>·</span>
                          <span className="tabular-nums">{story.displayDate}</span>
                        </div>
                        <h3 className="text-base font-bold leading-snug text-[#22212A] dark:text-[#F4F3F8] group-hover:text-[#6D4AFF] transition-colors line-clamp-2">
                          {story.title}
                        </h3>
                        <p className="text-xs sm:text-sm text-[#777584] dark:text-[#A19DB2] line-clamp-2 leading-relaxed">
                          {story.description}
                        </p>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-3 text-[#777584] dark:text-[#A19DB2]">
                          <button
                            type="button"
                            onClick={(e) => handleToggleLike(story, e)}
                            aria-pressed={Boolean(likedIds[story.id])}
                            className={`inline-flex items-center gap-1 transition-colors cursor-pointer ${
                              likedIds[story.id]
                                ? 'text-rose-600 dark:text-rose-400 font-semibold'
                                : 'hover:text-[#22212A] dark:hover:text-[#F4F3F8]'
                            }`}
                          >
                            <Heart className={`w-3.5 h-3.5 ${likedIds[story.id] ? 'fill-current' : ''}`} />
                            <span className="tabular-nums">{story.likesCount ?? 0}</span>
                          </button>
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Eye className="w-3.5 h-3.5" />
                            <span>{story.viewsCount ?? 0}</span>
                          </span>
                        </div>
                        <span className="inline-flex items-center gap-1 font-semibold text-[#6D4AFF] dark:text-[#B9A7FF]">
                          {isEn ? 'Read More' : 'อ่านข่าว'} <ArrowUpRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </div>
                  </motion.article>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Enhanced Reader Modal */}
      <ModalPortal isLocked={Boolean(selectedArticle)}>
        <AnimatePresence>
          {selectedArticle && (
            <motion.div
              key="news-reader-modal"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-[#22212A]/55 dark:bg-black/75 backdrop-blur-sm"
              onClick={() => onSelectArticle(null)}
              role="dialog"
              aria-modal="true"
              aria-label={selectedArticle.title}
            >
            <motion.div
              initial={{ opacity: 0, y: 14, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.98 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-3xl max-h-[88vh] overflow-y-auto rounded-3xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] shadow-2xl"
            >
              <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 bg-white/95 dark:bg-[#15131E]/95 backdrop-blur-md border-b border-[#E6E3EF] dark:border-[#282438]">
                <div className="flex items-center gap-2 text-xs text-[#777584] dark:text-[#A19DB2]">
                  <span className="font-semibold text-[#6D4AFF] dark:text-[#B9A7FF]">
                    {selectedArticle.category}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{selectedArticle.displayDate}</span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyArticleLink(selectedArticle)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#EFEAFF]/80 dark:bg-[#251D40]/80 border border-[#DFD6FF]/85 dark:border-[#392E63] text-xs font-semibold text-[#4930A8] dark:text-[#EFEAFF] hover:bg-[#E4DBFF] cursor-pointer"
                  >
                    {copiedLinkId === selectedArticle.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>{isEn ? 'Copied Link' : 'คัดลอกลิงก์แล้ว'}</span>
                      </>
                    ) : (
                      <>
                        <Link2 className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">{isEn ? 'Copy Link' : 'แชร์ลิงก์'}</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setLargeReaderText((prev) => !prev)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#EFEAFF]/80 dark:bg-[#251D40]/80 border border-[#DFD6FF]/85 dark:border-[#392E63] text-xs font-semibold text-[#4930A8] dark:text-[#EFEAFF] hover:bg-[#E4DBFF] cursor-pointer"
                  >
                    <Type className="w-3.5 h-3.5" />
                    <span>
                      {isEn
                        ? largeReaderText
                          ? 'Normal Text'
                          : 'Larger Text'
                        : largeReaderText
                          ? 'ตัวปกติ'
                          : 'ตัวใหญ่ขึ้น'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectArticle(null)}
                    aria-label={isEn ? 'Close article' : 'ปิดบทความ'}
                    className="w-9 h-9 rounded-full bg-[#EFEAFF]/75 dark:bg-[#251D40]/75 inline-flex items-center justify-center text-[#4930A8] dark:text-[#EFEAFF] hover:bg-[#E4DBFF] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="p-6 sm:p-8 space-y-6">
                <div className="space-y-2.5">
                  <h3 className="text-2xl sm:text-3xl font-bold leading-snug text-[#22212A] dark:text-[#F4F3F8] [text-wrap:balance]">
                    {selectedArticle.title}
                  </h3>
                  <p className="text-xs text-[#777584] dark:text-[#A19DB2]">
                    {isEn ? 'By' : 'ผู้เรียบเรียง:'} {selectedArticle.author} · {selectedArticle.readTime}
                  </p>
                </div>

                <div className="aspect-[16/9] rounded-2xl overflow-hidden">
                  <MediaPlate
                    src={selectedArticle.coverImage}
                    alt={selectedArticle.title}
                    variant={selectedArticle.editorialPlateVariant}
                    label={selectedArticle.category}
                    className="w-full h-full"
                  />
                </div>

                <div
                  className={`space-y-4 max-w-2xl leading-[1.9] text-[#22212A] dark:text-[#E6E3EF] ${
                    largeReaderText ? 'text-base sm:text-lg' : 'text-[15px]'
                  }`}
                >
                  {selectedArticle.content.map((paragraph, idx) => (
                    <p key={idx}>{paragraph}</p>
                  ))}
                </div>

                <div className="pt-5 border-t border-[#E6E3EF] dark:border-[#282438] flex flex-wrap items-center justify-between gap-4 text-xs">
                  <div className="flex flex-wrap items-center gap-3 text-[#777584] dark:text-[#A19DB2]">
                    <button
                      type="button"
                      onClick={(e) => handleToggleLike(selectedArticle, e)}
                      aria-pressed={Boolean(likedIds[selectedArticle.id])}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border transition-colors cursor-pointer ${
                        likedIds[selectedArticle.id]
                          ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 font-semibold'
                          : 'bg-[#EFEAFF]/75 dark:bg-[#231C3E]/75 border-[#DFD6FF]/80 dark:border-[#392E63] text-[#4930A8] dark:text-[#D5C9FF]'
                      }`}
                    >
                      <Heart
                        className={`w-3.5 h-3.5 ${likedIds[selectedArticle.id] ? 'fill-current' : ''}`}
                      />
                      <span className="tabular-nums">
                        {isEn ? 'Like' : 'ถูกใจ'} ({selectedArticle.likesCount ?? 0})
                      </span>
                    </button>
                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                      <Eye className="w-3.5 h-3.5" />
                      <span>
                        {selectedArticle.viewsCount ?? 0} {isEn ? 'reads' : 'ครั้งที่อ่าน'}
                      </span>
                    </span>
                    <span className="hidden sm:inline">·</span>
                    <span>
                      {isEn ? 'Tags:' : 'แท็ก:'} {selectedArticle.tags.join(' · ')}
                    </span>
                  </div>
                  {selectedArticle.sourceUrl && isSafeHttpOrRelativeUrl(selectedArticle.sourceUrl) && (
                    <a
                      href={selectedArticle.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 font-semibold text-[#6D4AFF] dark:text-[#B9A7FF] hover:underline"
                    >
                      <span>
                        {isEn ? 'Source' : 'แหล่งข้อมูล'} ({selectedArticle.sourceName || 'Official Source'})
                      </span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>

                {filteredNews.length > 1 && (
                  <div className="pt-4 border-t border-[#E6E3EF] dark:border-[#282438] flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => handleCycleModalArticle(-1)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#EFEAFF]/80 dark:bg-[#251D40]/80 border border-[#DFD6FF]/85 dark:border-[#392E63] text-xs font-semibold text-[#4930A8] dark:text-[#EFEAFF] hover:bg-[#E4DBFF] cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Previous Article' : 'ข่าวก่อนหน้า'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCycleModalArticle(1)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#EFEAFF]/80 dark:bg-[#251D40]/80 border border-[#DFD6FF]/85 dark:border-[#392E63] text-xs font-semibold text-[#4930A8] dark:text-[#EFEAFF] hover:bg-[#E4DBFF] cursor-pointer"
                    >
                      <span>{isEn ? 'Next Article' : 'ข่าวถัดไป'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
          )}
        </AnimatePresence>
      </ModalPortal>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 mt-6">
        <PageCustomBlocks pageKey="news" />
      </div>
    </section>
  );
}
