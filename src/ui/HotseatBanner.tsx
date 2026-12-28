import { PlayerState } from '../core/types';
import { useI18n } from '../i18n/i18n';

export function HotseatBanner({ player, onReady }: { player: PlayerState; onReady: () => void }) {
  const { lang, t } = useI18n();
  return (
    <div className="modal-backdrop">
      <div className="modal-card" style={{ maxWidth: 380, textAlign: 'center' }}>
        <div
          style={{
            width: 56,
            height: 56,
            borderRadius: '50%',
            background: player.color,
            margin: '0 auto 12px',
            border: '4px solid #fffdf8',
            boxShadow: 'var(--shadow-sm)',
          }}
        />
        <h2 className="modal-title" style={{ marginBottom: 6 }}>
          {t('passTo')} {player.name}
        </h2>
        <p style={{ color: 'var(--text-muted)', marginTop: 0, marginBottom: 18 }}>
          {lang === 'ru'
            ? <>Передайте устройство игроку <strong>{player.name}</strong> для начала хода.</>
            : <>Hand the device to <strong>{player.name}</strong> when ready to take Turn actions.</>}
        </p>
        <button className="btn btn-primary btn-lg" style={{ width: '100%' }} onClick={onReady}>
          {t('imReady')}
        </button>
      </div>
    </div>
  );
}
