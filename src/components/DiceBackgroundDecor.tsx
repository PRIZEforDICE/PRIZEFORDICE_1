function WireframeDiceSvg({
  className = '',
  pips = 5,
  primaryHex = '#6D4AFF',
  secondaryHex = '#0EA5E9',
  tertiaryHex = '#F43F5E',
}: {
  className?: string;
  pips?: 1 | 3 | 5 | 6;
  primaryHex?: string;
  secondaryHex?: string;
  tertiaryHex?: string;
}) {
  return (
    <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
      {/* Top Isometric Face */}
      <polygon
        points="60,8 106,34 60,60 14,34"
        fill={primaryHex}
        fillOpacity="0.09"
      />
      {/* Left Isometric Face */}
      <polygon
        points="14,34 60,60 60,112 14,86"
        fill={secondaryHex}
        fillOpacity="0.075"
      />
      {/* Right Isometric Face */}
      <polygon
        points="106,34 60,60 60,112 106,86"
        fill={tertiaryHex}
        fillOpacity="0.075"
      />

      {/* Outer beveled isometric cube */}
      <polygon
        points="60,8 106,34 106,86 60,112 14,86 14,34"
        stroke={primaryHex}
        strokeOpacity="0.48"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {/* Inner faceted frame */}
      <polygon
        points="60,18 96,39 96,81 60,102 24,81 24,39"
        stroke={secondaryHex}
        strokeOpacity="0.35"
        strokeWidth="0.9"
        strokeDasharray="3 3"
        strokeLinejoin="round"
      />
      {/* Isometric Inner Edges */}
      <path
        d="M60 8V60M14 34L60 60M106 34L60 60M60 60V112"
        stroke={primaryHex}
        strokeOpacity="0.4"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Top Face Pips */}
      <circle cx="60" cy="34" r="3.2" fill={primaryHex} fillOpacity="0.72" />
      {pips >= 3 && (
        <>
          <circle cx="43" cy="34" r="2.5" fill={secondaryHex} fillOpacity="0.6" />
          <circle cx="77" cy="34" r="2.5" fill={tertiaryHex} fillOpacity="0.6" />
        </>
      )}
      {pips >= 5 && (
        <>
          <circle cx="60" cy="22" r="2.5" fill={secondaryHex} fillOpacity="0.6" />
          <circle cx="60" cy="46" r="2.5" fill={tertiaryHex} fillOpacity="0.6" />
        </>
      )}
      {/* Left Face Pips */}
      <circle cx="31" cy="58" r="2.7" fill={secondaryHex} fillOpacity="0.65" />
      <circle cx="43" cy="78" r="2.7" fill={primaryHex} fillOpacity="0.65" />
      {pips === 6 && <circle cx="37" cy="68" r="2.7" fill={tertiaryHex} fillOpacity="0.65" />}
      {/* Right Face Pips */}
      <circle cx="83" cy="68" r="2.9" fill={tertiaryHex} fillOpacity="0.68" />
      <circle cx="74" cy="80" r="2.4" fill={primaryHex} fillOpacity="0.55" />
      <circle cx="92" cy="56" r="2.4" fill={secondaryHex} fillOpacity="0.55" />
    </svg>
  );
}

function PipConstellationSvg({
  className = '',
  accentA = '#6D4AFF',
  accentB = '#0EA5E9',
  accentC = '#F43F5E',
}: {
  className?: string;
  accentA?: string;
  accentB?: string;
  accentC?: string;
}) {
  return (
    <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
      <rect
        x="8"
        y="8"
        width="64"
        height="64"
        rx="16"
        fill={accentA}
        fillOpacity="0.06"
        stroke={accentA}
        strokeOpacity="0.35"
        strokeWidth="1.2"
        strokeDasharray="4 4"
      />
      <circle cx="24" cy="24" r="3" fill={accentB} fillOpacity="0.65" />
      <circle cx="56" cy="24" r="3" fill={accentC} fillOpacity="0.65" />
      <circle cx="40" cy="40" r="3.4" fill={accentA} fillOpacity="0.8" />
      <circle cx="24" cy="56" r="3" fill={accentC} fillOpacity="0.65" />
      <circle cx="56" cy="56" r="3" fill={accentB} fillOpacity="0.65" />
    </svg>
  );
}

