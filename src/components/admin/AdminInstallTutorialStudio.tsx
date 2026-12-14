import {
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  Layers,
  Monitor,
  Palette,
  Smartphone,
  Tablet,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

type PosterSlideId = 'overview' | 'ios' | 'android' | 'desktop';
type PosterAspect = '4:5' | '16:9';
type PosterTheme = 'light' | 'dark';

interface PaletteTokens {
  bgTop: string;
  bgBottom: string;
  cardBg: string;
  cardBorder: string;
  subCardBg: string;
  subCardBorder: string;
  titleColor: string;
  bodyColor: string;
  mutedColor: string;
  accent: string;
  accentSoft: string;
  accentText: string;
  warnBg: string;
  warnBorder: string;
  warnText: string;
  screenBg: string;
  screenBar: string;
  divider: string;
}

function getPalette(theme: PosterTheme): PaletteTokens {
  if (theme === 'dark') {
    return {
      bgTop: '#120D22',
      bgBottom: '#0A0813',
      cardBg: '#1A142D',
      cardBorder: '#322754',
      subCardBg: '#130F22',
      subCardBorder: '#2A2147',
      titleColor: '#FFFFFF',
      bodyColor: '#E8E3F8',
      mutedColor: '#AFA8CA',
      accent: '#900DEC',
      accentSoft: '#2B1D50',
      accentText: '#DFC9FF',
      warnBg: '#2C2111',
      warnBorder: '#85581A',
      warnText: '#FDE68A',
      screenBg: '#FFFFFF',
      screenBar: '#F3F1FA',
      divider: 'rgba(255,255,255,0.1)',
    };
  }
  return {
    bgTop: '#FCF9FF',
    bgBottom: '#F3EEFF',
    cardBg: '#FFFFFF',
    cardBorder: '#E4DCF7',
    subCardBg: '#FAF8FF',
    subCardBorder: '#E7E0FA',
    titleColor: '#1B1628',
    bodyColor: '#363047',
    mutedColor: '#6D6682',
    accent: '#7C2AE8',
    accentSoft: '#F1E9FF',
    accentText: '#5B18B8',
    warnBg: '#FFFBEB',
    warnBorder: '#F59E0B',
    warnText: '#92400E',
    screenBg: '#FFFFFF',
    screenBar: '#F4F2FA',
    divider: '#EAE3FA',
  };
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function fillRounded(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
  stroke?: string,
  lineWidth = 1.5
) {
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.lineWidth = lineWidth;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

function wrapThaiLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const tokens: string[] = [];
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    try {
      const seg = new Intl.Segmenter('th', { granularity: 'word' });
      for (const p of seg.segment(text)) {
        tokens.push(p.segment);
      }
    } catch {
      tokens.push(...text.split(/(\s+)/));
    }
  } else {
    tokens.push(...text.split(/(\s+)/));
  }

  const lines: string[] = [];
  let current = '';
  for (const tok of tokens) {
    const candidate = current + tok;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current.trim()) lines.push(current.trimEnd());
      current = tok.trimStart();
    }
  }
  if (current.trim()) lines.push(current.trimEnd());
  return lines;
}

function drawLogoTile(
  ctx: CanvasRenderingContext2D,
  logoImg: HTMLImageElement | null,
  x: number,
  y: number,
  size: number,
  radius: number
) {
  ctx.save();
  roundRectPath(ctx, x, y, size, size, radius);
  ctx.clip();
  ctx.fillStyle = '#900DEC';
  ctx.fillRect(x, y, size, size);
  if (logoImg && logoImg.complete && logoImg.naturalWidth > 0) {
    ctx.drawImage(logoImg, x, y, size, size);
  } else {
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 ${Math.round(size * 0.24)}px "Barlow Condensed", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PRIZE', x + size / 2, y + size * 0.38);
    ctx.fillText('FOR DICE', x + size / 2, y + size * 0.66);
  }
  ctx.restore();
}

function drawShareSymbol(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, size * 0.11);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const s = size * 0.42;
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.35, cy - s * 0.25);
  ctx.lineTo(cx - s * 0.82, cy - s * 0.25);
  ctx.lineTo(cx - s * 0.82, cy + s * 0.88);
  ctx.lineTo(cx + s * 0.82, cy + s * 0.88);
  ctx.lineTo(cx + s * 0.82, cy - s * 0.25);
  ctx.lineTo(cx + s * 0.35, cy - s * 0.25);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.25);
  ctx.lineTo(cx, cy - s * 0.95);
  ctx.moveTo(cx - s * 0.36, cy - s * 0.58);
  ctx.lineTo(cx, cy - s * 0.95);
  ctx.lineTo(cx + s * 0.36, cy - s * 0.58);
  ctx.stroke();
  ctx.restore();
}

function drawPlusSquareSymbol(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, size * 0.11);
  ctx.lineCap = 'round';
  const r = size * 0.42;
  roundRectPath(ctx, cx - r, cy - r, r * 2, r * 2, size * 0.16);
  ctx.stroke();
  const p = size * 0.2;
  ctx.beginPath();
  ctx.moveTo(cx - p, cy);
  ctx.lineTo(cx + p, cy);
  ctx.moveTo(cx, cy - p);
  ctx.lineTo(cx, cy + p);
  ctx.stroke();
  ctx.restore();
}

