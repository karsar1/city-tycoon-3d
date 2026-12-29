import { useState } from 'react';
import {
  ArrowLeftRight,
  Compass,
  Dices,
  Gavel,
  Home,
  Menu,
  ScrollText,
  ShoppingCart,
  SkipForward,
  Video,
  X,
} from 'lucide-react';
import { BOARD_SPACES, DETENTION_FINE, DISTRICT_NAMES } from '../core/boardData';
import { getCurrentPlayer, getPlayerById, getPlayerProperties } from '../core/rules';
import { GameAction, GameState } from '../core/types';
import { translateDistrict, translateSpaceName, useI18n } from '../i18n/i18n';
import { BrandBadgeCrest } from './CompanyBadge';
import { PropertyDeedCard } from './PropertyDeedCard';
import { TurnTimerPill } from './TurnTimerPill';

type MobileSheet = null | 'properties' | 'log';

interface MobileHUDProps {
  gameState: GameState;
  selectedSpace: number | null;
  isAnimating: boolean;
  turnSecondsLeft: number;
  turnTimerEnabled: boolean;
  onAction: (action: GameAction) => void;
  onSelectSpace: (spaceIndex: number | null) => void;
  onOpenTrade: () => void;
  onOpenPause: () => void;
  onCameraOverview: () => void;
  onCameraFollow?: () => void;
}

