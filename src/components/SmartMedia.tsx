import { CSSProperties, useEffect, useRef, useState } from 'react';
import {
  resolveAppAssetUrl,
  resolveOptimizedImageSrcSet,
  resolveOptimizedImageUrl,
} from '../utils/assetUrl';

export function isVideoMediaUrl(src?: string): boolean {
  if (!src) return false;
  const cleaned = src.trim().toLowerCase();
  if (cleaned.startsWith('data:video/')) return true;
  const withoutQuery = cleaned.split('?')[0].split('#')[0];
  return (
    withoutQuery.endsWith('.mp4') ||
    withoutQuery.endsWith('.webm') ||
    withoutQuery.endsWith('.mov') ||
    withoutQuery.endsWith('.m4v') ||
    withoutQuery.endsWith('.ogv')
  );
}

export function extractYouTubeVideoId(src?: string): string | null {
  if (!src) return null;
  const trimmed = src.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    if (host === 'youtu.be') {
      const id = parsed.pathname.split('/').filter(Boolean)[0] || '';
      return /^[a-zA-Z0-9_-]{6,20}$/.test(id) ? id : null;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      if (parsed.pathname === '/watch') {
        const v = parsed.searchParams.get('v') || '';
        return /^[a-zA-Z0-9_-]{6,20}$/.test(v) ? v : null;
      }
      const match = parsed.pathname.match(/^\/(?:embed|shorts|live)\/([a-zA-Z0-9_-]{6,20})/);
      if (match?.[1]) return match[1];
    }
  } catch {
    return null;
  }
  return null;
}

export function getYouTubeThumbnailUrl(src?: string): string | null {
  const id = extractYouTubeVideoId(src);
  return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : null;
}

export function getYouTubeEmbedUrl(
  src?: string,
  options?: { autoplay?: boolean; muted?: boolean }
): string | null {
  const id = extractYouTubeVideoId(src);
  if (!id) return null;
  const params = new URLSearchParams({
    rel: '0',
    playsinline: '1',
    autoplay: options?.autoplay ? '1' : '0',
    mute: options?.muted ? '1' : '0',
  });
  return `https://www.youtube.com/embed/${id}?${params.toString()}`;
}

export function isAnyVideoUrl(src?: string): boolean {
  return isVideoMediaUrl(src) || Boolean(extractYouTubeVideoId(src));
}

export function isSafeHttpOrRelativeUrl(url?: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/') || trimmed.startsWith('mailto:')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

interface SmartMediaProps {
  src: string;
  alt: string;
  className?: string;
  style?: CSSProperties;
  loading?: 'lazy' | 'eager';
  fetchPriority?: 'high' | 'low' | 'auto';
  optWidth?: number;
  sizes?: string;
  poster?: string;
  autoPlayVideo?: boolean;
  onError?: () => void;
}

function SmartVideo({
  src,
  alt,
  className,
  style,
  loading = 'lazy',
  poster,
  autoPlayVideo = true,
  onError,
}: {
  src: string;
  alt: string;
  className: string;
  style?: CSSProperties;
  loading?: 'lazy' | 'eager';
  poster?: string;
  autoPlayVideo?: boolean;
  onError?: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [shouldAttachSrc, setShouldAttachSrc] = useState(
    loading === 'eager' || typeof IntersectionObserver === 'undefined'
  );

  useEffect(() => {
    if (loading === 'eager' || typeof IntersectionObserver === 'undefined') {
      setShouldAttachSrc(true);
      return;
    }
    const el = videoRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setShouldAttachSrc(true);
          observer.disconnect();
        }
      },
      { rootMargin: '360px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [src, loading]);

  useEffect(() => {
    if (!autoPlayVideo || !shouldAttachSrc) return;
    const el = videoRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        if (entry.isIntersecting) {
          void el.play().catch(() => {});
        } else if (!el.paused) {
          el.pause();
        }
      },
      { threshold: 0.08 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [src, autoPlayVideo, shouldAttachSrc]);

  const effectiveVideoSrc = shouldAttachSrc
    ? !autoPlayVideo && !src.includes('#') && !src.startsWith('data:') && !src.startsWith('blob:')
      ? `${src}#t=0.001`
      : src
    : undefined;

  return (
    <video
      ref={videoRef}
      src={effectiveVideoSrc}
      poster={poster}
      aria-label={alt}
      muted
      autoPlay={autoPlayVideo && shouldAttachSrc}
      loop={autoPlayVideo}
      playsInline
      preload={shouldAttachSrc ? 'metadata' : 'none'}
      onError={onError}
      style={style}
      className={className}
    />
  );
}

export function SmartMedia({
  src,
  alt,
  className = 'w-full h-full object-cover',
  style,
  loading = 'lazy',
  fetchPriority = 'auto',
  optWidth = 800,
  sizes,
  poster,
  autoPlayVideo = true,
  onError,
}: SmartMediaProps) {
  const directSrc = resolveAppAssetUrl(src);
  const ytThumb = directSrc ? getYouTubeThumbnailUrl(directSrc) : null;
  const isVid = directSrc ? isVideoMediaUrl(directSrc) : false;
  const optimizedSrc = !ytThumb && !isVid ? resolveOptimizedImageUrl(src, optWidth) : directSrc;
  const optimizedSrcSet =
    !ytThumb && !isVid ? resolveOptimizedImageSrcSet(src, optWidth) : undefined;

  const [useDirectFallback, setUseDirectFallback] = useState(false);
  const [isBroken, setIsBroken] = useState(false);

  useEffect(() => {
    setUseDirectFallback(false);
    setIsBroken(false);
  }, [src, optWidth]);

  if (!directSrc) {
    return <div aria-hidden="true" style={style} className={className} />;
  }

  if (ytThumb) {
    return (
      <img
        src={ytThumb}
        alt={alt}
        referrerPolicy="no-referrer"
        loading={loading}
        fetchPriority={fetchPriority}
        decoding="async"
        onError={onError}
        style={style}
        className={className}
      />
    );
  }

  if (isVid) {
    return (
      <SmartVideo
        src={directSrc}
        alt={alt}
        loading={loading}
        poster={poster ? resolveOptimizedImageUrl(poster, optWidth) : undefined}
        autoPlayVideo={autoPlayVideo}
        onError={onError}
        style={style}
        className={className}
      />
    );
  }

  if (isBroken) {
    return (
      <div
        role="img"
        aria-label={alt}
        style={style}
        className={`${className} bg-[#EAE5FA] dark:bg-[#1E1933] flex items-center justify-center min-h-[160px] p-4 text-center text-xs font-medium text-[#6C6782] dark:text-[#9D97B8]`}
      >
        <span className="line-clamp-2">{alt || 'DICE Media'}</span>
      </div>
    );
  }

  const activeImgSrc = useDirectFallback ? directSrc : optimizedSrc;
  const activeSrcSet = useDirectFallback ? undefined : optimizedSrcSet;

  return (
    <img
      src={activeImgSrc}
      srcSet={activeSrcSet}
      sizes={activeSrcSet ? sizes || `(max-width: 640px) 92vw, ${optWidth}px` : undefined}
      alt={alt}
      referrerPolicy="no-referrer"
      loading={loading}
      fetchPriority={fetchPriority}
      decoding="async"
      onError={() => {
        if (!useDirectFallback && optimizedSrc !== directSrc) {
          setUseDirectFallback(true);
        } else {
          setIsBroken(true);
          onError?.();
        }
      }}
      style={style}
      className={className}
    />
  );
}
