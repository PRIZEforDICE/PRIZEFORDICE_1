import { Compass, Dices, Loader2, Plus, Search, Sparkles, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import {
  fetchMyGalaxyStars,
  getMyGalaxyStarIds,
  searchGalaxyMessages,
} from '../../services/galaxyApi';
import type { GalaxyMessageStar } from '../../types/galaxy';

interface GalaxySearchModalProps {
  loadedStars: GalaxyMessageStar[];
  totalCount: number;
  hasMoreOnServer: boolean;
  memberToken?: string | null;
  onSelectStar: (star: GalaxyMessageStar) => void;
  onOpenCompose?: () => void;
  onClose: () => void;
}

type GalaxySearchTab = 'search' | 'my-stars';

function formatStarDate(iso: string, isEn: boolean): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString(isEn ? 'en-US' : 'th-TH', {
      day: 'numeric',
      month: 'short',
      year: '2-digit',
    });
  } catch {
    return '';
  }
}

export function GalaxySearchModal({
  loadedStars,
  totalCount,
  hasMoreOnServer,
  memberToken,
  onSelectStar,
  onOpenCompose,
  onClose,
}: GalaxySearchModalProps) {
  const { isEn } = useLanguage();
  const [activeTab, setActiveTab] = useState<GalaxySearchTab>('search');
  const [query, setQuery] = useState('');
  const [serverResults, setServerResults] = useState<GalaxyMessageStar[] | null>(null);
  const [serverTotal, setServerTotal] = useState<number | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState(false);

  const [myStars, setMyStars] = useState<GalaxyMessageStar[]>(() => {
    const idSet = new Set(getMyGalaxyStarIds());
    return loadedStars.filter((s) => idSet.has(s.id));
  });
  const [myStarsLoading, setMyStarsLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (activeTab === 'search') {
      const id = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 60);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, [activeTab]);

  useEffect(() => {
    let active = true;
    const localIds = getMyGalaxyStarIds();
    if (localIds.length === 0 && !memberToken) {
      setMyStars([]);
      setMyStarsLoading(false);
      return undefined;
    }

    setMyStarsLoading(true);
    void fetchMyGalaxyStars(memberToken, loadedStars)
      .then((res) => {
        if (!active) return;
        setMyStars(res.stars);
      })
      .finally(() => {
        if (active) setMyStarsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [memberToken, loadedStars]);

  const trimmedQuery = query.trim();

  const localMatches = useMemo(() => {
    if (!trimmedQuery) {
      return loadedStars.slice(0, 8);
    }
    const q = trimmedQuery.toLowerCase();
    return loadedStars
      .filter((s) => s.senderName.toLowerCase().includes(q))
      .slice(0, 40);
  }, [loadedStars, trimmedQuery]);

  useEffect(() => {
    if (activeTab !== 'search') return undefined;
    if (!trimmedQuery) {
      setServerResults(null);
      setServerTotal(null);
      setSearching(false);
      setSearchError(false);
      return;
    }

    if (!hasMoreOnServer && loadedStars.length >= totalCount) {
      setServerResults(null);
      setServerTotal(null);
      setSearching(false);
      setSearchError(false);
      return;
    }

    const controller = new AbortController();
    setSearching(true);
    setSearchError(false);

    const timer = window.setTimeout(() => {
      void searchGalaxyMessages(trimmedQuery, {
        limit: 40,
        signal: controller.signal,
      })
        .then((res) => {
          if (controller.signal.aborted) return;
          setServerResults(res.stars);
          setServerTotal(res.totalCount);
          setSearching(false);
        })
        .catch((err) => {
          if (controller.signal.aborted) return;
          if (err instanceof Error && err.name === 'AbortError') return;
          setSearching(false);
          setSearchError(true);
        });
    }, 200);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [activeTab, trimmedQuery, hasMoreOnServer, loadedStars.length, totalCount]);

  const displayedResults = useMemo(() => {
    if (!trimmedQuery) return localMatches;
    if (!serverResults) return localMatches;
    const seen = new Set(serverResults.map((s) => s.id));
    const merged = [...serverResults];
    for (const s of localMatches) {
      if (!seen.has(s.id)) {
        seen.add(s.id);
        merged.push(s);
      }
    }
    return merged.slice(0, 40);
  }, [trimmedQuery, localMatches, serverResults]);

  const effectiveTotalMatches = trimmedQuery
    ? serverTotal !== null
      ? Math.max(serverTotal, displayedResults.length)
      : displayedResults.length
    : totalCount || loadedStars.length;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 sm:p-6 bg-[#050311]/55 transition-opacity duration-200"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isEn ? 'Find a star in Little Galaxy' : 'ค้นหาดวงดาวใน Little Galaxy'}
        onClick={(e) => e.stopPropagation()}
        className="galaxy-compose-unfold relative w-full max-w-[460px] max-h-[min(82dvh,600px)] flex flex-col rounded-3xl border border-[#C4B5FD]/25 bg-[#120A2A]/95 text-[#F8F6FF] shadow-[0_20px_76px_rgba(6,3,20,0.78),0_0_54px_rgba(109,74,255,0.24)] overflow-hidden"
      >
        {/* Header & Segmented Tabs */}
        <div className="px-5 pt-5 pb-3.5 border-b border-white/10 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="inline-flex items-center p-1 rounded-full bg-white/[0.06] border border-white/10 gap-1">
              <button
                type="button"
                onClick={() => setActiveTab('search')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                  activeTab === 'search'
                    ? 'bg-[#6D4AFF] text-white shadow-xs'
                    : 'text-[#DDD6FE]/75 hover:text-white'
                }`}
              >
                <Search className="w-3.5 h-3.5" />
                <span>{isEn ? 'Find a Star' : 'ค้นหาชื่อดาว'}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('my-stars')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                  activeTab === 'my-stars'
                    ? 'bg-[#6D4AFF] text-white shadow-xs'
                    : 'text-[#DDD6FE]/75 hover:text-white'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isEn ? 'My Stars' : 'ดาวของฉัน'}</span>
                {myStars.length > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-white/20 text-[10px] tabular-nums">
                    {myStars.length}
                  </span>
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={isEn ? 'Close search' : 'ปิดหน้าต่างค้นหา'}
              className="w-8 h-8 rounded-full border border-white/10 bg-white/[0.04] hover:bg-white/[0.14] flex items-center justify-center text-[#DDD6FE]/80 hover:text-white transition-all cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {activeTab === 'search' ? (
            <>
              <div className="relative flex items-center">
                <Search className="w-4 h-4 text-[#C4B5FD]/55 absolute left-3.5 pointer-events-none" />
                <input
                  ref={inputRef}
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={isEn ? 'Type star name...' : 'พิมพ์ชื่อดาว...'}
                  className="w-full rounded-xl border border-white/15 bg-white/[0.06] pl-10 pr-10 py-2.5 text-sm text-white placeholder:text-[#C4B5FD]/45 focus:outline-none focus:ring-1 focus:ring-[#9E87FF]/70"
                />
                {searching ? (
                  <Loader2 className="w-4 h-4 text-[#C4B5FD] animate-spin absolute right-3.5 pointer-events-none" />
                ) : query ? (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      inputRef.current?.focus();
                    }}
                    aria-label={isEn ? 'Clear search' : 'ล้างคำค้นหา'}
                    className="w-6 h-6 rounded-full hover:bg-white/10 flex items-center justify-center text-[#C4B5FD]/70 hover:text-white absolute right-2.5 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                ) : null}
              </div>

              <div className="flex items-center justify-between text-[11px] text-[#C4B5FD]/65">
                <span className="tabular-nums">
                  {trimmedQuery
                    ? isEn
                      ? `${effectiveTotalMatches.toLocaleString()} matching stars`
                      : `พบ ${effectiveTotalMatches.toLocaleString()} ดวงดาวที่ตรงกัน`
                    : isEn
                      ? `Recent stars · ${(totalCount || loadedStars.length).toLocaleString()} total in galaxy`
                      : `ดาวล่าสุด · ค้นหาได้จากทั้งหมด ${(totalCount || loadedStars.length).toLocaleString()} ดวง`}
                </span>
                {searchError && (
                  <span className="text-amber-200/80">
                    {isEn ? 'Showing loaded stars' : 'แสดงจากดาวที่โหลดแล้ว'}
                  </span>
                )}
              </div>
            </>
          ) : (
            <p className="text-[11px] text-[#C4B5FD]/75 leading-relaxed">
              {isEn
                ? 'Stars created on this device or linked to your PRIZE account. Tap any star to warp right to it.'
                : 'รวบรวมดาวที่คุณส่งขึ้นมาจากเครื่องนี้และบัญชีสมาชิก กดที่ดาวเพื่อวาร์ปไปดูในวงโคจรทันที'}
            </p>
          )}
        </div>

        {/* Results List */}
        {activeTab === 'search' ? (
          <div className="flex-1 overflow-y-auto divide-y divide-white/[0.07]">
            {displayedResults.length === 0 ? (
              <div className="px-5 py-10 text-center space-y-1.5">
                <p className="text-sm text-[#EDE9FE]/85">
                  {searching
                    ? isEn
                      ? 'Searching across the galaxy...'
                      : 'กำลังค้นหาท่ามกลางดวงดาว...'
                    : isEn
                      ? 'No matching stars found'
                      : 'ไม่พบดาวที่ตรงกับคำค้นหานี้'}
                </p>
                {!searching && (
                  <p className="text-xs text-[#C4B5FD]/60">
                    {isEn
                      ? 'Try a shorter part of the star name.'
                      : 'ลองค้นหาด้วยชื่อสั้น ๆ ดูนะ'}
                  </p>
                )}
              </div>
            ) : (
              displayedResults.map((star) => {
                const dateLabel = formatStarDate(star.createdAt, isEn);
                return (
                  <button
                    key={star.id}
                    type="button"
                    onClick={() => onSelectStar(star)}
                    className="w-full text-left px-5 py-3 hover:bg-white/[0.07] active:bg-white/[0.11] transition-colors flex items-center gap-3 cursor-pointer group"
                  >
                    <div className="w-8 h-8 rounded-xl border border-[#DDD6FE]/25 bg-[#6D4AFF]/25 text-[#EDE9FE] flex items-center justify-center shrink-0">
                      <Dices className="w-4 h-4" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="text-xs sm:text-[13px] font-medium text-[#F8F6FF] truncate">
                        {star.senderName}
                      </div>
                      {dateLabel && (
                        <div className="text-[11px] text-[#C4B5FD]/55 tabular-nums">
                          {dateLabel}
                        </div>
                      )}
                    </div>

                    <span className="inline-flex items-center gap-1 text-[11px] text-[#C4B5FD]/75 group-hover:text-white shrink-0 whitespace-nowrap">
                      <Compass className="w-3 h-3" />
                      <span>{isEn ? 'Jump' : 'วาร์ปไปดู'}</span>
                    </span>
                  </button>
                );
              })
            )}
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto divide-y divide-white/[0.07]">
            {myStarsLoading && myStars.length === 0 ? (
              <div className="px-5 py-10 text-center space-y-2">
                <Loader2 className="w-5 h-5 text-[#C4B5FD] animate-spin mx-auto" />
                <p className="text-xs text-[#EDE9FE]/80">
                  {isEn ? 'Finding your stars in the galaxy...' : 'กำลังค้นหาดาวของคุณในกาแล็กซี...'}
                </p>
              </div>
            ) : myStars.length === 0 ? (
              <div className="px-5 py-10 text-center space-y-3">
                <div className="w-10 h-10 rounded-2xl bg-[#6D4AFF]/20 border border-[#C4B5FD]/25 text-[#DDD6FE] flex items-center justify-center mx-auto">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium text-[#F8F6FF]">
                    {isEn ? 'No saved stars yet' : 'ยังไม่มีดาวที่คุณส่งไว้ในเครื่องนี้'}
                  </p>
                  <p className="text-xs text-[#C4B5FD]/65 leading-relaxed">
                    {isEn
                      ? 'Send a star message to DICE and it will appear right here for quick access.'
                      : 'ลองฝากข้อความดวงดาวถึงน้องไดซ์สักดวง แล้วจะสามารถกลับมาดูได้จากตรงนี้ทันทีค่ะ'}
                  </p>
                </div>
                {onOpenCompose && (
                  <button
                    type="button"
                    onClick={onOpenCompose}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#6D4AFF] hover:bg-[#7E5FFF] text-xs font-medium text-white shadow-sm cursor-pointer transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Send Your First Star' : 'ฝากดาวดวงแรก'}</span>
                  </button>
                )}
              </div>
            ) : (
              myStars.map((star) => {
                const dateLabel = formatStarDate(star.createdAt, isEn);
                return (
                  <button
                    key={star.id}
                    type="button"
                    onClick={() => onSelectStar(star)}
                    className="w-full text-left px-5 py-3.5 hover:bg-white/[0.07] active:bg-white/[0.11] transition-colors flex items-center gap-3 cursor-pointer group"
                  >
                    <div className="w-9 h-9 rounded-xl border border-[#FDE68A]/35 bg-[#6D4AFF]/30 text-[#FDE68A] flex items-center justify-center shrink-0">
                      <Sparkles className="w-4 h-4" />
                    </div>

                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs sm:text-[13px] font-medium text-[#F8F6FF] truncate">
                          {star.senderName}
                        </span>
                        {dateLabel && (
                          <span className="text-[10px] text-[#C4B5FD]/55 tabular-nums shrink-0">
                            {dateLabel}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#DDD6FE]/70 line-clamp-1">
                        {star.message}
                      </p>
                    </div>

                    <span className="inline-flex items-center gap-1 text-[11px] text-[#C4B5FD]/80 group-hover:text-white shrink-0 whitespace-nowrap">
                      <Compass className="w-3 h-3" />
                      <span>{isEn ? 'Warp' : 'วาร์ปไปดู'}</span>
                    </span>
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
}
