import { PointerEvent, TouchEvent, useCallback, useEffect, useMemo, useRef } from 'react';
import type { GalaxyColorTone, GalaxyMessageStar } from '../../types/galaxy';

export interface GalaxyLaunchRequest {
  star: GalaxyMessageStar;
  nonce: number;
}

interface GalaxyCanvasProps {
  stars: GalaxyMessageStar[];
  activeStarId: string | null;
  launchRequest: GalaxyLaunchRequest | null;
  remoteArrivalRequest?: GalaxyLaunchRequest | null;
  entrySeqNonce: number;
  resetViewNonce: number;
  zoomTarget: number | null;
  highlightedStarId: string | null;
  reducedMotion: boolean;
  onSelectStar: (star: GalaxyMessageStar) => void;
  onCameraZoomReport?: (zoom: number) => void;
  onOrientationReport?: (yawDeg: number) => void;
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface FixedStar2D {
  nx: number;
  ny: number;
  radius: number;
  twinkleSpeed: number;
  phase: number;
  color: string;
}

interface FixedConstellation2D {
  points: { nx: number; ny: number }[];
  phase: number;
  speed: number;
}

interface CoreOrb3D {
  radius: number;
  angle: number;
  speed: number;
  yOffset: number;
  size: number;
  color: string;
}

interface ShootingStar {
  sx: number;
  sy: number;
  vx: number;
  vy: number;
  startedAt: number;
  duration: number;
  color: string;
}

interface TapSparkle {
  x: number;
  y: number;
  startedAt: number;
  items: { angle: number; dist: number; size: number; color: string }[];
}

interface BurstParticle {
  angle: number;
  speed: number;
  size: number;
  curve: number;
  kind: 'dot' | 'star4';
  color: string;
}

interface StarBurstEffect {
  starId: string;
  startedAt: number;
  tone: GalaxyColorTone;
  particles: BurstParticle[];
}

interface LaunchSpark {
  pos: Vec3;
  vel: Vec3;
  bornAt: number;
  life: number;
  size: number;
  color: string;
}

interface ActiveLaunchFlight {
  star: GalaxyMessageStar;
  startedAt: number;
  duration: number;
  startPos: Vec3;
  ctrl1: Vec3;
  ctrl2: Vec3;
  trail: { pos: Vec3; bornAt: number }[];
  sparks: LaunchSpark[];
}

interface EntryWaveEffect {
  startedAt: number;
  duration: number;
  rays: { angle: number; dist0: number; speed: number; size: number; color: string }[];
}

const BASE_RING_RADIUS = 215;
const RING_RADIUS_STEP = 78;
const MIN_DISPLAY_RINGS = 6;
const CCW_CAMERA_DRIFT_SPEED = 0.000046; // serene continuous counter-clockwise rotation (rad/ms)

function getGalaxyMinZoom(maxRadius: number): number {
  return Math.min(0.08, Math.max(0.04, 150 / Math.max(1, maxRadius)));
}

function getRingCapacity(ringIdx: number): number {
  return Math.max(3, Math.floor(3 + ringIdx * 1.6));
}

function getRingRadius(ringIdx: number): number {
  return BASE_RING_RADIUS + ringIdx * RING_RADIUS_STEP;
}

function getRingOrbitSpeed(ringIdx: number): number {
  const r = getRingRadius(ringIdx);
  return 0.000056 * Math.pow(BASE_RING_RADIUS / r, 0.45);
}

function pickSpreadSlotOrder(capacity: number): number[] {
  const order: number[] = [];
  const used = new Set<number>();
  if (capacity <= 0) return [0];
  order.push(0);
  used.add(0);

  while (order.length < capacity) {
    let bestSlot = 0;
    let bestDist = -1;
    for (let s = 0; s < capacity; s++) {
      if (used.has(s)) continue;
      let minDist = capacity;
      for (const u of used) {
        const raw = Math.abs(s - u);
        const circ = Math.min(raw, capacity - raw);
        if (circ < minDist) minDist = circ;
      }
      if (minDist > bestDist) {
        bestDist = minDist;
        bestSlot = s;
      }
    }
    order.push(bestSlot);
    used.add(bestSlot);
  }
  return order;
}

interface StarOrbitSlot {
  ringIdx: number;
  orbitRadius: number;
  baseAngle: number;
  orbitSpeed: number;
  sizeSeed: number;
  bobPhase: number;
}

interface GalaxyOrbitLayout {
  placements: Map<string, StarOrbitSlot>;
  ringCount: number;
  maxRadius: number;
}

function buildGalaxyOrbitLayout(stars: GalaxyMessageStar[]): GalaxyOrbitLayout {
  // Sort oldest-first so existing stars keep their assigned ring & slot when new stars arrive
  const ordered = [...stars].sort((a, b) => {
    const cmp = a.createdAt.localeCompare(b.createdAt);
    return cmp !== 0 ? cmp : a.id.localeCompare(b.id);
  });

  const placements = new Map<string, StarOrbitSlot>();
  const ringCounts: number[] = Array(MIN_DISPLAY_RINGS).fill(0);
  const ringSlotOrders = new Map<number, number[]>();
  const getOrder = (r: number) => {
    let cached = ringSlotOrders.get(r);
    if (!cached) {
      cached = pickSpreadSlotOrder(getRingCapacity(r));
      ringSlotOrders.set(r, cached);
    }
    return cached;
  };

  let maxAssignedRing = MIN_DISPLAY_RINGS - 1;

  for (let i = 0; i < ordered.length; i++) {
    const totalCap = ringCounts.reduce((acc, _c, rIdx) => acc + getRingCapacity(rIdx), 0);
    if (i >= Math.floor(totalCap * 0.65)) {
      ringCounts.push(0);
    }

    let chosenRing = 0;
    let lowestFillRatio = Infinity;
    for (let r = 0; r < ringCounts.length; r++) {
      const cap = getRingCapacity(r);
      if (ringCounts[r] >= cap) continue;
      const ratio = ringCounts[r] / cap;
      if (ratio < lowestFillRatio - 1e-6) {
        lowestFillRatio = ratio;
        chosenRing = r;
      }
    }

    if (lowestFillRatio === Infinity) {
      ringCounts.push(0);
      chosenRing = ringCounts.length - 1;
    }

    const cap = getRingCapacity(chosenRing);
    const slotOrder = getOrder(chosenRing);
    const slotWithinRing = slotOrder[ringCounts[chosenRing]] ?? 0;
    ringCounts[chosenRing] += 1;
    if (chosenRing > maxAssignedRing) maxAssignedRing = chosenRing;

    const phaseOffset = (chosenRing * 2.399963) % (Math.PI * 2);
    const baseAngle = (phaseOffset + (slotWithinRing / cap) * Math.PI * 2) % (Math.PI * 2);
    const starId = ordered[i].id;
    const h = hashString(starId);
    placements.set(starId, {
      ringIdx: chosenRing,
      orbitRadius: getRingRadius(chosenRing),
      baseAngle,
      orbitSpeed: getRingOrbitSpeed(chosenRing),
      sizeSeed: (h % 5) * 0.06,
      bobPhase: h % 20,
    });
  }

  const ringCount = Math.max(MIN_DISPLAY_RINGS, maxAssignedRing + 1);
  return {
    placements,
    ringCount,
    maxRadius: getRingRadius(ringCount - 1),
  };
}

function clampPitch(p: number): number {
  // Keep camera comfortably above the orbital plane so horizon never flips upside-down
  return Math.max(-0.82, Math.min(-0.14, p));
}

function shortestAngleDiff(current: number, target: number): number {
  let diff = (target - current) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Computes each Fan Dice Star's position strictly on its assigned concentric circular orbit
 * around the central galactic core `(0, 0, 0)` with subtle serene float.
 */
function computeStarOrbitPos(
  bobPhase: number,
  orbitRadius: number,
  angle: number,
  nowMs: number,
  reduced: boolean
): Vec3 {
  const r = Math.max(185, orbitRadius);
  const bob = reduced ? 0 : Math.sin(nowMs * 0.001 + bobPhase) * 1.4;
  return {
    x: Math.cos(angle) * r,
    y: bob,
    z: Math.sin(angle) * r,
  };
}

const TONE_PALETTE: Record<
  GalaxyColorTone,
  {
    innerGlow: string;
    midFill: string;
    outerFill: string;
    corona: string;
    rimLight: string;
    rimSoft: string;
    pip: string;
    burst: string;
  }
> = {
  lavender: {
    innerGlow: 'rgba(204, 190, 255, 0.36)',
    midFill: 'rgba(84, 56, 172, 0.56)',
    outerFill: 'rgba(24, 14, 58, 0.72)',
    corona: 'rgba(196, 181, 253, 0.44)',
    rimLight: 'rgba(245, 243, 255, 0.78)',
    rimSoft: 'rgba(196, 181, 253, 0.25)',
    pip: 'rgba(255, 253, 250, 0.94)',
    burst: 'rgba(221, 214, 254, 1)',
  },
  violet: {
    innerGlow: 'rgba(176, 148, 255, 0.38)',
    midFill: 'rgba(92, 56, 194, 0.58)',
    outerFill: 'rgba(26, 15, 66, 0.74)',
    corona: 'rgba(139, 92, 246, 0.48)',
    rimLight: 'rgba(237, 233, 254, 0.76)',
    rimSoft: 'rgba(167, 139, 250, 0.24)',
    pip: 'rgba(255, 252, 255, 0.94)',
    burst: 'rgba(196, 181, 253, 1)',
  },
  starlight: {
    innerGlow: 'rgba(255, 250, 245, 0.42)',
    midFill: 'rgba(102, 82, 184, 0.52)',
    outerFill: 'rgba(25, 16, 62, 0.68)',
    corona: 'rgba(248, 245, 255, 0.5)',
    rimLight: 'rgba(255, 255, 255, 0.86)',
    rimSoft: 'rgba(221, 214, 254, 0.28)',
    pip: 'rgba(255, 253, 246, 0.96)',
    burst: 'rgba(255, 252, 245, 1)',
  },
  amethyst: {
    innerGlow: 'rgba(245, 208, 254, 0.36)',
    midFill: 'rgba(120, 62, 178, 0.54)',
    outerFill: 'rgba(34, 16, 66, 0.72)',
    corona: 'rgba(232, 121, 249, 0.34)',
    rimLight: 'rgba(250, 245, 255, 0.78)',
    rimSoft: 'rgba(233, 213, 255, 0.24)',
    pip: 'rgba(255, 250, 255, 0.94)',
    burst: 'rgba(243, 232, 255, 1)',
  },
};

const PIP_MAP: Record<1 | 2 | 3 | 4 | 5 | 6, [number, number][]> = {
  1: [[0, 0]],
  2: [
    [-0.45, -0.45],
    [0.45, 0.45],
  ],
  3: [
    [-0.48, -0.48],
    [0, 0],
    [0.48, 0.48],
  ],
  4: [
    [-0.45, -0.45],
    [0.45, -0.45],
    [-0.45, 0.45],
    [0.45, 0.45],
  ],
  5: [
    [-0.48, -0.48],
    [0.48, -0.48],
    [0, 0],
    [-0.48, 0.48],
    [0.48, 0.48],
  ],
  6: [
    [-0.46, -0.52],
    [0.46, -0.52],
    [-0.46, 0],
    [0.46, 0],
    [-0.46, 0.52],
    [0.46, 0.52],
  ],
};

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.arcTo(x + w, y, x + w, y + radius, radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.arcTo(x + w, y + h, x + w - radius, y + h, radius);
  ctx.lineTo(x + radius, y + h);
  ctx.arcTo(x, y + h, x, y + h - radius, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.closePath();
}

function drawFourPointStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.closePath();
  ctx.fill();
}

const DICE_SPRITE_REF_SIZE = 20;
const DICE_SPRITE_HALF = 68;
const DICE_SPRITE_DPR = 2;
const diceSpriteCache = new Map<string, HTMLCanvasElement>();

function getDiceStarSprite(
  tone: GalaxyColorTone,
  face: 1 | 2 | 3 | 4 | 5 | 6,
  isHighlighted: boolean
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const key = `${tone}:${face}:${isHighlighted ? 1 : 0}`;
  const existing = diceSpriteCache.get(key);
  if (existing && existing.width > 0 && existing.height > 0) return existing;

  try {
    const off = document.createElement('canvas');
    const full = DICE_SPRITE_HALF * 2;
    off.width = full * DICE_SPRITE_DPR;
    off.height = full * DICE_SPRITE_DPR;
    const octx = off.getContext('2d');
    if (!octx || off.width <= 0 || off.height <= 0) return null;

  const colors = TONE_PALETTE[tone] || TONE_PALETTE.lavender;
  const size = DICE_SPRITE_REF_SIZE;

  octx.scale(DICE_SPRITE_DPR, DICE_SPRITE_DPR);
  octx.translate(DICE_SPRITE_HALF, DICE_SPRITE_HALF);

  // 1. Pre-baked luminous corona
  const coronaR = size * (isHighlighted ? 3.2 : 2.35);
  const corona = octx.createRadialGradient(0, 0, size * 0.08, 0, 0, coronaR);
  corona.addColorStop(0, colors.corona);
  corona.addColorStop(0.45, 'rgba(139, 92, 246, 0.16)');
  corona.addColorStop(1, 'rgba(109, 74, 255, 0)');
  octx.fillStyle = corona;
  octx.beginPath();
  octx.arc(0, 0, coronaR, 0, Math.PI * 2);
  octx.fill();

  // 2. Pre-baked ethereal 4-point starlight rays
  octx.save();
  const ray = size * (isHighlighted ? 1.65 : 1.18);
  octx.lineWidth = isHighlighted ? 1.1 : 0.75;
  octx.globalAlpha = isHighlighted ? 0.85 : 0.45;
  const rayGradH = octx.createLinearGradient(-ray, 0, ray, 0);
  rayGradH.addColorStop(0, 'rgba(255,255,255,0)');
  rayGradH.addColorStop(0.5, colors.rimLight);
  rayGradH.addColorStop(1, 'rgba(255,255,255,0)');
  octx.strokeStyle = rayGradH;
  octx.beginPath();
  octx.moveTo(-ray, 0);
  octx.lineTo(ray, 0);
  octx.stroke();

  const rayGradV = octx.createLinearGradient(0, -ray, 0, ray);
  rayGradV.addColorStop(0, 'rgba(255,255,255,0)');
  rayGradV.addColorStop(0.5, colors.rimLight);
  rayGradV.addColorStop(1, 'rgba(255,255,255,0)');
  octx.strokeStyle = rayGradV;
  octx.beginPath();
  octx.moveTo(0, -ray);
  octx.lineTo(0, ray);
  octx.stroke();
  octx.restore();

  // 3. Frosted cosmic crystal Dice Star body
  const half = size * 0.56;
  const radius = size * 0.34;
  const glassGrad = octx.createRadialGradient(-half * 0.25, -half * 0.25, 1, 0, 0, half * 1.45);
  glassGrad.addColorStop(0, colors.innerGlow);
  glassGrad.addColorStop(0.55, colors.midFill);
  glassGrad.addColorStop(1, colors.outerFill);

  drawRoundedRectPath(octx, -half, -half, half * 2, half * 2, radius);
  octx.fillStyle = glassGrad;
  octx.fill();

  const rimGrad = octx.createLinearGradient(-half, -half, half, half);
  rimGrad.addColorStop(0, colors.rimLight);
  rimGrad.addColorStop(0.55, colors.rimSoft);
  rimGrad.addColorStop(1, 'rgba(139, 92, 246, 0.12)');
  octx.lineWidth = isHighlighted ? 1.35 : 0.85;
  octx.strokeStyle = rimGrad;
  octx.stroke();

  // Top prism shine
  drawRoundedRectPath(octx, -half + 2, -half + 1.8, half * 2 - 4, half * 0.7, radius * 0.7);
  octx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  octx.fill();

  // Luminous soft pips
  const pipRadius = Math.max(1.25, size * 0.09);
  const spread = half * 0.55;
  for (const [px, py] of PIP_MAP[face]) {
    const cx = px * spread * 1.55;
    const cy = py * spread * 1.55;
    octx.fillStyle = 'rgba(255, 255, 255, 0.24)';
    octx.beginPath();
    octx.arc(cx, cy, pipRadius * 1.85, 0, Math.PI * 2);
    octx.fill();

    octx.fillStyle = colors.pip;
    octx.beginPath();
    octx.arc(cx, cy, pipRadius, 0, Math.PI * 2);
    octx.fill();
  }

    diceSpriteCache.set(key, off);
    return off;
  } catch {
    return null;
  }
}

/**
 * Draws a cached luminous frosted-crystal Dice Star sprite at high framerate
 * with zero per-frame gradient allocations.
 */
function drawGlowingDice(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  tilt: number,
  tone: GalaxyColorTone,
  face: 1 | 2 | 3 | 4 | 5 | 6,
  alpha: number,
  isHighlighted: boolean,
  isHovered: boolean,
  nowMs: number,
  showCharmOrbit = false
) {
  if (size < 2 || alpha <= 0.02) return;
  ctx.save();
  ctx.translate(x, y);

  // Delicate orbiting sparkle charm ring only when hovered or viewing
  if (showCharmOrbit) {
    ctx.save();
    ctx.strokeStyle = 'rgba(237, 233, 254, 0.36)';
    ctx.lineWidth = 0.85;
    ctx.setLineDash([3, 5]);
    ctx.rotate(nowMs * 0.00075);
    ctx.beginPath();
    ctx.arc(0, 0, size * 1.18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#FFFDF7';
    for (let s = 0; s < 3; s++) {
      const a = (s / 3) * Math.PI * 2 + nowMs * 0.0014;
      const ox = Math.cos(a) * size * 1.18;
      const oy = Math.sin(a) * size * 1.18;
      ctx.globalAlpha = alpha * 0.9;
      drawFourPointStar(ctx, ox, oy, Math.max(2.4, size * 0.17));
    }
    ctx.restore();
  }

  const playfulTilt = isHovered ? tilt + Math.sin(nowMs * 0.0075) * 0.08 : tilt;
  if (playfulTilt !== 0) {
    ctx.rotate(playfulTilt);
  }
  ctx.globalAlpha = alpha;

  const sprite = getDiceStarSprite(tone, face, isHighlighted);
  if (sprite && sprite.width > 0 && sprite.height > 0) {
    const drawHalf = (DICE_SPRITE_HALF * size) / DICE_SPRITE_REF_SIZE;
    ctx.drawImage(sprite, -drawHalf, -drawHalf, drawHalf * 2, drawHalf * 2);
  }

  ctx.restore();
}

export function GalaxyCanvas({
  stars,
  activeStarId,
  launchRequest,
  remoteArrivalRequest,
  entrySeqNonce,
  resetViewNonce,
  zoomTarget,
  highlightedStarId,
  reducedMotion,
  onSelectStar,
  onCameraZoomReport,
  onOrientationReport,
}: GalaxyCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const starsRef = useRef<GalaxyMessageStar[]>(stars);
  starsRef.current = stars;

  const reducedMotionRef = useRef(reducedMotion);
  reducedMotionRef.current = reducedMotion;

  const highlightedRef = useRef(highlightedStarId);
  highlightedRef.current = highlightedStarId;

  const activeStarIdRef = useRef(activeStarId);
  activeStarIdRef.current = activeStarId;

  const onCameraZoomReportRef = useRef(onCameraZoomReport);
  onCameraZoomReportRef.current = onCameraZoomReport;
  const onOrientationReportRef = useRef(onOrientationReport);
  onOrientationReportRef.current = onOrientationReport;

  const hoveredIdRef = useRef<string | null>(null);
  const burstRef = useRef<StarBurstEffect | null>(null);
  const activeLaunchRef = useRef<ActiveLaunchFlight | null>(null);
  const entryWaveRef = useRef<EntryWaveEffect | null>(null);
  const tapSparklesRef = useRef<TapSparkle[]>([]);
  const shootingStarRef = useRef<ShootingStar | null>(null);
  const nextShootAtRef = useRef<number>(0);

  // Camera state: centered at (0, 0, 0) of the concentric orbits by default at 330° top-down view;
  // carries you smoothly to any clicked star and brings you back to center when closed.
  const camRef = useRef({
    yaw: -Math.PI / 6,
    pitch: -0.34,
    targetYaw: null as number | null,
    targetPitch: null as number | null,
    velYaw: 0,
    velPitch: 0,
    zoom: 0.44,
    targetZoom: 0.44,
    lookAt: { x: 0, y: 0, z: 0 } as Vec3,
  });

  const computedOrbitLayout = useMemo(() => buildGalaxyOrbitLayout(stars), [stars]);
  const orbitLayoutRef = useRef<GalaxyOrbitLayout>(computedOrbitLayout);
  orbitLayoutRef.current = computedOrbitLayout;

  const worldRef = useRef<{
    fixedStars: FixedStar2D[];
    fixedConstellations: FixedConstellation2D[];
    backdropCanvas: HTMLCanvasElement | null;
    coreSpriteCanvas: HTMLCanvasElement | null;
    coreOrbs: CoreOrb3D[];
    ringPhases: Map<number, number>;
    screenPositions: {
      star: GalaxyMessageStar;
      sx: number;
      sy: number;
      hitRadius: number;
      cz: number;
    }[];
  } | null>(null);

  if (!worldRef.current) {
    // 1. Anchored twinkling foreground stars (static dust stars are pre-baked onto backdropCanvas)
    const fixedStars: FixedStar2D[] = [];
    const palette = ['#FFFFFF', '#EDE9FE', '#DDD6FE', '#C4B5FD', '#F5D0FE'];
    for (let i = 0; i < 84; i++) {
      const s1 = Math.sin(i * 12.9898) * 43758.5453;
      const s2 = Math.sin(i * 78.233) * 19341.123;
      fixedStars.push({
        nx: s1 - Math.floor(s1),
        ny: s2 - Math.floor(s2),
        radius: 0.75 + (i % 4) * 0.48,
        twinkleSpeed: 0.00075 + (i % 7) * 0.00028,
        phase: i * 1.15,
        color: palette[i % palette.length],
      });
    }

    // 2. Anchored static screen-space constellations
    const fixedConstellations: FixedConstellation2D[] = [
      {
        points: [
          { nx: 0.1, ny: 0.18 },
          { nx: 0.15, ny: 0.13 },
          { nx: 0.21, ny: 0.19 },
          { nx: 0.18, ny: 0.26 },
        ],
        phase: 0.2,
        speed: 0.00035,
      },
      {
        points: [
          { nx: 0.78, ny: 0.16 },
          { nx: 0.84, ny: 0.21 },
          { nx: 0.9, ny: 0.17 },
          { nx: 0.93, ny: 0.25 },
        ],
        phase: 2.1,
        speed: 0.0003,
      },
      {
        points: [
          { nx: 0.12, ny: 0.74 },
          { nx: 0.19, ny: 0.79 },
          { nx: 0.25, ny: 0.75 },
        ],
        phase: 4.0,
        speed: 0.00033,
      },
      {
        points: [
          { nx: 0.76, ny: 0.74 },
          { nx: 0.83, ny: 0.79 },
          { nx: 0.89, ny: 0.72 },
          { nx: 0.92, ny: 0.81 },
        ],
        phase: 1.4,
        speed: 0.00038,
      },
    ];

    // 3. 10 delicate moons circling the central core counter-clockwise on two inner rings
    const orbColors = [
      '#FDE68A',
      '#DDD6FE',
      '#FBCFE8',
      '#BAE6FD',
      '#C4B5FD',
      '#FDE68A',
      '#E9D5FF',
      '#FBCFE8',
      '#C7D2FE',
      '#FFFFFF',
    ];
    const coreOrbs: CoreOrb3D[] = [];
    for (let i = 0; i < 10; i++) {
      coreOrbs.push({
        radius: i % 2 === 0 ? 84 : 118,
        angle: (i / 10) * Math.PI * 2,
        speed: i % 2 === 0 ? 0.00008 : 0.000058,
        yOffset: i % 2 === 0 ? 4 : -4,
        size: 3.1 + (i % 3) * 0.6,
        color: orbColors[i],
      });
    }

    worldRef.current = {
      fixedStars,
      fixedConstellations,
      backdropCanvas: null,
      coreSpriteCanvas: null,
      coreOrbs,
      ringPhases: new Map<number, number>(),
      screenPositions: [],
    };
  }

  const triggerStarBurst = useCallback((star: GalaxyMessageStar) => {
    const burstColors = ['#FFFFFF', '#DDD6FE', '#FBCFE8', '#FDE68A'];
    const particles: BurstParticle[] = [];
    for (let i = 0; i < 24; i++) {
      particles.push({
        angle: (i / 24) * Math.PI * 2 + (i % 3) * 0.1,
        speed: 40 + (i % 5) * 20,
        size: 1.6 + (i % 3) * 1.1,
        curve: (i % 2 === 0 ? 1 : -1) * 0.28,
        kind: i % 2 === 0 ? 'star4' : 'dot',
        color: burstColors[i % burstColors.length],
      });
    }
    burstRef.current = {
      starId: star.id,
      startedAt: performance.now(),
      tone: star.colorTone,
      particles,
    };
  }, []);

  // Gentle arrival burst when another fan adds a star live (keeps camera undisturbed)
  useEffect(() => {
    if (!remoteArrivalRequest || reducedMotionRef.current) return;
    triggerStarBurst(remoteArrivalRequest.star);
  }, [remoteArrivalRequest, triggerStarBurst]);

  // Smooth entry sweep on "เริ่มออกเดินทาง" / "Begin Journey" to gentle elevated view
  useEffect(() => {
    if (entrySeqNonce === 0) return;
    const cam = camRef.current;
    const fitZoom = Math.min(0.56, Math.max(0.32, 340 / orbitLayoutRef.current.maxRadius));
    if (reducedMotionRef.current) {
      cam.yaw = -Math.PI / 6;
      cam.pitch = -0.34;
      cam.zoom = fitZoom;
      cam.targetZoom = fitZoom;
      return;
    }

    cam.targetYaw = -Math.PI / 6;
    cam.targetPitch = -0.34;
    cam.targetZoom = fitZoom;

    const palette = ['#FFFFFF', '#EDE9FE', '#FBCFE8', '#FDE68A', '#C4B5FD'];
    entryWaveRef.current = {
      startedAt: performance.now(),
      duration: 1500,
      rays: Array.from({ length: 24 }).map((_, idx) => ({
        angle: (idx / 24) * Math.PI * 2 + (idx % 3) * 0.12,
        dist0: 45 + (idx % 5) * 35,
        speed: 0.19 + (idx % 4) * 0.06,
        size: 2.0 + (idx % 3) * 1.1,
        color: palette[idx % palette.length],
      })),
    };
  }, [entrySeqNonce]);

  // Adjust zoom gently when opening or closing a Dice Star (calm zoom keeps orbital motion visible behind mobile modal)
  useEffect(() => {
    if (activeStarId) {
      pointerStateRef.current.dragging = false;
      pointerStateRef.current.pointerId = -1;
      activePointerIdsRef.current.clear();
      pinchDistRef.current = null;
      const isMobileViewport =
        typeof window !== 'undefined' && window.innerWidth < 768;
      camRef.current.targetZoom = Math.max(
        camRef.current.targetZoom,
        isMobileViewport ? 0.54 : 0.6
      );
    } else if (entrySeqNonce > 0 && !activeLaunchRef.current) {
      const fitZoom = Math.min(0.56, Math.max(0.32, 340 / orbitLayoutRef.current.maxRadius));
      camRef.current.targetZoom = fitZoom;
    }
  }, [activeStarId, entrySeqNonce]);

  // Smooth comet-to-orbit flight when user launches a new star
  useEffect(() => {
    if (!launchRequest || !worldRef.current) return;
    const { star } = launchRequest;
    const w = worldRef.current;
    const nextLayout = buildGalaxyOrbitLayout([
      ...starsRef.current.filter((s) => s.id !== star.id),
      star,
    ]);
    orbitLayoutRef.current = nextLayout;
    const slot = nextLayout.placements.get(star.id) ?? {
      ringIdx: 0,
      orbitRadius: BASE_RING_RADIUS,
      baseAngle: star.orbitAngle,
      orbitSpeed: getRingOrbitSpeed(0),
      sizeSeed: (hashString(star.id) % 5) * 0.06,
      bobPhase: hashString(star.id) % 20,
    };
    const ringPhase = w.ringPhases.get(slot.ringIdx) ?? 0;
    const destWorld = computeStarOrbitPos(
      slot.bobPhase,
      slot.orbitRadius,
      slot.baseAngle + ringPhase,
      performance.now(),
      reducedMotionRef.current
    );

    if (reducedMotionRef.current) {
      triggerStarBurst(star);
      return;
    }

    const cam = camRef.current;
    const sinY = Math.sin(cam.yaw);
    const cosY = Math.cos(cam.yaw);
    const startWorld: Vec3 = {
      x: sinY * 125 + cosY * 12,
      y: -145,
      z: cosY * 125 - sinY * 12,
    };
    const ctrl1: Vec3 = {
      x: startWorld.x + cosY * 85,
      y: startWorld.y + 170,
      z: startWorld.z - sinY * 85,
    };
    const ctrl2: Vec3 = {
      x: destWorld.x - cosY * 55,
      y: destWorld.y + 105,
      z: destWorld.z + sinY * 55,
    };

    cam.targetZoom = Math.min(0.56, Math.max(0.32, 340 / Math.max(1, nextLayout.maxRadius)));
    activeLaunchRef.current = {
      star,
      startedAt: performance.now(),
      duration: 2150,
      startPos: startWorld,
      ctrl1,
      ctrl2,
      trail: [],
      sparks: [],
    };
  }, [launchRequest, triggerStarBurst]);

  useEffect(() => {
    if (resetViewNonce === 0) return;
    const fitZoom = Math.min(0.56, Math.max(0.32, 340 / Math.max(1, orbitLayoutRef.current.maxRadius)));
    camRef.current.targetYaw = -Math.PI / 6;
    camRef.current.targetPitch = -0.34;
    camRef.current.targetZoom = fitZoom;
    camRef.current.velYaw = 0;
    camRef.current.velPitch = 0;
    if (reducedMotionRef.current) {
      camRef.current.yaw = -Math.PI / 6;
      camRef.current.pitch = -0.34;
      camRef.current.zoom = fitZoom;
    }
  }, [resetViewNonce]);

  useEffect(() => {
    if (zoomTarget === null) return;
    const minZoom = getGalaxyMinZoom(orbitLayoutRef.current.maxRadius);
    camRef.current.targetZoom = Math.max(minZoom, Math.min(1.65, zoomTarget));
    if (reducedMotionRef.current) {
      camRef.current.zoom = camRef.current.targetZoom;
    }
  }, [zoomTarget]);

  const pointerStateRef = useRef<{
    dragging: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    moved: boolean;
  }>({
    dragging: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    moved: false,
  });

  const activePointerIdsRef = useRef<Set<number>>(new Set());
  const pinchDistRef = useRef<number | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const world = worldRef.current!;

    // Pre-render embedded static cosmic nebula wallpaper + dust stars (compact 960x600 buffer for fast startup)
    if (!world.backdropCanvas && typeof document !== 'undefined') {
      try {
        const bw = 960;
        const bh = 600;
        const off = document.createElement('canvas');
        off.width = bw;
        off.height = bh;
        const octx = off.getContext('2d');
        if (octx && off.width > 0 && off.height > 0) {
          const base = octx.createLinearGradient(0, 0, bw, bh);
          base.addColorStop(0, '#04020D');
          base.addColorStop(0.5, '#0C0621');
          base.addColorStop(1, '#170B36');
          octx.fillStyle = base;
          octx.fillRect(0, 0, bw, bh);

          const nebulaBlobs = [
            { x: 204, y: 144, r: 264, c0: 'rgba(109, 74, 255, 0.16)', c1: 'rgba(20, 10, 48, 0)' },
            { x: 744, y: 444, r: 276, c0: 'rgba(139, 92, 246, 0.14)', c1: 'rgba(25, 12, 56, 0)' },
            { x: 492, y: 288, r: 324, c0: 'rgba(73, 48, 168, 0.16)', c1: 'rgba(12, 6, 33, 0)' },
            { x: 732, y: 126, r: 204, c0: 'rgba(216, 180, 254, 0.08)', c1: 'rgba(30, 14, 62, 0)' },
            { x: 234, y: 468, r: 216, c0: 'rgba(192, 132, 252, 0.08)', c1: 'rgba(22, 10, 48, 0)' },
          ];
          for (const b of nebulaBlobs) {
            const g = octx.createRadialGradient(b.x, b.y, 6, b.x, b.y, b.r);
            g.addColorStop(0, b.c0);
            g.addColorStop(1, b.c1);
            octx.fillStyle = g;
            octx.beginPath();
            octx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
            octx.fill();
          }

          // Pre-bake 130 ambient micro dust stars so per-frame starfield cost drops dramatically
          const dustColors = ['#FFFFFF', '#EDE9FE', '#DDD6FE', '#C4B5FD'];
          for (let i = 84; i < 214; i++) {
            const s1 = Math.sin(i * 12.9898) * 43758.5453;
            const s2 = Math.sin(i * 78.233) * 19341.123;
            const sx = (s1 - Math.floor(s1)) * bw;
            const sy = (s2 - Math.floor(s2)) * bh;
            const r = 0.5 + (i % 3) * 0.3;
            octx.globalAlpha = 0.3 + (i % 5) * 0.08;
            octx.fillStyle = dustColors[i % dustColors.length];
            octx.beginPath();
            octx.arc(sx, sy, r, 0, Math.PI * 2);
            octx.fill();
          }
          octx.globalAlpha = 1;
          world.backdropCanvas = off;
        }
      } catch {
        world.backdropCanvas = null;
      }
    }

    // Pre-bake central galactic core glow + equatorial disc sprite once
    if (!world.coreSpriteCanvas && typeof document !== 'undefined') {
      try {
        const coreOff = document.createElement('canvas');
        coreOff.width = 360;
        coreOff.height = 360;
        const cctx = coreOff.getContext('2d');
        if (cctx && coreOff.width > 0 && coreOff.height > 0) {
          cctx.translate(180, 180);
          cctx.save();
          cctx.scale(1.42, 0.44);
          const disc = cctx.createRadialGradient(0, 0, 2, 0, 0, 118);
          disc.addColorStop(0, 'rgba(237, 233, 254, 0.34)');
          disc.addColorStop(0.55, 'rgba(139, 92, 246, 0.14)');
          disc.addColorStop(1, 'rgba(109, 74, 255, 0)');
          cctx.fillStyle = disc;
          cctx.beginPath();
          cctx.arc(0, 0, 118, 0, Math.PI * 2);
          cctx.fill();
          cctx.restore();

          const coreGlow = cctx.createRadialGradient(0, 0, 2, 0, 0, 170);
          coreGlow.addColorStop(0, 'rgba(255, 250, 255, 0.56)');
          coreGlow.addColorStop(0.24, 'rgba(196, 181, 253, 0.25)');
          coreGlow.addColorStop(0.65, 'rgba(109, 74, 255, 0.08)');
          coreGlow.addColorStop(1, 'rgba(109, 74, 255, 0)');
          cctx.fillStyle = coreGlow;
          cctx.beginPath();
          cctx.arc(0, 0, 170, 0, Math.PI * 2);
          cctx.fill();
          world.coreSpriteCanvas = coreOff;
        }
      } catch {
        world.coreSpriteCanvas = null;
      }
    }

    let rafId = 0;
    let lastTs = performance.now();
    let frameTick = 0;
    let lastReportedZoom = -1;
    let lastReportedYawDeg = -1;
    let activeDpr = 1;
    let disposed = false;
    nextShootAtRef.current = lastTs + 3000;

    const resize = () => {
      const w = canvas.clientWidth || window.innerWidth;
      const h = canvas.clientHeight || window.innerHeight;
      if (w <= 0 || h <= 0) return;
      const maxDpr = w < 768 ? 1.5 : 2;
      activeDpr = Math.max(1, Math.min(window.devicePixelRatio || 1, maxDpr));
      const targetW = Math.max(1, Math.round(w * activeDpr));
      const targetH = Math.max(1, Math.round(h * activeDpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
    };

    const onVisibilityChange = () => {
      if (disposed) return;
      if (document.visibilityState === 'visible') {
        lastTs = performance.now();
        if (!rafId) {
          rafId = requestAnimationFrame(frame);
        }
      } else {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
        pointerStateRef.current.dragging = false;
        pointerStateRef.current.pointerId = -1;
        activePointerIdsRef.current.clear();
        pinchDistRef.current = null;
      }
    };

    const onWindowBlur = () => {
      pointerStateRef.current.dragging = false;
      pointerStateRef.current.pointerId = -1;
      activePointerIdsRef.current.clear();
      pinchDistRef.current = null;
    };

    const onWheelNative = (e: WheelEvent) => {
      e.preventDefault();
      const minZoom = getGalaxyMinZoom(orbitLayoutRef.current.maxRadius);
      const speedScale = Math.max(0.28, Math.min(1.25, camRef.current.targetZoom / 0.45));
      const step = Math.max(-0.14, Math.min(0.14, -e.deltaY * 0.0011)) * speedScale;
      camRef.current.targetZoom = Math.max(
        minZoom,
        Math.min(1.65, camRef.current.targetZoom + step)
      );
    };

    const RING_SEGMENTS = 56;
    const ringProjected: ({ sx: number; sy: number; cz: number } | null)[] = new Array(
      RING_SEGMENTS + 1
    );
    const ringTempPt: Vec3 = { x: 0, y: 0, z: 0 };

    resize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(canvas);
    window.addEventListener('resize', resize);
    window.addEventListener('blur', onWindowBlur);
    if (typeof window.visualViewport?.addEventListener === 'function') {
      window.visualViewport.addEventListener('resize', resize);
    }
    document.addEventListener('visibilitychange', onVisibilityChange);
    canvas.addEventListener('wheel', onWheelNative, { passive: false });

    const frame = (now: number) => {
      rafId = 0;
      if (disposed) return;
      if (document.visibilityState === 'hidden') {
        lastTs = now;
        return;
      }

      const dt = Math.min(48, Math.max(8, now - lastTs));
      lastTs = now;
      const dpr = activeDpr;
      const width = canvas.width / dpr;
      const height = canvas.height / dpr;
      if (width <= 0 || height <= 0) {
        rafId = requestAnimationFrame(frame);
        return;
      }
      const isReduced = reducedMotionRef.current;
      const dtSec = dt / 1000;
      const layout = orbitLayoutRef.current;

      // Advance each concentric ring smoothly counter-clockwise in unison (no star overlap!)
      for (let rIdx = 0; rIdx < layout.ringCount; rIdx++) {
        const curPhase = world.ringPhases.get(rIdx) ?? 0;
        if (!isReduced) {
          world.ringPhases.set(rIdx, (curPhase + getRingOrbitSpeed(rIdx) * dt) % (Math.PI * 2));
        } else if (!world.ringPhases.has(rIdx)) {
          world.ringPhases.set(rIdx, 0);
        }
      }

      const cam = camRef.current;

      // Evaluate gentle comet launch flight
      let launchDrawState: {
        star: GalaxyMessageStar;
        pos: Vec3;
        progress: number;
        trail: { pos: Vec3; bornAt: number }[];
        sparks: LaunchSpark[];
        startPos: Vec3;
      } | null = null;

      if (activeLaunchRef.current) {
        const fl = activeLaunchRef.current;
        const elapsed = now - fl.startedAt;
        const rawT = Math.min(1, elapsed / fl.duration);
        const t =
          rawT < 0.5 ? 4 * rawT * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 3) / 2;
        const slot = layout.placements.get(fl.star.id);
        const slotRadius = slot?.orbitRadius ?? fl.star.orbitRadius;
        const slotAngle = slot
          ? slot.baseAngle + (world.ringPhases.get(slot.ringIdx) ?? 0)
          : fl.star.orbitAngle;
        const destPos = computeStarOrbitPos(
          slot?.bobPhase ?? 0,
          slotRadius,
          slotAngle,
          now,
          isReduced
        );

        const omt = 1 - t;
        const bx =
          omt * omt * omt * fl.startPos.x +
          3 * omt * omt * t * fl.ctrl1.x +
          3 * omt * t * t * fl.ctrl2.x +
          t * t * t * destPos.x;
        const by =
          omt * omt * omt * fl.startPos.y +
          3 * omt * omt * t * fl.ctrl1.y +
          3 * omt * t * t * fl.ctrl2.y +
          t * t * t * destPos.y;
        const bz =
          omt * omt * omt * fl.startPos.z +
          3 * omt * omt * t * fl.ctrl1.z +
          3 * omt * t * t * fl.ctrl2.z +
          t * t * t * destPos.z;

        const swirlEnv = Math.sin(rawT * Math.PI) * 12;
        const swirlAng = rawT * Math.PI * 2.5;
        const currentPos: Vec3 = {
          x: bx + Math.cos(swirlAng) * swirlEnv,
          y: by + Math.sin(swirlAng) * swirlEnv * 0.45,
          z: bz + Math.sin(swirlAng) * swirlEnv,
        };

        fl.trail.push({ pos: currentPos, bornAt: now });
        fl.trail = fl.trail.filter((pt) => now - pt.bornAt < 1050);

        if (fl.sparks.length < 40) {
          const sparkPalette = ['#FFFFFF', '#EDE9FE', '#FBCFE8', '#FDE68A'];
          const idx = fl.sparks.length;
          fl.sparks.push({
            pos: { ...currentPos },
            vel: {
              x: (Math.random() - 0.5) * 0.05,
              y: (Math.random() - 0.5) * 0.05,
              z: (Math.random() - 0.5) * 0.05,
            },
            bornAt: now,
            life: 900,
            size: 2.0 + (idx % 3) * 0.9,
            color: sparkPalette[idx % sparkPalette.length],
          });
        }
        for (const sp of fl.sparks) {
          sp.pos.x += sp.vel.x * dt;
          sp.pos.y += sp.vel.y * dt;
          sp.pos.z += sp.vel.z * dt;
        }
        fl.sparks = fl.sparks.filter((sp) => now - sp.bornAt < sp.life);

        if (rawT >= 1) {
          activeLaunchRef.current = null;
          triggerStarBurst(fl.star);
          cam.targetZoom = Math.min(0.56, Math.max(0.32, 340 / layout.maxRadius));
        } else {
          launchDrawState = {
            star: fl.star,
            pos: currentPos,
            progress: rawT,
            trail: fl.trail,
            sparks: fl.sparks,
            startPos: fl.startPos,
          };
        }
      }

      // Smoothly lock lookAt onto the active/followed dice star so camera follows it continuously along its orbit
      let desiredLookAt: Vec3 = { x: 0, y: 0, z: 0 };
      if (activeStarIdRef.current) {
        const star = starsRef.current.find((s) => s.id === activeStarIdRef.current);
        if (star) {
          const slot = layout.placements.get(star.id);
          const angle = slot
            ? slot.baseAngle + (world.ringPhases.get(slot.ringIdx) ?? 0)
            : star.orbitAngle;
          desiredLookAt = computeStarOrbitPos(
            slot?.bobPhase ?? 0,
            slot?.orbitRadius ?? star.orbitRadius,
            angle,
            now,
            isReduced
          );
        }
      } else if (launchDrawState) {
        desiredLookAt = {
          x: launchDrawState.pos.x * 0.35,
          y: launchDrawState.pos.y * 0.35,
          z: launchDrawState.pos.z * 0.35,
        };
      }

      const lookEase = isReduced ? 1 : 1 - Math.exp(-5.4 * dtSec);
      cam.lookAt.x += (desiredLookAt.x - cam.lookAt.x) * lookEase;
      cam.lookAt.y += (desiredLookAt.y - cam.lookAt.y) * lookEase;
      cam.lookAt.z += (desiredLookAt.z - cam.lookAt.z) * lookEase;

      // Smooth damped camera orientation + serene continuous counter-clockwise drift
      if (
        cam.targetYaw !== null &&
        cam.targetPitch !== null &&
        !pointerStateRef.current.dragging
      ) {
        const dy = shortestAngleDiff(cam.yaw, cam.targetYaw);
        const dp = cam.targetPitch - cam.pitch;
        const ease = isReduced ? 1 : 1 - Math.exp(-4.6 * dtSec);
        cam.yaw += dy * ease;
        cam.pitch = clampPitch(cam.pitch + dp * ease);
        if (Math.abs(dy) < 0.0015 && Math.abs(dp) < 0.0015) {
          cam.yaw = cam.targetYaw;
          cam.pitch = cam.targetPitch;
          cam.targetYaw = null;
          cam.targetPitch = null;
        }
      } else if (!pointerStateRef.current.dragging) {
        if (Math.abs(cam.velYaw) > 0.00004 || Math.abs(cam.velPitch) > 0.00004) {
          cam.yaw += cam.velYaw;
          cam.pitch = clampPitch(cam.pitch + cam.velPitch);
          const dragDecay = Math.exp(-9.5 * dtSec);
          cam.velYaw *= dragDecay;
          cam.velPitch *= dragDecay;
        }
        if (!isReduced) {
          // Gentle continuous counter-clockwise camera drift
          cam.yaw += CCW_CAMERA_DRIFT_SPEED * dt;
        }
      }

      const zoomEase = isReduced ? 0.5 : 1 - Math.exp(-4.8 * dtSec);
      cam.zoom += (cam.targetZoom - cam.zoom) * zoomEase;

      frameTick += 1;
      if (frameTick % 16 === 0) {
        const roundedZoom = Math.round(cam.zoom * 100) / 100;
        if (roundedZoom !== lastReportedZoom) {
          lastReportedZoom = roundedZoom;
          onCameraZoomReportRef.current?.(roundedZoom);
        }
        if (onOrientationReportRef.current) {
          let deg = Math.round((cam.yaw * 180) / Math.PI) % 360;
          if (deg < 0) deg += 360;
          if (deg !== lastReportedYawDeg) {
            lastReportedYawDeg = deg;
            onOrientationReportRef.current(deg);
          }
        }
      }

      const cosY = Math.cos(cam.yaw);
      const sinY = Math.sin(cam.yaw);
      const cosP = Math.cos(cam.pitch);
      const sinP = Math.sin(cam.pitch);
      const camPullBack = 510 / cam.zoom;
      const aspectBasis =
        width < height ? Math.min(width * 1.18, height * 0.78) : Math.min(width, height) * 0.92;
      const focal = Math.max(320, aspectBasis);
      const cx = width * 0.5;
      const cy = height * 0.5;

      const project = (worldPt: Vec3) => {
        const relX = worldPt.x - cam.lookAt.x;
        const relY = worldPt.y - cam.lookAt.y;
        const relZ = worldPt.z - cam.lookAt.z;

        const rx = relX * cosY - relZ * sinY;
        const rz1 = relX * sinY + relZ * cosY;
        const vy = relY * cosP - rz1 * sinP;
        const vz = relY * sinP + rz1 * cosP;
        const cz = vz + camPullBack;
        if (cz <= 36) return null;
        const scale = focal / cz;
        return {
          sx: cx + rx * scale,
          sy: cy - vy * scale,
          cz,
          scale,
        };
      };

      ctx.save();
      try {
      ctx.scale(dpr, dpr);

      // 1. EMBEDDED FIXED COSMIC WALLPAPER (never moves with camera)
      if (
        world.backdropCanvas &&
        world.backdropCanvas.width > 0 &&
        world.backdropCanvas.height > 0
      ) {
        ctx.drawImage(world.backdropCanvas, 0, 0, width, height);
      } else {
        ctx.fillStyle = '#08041A';
        ctx.fillRect(0, 0, width, height);
      }

      // 2. Fixed Screen-Space Background Stars
      for (const st of world.fixedStars) {
        const sx = st.nx * width;
        const sy = st.ny * height;
        const twinkle = isReduced
          ? 0.58
          : 0.24 + 0.68 * (0.5 + 0.5 * Math.sin(now * st.twinkleSpeed + st.phase));
        ctx.globalAlpha = twinkle;
        ctx.fillStyle = st.color;
        ctx.beginPath();
        ctx.arc(sx, sy, st.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 3. Fixed Screen-Space Constellations
      for (const grp of world.fixedConstellations) {
        const fade = isReduced
          ? 0.14
          : Math.max(0, Math.sin(now * grp.speed + grp.phase)) * 0.2;
        if (fade <= 0.02) continue;

        ctx.save();
        ctx.strokeStyle = '#C4B5FD';
        ctx.lineWidth = 0.8;
        ctx.globalAlpha = fade;
        ctx.beginPath();
        grp.points.forEach((pt, idx) => {
          const sx = pt.nx * width;
          const sy = pt.ny * height;
          if (idx === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
        ctx.stroke();

        ctx.fillStyle = '#EDE9FE';
        for (const pt of grp.points) {
          ctx.beginPath();
          ctx.arc(pt.nx * width, pt.ny * height, 1.7, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 4. Fixed-Sky Occasional Pastel Shooting Stars
      if (!isReduced) {
        if (!shootingStarRef.current && now >= nextShootAtRef.current) {
          const fromLeft = Math.random() > 0.45;
          shootingStarRef.current = {
            sx: fromLeft
              ? width * (0.1 + Math.random() * 0.45)
              : width * (0.45 + Math.random() * 0.45),
            sy: height * (0.08 + Math.random() * 0.35),
            vx: fromLeft ? 0.24 : -0.24,
            vy: 0.11,
            startedAt: now,
            duration: 1200,
            color: Math.random() > 0.5 ? '#EDE9FE' : '#FBCFE8',
          };
          nextShootAtRef.current = now + 4500 + Math.random() * 4500;
        }

        if (shootingStarRef.current) {
          const ss = shootingStarRef.current;
          const elapsed = now - ss.startedAt;
          if (elapsed >= ss.duration) {
            shootingStarRef.current = null;
          } else {
            const p = elapsed / ss.duration;
            const fade = Math.sin(p * Math.PI);
            const curX = ss.sx + ss.vx * elapsed;
            const curY = ss.sy + ss.vy * elapsed;
            const tailX = curX - ss.vx * 185;
            const tailY = curY - ss.vy * 185;
            const grad = ctx.createLinearGradient(curX, curY, tailX, tailY);
            grad.addColorStop(0, `rgba(255, 255, 255, ${0.85 * fade})`);
            grad.addColorStop(0.4, `rgba(216, 180, 254, ${0.45 * fade})`);
            grad.addColorStop(1, 'rgba(109, 74, 255, 0)');
            ctx.save();
            ctx.strokeStyle = grad;
            ctx.lineWidth = 2;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(curX, curY);
            ctx.lineTo(tailX, tailY);
            ctx.stroke();

            ctx.fillStyle = ss.color;
            ctx.globalAlpha = fade;
            drawFourPointStar(ctx, curX, curY, 4.5);
            ctx.restore();
          }
        }
      }

      // 5. Batched Clean Concentric 3D Orbital Rings (reuses pre-allocated ring buffers)
      const coreProj = project({ x: 0, y: 0, z: 0 });
      const coreCz = coreProj ? coreProj.cz : camPullBack;

      const drawConcentricOrbitRing = (radius: number, isFocusedRing: boolean) => {
        for (let s = 0; s <= RING_SEGMENTS; s++) {
          const ang = (s / RING_SEGMENTS) * Math.PI * 2;
          ringTempPt.x = Math.cos(ang) * radius;
          ringTempPt.z = Math.sin(ang) * radius;
          ringProjected[s] = project(ringTempPt);
        }

        // Pass 1: back arc segments, Pass 2: front arc segments
        for (let passFront = 0; passFront <= 1; passFront++) {
          const wantFront = passFront === 1;
          ctx.beginPath();
          let hasSegment = false;
          for (let s = 1; s <= RING_SEGMENTS; s++) {
            const p0 = ringProjected[s - 1];
            const p1 = ringProjected[s];
            if (!p0 || !p1) continue;
            const isFront = (p0.cz + p1.cz) * 0.5 < coreCz;
            if (isFront !== wantFront) continue;
            ctx.moveTo(p0.sx, p0.sy);
            ctx.lineTo(p1.sx, p1.sy);
            hasSegment = true;
          }
          if (!hasSegment) continue;
          if (isFocusedRing) {
            ctx.strokeStyle = wantFront
              ? 'rgba(237, 233, 254, 0.36)'
              : 'rgba(167, 139, 250, 0.14)';
            ctx.lineWidth = wantFront ? 1.35 : 0.85;
          } else {
            ctx.strokeStyle = wantFront
              ? 'rgba(221, 214, 254, 0.15)'
              : 'rgba(167, 139, 250, 0.055)';
            ctx.lineWidth = wantFront ? 0.95 : 0.65;
          }
          ctx.stroke();
        }
      };

      // Draw dynamically expanding concentric orbital rings (6 base rings + more as messages grow)
      const ringMap = new Map<number, boolean>();
      for (let rIdx = 0; rIdx < layout.ringCount; rIdx++) {
        ringMap.set(getRingRadius(rIdx), false);
      }
      for (const st of starsRef.current) {
        const slot = layout.placements.get(st.id);
        const r = Math.round(slot ? slot.orbitRadius : Math.max(185, st.orbitRadius));
        const isFocused =
          st.id === activeStarIdRef.current ||
          st.id === hoveredIdRef.current ||
          st.id === highlightedRef.current;
        ringMap.set(r, Boolean(ringMap.get(r) || isFocused));
      }

      for (const [r, isFocused] of ringMap.entries()) {
        drawConcentricOrbitRing(r, isFocused);
      }

      // 6. Entry Wave Mist Effect
      if (entryWaveRef.current) {
        const ew = entryWaveRef.current;
        const elapsed = now - ew.startedAt;
        if (elapsed >= ew.duration) {
          entryWaveRef.current = null;
        } else {
          const p = elapsed / ew.duration;
          const easeOut = 1 - Math.pow(1 - p, 3);
          const fade = Math.sin(p * Math.PI);
          ctx.save();
          ctx.strokeStyle = `rgba(221, 214, 254, ${0.38 * fade})`;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(cx, cy, 40 + easeOut * Math.max(width, height) * 0.48, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = `rgba(251, 207, 232, ${0.24 * fade})`;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.arc(cx, cy, 20 + easeOut * Math.max(width, height) * 0.34, 0, Math.PI * 2);
          ctx.stroke();

          for (const ray of ew.rays) {
            const dist = ray.dist0 + elapsed * ray.speed;
            const px = cx + Math.cos(ray.angle) * dist;
            const py = cy + Math.sin(ray.angle) * dist;
            ctx.globalAlpha = fade * 0.8;
            ctx.fillStyle = ray.color;
            drawFourPointStar(ctx, px, py, ray.size * (1 - p * 0.3));
          }
          ctx.restore();
        }
      }

      // 7. Depth-Sorted 3D Entities (Core + 10 Moons + Fan Dice Stars)
      type RenderableEntity =
        | { kind: 'core'; cz: number; sx: number; sy: number; scale: number }
        | { kind: 'moon'; cz: number; sx: number; sy: number; scale: number; orb: CoreOrb3D }
        | {
            kind: 'fan';
            cz: number;
            sx: number;
            sy: number;
            scale: number;
            star: GalaxyMessageStar;
            angle: number;
          };

      const renderList: RenderableEntity[] = [];

      if (coreProj) {
        renderList.push({
          kind: 'core',
          cz: coreProj.cz,
          sx: coreProj.sx,
          sy: coreProj.sy,
          scale: coreProj.scale,
        });
      }

      for (const orb of world.coreOrbs) {
        if (!isReduced) orb.angle += orb.speed * dt;
        const pos = {
          x: Math.cos(orb.angle) * orb.radius,
          y: orb.yOffset,
          z: Math.sin(orb.angle) * orb.radius,
        };
        const p = project(pos);
        if (!p) continue;
        renderList.push({
          kind: 'moon',
          cz: p.cz,
          sx: p.sx,
          sy: p.sy,
          scale: p.scale,
          orb,
        });
      }

      for (const star of starsRef.current) {
        if (launchDrawState && launchDrawState.star.id === star.id) continue;
        const slot = layout.placements.get(star.id);
        const radius = slot ? slot.orbitRadius : star.orbitRadius;
        const angle = slot
          ? slot.baseAngle + (world.ringPhases.get(slot.ringIdx) ?? 0)
          : star.orbitAngle;
        const pos = computeStarOrbitPos(slot?.bobPhase ?? 0, radius, angle, now, isReduced);
        const p = project(pos);
        if (!p || p.sx < -80 || p.sx > width + 80 || p.sy < -80 || p.sy > height + 80) continue;
        renderList.push({
          kind: 'fan',
          cz: p.cz,
          sx: p.sx,
          sy: p.sy,
          scale: p.scale,
          star,
          angle,
        });
      }

      renderList.sort((a, b) => b.cz - a.cz);

      const nextScreenPositions: {
        star: GalaxyMessageStar;
        sx: number;
        sy: number;
        hitRadius: number;
        cz: number;
      }[] = [];

      for (const item of renderList) {
        if (item.kind === 'core') {
          const coreR = Math.max(18, 175 * item.scale);
          if (
            world.coreSpriteCanvas &&
            world.coreSpriteCanvas.width > 0 &&
            world.coreSpriteCanvas.height > 0
          ) {
            const halfCore = (180 * coreR) / 170;
            ctx.drawImage(
              world.coreSpriteCanvas,
              item.sx - halfCore,
              item.sy - halfCore,
              halfCore * 2,
              halfCore * 2
            );
          }
          continue;
        }

        if (item.kind === 'moon') {
          ctx.fillStyle = item.orb.color;
          ctx.globalAlpha = item.cz < coreCz ? 0.92 : 0.45;
          ctx.beginPath();
          ctx.arc(item.sx, item.sy, Math.max(1.6, item.orb.size * item.scale), 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
          continue;
        }

        const { star, sx, sy, scale, cz, angle } = item;
        const isHovered = hoveredIdRef.current === star.id;
        const isViewing = activeStarIdRef.current === star.id;
        const isOpeningBurst = burstRef.current?.starId === star.id;
        const isHighlighted =
          highlightedRef.current === star.id || isHovered || isViewing || isOpeningBurst;

        const slot = layout.placements.get(star.id);
        const sizeSeed = slot ? slot.sizeSeed : 0.12;
        const clampedStarSize = Math.max(0.75, Math.min(1.25, star.starSize || 1));
        const effectiveScale = Math.max(
          0.78,
          Math.min(1.12, 0.8 + sizeSeed + (clampedStarSize - 1.0) * 0.22)
        );
        const perspFactor = Math.max(0.34, Math.min(1.18, scale * 1.08));
        const baseSize = Math.min(18.5, Math.max(4.5, 11.8 * effectiveScale * perspFactor));
        const depthAlpha = Math.min(0.98, Math.max(0.45, 840 / cz));
        const pulse = isReduced
          ? 0.92
          : 0.88 + 0.1 * Math.sin(now * 0.0016 + star.orbitAngle * 3);

        let burstBoost = 1;
        if (burstRef.current && burstRef.current.starId === star.id) {
          const elapsed = now - burstRef.current.startedAt;
          if (elapsed < 1350) {
            const p = elapsed / 1350;
            const easeOut = 1 - Math.pow(1 - p, 3);
            const fade = p < 0.72 ? 1 : 1 - (p - 0.72) / 0.28;
            burstBoost = 1 + 0.32 * Math.sin(Math.min(1, p * 1.8) * Math.PI);
            const palette = TONE_PALETTE[burstRef.current.tone] || TONE_PALETTE.lavender;

            ctx.save();
            ctx.translate(sx, sy);

            const bloomR = baseSize * (2.6 + easeOut * 4.4);
            const bloom = ctx.createRadialGradient(0, 0, 2, 0, 0, bloomR);
            bloom.addColorStop(0, `rgba(255, 255, 255, ${0.46 * fade})`);
            bloom.addColorStop(0.38, `rgba(196, 181, 253, ${0.28 * fade})`);
            bloom.addColorStop(1, 'rgba(109, 74, 255, 0)');
            ctx.fillStyle = bloom;
            ctx.beginPath();
            ctx.arc(0, 0, bloomR, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = palette.burst;
            ctx.globalAlpha = 0.72 * fade;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(0, 0, baseSize * 0.8 + easeOut * 82, 0, Math.PI * 2);
            ctx.stroke();

            if (p > 0.12) {
              const p2 = Math.min(1, (p - 0.12) / 0.88);
              const e2 = 1 - Math.pow(1 - p2, 3);
              ctx.globalAlpha = 0.45 * (1 - p2);
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.arc(0, 0, baseSize * 0.6 + e2 * 116, 0, Math.PI * 2);
              ctx.stroke();
            }

            ctx.save();
            ctx.rotate(easeOut * 0.65);
            ctx.strokeStyle = '#FFFFFF';
            ctx.globalAlpha = 0.6 * fade;
            ctx.lineWidth = 1;
            const rayLen = baseSize * (1.4 + Math.sin(Math.min(1, p * 1.6) * Math.PI) * 2.4);
            for (let r = 0; r < 4; r++) {
              ctx.rotate(Math.PI / 4);
              ctx.beginPath();
              ctx.moveTo(-rayLen, 0);
              ctx.lineTo(rayLen, 0);
              ctx.stroke();
            }
            ctx.restore();

            for (const pt of burstRef.current.particles) {
              const dist = easeOut * pt.speed;
              const ang = pt.angle + easeOut * pt.curve;
              const px = Math.cos(ang) * dist;
              const py = Math.sin(ang) * dist;
              ctx.globalAlpha = 0.9 * fade * (1 - p * 0.45);
              ctx.fillStyle = pt.color;
              if (pt.kind === 'star4') {
                drawFourPointStar(ctx, px, py, pt.size * 1.9 * (1 - p * 0.3));
              } else {
                ctx.beginPath();
                ctx.arc(px, py, pt.size * (1 - p * 0.35), 0, Math.PI * 2);
                ctx.fill();
              }
            }

            ctx.restore();
          } else {
            burstRef.current = null;
          }
        }

        drawGlowingDice(
          ctx,
          sx,
          sy,
          baseSize * (isHighlighted ? 1.15 : 1) * burstBoost,
          Math.sin(angle * 2) * 0.2,
          star.colorTone,
          star.diceFace,
          (isHighlighted ? 1 : pulse) * depthAlpha,
          isHighlighted,
          isHovered,
          now,
          isHovered || isViewing
        );

        if (isHighlighted || (cam.zoom >= 1.1 && cz < 980)) {
          ctx.save();
          ctx.font = '500 11px "IBM Plex Sans Thai", "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = isHighlighted ? 'rgba(255,255,255,0.92)' : 'rgba(233, 228, 255, 0.72)';
          ctx.fillText(star.senderName, sx, sy + baseSize + 17);
          ctx.restore();
        }

        nextScreenPositions.push({
          star,
          sx,
          sy,
          hitRadius: Math.max(20, baseSize * 1.42),
          cz,
        });
      }

      // 8. Active Launching Star with Helical Comet Ribbon
      if (launchDrawState) {
        const { star, pos, progress, trail, sparks, startPos } = launchDrawState;

        if (progress < 0.45) {
          const pOrigin = project(startPos);
          if (pOrigin) {
            const pFlash = progress / 0.45;
            const fade = Math.sin(pFlash * Math.PI);
            ctx.save();
            ctx.strokeStyle = `rgba(253, 230, 138, ${0.65 * fade})`;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(pOrigin.sx, pOrigin.sy, 14 + pFlash * 68, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
        }

        const projTrail = trail
          .map((tPt) => ({ proj: project(tPt.pos), age: (now - tPt.bornAt) / 1050 }))
          .filter((item): item is { proj: NonNullable<ReturnType<typeof project>>; age: number } =>
            Boolean(item.proj)
          );

        if (projTrail.length > 1) {
          ctx.save();
          ctx.globalCompositeOperation = 'screen';
          for (let i = 1; i < projTrail.length; i++) {
            const p0 = projTrail[i - 1];
            const p1 = projTrail[i];
            const fade = Math.max(0, 1 - p1.age);

            ctx.strokeStyle = `rgba(167, 139, 250, ${fade * 0.42})`;
            ctx.lineWidth = Math.max(2, fade * 12);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(p0.proj.sx, p0.proj.sy);
            ctx.lineTo(p1.proj.sx, p1.proj.sy);
            ctx.stroke();

            ctx.strokeStyle = `rgba(255, 250, 245, ${fade * 0.88})`;
            ctx.lineWidth = Math.max(1, fade * 4);
            ctx.beginPath();
            ctx.moveTo(p0.proj.sx, p0.proj.sy);
            ctx.lineTo(p1.proj.sx, p1.proj.sy);
            ctx.stroke();
          }
          ctx.restore();
        }

        for (const sp of sparks) {
          const ps = project(sp.pos);
          if (!ps) continue;
          const age = (now - sp.bornAt) / sp.life;
          const alpha = Math.max(0, 1 - age) * 0.9;
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.fillStyle = sp.color;
          drawFourPointStar(ctx, ps.sx, ps.sy, sp.size * (1 - age * 0.45));
          ctx.restore();
        }

        const pHead = project(pos);
        if (pHead) {
          const flightSize = Math.min(
            19.5,
            Math.max(10.5, 13.0 * Math.max(0.76, Math.min(1.18, pHead.scale * 1.08)))
          );
          drawGlowingDice(
            ctx,
            pHead.sx,
            pHead.sy,
            flightSize,
            progress * Math.PI * 1.6,
            star.colorTone,
            star.diceFace,
            1,
            true,
            true,
            now,
            true
          );
          nextScreenPositions.push({
            star,
            sx: pHead.sx,
            sy: pHead.sy,
            hitRadius: Math.max(22, flightSize * 1.4),
            cz: pHead.cz,
          });
        }
      }

      // 9. Tap Sparkles
      if (tapSparklesRef.current.length > 0) {
        const remaining: TapSparkle[] = [];
        for (const sp of tapSparklesRef.current) {
          const elapsed = now - sp.startedAt;
          if (elapsed < 650) {
            const p = elapsed / 650;
            const ease = 1 - Math.pow(1 - p, 2);
            const fade = 1 - p;
            ctx.save();
            for (const it of sp.items) {
              const px = sp.x + Math.cos(it.angle) * it.dist * ease;
              const py = sp.y + Math.sin(it.angle) * it.dist * ease;
              ctx.globalAlpha = fade * 0.9;
              ctx.fillStyle = it.color;
              drawFourPointStar(ctx, px, py, it.size * (1 - p * 0.35));
            }
            ctx.restore();
            remaining.push(sp);
          }
        }
        tapSparklesRef.current = remaining;
      }

      world.screenPositions = nextScreenPositions;
      } catch (renderErr) {
        console.error('Galaxy canvas frame error:', renderErr);
      } finally {
        ctx.restore();
      }
      if (!disposed && (document.visibilityState as string) !== 'hidden') {
        rafId = requestAnimationFrame(frame);
      }
    };

    if (document.visibilityState !== 'hidden') {
      rafId = requestAnimationFrame(frame);
    }
    return () => {
      disposed = true;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      ro?.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('blur', onWindowBlur);
      if (typeof window.visualViewport?.removeEventListener === 'function') {
        window.visualViewport.removeEventListener('resize', resize);
      }
      document.removeEventListener('visibilitychange', onVisibilityChange);
      canvas.removeEventListener('wheel', onWheelNative);
    };
  }, [triggerStarBurst]);

  const lastCursorRef = useRef<string>('grab');
  const setCanvasCursor = (next: string) => {
    if (lastCursorRef.current !== next && canvasRef.current) {
      lastCursorRef.current = next;
      canvasRef.current.style.cursor = next;
    }
  };

  const findHitStar = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    const world = worldRef.current;
    if (!canvas || !world) return null;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    for (let i = world.screenPositions.length - 1; i >= 0; i--) {
      const item = world.screenPositions[i];
      if (Math.hypot(x - item.sx, y - item.sy) <= item.hitRadius) {
        return item;
      }
    }
    return null;
  };

  const handlePointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    activePointerIdsRef.current.add(e.pointerId);

    if (activePointerIdsRef.current.size >= 2) {
      // Multi-touch active (e.g. pinch zoom): pause single-finger camera orbit & block tap selection
      pointerStateRef.current.dragging = false;
      pointerStateRef.current.moved = true;
      camRef.current.velYaw = 0;
      camRef.current.velPitch = 0;
      return;
    }

    camRef.current.targetYaw = null;
    camRef.current.targetPitch = null;
    camRef.current.velYaw = 0;
    camRef.current.velPitch = 0;
    pointerStateRef.current = {
      dragging: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      moved: false,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    setCanvasCursor('grabbing');
  };

  const handlePointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (activePointerIdsRef.current.size >= 2 || pinchDistRef.current !== null) {
      return;
    }

    const ps = pointerStateRef.current;
    if (ps.dragging && ps.pointerId === e.pointerId) {
      const totalDist = Math.hypot(e.clientX - ps.startX, e.clientY - ps.startY);
      if (totalDist > 5 && !ps.moved) {
        ps.moved = true;
      }
      const dx = e.clientX - ps.lastX;
      const dy = e.clientY - ps.lastY;
      ps.lastX = e.clientX;
      ps.lastY = e.clientY;

      const sensitivity = 0.0028;
      const yawDelta = -dx * sensitivity;
      const pitchDelta = dy * sensitivity * 0.72;

      camRef.current.yaw += yawDelta;
      camRef.current.pitch = clampPitch(camRef.current.pitch + pitchDelta);
      camRef.current.velYaw = Math.max(-0.025, Math.min(0.025, yawDelta * 0.25));
      camRef.current.velPitch = Math.max(-0.018, Math.min(0.018, pitchDelta * 0.25));
      return;
    }

    if (e.pointerType === 'touch') return;
    const hit = findHitStar(e.clientX, e.clientY);
    hoveredIdRef.current = hit ? hit.star.id : null;
    setCanvasCursor(hit ? 'pointer' : 'grab');
  };

  const releasePointer = (el: HTMLCanvasElement, pointerId: number) => {
    activePointerIdsRef.current.delete(pointerId);
    try {
      if (typeof el.hasPointerCapture !== 'function' || el.hasPointerCapture(pointerId)) {
        el.releasePointerCapture(pointerId);
      }
    } catch {
      // ignore
    }
  };

  const handlePointerUp = (e: PointerEvent<HTMLCanvasElement>) => {
    releasePointer(e.currentTarget, e.pointerId);
    const ps = pointerStateRef.current;
    const wasTrackingThis = ps.pointerId === e.pointerId;
    const wasClick =
      wasTrackingThis &&
      !ps.moved &&
      activePointerIdsRef.current.size === 0 &&
      pinchDistRef.current === null;

    if (wasTrackingThis || activePointerIdsRef.current.size === 0) {
      ps.dragging = false;
      ps.pointerId = -1;
      setCanvasCursor('grab');
    }

    if (wasClick) {
      camRef.current.velYaw = 0;
      camRef.current.velPitch = 0;
      const hit = findHitStar(e.clientX, e.clientY);
      if (hit) {
        triggerStarBurst(hit.star);
        onSelectStar(hit.star);
      } else if (!reducedMotionRef.current && canvasRef.current) {
        const rect = canvasRef.current.getBoundingClientRect();
        const tx = e.clientX - rect.left;
        const ty = e.clientY - rect.top;
        const colors = ['#FFFFFF', '#DDD6FE', '#FBCFE8', '#FDE68A'];
        tapSparklesRef.current.push({
          x: tx,
          y: ty,
          startedAt: performance.now(),
          items: Array.from({ length: 5 }).map((_, idx) => ({
            angle: (idx / 5) * Math.PI * 2 + 0.3,
            dist: 16 + (idx % 2) * 10,
            size: 3.2 + (idx % 2) * 1.4,
            color: colors[idx % colors.length],
          })),
        });
      }
    }
  };

  const handlePointerCancel = (e: PointerEvent<HTMLCanvasElement>) => {
    releasePointer(e.currentTarget, e.pointerId);
    pointerStateRef.current.dragging = false;
    pointerStateRef.current.moved = true;
    pointerStateRef.current.pointerId = -1;
    pinchDistRef.current = null;
    setCanvasCursor('grab');
  };

  const handleTouchStart = (e: TouchEvent<HTMLCanvasElement>) => {
    if (e.touches.length === 2) {
      const t0 = e.touches[0];
      const t1 = e.touches[1];
      pinchDistRef.current = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
      pointerStateRef.current.dragging = false;
      pointerStateRef.current.moved = true;
    }
  };

  const handleTouchMove = (e: TouchEvent<HTMLCanvasElement>) => {
    if (e.touches.length === 2) {
      const t0 = e.touches[0];
      const t1 = e.touches[1];
      const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
      if (pinchDistRef.current !== null) {
        const minZoom = getGalaxyMinZoom(orbitLayoutRef.current.maxRadius);
        const pinchScale = Math.max(0.32, Math.min(1.25, camRef.current.targetZoom / 0.45));
        const delta = (dist - pinchDistRef.current) * 0.0032 * pinchScale;
        camRef.current.targetZoom = Math.max(
          minZoom,
          Math.min(1.65, camRef.current.targetZoom + delta)
        );
      }
      pinchDistRef.current = dist;
    }
  };

  const handleTouchEnd = (e: TouchEvent<HTMLCanvasElement>) => {
    if (e.touches.length < 2) {
      pinchDistRef.current = null;
    }
    if (e.touches.length === 0) {
      activePointerIdsRef.current.clear();
      pointerStateRef.current.dragging = false;
    }
  };

  return (
    <canvas
      ref={canvasRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      className="block w-full h-full touch-none select-none cursor-grab transform-gpu will-change-transform"
      aria-label="A Little Galaxy for DICE 3D interactive galaxy canvas"
    />
  );
}
