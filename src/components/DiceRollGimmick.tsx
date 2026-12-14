import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Dices,
  Move3d,
  Sparkles,
} from 'lucide-react';
import { PointerEvent, useEffect, useRef, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { DiceRollPick } from '../types/cms';
import { DICE_SPECTRUM, DiceFace, DiceMark } from './DiceMark';
import { PageCustomBlocks, usePageContent } from './PageCustomBlocks';
import { SmartMedia } from './SmartMedia';

interface DiceRollGimmickProps {
  picks: DiceRollPick[];
  onNavigate: (path: string) => void;
}

const CUBE_ROTATIONS: Record<number, { x: number; y: number }> = {
  1: { x: 0, y: 0 },
  2: { x: -90, y: 0 },
  3: { x: 0, y: -90 },
  4: { x: 0, y: 90 },
  5: { x: 90, y: 0 },
  6: { x: 0, y: 180 },
};

const PIP_POSITIONS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

function DiceFacePips({
  face,
  isActive,
  variant,
}: {
  face: number;
  isActive: boolean;
  variant: 'violet' | 'cyan';
}) {
  const active = PIP_POSITIONS[face] ?? [4];
  const pipRing =
    variant === 'violet'
      ? 'ring-[#D5C9FF]/70 shadow-[0_0_16px_rgba(255,255,255,0.95),0_0_28px_rgba(109,74,255,0.85)]'
      : 'ring-sky-200/75 shadow-[0_0_16px_rgba(255,255,255,0.95),0_0_28px_rgba(14,165,233,0.85)]';

  return (
    <div className="relative grid grid-cols-3 grid-rows-3 gap-2 w-full h-full p-4 sm:p-5 select-none">
      {/* Precision inner chamfer bevel */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-2 rounded-[18px] border transition-colors duration-300 ${
          isActive ? 'border-white/60' : 'border-white/25'
        }`}
      />
      {/* Diagonal glass specular reflection */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[24px] bg-gradient-to-br from-white/35 via-transparent to-black/20"
      />
      {/* Engraved micro corner numeral */}
      <span className="pointer-events-none absolute top-2.5 left-3 text-[8px] font-mono font-bold tracking-widest text-white/65 tabular-nums">
        0{face}
      </span>

      {Array.from({ length: 9 }).map((_, idx) => {
        const lit = active.includes(idx);
        return (
          <div key={idx} className="relative z-10 flex items-center justify-center">
            {lit && (
              <span
                className={`w-3.5 h-3.5 rounded-full transition-[transform,background-color,box-shadow] duration-200 flex items-center justify-center ${
                  isActive
                    ? `bg-white ${pipRing} scale-105 ring-2`
                    : 'bg-white/92 shadow-[0_0_8px_rgba(255,255,255,0.65)] ring-1 ring-white/35'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    variant === 'violet' ? 'bg-[#EFEAFF]' : 'bg-sky-100'
                  }`}
                />
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

function InteractiveCube({
  faceNumber,
  spinTurns,
  dragAngles,
  hoverTilt,
  isRolling,
  isDraggingCube,
  pulseKey,
  variant,
  delay = 0,
}: {
  faceNumber: DiceFace;
  spinTurns: number;
  dragAngles: { x: number; y: number };
  hoverTilt: { x: number; y: number };
  isRolling: boolean;
  isDraggingCube: boolean;
  pulseKey: number;
  variant: 'violet' | 'cyan';
  delay?: number;
}) {
  const cubeSize = 148;
  const half = cubeSize / 2;
  const coreSize = 70;
  const coreHalf = coreSize / 2;

  const targetRotation = CUBE_ROTATIONS[faceNumber] ?? CUBE_ROTATIONS[1];
  const direction = variant === 'violet' ? 1 : -1;
  const finalRotateX =
    targetRotation.x + spinTurns * 360 * direction + (isRolling ? 0 : dragAngles.x + hoverTilt.x);
  const finalRotateY =
    targetRotation.y + spinTurns * 360 + (isRolling ? 0 : dragAngles.y + hoverTilt.y);

  const coreFaceCls =
    variant === 'violet'
      ? 'from-[#C4B1FF]/80 via-[#6D4AFF]/70 to-[#D946EF]/75 border-[#EFEAFF]/70 shadow-[0_0_24px_rgba(109,74,255,0.6)]'
      : 'from-[#7DD3FC]/80 via-[#0EA5E9]/70 to-[#F43F5E]/70 border-sky-100/70 shadow-[0_0_24px_rgba(14,165,233,0.6)]';

  const activeFaceCls =
    variant === 'violet'
      ? 'bg-gradient-to-br from-[#6D4AFF]/92 via-[#5635E0]/90 to-[#C026D3]/88 border-2 border-white/85 shadow-[inset_0_0_24px_rgba(255,255,255,0.35),0_22px_48px_-10px_rgba(109,74,255,0.55)]'
      : 'bg-gradient-to-br from-[#0EA5E9]/92 via-[#2563EB]/88 to-[#F43F5E]/86 border-2 border-white/85 shadow-[inset_0_0_24px_rgba(255,255,255,0.35),0_22px_48px_-10px_rgba(14,165,233,0.52)]';

  const passiveFaceCls =
    variant === 'violet'
      ? 'bg-gradient-to-br from-[#5B3CE6]/88 via-[#3B239A]/90 to-[#86198F]/82 border border-white/40 shadow-[inset_0_0_16px_rgba(213,201,255,0.22),0_16px_34px_-10px_rgba(73,48,168,0.45)]'
      : 'bg-gradient-to-br from-[#0284C7]/88 via-[#1D4ED8]/88 to-[#BE123C]/80 border border-white/40 shadow-[inset_0_0_16px_rgba(186,230,253,0.25),0_16px_34px_-10px_rgba(14,165,233,0.4)]';

  const ringBorderCls =
    variant === 'violet' ? 'border-[#6D4AFF]/45' : 'border-sky-500/45';
  const shockwaveCls =
    variant === 'violet' ? 'border-[#6D4AFF]/75' : 'border-sky-400/75';
  const shadowColor =
    variant === 'violet'
      ? 'radial-gradient(ellipse at center, rgba(109,74,255,0.5) 0%, rgba(217,70,239,0.18) 55%, transparent 82%)'
      : 'radial-gradient(ellipse at center, rgba(14,165,233,0.48) 0%, rgba(244,63,94,0.16) 55%, transparent 82%)';

  return (
    <div
      className="relative w-[176px] sm:w-[196px] h-[245px] flex flex-col items-center justify-center"
      style={{ perspective: '1000px' }}
    >
      {/* Orbital Floor Pedestal Ring */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-3 w-48 h-48 flex items-center justify-center"
        style={{ transform: 'rotateX(74deg)' }}
      >
        <motion.div
          animate={{ rotate: variant === 'violet' ? 360 : -360 }}
          transition={{ duration: 22, repeat: Infinity, ease: 'linear' }}
          className={`w-44 h-44 rounded-full border border-dashed ${ringBorderCls} flex items-center justify-center`}
        >
          <div className={`w-32 h-32 rounded-full border ${ringBorderCls}`} />
        </motion.div>
      </div>

      {/* Expanding Shockwave Pulse */}
      <motion.div
        key={`pulse-${variant}-${pulseKey}`}
        initial={{ scale: 0.4, opacity: 0.85 }}
        animate={{ scale: 2.1, opacity: 0 }}
        transition={{ duration: 0.85, delay, ease: [0.16, 1, 0.3, 1] }}
        style={{ transform: 'rotateX(74deg)' }}
        className={`pointer-events-none absolute bottom-10 w-32 h-32 rounded-full border-2 ${shockwaveCls}`}
      />

      {/* Parabolic Jump + Floating Physics Wrapper */}
      <motion.div
        animate={
          isRolling
            ? { y: [0, -54, 5, -12, 0], scale: [1, 1.07, 0.97, 1.02, 1] }
            : { y: variant === 'violet' ? [0, -7, 0] : [-4, 4, -4] }
        }
        transition={
          isRolling
            ? {
                duration: 0.85,
                delay,
                times: [0, 0.35, 0.65, 0.82, 1],
                ease: [0.22, 1, 0.36, 1],
              }
            : { duration: variant === 'violet' ? 4.2 : 4.8, repeat: Infinity, ease: 'easeInOut' }
        }
        style={{ transformStyle: 'preserve-3d' }}
        className="relative -mt-4"
      >
        <motion.div
          animate={{
            rotateX: finalRotateX,
            rotateY: finalRotateY,
          }}
          transition={
            isDraggingCube
              ? { type: 'spring', stiffness: 320, damping: 28, mass: 0.4 }
              : { type: 'spring', stiffness: 76, damping: 13, mass: 1.05, delay }
          }
          style={{
            width: `${cubeSize}px`,
            height: `${cubeSize}px`,
            transformStyle: 'preserve-3d',
          }}
          className="relative"
        >
          {/* Suspended Inner Glowing Crystal Core */}
          <div
            aria-hidden="true"
            style={{
              width: `${coreSize}px`,
              height: `${coreSize}px`,
              left: `${(cubeSize - coreSize) / 2}px`,
              top: `${(cubeSize - coreSize) / 2}px`,
              transformStyle: 'preserve-3d',
            }}
            className="pointer-events-none absolute"
          >
            {[
              `translateZ(${coreHalf}px)`,
              `rotateY(180deg) translateZ(${coreHalf}px)`,
              `rotateY(90deg) translateZ(${coreHalf}px)`,
              `rotateY(-90deg) translateZ(${coreHalf}px)`,
              `rotateX(90deg) translateZ(${coreHalf}px)`,
              `rotateX(-90deg) translateZ(${coreHalf}px)`,
            ].map((tr, i) => (
              <div
                key={i}
                style={{ transform: tr }}
                className={`absolute inset-0 rounded-xl bg-gradient-to-br border ${coreFaceCls}`}
              />
            ))}
          </div>

          {/* Outer 6 Precision Die Faces */}
          {[
            { face: 1, transform: `translateZ(${half}px)` },
            { face: 6, transform: `rotateY(180deg) translateZ(${half}px)` },
            { face: 3, transform: `rotateY(90deg) translateZ(${half}px)` },
            { face: 4, transform: `rotateY(-90deg) translateZ(${half}px)` },
            { face: 2, transform: `rotateX(90deg) translateZ(${half}px)` },
            { face: 5, transform: `rotateX(-90deg) translateZ(${half}px)` },
          ].map((side) => {
            const isActiveFace = side.face === faceNumber;
            return (
              <div
                key={side.face}
                style={{ transform: side.transform, backfaceVisibility: 'hidden' }}
                className={`absolute inset-0 rounded-[24px] transition-shadow duration-300 ${
                  isActiveFace ? activeFaceCls : passiveFaceCls
                }`}
              >
                <DiceFacePips face={side.face} isActive={isActiveFace} variant={variant} />
              </div>
            );
          })}
        </motion.div>
      </motion.div>

      {/* Dynamic Ground Glow Shadow */}
      <motion.div
        aria-hidden="true"
        animate={
          isRolling
            ? { scale: [1, 0.58, 1.08, 0.85, 1], opacity: [0.72, 0.28, 0.82, 0.55, 0.72] }
            : { scale: [1, 0.92, 1], opacity: [0.68, 0.52, 0.68] }
        }
        transition={
          isRolling
            ? { duration: 0.85, delay, times: [0, 0.35, 0.65, 0.82, 1] }
            : { duration: 4.4, repeat: Infinity, ease: 'easeInOut' }
        }
        className="pointer-events-none absolute bottom-7 w-36 h-5 rounded-full"
        style={{ background: shadowColor }}
      />
    </div>
  );
}

export function DiceRollGimmick({ picks, onNavigate }: DiceRollGimmickProps) {
  const { isEn } = useLanguage();
  const [index, setIndex] = useState(0);
  const [primaryFace, setPrimaryFace] = useState<DiceFace>(() => {
    const firstFace = picks[0]?.face;
    return firstFace && firstFace >= 1 && firstFace <= 6 ? (firstFace as DiceFace) : 1;
  });
  const [companionFace, setCompanionFace] = useState<DiceFace>(5);
  const [spinTurns, setSpinTurns] = useState(0);
  const [pulseKey, setPulseKey] = useState(0);
  const [isRolling, setIsRolling] = useState(false);

  // Grab-to-spin 3D rotation + hover parallax
  const [dragAngles, setDragAngles] = useState({ x: -16, y: 20 });
  const [hoverTilt, setHoverTilt] = useState({ x: 0, y: 0 });
  const [isDraggingCube, setIsDraggingCube] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; ax: number; ay: number; moved: boolean } | null>(
    null
  );
  const rollTimeoutRef = useRef<number | null>(null);
  const pointerRafRef = useRef<number | null>(null);
  const pendingPointerRef = useRef<{
    nx: number;
    ny: number;
    clientX: number;
    clientY: number;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (rollTimeoutRef.current) window.clearTimeout(rollTimeoutRef.current);
      if (pointerRafRef.current !== null) window.cancelAnimationFrame(pointerRafRef.current);
    };
  }, []);

  const pageContent = usePageContent('dice-roll', {
    eyebrow: 'INTERACTIVE 2-DICE STAGE · PRIZE FOR DICE',
    heading: isEn ? "Roll the Dice & Pick Today's Highlight!" : 'มาทอยลูกเต๋าคู่กับน้องเว็บไพรซ์กันค้าบ!',
    subtitle: isEn
      ? "Let's roll the dice together to discover a random DICE highlight for P'PRIZE."
      : 'ลองกดทอยลูกเต๋าคู่ 3 มิติ เพื่อสุ่มเปิดไฮไลต์น่ารัก ๆ ของน้องไดซ์กันเลยค้าบ',
  });

  const activePicks = picks;
  if (pageContent.isHidden || activePicks.length === 0) return null;

  const safeIndex = index % activePicks.length;
  const current = activePicks[safeIndex];
  const faceA = primaryFace;
  const faceB = companionFace;
  const totalSum = faceA + faceB;
  const isSpecialRoll = faceA === faceB || totalSum === 7;
  const activeSpectrum = DICE_SPECTRUM[faceA];

  const triggerRoll = (nextIndex: number) => {
    if (rollTimeoutRef.current) window.clearTimeout(rollTimeoutRef.current);
    setIsRolling(true);
    setDragAngles({ x: 0, y: 0 });
    setSpinTurns((prev) => prev + 2);
    setPulseKey((prev) => prev + 1);
    setIndex(nextIndex);
    setPrimaryFace((Math.floor(Math.random() * 6) + 1) as DiceFace);
    setCompanionFace((Math.floor(Math.random() * 6) + 1) as DiceFace);
    rollTimeoutRef.current = window.setTimeout(() => {
      setIsRolling(false);
    }, 920);
  };

  const handleRoll = () => {
    if (activePicks.length <= 1) {
      triggerRoll(0);
      return;
    }
    const candidates = activePicks
      .map((_, i) => i)
      .filter((i) => i !== safeIndex);
    const next = candidates[Math.floor(Math.random() * candidates.length)];
    triggerRoll(next);
  };

  const handleStagePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!e.isPrimary) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is rejected on mobile
    }
    setIsDraggingCube(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      ax: dragAngles.x,
      ay: dragAngles.y,
      moved: false,
    };
  };

  const handleStagePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    pendingPointerRef.current = {
      nx: ((e.clientX - rect.left) / rect.width - 0.5) * 2,
      ny: ((e.clientY - rect.top) / rect.height - 0.5) * 2,
      clientX: e.clientX,
      clientY: e.clientY,
    };

    if (pointerRafRef.current !== null) return;
    pointerRafRef.current = window.requestAnimationFrame(() => {
      pointerRafRef.current = null;
      const latest = pendingPointerRef.current;
      if (!latest) return;
      setHoverTilt({ x: -latest.ny * 9, y: latest.nx * 11 });

      if (!dragStartRef.current) return;
      const dx = latest.clientX - dragStartRef.current.x;
      const dy = latest.clientY - dragStartRef.current.y;
      if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
        dragStartRef.current.moved = true;
      }
      setDragAngles({
        x: dragStartRef.current.ax - dy * 0.65,
        y: dragStartRef.current.ay + dx * 0.65,
      });
    });
  };

  const releaseStageDrag = (el: HTMLDivElement, pointerId?: number) => {
    dragStartRef.current = null;
    setIsDraggingCube(false);
    if (typeof pointerId === 'number') {
      try {
        if (typeof el.hasPointerCapture !== 'function' || el.hasPointerCapture(pointerId)) {
          el.releasePointerCapture(pointerId);
        }
      } catch {
        // Ignore if not captured
      }
    }
  };

  const handleStagePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    const wasClick = !dragStartRef.current.moved;
    releaseStageDrag(e.currentTarget, e.pointerId);
    if (wasClick) {
      handleRoll();
    }
  };

  const handleStagePointerCancel = (e: PointerEvent<HTMLDivElement>) => {
    if (pointerRafRef.current !== null) {
      window.cancelAnimationFrame(pointerRafRef.current);
      pointerRafRef.current = null;
    }
    pendingPointerRef.current = null;
    setHoverTilt({ x: 0, y: 0 });
    releaseStageDrag(e.currentTarget, e.pointerId);
  };

  return (
    <section
      aria-label="INTERACTIVE DICE STAGE"
      className="pfd-cv-section relative w-full overflow-hidden bg-gradient-to-br from-[#F8F5FF] via-[#FDFBFF] to-[#EFF7FF] dark:from-[#120E20] dark:via-[#161229] dark:to-[#0F1729] text-[#22212A] dark:text-[#F4F3F8] py-10 sm:py-20 lg:py-24 border-y border-[#E6E3EF] dark:border-[#282438]"
    >
      {/* Unified Prismatic Ambient Lighting (Pure radial gradients — smooth scroll) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-36 left-[8%] w-[560px] h-[460px] opacity-75 dark:opacity-45"
        style={{
          background:
            'radial-gradient(circle, rgba(109,74,255,0.16) 0%, rgba(217,70,239,0.08) 46%, transparent 72%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-36 right-[6%] w-[560px] h-[460px] opacity-75 dark:opacity-45"
        style={{
          background:
            'radial-gradient(circle, rgba(14,165,233,0.16) 0%, rgba(244,63,94,0.08) 46%, transparent 72%)',
        }}
      />

      {/* Perspective Architectural Stage Floor Grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[56%] opacity-[0.22] dark:opacity-[0.18]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(109,74,255,0.32) 1px, transparent 1px), linear-gradient(to bottom, rgba(14,165,233,0.28) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
          transform: 'perspective(760px) rotateX(68deg) scale(1.45)',
          transformOrigin: 'bottom center',
          maskImage: 'linear-gradient(to top, black 12%, transparent 90%)',
        }}
      />

      <div className="relative z-10 max-w-7xl mx-auto px-3.5 sm:px-6 space-y-6 sm:space-y-9">
        {/* Clean Editorial Header + Tactile Colorful Pip Face Dock */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-[11px] font-semibold tracking-[0.2em] uppercase text-[#6D4AFF] dark:text-[#B9A7FF]">
              <DiceMark className="w-4 h-4" pips={faceA} colorful />
              <DiceMark className="w-4 h-4" pips={faceB} colorful />
              <span>{pageContent.eyebrow}</span>
            </div>
            <h2 className="text-xl sm:text-2xl lg:text-3xl font-bold tracking-tight text-[#22212A] dark:text-[#F4F3F8]">
              {pageContent.heading}
            </h2>
            {pageContent.subtitle && (
              <p className="text-xs sm:text-sm text-[#777584] dark:text-[#A19DB2]">
                {pageContent.subtitle}
              </p>
            )}
          </div>

          {/* Random Roll Pool Badge */}
          <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-white/95 dark:bg-[#1A162B]/95 border border-[#E6E3EF] dark:border-[#2E2945] shadow-xs text-xs font-semibold text-[#4930A8] dark:text-[#D5C9FF]">
            <Dices className="w-4 h-4 text-[#6D4AFF] dark:text-[#B9A7FF]" />
            <span className="tabular-nums">
              {isEn
                ? `Randomizing 1 of ${activePicks.length} highlights`
                : `สุ่มเปิดจากไฮไลต์ทั้งหมด ${activePicks.length} รายการ`}
            </span>
          </div>
        </div>

        {/* Main Stage Split: Two 3D Grab-and-Spin Prism Dice + Harmonized Spotlight Showcase */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left Stage: Dual 3D Prism Dice */}
          <div className="lg:col-span-6 flex flex-col items-center justify-center space-y-5">
            <div
              onPointerDown={handleStagePointerDown}
              onPointerMove={handleStagePointerMove}
              onPointerUp={handleStagePointerUp}
              onPointerCancel={handleStagePointerCancel}
              onPointerLeave={() => {
                if (pointerRafRef.current !== null) {
                  window.cancelAnimationFrame(pointerRafRef.current);
                  pointerRafRef.current = null;
                }
                pendingPointerRef.current = null;
                setHoverTilt({ x: 0, y: 0 });
                if (isDraggingCube) {
                  setIsDraggingCube(false);
                  dragStartRef.current = null;
                }
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleRoll();
                }
              }}
              aria-label={
                isEn
                  ? 'Drag to spin both 3D dice or click to roll'
                  : 'ลากค้างเพื่อหมุนดูลูกเต๋า 2 ลูกแบบ 3 มิติ หรือคลิกเพื่อทอย'
              }
              className={`relative w-full max-w-[460px] py-4 px-2 rounded-3xl bg-white/85 dark:bg-[#18132B]/85 border border-[#E6E3EF]/90 dark:border-[#2C2545] shadow-[0_24px_60px_-24px_rgba(109,74,255,0.22)] flex flex-col items-center justify-center select-none touch-none ${
                isDraggingCube ? 'cursor-grabbing' : 'cursor-grab'
              } focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6D4AFF]`}
            >
              {/* Dual Dice Row */}
              <div className="flex items-center justify-center gap-2 sm:gap-5">
                <InteractiveCube
                  faceNumber={faceA}
                  spinTurns={spinTurns}
                  dragAngles={dragAngles}
                  hoverTilt={hoverTilt}
                  isRolling={isRolling}
                  isDraggingCube={isDraggingCube}
                  pulseKey={pulseKey}
                  variant="violet"
                  delay={0}
                />
                <InteractiveCube
                  faceNumber={faceB}
                  spinTurns={spinTurns}
                  dragAngles={{ x: -dragAngles.x * 0.85, y: dragAngles.y + 18 }}
                  hoverTilt={{ x: hoverTilt.x, y: -hoverTilt.y }}
                  isRolling={isRolling}
                  isDraggingCube={isDraggingCube}
                  pulseKey={pulseKey}
                  variant="cyan"
                  delay={0.07}
                />
              </div>

              {/* Dual Roll Live Result Bar */}
              <div className="mt-1 inline-flex flex-wrap items-center justify-center gap-2.5 px-4 py-2 rounded-2xl bg-white/90 dark:bg-[#120F1F]/90 border border-[#E6E3EF] dark:border-[#2E2846] text-xs font-semibold shadow-xs">
                <span className="inline-flex items-center gap-1.5 text-[#6D4AFF] dark:text-[#B9A7FF]">
                  <DiceMark className="w-4 h-4" pips={faceA} colorful />
                  <span className="tabular-nums">DICE 1: {faceA}</span>
                </span>
                <span className="text-[#9E98B3]">+</span>
                <span className="inline-flex items-center gap-1.5 text-sky-600 dark:text-sky-400">
                  <DiceMark className="w-4 h-4" pips={faceB} colorful />
                  <span className="tabular-nums">DICE 2: {faceB}</span>
                </span>
                <span className="text-[#9E98B3]">=</span>
                <span className="px-2.5 py-0.5 rounded-lg bg-gradient-to-r from-[#6D4AFF] via-[#D946EF] to-[#0EA5E9] text-white font-bold tabular-nums">
                  {totalSum}
                </span>
                {isSpecialRoll && (
                  <span className="text-[11px] font-bold text-rose-500 dark:text-rose-400">
                    {faceA === faceB ? '★ DOUBLE!' : '★ LUCKY 7!'}
                  </span>
                )}
              </div>
            </div>

            {/* Primary Roll CTA + Drag Hint */}
            <div className="text-center space-y-2">
              <button
                type="button"
                onClick={handleRoll}
                className="inline-flex items-center gap-2.5 px-8 py-3.5 rounded-full bg-gradient-to-r from-[#6D4AFF]/90 via-[#8B5CF6]/90 to-[#0EA5E9]/90 hover:opacity-95 text-white text-sm font-bold shadow-[0_14px_34px_-8px_rgba(109,74,255,0.55)] transition-transform active:scale-95 cursor-pointer"
              >
                <Dices className="w-4 h-4" />
                <span>{isEn ? 'ROLL 2 DICE' : 'ทอยลูกเต๋า 2 ลูก · ROLL 2 DICE'}</span>
                <Sparkles className="w-3.5 h-3.5" />
              </button>
              <p className="flex items-center justify-center gap-1.5 text-xs text-[#6A6778] dark:text-[#A5A0B8]">
                <Move3d className="w-3.5 h-3.5 text-[#6D4AFF] dark:text-[#B9A7FF]" />
                <span>
                  {isEn
                    ? 'Drag the dice to inspect both cubes in 3D or tap to roll'
                    : 'จับลากที่ลูกเต๋าเพื่อหมุนดูทั้ง 2 ลูกแบบ 3 มิติ หรือคลิกเพื่อทอยพร้อมกัน'}
                </span>
              </p>
            </div>
          </div>

          {/* Right Stage: Harmonized Spotlight Reveal Card */}
          <div className="lg:col-span-6">
            <AnimatePresence mode="wait">
              <motion.div
                key={current.id}
                initial={{ opacity: 0, y: 16, scale: 0.985 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -12, scale: 0.985 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                className="relative rounded-3xl bg-white/98 dark:bg-[#161224]/98 border border-[#E6E3EF] dark:border-[#2C2645] p-6 sm:p-8 shadow-[0_26px_60px_-20px_rgba(109,74,255,0.2)] dark:shadow-[0_32px_72px_-20px_rgba(0,0,0,0.7)] grid grid-cols-1 md:grid-cols-12 gap-6 items-stretch overflow-hidden"
              >
                {/* Top Prismatic Face Accent Bar */}
                <div
                  aria-hidden="true"
                  className={`absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r ${activeSpectrum.gradient}`}
                />

                {/* Subtle matching corner aura */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-20 -right-20 w-56 h-56 rounded-full opacity-15"
                  style={{
                    background: `radial-gradient(circle, ${activeSpectrum.hex} 0%, transparent 70%)`,
                  }}
                />

                {current.accentImage && (
                  <div className="md:col-span-5 aspect-[4/3] md:aspect-auto md:min-h-[260px] rounded-2xl overflow-hidden border border-[#E6E3EF] dark:border-[#2C2645] bg-[#F4F1FF] dark:bg-[#0C0818] relative group">
                    <SmartMedia
                      src={current.accentImage}
                      alt={current.title}
                      optWidth={480}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  </div>
                )}

                <div
                  className={`${
                    current.accentImage ? 'md:col-span-7' : 'md:col-span-12'
                  } relative z-10 flex flex-col justify-between space-y-5 pt-1`}
                >
                  <div className="space-y-3">
                    <div className={`flex items-center gap-2.5 text-xs font-semibold tracking-wider ${activeSpectrum.text}`}>
                      <DiceMark className="w-4 h-4" pips={faceA} colorful />
                      <span className="tabular-nums">FACE 0{faceA}</span>
                      <span aria-hidden="true" className="opacity-35">
                        ·
                      </span>
                      <span>{current.category}</span>
                    </div>

                    <h3 className="text-2xl sm:text-3xl font-bold leading-snug text-[#22212A] dark:text-[#F4F3F8] [text-wrap:balance]">
                      {current.title}
                    </h3>

                    <p className="text-sm sm:text-[15px] text-[#5F5B70] dark:text-[#B4AFC8] leading-relaxed">
                      {current.note}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-[#E6E3EF] dark:border-[#282438] flex items-center justify-between gap-4">
                    {current.targetPath.startsWith('http') ? (
                      <a
                        href={current.targetPath}
                        target="_blank"
                        rel="noreferrer"
                        className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r ${activeSpectrum.gradient} hover:opacity-92 text-white text-xs sm:text-sm font-bold shadow-md transition-opacity cursor-pointer`}
                      >
                        <span>{current.ctaLabel}</span>
                        <ArrowRight className="w-4 h-4" />
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onNavigate(current.targetPath)}
                        className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r ${activeSpectrum.gradient} hover:opacity-92 text-white text-xs sm:text-sm font-bold shadow-md transition-opacity cursor-pointer`}
                      >
                        <span>{current.ctaLabel}</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    )}

                    <span className="text-[11px] font-mono tabular-nums text-[#777584] dark:text-[#A19DB2]">
                      {String(safeIndex + 1).padStart(2, '0')} / {String(activePicks.length).padStart(2, '0')}
                    </span>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        <PageCustomBlocks pageKey="dice-roll" onNavigate={onNavigate} />
      </div>
    </section>
  );
}
