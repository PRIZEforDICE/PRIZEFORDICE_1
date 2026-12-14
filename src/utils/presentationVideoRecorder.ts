export type ScrollSpeedPreset = 'slow' | 'normal' | 'fast';
export type VideoAspectPreset = 'desktop-16-9' | 'mobile-9-16';
export type CaptureEngineMode = 'canvas-auto' | 'screen-capture';

export const SCROLL_SPEED_PX_PER_SEC: Record<ScrollSpeedPreset, number> = {
  slow: 85,
  normal: 155,
  fast: 260,
};

export interface VideoMimeChoice {
  mimeType: string;
  extension: 'mp4' | 'webm';
}

export function pickBestRecordingMimeType(): VideoMimeChoice {
  if (typeof MediaRecorder === 'undefined') {
    return { mimeType: 'video/webm', extension: 'webm' };
  }
  const candidates: VideoMimeChoice[] = [
    { mimeType: 'video/webm;codecs=vp9', extension: 'webm' },
    { mimeType: 'video/webm;codecs=vp8', extension: 'webm' },
    { mimeType: 'video/mp4;codecs=avc1.42E01E', extension: 'mp4' },
    { mimeType: 'video/mp4', extension: 'mp4' },
    { mimeType: 'video/webm', extension: 'webm' },
  ];
  for (const c of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(c.mimeType)) {
        return c;
      }
    } catch {
      // Ignore probe error
    }
  }
  return { mimeType: '', extension: 'webm' };
}

export function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read blob as data URL'));
      }
    };
    reader.onerror = () => reject(new Error('FileReader error'));
    reader.readAsDataURL(blob);
  });
}

async function imageElementToSafeDataUrl(
  origImg: HTMLImageElement
): Promise<string | null> {
  const src = origImg.currentSrc || origImg.getAttribute('src') || '';
  if (!src) return null;
  if (src.startsWith('data:')) return src;

  try {
    const resolved = new URL(src, window.location.origin);
    if (resolved.origin === window.location.origin) {
      const res = await fetch(resolved.href, { credentials: 'same-origin' });
      if (res.ok) {
        const blob = await res.blob();
        return await blobToDataUrl(blob);
      }
    }
  } catch {
    // Fall through to canvas draw probe
  }

  try {
    if (origImg.complete && origImg.naturalWidth > 0) {
      const w = Math.min(origImg.naturalWidth, 1280);
      const h = Math.max(
        1,
        Math.round((origImg.naturalHeight / origImg.naturalWidth) * w)
      );
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.drawImage(origImg, 0, 0, w, h);
        return c.toDataURL('image/png');
      }
    }
  } catch {
    // Tainted external image — skip cleanly
  }

  return null;
}

