import { getCompanyLogoUrl } from '../core/companyLogos';
import { BoardSpace } from '../core/types';

const decodedLogos = new Map<string, HTMLImageElement>();
const pendingLogos = new Map<string, Promise<boolean>>();

export function getLoadedLogoV2(companyId: string): HTMLImageElement | null {
  const img = decodedLogos.get(companyId);
  if (img && img.complete && img.naturalWidth > 0 && img.naturalHeight > 0) {
    return img;
  }
  return null;
}

export function loadSingleLogoV2(companyId: string): Promise<boolean> {
  if (typeof window === 'undefined' || typeof Image === 'undefined') {
    return Promise.resolve(false);
  }
  if (getLoadedLogoV2(companyId)) return Promise.resolve(false);
  const existing = pendingLogos.get(companyId);
  if (existing) return existing;

  const p = new Promise<boolean>((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      pendingLogos.delete(companyId);
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        decodedLogos.set(companyId, img);
        resolve(true);
      } else {
        resolve(false);
      }
    };
    img.onerror = () => {
      pendingLogos.delete(companyId);
      resolve(false);
    };
    img.src = getCompanyLogoUrl(companyId);
  });
  pendingLogos.set(companyId, p);
  return p;
}

export async function preloadBoardLogosV2(spaces: BoardSpace[]): Promise<boolean> {
  const ids = Array.from(
    new Set(spaces.map((s) => s.brand?.companyId).filter((id): id is string => Boolean(id)))
  );
  if (ids.length === 0) return false;
  const loaded = await Promise.all(ids.map((id) => loadSingleLogoV2(id)));
  return loaded.some(Boolean);
}
