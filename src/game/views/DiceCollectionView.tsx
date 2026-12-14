import { useMemo, useState } from 'react';
import { Layers, PackageOpen, Search, Sparkles, X } from 'lucide-react';
import { PhotocardArtwork } from '../components/PhotocardArtwork';
import { useGameStore } from '../store/useGameStore';
import type { PhotocardCategory, PhotocardItem, PhotocardRarity } from '../types/gameWorld';

const RARITY_WEIGHT: Record<PhotocardRarity, number> = {
  Common: 1,
  Rare: 2,
  'Super Rare': 3,
  Limited: 4,
};

export function DiceCollectionView() {
  const catalog = useGameStore((s) => s.catalog);
  const save = useGameStore((s) => s.save);
  const openCardPack = useGameStore((s) => s.openCardPack);
  const pushToast = useGameStore((s) => s.pushToast);

  const [tab, setTab] = useState<'album' | 'packs'>('album');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'limited' | PhotocardCategory>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'owned' | 'missing' | 'duplicates'>('all');
  const [sortBy, setSortBy] = useState<'code' | 'rarity' | 'title'>('code');
  const [query, setQuery] = useState('');
  const [detailCard, setDetailCard] = useState<PhotocardItem | null>(null);
  const [openedPackCards, setOpenedPackCards] = useState<PhotocardItem[] | null>(null);
  const [revealedIdx, setRevealedIdx] = useState(0);

  const publishedCards = useMemo(
    () => catalog.photocards.filter((c) => c.published),
    [catalog.photocards]
  );

  const ownedUniqueCount = useMemo(
    () => publishedCards.filter((c) => (save.ownedCards[c.id] || 0) > 0).length,
    [publishedCards, save.ownedCards]
  );

  const totalDuplicates = useMemo(
    () =>
      Object.values(save.ownedCards).reduce((acc, qty) => acc + Math.max(0, qty - 1), 0),
    [save.ownedCards]
  );

  const filteredCards = useMemo(() => {
    const q = query.trim().toLowerCase();
    return publishedCards
      .filter((c) => {
        if (categoryFilter === 'limited') return c.isLimited || c.rarity === 'Limited';
        if (categoryFilter !== 'all' && c.category !== categoryFilter) return false;
        const qty = save.ownedCards[c.id] || 0;
        if (statusFilter === 'owned' && qty === 0) return false;
        if (statusFilter === 'missing' && qty > 0) return false;
        if (statusFilter === 'duplicates' && qty <= 1) return false;
        if (q && !`${c.title} ${c.code} ${c.category}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'rarity') return RARITY_WEIGHT[b.rarity] - RARITY_WEIGHT[a.rarity];
        if (sortBy === 'title') return a.title.localeCompare(b.title);
        return a.code.localeCompare(b.code);
      });
  }, [publishedCards, categoryFilter, statusFilter, sortBy, query, save.ownedCards]);

  const progressPct =
    publishedCards.length > 0 ? Math.round((ownedUniqueCount / publishedCards.length) * 100) : 0;

  const handleOpenPack = (packId: string) => {
    const res = openCardPack(packId);
    if (!res.ok) {
      pushToast({ title: res.error || 'ไม่สามารถเปิดซองได้', tone: 'pink' });
      return;
    }
    setOpenedPackCards(res.drawnCards);
    setRevealedIdx(0);
  };

  return (
    <div className="space-y-5">
      {/* Header & Collection Progress */}
      <div className="bg-white dark:bg-[#161322] border border-[#E6E0F6] dark:border-[#2C2645] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#6D4AFF] dark:text-[#B9A7FF]">
            <Layers className="w-4 h-4" />
            <span>DICE COLLECTION</span>
          </div>
          <h2 className="text-xl font-bold text-[#22212A] dark:text-white">
            อัลบั้มสะสม Photocard & เปิดซองด้วย DICE Points
          </h2>
          <p className="text-xs text-[#777584] dark:text-[#A19DB2] tabular-nums">
            สะสมแล้ว {ownedUniqueCount}/{publishedCards.length} แบบ ({progressPct}%) · การ์ดซ้ำ {totalDuplicates} ใบ
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('album')}
            className={`h-9 px-4 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
              tab === 'album'
                ? 'bg-[#6D4AFF] text-white'
                : 'bg-[#F3EEFF] dark:bg-[#231C3E] text-[#4930A8] dark:text-[#D5C9FF]'
            }`}
          >
            สมุดสะสม ({publishedCards.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('packs')}
            className={`h-9 px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              tab === 'packs'
                ? 'bg-[#6D4AFF] text-white'
                : 'bg-[#F3EEFF] dark:bg-[#231C3E] text-[#4930A8] dark:text-[#D5C9FF]'
            }`}
          >
            <PackageOpen className="w-3.5 h-3.5" />
            <span>เปิดซองการ์ด</span>
          </button>
        </div>
      </div>

      {tab === 'packs' && (
        <div className="space-y-4">
          <div className="rounded-xl bg-[#FAF8FF] dark:bg-[#1E1A30] border border-[#E6E0F6] dark:border-[#2C2645] px-4 py-3 text-xs text-[#5E5678] dark:text-[#CEC8E6] flex flex-wrap items-center justify-between gap-2">
            <span>ซองการ์ดใช้เฉพาะ DICE Points ที่เล่นได้ภายในเกม ไม่มีการใช้เงินจริง</span>
            <span className="font-mono font-bold text-[#6D4AFF] dark:text-[#B9A7FF] tabular-nums">
              คงเหลือ: {save.dicePoints} DICE Points
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {catalog.cardPacks
              .filter((p) => p.published)
              .map((pack) => (
                <div
                  key={pack.id}
                  className="bg-white dark:bg-[#161322] border border-[#E6E0F6] dark:border-[#2C2645] rounded-2xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div
                      className="h-28 rounded-xl flex flex-col items-center justify-center text-white font-bold shadow-inner"
                      style={{
                        background: `linear-gradient(135deg, ${pack.accentColor}, #B9A7FF)`,
                      }}
                    >
                      <PackageOpen className="w-8 h-8 mb-1" />
                      <span className="text-xs tracking-wider uppercase">{pack.cardCount} Cards Pack</span>
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-base font-bold text-[#22212A] dark:text-white">
                        {pack.title}
                      </h3>
                      <p className="text-xs text-[#777584] dark:text-[#A19DB2]">{pack.subtitle}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleOpenPack(pack.id)}
                    className="w-full h-10 rounded-xl bg-[#6D4AFF] hover:bg-[#5B39EE] text-white text-xs font-bold cursor-pointer tabular-nums"
                  >
                    เปิดซอง ({pack.costPoints} DICE Points)
                  </button>
                </div>
              ))}
          </div>
        </div>
      )}

      {tab === 'album' && (
        <div className="space-y-4">
          {/* Progress bar + Filter bar */}
          <div className="bg-white dark:bg-[#161322] border border-[#E6E0F6] dark:border-[#2C2645] rounded-2xl p-4 space-y-3">
            <div className="h-2.5 rounded-full bg-[#EFEAFF] dark:bg-[#262040] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#6D4AFF] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 justify-between">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['all', 'ทั้งหมด'],
                    ['Debut Era', 'Debut Era'],
                    ['Studio Session', 'Studio Session'],
                    ['Unit Prism', 'Unit Prism'],
                    ['limited', 'Limited'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setCategoryFilter(key)}
                    className={`h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                      categoryFilter === key
                        ? 'bg-[#6D4AFF] text-white'
                        : 'bg-[#F5F2FC] dark:bg-[#231D3D] text-[#5C5375] dark:text-[#CEC8E6]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#8A83A3] absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="ค้นหาการ์ด..."
                    className="h-8 pl-8 pr-3 rounded-lg border border-[#E2DAF7] dark:border-[#322952] bg-white dark:bg-[#131020] text-xs w-40"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
                  className="h-8 px-2.5 rounded-lg border border-[#E2DAF7] dark:border-[#322952] bg-white dark:bg-[#131020] text-xs"
                >
                  <option value="all">ทุกสถานะ</option>
                  <option value="owned">ที่มีแล้ว</option>
                  <option value="missing">ที่ยังขาด</option>
                  <option value="duplicates">การ์ดซ้ำ (&gt;1)</option>
                </select>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                  className="h-8 px-2.5 rounded-lg border border-[#E2DAF7] dark:border-[#322952] bg-white dark:bg-[#131020] text-xs"
                >
                  <option value="code">เรียงตามรหัส</option>
                  <option value="rarity">เรียงตามความหายาก</option>
                  <option value="title">เรียงตามชื่อ</option>
                </select>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {filteredCards.map((card) => {
              const count = save.ownedCards[card.id] || 0;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => setDetailCard(card)}
                  className="text-left group cursor-pointer focus:outline-none"
                >
                  <div className="group-hover:-translate-y-1 transition-transform">
                    <PhotocardArtwork card={card} isLocked={count === 0} count={count} />
                  </div>
                  <div className="mt-1.5 px-1 flex items-center justify-between text-[11px] text-[#777584] dark:text-[#A19DB2]">
                    <span>{count > 0 ? `มี ${count} ใบ` : 'ยังไม่มีในอัลบั้ม'}</span>
                    {count > 1 && (
                      <span className="text-[#6D4AFF] dark:text-[#B9A7FF] font-semibold">
                        ซ้ำ {count - 1}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Card Detail Modal */}
      {detailCard && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#171426] border border-[#DFD6FF] dark:border-[#342C54] p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-bold text-[#6D4AFF] dark:text-[#B9A7FF]">
                {detailCard.code} · {detailCard.rarity}
              </span>
              <button
                type="button"
                onClick={() => setDetailCard(null)}
                className="w-8 h-8 rounded-lg hover:bg-[#F3EEFF] dark:hover:bg-[#261E45] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <PhotocardArtwork
              card={detailCard}
              size="lg"
              isLocked={(save.ownedCards[detailCard.id] || 0) === 0}
              count={save.ownedCards[detailCard.id] || 0}
            />

            <div className="space-y-1.5">
              <h3 className="text-lg font-bold text-[#22212A] dark:text-white">
                {detailCard.title}
              </h3>
              <p className="text-xs text-[#6B6580] dark:text-[#A9A2C2] leading-relaxed">
                {detailCard.description}
              </p>
              <p className="text-[11px] text-[#8A83A3]">
                หมายเหตุ: ภาพประกอบทั้งหมดเป็น Stylized Fan-Game Collectible Artwork ตัวอย่างภายในเกม
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Pack Opening Reveal Modal */}
      {openedPackCards && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-3xl rounded-2xl bg-white dark:bg-[#171426] border border-[#DFD6FF] dark:border-[#342C54] p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-[#6D4AFF]" />
                <h3 className="text-lg font-bold text-[#22212A] dark:text-white">
                  ผลการเปิดซอง Photocard! ({openedPackCards.length} ใบ)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setOpenedPackCards(null)}
                className="h-8 px-3 rounded-lg bg-[#6D4AFF] text-white text-xs font-bold cursor-pointer"
              >
                เก็บเข้าอัลบั้ม
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
              {openedPackCards.map((card, i) => {
                const flipped = i <= revealedIdx;
                return (
                  <button
                    key={`${card.id}-${i}`}
                    type="button"
                    onClick={() => setRevealedIdx((r) => Math.max(r, i + 1))}
                    className="text-left cursor-pointer focus:outline-none"
                  >
                    {flipped ? (
                      <PhotocardArtwork card={card} size="sm" />
                    ) : (
                      <div className="h-44 rounded-2xl border-2 border-[#B9A7FF] bg-gradient-to-br from-[#6D4AFF] to-[#A78BFA] text-white flex flex-col items-center justify-center p-3 text-center shadow-md hover:scale-[1.02] transition-transform">
                        <Sparkles className="w-6 h-6 mb-2" />
                        <span className="text-xs font-bold">แตะเพื่อเปิด</span>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {revealedIdx < openedPackCards.length - 1 && (
              <button
                type="button"
                onClick={() => setRevealedIdx(openedPackCards.length - 1)}
                className="w-full h-10 rounded-xl bg-[#F3EEFF] dark:bg-[#241D3E] text-[#4930A8] dark:text-[#D5C9FF] text-xs font-bold cursor-pointer"
              >
                เปิดดูการ์ดทั้งหมดในซอง
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
