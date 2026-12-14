export const FEATURE_FLAGS = {
  littleGalaxyEnabled: false,
  galleryEnabled: false,
} as const;

export function isLittleGalaxyRoutePath(pathname: string): boolean {
  const clean = (pathname || '/').split('?')[0].replace(/\/+$/, '') || '/';
  return (
    clean === '/little-galaxy' ||
    clean.startsWith('/little-galaxy/') ||
    clean === '/memory-chain' ||
    clean.startsWith('/memory-chain/')
  );
}

export function isGalleryRoutePath(pathname: string): boolean {
  const clean = (pathname || '/').split('?')[0].replace(/\/+$/, '') || '/';
  return (
    clean === '/gallery' ||
    clean === '/dice/gallery' ||
    clean === '/gallery/upload' ||
    clean.startsWith('/gallery/uploader/') ||
    clean.startsWith('/gallery/')
  );
}