function drawStepBadge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  num: string,
  accent: string
) {
  ctx.save();
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(x + 15, y + 15, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 15px "Barlow Condensed", "IBM Plex Sans Thai", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(num, x + 15, y + 15.5);
  ctx.restore();
}

function drawPosterHeader(
  ctx: CanvasRenderingContext2D,
  W: number,
  padX: number,
  topY: number,
  slideTitle: string,
  slideSubtitle: string,
  badgeText: string,
  pal: PaletteTokens,
  logoImg: HTMLImageElement | null
): number {
  const iconSize = 84;
  drawLogoTile(ctx, logoImg, padX, topY, iconSize, 22);

  // Subtle shadow ring around logo
  roundRectPath(ctx, padX, topY, iconSize, iconSize, 22);
  ctx.strokeStyle = pal.cardBorder;
  ctx.lineWidth = 2;
  ctx.stroke();

  const tx = padX + iconSize + 24;
  const maxTextW = W - tx - padX;

  // Pill badge
  ctx.save();
  ctx.font = '700 17px "IBM Plex Sans Thai", sans-serif';
  const bw = ctx.measureText(badgeText).width + 30;
  fillRounded(ctx, tx, topY + 2, bw, 32, 16, pal.accentSoft);
  ctx.fillStyle = pal.accentText;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeText, tx + bw / 2, topY + 18);

  // Title
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = pal.titleColor;
  ctx.font = '700 40px "IBM Plex Sans Thai", sans-serif';
  const tLines = wrapThaiLines(ctx, slideTitle, maxTextW);
  let cy = topY + 42;
  tLines.forEach((line) => {
    ctx.fillText(line, tx, cy);
    cy += 48;
  });

  // Subtitle
  ctx.fillStyle = pal.mutedColor;
  ctx.font = '500 22px "IBM Plex Sans Thai", sans-serif';
  const sLines = wrapThaiLines(ctx, slideSubtitle, maxTextW);
  sLines.forEach((line) => {
    ctx.fillText(line, tx, cy + 2);
    cy += 31;
  });
  ctx.restore();

  const headerBottom = Math.max(topY + iconSize, cy) + 22;
  ctx.save();
  ctx.strokeStyle = pal.divider;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padX, headerBottom);
  ctx.lineTo(W - padX, headerBottom);
  ctx.stroke();
  ctx.restore();

  return headerBottom + 26;
}

function drawPosterFooter(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  padX: number,
  pal: PaletteTokens,
  slideNumberLabel: string
) {
  const fy = H - 72;
  ctx.save();
  ctx.strokeStyle = pal.divider;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padX, fy);
  ctx.lineTo(W - padX, fy);
  ctx.stroke();

  ctx.fillStyle = pal.accentText;
  ctx.font = '700 20px "IBM Plex Sans Thai", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('เข้าใช้งานได้ที่  https://prizefordice.com', padX, fy + 34);

  ctx.fillStyle = pal.mutedColor;
  ctx.font = '600 18px "IBM Plex Sans Thai", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(slideNumberLabel, W - padX, fy + 34);
  ctx.restore();
}

