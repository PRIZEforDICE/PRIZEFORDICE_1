import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Bookmark,
  Eye,
  Film,
  Heart,
  Maximize2,
  Pause,
  Play,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { cmsStore } from '../services/cmsStore';
import { TodayUpdateItem } from '../types/cms';
import { DiceMark } from './DiceMark';
import { ModalPortal, useBodyScrollLock } from './ModalPortal';
import { PageCustomBlocks, usePageContent } from './PageCustomBlocks';
import {
  extractYouTubeVideoId,
  getYouTubeEmbedUrl,
  getYouTubeThumbnailUrl,
  isAnyVideoUrl,
  isSafeHttpOrRelativeUrl,
  isVideoMediaUrl,
} from './SmartMedia';
import {
  resolveAppAssetUrl,
  resolveOptimizedImageSrcSet,
  resolveOptimizedImageUrl,
} from '../utils/assetUrl';

interface TodayUpdateSectionProps {
  items: TodayUpdateItem[];
  websiteLogo?: string;
  onNavigate: (targetUrl: string) => void;
}

export function TodayUpdateSection({ items, websiteLogo, onNavigate }: TodayUpdateSectionProps) {
  const { isEn } = useLanguage();
  const [activeIndex, setActiveIndex] = useState(0);
  const [likedIds, setLikedIds] = useState<Record<string, boolean>>(() =>
    cmsStore.getLikedIds('today-update')
  );
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});
  const [isAutoPlaying, setIsAutoPlaying] = useState(true);
  const [isPausedByHover, setIsPausedByHover] = useState(false);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [isYouTubePlaying, setIsYouTubePlaying] = useState(false);
  const [canStreamVideo, setCanStreamVideo] = useState(false);
  const sectionRef = useRef<HTMLElement | null>(null);
  const pageContent = usePageContent('today-update', {
    eyebrow: 'TODAY UPDATE',
    heading: '',
    subtitle: '',
  });

  useBodyScrollLock(isLightboxOpen);

  useEffect(() => {
    if (canStreamVideo) return;
    let isPageLoaded = typeof document !== 'undefined' && document.readyState === 'complete';
    let isNearViewport = typeof IntersectionObserver === 'undefined';
    const maybeEnable = () => {
      if (isPageLoaded && isNearViewport) {
        setCanStreamVideo(true);
      }
    };
    const onLoad = () => {
      isPageLoaded = true;
      maybeEnable();
    };
    if (!isPageLoaded && typeof window !== 'undefined') {
      window.addEventListener('load', onLoad, { once: true });
    }
    let observer: IntersectionObserver | undefined;
    if (!isNearViewport && sectionRef.current) {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            isNearViewport = true;
            maybeEnable();
            observer?.disconnect();
          }
        },
        { rootMargin: '220px' }
      );
      observer.observe(sectionRef.current);
    }
    maybeEnable();
    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('load', onLoad);
      }
      observer?.disconnect();
    };
  }, [canStreamVideo]);

  const safeIndex = items.length > 0 ? activeIndex % items.length : 0;
  const currentSlideId = items[safeIndex]?.id;

  // Defer adjacent slide preloading until window.load finishes so initial hero LCP & tab completion take priority
  useEffect(() => {
    if (typeof Image === 'undefined' || items.length === 0) return;
    let timer: number | undefined;
    let loadHandler: (() => void) | undefined;

    const preloadAdjacent = () => {
      timer = window.setTimeout(() => {
        const targetW = typeof window !== 'undefined' && window.innerWidth < 768 ? 480 : 800;
        const indices = [
          (safeIndex + 1) % items.length,
          (safeIndex - 1 + items.length) % items.length,
        ];
        const seen = new Set<string>();
        indices.forEach((idx) => {
          const item = items[idx];
          if (!item || isAnyVideoUrl(item.image)) return;
          const url = resolveOptimizedImageUrl(item.image, targetW);
          if (url && !seen.has(url)) {
            seen.add(url);
            const preloader = new Image();
            preloader.decoding = 'async';
            preloader.src = url;
          }
        });
      }, 2000);
    };

    if (document.readyState === 'complete') {
      preloadAdjacent();
    } else {
      loadHandler = () => preloadAdjacent();
      window.addEventListener('load', loadHandler, { once: true });
    }

    return () => {
      if (loadHandler) window.removeEventListener('load', loadHandler);
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [items, safeIndex]);

  useEffect(() => {
    setIsMuted(true);
    setIsYouTubePlaying(false);
  }, [currentSlideId]);

  // Auto-advance TODAY UPDATE carousel cleanly; pauses when hovered, unmuted, playing inline video, or lightbox open
  useEffect(() => {
    if (
      !isAutoPlaying ||
      isPausedByHover ||
      isLightboxOpen ||
      isYouTubePlaying ||
      !isMuted ||
      items.length <= 1
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % items.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [isAutoPlaying, isPausedByHover, isLightboxOpen, isYouTubePlaying, isMuted, items.length]);

  useEffect(() => {
    if (!isLightboxOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsLightboxOpen(false);
      if (e.key === 'ArrowRight' && items.length > 1) {
        setActiveIndex((prev) => (prev + 1) % items.length);
      }
      if (e.key === 'ArrowLeft' && items.length > 1) {
        setActiveIndex((prev) => (prev - 1 + items.length) % items.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isLightboxOpen, items.length]);

  if (pageContent.isHidden || items.length === 0) return null;

  const current = items[safeIndex];
  const isLiked = Boolean(likedIds[current.id]);
  const isSaved = Boolean(savedIds[current.id]);

  const explicitVideo = (current.videoUrl || '').trim();
  const rawImage = (current.image || '').trim();
  const primaryVideo = explicitVideo || (isAnyVideoUrl(rawImage) ? rawImage : '');
  const youtubeId = extractYouTubeVideoId(primaryVideo);
  const isYouTube = Boolean(youtubeId);
  const isDirectVideo = Boolean(
    primaryVideo && !isYouTube && (isVideoMediaUrl(primaryVideo) || current.mediaType === 'video')
  );
  const isVideo = isYouTube || isDirectVideo;

  const posterSrc = rawImage && !isAnyVideoUrl(rawImage) ? resolveOptimizedImageUrl(rawImage, 800) : '';
  const mediaSrc = isVideo ? resolveAppAssetUrl(primaryVideo) : resolveOptimizedImageUrl(rawImage, 800);
  const stageImageSrcSet =
    !isYouTube && !isDirectVideo && rawImage ? resolveOptimizedImageSrcSet(rawImage, 800) : undefined;
  const directStageImageSrc = isYouTube
    ? (rawImage && !isAnyVideoUrl(rawImage) ? resolveAppAssetUrl(rawImage) : getYouTubeThumbnailUrl(primaryVideo) || '')
    : resolveAppAssetUrl(rawImage);
  const stageImageSrc = isYouTube
    ? posterSrc || getYouTubeThumbnailUrl(primaryVideo) || ''
    : mediaSrc;
  const stageYouTubeEmbedUrl = isYouTube
    ? getYouTubeEmbedUrl(primaryVideo, { autoplay: true, muted: false })
    : null;
  const lightboxYouTubeEmbedUrl = isYouTube
    ? getYouTubeEmbedUrl(primaryVideo, { autoplay: true, muted: false })
    : null;

  const logoSrc = resolveOptimizedImageUrl(
    websiteLogo || current.authorAvatar || '/assets/aistudio/PRIZEFORDICEBKnoBG_f582355f.png',
    160
  );

  const recordTodayViewOnce = (item: TodayUpdateItem) => {
    try {
      const key = `pfd_viewed_tu_${item.id}`;
      if (window.sessionStorage.getItem(key)) return;
      window.sessionStorage.setItem(key, '1');
    } catch {
      // Ignore sessionStorage restrictions
    }
    void cmsStore.recordEngagement({
      scope: 'today-update',
      id: item.id,
      action: 'view',
      baselineLikes: item.likesCount,
      baselineViews: item.viewsCount,
    });
  };

  const handleToggleLike = (item: TodayUpdateItem) => {
    const nextLiked = cmsStore.toggleLikedLocal('today-update', item.id);
    setLikedIds((prev) => ({ ...prev, [item.id]: nextLiked }));
    void cmsStore.recordEngagement({
      scope: 'today-update',
      id: item.id,
      action: nextLiked ? 'like' : 'unlike',
      baselineLikes: item.likesCount,
      baselineViews: item.viewsCount,
    });
  };

  const handleOpenLightbox = () => {
    recordTodayViewOnce(current);
    setIsLightboxOpen(true);
  };

  const safeTargetUrl = isSafeHttpOrRelativeUrl(current.linkUrl) ? current.linkUrl : '/';
  const isExternalLink = safeTargetUrl.startsWith('http');

  const handleOpenInternalLink = () => {
    recordTodayViewOnce(current);
    setIsLightboxOpen(false);
    if (!isExternalLink) {
      onNavigate(safeTargetUrl);
    }
  };

  return (
    <section
      ref={sectionRef}
      aria-label="TODAY UPDATE"
      onMouseEnter={() => setIsPausedByHover(true)}
      onMouseLeave={() => setIsPausedByHover(false)}
      className="relative py-5 sm:py-10 overflow-hidden"
    >
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 space-y-4 sm:space-y-6">
        {(pageContent.heading || pageContent.subtitle) && (
          <div className="space-y-1">
            <p className="text-[11px] sm:text-xs font-semibold tracking-wider text-[#6D4AFF] dark:text-[#B9A7FF]">
              {pageContent.eyebrow}
            </p>
            {pageContent.heading && (
              <h2 className="text-xl sm:text-2xl font-bold text-[#22212A] dark:text-[#F4F3F8]">
                {pageContent.heading}
              </h2>
            )}
            {pageContent.subtitle && (
              <p className="text-xs sm:text-sm text-[#777584] dark:text-[#A19DB2]">{pageContent.subtitle}</p>
            )}
          </div>
        )}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.05 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="relative grid grid-cols-1 lg:grid-cols-12 items-center gap-6 lg:gap-0"
        >
          {/* Soft ambient pastel purple glow behind left card */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-16 top-1/2 -translate-y-1/2 w-[420px] h-[360px] rounded-full opacity-75 dark:opacity-35"
            style={{
              background:
                'radial-gradient(circle, rgba(109,74,255,0.18) 0%, rgba(241,236,255,0.34) 50%, transparent 76%)',
            }}
          />

          {/* Right Featured Media Block — Locked aspect-ratio stage with GPU crossfade so slides NEVER jump or flicker */}
          <div className="lg:col-start-5 lg:col-span-8 lg:row-start-1 order-1 lg:order-2 flex justify-center lg:justify-end w-full">
            <div
              onClick={handleOpenLightbox}
              role="button"
              tabIndex={0}
              aria-label={
                isVideo
                  ? isEn
                    ? 'Click to watch full video'
                    : 'คลิกเพื่อขยายดูวิดีโอ'
                  : isEn
                    ? 'Click to enlarge image'
                    : 'คลิกเพื่อขยายรูปภาพ'
              }
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleOpenLightbox();
                }
              }}
              className="group relative w-full h-[210px] sm:h-[340px] md:h-[380px] lg:h-[430px] rounded-2xl sm:rounded-3xl overflow-hidden border border-[#E6E3EF] dark:border-[#342C54] bg-[#141122] shadow-[0_28px_64px_-18px_rgba(73,48,168,0.24)] dark:shadow-[0_28px_64px_-18px_rgba(0,0,0,0.7)] ring-1 ring-white/40 dark:ring-white/10 cursor-zoom-in [contain:layout_paint]"
            >
              {/* Subtle atmospheric radial gradient behind portrait/square assets without heavy blur recomposition */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'radial-gradient(circle at 50% 45%, rgba(109,74,255,0.24) 0%, rgba(20,17,34,0.85) 75%)',
                }}
              />

              <AnimatePresence initial={false} mode="sync">
                {isYouTube && isYouTubePlaying && !isLightboxOpen && stageYouTubeEmbedUrl ? (
                  <motion.div
                    key={`yt-stage-${current.id}`}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.24, ease: 'easeOut' }}
                    onClick={(e) => e.stopPropagation()}
                    className="absolute inset-0 z-20 bg-black"
                  >
                    <iframe
                      src={stageYouTubeEmbedUrl}
                      title={current.imageAlt || current.title}
                      allow="autoplay; encrypted-media; picture-in-picture"
                      allowFullScreen
                      className="w-full h-full border-0"
                    />
                  </motion.div>
                ) : mediaSrc ? (
                  isDirectVideo ? (
                    canStreamVideo ? (
                      <motion.video
                        key={current.id}
                        src={mediaSrc}
                        poster={posterSrc || undefined}
                        aria-label={current.imageAlt || current.title}
                        muted={isMuted}
                        autoPlay={!isLightboxOpen}
                        loop
                        playsInline
                        preload="metadata"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.28, ease: 'easeOut' }}
                        className="absolute inset-0 w-full h-full object-contain will-change-[opacity] [transform:translateZ(0)]"
                      />
                    ) : posterSrc ? (
                      <motion.img
                        key={`poster-${current.id}`}
                        src={posterSrc}
                        alt={current.imageAlt || current.title}
                        referrerPolicy="no-referrer"
                        decoding="async"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2, ease: 'easeOut' }}
                        className="absolute inset-0 w-full h-full object-contain"
                      />
                    ) : null
                  ) : stageImageSrc ? (
                    <motion.img
                      key={current.id}
                      src={stageImageSrc}
                      srcSet={stageImageSrcSet}
                      sizes={stageImageSrcSet ? '(max-width: 1024px) 94vw, 840px' : undefined}
                      alt={current.imageAlt || current.title}
                      referrerPolicy="no-referrer"
                      decoding="async"
                      onError={(e) => {
                        const el = e.currentTarget;
                        if (el.dataset.fb !== '1' && directStageImageSrc && el.src !== directStageImageSrc) {
                          el.dataset.fb = '1';
                          el.removeAttribute('srcset');
                          el.src = directStageImageSrc;
                        }
                      }}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.28, ease: 'easeOut' }}
                      className="absolute inset-0 w-full h-full object-contain group-hover:scale-[1.015] transition-transform duration-300 will-change-[opacity] [transform:translateZ(0)]"
                    />
                  ) : null
                ) : null}
              </AnimatePresence>

              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent opacity-60 z-10"
              />

              {isVideo && (
                <span className="pointer-events-none absolute top-3.5 left-3.5 z-20 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/72 text-white text-[11px] font-semibold border border-white/15">
                  <Film className="w-3.5 h-3.5 text-[#B9A7FF]" />
                  <span>{isEn ? 'VIDEO CLIP' : 'คลิปวิดีโอ'}</span>
                </span>
              )}

              {isYouTube && !isYouTubePlaying && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    recordTodayViewOnce(current);
                    setIsYouTubePlaying(true);
                  }}
                  aria-label={isEn ? 'Play video clip' : 'เล่นคลิปวิดีโอ'}
                  className="absolute inset-0 m-auto z-20 w-16 h-16 rounded-full bg-[#6D4AFF]/92 hover:bg-[#5B35F0] text-white shadow-[0_14px_32px_rgba(109,74,255,0.55)] inline-flex items-center justify-center transition-transform hover:scale-105 cursor-pointer"
                >
                  <Play className="w-7 h-7 fill-current ml-0.5" />
                </button>
              )}

              {isYouTube && isYouTubePlaying && !isLightboxOpen && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsYouTubePlaying(false);
                  }}
                  aria-label={isEn ? 'Stop video' : 'หยุดวิดีโอ'}
                  className="absolute top-3.5 right-3.5 z-30 w-8 h-8 rounded-full bg-black/75 hover:bg-black/90 text-white inline-flex items-center justify-center border border-white/20 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}

              {isDirectVideo && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsMuted((prev) => !prev);
                  }}
                  aria-label={
                    isMuted
                      ? isEn
                        ? 'Unmute video'
                        : 'เปิดเสียงวิดีโอ'
                      : isEn
                        ? 'Mute video'
                        : 'ปิดเสียงวิดีโอ'
                  }
                  className="absolute bottom-3.5 left-3.5 z-20 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/72 hover:bg-[#6D4AFF] text-white text-[11px] font-semibold border border-white/15 transition-colors cursor-pointer"
                >
                  {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  <span>{isMuted ? (isEn ? 'Muted' : 'ปิดเสียง') : isEn ? 'Sound On' : 'เปิดเสียง'}</span>
                </button>
              )}

              <span className="pointer-events-none absolute bottom-3.5 right-3.5 z-20 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/72 text-white text-[11px] font-medium opacity-0 group-hover:opacity-100 transition-opacity">
                <Maximize2 className="w-3 h-3" />
                <span>
                  {isVideo
                    ? isEn
                      ? 'Watch Full Video'
                      : 'กดขยายดูวิดีโอ'
                    : isEn
                      ? 'Expand'
                      : 'กดขยายดูภาพ'}
                </span>
              </span>
            </div>
          </div>

          {/* Left Overlapping Card — Fixed minimum height prevents vertical bounce across slides */}
          <div className="lg:col-start-1 lg:col-end-6 lg:row-start-1 relative z-10 order-2 lg:order-1 space-y-5 -mt-10 mx-2 sm:mx-6 lg:mx-0 lg:mt-0">
            <div className="relative overflow-hidden rounded-3xl bg-white/96 dark:bg-[#191529]/96 border border-white/80 dark:border-[#3A315E] shadow-[0_28px_68px_-14px_rgba(109,74,255,0.22)] dark:shadow-[0_28px_68px_-14px_rgba(0,0,0,0.72)] p-5 sm:p-7 min-h-[268px] sm:min-h-[296px] flex flex-col justify-between">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-[#6D4AFF] via-[#D946EF] to-[#0EA5E9]"
              />

              <AnimatePresence initial={false} mode="wait">
                <motion.div
                  key={current.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                  className="space-y-4 sm:space-y-5 flex-1 flex flex-col justify-between"
                >
                  {/* Header Kicker */}
                  <div className="flex items-center justify-between gap-2 text-xs pt-0.5">
                    <span className="inline-flex items-center gap-2 font-semibold tracking-wider text-[#6D4AFF] dark:text-[#B9A7FF]">
                      <DiceMark className="w-4 h-4 shrink-0" pips={1} colorful />
                      <span>{current.tags.join(' · ')}</span>
                    </span>
                    <span className="text-[#777584] dark:text-[#A19DB2] tabular-nums">
                      {safeIndex + 1} / {items.length}
                    </span>
                  </div>

                  {/* Headline + Summary */}
                  {isExternalLink ? (
                    <a
                      href={safeTargetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => recordTodayViewOnce(current)}
                      className="block space-y-2 cursor-pointer group"
                    >
                      <h2 className="text-lg sm:text-xl font-bold leading-snug text-[#22212A] dark:text-[#F4F3F8] group-hover:text-[#6D4AFF] dark:group-hover:text-[#B9A7FF] transition-colors line-clamp-2 [text-wrap:balance]">
                        {current.title}
                      </h2>
                      <p className="text-xs sm:text-sm text-[#777584] dark:text-[#A19DB2] leading-relaxed line-clamp-3">
                        {current.summary}
                      </p>
                    </a>
                  ) : (
                    <div
                      onClick={handleOpenInternalLink}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleOpenInternalLink();
                        }
                      }}
                      className="space-y-2 cursor-pointer group"
                    >
                      <h2 className="text-lg sm:text-xl font-bold leading-snug text-[#22212A] dark:text-[#F4F3F8] group-hover:text-[#6D4AFF] dark:group-hover:text-[#B9A7FF] transition-colors line-clamp-2 [text-wrap:balance]">
                        {current.title}
                      </h2>
                      <p className="text-xs sm:text-sm text-[#777584] dark:text-[#A19DB2] leading-relaxed line-clamp-3">
                        {current.summary}
                      </p>
                    </div>
                  )}

                  {/* Author Row with PRIZE FOR DICE Logo */}
                  <div className="flex items-center gap-3 pt-1">
                    <div className="w-10 h-10 rounded-xl bg-white dark:bg-[#221B3A] border border-[#E6E3EF] dark:border-[#342C54] p-1 flex items-center justify-center shrink-0 overflow-hidden">
                      {logoSrc.includes('PRIZEFORDICEBKnoBG') || logoSrc.includes('PRIZEFORDICEWTnoBG') ? (
                        <>
                          <img
                            src={resolveOptimizedImageUrl('/assets/aistudio/PRIZEFORDICEBKnoBG_f582355f.png', 160)}
                            alt="PRIZE FOR DICE"
                            className="block dark:hidden w-full h-full object-contain scale-[1.28]"
                          />
                          <img
                            src={resolveOptimizedImageUrl('/assets/aistudio/PRIZEFORDICEWTnoBG_29681887.png', 160)}
                            alt="PRIZE FOR DICE"
                            className="hidden dark:block w-full h-full object-contain scale-[1.28]"
                          />
                        </>
                      ) : (
                        <img
                          src={logoSrc}
                          alt="PRIZE FOR DICE"
                          className="w-full h-full object-contain dark:invert"
                        />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#22212A] dark:text-[#F4F3F8]">
                        <span className="truncate">{current.authorName || 'PRIZE FOR DICE'}</span>
                        <BadgeCheck className="w-4 h-4 text-[#6D4AFF] shrink-0" />
                      </div>
                      <p className="text-[11px] text-[#777584] dark:text-[#A19DB2] tabular-nums">
                        {current.publishedDate}
                      </p>
                    </div>
                  </div>

                  {/* Interactive Footer Bar (Persisted Likes & Reads) */}
                  <div className="pt-3 border-t border-[#E6E3EF]/80 dark:border-[#282438] flex items-center justify-between gap-3 text-xs text-[#777584] dark:text-[#A19DB2]">
                    <div className="flex items-center gap-4">
                      <button
                        type="button"
                        onClick={() => handleToggleLike(current)}
                        aria-pressed={isLiked}
                        className={`inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                          isLiked
                            ? 'text-rose-600 dark:text-rose-400 font-semibold'
                            : 'hover:text-[#22212A] dark:hover:text-[#F4F3F8]'
                        }`}
                      >
                        <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
                        <span className="tabular-nums">{current.likesCount}</span>
                      </button>

                      <span
                        title={isEn ? 'Reads / Views' : 'ยอดอ่าน'}
                        className="inline-flex items-center gap-1.5 tabular-nums"
                      >
                        <Eye className="w-4 h-4" />
                        <span>{current.viewsCount}</span>
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="tabular-nums">{current.readTime}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setSavedIds((prev) => ({ ...prev, [current.id]: !prev[current.id] }))
                        }
                        aria-label={isEn ? 'Bookmark update' : 'บันทึกอัปเดต'}
                        className={`w-8 h-8 rounded-full border border-[#DFD6FF]/85 dark:border-[#392E63] inline-flex items-center justify-center transition-colors cursor-pointer ${
                          isSaved
                            ? 'bg-[#6D4AFF]/95 text-white'
                            : 'bg-[#EFEAFF] dark:bg-[#251D40] text-[#4930A8] dark:text-[#D5C9FF] hover:bg-[#E4DBFF]'
                        }`}
                      >
                        <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
                      </button>
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Prev / Next Arrow Buttons + Auto-play Toggle */}
            {items.length > 1 && (
              <div className="flex items-center gap-2.5 pl-2">
                <button
                  type="button"
                  onClick={() =>
                    setActiveIndex((prev) => (prev - 1 + items.length) % items.length)
                  }
                  aria-label={isEn ? 'Previous update' : 'อัปเดตก่อนหน้า'}
                  className="w-10 h-10 rounded-full border border-[#DFD6FF]/85 dark:border-[#392E63] bg-[#EFEAFF] dark:bg-[#251D40] text-[#4930A8] dark:text-[#EFEAFF] hover:bg-[#E4DBFF] inline-flex items-center justify-center transition-colors cursor-pointer shadow-xs"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveIndex((prev) => (prev + 1) % items.length)}
                  aria-label={isEn ? 'Next update' : 'อัปเดตถัดไป'}
                  className="w-10 h-10 rounded-full border border-[#DFD6FF]/85 dark:border-[#392E63] bg-[#EFEAFF] dark:bg-[#251D40] text-[#4930A8] dark:text-[#EFEAFF] hover:bg-[#E4DBFF] inline-flex items-center justify-center transition-colors cursor-pointer shadow-xs"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsAutoPlaying((prev) => !prev)}
                  aria-label={isAutoPlaying ? 'หยุดเลื่อนอัตโนมัติ' : 'เล่นเลื่อนอัตโนมัติ'}
                  className="h-10 px-4 rounded-full border border-[#DFD6FF]/85 dark:border-[#392E63] bg-[#EFEAFF] dark:bg-[#251D40] text-[#4930A8] dark:text-[#EFEAFF] hover:bg-[#E4DBFF] inline-flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer shadow-xs"
                >
                  {isAutoPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{isAutoPlaying ? (isEn ? 'Auto' : 'อัตโนมัติ') : (isEn ? 'Paused' : 'หยุดอยู่')}</span>
                </button>
              </div>
            )}
          </div>
        </motion.div>
      </div>

      {/* Pure Enlarged Media Overlay — Above Header/Footer with Scroll Lock */}
      <ModalPortal isLocked={isLightboxOpen}>
        <AnimatePresence>
          {isLightboxOpen && (
            <motion.div
              key="today-update-lightbox"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => setIsLightboxOpen(false)}
              role="dialog"
              aria-modal="true"
              aria-label={current.imageAlt || current.title}
              className="fixed inset-0 z-[120] flex items-center justify-center p-4 sm:p-8 bg-black/92"
            >
              <button
                type="button"
                onClick={() => setIsLightboxOpen(false)}
                aria-label={isVideo ? (isEn ? 'Close video' : 'ปิดวิดีโอ') : isEn ? 'Close image' : 'ปิดรูปภาพ'}
                className="fixed top-4 right-4 z-10 w-10 h-10 rounded-full bg-black/50 hover:bg-black/80 text-white inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                onClick={(e) => e.stopPropagation()}
                className="relative max-w-[92vw] max-h-[90vh] flex items-center justify-center"
              >
                {isYouTube && lightboxYouTubeEmbedUrl ? (
                  <div className="w-[90vw] max-w-5xl aspect-video rounded-xl overflow-hidden bg-black shadow-2xl border border-white/15">
                    <iframe
                      key={`yt-lb-${current.id}`}
                      src={lightboxYouTubeEmbedUrl}
                      title={current.imageAlt || current.title}
                      allow="autoplay; encrypted-media; picture-in-picture"
                      allowFullScreen
                      className="w-full h-full border-0"
                    />
                  </div>
                ) : mediaSrc ? (
                  isDirectVideo ? (
                    <video
                      key={`lb-${current.id}-${mediaSrc}`}
                      src={mediaSrc}
                      poster={posterSrc || undefined}
                      aria-label={current.imageAlt || current.title}
                      autoPlay
                      loop
                      playsInline
                      controls
                      preload="auto"
                      className="max-h-[88vh] max-w-[90vw] w-auto h-auto rounded-lg object-contain"
                    />
                  ) : (
                    <img
                      src={mediaSrc}
                      alt={current.imageAlt || current.title}
                      referrerPolicy="no-referrer"
                      className="max-h-[88vh] max-w-[90vw] w-auto h-auto rounded-lg object-contain"
                    />
                  )
                ) : null}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </ModalPortal>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 mt-6">
        <PageCustomBlocks pageKey="today-update" onNavigate={onNavigate} />
      </div>
    </section>
  );
}
