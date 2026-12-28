import { AlertTriangle } from 'lucide-react';
import { getPlayerById } from '../core/rules';
import { GameAction, GameState } from '../core/types';
import { useI18n } from '../i18n/i18n';

interface DebtResolutionBarProps {
  gameState: GameState;
  onAction: (action: GameAction) => void;
  onOpenProperties: () => void;
}

export function DebtResolutionBar({ gameState, onAction, onOpenProperties }: DebtResolutionBarProps) {
  const { lang, t } = useI18n();
  const debt = gameState.pendingDebt;
  if (!debt) return null;

  const debtor = getPlayerById(gameState, debt.debtorId);
  const creditor = debt.creditorId ? getPlayerById(gameState, debt.creditorId) : null;
  if (!debtor) return null;

  const short = Math.max(0, debt.amount - debtor.cash);

  return (
    <div
      style={{
        position: 'fixed',
        top: 66,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 55,
        width: 'min(520px, calc(100vw - 24px))',
        background: '#FFF5F5',
        border: '2px solid #D64545',
        borderRadius: 16,
        padding: '12px 16px',
        boxShadow: 'var(--shadow-lg)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#B42323', fontWeight: 900, fontSize: 15 }}>
        <AlertTriangle size={18} />
        {lang === 'ru'
          ? `${debtor.name} должен $${debt.amount} ${creditor ? `игроку ${creditor.name}` : 'банку'} (${debt.reason})`
          : `${debtor.name} owes $${debt.amount} ${creditor ? `to ${creditor.name}` : 'to the Bank'} (${debt.reason})`}
      </div>
      <div style={{ fontSize: 13, color: '#475569', marginTop: 4, marginBottom: 10 }}>
        {lang === 'ru' ? 'Наличные:' : 'Current Cash:'} <strong>${debtor.cash}</strong>{' '}
        {short > 0
          ? (lang === 'ru'
            ? `— необходимо собрать ещё $${short} (продажа зданий или залог).`
            : `— Raise $${short} by selling buildings or mortgaging properties.`)
          : (lang === 'ru' ? '— можно оплатить!' : '— Ready to settle!')}
      </div>

      {!debtor.isAI && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button
            className="btn btn-primary btn-sm"
            disabled={debtor.cash < debt.amount}
            onClick={() => onAction({ type: 'SETTLE_DEBT' })}
          >
            {t('payBtn')} ${debt.amount}
          </button>
          <button className="btn btn-secondary btn-sm" onClick={onOpenProperties}>
            {t('manageProps')}
          </button>
          <button className="btn btn-danger btn-sm" onClick={() => onAction({ type: 'DECLARE_BANKRUPTCY' })}>
            {t('declareBankruptcy')}
          </button>
        </div>
      )}
    </div>
  );
}
