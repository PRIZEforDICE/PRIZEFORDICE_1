import type { PhotocardItem, PhotocardRarity } from '../types/gameWorld';

interface PhotocardArtworkProps {
  card: PhotocardItem;
  size?: 'sm' | 'md' | 'lg';
  isLocked?: boolean;
  count?: number;
}

const RARITY_STYLES: Record<PhotocardRarity, { badge: string; ring: string }> = {
  Common: {
    badge: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700',
    ring: 'border-[#E6E2F3] dark:border-[#2C2740]',
  },
  Rare: {
    badge: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800',
    ring: 'border-sky-300 dark:border-sky-700',
  },
  'Super Rare': {
    badge: 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800',
    ring: 'border-violet-400 dark:border-violet-600',
  },
  Limited: {
    badge: 'bg-pink-50 text-pink-700 border-pink-200 dark:bg-pink-950/60 dark:text-pink-300 dark:border-pink-800',
    ring: 'border-pink-400 dark:border-pink-600',
  },
};

function renderDicePips(count: number) {
  const layouts: Record<number, Array<[number, number]>> = {
    1: [[50, 50]],
    2: [
      [35, 35],
      [65, 65],
    ],
    3: [
      [32, 32],
      [50, 50],
      [68, 68],
    ],
    4: [
      [34, 34],
      [66, 34],
      [34, 66],
      [66, 66],
    ],
    5: [
      [32, 32],
      [68, 32],
      [50, 50],
      [32, 68],
      [68, 68],
    ],
    6: [
      [34, 28],
      [66, 28],
      [34, 50],
      [66, 50],
      [34, 72],
      [66, 72],
    ],
  };
  const points = layouts[count] || layouts[6];
  return points.map(([cx, cy], idx) => (
    <circle key={idx} cx={cx} cy={cy} r="4.2" fill="#FFFFFF" />
  ));
}

export function PhotocardArtwork({
  card,
  size = 'md',
  isLocked = false,
  count,
}: PhotocardArtworkProps) {
  const rarityStyle = RARITY_STYLES[card.rarity] || RARITY_STYLES.Common;
  const heightCls =
    size === 'sm' ? 'h-44' : size === 'lg' ? 'h-80 sm:h-96' : 'h-60';

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border-2 bg-white dark:bg-[#181526] select-none transition-transform duration-200 ${rarityStyle.ring} ${heightCls} ${
        isLocked ? 'opacity-65 grayscale' : ''
      }`}
    >
      {/* Top gradient stage */}
      <div
        className="absolute inset-0"
        style={{
          background: `linear-gradient(155deg, #FFFFFF 0%, ${card.secondaryColor} 58%, ${card.accentColor}26 100%)`,
        }}
      />

      {/* Geometric motif illustration */}
      <svg
        viewBox="0 0 100 100"
        className="relative z-10 w-full h-[68%] pt-3 px-4"
        aria-hidden="true"
      >
        <circle cx="50" cy="50" r="38" fill={card.accentColor} fillOpacity="0.12" />
        <circle
          cx="50"
          cy="50"
          r="30"
          fill="none"
          stroke={card.accentColor}
          strokeOpacity="0.28"
          strokeWidth="1.2"
          strokeDasharray="3 3"
        />

        {card.motif === 'dice-prism' && (
          <g>
            <rect
              x="25"
              y="25"
              width="50"
              height="50"
              rx="11"
              fill={card.accentColor}
              transform="rotate(-8 50 50)"
            />
            <rect
              x="28"
              y="28"
              width="44"
              height="44"
              rx="9"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.5"
              strokeOpacity="0.7"
              transform="rotate(-8 50 50)"
            />
            {renderDicePips(card.diceNumber)}
          </g>
        )}

        {card.motif === 'star-crest' && (
          <g>
            <polygon
              points="50,16 59,38 83,40 65,55 71,78 50,65 29,78 35,55 17,40 41,38"
              fill={card.accentColor}
            />
            <circle cx="50" cy="50" r="11" fill="#FFFFFF" fillOpacity="0.9" />
            <circle cx="50" cy="50" r="5" fill={card.accentColor} />
          </g>
        )}

        {card.motif === 'vinyl-wave' && (
          <g>
            <circle cx="50" cy="50" r="28" fill={card.accentColor} />
            <circle cx="50" cy="50" r="20" fill="none" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1.5" />
            <circle cx="50" cy="50" r="13" fill="none" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="1.2" />
            <circle cx="50" cy="50" r="7" fill="#FFFFFF" />
          </g>
        )}

        {card.motif === 'stage-ticket' && (
          <g>
            <rect x="20" y="30" width="60" height="40" rx="8" fill={card.accentColor} />
            <line x1="35" y1="30" x2="35" y2="70" stroke="#FFFFFF" strokeWidth="1.8" strokeDasharray="3 2" />
            <rect x="44" y="42" width="26" height="5" rx="2.5" fill="#FFFFFF" />
            <rect x="44" y="52" width="18" height="4" rx="2" fill="#FFFFFF" fillOpacity="0.75" />
          </g>
        )}

        {card.motif === 'crown-gem' && (
          <g>
            <polygon points="22,68 26,34 40,48 50,24 60,48 74,34 78,68" fill={card.accentColor} />
            <circle cx="50" cy="54" r="7" fill="#FFFFFF" />
          </g>
        )}
      </svg>

      {/* Top metadata */}
      <div className="absolute top-2.5 inset-x-2.5 z-20 flex items-center justify-between gap-1.5">
        <span className={`px-2 py-0.5 rounded-md border text-[10px] font-semibold whitespace-nowrap ${rarityStyle.badge}`}>
          {card.rarity}
        </span>
        {typeof count === 'number' && count > 1 && (
          <span className="px-2 py-0.5 rounded-md bg-[#221F30] text-white text-[10px] font-mono font-bold tabular-nums">
            x{count}
          </span>
        )}
      </div>

      {/* Bottom nameplate */}
      <div className="relative z-20 px-3 py-2 bg-white/95 dark:bg-[#161322]/95 border-t border-[#ECE9F6] dark:border-[#2C2740]">
        <div className="flex items-center justify-between gap-1 text-[10px] font-mono text-[#6D4AFF] dark:text-[#B9A7FF]">
          <span>{card.code}</span>
          <span>{card.category}</span>
        </div>
        <p className="text-xs sm:text-sm font-bold text-[#22212A] dark:text-[#F4F3F8] truncate">
          {card.title}
        </p>
        {size === 'lg' && (
          <p className="text-[11px] text-[#777584] dark:text-[#A19DB2] truncate">
            {card.subtitle}
          </p>
        )}
      </div>
    </div>
  );
}