function drawMiniPhoneDiagram(
  ctx: CanvasRenderingContext2D,
  kind:
    | 'ios-1'
    | 'ios-2'
    | 'ios-3'
    | 'ios-4'
    | 'android-1'
    | 'android-2'
    | 'android-3'
    | 'android-4',
  x: number,
  y: number,
  w: number,
  h: number,
  pal: PaletteTokens,
  logoImg: HTMLImageElement | null
) {
  fillRounded(ctx, x, y, w, h, 20, pal.subCardBg, pal.subCardBorder, 1.5);
  const cx = x + w / 2;

  // Mini screen box inside diagram
  const phoneW = Math.min(w - 36, 224);
  const phoneH = h - 24;
  const px = cx - phoneW / 2;
  const py = y + 12;
  fillRounded(ctx, px, py, phoneW, phoneH, 22, pal.screenBg, '#D7D0EB', 2);

  // Subtle status notch
  fillRounded(ctx, cx - 24, py + 7, 48, 8, 4, '#241F33');

  if (kind === 'ios-1') {
    // Warning + Open in Safari
    fillRounded(ctx, px + 14, py + 34, phoneW - 28, 36, 10, '#FFFBEB', '#F59E0B', 1.5);
    ctx.fillStyle = '#92400E';
    ctx.font = '700 12px "IBM Plex Sans Thai", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('เปิดใน Safari ก่อนทุกครั้ง', cx, py + 52);

    fillRounded(ctx, px + 14, py + phoneH - 48, phoneW - 28, 34, 12, '#F4F2FA');
    ctx.fillStyle = '#38344B';
    ctx.font = '600 13px "IBM Plex Sans Thai", sans-serif';
    ctx.fillText('prizefordice.com', cx, py + phoneH - 31);
  } else if (kind === 'ios-2') {
    // Bottom Safari Share Highlight
    drawLogoTile(ctx, logoImg, px + 18, py + 34, 34, 9);
    ctx.fillStyle = '#22212A';
    ctx.font = '700 13px "Barlow Condensed", "IBM Plex Sans Thai", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('PRIZE FOR DICE', px + 60, py + 47);

    const barY = py + phoneH - 56;
    fillRounded(ctx, px + 10, barY, phoneW - 20, 44, 14, '#F3F1FA');
    fillRounded(ctx, cx - 20, barY + 6, 40, 32, 10, '#7C2AE8');
    drawShareSymbol(ctx, cx, barY + 23, 22, '#FFFFFF');
  } else if (kind === 'ios-3') {
    // iOS Share Sheet Row: Add to Home Screen
    const rowY = py + 58;
    fillRounded(ctx, px + 12, rowY - 18, phoneW - 24, phoneH - 50, 16, '#F4F2FA');
    fillRounded(ctx, px + 20, rowY + 12, phoneW - 40, 46, 12, '#FFFFFF', '#7C2AE8', 2);
    drawPlusSquareSymbol(ctx, px + 42, rowY + 35, 20, '#7C2AE8');
    ctx.fillStyle = '#1B1628';
    ctx.font = '700 12px "IBM Plex Sans Thai", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('เพิ่มลงในหน้าจอโฮม', px + 58, rowY + 35);
  } else if (kind === 'ios-4') {
    // Confirm Add button + Home screen icon
    fillRounded(ctx, px + 12, py + 28, phoneW - 24, 52, 14, '#F5F2FC');
    fillRounded(ctx, px + phoneW - 64, py + 38, 42, 24, 12, '#10B981');
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 12px "IBM Plex Sans Thai", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('เพิ่ม', px + phoneW - 43, py + 50);

    drawLogoTile(ctx, logoImg, cx - 24, py + 94, 48, 12);
    ctx.fillStyle = '#22212A';
    ctx.font = '700 11px "IBM Plex Sans Thai", sans-serif';
    ctx.fillText('PRIZE FOR DICE', cx, py + 154);
  } else if (kind === 'android-1') {
    // Chrome URL bar + install button
    fillRounded(ctx, px + 12, py + 28, phoneW - 24, 34, 17, '#F3F1FA');
    ctx.fillStyle = '#38344B';
    ctx.font = '600 12px "IBM Plex Sans Thai", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('prizefordice.com', px + 24, py + 45);

    fillRounded(ctx, px + 18, py + phoneH - 48, phoneW - 36, 32, 16, '#7C2AE8');
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 11px "IBM Plex Sans Thai", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ติดตั้งแอป PRIZE FOR DICE', cx, py + phoneH - 32);
  } else if (kind === 'android-2') {
    // Chrome top bar 3-dot highlight
    fillRounded(ctx, px + 12, py + 28, phoneW - 24, 36, 18, '#F3F1FA');
    ctx.fillStyle = '#38344B';
    ctx.font = '600 12px "IBM Plex Sans Thai", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('prizefordice.com', px + 24, py + 46);

    const dx = px + phoneW - 28;
    const dy = py + 46;
    fillRounded(ctx, dx - 14, dy - 14, 28, 28, 9, '#7C2AE8');
    [-5, 0, 5].forEach((offset) => {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(dx, dy + offset, 2, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (kind === 'android-3') {
    // Chrome overflow menu
    const mx = px + 38;
    const my = py + 32;
    fillRounded(ctx, mx, my, phoneW - 50, phoneH - 46, 14, '#FFFFFF', '#DFD7F5', 1.5);
    fillRounded(ctx, mx + 8, my + 48, phoneW - 66, 36, 10, '#F1E9FF', '#7C2AE8', 1.5);
    ctx.fillStyle = '#5B18B8';
    ctx.font = '700 12px "IBM Plex Sans Thai", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('ติดตั้งแอป / Install app', mx + 16, my + 66);
  } else {
    // android-4 Confirm Install + App icon
    fillRounded(ctx, px + 14, py + 28, phoneW - 28, 66, 14, '#F5F2FC');
    drawLogoTile(ctx, logoImg, px + 24, py + 41, 40, 10);
    fillRounded(ctx, px + phoneW - 80, py + 58, 56, 26, 13, '#10B981');
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 12px "IBM Plex Sans Thai", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ติดตั้ง', px + phoneW - 52, py + 71);

    drawLogoTile(ctx, logoImg, cx - 22, py + 104, 44, 12);
    ctx.fillStyle = '#22212A';
    ctx.font = '700 11px "IBM Plex Sans Thai", sans-serif';
    ctx.fillText('PRIZE FOR DICE', cx, py + 158);
  }
}

function renderPosterCanvas(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  slide: PosterSlideId,
  aspect: PosterAspect,
  theme: PosterTheme,
  logoImg: HTMLImageElement | null
) {
  const pal = getPalette(theme);
  const padX = aspect === '16:9' ? 68 : 56;
  const topY = aspect === '16:9' ? 42 : 48;

  // Clean backdrop gradient (editorial, no neon blobs)
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, pal.bgTop);
  bg.addColorStop(1, pal.bgBottom);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  if (slide === 'overview') {
    const contentY = drawPosterHeader(
      ctx,
      W,
      padX,
      topY,
      'วิธีติดตั้งแอป PRIZE FOR DICE ครบทุกอุปกรณ์',
      'ไม่ต้องดาวน์โหลดผ่าน App Store / Play Store — เพิ่มลงหน้าจอหลักแล้วเปิดเต็มจอได้ทันที',
      'คู่มือฉบับเต็ม · ครบทุกอุปกรณ์',
      pal,
      logoImg
    );

    const footerTop = H - 88;
    const availH = footerTop - contentY;
    const cols = aspect === '16:9' ? 3 : 1;
    const gap = aspect === '16:9' ? 24 : 20;

    const sections = [
      {
        tag: 'iOS / iPadOS',
        title: 'iPhone & iPad (Safari)',
        note: 'สำคัญ: หากเปิดลิงก์จาก LINE / IG / X ให้กด ⋯ > "เปิดใน Safari" ก่อน',
        steps: [
          'เปิดเว็บไซต์ prizefordice.com ในแอป Safari',
          'แตะปุ่ม "แชร์" (สี่เหลี่ยมลูกศรชี้ขึ้น) ตรงกลางแถบล่าง',
          'เลื่อนเมนูขึ้น แล้วแตะ "เพิ่มลงในหน้าจอโฮม"',
          'แตะคำว่า "เพิ่ม" (Add) มุมขวาบน เสร็จเรียบร้อย',
        ],
      },
      {
        tag: 'ANDROID',
        title: 'Android (Google Chrome)',
        note: 'วิธีลัด: กดปุ่ม "ติดตั้งแอป PRIZE FOR DICE" ในเมนูเว็บได้เลย',
        steps: [
          'เปิดเว็บ prizefordice.com ผ่าน Google Chrome หรือ Edge',
          'แตะจุด 3 จุด (⋮) ที่มุมขวาบนข้างช่องกรอกเว็บไซต์',
          'เลือก "ติดตั้งแอป" หรือ "เพิ่มลงในหน้าจอหลัก"',
          'กดยืนยัน "ติดตั้ง" (Install) รอ 2–3 วินาทีใช้งานได้ทันที',
        ],
      },
      {
        tag: 'DESKTOP',
        title: 'คอมพิวเตอร์ (Windows / Mac)',
        note: 'ปักหมุดแอปไว้ที่ Taskbar (Windows) หรือ Dock (Mac) ได้',
        steps: [
          'Chrome / Edge: เปิด prizefordice.com แล้วคลิกไอคอนติดตั้งท้ายช่อง URL ด้านขวาสุด',
          'กด "ติดตั้ง / Install" เพื่อเปิดใช้งานแยกเป็นหน้าต่างแอป',
          'Mac Safari: คลิกเมนู File ด้านบนซ้าย > เลือก "Add to Dock..."',
          'กดยืนยัน "Add" ไอคอน PRIZE FOR DICE จะขึ้นบน Dock ทันที',
        ],
      },
    ];

    if (cols === 3) {
      const colW = (W - padX * 2 - gap * 2) / 3;
      sections.forEach((sec, idx) => {
        const cx = padX + idx * (colW + gap);
        fillRounded(ctx, cx, contentY, colW, availH, 26, pal.cardBg, pal.cardBorder, 2);

        let y = contentY + 26;
        ctx.save();
        ctx.font = '700 15px "IBM Plex Sans Thai", sans-serif';
        const tagW = ctx.measureText(sec.tag).width + 26;
        fillRounded(ctx, cx + 26, y, tagW, 30, 15, pal.accentSoft);
        ctx.fillStyle = pal.accentText;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(sec.tag, cx + 26 + tagW / 2, y + 15);

        y += 42;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillStyle = pal.titleColor;
        ctx.font = '700 26px "IBM Plex Sans Thai", sans-serif';
        ctx.fillText(sec.title, cx + 26, y);

        y += 42;
        const noteLines = wrapThaiLines(ctx, sec.note, colW - 76);
        const noteH = 22 + noteLines.length * 24;
        fillRounded(
          ctx,
          cx + 26,
          y,
          colW - 52,
          noteH,
          14,
          idx === 0 ? pal.warnBg : pal.subCardBg,
          idx === 0 ? pal.warnBorder : pal.subCardBorder,
          1.5
        );
        ctx.fillStyle = idx === 0 ? pal.warnText : pal.accentText;
        ctx.font = '600 16px "IBM Plex Sans Thai", sans-serif';
        noteLines.forEach((l, li) => {
          ctx.fillText(l, cx + 40, y + 12 + li * 24);
        });

        y += noteH + 22;
        sec.steps.forEach((st, sIdx) => {
          drawStepBadge(ctx, cx + 26, y, String(sIdx + 1), pal.accent);
          ctx.fillStyle = pal.bodyColor;
          ctx.font = '500 18px "IBM Plex Sans Thai", sans-serif';
          const lines = wrapThaiLines(ctx, st, colW - 92);
          lines.forEach((line, li) => {
            ctx.fillText(line, cx + 68, y + 3 + li * 26);
          });
          y += Math.max(40, lines.length * 26 + 18);
        });
        ctx.restore();
      });
    } else {
      // 4:5 Portrait Overview: 3 Clean Stacked Section Cards
      const cardH = (availH - gap * 2) / 3;
      sections.forEach((sec, idx) => {
        const cy = contentY + idx * (cardH + gap);
        const cw = W - padX * 2;
        fillRounded(ctx, padX, cy, cw, cardH, 24, pal.cardBg, pal.cardBorder, 2);

        // Left column inside card: Title + Note
        const leftW = cw * 0.34;
        ctx.save();
        ctx.font = '700 14px "IBM Plex Sans Thai", sans-serif';
        const tagW = ctx.measureText(sec.tag).width + 24;
        fillRounded(ctx, padX + 24, cy + 22, tagW, 28, 14, pal.accentSoft);
        ctx.fillStyle = pal.accentText;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(sec.tag, padX + 24 + tagW / 2, cy + 36);

        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillStyle = pal.titleColor;
        ctx.font = '700 24px "IBM Plex Sans Thai", sans-serif';
        const titleLines = wrapThaiLines(ctx, sec.title, leftW - 36);
        let ty = cy + 60;
        titleLines.forEach((tl) => {
          ctx.fillText(tl, padX + 24, ty);
          ty += 31;
        });

        const noteLines = wrapThaiLines(ctx, sec.note, leftW - 60);
        const noteH = 18 + noteLines.length * 22;
        fillRounded(
          ctx,
          padX + 24,
          ty + 10,
          leftW - 36,
          noteH,
          12,
          idx === 0 ? pal.warnBg : pal.subCardBg,
          idx === 0 ? pal.warnBorder : pal.subCardBorder,
          1.5
        );
        ctx.fillStyle = idx === 0 ? pal.warnText : pal.accentText;
        ctx.font = '600 15px "IBM Plex Sans Thai", sans-serif';
        noteLines.forEach((nl, nli) => {
          ctx.fillText(nl, padX + 36, ty + 20 + nli * 22);
        });

        // Vertical divider
        const divX = padX + leftW + 10;
        ctx.strokeStyle = pal.divider;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(divX, cy + 22);
        ctx.lineTo(divX, cy + cardH - 22);
        ctx.stroke();

        // Right steps list
        const rx = divX + 22;
        const rw = W - padX - rx - 22;
        let ry = cy + 24;
        sec.steps.forEach((st, sIdx) => {
          drawStepBadge(ctx, rx, ry, String(sIdx + 1), pal.accent);
          ctx.fillStyle = pal.bodyColor;
          ctx.font = '500 17px "IBM Plex Sans Thai", sans-serif';
          const lines = wrapThaiLines(ctx, st, rw - 44);
          lines.forEach((line, li) => {
            ctx.fillText(line, rx + 42, ry + 4 + li * 23);
          });
          ry += Math.max(36, lines.length * 23 + 12);
        });
        ctx.restore();
      });
    }

    drawPosterFooter(ctx, W, H, padX, pal, 'PRIZE FOR DICE · All Devices Guide');
    return;
  }

  if (slide === 'ios' || slide === 'android') {
    const isIOS = slide === 'ios';
    const contentY = drawPosterHeader(
      ctx,
      W,
      padX,
      topY,
      isIOS ? 'วิธีติดตั้งบน iPhone & iPad' : 'วิธีติดตั้งบน Android (Google Chrome)',
      isIOS
        ? 'ทำตาม 4 ขั้นตอนง่ายๆ ในแอป Safari เพื่อเพิ่มไอคอนแอปลงหน้าจอโฮม'
        : 'เพิ่มแอป PRIZE FOR DICE ลงหน้าจอหลักได้ทันที ไม่ต้องโหลดผ่าน Play Store',
      isIOS ? 'คู่มือ iPhone / iPad (iOS & iPadOS)' : 'คู่มือ Android (Chrome / Edge)',
      pal,
      logoImg
    );

    // Callout Banner
    const warnText = isIOS
      ? 'ข้อสำคัญ: หากเปิดลิงก์จาก LINE, Instagram, X หรือ Facebook ปุ่มแชร์จะไม่มีเมนูติดตั้ง ให้แตะ ⋯ หรือเข็มทิศ แล้วเลือก "เปิดใน Safari" ก่อน'
      : 'วิธีลัด: แตะปุ่ม "ติดตั้งแอป PRIZE FOR DICE" ในเมนูเว็บไซต์ หรือทำตาม 4 ขั้นตอนผ่านปุ่ม ⋮ บน Google Chrome ด้านล่าง';
    ctx.save();
    ctx.font = '600 18px "IBM Plex Sans Thai", sans-serif';
    const wLines = wrapThaiLines(ctx, warnText, W - padX * 2 - 48);
    const warnH = 24 + wLines.length * 26;
    fillRounded(
      ctx,
      padX,
      contentY,
      W - padX * 2,
      warnH,
      18,
      isIOS ? pal.warnBg : pal.subCardBg,
      isIOS ? pal.warnBorder : pal.subCardBorder,
      1.5
    );
    ctx.fillStyle = isIOS ? pal.warnText : pal.accentText;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    wLines.forEach((l, i) => {
      ctx.fillText(l, padX + 24, contentY + 13 + i * 26);
    });
    ctx.restore();

    const gridTop = contentY + warnH + 22;
    const footerTop = H - 88;
    const gridH = footerTop - gridTop;

    const cards = isIOS
      ? ([
          {
            num: '1',
            kind: 'ios-1' as const,
            title: 'เปิดผ่านแอป Safari',
            desc: 'พิมพ์ prizefordice.com ใน Apple Safari โดยตรง (หลีกเลี่ยงเบราว์เซอร์ในแอปแชต)',
          },
          {
            num: '2',
            kind: 'ios-2' as const,
            title: 'แตะปุ่ม "แชร์" (Share)',
            desc: 'แตะไอคอนสี่เหลี่ยมมีลูกศรชี้ขึ้นตรงกลางแถบล่าง (iPad อยู่มุมขวาบน)',
          },
          {
            num: '3',
            kind: 'ios-3' as const,
            title: 'เลือก "เพิ่มลงในหน้าจอโฮม"',
            desc: 'เลื่อนหน้าต่างแชร์ขึ้น แล้วกดเมนูรูปเครื่องหมาย + (Add to Home Screen)',
          },
          {
            num: '4',
            kind: 'ios-4' as const,
            title: 'กด "เพิ่ม" (Add) มุมขวาบน',
            desc: 'ไอคอนแอป PRIZE FOR DICE จะขึ้นบนหน้าจอโฮมทันที แตะเปิดเต็มจอได้เลย',
          },
        ] as const)
      : ([
          {
            num: '1',
            kind: 'android-1' as const,
            title: 'เปิดผ่าน Google Chrome',
            desc: 'เข้าเว็บ prizefordice.com ด้วย Chrome (หากมาจาก LINE/IG ให้กดเปิดด้วย Chrome ก่อน)',
          },
          {
            num: '2',
            kind: 'android-2' as const,
            title: 'แตะปุ่ม ⋮ มุมขวาบน',
            desc: 'แตะไอคอนจุดสามจุดที่มุมขวาบนข้างช่องกรอก URL ของเบราว์เซอร์ Chrome',
          },
          {
            num: '3',
            kind: 'android-3' as const,
            title: 'เลือก "ติดตั้งแอป"',
            desc: 'แตะเมนู "ติดตั้งแอป" (Install app) หรือ "เพิ่มลงในหน้าจอหลัก"',
          },
          {
            num: '4',
            kind: 'android-4' as const,
            title: 'กดยืนยัน "ติดตั้ง"',
            desc: 'รอ 2–3 วินาที ไอคอน PRIZE FOR DICE จะขึ้นบนหน้าจอหลักและหน้ารวมแอปทันที',
          },
        ] as const);

    const cols = aspect === '16:9' ? 4 : 2;
    const rows = aspect === '16:9' ? 1 : 2;
    const gap = 20;
    const cardW = (W - padX * 2 - gap * (cols - 1)) / cols;
    const cardH = (gridH - gap * (rows - 1)) / rows;

    cards.forEach((c, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const cx = padX + col * (cardW + gap);
      const cy = gridTop + row * (cardH + gap);

      fillRounded(ctx, cx, cy, cardW, cardH, 24, pal.cardBg, pal.cardBorder, 2);

      const diagH = Math.round(cardH * 0.56);
      drawMiniPhoneDiagram(ctx, c.kind, cx + 16, cy + 16, cardW - 32, diagH, pal, logoImg);

      const textY = cy + diagH + 30;
      drawStepBadge(ctx, cx + 20, textY, c.num, pal.accent);

      ctx.save();
      ctx.fillStyle = pal.titleColor;
      ctx.font = `700 ${aspect === '16:9' ? 21 : 23}px "IBM Plex Sans Thai", sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(c.title, cx + 60, textY + 3);

      ctx.fillStyle = pal.mutedColor;
      ctx.font = `500 ${aspect === '16:9' ? 16 : 17}px "IBM Plex Sans Thai", sans-serif`;
      const dLines = wrapThaiLines(ctx, c.desc, cardW - 44);
      dLines.forEach((dl, di) => {
        ctx.fillText(dl, cx + 22, textY + 42 + di * 24);
      });
      ctx.restore();
    });

    drawPosterFooter(
      ctx,
      W,
      H,
      padX,
      pal,
      isIOS ? 'PRIZE FOR DICE · iOS Guide' : 'PRIZE FOR DICE · Android Guide'
    );
    return;
  }

  // Slide: Desktop (Windows & Mac Chrome/Edge + macOS Safari)
  const contentY = drawPosterHeader(
    ctx,
    W,
    padX,
    topY,
    'วิธีติดตั้งบนคอมพิวเตอร์ (Windows & Mac)',
    'เปิดใช้งาน PRIZE FOR DICE เป็นหน้าต่างแอปอิสระ ปักหมุดบน Taskbar หรือ Dock ได้ทันที',
    'คู่มือ Desktop · Chrome / Edge / Safari',
    pal,
    logoImg
  );

  const footerTop = H - 88;
  const availH = footerTop - contentY;
  const isWide = aspect === '16:9';
  const gap = 24;
  const cardW = isWide ? (W - padX * 2 - gap) / 2 : W - padX * 2;
  const cardH = isWide ? availH : (availH - gap) / 2;

  const desktopPanels = [
    {
      badge: 'Windows & Mac',
      title: 'Google Chrome / Microsoft Edge',
      kind: 'chrome' as const,
      steps: [
        'เปิดเว็บ https://prizefordice.com ใน Chrome หรือ Edge',
        'คลิกไอคอนติดตั้ง (รูปหน้าจอมีลูกศรชี้ลง) ที่ด้านขวาสุดของแถบ URL หรือเปิดเมนู ⋮ > Install page as app',
        'กดปุ่ม "ติดตั้ง / Install" — แอปจะเปิดแยกหน้าต่างและปักหมุดไว้ที่ Taskbar / Dock ได้ทันที',
      ],
    },
    {
      badge: 'macOS Sonoma ขึ้นไป',
      title: 'Apple Safari บน Mac',
      kind: 'safari' as const,
      steps: [
        'เปิดเว็บ https://prizefordice.com ด้วยแอป Safari บนเครื่อง Mac',
        'คลิกเมนู File ที่แถบด้านบนซ้ายสุดของหน้าจอ แล้วเลือกคำสั่ง "Add to Dock..."',
        'กดยืนยัน "Add" — ไอคอน PRIZE FOR DICE สีม่วงจะปรากฏบน Dock ด้านล่างหน้าจอทันที',
      ],
    },
  ];

  desktopPanels.forEach((panel, idx) => {
    const px = isWide ? padX + idx * (cardW + gap) : padX;
    const py = isWide ? contentY : contentY + idx * (cardH + gap);

    fillRounded(ctx, px, py, cardW, cardH, 26, pal.cardBg, pal.cardBorder, 2);

    // Header inside card
    ctx.save();
    ctx.font = '700 15px "IBM Plex Sans Thai", sans-serif';
    const bw = ctx.measureText(panel.badge).width + 26;
    fillRounded(ctx, px + 26, py + 22, bw, 30, 15, pal.accentSoft);
    ctx.fillStyle = pal.accentText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(panel.badge, px + 26 + bw / 2, py + 37);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = pal.titleColor;
    ctx.font = '700 26px "IBM Plex Sans Thai", sans-serif';
    ctx.fillText(panel.title, px + 26, py + 62);
    ctx.restore();

    // Clean Browser UI Illustration inside card
    const winX = px + 26;
    const winY = py + 106;
    const winW = cardW - 52;
    const winH = isWide ? 190 : 148;
    fillRounded(ctx, winX, winY, winW, winH, 18, pal.subCardBg, pal.subCardBorder, 1.5);

    if (panel.kind === 'chrome') {
      // URL Bar mockup
      const barX = winX + 22;
      const barY = winY + 26;
      const barW = winW - 44;
      fillRounded(ctx, barX, barY, barW, 44, 22, '#FFFFFF', '#DFD7F5', 1.5);
      ctx.fillStyle = '#38344B';
      ctx.font = '600 16px "IBM Plex Sans Thai", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('https://prizefordice.com', barX + 20, barY + 22);

      // Highlighted install button at right of URL bar
      fillRounded(ctx, barX + barW - 144, barY + 6, 136, 32, 16, pal.accent);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 14px "IBM Plex Sans Thai", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Install App ↓', barX + barW - 76, barY + 22);

      // Mini App Card preview below bar
      drawLogoTile(ctx, logoImg, winX + 26, barY + 62, 54, 14);
      ctx.fillStyle = pal.titleColor;
      ctx.textAlign = 'left';
      ctx.font = '700 18px "Barlow Condensed", "IBM Plex Sans Thai", sans-serif';
      ctx.fillText('PRIZE FOR DICE', winX + 94, barY + 78);
      ctx.fillStyle = pal.mutedColor;
      ctx.font = '500 14px "IBM Plex Sans Thai", sans-serif';
      ctx.fillText('กดปุ่ม Install เพื่อติดตั้งเป็นแอปบนเครื่อง', winX + 94, barY + 102);
    } else {
      // macOS Safari File > Add to Dock mockup
      fillRounded(ctx, winX + 20, winY + 18, winW - 40, 34, 10, '#FFFFFF', '#DFD7F5', 1.5);
      ctx.fillStyle = '#22212A';
      ctx.font = '600 15px "IBM Plex Sans Thai", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('Safari', winX + 36, winY + 35);
      fillRounded(ctx, winX + 92, winY + 22, 52, 26, 7, pal.accent);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 15px "IBM Plex Sans Thai", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('File', winX + 118, winY + 35);

      // Dropdown menu
      fillRounded(ctx, winX + 92, winY + 56, 224, 72, 14, '#FFFFFF', '#DFD7F5', 1.5);
      fillRounded(ctx, winX + 100, winY + 72, 208, 38, 10, pal.accentSoft);
      ctx.fillStyle = pal.accentText;
      ctx.font = '700 16px "IBM Plex Sans Thai", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('Add to Dock...', winX + 116, winY + 91);
    }

    // Steps inside card
    let sy = winY + winH + 22;
    panel.steps.forEach((st, sIdx) => {
      drawStepBadge(ctx, px + 26, sy, String(sIdx + 1), pal.accent);
      ctx.save();
      ctx.fillStyle = pal.bodyColor;
      ctx.font = '500 18px "IBM Plex Sans Thai", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      const lines = wrapThaiLines(ctx, st, cardW - 100);
      lines.forEach((line, li) => {
        ctx.fillText(line, px + 68, sy + 2 + li * 25);
      });
      ctx.restore();
      sy += Math.max(40, lines.length * 25 + 14);
    });
  });

  drawPosterFooter(ctx, W, H, padX, pal, 'PRIZE FOR DICE · Desktop Guide');
}

export function AdminInstallTutorialStudio() {
  const [slide, setSlide] = useState<PosterSlideId>('overview');
  const [aspect, setAspect] = useState<PosterAspect>('4:5');
  const [theme, setTheme] = useState<PosterTheme>('light');
  const [fontsLoaded, setFontsLoaded] = useState(false);
  const [logoLoaded, setLogoLoaded] = useState(false);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [downloadMsg, setDownloadMsg] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const logoImgRef = useRef<HTMLImageElement | null>(null);

  const dimensions = useMemo(
    () => (aspect === '4:5' ? { width: 1080, height: 1350 } : { width: 1920, height: 1080 }),
    [aspect]
  );

  // Wait for IBM Plex Sans Thai so Canvas text uses crisp editorial font with zero fallback distortion
  useEffect(() => {
    let active = true;
    const markFontsReady = () => {
      if (active) setFontsLoaded(true);
    };
    if (typeof document !== 'undefined' && document.fonts) {
      void document.fonts.ready.then(markFontsReady);
      document.fonts.addEventListener('loadingdone', markFontsReady);
      return () => {
        active = false;
        document.fonts.removeEventListener('loadingdone', markFontsReady);
      };
    }
    setFontsLoaded(true);
    return () => {
      active = false;
    };
  }, []);

  // Load real PRIZE FOR DICE purple cover logo
  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = '/pwa-512x512.png';
    img.onload = () => {
      logoImgRef.current = img;
      setLogoLoaded(true);
    };
  }, []);

  // Render crisp 2x resolution poster onto preview canvas
  const drawTarget = useCallback(
    (
      canvas: HTMLCanvasElement,
      targetSlide: PosterSlideId,
      targetAspect: PosterAspect,
      targetTheme: PosterTheme
    ) => {
      const dims =
        targetAspect === '4:5'
          ? { width: 1080, height: 1350 }
          : { width: 1920, height: 1080 };
      const scale = 2;
      canvas.width = dims.width * scale;
      canvas.height = dims.height * scale;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.save();
      ctx.scale(scale, scale);
      renderPosterCanvas(
        ctx,
        dims.width,
        dims.height,
        targetSlide,
        targetAspect,
        targetTheme,
        logoImgRef.current
      );
      ctx.restore();
    },
    []
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    drawTarget(canvas, slide, aspect, theme);
  }, [aspect, drawTarget, fontsLoaded, logoLoaded, slide, theme]);

  const downloadSlidePng = async (targetSlide: PosterSlideId) => {
    if (typeof document !== 'undefined' && document.fonts) {
      await document.fonts.ready;
    }
    const offscreen = document.createElement('canvas');
    drawTarget(offscreen, targetSlide, aspect, theme);
    const dataUrl = offscreen.toDataURL('image/png', 1.0);
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `prizefordice-install-${targetSlide}-${aspect.replace(':', 'x')}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setDownloadMsg(`ดาวน์โหลดภาพ prizefordice-install-${targetSlide}-${aspect.replace(':', 'x')}.png สำเร็จแล้ว!`);
  };

  const handleDownloadAllSlides = async () => {
    const order: PosterSlideId[] = ['overview', 'ios', 'android', 'desktop'];
    for (const s of order) {
      await downloadSlidePng(s);
      await new Promise((r) => window.setTimeout(r, 220));
    }
    setDownloadMsg('ดาวน์โหลดภาพคู่มือครบทั้ง 4 ภาพสำเร็จแล้ว!');
  };

  const captionText = useMemo(() => {
    const intro =
      '📱 วิธีติดตั้งแอป PRIZE FOR DICE ลงหน้าจอหลัก (ไม่ต้องโหลดผ่าน App Store / Play Store)\nเข้าเว็บ 👉 https://prizefordice.com\n';
    const ios =
      '\n🍎 iPhone / iPad (Safari)\n• สำคัญ: หากเปิดจาก LINE / IG / X ให้กด ⋯ หรือเข็มทิศ แล้วเลือก "เปิดใน Safari" ก่อน\n1. เปิดเว็บ prizefordice.com ใน Safari\n2. แตะปุ่ม "แชร์" (สี่เหลี่ยมมีลูกศรชี้ขึ้น)\n3. เลือก "เพิ่มลงในหน้าจอโฮม" (Add to Home Screen)\n4. แตะ "เพิ่ม" (Add) มุมขวาบน เสร็จเรียบร้อย!\n';
    const android =
      '\n🤖 Android (Google Chrome)\n1. เปิดเว็บ prizefordice.com ใน Google Chrome (หรือกดปุ่มติดตั้งบนหน้าเว็บ)\n2. แตะจุด 3 จุด (⋮) มุมขวาบน\n3. เลือก "ติดตั้งแอป" หรือ "เพิ่มลงในหน้าจอหลัก"\n4. กด "ติดตั้ง" (Install) เพื่อยืนยัน\n';
    const desktop =
      '\n💻 คอมพิวเตอร์ (Windows / Mac)\n• Chrome / Edge: คลิกไอคอนติดตั้งท้ายช่อง URL ด้านขวาสุด แล้วกด Install\n• Mac Safari: คลิกเมนู File ด้านบนซ้าย > Add to Dock... > กด Add\n';

    if (slide === 'ios') return `${intro}${ios}\n#DICE_SONRAY #PRIZEFORDICE`;
    if (slide === 'android') return `${intro}${android}\n#DICE_SONRAY #PRIZEFORDICE`;
    if (slide === 'desktop') return `${intro}${desktop}\n#DICE_SONRAY #PRIZEFORDICE`;
    return `${intro}${ios}${android}${desktop}\n#DICE_SONRAY #PRIZEFORDICE`;
  }, [slide]);

  const handleCopyCaption = async () => {
    try {
      await navigator.clipboard.writeText(captionText);
      setCopiedCaption(true);
      window.setTimeout(() => setCopiedCaption(false), 2000);
    } catch {
      // Ignore clipboard permission failure
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Export Toolbar */}
      <div className="rounded-2xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#EFEAFF] dark:bg-[#241C42] text-[#4930A8] dark:text-[#D5C9FF] text-[11px] font-semibold">
                <ImageIcon className="w-3 h-3" />
                <span>Admin Infographic Studio</span>
              </span>
              <span className="text-[11px] text-[#777584] dark:text-[#A19DB2]">
                เห็นเฉพาะแอดมินเท่านั้น · ภาพความละเอียดสูง 2x PNG
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-[#22212A] dark:text-[#F4F3F8]">
              ภาพคู่มือสอนติดตั้งแอป PRIZE FOR DICE (ครบทุกอุปกรณ์)
            </h2>
            <p className="text-xs sm:text-sm text-[#777584] dark:text-[#A19DB2]">
              เรนเดอร์ด้วยฟอนต์ภาษาไทยแท้คมชัด 100% ไม่มีภาษาเพี้ยน พร้อมภาพตัวอย่างหน้าจอทุกอุปกรณ์ เลือกโหลดทีละภาพหรือโหลดครบทั้งชุดได้เลย
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void downloadSlidePng(slide)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#6D4AFF] hover:bg-[#5635E0] text-white text-xs sm:text-sm font-semibold shadow-sm transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>ดาวน์โหลดภาพนี้ (.PNG)</span>
            </button>
            <button
              type="button"
              onClick={() => void handleDownloadAllSlides()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#D8CEF8] dark:border-[#392E63] bg-[#F6F2FF] dark:bg-[#221A3D] text-[#4930A8] dark:text-[#DFD5FF] hover:bg-[#ECE4FF] text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
            >
              <Layers className="w-4 h-4" />
              <span>โหลดครบ 4 ภาพ</span>
            </button>
          </div>
        </div>

        {/* Slide Selector + Aspect + Theme */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#EEEBF6] dark:border-[#242034]">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'overview' as const, label: 'ภาพเดียวครบทุกอุปกรณ์', icon: Layers },
                { id: 'ios' as const, label: 'iPhone / iPad', icon: Tablet },
                { id: 'android' as const, label: 'Android', icon: Smartphone },
                { id: 'desktop' as const, label: 'Windows / Mac', icon: Monitor },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              const active = slide === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSlide(opt.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#6D4AFF] text-white'
                      : 'bg-[#F4F1FF] dark:bg-[#1E1933] text-[#4930A8] dark:text-[#D5C9FF] hover:bg-[#E7E0FF] dark:hover:bg-[#292246]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: '4:5' as const, label: '4:5 (IG / X / FB)' },
                { id: '16:9' as const, label: '16:9 (แนวนอน)' },
              ] as const
            ).map((ar) => {
              const active = aspect === ar.id;
              return (
                <button
                  key={ar.id}
                  type="button"
                  onClick={() => setAspect(ar.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                    active
                      ? 'border-[#6D4AFF] bg-[#EFEAFF] dark:bg-[#2A204D] text-[#4930A8] dark:text-[#E5DCFF]'
                      : 'border-[#E6E3EF] dark:border-[#2C2642] text-[#6E6A80] dark:text-[#A19DB2]'
                  }`}
                >
                  {ar.label}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E6E3EF] dark:border-[#2C2642] text-xs font-semibold text-[#4930A8] dark:text-[#D5C9FF] hover:border-[#6D4AFF] cursor-pointer"
            >
              <Palette className="w-3.5 h-3.5" />
              <span>{theme === 'light' ? 'ธีมสว่างสะอาดตา' : 'ธีมม่วงเข้ม'}</span>
            </button>
          </div>
        </div>

        {downloadMsg && (
          <div className="rounded-xl border border-emerald-300/70 dark:border-emerald-700/50 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-2 text-xs text-emerald-800 dark:text-emerald-200">
            {downloadMsg}
          </div>
        )}
      </div>

      {/* Preview Canvas + Social Caption */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] gap-5 items-start">
        <div className="rounded-2xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-4 sm:p-5 flex justify-center">
          <canvas
            ref={canvasRef}
            style={{ aspectRatio: `${dimensions.width} / ${dimensions.height}` }}
            className={
              aspect === '4:5'
                ? 'w-full max-w-[540px] rounded-2xl border border-[#E4DCF7] dark:border-[#2C2449] shadow-lg block'
                : 'w-full rounded-2xl border border-[#E4DCF7] dark:border-[#2C2449] shadow-lg block'
            }
          />
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-4 sm:p-5 space-y-2.5">
            <h3 className="text-sm font-bold text-[#22212A] dark:text-[#F4F3F8]">
              คำแนะนำการนำไปโพสต์
            </h3>
            <ul className="text-xs text-[#6B677C] dark:text-[#A19DB2] space-y-1.5 leading-relaxed list-disc pl-4">
              <li>
                ถ้าโพสต์ลง <strong className="font-semibold text-[#22212A] dark:text-[#F4F3F8]">X / Instagram / Facebook</strong> แนะนำสัดส่วน <strong className="font-semibold text-[#22212A] dark:text-[#F4F3F8]">4:5 (ธีมสว่างสะอาดตา)</strong> แล้วกด <strong className="font-semibold text-[#22212A] dark:text-[#F4F3F8]">โหลดครบ 4 ภาพ</strong> เพื่อโพสต์เรียงเป็นชุด Carousel
              </li>
              <li>
                ถ้าต้องการ <strong className="font-semibold text-[#22212A] dark:text-[#F4F3F8]">ภาพเดียวจบทุกอุปกรณ์</strong> ให้เลือกแท็บ “ภาพเดียวครบทุกอุปกรณ์” แล้วกดดาวน์โหลดได้เลย
              </li>
            </ul>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-4 sm:p-5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-[#22212A] dark:text-[#F4F3F8]">
                ข้อความคำอธิบายสำหรับโพสต์คู่กับภาพ
              </h3>
              <button
                type="button"
                onClick={() => void handleCopyCaption()}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EFEAFF] dark:bg-[#241C42] text-[#4930A8] dark:text-[#D5C9FF] text-[11px] font-semibold cursor-pointer"
              >
                {copiedCaption ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copiedCaption ? 'คัดลอกแล้ว' : 'คัดลอกข้อความ'}</span>
              </button>
            </div>
            <pre className="whitespace-pre-wrap text-[11px] leading-relaxed text-[#545066] dark:text-[#B8B3CA] bg-[#FAF9FC] dark:bg-[#110F18] rounded-xl p-3 border border-[#ECE9F4] dark:border-[#262138] font-sans">
              {captionText}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
