import crystalDiceClusterImg from '../../assets/images/crystal_dice_cluster_1797166683495.jpg';
import crystalDiceMacroImg from '../../assets/images/crystal_dice_macro_1797166683875.jpg';

/**
 * Colorless crystal wireframe silhouette SVG (monochrome white glass hairlines only).
 * Used sparsely in empty ambient spaces at very low opacity.
 */
function ColorlessGlassSilhouette({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <polygon
        points="60,10 104,35 60,60 16,35"
        fill="white"
        fillOpacity="0.025"
      />
      <polygon
        points="16,35 60,60 60,110 16,85"
        fill="white"
        fillOpacity="0.015"
      />
      <polygon
        points="104,35 60,60 60,110 104,85"
        fill="white"
        fillOpacity="0.01"
      />
      <polygon
        points="60,10 104,35 104,85 60,110 16,85 16,35"
        stroke="white"
        strokeOpacity="0.22"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      <path
        d="M60 10V60M16 35L60 60M104 35L60 60M60 60V110"
        stroke="white"
        strokeOpacity="0.16"
        strokeWidth="0.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="60" cy="35" r="2.2" fill="white" fillOpacity="0.24" />
      <circle cx="38" cy="60" r="2" fill="white" fillOpacity="0.18" />
      <circle cx="82" cy="72" r="2" fill="white" fillOpacity="0.18" />
    </svg>
  );
}

/**
 * Sparse ambient colorless crystal glass dice placed in selected background zones.
 * Uses mix-blend-screen + grayscale on #050505 black so black pixels disappear cleanly,
 * leaving pure neutral colorless crystal highlights with zero purple tint.
 */
export function CrystalDiceHeroAccent() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-0 overflow-hidden"
    >
      {/* Subtle colorless crystal glass die drifting softly in upper-right hero negative space */}
      <img
        src={crystalDiceMacroImg}
        alt=""
        loading="eager"
        decoding="async"
        className="hidden md:block absolute -top-4 right-[4%] lg:right-[6%] w-48 h-48 lg:w-64 lg:h-64 object-contain mix-blend-screen grayscale opacity-[0.18] blur-[0.75px] rotate-12"
      />
      {/* Quiet distant wireframe crystal silhouette */}
      <ColorlessGlassSilhouette className="hidden lg:block absolute bottom-14 right-[22%] w-16 h-16 opacity-[0.22] -rotate-12" />
    </div>
  );
}

export function CrystalDiceBackgroundLayers() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none fixed inset-0 z-0 overflow-hidden"
    >
      {/* Softly blurred colorless crystal cluster in selected background margin */}
      <img
        src={crystalDiceClusterImg}
        alt=""
        loading="lazy"
        decoding="async"
        className="hidden md:block absolute top-[58%] -left-24 w-[480px] h-[270px] object-cover mix-blend-screen grayscale opacity-[0.11] blur-[2px]"
      />
      {/* Subtle monochrome corner glass silhouette */}
      <ColorlessGlassSilhouette className="hidden xl:block absolute bottom-16 right-[3%] w-24 h-24 opacity-[0.18] rotate-6" />
    </div>
  );
}