export function DiceBackgroundDecor() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none transform-gpu [contain:strict]"
    >
      {/* Top-right PRIZE Violet + DICEBLUE Cyan Aura (pure radial gradient, zero filter blur repaint) */}
      <div
        className="absolute -top-40 -right-28 w-[640px] h-[620px] rounded-full opacity-70 dark:opacity-35"
        style={{
          background:
            'radial-gradient(circle, rgba(109,74,255,0.14) 0%, rgba(14,165,233,0.09) 44%, transparent 72%)',
        }}
      />

      {/* Mid-left DICERED Rose + Magenta Aura */}
      <div
        className="absolute top-[36%] -left-40 w-[560px] h-[560px] rounded-full opacity-65 dark:opacity-30"
        style={{
          background:
            'radial-gradient(circle, rgba(244,63,94,0.1) 0%, rgba(217,70,239,0.08) 46%, transparent 72%)',
        }}
      />

      {/* Bottom Amber + Emerald + Violet Prism Aura */}
      <div
        className="absolute -bottom-44 right-[12%] w-[640px] h-[540px] rounded-full opacity-60 dark:opacity-30"
        style={{
          background:
            'radial-gradient(circle, rgba(14,165,233,0.1) 0%, rgba(16,185,129,0.07) 40%, rgba(109,74,255,0.08) 64%, transparent 76%)',
        }}
      />

      {/* Dual-Tone Dice Pip Matrix Grid */}
      <div
        className="absolute inset-0 opacity-[0.42] dark:opacity-[0.2]"
        style={{
          backgroundImage:
            'radial-gradient(rgba(109, 74, 255, 0.17) 1.3px, transparent 1.3px), radial-gradient(rgba(14, 165, 233, 0.14) 1.15px, transparent 1.15px)',
          backgroundSize: '36px 36px',
          backgroundPosition: '0 0, 18px 18px',
        }}
      />

      {/* Floating Colorful Isometric 3D Dice Motifs (CSS GPU-only translate3d/rotate) */}
      <div className="hidden sm:block absolute top-24 right-[4%] opacity-75 dark:opacity-65 pfd-bg-float-a will-change-transform">
        <WireframeDiceSvg
          className="w-32 h-32 lg:w-40 lg:h-40"
          pips={5}
          primaryHex="#6D4AFF"
          secondaryHex="#0EA5E9"
          tertiaryHex="#F43F5E"
        />
      </div>

      <div className="hidden xl:block absolute top-[22%] left-[2.5%] opacity-70 dark:opacity-55 pfd-bg-float-b will-change-transform">
        <PipConstellationSvg
          className="w-20 h-20"
          accentA="#D946EF"
          accentB="#0EA5E9"
          accentC="#F59E0B"
        />
      </div>

      <div className="hidden md:block absolute top-[48%] left-[2.5%] opacity-70 dark:opacity-60 pfd-bg-float-c will-change-transform">
        <WireframeDiceSvg
          className="w-28 h-28 lg:w-36 lg:h-36"
          pips={6}
          primaryHex="#0EA5E9"
          secondaryHex="#10B981"
          tertiaryHex="#6D4AFF"
        />
      </div>

      <div className="hidden lg:block absolute bottom-[12%] right-[6%] opacity-70 dark:opacity-60 pfd-bg-float-d will-change-transform">
        <WireframeDiceSvg
          className="w-28 h-28 lg:w-32 lg:h-32"
          pips={3}
          primaryHex="#F43F5E"
          secondaryHex="#F59E0B"
          tertiaryHex="#D946EF"
        />
      </div>

      <div className="hidden xl:block absolute bottom-[28%] right-[2.5%] opacity-60 dark:opacity-50 pfd-bg-float-e will-change-transform">
        <PipConstellationSvg
          className="w-16 h-16"
          accentA="#10B981"
          accentB="#6D4AFF"
          accentC="#0EA5E9"
        />
      </div>
    </div>
  );
}
