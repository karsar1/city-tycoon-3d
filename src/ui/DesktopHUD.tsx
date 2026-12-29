import {
  ArrowLeftRight,
  Compass,
  Dices,
  Eye,
  FastForward,
  Gavel,
  Pause,
  ShoppingCart,
  SkipForward,
  Video,
} from 'lucide-react';
import { BOARD_SPACES, DETENTION_FINE } from '../core/boardData';
import { getCurrentPlayer, getPlayerProperties } from '../core/rules';
import { GameAction, GameState, TOKEN_DEFINITIONS } from '../core/types';
import { translateSpaceName, translateTokenLabel, useI18n } from '../i18n/i18n';
import { PropertyDeedCard } from './PropertyDeedCard';
import { TurnTimerPill } from './TurnTimerPill';

interface DesktopHUDProps {
  gameState: GameState;
  selectedSpace: number | null;
  isAnimating: boolean;
  aiSpeed: 1 | 2;
  turnSecondsLeft: number;
  turnTimerEnabled: boolean;
  onAction: (action: GameAction) => void;
  onSelectSpace: (spaceIndex: number | null) => void;
  onOpenTrade: () => void;
  onOpenPause: () => void;
  onCameraOverview: () => void;
  onCameraIsometric: () => void;
  onCameraTopDown: () => void;
  onCameraCityView: () => void;
  onCameraFollow: () => void;
  autoFollowCamera: boolean;
  onToggleAutoFollow: () => void;
  onToggleAiSpeed: () => void;
}

