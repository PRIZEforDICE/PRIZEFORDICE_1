import {
  ArrowLeft,
  Compass,
  Dices,
  Minus,
  Music,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  VolumeX,
  X,
} from 'lucide-react';
import { Component, type ErrorInfo, type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { useMemberAuth } from '../../context/MemberAuthContext';
import {
  fetchGalaxyMessages,
  getCachedGalaxyMessages,
  saveMyGalaxyStarId,
  subscribeGalaxyStream,
} from '../../services/galaxyApi';
import type { GalaxyMessageStar } from '../../types/galaxy';
import { galaxyAudio } from './galaxyAudio';
import { GalaxyCanvas, type GalaxyLaunchRequest } from './GalaxyCanvas';
import { GalaxyComposeModal } from './GalaxyComposeModal';
import { GalaxyMessageModal } from './GalaxyMessageModal';
import { GalaxySearchModal } from './GalaxySearchModal';

interface LittleGalaxyPageProps {
  onNavigateHome: () => void;
}

class GalaxyCanvasErrorBoundary extends Component<
  { isEn: boolean; onRetry: () => void; children: ReactNode },
  { hasError: boolean }
> {
  constructor(props: { isEn: boolean; onRetry: () => void; children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Galaxy canvas error boundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#04020D] text-[#F8F6FF] px-6 text-center gap-3 z-10">
          <p className="text-sm text-[#DDD6FE]/85">
            {this.props.isEn
              ? 'The starfield paused briefly. Tap below to restore the view.'
              : 'ท้องฟ้าจำลองสะดุดเล็กน้อย กดปุ่มด้านล่างเพื่อโหลดมุมมองใหม่อีกครั้งนะคะ'}
          </p>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false });
              this.props.onRetry();
            }}
            className="px-4 py-2 rounded-full bg-[#6D4AFF]/80 hover:bg-[#7E5FFF] text-xs font-medium text-white cursor-pointer"
          >
            {this.props.isEn ? 'Reload Starfield' : 'โหลดกาแล็กซีใหม่'}
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export function LittleGalaxyPage({ onNavigateHome }: LittleGalaxyPageProps) {
  const { memberUser, memberToken } = useMemberAuth();
  const { lang, setLang, isEn } = useLanguage();

  const [initialGalaxyCache] = useState(() => getCachedGalaxyMessages());
  const [stars, setStars] = useState<GalaxyMessageStar[]>(
    () => initialGalaxyCache?.stars ?? []
  );
  const [totalCount, setTotalCount] = useState(() => initialGalaxyCache?.totalCount ?? 0);
  const [hasMore, setHasMore] = useState(() => initialGalaxyCache?.hasMore ?? false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const starsLengthRef = useRef(0);
  starsLengthRef.current = stars.length;
  const knownStarIdsRef = useRef<Set<string>>(
    new Set((initialGalaxyCache?.stars ?? []).map((s) => s.id))
  );
  const locallyCreatedIdsRef = useRef<Set<string>>(new Set());
  const insertedViaSearchRef = useRef<Set<string>>(new Set());
  const hasLoadedOnceRef = useRef(Boolean(initialGalaxyCache?.stars?.length));
  const lastSyncAtRef = useRef(0);

  const [hasStartedJourney, setHasStartedJourney] = useState(false);
  const [selectedStar, setSelectedStar] = useState<GalaxyMessageStar | null>(null);
  const [followingStar, setFollowingStar] = useState<GalaxyMessageStar | null>(null);
  const [highlightedStarId, setHighlightedStarId] = useState<string | null>(null);
  const [isComposeOpen, setIsComposeOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isExitConfirmOpen, setIsExitConfirmOpen] = useState(false);
  const [isExiting, setIsExiting] = useState(false);

  const [soundEnabled, setSoundEnabled] = useState(false);
  const userMutedRef = useRef(false);

  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  );

  const [launchRequest, setLaunchRequest] = useState<GalaxyLaunchRequest | null>(null);
  const [remoteArrivalRequest, setRemoteArrivalRequest] = useState<GalaxyLaunchRequest | null>(null);
  const [entrySeqNonce, setEntrySeqNonce] = useState(0);
  const [resetViewNonce, setResetViewNonce] = useState(0);
  const [zoomTarget, setZoomTarget] = useState<number | null>(null);
  const [liveZoom, setLiveZoom] = useState(0.42);
  const [yawDeg, setYawDeg] = useState(330);

  const openDelayTimerRef = useRef<number | null>(null);
  const exitTimerRef = useRef<number | null>(null);

  const clearOpenTimer = useCallback(() => {
    if (openDelayTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(openDelayTimerRef.current);
      openDelayTimerRef.current = null;
    }
  }, []);

  const ensureStarInScene = useCallback((star: GalaxyMessageStar) => {
    if (knownStarIdsRef.current.has(star.id)) return;
    knownStarIdsRef.current.add(star.id);
    insertedViaSearchRef.current.add(star.id);
    setLoadError(false);
    setStars((prev) => {
      if (prev.some((s) => s.id === star.id)) return prev;
      return [...prev, star];
    });
  }, []);

  const upsertStar = useCallback(
    (newStar: GalaxyMessageStar, options?: { fromRemote?: boolean }) => {
      if (knownStarIdsRef.current.has(newStar.id)) return;
      knownStarIdsRef.current.add(newStar.id);
      setLoadError(false);
      setStars((prev) => {
        if (prev.some((s) => s.id === newStar.id)) return prev;
        return [newStar, ...prev];
      });
      setTotalCount((c) => c + 1);

      if (options?.fromRemote && !locallyCreatedIdsRef.current.has(newStar.id)) {
        setRemoteArrivalRequest({ star: newStar, nonce: Date.now() });
      }
    },
    []
  );

  const loadStars = useCallback(async (limit = 150, options?: { detectNew?: boolean }) => {
    try {
      lastSyncAtRef.current = Date.now();
      const data = await fetchGalaxyMessages({ limit, offset: 0 });
      const prevKnown = knownStarIdsRef.current;
      const newlyArrived =
        options?.detectNew && hasLoadedOnceRef.current
          ? data.stars.filter(
              (s) => !prevKnown.has(s.id) && !locallyCreatedIdsRef.current.has(s.id)
            )
          : [];

      hasLoadedOnceRef.current = true;
      setLoadError(false);
      const oldestIncomingIso = data.stars[data.stars.length - 1]?.createdAt || '';
      for (const s of data.stars) {
        insertedViaSearchRef.current.delete(s.id);
      }
      setStars((prev) => {
        if (!data.hasMore || prev.length <= data.stars.length) {
          knownStarIdsRef.current = new Set(data.stars.map((s) => s.id));
          return data.stars;
        }
        const incomingIds = new Set(data.stars.map((s) => s.id));
        const extraOlder = prev.filter(
          (s) => !incomingIds.has(s.id) && (!oldestIncomingIso || s.createdAt <= oldestIncomingIso)
        );
        const merged = [...data.stars, ...extraOlder];
        knownStarIdsRef.current = new Set(merged.map((s) => s.id));
        return merged;
      });
      setTotalCount(data.totalCount);
      setHasMore(data.hasMore);
      setSelectedStar((prev) => {
        if (!prev) return null;
        if (data.stars.some((s) => s.id === prev.id)) return prev;
        if (data.hasMore && oldestIncomingIso && prev.createdAt <= oldestIncomingIso) return prev;
        return null;
      });
      setFollowingStar((prev) => {
        if (!prev) return null;
        if (data.stars.some((s) => s.id === prev.id)) return prev;
        if (data.hasMore && oldestIncomingIso && prev.createdAt <= oldestIncomingIso) return prev;
        return null;
      });
      setHighlightedStarId((prev) => {
        if (!prev) return null;
        if (data.stars.some((s) => s.id === prev)) return prev;
        if (data.hasMore) return prev;
        return null;
      });

      if (newlyArrived.length > 0 && newlyArrived.length <= 4) {
        setRemoteArrivalRequest({ star: newlyArrived[0], nonce: Date.now() });
      }
    } catch {
      if (starsLengthRef.current === 0) {
        setLoadError(true);
      }
      // Keep visible stars intact if transient error occurs
    }
  }, []);

  useEffect(() => {
    void loadStars(150);
  }, [loadStars]);

  useEffect(() => {
    let isSseConnected = false;
    const triggerBackgroundSync = (forceCheck = false) => {
      if (document.visibilityState === 'hidden') return;
      if (!forceCheck && isSseConnected) return;
      const now = Date.now();
      if (now - lastSyncAtRef.current < 12_000) return;
      void loadStars(Math.max(150, starsLengthRef.current), { detectNew: true });
    };

    const unsubscribe = subscribeGalaxyStream(
      (evt) => {
        if (evt.type === 'star_created' && evt.star) {
          upsertStar(evt.star, { fromRemote: true });
          return;
        }
        void loadStars(Math.max(150, starsLengthRef.current), { detectNew: true });
      },
      (connected) => {
        isSseConnected = connected;
      }
    );

    const intervalId = window.setInterval(() => triggerBackgroundSync(false), 30_000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        triggerBackgroundSync(!isSseConnected);
      }
    };
    const onOnline = () => triggerBackgroundSync(true);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('online', onOnline);

    return () => {
      unsubscribe();
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('online', onOnline);
    };
  }, [loadStars, upsertStar]);

  useEffect(() => {
    let cancelled = false;

    const tryPlayMusic = async () => {
      if (cancelled || userMutedRef.current || galaxyAudio.isActive()) return true;
      const ok = await galaxyAudio.start();
      if (!cancelled && ok) {
        setSoundEnabled(true);
      }
      return ok;
    };

    const onFirstGesture = () => {
      if (userMutedRef.current) {
        removeGestureListeners();
        return;
      }
      void tryPlayMusic().then((ok) => {
        if (ok) removeGestureListeners();
      });
    };

    const removeGestureListeners = () => {
      window.removeEventListener('pointerdown', onFirstGesture);
      window.removeEventListener('touchstart', onFirstGesture);
      window.removeEventListener('keydown', onFirstGesture);
    };

    void tryPlayMusic().then((ok) => {
      if (!ok && !cancelled) {
        window.addEventListener('pointerdown', onFirstGesture, { passive: true });
        window.addEventListener('touchstart', onFirstGesture, { passive: true });
        window.addEventListener('keydown', onFirstGesture, { passive: true });
      }
    });

    return () => {
      cancelled = true;
      removeGestureListeners();
      clearOpenTimer();
      if (exitTimerRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(exitTimerRef.current);
      }
      galaxyAudio.stop();
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !isTyping)) {
        e.preventDefault();
        setIsComposeOpen(false);
        setIsExitConfirmOpen(false);
        setIsSearchOpen(true);
        return;
      }

      if (e.key !== 'Escape') return;
      if (isExitConfirmOpen) setIsExitConfirmOpen(false);
      else if (isSearchOpen) setIsSearchOpen(false);
      else if (isComposeOpen) setIsComposeOpen(false);
      else if (selectedStar) {
        clearOpenTimer();
        setSelectedStar(null);
      } else if (followingStar || highlightedStarId) {
        clearOpenTimer();
        setFollowingStar(null);
        setHighlightedStarId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isComposeOpen,
    isSearchOpen,
    isExitConfirmOpen,
    selectedStar,
    followingStar,
    highlightedStarId,
    clearOpenTimer,
  ]);

  const handleStartJourney = () => {
    setHasStartedJourney(true);
    setEntrySeqNonce((n) => n + 1);
    setZoomTarget(0.56);
    if (!userMutedRef.current && !soundEnabled) {
      void galaxyAudio.start().then((ok) => {
        if (ok) setSoundEnabled(true);
      });
    }
  };

  const handleConfirmExit = () => {
    if (isExiting) return;
    setIsExitConfirmOpen(false);
    setSelectedStar(null);
    setFollowingStar(null);
    setIsComposeOpen(false);
    setHighlightedStarId(null);
    setIsExiting(true);
    setZoomTarget(0.32);
    galaxyAudio.stop();

    const waitMs = reducedMotion ? 80 : 560;
    exitTimerRef.current = window.setTimeout(() => {
      onNavigateHome();
    }, waitMs);
  };

  const handleToggleSound = () => {
    if (soundEnabled) {
      userMutedRef.current = true;
      galaxyAudio.stop();
      setSoundEnabled(false);
    } else {
      userMutedRef.current = false;
      void galaxyAudio.start().then((ok) => {
        setSoundEnabled(ok);
      });
    }
  };

  const handleZoomStep = (delta: number) => {
    const scaleFactor =
      (delta < 0 && liveZoom <= 0.24) || (delta > 0 && liveZoom < 0.2) ? 0.35 : 1;
    const step = delta * scaleFactor;
    const nextZoom = Math.max(0.06, Math.min(1.65, Number((liveZoom + step).toFixed(2))));
    setZoomTarget(nextZoom);
  };

  const handleSelectStar = useCallback(
    (star: GalaxyMessageStar) => {
      clearOpenTimer();
      setHighlightedStarId(star.id);
      setFollowingStar(star);

      if (reducedMotion) {
        setSelectedStar(star);
        return;
      }

      openDelayTimerRef.current = window.setTimeout(() => {
        setSelectedStar(star);
      }, 120);
    },
    [clearOpenTimer, reducedMotion]
  );

  const handleCloseStarModal = () => {
    clearOpenTimer();
    setSelectedStar(null);
    // Keep camera following the star even after closing the modal until user clicks Stop Following
  };

  const handleJumpToStar = useCallback(
    (star: GalaxyMessageStar) => {
      clearOpenTimer();
      setIsSearchOpen(false);
      setSelectedStar(null);
      if (!hasStartedJourney) {
        setHasStartedJourney(true);
        if (!userMutedRef.current && !soundEnabled) {
          void galaxyAudio.start().then((ok) => {
            if (ok) setSoundEnabled(true);
          });
        }
      }
      ensureStarInScene(star);
      setHighlightedStarId(star.id);
      setFollowingStar(star);
      setRemoteArrivalRequest({ star, nonce: Date.now() });
    },
    [clearOpenTimer, ensureStarInScene, hasStartedJourney, soundEnabled]
  );

  const handleStopFollowing = useCallback(() => {
    clearOpenTimer();
    setFollowingStar(null);
    setHighlightedStarId(null);
    setZoomTarget(0.56);
  }, [clearOpenTimer]);

  const handleLoadMoreStars = async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const loadOffset = Math.max(0, stars.length - insertedViaSearchRef.current.size);
      const data = await fetchGalaxyMessages({ limit: 150, offset: loadOffset });
      for (const s of data.stars) {
        knownStarIdsRef.current.add(s.id);
        insertedViaSearchRef.current.delete(s.id);
      }
      setStars((prev) => {
        const seen = new Set(prev.map((s) => s.id));
        const merged = [...prev];
        for (const s of data.stars) {
          if (!seen.has(s.id)) {
            seen.add(s.id);
            merged.push(s);
          }
        }
        return merged;
      });
      setTotalCount(data.totalCount);
      setHasMore(data.hasMore);
    } catch {
      // Keep current stars visible on transient load-more failure
    } finally {
      setLoadingMore(false);
    }
  };

  const activeStarId = followingStar?.id ?? selectedStar?.id ?? highlightedStarId;

  return (
    <div
      className={`relative w-screen h-[100dvh] overflow-hidden bg-[#04020D] text-[#F8F6FF] select-none transition-[transform,opacity] duration-450 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        isExiting
          ? 'opacity-0 scale-[1.03] pointer-events-none'
          : 'galaxy-page-enter opacity-100 scale-100'
      }`}
    >
      {/* Fullscreen 360-Degree Wide Galaxy Canvas */}
      <GalaxyCanvasErrorBoundary isEn={isEn} onRetry={() => void loadStars(150)}>
        <GalaxyCanvas
          stars={stars}
          activeStarId={activeStarId}
          launchRequest={launchRequest}
          remoteArrivalRequest={remoteArrivalRequest}
          entrySeqNonce={entrySeqNonce}
          resetViewNonce={resetViewNonce}
          zoomTarget={zoomTarget}
          highlightedStarId={highlightedStarId}
          reducedMotion={reducedMotion}
          onCameraZoomReport={setLiveZoom}
          onOrientationReport={setYawDeg}
          onSelectStar={handleSelectStar}
        />
      </GalaxyCanvasErrorBoundary>

      {/* Top-Left Standalone "Back to Home" Button (triggers confirmation + smooth exit transition) */}
      <div className="fixed top-[max(1rem,env(safe-area-inset-top))] left-[max(0.75rem,env(safe-area-inset-left))] sm:top-5 sm:left-5 z-30">
        <button
          type="button"
          onClick={() => setIsExitConfirmOpen(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-white/12 bg-[#0D0721]/80 hover:bg-[#190F3B]/92 text-xs text-[#EDE9FE]/85 hover:text-white transition-all hover:-translate-y-0.5 active:scale-95 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{isEn ? 'Back Home' : 'กลับหน้าหลัก'}</span>
        </button>
      </div>

      {/* Top-Right Delicate Controls (Search + Music + Motion + TH/EN Language Switch) */}
      <div className="fixed top-[max(1rem,env(safe-area-inset-top))] right-[max(0.75rem,env(safe-area-inset-right))] sm:top-5 sm:right-5 z-30 flex items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={() => setIsSearchOpen(true)}
          aria-label={isEn ? 'Find a star by name' : 'ค้นหาดาวจากชื่อ'}
          title={isEn ? 'Find a star (/)' : 'ค้นหาดาว (/)'}
          className="h-8 px-2.5 sm:px-3 rounded-full border border-white/12 bg-[#0D0721]/80 hover:bg-[#190F3B]/92 inline-flex items-center gap-1.5 text-[11px] font-medium text-[#EDE9FE]/85 hover:text-white transition-all hover:-translate-y-0.5 active:scale-95 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Search className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{isEn ? 'Find Star' : 'ค้นหาดาว'}</span>
        </button>

        <button
          type="button"
          onClick={() => setLang(lang === 'th' ? 'en' : 'th')}
          aria-label={isEn ? 'Switch to Thai language' : 'เปลี่ยนเป็นภาษาอังกฤษ'}
          title={isEn ? 'Switch language (TH / EN)' : 'เปลี่ยนภาษา (TH / EN)'}
          className="h-8 px-2.5 rounded-full border border-white/12 bg-[#0D0721]/80 hover:bg-[#190F3B]/92 inline-flex items-center gap-1 text-[11px] font-medium tracking-wide text-[#EDE9FE]/85 hover:text-white transition-all hover:-translate-y-0.5 active:scale-95 cursor-pointer"
        >
          <span className={!isEn ? 'text-white' : 'text-[#C4B5FD]/50'}>TH</span>
          <span className="text-white/25">/</span>
          <span className={isEn ? 'text-white' : 'text-[#C4B5FD]/50'}>EN</span>
        </button>

        <button
          type="button"
          onClick={handleToggleSound}
          aria-label={
            soundEnabled
              ? isEn
                ? 'Mute SEASON'
                : 'ปิดเพลง SEASON'
              : isEn
                ? 'Play SEASON — DICE'
                : 'เปิดเพลง SEASON — DICE'
          }
          title={
            soundEnabled
              ? isEn
                ? 'Mute SEASON'
                : 'ปิดเพลง SEASON'
              : isEn
                ? 'Play SEASON — DICE'
                : 'เปิดเพลง SEASON — DICE'
          }
          className={`h-8 px-2.5 sm:px-3 rounded-full border inline-flex items-center gap-1.5 text-[11px] transition-all hover:-translate-y-0.5 active:scale-95 cursor-pointer ${
            soundEnabled
              ? 'border-[#C4B5FD]/40 bg-[#4C31BA]/85 text-[#F8F6FF]'
              : 'border-white/12 bg-[#0D0721]/80 text-[#DDD6FE]/75 hover:text-white'
          }`}
        >
          {soundEnabled ? <Music className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
          <span className="hidden sm:inline whitespace-nowrap">
            {soundEnabled ? 'SEASON · DICE' : isEn ? 'Play Music' : 'เปิดเพลง'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setReducedMotion((v) => !v)}
          aria-label={
            reducedMotion
              ? isEn
                ? 'Enable orbital motion'
                : 'เปิดการเคลื่อนไหววงโคจร'
              : isEn
                ? 'Reduce motion'
                : 'ลดการเคลื่อนไหว'
          }
          title={
            reducedMotion
              ? isEn
                ? 'Enable orbital motion'
                : 'เปิดการเคลื่อนไหววงโคจร'
              : isEn
                ? 'Reduce motion'
                : 'ลดการเคลื่อนไหว'
          }
          className={`w-8 h-8 rounded-full border flex items-center justify-center transition-all hover:-translate-y-0.5 active:scale-95 cursor-pointer ${
            reducedMotion
              ? 'border-[#C4B5FD]/45 bg-[#4C31BA]/85 text-white'
              : 'border-white/12 bg-[#0D0721]/80 text-[#DDD6FE]/75 hover:text-white'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Welcome Intro Overlay */}
      <div
        className={`fixed inset-0 z-20 flex items-center justify-center px-5 sm:px-6 text-center transition-all duration-700 ${
          hasStartedJourney
            ? 'opacity-0 pointer-events-none scale-105'
            : 'opacity-100 bg-[#050311]/10'
        }`}
      >
        <div className="galaxy-welcome-rise max-w-md space-y-4">
          <div className="relative inline-flex items-center justify-center mx-auto">
            <div className="galaxy-soft-float relative inline-flex items-center justify-center w-11 h-11 rounded-2xl border border-[#DDD6FE]/35 bg-gradient-to-br from-[#6D4AFF]/35 to-[#2D1A66]/55 text-[#F8F6FF] shadow-[0_0_24px_rgba(167,139,250,0.35)]">
              <Dices className="w-5 h-5" />
            </div>
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="absolute -top-2 -right-2.5 w-4 h-4 text-[#FDE68A] animate-pulse"
              fill="currentColor"
            >
              <path d="M12 2L14.2 9.8L22 12L14.2 14.2L12 22L9.8 14.2L2 12L9.8 9.8L12 2Z" />
            </svg>
          </div>

          <p className="text-[10px] tracking-[0.26em] uppercase text-[#C4B5FD]/72">
            A Little Galaxy for DICE
          </p>

          <h1 className="text-lg sm:text-xl md:text-2xl font-medium leading-[1.75] text-[#F8F6FF]/95">
            {isEn ? (
              <>
                In a universe this vast,
                <br />
                how wonderful that our paths have crossed.
              </>
            ) : (
              <>
                ในจักรวาลที่กว้างใหญ่ขนาดนี้
                <br />
                ดีใจจังที่เราได้มาเจอกัน
              </>
            )}
          </h1>

          <p className="text-xs sm:text-[13px] text-[#DDD6FE]/75 leading-relaxed">
            {isEn
              ? 'Wander through the orbits and discover the stories hidden inside this little galaxy.'
              : 'ลองออกเดินทางไปค้นหาสิ่งที่ซ่อนอยู่ในกาแล็กซีนี้ดูสิ'}
          </p>

          <div className="pt-2">
            <button
              type="button"
              onClick={handleStartJourney}
              className="px-6 py-2.5 rounded-full bg-[#6D4AFF]/65 hover:bg-[#7B5BFF]/85 border border-[#DDD6FE]/30 text-xs sm:text-[13px] font-medium text-white shadow-[0_0_28px_rgba(109,74,255,0.38)] transition-all hover:-translate-y-0.5 hover:scale-[1.03] active:scale-95 cursor-pointer"
            >
              {isEn ? 'Begin Journey' : 'เริ่มออกเดินทาง'}
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Gentle Exploration Controls */}
      {hasStartedJourney && (
        <>
          <div className="fixed bottom-[calc(4.3rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-20 pointer-events-none flex items-center gap-2 text-[11px] text-[#C4B5FD]/50 whitespace-nowrap">
            <Compass className="w-3 h-3 opacity-75" />
            <span className="tabular-nums">
              {isEn ? `Explore 360° (${yawDeg}°)` : `หมุนดูได้ 360° (${yawDeg}°)`}
            </span>
            {totalCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {isEn ? `${totalCount} stars` : `${totalCount} ดวงดาว`}
                </span>
              </>
            )}
          </div>

          <div className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] sm:bottom-5 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-2 w-auto max-w-[calc(100vw-2rem)] pointer-events-none">
            {loadError && stars.length === 0 && (
              <button
                type="button"
                onClick={() => void loadStars(150)}
                className="pointer-events-auto px-3.5 py-1 rounded-full border border-rose-300/35 bg-[#1B0D2E]/90 text-[11px] text-rose-100 hover:text-white cursor-pointer"
              >
                {isEn ? 'Unable to load stars — Tap to retry' : 'โหลดดวงดาวยังไม่สำเร็จ กดเพื่อลองใหม่'}
              </button>
            )}

            {hasMore && (
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => void handleLoadMoreStars()}
                className="pointer-events-auto px-3 py-1 rounded-full border border-white/12 bg-[#0D0721]/82 text-[11px] text-[#DDD6FE]/85 hover:text-white disabled:opacity-60 cursor-pointer"
              >
                {loadingMore
                  ? isEn
                    ? 'Loading stars...'
                    : 'กำลังโหลดดวงดาว...'
                  : isEn
                    ? `Load more stars (${stars.length}/${totalCount})`
                    : `โหลดดาวเพิ่มเติม (${stars.length}/${totalCount})`}
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsComposeOpen(true)}
              className="group pointer-events-auto inline-flex items-center justify-center gap-2 px-4 py-2 rounded-full border border-[#C4B5FD]/28 bg-[#140B30]/88 hover:bg-[#5E3DF0]/90 text-xs sm:text-[13px] font-normal text-[#F8F6FF]/95 hover:text-white shadow-[0_0_24px_rgba(109,74,255,0.24)] transition-all hover:-translate-y-0.5 hover:scale-[1.02] active:scale-95 cursor-pointer text-center"
            >
              <Dices className="w-3.5 h-3.5 text-[#DDD6FE]/85 shrink-0 transition-transform duration-300 group-hover:rotate-12" />
              <span>
                {isEn
                  ? 'Would you like to leave a message for DICE?'
                  : 'พี่ไพรซ์คนนี้อยากจะบอกอะไรกับน้องไดซ์ไหมคะ?'}
              </span>
            </button>
          </div>

          {/* Cross-device Zoom & Return-to-Center Controls */}
          <div className="fixed bottom-[calc(5.2rem+env(safe-area-inset-bottom))] right-[max(0.65rem,env(safe-area-inset-right))] sm:bottom-5 sm:right-5 z-30 flex flex-col sm:flex-row items-center gap-0.5 rounded-full border border-white/12 bg-[#0D0721]/80 p-0.5 text-[#DDD6FE]/80">
            <button
              type="button"
              onClick={() => handleZoomStep(-0.14)}
              aria-label={isEn ? 'Zoom out wide view' : 'ซูมออกดูมุมกว้าง'}
              title={isEn ? 'Zoom out wide view' : 'ซูมออกดูมุมกว้าง'}
              className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <Minus className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => {
                clearOpenTimer();
                setSelectedStar(null);
                setFollowingStar(null);
                setHighlightedStarId(null);
                setZoomTarget(0.56);
                setResetViewNonce((n) => n + 1);
              }}
              aria-label={isEn ? 'Return to center orbit view' : 'กลับมากึ่งกลางวงโคจร'}
              title={isEn ? 'Return to center orbit view' : 'กลับมากึ่งกลางวงโคจร 360°'}
              className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => handleZoomStep(0.14)}
              aria-label={isEn ? 'Zoom in' : 'ซูมเข้า'}
              title={isEn ? 'Zoom in' : 'ซูมเข้า'}
              className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>
        </>
      )}

      {/* Persistent Follow-Mode Bar (stays visible until user clicks Stop Following) */}
      {followingStar && (
        <div className="fixed top-[max(3.6rem,calc(env(safe-area-inset-top)+2.7rem))] sm:top-5 left-1/2 -translate-x-1/2 z-30 max-w-[calc(100vw-1.5rem)] flex items-center gap-1.5 rounded-full border border-[#C4B5FD]/35 bg-[#140B30]/92 pl-3 pr-1.5 py-1 text-xs text-[#F8F6FF] shadow-[0_8px_28px_rgba(6,3,20,0.65)]">
          <button
            type="button"
            onClick={() => setSelectedStar(followingStar)}
            className="inline-flex items-center gap-1.5 min-w-0 max-w-[140px] sm:max-w-[210px] text-left cursor-pointer hover:text-white"
            title={isEn ? 'Open message on this star' : 'เปิดอ่านข้อความบนดาวดวงนี้'}
          >
            <Compass className="w-3.5 h-3.5 text-[#C4B5FD] shrink-0 animate-[spin_8s_linear_infinite]" />
            <span className="truncate text-[11px] sm:text-xs font-medium text-[#EDE9FE]">
              {isEn ? `Following · ${followingStar.senderName}` : `กำลังตาม · ${followingStar.senderName}`}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setSelectedStar(followingStar)}
            className="inline-flex items-center px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-medium text-[#F8F6FF] transition-colors active:scale-95 cursor-pointer shrink-0 whitespace-nowrap"
          >
            {isEn ? 'Read' : 'อ่านข้อความ'}
          </button>
          <button
            type="button"
            onClick={handleStopFollowing}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#6D4AFF]/75 hover:bg-[#7E5FFF] text-[11px] font-medium text-white transition-colors active:scale-95 cursor-pointer shrink-0 whitespace-nowrap"
          >
            <X className="w-3 h-3" />
            <span>{isEn ? 'Stop' : 'หยุดตาม'}</span>
          </button>
        </div>
      )}

      {/* Search & My Stars Modal */}
      {isSearchOpen && (
        <GalaxySearchModal
          loadedStars={stars}
          totalCount={totalCount}
          hasMoreOnServer={hasMore}
          memberToken={memberToken}
          onSelectStar={handleJumpToStar}
          onOpenCompose={() => {
            setIsSearchOpen(false);
            setIsComposeOpen(true);
          }}
          onClose={() => setIsSearchOpen(false)}
        />
      )}

      {/* Translucent Fan Message Reader Modal */}
      {selectedStar && (
        <GalaxyMessageModal
          star={selectedStar}
          onClose={handleCloseStarModal}
        />
      )}

      {/* Compose & Launch Dice Star Modal */}
      {isComposeOpen && (
        <GalaxyComposeModal
          defaultSenderName={memberUser?.displayName || ''}
          memberToken={memberToken}
          onClose={() => setIsComposeOpen(false)}
          onStarCreated={(newStar) => {
            saveMyGalaxyStarId(newStar.id);
            locallyCreatedIdsRef.current.add(newStar.id);
            upsertStar(newStar);
          }}
          onStarLaunched={(newStar) => {
            setIsComposeOpen(false);
            saveMyGalaxyStarId(newStar.id);
            locallyCreatedIdsRef.current.add(newStar.id);
            upsertStar(newStar);
            setFollowingStar(null);
            setHighlightedStarId(null);
            setLaunchRequest({ star: newStar, nonce: Date.now() });
          }}
        />
      )}

      {/* Exit Confirmation Dialog with Gentle Exit Animation */}
      {isExitConfirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#050311]/55 transition-opacity duration-200"
          onClick={() => setIsExitConfirmOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="galaxy-compose-unfold relative w-full max-w-[380px] rounded-3xl border border-[#C4B5FD]/25 bg-[#120A2A]/95 px-6 py-6 text-center text-[#F8F6FF] shadow-[0_20px_70px_rgba(6,3,20,0.75),0_0_48px_rgba(109,74,255,0.22)] space-y-4"
          >
            <button
              type="button"
              onClick={() => setIsExitConfirmOpen(false)}
              aria-label={isEn ? 'Cancel exit' : 'ปิดหน้าต่างยืนยัน'}
              className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full border border-white/10 bg-white/[0.04] hover:bg-white/[0.14] flex items-center justify-center text-[#DDD6FE]/80 hover:text-white transition-all cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>

            <div className="mx-auto w-11 h-11 rounded-2xl border border-[#DDD6FE]/35 bg-gradient-to-br from-[#6D4AFF]/45 to-[#2D1A66]/65 flex items-center justify-center text-[#F8F6FF]">
              <Dices className="w-5 h-5" />
            </div>

            <div className="space-y-1.5">
              <h2 className="text-base font-semibold text-[#F8F6FF]">
                {isEn ? 'Leave the galaxy and go back home?' : 'ต้องการออกจากกาแล็กซีใช่ไหมคะ?'}
              </h2>
              <p className="text-xs text-[#DDD6FE]/75 leading-relaxed">
                {isEn
                  ? 'Every star and message will remain glowing here whenever you return.'
                  : 'ดวงดาวและข้อความทุกดวงจะยังคงส่องสว่างรออยู่ตรงนี้เสมอ'}
              </p>
            </div>

            <div className="flex items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setIsExitConfirmOpen(false)}
                className="px-4 py-2 rounded-full border border-white/15 bg-white/[0.05] hover:bg-white/[0.12] text-xs font-medium text-[#EDE9FE] transition-colors cursor-pointer"
              >
                {isEn ? 'Stay a little longer' : 'อยู่ต่ออีกนิด'}
              </button>
              <button
                type="button"
                onClick={handleConfirmExit}
                className="px-5 py-2 rounded-full bg-[#6D4AFF]/85 hover:bg-[#7E5FFF] border border-[#C4B5FD]/30 text-xs font-semibold text-white shadow-[0_0_24px_rgba(109,74,255,0.42)] transition-all hover:-translate-y-0.5 active:scale-95 cursor-pointer"
              >
                {isEn ? 'Return Home' : 'ออกจากกาแล็กซี'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
