import { Gift, Sparkles } from 'lucide-react';
import { getPlayerById } from '../core/rules';
import { GameAction, GameState } from '../core/types';
import { useI18n } from '../i18n/i18n';

interface CardRevealModalProps {
  gameState: GameState;
  onAction: (action: GameAction) => void;
}

export function CardRevealModal({ gameState, onAction }: CardRevealModalProps) {
  const { t } = useI18n();
  const active = gameState.activeCard;
  if (!active) return null;

  const { card, playerId } = active;
  const player = getPlayerById(gameState, playerId);
  const isPulse = card.deck === 'pulse';
  const accent = isPulse ? '#E68A1E' : '#2D7DD2';

  return (
    <div className="modal-backdrop">
      <div
        className="modal-card"
        style={{
          maxWidth: 400,
          textAlign: 'center',
          borderColor: accent,
          borderWidth: 3,
          padding: 0,
          overflow: 'hidden',
        }}
      >
        <div style={{ background: accent, color: '#fff', padding: '18px 20px' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 800, letterSpacing: '0.12em', textTransform: 'uppercase' }}>
            {isPulse ? <Sparkles size={16} /> : <Gift size={16} />}
            {isPulse ? t('cardPulse') : t('cardCivic')}
          </div>
          <h2 style={{ margin: '8px 0 0', fontSize: 22, fontWeight: 900 }}>{card.title}</h2>
        </div>

        <div style={{ padding: '22px 24px' }}>
          <p style={{ margin: '0 0 18px', fontSize: 15, lineHeight: 1.5, color: 'var(--text)' }}>
            {card.description}
          </p>
          {player?.isAI ? (
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-muted)' }}>
              {player.name} {t('aiThinking')}
            </div>
          ) : (
            <button
              className="btn btn-primary btn-lg btn-touch"
              style={{ width: '100%' }}
              onClick={() => onAction({ type: 'ACKNOWLEDGE_CARD' })}
            >
              {t('continueBtn')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