export function MobileHUD({
  gameState,
  selectedSpace,
  isAnimating,
  turnSecondsLeft,
  turnTimerEnabled,
  onAction,
  onSelectSpace,
  onOpenTrade,
  onOpenPause,
  onCameraOverview,
  onCameraFollow,
}: MobileHUDProps) {
  const { lang, t } = useI18n();
  const [sheet, setSheet] = useState<MobileSheet>(null);
  const current = getCurrentPlayer(gameState);
  const canHumanAct = !current.isAI && !isAnimating;
  const timerPaused = isAnimating || current.isAI || gameState.phase === 'TRADE_PENDING';
  const purchaseSpace =
    gameState.phase === 'BUY_OR_AUCTION' && gameState.pendingPurchaseSpace !== null
      ? BOARD_SPACES[gameState.pendingPurchaseSpace]
      : null;
  const landedSpace = !isAnimating && gameState.hasRolledThisTurn ? BOARD_SPACES[current.position] : null;
  const landedProp = landedSpace ? gameState.properties[landedSpace.index] : undefined;
  const landedOwner = landedProp?.ownerId ? getPlayerById(gameState, landedProp.ownerId) : null;
  const myProps = getPlayerProperties(gameState, current.id);

  return (
    <div className="hud-layer">
      {/* Compact top player chip strip */}
      <div className="mobile-topstrip hud-interactive">
        <div className="mobile-players-scroll">
          {gameState.players.map((p) => (
            <button
              key={p.id}
              className={`mobile-player-chip ${p.id === current.id ? 'active' : ''}`}
              onClick={() => onSelectSpace(p.position)}
            >
              <span className="player-dot" style={{ background: p.color }} />
              <span>{p.name.split(' ')[0]}</span>
              <span style={{ color: p.bankrupt ? '#94A3B8' : '#167A52' }}>
                {p.bankrupt ? t('out') : `$${p.cash}`}
              </span>
            </button>
          ))}
        </div>

        {gameState.doublesCount > 0 && !current.inDetention && (
          <span
            className={`badge ${gameState.doublesCount >= 2 ? 'badge-warn' : 'badge-gold'}`}
            style={{ flexShrink: 0 }}
          >
            {lang === 'ru' ? `×${gameState.doublesCount}/3` : `2× ${gameState.doublesCount}/3`}
          </span>
        )}

        <TurnTimerPill
          secondsLeft={turnSecondsLeft}
          enabled={turnTimerEnabled}
          paused={timerPaused}
          className="timer-pill-mobile"
        />

        {onCameraFollow && (
          <button className="btn btn-ghost icon-btn" style={{ flexShrink: 0 }} onClick={onCameraFollow} aria-label={t('camPlayer')}>
            <Video size={17} />
          </button>
        )}
        <button className="btn btn-ghost icon-btn" style={{ flexShrink: 0 }} onClick={onCameraOverview} aria-label={t('camBoard')}>
          <Compass size={17} />
        </button>
      </div>

      {/* Bottom Thumb-Zone Dock */}
      <div className="mobile-dock hud-interactive">
        {landedSpace &&
          selectedSpace === null &&
          !['AUCTION', 'CARD_REVEAL', 'TRADE_PENDING', 'GAME_OVER'].includes(gameState.phase) && (
            <div
              className="mobile-landed-banner"
              onClick={() => onSelectSpace(landedSpace.index)}
              role="button"
              tabIndex={0}
            >
              <div className="mobile-landed-banner-left">
                {landedSpace.brand ? (
                  <BrandBadgeCrest badge={landedSpace.brand} size={28} />
                ) : (
                  <span className="player-dot" style={{ background: landedSpace.color ?? '#1F9D6B' }} />
                )}
                <div style={{ minWidth: 0 }}>
                  <div className="mobile-landed-banner-title">
                    {translateSpaceName(landedSpace.id, landedSpace.name, lang, Boolean(landedSpace.brand))}
                  </div>
                  <div className="mobile-landed-banner-sub">
                    {landedSpace.district
                      ? translateDistrict(landedSpace.district, DISTRICT_NAMES[landedSpace.district], lang)
                      : landedSpace.type.replace('_', ' ')}
                    {landedSpace.price ? ` · $${landedSpace.price}` : ''}
                    {landedOwner ? ` · ${landedOwner.name}` : ''}
                  </div>
                </div>
              </div>
              <span className="badge badge-gold">{lang === 'ru' ? 'Инфо' : 'Details'}</span>
            </div>
          )}

        {!['AUCTION', 'CARD_REVEAL', 'TRADE_PENDING', 'GAME_OVER'].includes(gameState.phase) && (
          <div className="mobile-primary-actions">
            {canHumanAct && gameState.phase === 'PRE_ROLL' && (
              <>
                {current.inDetention && (
                  <>
                    <button
                      className="btn btn-amber btn-touch"
                      disabled={current.cash < DETENTION_FINE}
                      onClick={() => onAction({ type: 'PAY_DETENTION_FINE' })}
                    >
                      {t('payBtn')} ${DETENTION_FINE}
                    </button>
                    {current.detentionPasses > 0 && (
                      <button
                        className="btn btn-secondary btn-touch"
                        onClick={() => onAction({ type: 'USE_DETENTION_PASS' })}
                      >
                        {t('usePass')}
                      </button>
                    )}
                  </>
                )}
                <button className="btn btn-primary btn-touch" onClick={() => onAction({ type: 'ROLL_DICE' })}>
                  <Dices size={20} /> {current.inDetention ? t('rollForDoubles') : t('rollShort')}
                </button>
              </>
            )}

            {canHumanAct && gameState.phase === 'BUY_OR_AUCTION' && purchaseSpace && (
              <>
                <button
                  className="btn btn-primary btn-touch"
                  disabled={current.cash < (purchaseSpace.price ?? 0)}
                  onClick={() => onAction({ type: 'BUY_PROPERTY' })}
                >
                  <ShoppingCart size={18} /> {t('buy')} ${purchaseSpace.price}
                </button>
                <button className="btn btn-amber btn-touch" onClick={() => onAction({ type: 'START_AUCTION' })}>
                  <Gavel size={18} /> {t('auction')}
                </button>
              </>
            )}

            {canHumanAct && gameState.phase === 'POST_ROLL' && (
              gameState.canRollAgain && !current.inDetention ? (
                <button className="btn btn-primary btn-touch" onClick={() => onAction({ type: 'ROLL_DICE' })}>
                  <Dices size={20} /> {t('rollAgainShort')}
                </button>
              ) : (
                <button className="btn btn-primary btn-touch" onClick={() => onAction({ type: 'END_TURN' })}>
                  <SkipForward size={18} /> {t('endTurn')}
                </button>
              )
            )}

            {!canHumanAct && gameState.phase !== 'GAME_OVER' && (
              <div style={{ width: '100%', textAlign: 'center', fontWeight: 800, fontSize: 13, color: 'var(--text-muted)', padding: '10px 4px' }}>
                {isAnimating ? t('moving') : `${current.name} (${t('aiBadge')}) ${t('aiThinking')}`}
              </div>
            )}
          </div>
        )}

        <div className="mobile-tabbar">
          <button
            className={`mobile-tab ${sheet === 'properties' ? 'active' : ''}`}
            onClick={() => setSheet(sheet === 'properties' ? null : 'properties')}
          >
            <Home size={18} />
            <span>{t('deeds')} ({myProps.length})</span>
          </button>
          <button className="mobile-tab" onClick={onOpenTrade}>
            <ArrowLeftRight size={18} />
            <span>{t('trade')}</span>
          </button>
          <button
            className={`mobile-tab ${sheet === 'log' ? 'active' : ''}`}
            onClick={() => setSheet(sheet === 'log' ? null : 'log')}
          >
            <ScrollText size={18} />
            <span>{t('log')}</span>
          </button>
          <button className="mobile-tab" onClick={onOpenPause}>
            <Menu size={18} />
            <span>{t('menu')}</span>
          </button>
        </div>
      </div>

      {/* Selected Tile Bottom Sheet */}
      {selectedSpace !== null && (
        <div className="mobile-sheet-backdrop" onClick={() => onSelectSpace(null)}>
          <div className="mobile-sheet" onClick={(e) => e.stopPropagation()}>
            <PropertyDeedCard
              gameState={gameState}
              spaceIndex={selectedSpace}
              actingPlayerId={current.id}
              onAction={onAction}
              onClose={() => onSelectSpace(null)}
            />
          </div>
        </div>
      )}

      {/* Properties / Log Bottom Sheet */}
      {sheet !== null && (
        <div className="mobile-sheet-backdrop" onClick={() => setSheet(null)}>
          <div className="mobile-sheet" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 900 }}>
                {sheet === 'properties' ? `${current.name} · ${t('deeds')}` : t('recentActivity')}
              </h3>
              <button className="btn btn-ghost icon-btn" onClick={() => setSheet(null)}>
                <X size={16} />
              </button>
            </div>

            {sheet === 'properties' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {myProps.length === 0 && (
                  <p style={{ color: 'var(--text-muted)', margin: 0 }}>{t('noPropertiesOwned')}</p>
                )}
                {myProps.map((prop) => {
                  const sp = BOARD_SPACES[prop.spaceIndex];
                  return (
                    <button
                      key={prop.spaceIndex}
                      className="btn btn-secondary btn-touch"
                      style={{ justifyContent: 'space-between' }}
                      onClick={() => {
                        setSheet(null);
                        onSelectSpace(prop.spaceIndex);
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span className="player-dot" style={{ background: sp.color ?? '#334155' }} />
                        {sp.brand && <BrandBadgeCrest badge={sp.brand} size={22} />}
                        {translateSpaceName(sp.id, sp.name, lang, Boolean(sp.brand))}
                      </span>
                      <span className="badge">
                        {prop.mortgaged ? t('mortgaged') : prop.level === 5 ? t('hotel') : prop.level > 0 ? `${prop.level}H` : `$${sp.price}`}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
                {[...gameState.log].slice(-16).reverse().map((e) => (
                  <div key={e.id} className="log-line">
                    <strong>{lang === 'ru' ? `Х${e.turn}` : `T${e.turn}`}:</strong> {e.message}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
