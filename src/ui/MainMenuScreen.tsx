import { FolderOpen, Palette, Play, Settings, UserRound, Users, Wifi } from 'lucide-react';
import { useI18n } from '../i18n/i18n';

interface MainMenuScreenProps {
  hasAutosave: boolean;
  activeThemeName: string;
  profileName: string;
  onNewGame: () => void;
  onOpenOnline: () => void;
  onContinue: () => void;
  onOpenLoads: () => void;
  onOpenThemes: () => void;
  onOpenProfile: () => void;
  onOpenSettings: () => void;
}

export function MainMenuScreen({
  hasAutosave,
  activeThemeName,
  profileName,
  onNewGame,
  onOpenOnline,
  onContinue,
  onOpenLoads,
  onOpenThemes,
  onOpenProfile,
  onOpenSettings,
}: MainMenuScreenProps) {
  const { t } = useI18n();

  return (
    <div className="menu-overlay">
      <div className="menu-brand-card">
        <span className="menu-kicker">
          {activeThemeName === 'Harborview Metropolis' ? t('kicker') : activeThemeName}
        </span>

        <h1 className="menu-title">CITY TYCOON 3D</h1>
        <p className="menu-subtitle">{t('menuSubtitle')}</p>

        <div className="menu-profile-line">
          <UserRound size={14} /> <strong>{profileName}</strong>
        </div>

        <div className="menu-actions">
          <button className="btn btn-primary btn-lg" onClick={onNewGame}>
            <Play size={18} /> {t('newGame')}
          </button>

          <button className="btn btn-secondary btn-lg" onClick={onOpenOnline}>
            <Wifi size={18} /> Онлайн-игра (P2P)
          </button>

          {hasAutosave && (
            <button className="btn btn-amber btn-lg" onClick={onContinue}>
              <Users size={18} /> {t('continueAutosave')}
            </button>
          )}

          <div className="menu-row">
            <button className="btn btn-secondary" onClick={onOpenThemes}>
              <Palette size={16} /> {t('boardThemes')}
            </button>
            <button className="btn btn-secondary" onClick={onOpenProfile}>
              <UserRound size={16} /> {t('playerProfile')}
            </button>
          </div>
          <div className="menu-row">
            <button className="btn btn-secondary" onClick={onOpenLoads}>
              <FolderOpen size={16} /> {t('loadGame')}
            </button>
            <button className="btn btn-secondary" onClick={onOpenSettings}>
              <Settings size={16} /> {t('settings')}
            </button>
          </div>
        </div>
      </div>

      <div className="menu-footer-badge">{t('menuFooter')}</div>
    </div>
  );
}
