import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';

export type PlatformKind = 'web' | 'mobile' | 'desktop';

interface DesktopBridgeAPI {
  isDesktop: boolean;
  readKey: (key: string) => Promise<string | null>;
  writeKey: (key: string, value: string) => Promise<boolean>;
  removeKey: (key: string) => Promise<boolean>;
  toggleFullscreen: () => Promise<boolean>;
  isFullscreen: () => Promise<boolean>;
  quitApp: () => Promise<void>;
}

declare global {
  interface Window {
    cityTycoonDesktop?: DesktopBridgeAPI;
  }
}

export function getPlatformKind(): PlatformKind {
  if (typeof window !== 'undefined' && window.cityTycoonDesktop?.isDesktop) {
    return 'desktop';
  }
  try {
    if (Capacitor.isNativePlatform()) return 'mobile';
  } catch {
    // Running in Node/Vitest or plain browser
  }
  return 'web';
}

export async function platformReadKey(key: string): Promise<string | null> {
  if (typeof window === 'undefined') return null;
  if (window.cityTycoonDesktop?.readKey) {
    return window.cityTycoonDesktop.readKey(key);
  }
  if (getPlatformKind() === 'mobile') {
    const res = await Preferences.get({ key });
    return res.value ?? null;
  }
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export async function platformWriteKey(key: string, value: string): Promise<void> {
  if (typeof window === 'undefined') return;
  if (window.cityTycoonDesktop?.writeKey) {
    await window.cityTycoonDesktop.writeKey(key, value);
    return;
  }
  if (getPlatformKind() === 'mobile') {
    await Preferences.set({ key, value });
    return;
  }
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage quota exceeded or unavailable
  }
}

export async function platformRemoveKey(key: string): Promise<void> {
  if (typeof window === 'undefined') return;
  if (window.cityTycoonDesktop?.removeKey) {
    await window.cityTycoonDesktop.removeKey(key);
    return;
  }
  if (getPlatformKind() === 'mobile') {
    await Preferences.remove({ key });
    return;
  }
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore
  }
}

export async function platformIsFullscreen(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  if (window.cityTycoonDesktop?.isFullscreen) {
    return window.cityTycoonDesktop.isFullscreen();
  }
  return Boolean(document.fullscreenElement);
}

export async function platformToggleFullscreen(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  if (window.cityTycoonDesktop?.toggleFullscreen) {
    return window.cityTycoonDesktop.toggleFullscreen();
  }
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return false;
    }
    await document.documentElement.requestFullscreen();
    return true;
  } catch {
    return false;
  }
}

export async function platformQuitApp(): Promise<void> {
  if (typeof window !== 'undefined' && window.cityTycoonDesktop?.quitApp) {
    await window.cityTycoonDesktop.quitApp();
  }
}

export function registerLifecycleHooks(handlers: {
  onPause: () => void;
  onResume: () => void;
}): () => void {
  const cleanups: Array<() => void> = [];

  if (typeof document !== 'undefined') {
    const onVis = () => {
      if (document.hidden) handlers.onPause();
      else handlers.onResume();
    };
    document.addEventListener('visibilitychange', onVis);
    cleanups.push(() => document.removeEventListener('visibilitychange', onVis));
  }

  if (getPlatformKind() === 'mobile') {
    let removed = false;
    CapApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive) handlers.onResume();
      else handlers.onPause();
    }).then((sub) => {
      if (removed) sub.remove();
      else cleanups.push(() => { sub.remove(); });
    }).catch(() => { /* ignore */ });
    cleanups.push(() => { removed = true; });
  }

  return () => {
    for (const fn of cleanups) fn();
  };
}
