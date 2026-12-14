import * as THREE from 'three';
import type { PhotocardItem } from '../types/gameWorld';

export function createPhotocardCanvasTexture(card?: PhotocardItem): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 360;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const primary = card?.accentColor || '#7C5CFF';
    const secondary = card?.secondaryColor || '#EFEAFF';

    const grad = ctx.createLinearGradient(0, 0, 256, 360);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.55, secondary);
    grad.addColorStop(1, '#F8F6FF');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 360);

    // Outer frame
    ctx.strokeStyle = primary;
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, 236, 340);

    // Emblem backdrop circle
    ctx.fillStyle = primary + '22';
    ctx.beginPath();
    ctx.arc(128, 154, 72, 0, Math.PI * 2);
    ctx.fill();

    // Stylized Dice Prism diamond
    ctx.save();
    ctx.translate(128, 154);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = primary;
    ctx.fillRect(-34, -34, 68, 68);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 4;
    ctx.strokeRect(-26, -26, 52, 52);
    ctx.restore();

    // Pips dot on center
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(128, 154, 8, 0, Math.PI * 2);
    ctx.fill();

    // Title band
    ctx.fillStyle = '#241F35';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText((card?.title || 'DICE MOTIF').slice(0, 18), 128, 275);

    ctx.fillStyle = primary;
    ctx.font = 'bold 13px monospace';
    ctx.fillText(`${card?.code || 'DICE-001'} · ${card?.rarity || 'Sample'}`, 128, 304);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function createPuzzleArtworkDataUrl(themeIdx = 0): string {
  if (typeof document === 'undefined') return '';
  const palettes = [
    { a: '#6D4AFF', b: '#B9A7FF', c: '#FCE7F3', label: 'DICE PLAZA' },
    { a: '#EC4899', b: '#FBCFE8', c: '#EDE9FE', label: 'STARLIGHT CAFE' },
    { a: '#0EA5E9', b: '#BAE6FD', c: '#E9E2FF', label: 'PRISM SUMMIT' },
  ];
  const pal = palettes[themeIdx % palettes.length];
  const canvas = document.createElement('canvas');
  canvas.width = 480;
  canvas.height = 480;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const bg = ctx.createLinearGradient(0, 0, 480, 480);
  bg.addColorStop(0, '#FFFFFF');
  bg.addColorStop(0.5, pal.c);
  bg.addColorStop(1, pal.b);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 480, 480);

  // Decorative waves & arches
  ctx.fillStyle = pal.a + '24';
  ctx.beginPath();
  ctx.arc(240, 260, 175, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = pal.a + '38';
  ctx.beginPath();
  ctx.arc(130, 130, 70, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(365, 340, 82, 0, Math.PI * 2);
  ctx.fill();

  // Central stylized die
  ctx.save();
  ctx.translate(240, 220);
  ctx.rotate(-0.18);
  ctx.fillStyle = pal.a;
  ctx.fillRect(-76, -76, 152, 152);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 8;
  ctx.strokeRect(-62, -62, 124, 124);

  const pips = [
    [-32, -32],
    [32, -32],
    [0, 0],
    [-32, 32],
    [32, 32],
  ];
  ctx.fillStyle = '#FFFFFF';
  for (const [px, py] of pips) {
    ctx.beginPath();
    ctx.arc(px, py, 10, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Corner ribbon label
  ctx.fillStyle = '#221E33';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(pal.label, 240, 412);

  ctx.fillStyle = pal.a;
  ctx.font = '600 14px monospace';
  ctx.fillText('DICE GAME WORLD · PUZZLE ART', 240, 442);

  return canvas.toDataURL('image/png');
}
