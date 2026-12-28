import { platformReadKey, platformWriteKey } from '../platform/platformBridge';
import { AppLanguage, setLanguage } from '../i18n/i18n';

export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';

export interface GameSettings {
  language: AppLanguage;
  sfxVolume: number;         // 0..1
  musicVolume: number;       // 0..1
  graphicsQuality: GraphicsQuality;
  cameraSensitivity: number; // 0.5..2.0
  autoFollowCamera: boolean;
  hotseatHandoff: boolean;
  aiSpeed: 1 | 2;
  turnTimerEnabled: boolean;
  turnTimerSeconds: number;  // default 45
  tradeTimerSeconds: number; // default 25
}

export const TURN_TIMER_OPTIONS = [30, 45, 60, 90] as const;
export const TRADE_TIMER_OPTIONS = [15, 25, 40] as const;

const SETTINGS_KEY = 'citytycoon3d_settings_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  language: 'ru',
  sfxVolume: 0.72,
  musicVolume: 0.25,
  graphicsQuality: 'high',
  cameraSensitivity: 1.0,
  autoFollowCamera: false,
  hotseatHandoff: false,
  aiSpeed: 1,
  turnTimerEnabled: true,
  turnTimerSeconds: 45,
  tradeTimerSeconds: 25,
};

export function detectDefaultQuality(): GraphicsQuality {
  if (typeof window === 'undefined') return 'medium';
  const isTouchSmall = window.innerWidth < 768;
  const cores = navigator.hardwareConcurrency ?? 4;
  if (isTouchSmall || cores <= 2) return 'medium';
  return 'high';
}

export async function loadSettings(): Promise<GameSettings> {
  try {
    const raw = await platformReadKey(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS, graphicsQuality: detectDefaultQuality() };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    const lang: AppLanguage = parsed.language === 'en' ? 'en' : 'ru';
    setLanguage(lang);
    return {
      language: lang,
      sfxVolume: typeof parsed.sfxVolume === 'number' ? Math.max(0, Math.min(1, parsed.sfxVolume)) : DEFAULT_SETTINGS.sfxVolume,
      musicVolume: typeof parsed.musicVolume === 'number' ? Math.max(0, Math.min(1, parsed.musicVolume)) : DEFAULT_SETTINGS.musicVolume,
      graphicsQuality: ['low', 'medium', 'high', 'ultra'].includes(String(parsed.graphicsQuality))
        ? (parsed.graphicsQuality as GraphicsQuality)
        : detectDefaultQuality(),
      cameraSensitivity:
        typeof parsed.cameraSensitivity === 'number'
          ? Math.max(0.5, Math.min(2.0, parsed.cameraSensitivity))
          : DEFAULT_SETTINGS.cameraSensitivity,
      autoFollowCamera: typeof parsed.autoFollowCamera === 'boolean' ? parsed.autoFollowCamera : false,
      hotseatHandoff: typeof parsed.hotseatHandoff === 'boolean' ? parsed.hotseatHandoff : false,
      aiSpeed: parsed.aiSpeed === 2 ? 2 : 1,
      turnTimerEnabled: typeof parsed.turnTimerEnabled === 'boolean' ? parsed.turnTimerEnabled : true,
      turnTimerSeconds:
        typeof parsed.turnTimerSeconds === 'number' && parsed.turnTimerSeconds >= 10 && parsed.turnTimerSeconds <= 600
          ? Math.round(parsed.turnTimerSeconds)
          : DEFAULT_SETTINGS.turnTimerSeconds,
      tradeTimerSeconds:
        typeof parsed.tradeTimerSeconds === 'number' && parsed.tradeTimerSeconds >= 5 && parsed.tradeTimerSeconds <= 300
          ? Math.round(parsed.tradeTimerSeconds)
          : DEFAULT_SETTINGS.tradeTimerSeconds,
    };
  } catch {
    return { ...DEFAULT_SETTINGS, graphicsQuality: detectDefaultQuality() };
  }
}

export async function saveSettings(settings: GameSettings): Promise<void> {
  await platformWriteKey(SETTINGS_KEY, JSON.stringify(settings));
}
