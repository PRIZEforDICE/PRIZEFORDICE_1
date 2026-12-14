import { motion } from 'motion/react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { PointerEvent, useEffect, useRef, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { HeroBannerItem } from '../types/cms';
import {
  resolveAppAssetUrl,
  resolveOptimizedImageSrcSet,
  resolveOptimizedImageUrl,
} from '../utils/assetUrl';
import { isSafeHttpOrRelativeUrl, isVideoMediaUrl } from './SmartMedia';

interface HeroBannerProps {
  banners: HeroBannerItem[];
  onNavigateInternal?: (path: string) => void;
}

const AUTO_SLIDE_INTERVAL_MS = 5500;

export function HeroBanner({ banners, onNavigateInternal }: HeroBannerProps) {
  const { isEn } = useLanguage();
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const pointerStartX = useRef<number | null>(null);
  const pointerStartY = useRef<number | null>(null);
  const activePointerId = useRef<number | null>(null);
  const didSwipe = useRef(false);
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});

  useEffect(() => {
    if (banners.length <= 1 || isPaused) return;
    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      setActiveIndex((prev) => (prev + 1) % banners.length);
    }, AUTO_SLIDE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [banners.length, isPaused]);

  const safeIndex = banners.length > 0 ? activeIndex % banners.length : 0;

  useEffect(() => {
    banners.forEach((banner, idx) => {
      const video = videoRefs.current[banner.id];
      if (!video) return;
      if (idx === safeIndex) {
        video.play().catch(() => {});
      } else {
        video.pause();
      }
    });
  }, [banners, safeIndex]);

  if (banners.length === 0) {
    return null;
  }

  const handlePrev = () => {
    setActiveIndex((prev) => (prev - 1 + banners.length) % banners.length);
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % banners.length);
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!e.isPrimary) {
      activePointerId.current = null;
      pointerStartX.current = null;
      pointerStartY.current = null;
      return;
    }
    activePointerId.current = e.pointerId;
    pointerStartX.current = e.clientX;
    pointerStartY.current = e.clientY;
    didSwipe.current = false;
  };

  const resetBannerPointer = () => {
    activePointerId.current = null;
    pointerStartX.current = null;
    pointerStartY.current = null;
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (
      activePointerId.current !== e.pointerId ||
      pointerStartX.current === null ||
      pointerStartY.current === null ||
      banners.length <= 1
    ) {
      resetBannerPointer();
      return;
    }
    const deltaX = e.clientX - pointerStartX.current;
    const deltaY = e.clientY - pointerStartY.current;
    resetBannerPointer();
    if (Math.abs(deltaX) > 48 && Math.abs(deltaX) > Math.abs(deltaY) * 1.2) {
      didSwipe.current = true;
      if (deltaX < 0) handleNext();
      else handlePrev();
    }
  };

  return (
    <section id="top" className="relative pt-[72px] sm:pt-28 pb-4 sm:pb-10">
      <motion.div
        initial={false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        className="max-w-7xl mx-auto px-3.5 sm:px-6 space-y-3 sm:space-y-3.5"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        onFocusCapture={() => setIsPaused(true)}
        onBlurCapture={() => setIsPaused(false)}
      >
        <h1 className="sr-only">
          PRIZE FOR DICE — รวมข่าวสาร ตารางงาน และข้อมูลวง DICE (SONRAY MUSIC) โดยแฟนคลับ
        </h1>

        {/* Ambient Layered Purple Halo Behind 16:9 Banner */}
        <div className="relative">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-3 sm:-inset-5 rounded-[2rem] opacity-65 dark:opacity-40"
            style={{
              background:
                'radial-gradient(ellipse at 50% 45%, rgba(109,74,255,0.28) 0%, rgba(185,167,255,0.18) 50%, transparent 78%)',
            }}
          />

          {/* Pure 16:9 Continuous Smooth Slide Track (Pre-mounted slides, GPU translate3d) */}
          <div
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
            onPointerCancel={resetBannerPointer}
            className="relative rounded-3xl overflow-hidden border border-[#E6E3EF] dark:border-[#342C54] bg-[#140F26] aspect-[16/9] shadow-[0_28px_70px_-18px_rgba(73,48,168,0.28)] dark:shadow-[0_32px_80px_-18px_rgba(0,0,0,0.75)] ring-1 ring-white/50 dark:ring-white/10 select-none touch-pan-y"
          >
            <motion.div
              animate={{ x: `-${safeIndex * 100}%` }}
              transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
              style={{ willChange: 'transform' }}
              className="flex w-full h-full"
            >
              {banners.map((banner, idx) => {
                const isExternal = banner.linkUrl.startsWith('http');
                const safeHref = isSafeHttpOrRelativeUrl(banner.linkUrl) ? banner.linkUrl : '/';
                const isVideo = isVideoMediaUrl(banner.image);
                const isCurrent = idx === safeIndex;
                const shouldAttachVideo = isCurrent;
                const directUrl = resolveAppAssetUrl(banner.image);
                const fastBannerUrl = resolveOptimizedImageUrl(banner.image, 1280);
                const bannerSrcSet = resolveOptimizedImageSrcSet(banner.image, 1280);

                return (
                  <a
                    key={banner.id}
                    href={safeHref}
                    target={isExternal ? '_blank' : undefined}
                    rel={isExternal ? 'noopener noreferrer' : undefined}
                    tabIndex={isCurrent ? 0 : -1}
                    aria-hidden={!isCurrent}
                    aria-label={banner.imageAlt}
                    onClick={(e) => {
                      if (didSwipe.current) {
                        e.preventDefault();
                        didSwipe.current = false;
                        return;
                      }
                      if (!isExternal && onNavigateInternal) {
                        e.preventDefault();
                        onNavigateInternal(safeHref);
                      }
                    }}
                    className="relative w-full h-full shrink-0 block group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#6D4AFF]"
                  >
                    {isVideo ? (
                      <video
                        ref={(el) => {
                          videoRefs.current[banner.id] = el;
                        }}
                        src={shouldAttachVideo ? directUrl : undefined}
                        aria-label={banner.imageAlt}
                        muted
                        autoPlay={isCurrent}
                        loop
                        playsInline
                        preload={isCurrent ? 'metadata' : 'none'}
                        className="w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.015]"
                      />
                    ) : (
                      <img
                        src={fastBannerUrl}
                        srcSet={bannerSrcSet}
                        sizes={bannerSrcSet ? '(max-width: 768px) 96vw, 1280px' : undefined}
                        alt={banner.imageAlt}
                        referrerPolicy="no-referrer"
                        loading={idx === 0 ? 'eager' : 'lazy'}
                        fetchPriority={idx === 0 ? 'high' : 'low'}
                        decoding="async"
                        draggable={false}
                        onError={(e) => {
                          const img = e.currentTarget;
                          if (img.dataset.fallbackApplied !== '1' && directUrl && img.src !== directUrl) {
                            img.dataset.fallbackApplied = '1';
                            img.removeAttribute('srcset');
                            img.src = directUrl;
                          }
                        }}
                        className="w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.015]"
                      />
                    )}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-[#6D4AFF]/10 via-transparent to-white/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                    />
                  </a>
                );
              })}
            </motion.div>
          </div>
        </div>

        {/* External Slide Controls with Auto-Slide Play/Pause */}
        {banners.length > 1 && (
          <div className="flex items-center justify-between gap-3">
            <span className="text-[11px] font-medium text-[#777584] dark:text-[#A19DB2] tabular-nums">
              {String(safeIndex + 1).padStart(2, '0')} / {String(banners.length).padStart(2, '0')}
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsPaused((p) => !p)}
                aria-label={
                  isEn
                    ? isPaused
                      ? 'Resume auto-slide'
                      : 'Pause auto-slide'
                    : isPaused
                      ? 'เล่นสไลด์อัตโนมัติ'
                      : 'หยุดสไลด์ชั่วคราว'
                }
                className="w-9 h-9 rounded-full border border-[#DFD6FF]/85 dark:border-[#392E63] bg-[#EFEAFF] dark:bg-[#251D40] text-[#4930A8] dark:text-[#EFEAFF] hover:bg-[#E4DBFF] inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={handlePrev}
                aria-label={isEn ? 'Previous banner' : 'แบนเนอร์ก่อนหน้า'}
                className="w-9 h-9 rounded-full border border-[#DFD6FF]/85 dark:border-[#392E63] bg-[#EFEAFF] dark:bg-[#251D40] text-[#4930A8] dark:text-[#EFEAFF] hover:bg-[#E4DBFF] inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="flex items-center gap-1.5 px-1">
                {banners.map((b, idx) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    aria-label={isEn ? `Select banner ${idx + 1}` : `เลือกแบนเนอร์ ${idx + 1}`}
                    className={`h-1.5 rounded-full transition-[width,background-color,box-shadow] duration-300 cursor-pointer ${
                      idx === safeIndex
                        ? 'w-7 bg-[#6D4AFF] shadow-[0_0_10px_rgba(109,74,255,0.6)]'
                        : 'w-1.5 bg-[#DFD6FF] dark:bg-[#322952] hover:bg-[#6D4AFF]/50'
                    }`}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={handleNext}
                aria-label={isEn ? 'Next banner' : 'แบนเนอร์ถัดไป'}
                className="w-9 h-9 rounded-full border border-[#DFD6FF]/85 dark:border-[#392E63] bg-[#EFEAFF] dark:bg-[#251D40] text-[#4930A8] dark:text-[#EFEAFF] hover:bg-[#E4DBFF] inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </section>
  );
}
