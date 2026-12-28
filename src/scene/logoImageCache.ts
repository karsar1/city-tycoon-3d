import { getCompanyLogoUrl } from '../core/companyLogos';
import { BoardSpace } from '../core/types';

const decodedCache = new Map<string, HTMLImageElement>();
const inflightCache = new Map<string, Promise<boolean>>();

export function getCachedLogoImage(companyId: string): HTMLImageElement | null {
  const img = decodedCache.get(companyId);
  if (img && img.complete && img.naturalWidth > 0 && img.naturalHeight > 0) {
    return img;
  }
  return null;
}

export function preloadSingleLogo(companyId: string): Promise<boolean> {
  if (typeof window === 'undefined' || typeof Image === 'undefined') {
    return Promise.resolve(false);
  }
  if (getCachedLogoImage(companyId)) {
    return Promise.resolve(false);
  }
  const existing = inflightCache.get(companyId);
  if (existing) return existing;

  const promise = new Promise<boolean>((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      inflightCache.delete(companyId);
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        decodedCache.set(companyId, img);
        resolve(true);
      } else {
        resolve(false);
      }
    };
    img.onerror = () => {
      inflightCache.delete(companyId);
      resolve(false);
    };
    img.src = getCompanyLogoUrl(companyId);
  });

  inflightCache.set(companyId, promise);
  return promise;
}

/**
 * Preloads and caches all SVG company logos used by the active 40-space board.
 * Resolves `true` if at least one new logo finished decoding so 3D tile textures can refresh.
 */
export async function preloadBoardLogos(spaces: BoardSpace[]): Promise<boolean> {
  const ids = Array.from(
    new Set(spaces.map((s) => s.brand?.companyId).filter((id): id is string => Boolean(id)))
  );
  if (ids.length === 0) return false;
  const results = await Promise.all(ids.map((id) => preloadSingleLogo(id)));
  return results.some(Boolean);
}
