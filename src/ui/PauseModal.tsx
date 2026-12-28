import { FolderOpen, Home, Play, Power, Save, Settings } from 'lucide-react';
import { useI18n } from '../i18n/i18n';
import { getPlatformKind, platformQuitApp } from '../platform/platformBridge';

interface PauseModalProps {
  onResume: () => void;
  onSave: () => void;
  onLoad: () => void;
  onSettings: () => void;
  onMenu: () => void;
}

export function PauseModal({ onResume, onSave, onLoad, onSettings, onMenu }: PauseModalProps) {
  const { t } = useI18n();
  const isDesktop = getPlatformKind() === 'desktop';
  return (
    <div className="modal-backdrop">
      <div className="modal-card" style={{ maxWidth: 360 }}>
        <h2 className="modal-title" style={{ textAlign: 'center', marginBottom: 16 }}>
          {t('paused')}
        </h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button className="btn btn-primary btn-lg" onClick={onResume}>
            <Play size={18} /> {t('resume')}
          </button>
          <button className="btn btn-secondary" onClick={onSave}>
            <Save size={16} /> {t('saveGame')}
          </button>
          <button className="btn btn-secondary" onClick={onLoad}>
            <FolderOpen size={16} /> {t('loadGame')}
          </button>
          <button className="btn btn-secondary" onClick={onSettings}>
            <Settings size={16} /> {t('settings')}
          </button>
          <button className="btn btn-amber" onClick={onMenu}>
            <Home size={16} /> {t('mainMenu')}
          </button>
          {isDesktop && (
            <button className="btn btn-danger" onClick={() => platformQuitApp()}>
              <Power size={16} /> {t('quitDesktop')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
