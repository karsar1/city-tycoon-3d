import { useEffect, useState } from 'react';
import { Globe, Maximize2, Minimize2, Settings, X } from 'lucide-react';
import { AppLanguage, setLanguage, useI18n } from '../i18n/i18n';
import { platformIsFullscreen, platformToggleFullscreen } from '../platform/platformBridge';
import { GameSettings, GraphicsQuality, TRADE_TIMER_OPTIONS, TURN_TIMER_OPTIONS } from '../storage/settingsStore';

interface SettingsModalProps {
  settings: GameSettings;
  onUpdate: (patch: Partial<GameSettings>) => void;
  onClose: () => void;
}

export function SettingsModal({ settings, onUpdate, onClose }: SettingsModalProps) {
  const { t, lang } = useI18n();
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    platformIsFullscreen().then(setFullscreen);
  }, []);

  const toggleFs = async () => {
    const next = await platformToggleFullscreen();
    setFullscreen(next);
  };

  const changeLang = (next: AppLanguage) => {
    setLanguage(next);
    onUpdate({ language: next });
  };

  const qualityLabel: Record<GraphicsQuality, string> = {
    low: lang === 'ru' ? 'Низкое' : 'Low',
    medium: lang === 'ru' ? 'Среднее' : 'Medium',
    high: lang === 'ru' ? 'Высокое' : 'High',
    ultra: lang === 'ru' ? 'Ультра' : 'Ultra',
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-card" style={{ maxWidth: 460 }}>
        <div className="modal-header">
          <h2 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Settings size={20} color="#1F9D6B" /> {t('settingsTitle')}
          </h2>
          <button className="btn btn-ghost icon-btn" onClick={onClose} aria-label={t('close')}>
            <X size={18} />
          </button>
        </div>

        {/* Язык интерфейса — мгновенное переключение */}
        <div style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
            <Globe size={15} /> {t('language')}
          </div>
          <div className="grid-2">
            <button
              className={`btn btn-sm ${lang === 'ru' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => changeLang('ru')}
            >
              Русский
            </button>
            <button
              className={`btn btn-sm ${lang === 'en' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => changeLang('en')}
            >
              English
            </button>
          </div>
        </div>

        <div className="slider-row">
          <div className="slider-label">
            <span>{t('soundEffects')}</span>
            <span>{Math.round(settings.sfxVolume * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.sfxVolume}
            onChange={(e) => onUpdate({ sfxVolume: Number(e.target.value) })}
          />
        </div>

        <div className="slider-row">
          <div className="slider-label">
            <span>{t('ambientMusic')}</span>
            <span>{Math.round(settings.musicVolume * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.musicVolume}
            onChange={(e) => onUpdate({ musicVolume: Number(e.target.value) })}
          />
        </div>

        <div className="slider-row">
          <div className="slider-label">
            <span>{t('cameraSensitivity')}</span>
            <span>{settings.cameraSensitivity.toFixed(1)}×</span>
          </div>
          <input
            type="range"
            min={0.5}
            max={2.0}
            step={0.1}
            value={settings.cameraSensitivity}
            onChange={(e) => onUpdate({ cameraSensitivity: Number(e.target.value) })}
          />
        </div>

        <div style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 6 }}>{t('graphicsQuality')}</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
            {(['low', 'medium', 'high', 'ultra'] as GraphicsQuality[]).map((q) => (
              <button
                key={q}
                className={`btn btn-sm ${settings.graphicsQuality === q ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => onUpdate({ graphicsQuality: q })}
              >
                {qualityLabel[q]}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
          <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 14, fontWeight: 700 }}>
            <span>{t('autoFollowCamera')}</span>
            <input
              type="checkbox"
              checked={settings.autoFollowCamera}
              onChange={(e) => onUpdate({ autoFollowCamera: e.target.checked })}
            />
          </label>
          <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 14, fontWeight: 700 }}>
            <span>{t('hotseatHandoff')}</span>
            <input
              type="checkbox"
              checked={settings.hotseatHandoff}
              onChange={(e) => onUpdate({ hotseatHandoff: e.target.checked })}
            />
          </label>
          <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 14, fontWeight: 700 }}>
            <span>{t('aiTurnSpeed')}</span>
            <button
              className="btn btn-sm btn-secondary"
              onClick={() => onUpdate({ aiSpeed: settings.aiSpeed === 1 ? 2 : 1 })}
            >
              {settings.aiSpeed}×
            </button>
          </label>
        </div>

        <div className="settings-section">
          <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 6 }}>{t('turnTimer')}</div>
          <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 13, fontWeight: 700, marginBottom: 8 }}>
            <span>{lang === 'ru' ? 'Автозавершение при истечении времени' : 'Auto-resolve turn when time runs out'}</span>
            <input
              type="checkbox"
              checked={settings.turnTimerEnabled}
              onChange={(e) => onUpdate({ turnTimerEnabled: e.target.checked })}
            />
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6, opacity: settings.turnTimerEnabled ? 1 : 0.45 }}>
            {TURN_TIMER_OPTIONS.map((sec) => (
              <button
                key={sec}
                className={`btn btn-sm ${settings.turnTimerSeconds === sec ? 'btn-primary' : 'btn-secondary'}`}
                disabled={!settings.turnTimerEnabled}
                onClick={() => onUpdate({ turnTimerSeconds: sec })}
              >
                {sec}{lang === 'ru' ? 'с' : 's'}
              </button>
            ))}
          </div>
        </div>

        <div className="settings-section">
          <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 6 }}>{t('tradeTimer')}</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
            {TRADE_TIMER_OPTIONS.map((sec) => (
              <button
                key={sec}
                className={`btn btn-sm ${settings.tradeTimerSeconds === sec ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => onUpdate({ tradeTimerSeconds: sec })}
              >
                {sec}{lang === 'ru' ? 'с' : 's'}
              </button>
            ))}
          </div>
        </div>

        <div className="grid-2">
          <button className="btn btn-secondary" onClick={toggleFs}>
            {fullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            {fullscreen ? t('exitFullscreen') : t('fullscreen')}
          </button>
          <button className="btn btn-primary" onClick={onClose}>
            {t('done')}
          </button>
        </div>
      </div>
    </div>
  );
}
