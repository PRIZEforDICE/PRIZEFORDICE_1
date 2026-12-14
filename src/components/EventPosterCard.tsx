import { useLanguage } from '../context/LanguageContext';
import { ScheduleEvent } from '../types/cms';
import { resolveOptimizedImageUrl } from '../utils/assetUrl';
import { SmartMedia } from './SmartMedia';

interface EventPosterCardProps {
  event: ScheduleEvent;
  onPreviewPoster?: (src: string) => void;
}

const THEME_GRADIENTS: Record<NonNullable<ScheduleEvent['posterTheme']>, string> = {
  purple: 'from-[#4930A8] via-[#6D4AFF] to-[#2F1D78]',
  midnight: 'from-[#18122B] via-[#34226E] to-[#0E0B1A]',
  plum: 'from-[#2C184A] via-[#563399] to-[#1D1233]',
  lilac: 'from-[#5A3CE0] via-[#7E60FF] to-[#3B2496]',
};

const MONTH_NAME_MAP: Record<string, { en: string; th: string }> = {
  JAN: { en: 'January 2026', th: 'มกราคม 2569' },
  FEB: { en: 'February 2026', th: 'กุมภาพันธ์ 2569' },
  MAR: { en: 'March 2026', th: 'มีนาคม 2569' },
  APR: { en: 'April 2026', th: 'เมษายน 2569' },
  MAY: { en: 'May 2026', th: 'พฤษภาคม 2569' },
  JUN: { en: 'June 2026', th: 'มิถุนายน 2569' },
  JUL: { en: 'July 2026', th: 'กรกฎาคม 2569' },
  AUG: { en: 'August 2026', th: 'สิงหาคม 2569' },
  SEP: { en: 'September 2026', th: 'กันยายน 2569' },
  OCT: { en: 'October 2026', th: 'ตุลาคม 2569' },
  NOV: { en: 'November 2026', th: 'พฤศจิกายน 2569' },
  DEC: { en: 'December 2026', th: 'ธันวาคม 2569' },
};

export function EventPosterCard({ event, onPreviewPoster }: EventPosterCardProps) {
  const { isEn } = useLanguage();
  const gradientClass = THEME_GRADIENTS[event.posterTheme ?? 'purple'];
  const monthEntry = MONTH_NAME_MAP[(event.monthShort || '').toUpperCase()];
  const monthLabel = monthEntry
    ? isEn
      ? monthEntry.en
      : monthEntry.th
    : `${event.monthShort || '2026'} 2026`;
  const posterSrc = (event.posterImage || '').trim();

  if (posterSrc) {
    if (onPreviewPoster) {
      return (
        <button
          type="button"
          onClick={() => onPreviewPoster(posterSrc)}
          aria-label={isEn ? `Enlarge poster for ${event.title}` : `ขยายโปสเตอร์งาน ${event.title}`}
          className="group relative w-full rounded-2xl overflow-hidden border border-[#E6E3EF] dark:border-[#2C2642] bg-[#161224] shadow-sm hover:shadow-md transition-shadow cursor-zoom-in block text-left"
        >
          <SmartMedia
            src={posterSrc}
            alt={event.title}
            className="w-full h-auto block object-contain group-hover:scale-[1.015] transition-transform duration-300"
          />
        </button>
      );
    }

    return (
      <div className="relative rounded-2xl overflow-hidden border border-[#E6E3EF] dark:border-[#2C2642] bg-[#161224] shadow-sm">
        <SmartMedia
          src={posterSrc}
          alt={event.title}
          className="w-full h-auto block object-contain"
        />
      </div>
    );
  }

  return (
    <div className="relative rounded-2xl overflow-hidden border border-[#E6E3EF] dark:border-[#2C2642] bg-[#161224] text-white aspect-[4/5] flex flex-col justify-between shadow-sm">
      {/* Curated Purple Gradient Fallback when no poster image is attached */}
      <div
        className={`absolute inset-0 bg-gradient-to-br ${gradientClass}`}
        aria-hidden="true"
      />

      {/* Subtle Geometric Texture */}
      <div
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'radial-gradient(circle at 85% 15%, rgba(255,255,255,0.45), transparent 45%)',
        }}
        aria-hidden="true"
      />

      {/* Poster Top: DICE Logo + #DICESCHEDULE */}
      <div className="relative z-10 p-4 sm:p-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src={resolveOptimizedImageUrl('/assets/aistudio/DICEPURPLE_1fa45834.png', 160)}
            alt="DICE Logo"
            loading="lazy"
            decoding="async"
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl object-cover border border-white/20 shadow-sm shrink-0"
          />
          <div className="min-w-0">
            <p className="text-[11px] font-semibold tracking-wider text-[#E5DCFF]">
              #DICESCHEDULE
            </p>
            <p className="text-[11px] text-white/75 truncate">{monthLabel}</p>
          </div>
        </div>

        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#E5DCFF] shrink-0">
          {event.eventType}
        </span>
      </div>

      {/* Poster Center: Date & Event Title */}
      <div className="relative z-10 px-4 sm:px-5 py-3 my-auto space-y-2.5">
        <div className="flex items-baseline gap-2.5">
          <span className="text-4xl sm:text-5xl font-bold tracking-tight tabular-nums leading-none">
            {event.dayNumber}
          </span>
          <div className="text-xs font-semibold tracking-wider text-[#E5DCFF] uppercase">
            <span>{event.weekdayShort}</span>
            <span className="mx-1.5 text-white/50">·</span>
            <span>{event.monthShort} 2026</span>
          </div>
        </div>

        <h4 className="text-lg sm:text-2xl font-bold leading-snug text-white [text-wrap:balance]">
          {event.title}
        </h4>

        <p className="text-xs sm:text-sm font-medium text-[#E5DCFF] tabular-nums">
          {event.timeDisplay}
          {event.isUpdate ? ' (UPDATE)' : ''}
        </p>
      </div>

      {/* Poster Footer: Venue & Artist Lineup */}
      <div className="relative z-10 p-4 sm:p-5 bg-black/30 backdrop-blur-sm border-t border-white/15 space-y-1.5">
        <div className="text-xs text-white/85 line-clamp-2">
          <span className="text-white/60 mr-1.5">Venue:</span>
          <span>{event.location === '-' ? 'Broadcast / Online' : event.location}</span>
        </div>
        <div className="text-xs font-semibold tracking-wide text-[#E5DCFF]">
          {event.relatedArtist}
        </div>
      </div>
    </div>
  );
}
