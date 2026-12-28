import { useMemo, useState } from 'react';
import { ArrowLeftRight, Check, Timer, X } from 'lucide-react';
import { BOARD_SPACES, DISTRICT_NAMES } from '../core/boardData';
import { districtHasAnyBuildings, getActivePlayers, getPlayerById, getPlayerProperties } from '../core/rules';
import { GameAction, GameState } from '../core/types';
import { translateDistrict, translateSpaceName, translateTier, useI18n } from '../i18n/i18n';
import { BrandBadgeCrest } from './CompanyBadge';

interface TradeModalProps {
  gameState: GameState;
  actingPlayerId: string;
  tradeSecondsLeft?: number;
  tradeTimerSeconds?: number;
  onAction: (action: GameAction) => void;
  onClose: () => void;
}

export function TradeModal({
  gameState,
  actingPlayerId,
  tradeSecondsLeft = 0,
  tradeTimerSeconds = 25,
  onAction,
  onClose,
}: TradeModalProps) {
  const { lang, t } = useI18n();
  const pending = gameState.pendingTrade;

  // If viewing an incoming pending trade offer
  if (pending) {
    const from = getPlayerById(gameState, pending.fromPlayerId);
    const to = getPlayerById(gameState, pending.toPlayerId);
    const canHumanRespond = to && !to.isAI;
    const secondsLeft = Math.max(0, tradeSecondsLeft);
    const urgent = secondsLeft <= 7;
    const pct = Math.max(0, Math.min(100, (secondsLeft / Math.max(1, tradeTimerSeconds)) * 100));

    return (
      <div className="modal-backdrop">
        <div className="modal-card" style={{ maxWidth: 600 }}>
          <div className="modal-header">
            <h2 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <ArrowLeftRight size={20} color="#1F9D6B" /> {t('tradeOffer')}
            </h2>
            {!to?.isAI && (
              <button className="btn btn-ghost icon-btn" onClick={() => onAction({ type: 'CANCEL_TRADE' })} aria-label={t('cancel')}>
                <X size={18} />
              </button>
            )}
          </div>

          <div className={`trade-timer ${urgent ? 'trade-timer-danger' : ''}`} role="timer" aria-label={`${secondsLeft}s`}>
            <div className="trade-timer-row">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Timer size={15} /> {from?.name} → {to?.name} · {lang === 'ru' ? 'Истекает через' : 'Offer expires in'}
              </span>
              <strong>{secondsLeft}{lang === 'ru' ? 'с' : 's'}</strong>
            </div>
            <div className="trade-timer-track">
              <div className="trade-timer-fill" style={{ width: `${pct}%` }} />
            </div>
            <div className="trade-timer-note">
              {lang === 'ru'
                ? 'По истечении таймера предложение автоматически отклоняется.'
                : 'If the countdown reaches 0, the offer is automatically rejected and can no longer be accepted.'}
            </div>
          </div>

          <div className="grid-2" style={{ marginBottom: 16 }}>
            <div className="trade-col">
              <div className="trade-col-title">{lang === 'ru' ? `${from?.name} предлагает` : `${from?.name} Offers`}</div>
              {pending.offerCash > 0 && (
                <div className="trade-cash-line">
                  <strong>${pending.offerCash}</strong> {t('cashLabel')}
                </div>
              )}
              {pending.offerPasses > 0 && (
                <div className="trade-cash-line">
                  <strong>{pending.offerPasses}</strong> {t('pass')}
                </div>
              )}
              {pending.offerProperties.map((idx) => (
                <TradePropertyDetail key={idx} gameState={gameState} spaceIndex={idx} />
              ))}
              {pending.offerCash === 0 && pending.offerPasses === 0 && pending.offerProperties.length === 0 && (
                <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>{lang === 'ru' ? 'Ничего' : 'Nothing'}</div>
              )}
            </div>

            <div className="trade-col">
              <div className="trade-col-title">{lang === 'ru' ? `В обмен у ${to?.name}` : `In Exchange For ${to?.name}'s`}</div>
              {pending.requestCash > 0 && (
                <div className="trade-cash-line">
                  <strong>${pending.requestCash}</strong> {t('cashLabel')}
                </div>
              )}
              {pending.requestPasses > 0 && (
                <div className="trade-cash-line">
                  <strong>{pending.requestPasses}</strong> {t('pass')}
                </div>
              )}
              {pending.requestProperties.map((idx) => (
                <TradePropertyDetail key={idx} gameState={gameState} spaceIndex={idx} />
              ))}
              {pending.requestCash === 0 && pending.requestPasses === 0 && pending.requestProperties.length === 0 && (
                <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>{lang === 'ru' ? 'Ничего' : 'Nothing'}</div>
              )}
            </div>
          </div>

          {canHumanRespond ? (
            <div className="grid-2">
              <button className="btn btn-primary btn-touch" onClick={() => onAction({ type: 'RESPOND_TRADE', accept: true })}>
                <Check size={18} /> {t('acceptTrade')}
              </button>
              <button className="btn btn-danger btn-touch" onClick={() => onAction({ type: 'RESPOND_TRADE', accept: false })}>
                <X size={18} /> {t('declineTrade')}
              </button>
            </div>
          ) : (
            <div style={{ textAlign: 'center', fontWeight: 700, color: 'var(--text-muted)', padding: 10 }}>
              {lang === 'ru' ? `Ожидание ответа от ${to?.name} (ИИ)...` : `Waiting for ${to?.name} (AI) to respond...`}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <TradeComposer
      gameState={gameState}
      actingPlayerId={actingPlayerId}
      onAction={onAction}
      onClose={onClose}
    />
  );
}

/** Full inspection row for a property that is part of a pending trade offer. */
function TradePropertyDetail({ gameState, spaceIndex }: { gameState: GameState; spaceIndex: number }) {
  const { lang, t } = useI18n();
  const sp = BOARD_SPACES[spaceIndex];
  const prop = gameState.properties[spaceIndex];
  if (!sp) return null;

  const kindLabel = sp.district
    ? translateDistrict(sp.district, DISTRICT_NAMES[sp.district], lang)
    : sp.type === 'transit'
    ? (lang === 'ru' ? 'Автосалон' : 'Car Dealership')
    : sp.type === 'utility'
    ? (lang === 'ru' ? 'Предприятие' : 'Utility')
    : (lang === 'ru' ? 'Участок' : 'Property');
  const buildingLabel = prop?.mortgaged
    ? t('mortgaged')
    : prop?.level === 5
    ? t('hotel')
    : prop && prop.level > 0
    ? `${prop.level}`
    : t('empty');

  return (
    <div className="trade-prop" style={{ borderLeftColor: sp.color ?? '#475569' }}>
      <div className="trade-prop-top">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
          {sp.brand && <BrandBadgeCrest badge={sp.brand} size={22} />}
          <strong style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {translateSpaceName(sp.id, sp.name, lang, Boolean(sp.brand))}
          </strong>
        </span>
        <span className="badge">{t('listPrice')} ${sp.price}</span>
      </div>
      <div className="trade-prop-meta">
        {kindLabel}
        {sp.brand ? ` · ${translateTier(sp.brand.tier, lang)}` : ''} · {buildingLabel}
      </div>
      {sp.type === 'property' && sp.rents && (
        <div className="trade-prop-meta">
          Rent ${sp.rents[0]} (${sp.rents[0] * 2} monopoly) · 1 house ${sp.rents[1]} · Hotel ${sp.rents[5]} · Build ${sp.houseCost}
        </div>
      )}
      {sp.type === 'transit' && (
        <div className="trade-prop-meta">Dealership rent $25 / $50 / $100 / $200 per car marque owned</div>
      )}
      {sp.type === 'utility' && (
        <div className="trade-prop-meta">Utility rent 4× dice roll (10× with both utilities)</div>
      )}
    </div>
  );
}

function TradeComposer({ gameState, actingPlayerId, onAction, onClose }: TradeModalProps) {
  const { lang, t } = useI18n();
  const from = getPlayerById(gameState, actingPlayerId);
  const partners = useMemo(
    () => getActivePlayers(gameState).filter((p) => p.id !== actingPlayerId),
    [gameState, actingPlayerId]
  );

  const [partnerId, setPartnerId] = useState(partners[0]?.id ?? '');
  const [offerCash, setOfferCash] = useState(0);
  const [requestCash, setRequestCash] = useState(0);
  const [offerProps, setOfferProps] = useState<number[]>([]);
  const [requestProps, setRequestProps] = useState<number[]>([]);
  const [offerPasses, setOfferPasses] = useState(0);
  const [requestPasses, setRequestPasses] = useState(0);

  const to = partners.find((p) => p.id === partnerId) ?? partners[0];
  if (!from || !to) return null;

  const myTradable = getPlayerProperties(gameState, from.id).filter(
    (p) => !districtHasAnyBuildings(gameState, p.spaceIndex)
  );
  const theirTradable = getPlayerProperties(gameState, to.id).filter(
    (p) => !districtHasAnyBuildings(gameState, p.spaceIndex)
  );

  const toggle = (list: number[], setList: (v: number[]) => void, idx: number) => {
    setList(list.includes(idx) ? list.filter((i) => i !== idx) : [...list, idx]);
  };

  const submit = () => {
    onAction({
      type: 'PROPOSE_TRADE',
      offer: {
        fromPlayerId: from.id,
        toPlayerId: to.id,
        offerCash,
        requestCash,
        offerProperties: offerProps,
        requestProperties: requestProps,
        offerPasses: Math.min(from.detentionPasses, offerPasses),
        requestPasses: Math.min(to.detentionPasses, requestPasses),
      },
    });
    onClose();
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-card" style={{ maxWidth: 640 }}>
        <div className="modal-header">
          <h2 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ArrowLeftRight size={20} color="#1F9D6B" /> {t('tradeDesk')}
          </h2>
          <button className="btn btn-ghost icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div style={{ marginBottom: 12 }}>
          <label style={{ fontWeight: 800, fontSize: 13, display: 'block', marginBottom: 5 }}>{t('tradePartner')}</label>
          <select
            className="input"
            value={partnerId}
            onChange={(e) => {
              setPartnerId(e.target.value);
              setRequestProps([]);
              setRequestCash(0);
              setRequestPasses(0);
            }}
          >
            {partners.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} (${p.cash}){p.isAI ? ' · AI' : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="grid-2" style={{ marginBottom: 16 }}>
          <div style={{ background: '#fffdf8', border: '1.5px solid var(--border)', borderRadius: 12, padding: 12 }}>
            <div style={{ fontWeight: 800, marginBottom: 8 }}>{t('youOffer')} ({from.name})</div>
            <label style={{ fontSize: 12, fontWeight: 700 }}>{t('cashLabel')} (max ${from.cash})</label>
            <input
              type="number"
              className="input"
              min={0}
              max={from.cash}
              value={offerCash}
              onChange={(e) => setOfferCash(Math.max(0, Math.min(from.cash, Number(e.target.value) || 0)))}
              style={{ marginBottom: 8 }}
            />
            {from.detentionPasses > 0 && (
              <div style={{ marginBottom: 8 }}>
                <label style={{ fontSize: 12, fontWeight: 700 }}>
                  Release Passes (max {from.detentionPasses})
                </label>
                <input
                  type="number"
                  className="input"
                  min={0}
                  max={from.detentionPasses}
                  value={offerPasses}
                  onChange={(e) =>
                    setOfferPasses(Math.max(0, Math.min(from.detentionPasses, Number(e.target.value) || 0)))
                  }
                />
              </div>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5, maxHeight: 160, overflowY: 'auto' }}>
              {myTradable.length === 0 && (
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>No unbuilt properties to offer.</span>
              )}
              {myTradable.map((p) => {
                const sp = BOARD_SPACES[p.spaceIndex];
                const checked = offerProps.includes(p.spaceIndex);
                return (
                  <button
                    key={p.spaceIndex}
                    className={`btn btn-sm ${checked ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ justifyContent: 'flex-start' }}
                    onClick={() => toggle(offerProps, setOfferProps, p.spaceIndex)}
                  >
                    <span className="player-dot" style={{ background: sp.color ?? '#475569' }} />
                    {sp.brand && <BrandBadgeCrest badge={sp.brand} size={18} />}
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{sp.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ background: '#fffdf8', border: '1.5px solid var(--border)', borderRadius: 12, padding: 12 }}>
            <div style={{ fontWeight: 800, marginBottom: 8 }}>{t('youRequest')} ({to.name})</div>
            <label style={{ fontSize: 12, fontWeight: 700 }}>{t('cashLabel')} (max ${to.cash})</label>
            <input
              type="number"
              className="input"
              min={0}
              max={to.cash}
              value={requestCash}
              onChange={(e) => setRequestCash(Math.max(0, Math.min(to.cash, Number(e.target.value) || 0)))}
              style={{ marginBottom: 8 }}
            />
            {to.detentionPasses > 0 && (
              <div style={{ marginBottom: 8 }}>
                <label style={{ fontSize: 12, fontWeight: 700 }}>
                  Release Passes (max {to.detentionPasses})
                </label>
                <input
                  type="number"
                  className="input"
                  min={0}
                  max={to.detentionPasses}
                  value={requestPasses}
                  onChange={(e) =>
                    setRequestPasses(Math.max(0, Math.min(to.detentionPasses, Number(e.target.value) || 0)))
                  }
                />
              </div>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5, maxHeight: 160, overflowY: 'auto' }}>
              {theirTradable.length === 0 && (
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>No unbuilt properties available.</span>
              )}
              {theirTradable.map((p) => {
                const sp = BOARD_SPACES[p.spaceIndex];
                const checked = requestProps.includes(p.spaceIndex);
                return (
                  <button
                    key={p.spaceIndex}
                    className={`btn btn-sm ${checked ? 'btn-amber' : 'btn-secondary'}`}
                    style={{ justifyContent: 'flex-start' }}
                    onClick={() => toggle(requestProps, setRequestProps, p.spaceIndex)}
                  >
                    <span className="player-dot" style={{ background: sp.color ?? '#475569' }} />
                    {sp.brand && <BrandBadgeCrest badge={sp.brand} size={18} />}
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{sp.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button className="btn btn-secondary" onClick={onClose}>{t('cancel')}</button>
          <button className="btn btn-primary" onClick={submit}>{t('sendProposal')}</button>
        </div>
      </div>
    </div>
  );
}
