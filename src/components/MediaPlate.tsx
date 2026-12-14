import { useEffect, useState } from 'react';
import { DiceMark } from './DiceMark';
import { isVideoMediaUrl, SmartMedia } from './SmartMedia';

interface MediaPlateProps {
  src?: string;
  alt: string;
  variant?:
    | 'typography'
    | 'prism'
    | 'broadcast'
    | 'vinyl'
    | 'stage-schematic'
    | 'broadcast-frame'
    | 'editorial-score';
  label?: string;
  accentNumber?: string;
  className?: string;
  imgClassName?: string;
}

export function MediaPlate({
  src,
  alt,
  variant = 'prism',
  label,
  accentNumber,
  className = '',
  imgClassName = 'w-full h-full object-cover',
}: MediaPlateProps) {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  if (src && !hasError) {
    return (
      <div className={`relative overflow-hidden bg-[#F1ECFF] dark:bg-[#1E1933] ${className}`}>
        <SmartMedia
          src={src}
          alt={alt}
          onError={() => setHasError(true)}
          className={imgClassName}
        />
        {isVideoMediaUrl(src) && (
          <span className="pointer-events-none absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md bg-black/55 backdrop-blur-xs text-[10px] font-semibold tracking-wider text-white">
            SILENT LOOP
          </span>
        )}
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden bg-[#F8F5FF] dark:bg-[#191529] border border-[#E6E3EF] dark:border-[#282438] flex flex-col justify-between p-5 ${className}`}
      role="img"
      aria-label={alt}
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-60 dark:opacity-40"
        style={{
          backgroundImage:
            variant === 'stage-schematic'
              ? 'radial-gradient(circle at 70% 30%, rgba(109, 74, 255, 0.16), transparent 62%)'
              : variant === 'broadcast-frame'
                ? 'radial-gradient(circle at 25% 75%, rgba(73, 48, 168, 0.18), transparent 58%)'
                : 'radial-gradient(circle at 80% 20%, rgba(109, 74, 255, 0.15), transparent 60%)',
        }}
      />

      <div className="relative flex items-center justify-between text-xs font-mono tracking-wider text-[#777584] dark:text-[#A19DB2]">
        <span>{accentNumber ?? 'PFD · ARCHIVE'}</span>
        <DiceMark className="w-5 h-5 text-[#4930A8] dark:text-[#B9A7FF]" pips={5} />
      </div>

      <div className="relative my-auto py-4">
        <svg viewBox="0 0 220 72" fill="none" className="w-full max-w-[200px] mx-auto opacity-85">
          {variant === 'stage-schematic' ? (
            <>
              <circle cx="110" cy="36" r="28" stroke="#6D4AFF" strokeWidth="1.2" strokeDasharray="3 3" />
              <rect x="92" y="18" width="36" height="36" rx="6" stroke="#4930A8" strokeWidth="1.4" />
              <line x1="20" y1="36" x2="200" y2="36" stroke="#6D4AFF" strokeOpacity="0.35" strokeWidth="1" />
            </>
          ) : variant === 'broadcast-frame' ? (
            <>
              <rect x="30" y="10" width="160" height="52" rx="8" stroke="#6D4AFF" strokeWidth="1.3" />
              <line x1="50" y1="36" x2="170" y2="36" stroke="#4930A8" strokeOpacity="0.4" strokeWidth="1.2" />
              <circle cx="110" cy="36" r="10" stroke="#6D4AFF" strokeWidth="1.3" />
            </>
          ) : (
            <>
              <path d="M24 52 C68 12, 152 60, 196 20" stroke="#6D4AFF" strokeWidth="1.5" />
              <path d="M24 40 C68 62, 152 10, 196 46" stroke="#4930A8" strokeOpacity="0.45" strokeWidth="1.2" />
              <circle cx="110" cy="36" r="5" fill="#6D4AFF" />
            </>
          )}
        </svg>
      </div>

      <div className="relative flex items-center justify-between gap-3 border-t border-[#E6E3EF] dark:border-[#282438] pt-3">
        <span className="text-xs font-medium text-[#22212A] dark:text-[#F4F3F8] truncate">
          {label || alt}
        </span>
        <span className="text-[11px] font-mono text-[#6D4AFF] dark:text-[#B9A7FF] shrink-0">
          2026
        </span>
      </div>
    </div>
  );
}