async function collectSafeInlineStyles(doc: Document): Promise<string> {
  const chunks: string[] = [];

  const styleTags = Array.from(doc.querySelectorAll('style'));
  for (const tag of styleTags) {
    if (tag.textContent) {
      chunks.push(tag.textContent);
    }
  }

  const linkTags = Array.from(
    doc.querySelectorAll('link[rel="stylesheet"]')
  ) as HTMLLinkElement[];
  for (const link of linkTags) {
    const href = link.getAttribute('href');
    if (!href) continue;
    try {
      const resolved = new URL(href, window.location.origin);
      if (resolved.origin === window.location.origin) {
        const res = await fetch(resolved.href, { credentials: 'same-origin' });
        if (res.ok) {
          chunks.push(await res.text());
        }
      }
    } catch {
      // Ignore unreachable stylesheet
    }
  }

  // Strip external @import and non-data url(...) calls so SVG foreignObject never taints the canvas
  return chunks
    .join('\n')
    .replace(/@import\s+[^;]+;/gi, '')
    .replace(/url\((['"]?)(?!data:|#)([^)'"]+)\1\)/gi, 'none');
}

function sanitizeInlineStyleUrls(root: Element) {
  const styledEls = [root, ...Array.from(root.querySelectorAll('[style]'))];
  for (const el of styledEls) {
    const s = el.getAttribute('style');
    if (!s) continue;
    if (/url\(/i.test(s)) {
      const sanitized = s.replace(
        /url\((['"]?)(?!data:|#)([^)'"]+)\1\)/gi,
        'none'
      );
      el.setAttribute('style', sanitized);
    }
  }
}

export interface CapturedPageBitmap {
  canvas: HTMLCanvasElement;
  logicalWidth: number;
  logicalHeight: number;
  isFallbackCard?: boolean;
}

export function drawFallbackSlideCanvas(options: {
  width: number;
  height: number;
  isDark: boolean;
  orderLabel: string;
  category: string;
  title: string;
  subtitle: string;
  routePath: string;
  summary: string;
  highlights: string[];
}): HTMLCanvasElement {
  const {
    width,
    height,
    isDark,
    orderLabel,
    category,
    title,
    subtitle,
    routePath,
    summary,
    highlights,
  } = options;
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  ctx.fillStyle = isDark ? '#0D0C12' : '#F8F7FC';
  ctx.fillRect(0, 0, width, height);

  // Subtle top accent line
  ctx.fillStyle = '#6D4AFF';
  ctx.fillRect(0, 0, width, 6);

  const padX = Math.round(width * 0.08);
  let y = Math.round(height * 0.14);
  const maxTextW = width - padX * 2;

  ctx.fillStyle = isDark ? '#B9A7FF' : '#6D4AFF';
  ctx.font = '600 18px "IBM Plex Sans Thai", sans-serif';
  ctx.fillText(`${orderLabel} · ${category} · ${routePath}`, padX, y);
  y += 48;

  ctx.fillStyle = isDark ? '#F4F3F8' : '#22212A';
  ctx.font = '700 40px "IBM Plex Sans Thai", sans-serif';
  y = drawWrappedText(ctx, title, padX, y, maxTextW, 50);
  y += 12;

  ctx.fillStyle = isDark ? '#A19DB2' : '#6F6B7E';
  ctx.font = '400 22px "IBM Plex Sans Thai", sans-serif';
  y = drawWrappedText(ctx, subtitle, padX, y, maxTextW, 32);
  y += 28;

  ctx.fillStyle = isDark ? '#CEC9DE' : '#3D394C';
  ctx.font = '400 20px "IBM Plex Sans Thai", sans-serif';
  y = drawWrappedText(ctx, summary, padX, y, maxTextW, 30);
  y += 32;

  highlights.forEach((hl, idx) => {
    ctx.fillStyle = isDark ? '#B9A7FF' : '#6D4AFF';
    ctx.font = '700 18px "IBM Plex Sans Thai", sans-serif';
    ctx.fillText(`0${idx + 1}.`, padX, y);
    ctx.fillStyle = isDark ? '#EAE7F4' : '#22212A';
    ctx.font = '400 18px "IBM Plex Sans Thai", sans-serif';
    y = drawWrappedText(ctx, hl, padX + 44, y, maxTextW - 44, 28);
    y += 12;
  });

  return c;
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  startY: number,
  maxWidth: number,
  lineHeight: number
): number {
  const words = text.split(/\s+/);
  let line = '';
  let y = startY;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y);
      line = word;
      y += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, y);
    y += lineHeight;
  }
  return y;
}

export async function captureIframeDocumentBitmap(options: {
  doc: Document;
  win: Window;
  viewportWidth: number;
  viewportHeight: number;
  isDark: boolean;
  fallbackMeta: {
    orderLabel: string;
    category: string;
    title: string;
    subtitle: string;
    routePath: string;
    summary: string;
    highlights: string[];
  };
}): Promise<CapturedPageBitmap> {
  const { doc, viewportWidth, viewportHeight, isDark, fallbackMeta } = options;

  try {
    const scrollEl = doc.scrollingElement || doc.documentElement || doc.body;
    const rawHeight = Math.max(
      viewportHeight,
      scrollEl?.scrollHeight || 0,
      doc.body?.scrollHeight || 0
    );
    const fullHeight = Math.min(rawHeight, 6800);

    const clonedHtml = doc.documentElement.cloneNode(true) as HTMLElement;

    // Strip scripts, noscripts, nested iframes, and stylesheet link tags (we inline CSS cleanly)
    clonedHtml
      .querySelectorAll('script, noscript, iframe, link[rel="stylesheet"]')
      .forEach((el) => el.remove());

    // Convert live <canvas> elements (including WebGL if preserveDrawingBuffer or static canvas) to data-URL <img>
    const origCanvases = Array.from(doc.querySelectorAll('canvas'));
    const clonedCanvases = Array.from(clonedHtml.querySelectorAll('canvas'));
    origCanvases.forEach((origCanvas, idx) => {
      const clonedCanvas = clonedCanvases[idx];
      if (!clonedCanvas || !clonedCanvas.parentNode) return;
      try {
        const dataUrl = origCanvas.toDataURL('image/png');
        const replacement = doc.createElement('img');
        replacement.src = dataUrl;
        replacement.className = clonedCanvas.className;
        replacement.setAttribute(
          'style',
          clonedCanvas.getAttribute('style') ||
            `width:${origCanvas.clientWidth || viewportWidth}px;height:${origCanvas.clientHeight || viewportHeight}px;display:block;`
        );
        clonedCanvas.parentNode.replaceChild(replacement, clonedCanvas);
      } catch {
        const box = doc.createElement('div');
        box.className = clonedCanvas.className;
        box.setAttribute(
          'style',
          `width:${origCanvas.clientWidth || 320}px;height:${origCanvas.clientHeight || 200}px;background:#18132B;`
        );
        clonedCanvas.parentNode.replaceChild(box, clonedCanvas);
      }
    });

    // Replace <video> elements with safe snapshots or sleek placeholder
    const origVideos = Array.from(doc.querySelectorAll('video'));
    const clonedVideos = Array.from(clonedHtml.querySelectorAll('video'));
    origVideos.forEach((origVideo, idx) => {
      const clonedVideo = clonedVideos[idx];
      if (!clonedVideo || !clonedVideo.parentNode) return;
      let capturedUrl: string | null = null;
      try {
        if (origVideo.videoWidth > 0 && origVideo.videoHeight > 0) {
          const vc = document.createElement('canvas');
          vc.width = Math.min(origVideo.videoWidth, 960);
          vc.height = Math.max(
            1,
            Math.round((origVideo.videoHeight / origVideo.videoWidth) * vc.width)
          );
          const vctx = vc.getContext('2d');
          if (vctx) {
            vctx.drawImage(origVideo, 0, 0, vc.width, vc.height);
            capturedUrl = vc.toDataURL('image/jpeg', 0.85);
          }
        }
      } catch {
        capturedUrl = null;
      }
      if (capturedUrl) {
        const imgEl = doc.createElement('img');
        imgEl.src = capturedUrl;
        imgEl.className = clonedVideo.className;
        imgEl.setAttribute('style', 'object-fit:cover;width:100%;height:100%;');
        clonedVideo.parentNode.replaceChild(imgEl, clonedVideo);
      } else {
        const divEl = doc.createElement('div');
        divEl.className = clonedVideo.className;
        divEl.setAttribute(
          'style',
          'background:linear-gradient(135deg,#251B47,#141122);width:100%;height:100%;'
        );
        clonedVideo.parentNode.replaceChild(divEl, clonedVideo);
      }
    });

    // Inline same-origin / readable <img> elements into data URLs
    const origImages = Array.from(doc.querySelectorAll('img'));
    const clonedImages = Array.from(clonedHtml.querySelectorAll('img'));
    await Promise.all(
      origImages.map(async (origImg, idx) => {
        const clonedImg = clonedImages[idx];
        if (!clonedImg) return;
        const currentSrc = clonedImg.getAttribute('src') || '';
        if (currentSrc.startsWith('data:')) return;
        const safeUrl = await imageElementToSafeDataUrl(origImg);
        if (safeUrl) {
          clonedImg.setAttribute('src', safeUrl);
          clonedImg.removeAttribute('srcset');
        } else {
          // Neutralize external image URL so SVG never taints the recording canvas
          const fallbackDiv = doc.createElement('div');
          fallbackDiv.className = clonedImg.className;
          const alt = clonedImg.getAttribute('alt') || '';
          fallbackDiv.setAttribute(
            'style',
            `${clonedImg.getAttribute('style') || ''};background:${
              isDark ? '#1D1830' : '#ECE8F7'
            };display:flex;align-items:center;justify-content:center;color:${
              isDark ? '#B9A7FF' : '#4930A8'
            };font-size:11px;overflow:hidden;`
          );
          if (alt && !alt.toLowerCase().includes('logo')) {
            fallbackDiv.textContent = alt.slice(0, 42);
          }
          clonedImg.parentNode?.replaceChild(fallbackDiv, clonedImg);
        }
      })
    );

    sanitizeInlineStyleUrls(clonedHtml);

    // Strip any external href/xlink:href inside SVGs
    clonedHtml.querySelectorAll('image, use').forEach((el) => {
      const href = el.getAttribute('href') || el.getAttribute('xlink:href') || '';
      if (href && !href.startsWith('data:') && !href.startsWith('#')) {
        el.remove();
      }
    });

    const cssText = await collectSafeInlineStyles(doc);
    const headEl = clonedHtml.querySelector('head') || doc.createElement('head');
    const styleNode = doc.createElement('style');
    styleNode.textContent = `
      ${cssText}
      html, body {
        margin: 0 !important;
        padding: 0 !important;
        width: ${viewportWidth}px !important;
        min-height: ${fullHeight}px !important;
        height: auto !important;
        overflow: visible !important;
        background: ${isDark ? '#0D0C12' : '#FFFFFF'} !important;
      }
      * {
        animation: none !important;
        transition: none !important;
      }
    `;
    headEl.appendChild(styleNode);
    if (!headEl.parentNode) {
      clonedHtml.insertBefore(headEl, clonedHtml.firstChild);
    }

    clonedHtml.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml');
    const xhtml = new XMLSerializer().serializeToString(clonedHtml);

    const svgString = `<svg xmlns="http://www.w3.org/2000/svg" width="${viewportWidth}" height="${fullHeight}"><foreignObject x="0" y="0" width="100%" height="100%">${xhtml}</foreignObject></svg>`;
    const svgDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgString)}`;

    const loadedSvgImg = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('SVG rasterization failed'));
      img.src = svgDataUrl;
    });

    const outCanvas = document.createElement('canvas');
    outCanvas.width = viewportWidth;
    outCanvas.height = fullHeight;
    const ctx = outCanvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D unavailable');

    ctx.fillStyle = isDark ? '#0D0C12' : '#FFFFFF';
    ctx.fillRect(0, 0, viewportWidth, fullHeight);
    ctx.drawImage(loadedSvgImg, 0, 0, viewportWidth, fullHeight);

    // Probe readability to guarantee untainted stream
    ctx.getImageData(0, 0, 1, 1);

    return {
      canvas: outCanvas,
      logicalWidth: viewportWidth,
      logicalHeight: fullHeight,
    };
  } catch {
    const fallbackCanvas = drawFallbackSlideCanvas({
      width: viewportWidth,
      height: viewportHeight,
      isDark,
      ...fallbackMeta,
    });
    return {
      canvas: fallbackCanvas,
      logicalWidth: viewportWidth,
      logicalHeight: viewportHeight,
      isFallbackCard: true,
    };
  }
}

export interface SlideClipInput {
  id: string;
  order: number;
  category: string;
  title: string;
  subtitle: string;
  routePath: string;
  summary: string;
  highlights: string[];
}

export interface VideoExportProgress {
  phase: 'loading-page' | 'capturing' | 'scrolling' | 'finalizing';
  slideIndex: number;
  totalSlides: number;
  slideTitle: string;
  percent: number;
  elapsedMs: number;
}

export interface RenderedVideoResult {
  blob: Blob;
  mimeType: string;
  extension: 'mp4' | 'webm';
  durationMs: number;
}

function drawCornerCaption(
  ctx: CanvasRenderingContext2D,
  outputW: number,
  outputH: number,
  slide: SlideClipInput,
  totalSlides: number,
  slideIdx: number,
  scrollPct: number
) {
  const pad = Math.round(outputW * 0.025);
  const barH = 38;
  const barW = Math.min(outputW - pad * 2, 540);
  const x = pad;
  const y = outputH - pad - barH;

  ctx.save();
  ctx.fillStyle = 'rgba(15, 13, 24, 0.78)';
  ctx.beginPath();
  ctx.roundRect(x, y, barW, barH, 10);
  ctx.fill();

  ctx.fillStyle = '#B9A7FF';
  ctx.font = '600 12px "IBM Plex Sans Thai", sans-serif';
  const indexText = `${String(slideIdx + 1).padStart(2, '0')}/${String(totalSlides).padStart(2, '0')}`;
  ctx.fillText(indexText, x + 14, y + 23);

  ctx.fillStyle = '#F4F3F8';
  ctx.font = '600 12px "IBM Plex Sans Thai", sans-serif';
  const label = `${slide.title} · ${slide.routePath}`;
  const maxLabelW = barW - 120;
  let clipped = label;
  while (clipped.length > 8 && ctx.measureText(clipped).width > maxLabelW) {
    clipped = `${clipped.slice(0, -2)}…`;
  }
  ctx.fillText(clipped, x + 64, y + 23);

  ctx.fillStyle = '#A19DB2';
  ctx.font = '600 11px ui-monospace, monospace';
  const pctStr = `${Math.round(scrollPct * 100)}%`;
  const pctW = ctx.measureText(pctStr).width;
  ctx.fillText(pctStr, x + barW - pctW - 14, y + 23);
  ctx.restore();
}

export async function renderSlidesToVideoBlob(options: {
  slides: SlideClipInput[];
  aspect: VideoAspectPreset;
  speed: ScrollSpeedPreset;
  isDark: boolean;
  onProgress: (progress: VideoExportProgress) => void;
  previewCanvasRef?: HTMLCanvasElement | null;
  signal: AbortSignal;
  shouldStopEarly?: () => boolean;
}): Promise<RenderedVideoResult> {
  const {
    slides,
    aspect,
    speed,
    isDark,
    onProgress,
    previewCanvasRef,
    signal,
    shouldStopEarly,
  } = options;

  const isMobile = aspect === 'mobile-9-16';
  const outputW = isMobile ? 720 : 1280;
  const outputH = isMobile ? 1280 : 720;
  const viewportW = isMobile ? 390 : 1280;
  const viewportH = isMobile ? 693 : 720;

  const recordCanvas = previewCanvasRef || document.createElement('canvas');
  recordCanvas.width = outputW;
  recordCanvas.height = outputH;
  const ctx = recordCanvas.getContext('2d');
  if (!ctx) throw new Error('ไม่สามารถสร้าง Canvas สำหรับบันทึกวิดีโอได้');

  const mimeChoice = pickBestRecordingMimeType();
  const stream = recordCanvas.captureStream(30);
  const recorderOptions: MediaRecorderOptions = {
    videoBitsPerSecond: isMobile ? 3_200_000 : 4_800_000,
  };
  if (mimeChoice.mimeType) {
    recorderOptions.mimeType = mimeChoice.mimeType;
  }

  const recorder = new MediaRecorder(stream, recorderOptions);
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const startedAt = performance.now();
  recorder.start(250);

  // Create one hidden same-origin iframe to load & capture each page cleanly
  const hiddenIframe = document.createElement('iframe');
  hiddenIframe.setAttribute('aria-hidden', 'true');
  hiddenIframe.style.position = 'fixed';
  hiddenIframe.style.left = '-9999px';
  hiddenIframe.style.top = '0';
  hiddenIframe.style.width = `${viewportW}px`;
  hiddenIframe.style.height = `${viewportH}px`;
  hiddenIframe.style.border = '0';
  hiddenIframe.style.opacity = '0';
  hiddenIframe.style.pointerEvents = 'none';
  document.body.appendChild(hiddenIframe);

  const loadRouteInHiddenIframe = async (routePath: string) => {
    await new Promise<void>((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        resolve();
      };
      const timer = window.setTimeout(done, 4500);
      hiddenIframe.onload = () => {
        window.clearTimeout(timer);
        done();
      };
      hiddenIframe.src = routePath;
    });
    // Wait briefly for lazy-loaded React chunks & fonts to render
    await new Promise((r) => window.setTimeout(r, 1100));
  };

  const pxPerSec = SCROLL_SPEED_PX_PER_SEC[speed];

  try {
    for (let i = 0; i < slides.length; i++) {
      if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
      if (shouldStopEarly?.()) break;
      const slide = slides[i];

      onProgress({
        phase: 'loading-page',
        slideIndex: i,
        totalSlides: slides.length,
        slideTitle: slide.title,
        percent: Math.round((i / slides.length) * 100),
        elapsedMs: performance.now() - startedAt,
      });

      await loadRouteInHiddenIframe(slide.routePath);
      if (signal.aborted) throw new DOMException('Aborted', 'AbortError');

      onProgress({
        phase: 'capturing',
        slideIndex: i,
        totalSlides: slides.length,
        slideTitle: slide.title,
        percent: Math.round(((i + 0.15) / slides.length) * 100),
        elapsedMs: performance.now() - startedAt,
      });

      let bitmap: CapturedPageBitmap;
      const iframeDoc = hiddenIframe.contentDocument;
      const iframeWin = hiddenIframe.contentWindow;

      if (iframeDoc && iframeWin) {
        if (isDark) {
          iframeDoc.documentElement.classList.add('dark');
        } else {
          iframeDoc.documentElement.classList.remove('dark');
        }
        await new Promise((r) => window.setTimeout(r, 120));
        bitmap = await captureIframeDocumentBitmap({
          doc: iframeDoc,
          win: iframeWin,
          viewportWidth: viewportW,
          viewportHeight: viewportH,
          isDark,
          fallbackMeta: {
            orderLabel: String(slide.order).padStart(2, '0'),
            category: slide.category,
            title: slide.title,
            subtitle: slide.subtitle,
            routePath: slide.routePath,
            summary: slide.summary,
            highlights: slide.highlights,
          },
        });
      } else {
        bitmap = {
          canvas: drawFallbackSlideCanvas({
            width: viewportW,
            height: viewportH,
            isDark,
            orderLabel: String(slide.order).padStart(2, '0'),
            category: slide.category,
            title: slide.title,
            subtitle: slide.subtitle,
            routePath: slide.routePath,
            summary: slide.summary,
            highlights: slide.highlights,
          }),
          logicalWidth: viewportW,
          logicalHeight: viewportH,
          isFallbackCard: true,
        };
      }

      const maxScrollY = Math.max(0, bitmap.logicalHeight - viewportH);
      const leadHoldMs = 750;
      const tailHoldMs = 850;
      const scrollDurationMs =
        maxScrollY > 24
          ? Math.max(2400, Math.round((maxScrollY / pxPerSec) * 1000))
          : 2600;
      const totalSlideMs = leadHoldMs + scrollDurationMs + tailHoldMs;
      const slideStart = performance.now();

      await new Promise<void>((resolve, reject) => {
        const renderFrame = () => {
          if (signal.aborted) {
            reject(new DOMException('Aborted', 'AbortError'));
            return;
          }
          const now = performance.now();
          const elapsedSlide = now - slideStart;
          const scrollRatio =
            elapsedSlide <= leadHoldMs
              ? 0
              : elapsedSlide >= leadHoldMs + scrollDurationMs
                ? 1
                : (elapsedSlide - leadHoldMs) / scrollDurationMs;

          // Smooth ease at very start and end of scroll
          const eased =
            scrollRatio < 0.08
              ? (scrollRatio / 0.08) * (scrollRatio / 0.08) * 0.08
              : scrollRatio > 0.92
                ? 1 - Math.pow((1 - scrollRatio) / 0.08, 2) * 0.08
                : scrollRatio;

          const srcY = Math.round(eased * maxScrollY);
          ctx.fillStyle = isDark ? '#0D0C12' : '#FFFFFF';
          ctx.fillRect(0, 0, outputW, outputH);
          ctx.drawImage(
            bitmap.canvas,
            0,
            srcY,
            viewportW,
            viewportH,
            0,
            0,
            outputW,
            outputH
          );

          drawCornerCaption(
            ctx,
            outputW,
            outputH,
            slide,
            slides.length,
            i,
            scrollRatio
          );

          const overallFraction = (i + Math.min(1, elapsedSlide / totalSlideMs)) / slides.length;
          onProgress({
            phase: 'scrolling',
            slideIndex: i,
            totalSlides: slides.length,
            slideTitle: slide.title,
            percent: Math.min(99, Math.round(overallFraction * 100)),
            elapsedMs: now - startedAt,
          });

          if (elapsedSlide >= totalSlideMs || shouldStopEarly?.()) {
            resolve();
            return;
          }
          window.setTimeout(renderFrame, 33);
        };
        renderFrame();
      });
      if (shouldStopEarly?.()) break;
    }

    onProgress({
      phase: 'finalizing',
      slideIndex: slides.length - 1,
      totalSlides: slides.length,
      slideTitle: slides[slides.length - 1]?.title || '',
      percent: 99,
      elapsedMs: performance.now() - startedAt,
    });

    const blob = await new Promise<Blob>((resolve) => {
      recorder.onstop = () => {
        resolve(
          new Blob(chunks, {
            type: mimeChoice.mimeType || 'video/webm',
          })
        );
      };
      if (recorder.state !== 'inactive') {
        recorder.stop();
      } else {
        resolve(new Blob(chunks, { type: mimeChoice.mimeType || 'video/webm' }));
      }
    });

    return {
      blob,
      mimeType: mimeChoice.mimeType || 'video/webm',
      extension: mimeChoice.extension,
      durationMs: performance.now() - startedAt,
    };
  } finally {
    hiddenIframe.remove();
    stream.getTracks().forEach((t) => t.stop());
    if (recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        // Ignore stop cleanup error
      }
    }
  }
}
