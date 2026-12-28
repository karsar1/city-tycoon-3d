import { Home, RotateCcw, Trophy } from 'lucide-react';
import { getPlayerNetWorth, getPlayerProperties } from '../core/rules';
import { GameState } from '../core/types';
import { useI18n } from '../i18n/i18n';

interface VictoryScreenProps {
  gameState: GameState;
  onPlayAgain: () => void;
  onMainMenu: () => void;
}

export function VictoryScreen({ gameState, onPlayAgain, onMainMenu }: VictoryScreenProps) {
  const { lang, t, pluralDeeds, pluralTurns } = useI18n();
  const ranked = [...gameState.players]
    .map((p) => ({
      player: p,
      netWorth: getPlayerNetWorth(gameState, p.id),
      ownedCount: getPlayerProperties(gameState, p.id).length,
    }))
    .sort((a, b) => Number(a.player.bankrupt) - Number(b.player.bankrupt) || b.netWorth - a.netWorth);

  const winner = ranked[0]?.player;

  return (
    <div className="modal-backdrop">
      <div className="modal-card" style={{ maxWidth: 520, textAlign: 'center' }}>
        <div
          style={{
            width: 68,
            height: 68,
            borderRadius: '50%',
            background: '#FEF3D6',
            border: '3px solid #E68A1E',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 12px',
          }}
        >
          <Trophy size={36} color="#E68A1E" />
        </div>
        <h2 className="modal-title" style={{ fontSize: 28 }}>
          {winner?.name} — {t('winsTitle')}
        </h2>
        <p style={{ color: 'var(--text-muted)', marginTop: 4, marginBottom: 18 }}>
          {lang === 'ru'
            ? `${gameState.themeName ?? 'Мегаполис Харборвью'} обрёл нового магната за ${pluralTurns(gameState.turnNumber)}.`
            : `${gameState.themeName ?? 'Harborview Metropolis'} belongs to a new tycoon after ${pluralTurns(gameState.turnNumber)}.`}
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 20, textAlign: 'left' }}>
          {ranked.map((row, idx) => (
            <div
              key={row.player.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '10px 14px',
                borderRadius: 12,
                background: idx === 0 ? '#FEF8E7' : '#fffdf8',
                border: `2px solid ${idx === 0 ? '#E68A1E' : 'var(--border)'}`,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <strong style={{ width: 20 }}>#{idx + 1}</strong>
                <span className="player-dot" style={{ background: row.player.color }} />
                <div>
                  <div style={{ fontWeight: 800 }}>{row.player.name}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    {pluralDeeds(row.ownedCount)} · {row.player.stats.housesBuilt} {lang === 'ru' ? 'д.' : 'H'} · {row.player.stats.hotelsBuilt} {lang === 'ru' ? 'неб.' : 'HT'}
                  </div>
                </div>
              </div>
              <strong style={{ color: row.player.bankrupt ? '#94A3B8' : '#1F9D6B' }}>
                {row.player.bankrupt ? t('bankrupt') : `$${row.netWorth}`}
              </strong>
            </div>
          ))}
        </div>

        <div className="grid-2">
          <button className="btn btn-primary btn-lg" onClick={onPlayAgain}>
            <RotateCcw size={18} /> {t('playAgain')}
          </button>
          <button className="btn btn-secondary btn-lg" onClick={onMainMenu}>
            <Home size={18} /> {t('mainMenu')}
          </button>
        </div>
      </div>
    </div>
  );
}