export function DesktopHUD({
  gameState,
  selectedSpace,
  isAnimating,
  aiSpeed,
  turnSecondsLeft,
  turnTimerEnabled,
  onAction,
  onSelectSpace,
  onOpenTrade,
  onOpenPause,
  onCameraOverview,
  onCameraIsometric,
  onCameraTopDown,
  onCameraCityView,
  onCameraFollow,
  autoFollowCamera,
  onToggleAutoFollow,
  onToggleAiSpeed,
}: DesktopHUDProps) {
  const { lang, t, pluralDeeds } = useI18n();
  const current = getCurrentPlayer(gameState);
  const purchaseSpace =
    gameState.phase === 'BUY_OR_AUCTION' && gameState.pendingPurchaseSpace !== null
      ? BOARD_SPACES[gameState.pendingPurchaseSpace]
      : null;

  const canHumanAct = !current.isAI && !isAnimating;
  const timerPaused = isAnimating || current.isAI || gameState.phase === 'TRADE_PENDING';
  const recentLog = [...gameState.log].slice(-6).reverse();

  return (
    <div className="hud-layer">
      {/* Top Bar */}
      <div className="desktop-topbar">
        <div className="turn-pill hud-interactive">
          <span className="player-dot" style={{ background: current.color }} />
          <span>{t('turn')} {gameState.turnNumber} · {current.name}</span>
          {current.isAI && <span className="badge badge-ai">{t('aiBadge')}</span>}
          {gameState.lastDice && (
            <span className="badge badge-gold">
              {gameState.lastDice[0]} + {gameState.lastDice[1]} = {gameState.lastDice[0] + gameState.lastDice[1]}
            </span>
          )}
          {gameState.doublesCount > 0 && !current.inDetention && (
            <span className={`badge ${gameState.doublesCount >= 2 ? 'badge-warn' : 'badge-gold'}`}>
              {lang === 'ru'
                ? `Дубль ${gameState.doublesCount}/3`
                : `Doubles ${gameState.doublesCount}/3`}
            </span>
          )}
          <TurnTimerPill secondsLeft={turnSecondsLeft} enabled={turnTimerEnabled} paused={timerPaused} />
        </div>

        <div className="topbar-tools hud-interactive">
          <button className="btn btn-ghost btn-sm" onClick={onCameraIsometric} title={t('camIsometric')}>
            <Compass size={14} /> {t('camIsometric')}
          </button>
          <button className="btn btn-ghost btn-sm" onClick={onCameraTopDown} title={t('camTop')}>
            <Eye size={14} /> {t('camTop')}
          </button>
          <button className="btn btn-ghost btn-sm" onClick={onCameraOverview} title={t('camBoard')}>
            {t('camBoard')}
          </button>
          <button className="btn btn-ghost btn-sm" onClick={onCameraCityView} title={t('camCity')}>
            {t('camCity')}
          </button>
          <button className="btn btn-ghost btn-sm" onClick={onCameraFollow} title={t('camPlayer')}>
            <Video size={14} /> {t('camPlayer')}
          </button>
          <button
            className={`btn btn-sm ${autoFollowCamera ? 'btn-primary' : 'btn-ghost'}`}
            onClick={onToggleAutoFollow}
          >
            {autoFollowCamera ? t('autoFollowOn') : t('autoFollowOff')}
          </button>
          <button className="btn btn-ghost btn-sm" onClick={onToggleAiSpeed}>
            <FastForward size={14} /> {aiSpeed}×
          </button>
          <button className="btn btn-ghost icon-btn" onClick={onOpenPause} aria-label={t('paused')}>
            <Pause size={16} />
          </button>
        </div>
      </div>

      {/* Left Player Rail */}
      <div className="desktop-players hud-interactive">
        {gameState.players.map((p) => {
          const isActive = p.id === current.id;
          const props = getPlayerProperties(gameState, p.id);
          const tok = TOKEN_DEFINITIONS.find((t) => t.id === p.token)?.label ?? p.token;
          return (
            <div
              key={p.id}
              className={`player-card ${isActive ? 'active' : ''} ${p.bankrupt ? 'bankrupt' : ''}`}
              onClick={() => onSelectSpace(p.position)}
            >
              <div className="player-card-top">
                <span className="player-name">
                  <span className="player-dot" style={{ background: p.color }} />
                  {p.name}
                </span>
                <span className="player-cash">{p.bankrupt ? t('out') : `$${p.cash}`}</span>
              </div>
              <div className="player-meta">
                <span>{translateTokenLabel(p.token, tok, lang)} · {pluralDeeds(props.length)}</span>
                <span style={{ display: 'flex', gap: 4 }}>
                  {p.isAI && <span className="badge badge-ai">{t('aiBadge')}</span>}
                  {p.inDetention && <span className="badge badge-warn">{t('detained')}</span>}
                  {p.detentionPasses > 0 && <span className="badge badge-gold">{t('pass')} ×{p.detentionPasses}</span>}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Right Contextual Title Deed Card */}
      {selectedSpace !== null && (
        <div className="desktop-right-drawer hud-interactive">
          <PropertyDeedCard
            gameState={gameState}
            spaceIndex={selectedSpace}
            actingPlayerId={current.id}
            onAction={onAction}
            onClose={() => onSelectSpace(null)}
          />
        </div>
      )}

      {/* Bottom Action Bar & Feed */}
      <div className="desktop-bottom">
        {!['AUCTION', 'CARD_REVEAL', 'TRADE_PENDING', 'GAME_OVER'].includes(gameState.phase) ? (
          <div className="action-bar hud-interactive">
          {canHumanAct && gameState.phase === 'PRE_ROLL' && (
            <>
              {current.inDetention && (
                <>
                  <button
                    className="btn btn-amber"
                    disabled={current.cash < DETENTION_FINE}
                    onClick={() => onAction({ type: 'PAY_DETENTION_FINE' })}
                  >
                    {t('payFine')} (${DETENTION_FINE})
                  </button>
                  {current.detentionPasses > 0 && (
                    <button
                      className="btn btn-secondary"
                      onClick={() => onAction({ type: 'USE_DETENTION_PASS' })}
                    >
                      {t('usePass')}
                    </button>
                  )}
                </>
              )}
              <button className="btn btn-primary btn-lg" onClick={() => onAction({ type: 'ROLL_DICE' })}>
                <Dices size={20} /> {current.inDetention ? t('rollForDoubles') : t('rollDice')}
              </button>
              <button className="btn btn-secondary" onClick={onOpenTrade}>
                <ArrowLeftRight size={16} /> {t('trade')}
              </button>
            </>
          )}

          {canHumanAct && gameState.phase === 'BUY_OR_AUCTION' && purchaseSpace && (
            <>
              <button
                className="btn btn-primary btn-lg"
                disabled={current.cash < (purchaseSpace.price ?? 0)}
                onClick={() => onAction({ type: 'BUY_PROPERTY' })}
              >
                <ShoppingCart size={18} /> {t('buy')} {translateSpaceName(purchaseSpace.id, purchaseSpace.name, lang, Boolean(purchaseSpace.brand))} (${purchaseSpace.price})
              </button>
              <button className="btn btn-amber btn-lg" onClick={() => onAction({ type: 'START_AUCTION' })}>
                <Gavel size={18} /> {t('auction')}
              </button>
            </>
          )}

          {canHumanAct && gameState.phase === 'POST_ROLL' && (
            <>
              {gameState.canRollAgain && !current.inDetention ? (
                <button className="btn btn-primary btn-lg" onClick={() => onAction({ type: 'ROLL_DICE' })}>
                  <Dices size={20} /> {t('rollDoublesAgain')}
                </button>
              ) : (
                <button className="btn btn-primary btn-lg" onClick={() => onAction({ type: 'END_TURN' })}>
                  <SkipForward size={18} /> {t('endTurn')}
                </button>
              )}
              <button className="btn btn-secondary" onClick={onOpenTrade}>
                <ArrowLeftRight size={16} /> {t('trade')}
              </button>
            </>
          )}

          {(!canHumanAct && gameState.phase !== 'GAME_OVER') && (
            <div style={{ fontWeight: 800, color: 'var(--text-muted)', padding: '6px 10px' }}>
              {isAnimating ? t('moving') : `${current.name} ${t('aiThinking')}`}
            </div>
          )}
          </div>
        ) : (
          <div />
        )}

        <div className="log-card hud-interactive">
          {recentLog.map((entry) => (
            <div
              key={entry.id}
              className="log-line"
              style={{
                color:
                  entry.tone === 'positive'
                    ? '#167A52'
                    : entry.tone === 'negative'
                    ? '#B42323'
                    : entry.tone === 'event'
                    ? '#A96309'
                    : '#334155',
                fontWeight: entry.tone === 'event' ? 700 : 500,
              }}
            >
              {entry.message}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
