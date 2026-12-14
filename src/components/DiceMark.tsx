export type DiceFace = 1 | 2 | 3 | 4 | 5 | 6;

export const DICE_SPECTRUM: Record<
  DiceFace,
  {
    name: string;
    hex: string;
    softLight: string;
    softDark: string;
    border: string;
    text: string;
    gradient: string;
  }
> = {
  1: {
    name: 'PRIZE Violet',
    hex: '#6D4AFF',
    softLight: 'bg-[#F1ECFF]',
    softDark: 'dark:bg-[#221B3A]',
    border: 'border-[#6D4AFF]/35',
    text: 'text-[#6D4AFF] dark:text-[#B9A7FF]',
    gradient: 'from-[#6D4AFF] to-[#9D82FF]',
  },
  2: {
    name: 'DICEBLUE Cyan',
    hex: '#0EA5E9',
    softLight: 'bg-sky-50',
    softDark: 'dark:bg-sky-950/40',
    border: 'border-sky-500/35',
    text: 'text-sky-600 dark:text-sky-400',
    gradient: 'from-[#0EA5E9] to-[#38BDF8]',
  },
  3: {
    name: 'DICERED Rose',
    hex: '#F43F5E',
    softLight: 'bg-rose-50',
    softDark: 'dark:bg-rose-950/40',
    border: 'border-rose-500/35',
    text: 'text-rose-600 dark:text-rose-400',
    gradient: 'from-[#F43F5E] to-[#FB7185]',
  },
  4: {
    name: 'Stage Magenta',
    hex: '#D946EF',
    softLight: 'bg-fuchsia-50',
    softDark: 'dark:bg-fuchsia-950/40',
    border: 'border-fuchsia-500/35',
    text: 'text-fuchsia-600 dark:text-fuchsia-400',
    gradient: 'from-[#D946EF] to-[#F472B6]',
  },
  5: {
    name: 'Trophy Amber',
    hex: '#F59E0B',
    softLight: 'bg-amber-50',
    softDark: 'dark:bg-amber-950/40',
    border: 'border-amber-500/35',
    text: 'text-amber-600 dark:text-amber-400',
    gradient: 'from-[#F59E0B] to-[#FBBF24]',
  },
  6: {
    name: 'Prism Emerald',
    hex: '#10B981',
    softLight: 'bg-emerald-50',
    softDark: 'dark:bg-emerald-950/40',
    border: 'border-emerald-500/35',
    text: 'text-emerald-600 dark:text-emerald-400',
    gradient: 'from-[#10B981] to-[#34D399]',
  },
};

interface DiceMarkProps {
  className?: string;
  pips?: DiceFace;
  colorful?: boolean;
  mono?: boolean;
}

export function DiceMark({
  className = 'w-6 h-6',
  pips = 6,
  colorful = true,
  mono = false,
}: DiceMarkProps) {
  const accent = DICE_SPECTRUM[pips].hex;
  const useColor = colorful && !mono;

  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="2"
        y="2"
        width="24"
        height="24"
        rx="6"
        fill={useColor ? accent : 'none'}
        fillOpacity={useColor ? 0.12 : 0}
        stroke={useColor ? accent : 'currentColor'}
        strokeWidth="1.8"
      />
      {pips === 1 && (
        <circle cx="14" cy="14" r="2.7" fill={useColor ? accent : 'currentColor'} />
      )}
      {pips === 2 && (
        <>
          <circle cx="9.2" cy="9.2" r="1.85" fill={useColor ? accent : 'currentColor'} />
          <circle cx="18.8" cy="18.8" r="1.85" fill={useColor ? '#6D4AFF' : 'currentColor'} />
        </>
      )}
      {pips === 3 && (
        <>
          <circle cx="8.5" cy="8.5" r="1.7" fill={useColor ? '#0EA5E9' : 'currentColor'} />
          <circle cx="14" cy="14" r="2" fill={useColor ? accent : 'currentColor'} />
          <circle cx="19.5" cy="19.5" r="1.7" fill={useColor ? '#6D4AFF' : 'currentColor'} />
        </>
      )}
      {pips === 4 && (
        <>
          <circle cx="9" cy="9" r="1.7" fill={useColor ? '#6D4AFF' : 'currentColor'} />
          <circle cx="19" cy="9" r="1.7" fill={useColor ? accent : 'currentColor'} />
          <circle cx="9" cy="19" r="1.7" fill={useColor ? '#0EA5E9' : 'currentColor'} />
          <circle cx="19" cy="19" r="1.7" fill={useColor ? '#F43F5E' : 'currentColor'} />
        </>
      )}
      {pips === 5 && (
        <>
          <circle cx="8.5" cy="8.5" r="1.6" fill={useColor ? '#6D4AFF' : 'currentColor'} />
          <circle cx="19.5" cy="8.5" r="1.6" fill={useColor ? '#0EA5E9' : 'currentColor'} />
          <circle cx="14" cy="14" r="1.95" fill={useColor ? accent : 'currentColor'} />
          <circle cx="8.5" cy="19.5" r="1.6" fill={useColor ? '#F43F5E' : 'currentColor'} />
          <circle cx="19.5" cy="19.5" r="1.6" fill={useColor ? '#10B981' : 'currentColor'} />
        </>
      )}
      {pips === 6 && (
        <>
          <circle cx="9" cy="8" r="1.55" fill={useColor ? '#6D4AFF' : 'currentColor'} />
          <circle cx="19" cy="8" r="1.55" fill={useColor ? '#0EA5E9' : 'currentColor'} />
          <circle cx="9" cy="14" r="1.55" fill={useColor ? '#F43F5E' : 'currentColor'} />
          <circle cx="19" cy="14" r="1.55" fill={useColor ? '#D946EF' : 'currentColor'} />
          <circle cx="9" cy="20" r="1.55" fill={useColor ? '#F59E0B' : 'currentColor'} />
          <circle cx="19" cy="20" r="1.55" fill={useColor ? '#10B981' : 'currentColor'} />
        </>
      )}
    </svg>
  );
}

export function DicePrismStrip({
  className = '',
  size = 'sm',
  mono = false,
}: {
  className?: string;
  size?: 'xs' | 'sm';
  mono?: boolean;
}) {
  const faces: DiceFace[] = [6, 5];
  const iconCls = size === 'xs' ? 'w-3.5 h-3.5' : 'w-4 h-4';
  return (
    <div className={`inline-flex items-center gap-1.5 ${className}`} aria-hidden="true">
      {faces.map((f) => (
        <DiceMark key={f} pips={f} className={iconCls} colorful={!mono} mono={mono} />
      ))}
    </div>
  );
}
