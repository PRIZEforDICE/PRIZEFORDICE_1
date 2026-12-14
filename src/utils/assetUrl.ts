/**
 * Resolves root-relative public or bundled asset URLs against Vite's BASE_URL
 * so images/videos work both at root `/` (Node/Vercel/Cloud Run) and subpath
 * deployments like GitHub Pages (`/PRIZE_FORDICE/`).
 */
export function resolveAppAssetUrl(src?: string | null): string {
  if (!src) return '';
  const trimmed = src.trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('//')
  ) {
    return trimmed;
  }

  const rawBase = import.meta.env.BASE_URL || '/';
  const normalizedBase = rawBase === '/' ? '' : rawBase.replace(/\/+$/, '');
  if (!normalizedBase) return trimmed;

  if (trimmed === normalizedBase || trimmed.startsWith(`${normalizedBase}/`)) {
    return trimmed;
  }
  if (trimmed.startsWith('/')) {
    return `${normalizedBase}${trimmed}`;
  }
  return `${normalizedBase}/${trimmed}`;
}

const OPTIMIZABLE_BUCKETS = [160, 480, 800, 1280, 1600] as const;

function snapWidthBucket(targetWidth: number): number {
  for (const bucket of OPTIMIZABLE_BUCKETS) {
    if (targetWidth <= bucket) return bucket;
  }
  return 1600;
}

export function isOptimizableLocalImage(src?: string | null): boolean {
  if (!src) return false;
  const trimmed = src.trim();
  if (!trimmed) return false;
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('//')
  ) {
    return false;
  }
  const clean = trimmed.split('?')[0].split('#')[0].toLowerCase();
  const isLocalAsset =
    clean.startsWith('/assets/aistudio/') ||
    clean.startsWith('/uploads/') ||
    clean.startsWith('/src/assets/images/');
  if (!isLocalAsset) return false;
  return (
    clean.endsWith('.png') ||
    clean.endsWith('.jpg') ||
    clean.endsWith('.jpeg') ||
    clean.endsWith('.webp')
  );
}

/**
 * Resolves a fast resized WebP proxy URL (`/api/media/opt`) for multi-MB local
 * PNG/JPG assets when running on our Node backend (`BASE_URL === '/'`).
 */
export function resolveOptimizedImageUrl(src?: string | null, maxWidth = 800): string {
  const direct = resolveAppAssetUrl(src);
  if (!direct) return '';
  const rawBase = import.meta.env.BASE_URL || '/';
  if (rawBase !== '/') return direct;
  if (!isOptimizableLocalImage(src)) return direct;
  const cleanPath = src!.trim().split('#')[0];
  const bucket = snapWidthBucket(maxWidth);
  return `/api/media/opt?src=${encodeURIComponent(cleanPath)}&w=${bucket}`;
}

export function resolveOptimizedImageSrcSet(
  src?: string | null,
  maxWidth = 800
): string | undefined {
  const rawBase = import.meta.env.BASE_URL || '/';
  if (rawBase !== '/') return undefined;
  if (!isOptimizableLocalImage(src)) return undefined;
  const cleanPath = src!.trim().split('#')[0];
  const ceiling = snapWidthBucket(maxWidth);
  const candidateWidths = OPTIMIZABLE_BUCKETS.filter((w) => w <= ceiling);
  if (candidateWidths.length <= 1) return undefined;
  return candidateWidths
    .map((w) => `/api/media/opt?src=${encodeURIComponent(cleanPath)}&w=${w} ${w}w`)
    .join(', ');
}
