import { useCallback, useEffect, useState } from 'react';
import { getCurrentPlayer } from './core/rules';
import { GameAction } from './core/types';
import { canPeerDispatchAction } from './multiplayer/p2pSession';
import { useMultiplayer } from './multiplayer/useMultiplayer';
import { GameCanvasV2 } from './sceneV2/GameCanvasV2';
import { useGameController } from './state/useGameController';
import { loadGameFromSlot } from './storage/saveSystem';
import { AuctionModal } from './ui/AuctionModal';
import { BoardThemesModal } from './ui/BoardThemesModal';
import { CardRevealModal } from './ui/CardRevealModal';
import { DebtResolutionBar } from './ui/DebtResolutionBar';
import { DesktopHUD } from './ui/DesktopHUD';
import { GameSetupModal } from './ui/GameSetupModal';
import { HotseatBanner } from './ui/HotseatBanner';
import { MainMenuScreen } from './ui/MainMenuScreen';
import { MobileHUD } from './ui/MobileHUD';
import { OnlineLobbyModal } from './ui/OnlineLobbyModal';
import { PauseModal } from './ui/PauseModal';
import { PlayerProfileModal } from './ui/PlayerProfileModal';
import { SaveLoadModal } from './ui/SaveLoadModal';
import { SettingsModal } from './ui/SettingsModal';
import { TradeModal } from './ui/TradeModal';
import { useViewportLayout } from './ui/useViewportLayout';
import { VictoryScreen } from './ui/VictoryScreen';

export function App() {
  const ctrl = useGameController();
  const { isMobile } = useViewportLayout();

  const [pauseOpen, setPauseOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tradeOpen, setTradeOpen] = useState(false);
  const [saveModalMode, setSaveModalMode] = useState<null | 'save' | 'load'>(null);
  const [themesOpen, setThemesOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [onlineOpen, setOnlineOpen] = useState(false);

  const mp = useMultiplayer({
    playerName: ctrl.profile.playerName,
    tokenId: ctrl.profile.preferredToken,
    activeThemeId: ctrl.activeTheme.id,
    gameState: ctrl.gameState,
    diceValues: ctrl.diceValues,
    rollTriggerId: ctrl.rollTriggerId,
    onRemoteAction: (action) => ctrl.dispatchAction(action),
    onRemoteStateSync: (state, dice, rollId, themeId, toast) => {
      setOnlineOpen(false);
      ctrl.applyRemoteState(state, dice, rollId, themeId, toast);
    },
    onStartMatchAsHost: (players) => {
      setOnlineOpen(false);
      ctrl.startNewGame('hotseat', players);
    },
    onToast: ctrl.showToast,
  });

  // Auto-open online lobby when friend clicks an invite link (?room=CT3D-XXXXXX)
  useEffect(() => {
    if (mp.pendingUrlRoom) setOnlineOpen(true);
  }, [mp.pendingUrlRoom]);

  const dispatchAction = useCallback(
    (action: GameAction) => {
      if (mp.role !== 'offline' && ctrl.gameState && mp.myPlayerId) {
        if (!canPeerDispatchAction(ctrl.gameState, mp.myPlayerId, action)) {
          const cur = getCurrentPlayer(ctrl.gameState);
          ctrl.showToast(`Сейчас ход игрока ${cur.name}`);
          return;
        }
      }
      if (mp.role === 'guest') {
        mp.sendActionAsGuest(action);
        return;
      }
      ctrl.dispatchAction(action);
    },
    [ctrl, mp]
  );

  // Pause the turn / trade timers while any blocking menu is open
  const setExternalPaused = ctrl.setExternalPaused;
  useEffect(() => {
    setExternalPaused(pauseOpen || settingsOpen || saveModalMode !== null || themesOpen || profileOpen || onlineOpen);
  }, [pauseOpen, settingsOpen, saveModalMode, themesOpen, profileOpen, onlineOpen, setExternalPaused]);

  // Turn timer expiry closes an open (compose-only) trade desk so the safe default action is visible
  useEffect(() => {
    if (ctrl.turnTimeoutNonce > 0) setTradeOpen(false);
  }, [ctrl.turnTimeoutNonce]);

  // Keyboard shortcuts (Space = roll/buy/end turn, Escape = pause/close)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.key === 'Escape') {
        if (themesOpen) setThemesOpen(false);
        else if (profileOpen) setProfileOpen(false);
        else if (settingsOpen) setSettingsOpen(false);
        else if (saveModalMode) setSaveModalMode(null);
        else if (tradeOpen) setTradeOpen(false);
        else if (ctrl.selectedSpace !== null) ctrl.setSelectedSpace(null);
        else if (ctrl.screen === 'playing') setPauseOpen((p) => !p);
      }
      if (
        e.key === ' ' &&
        ctrl.screen === 'playing' &&
        ctrl.gameState &&
        !pauseOpen &&
        !settingsOpen &&
        !saveModalMode &&
        !tradeOpen &&
        !themesOpen &&
        !profileOpen
      ) {
        const cur = getCurrentPlayer(ctrl.gameState);
        if (cur.isAI || ctrl.isAnimating) return;
        e.preventDefault();
        if (ctrl.gameState.phase === 'PRE_ROLL') ctrl.dispatchAction({ type: 'ROLL_DICE' });
        else if (ctrl.gameState.phase === 'POST_ROLL') {
          ctrl.dispatchAction(ctrl.gameState.canRollAgain && !cur.inDetention ? { type: 'ROLL_DICE' } : { type: 'END_TURN' });
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ctrl, pauseOpen, saveModalMode, settingsOpen, tradeOpen, themesOpen, profileOpen]);

  const handleGamepadCommand = useCallback(
    (cmd: { confirm?: boolean; cancel?: boolean; pause?: boolean; resetCamera?: boolean }) => {
      if (cmd.pause && ctrl.screen === 'playing') setPauseOpen((p) => !p);
      if (cmd.resetCamera) ctrl.requestCamera('OVERVIEW');
      if (cmd.confirm && ctrl.screen === 'playing' && ctrl.gameState && !ctrl.isAnimating) {
        const cur = getCurrentPlayer(ctrl.gameState);
        if (cur.isAI) return;
        if (ctrl.gameState.phase === 'PRE_ROLL') ctrl.dispatchAction({ type: 'ROLL_DICE' });
        else if (ctrl.gameState.phase === 'BUY_OR_AUCTION') ctrl.dispatchAction({ type: 'BUY_PROPERTY' });
        else if (ctrl.gameState.phase === 'POST_ROLL') ctrl.dispatchAction({ type: 'END_TURN' });
      }
      if (cmd.cancel && ctrl.selectedSpace !== null) ctrl.setSelectedSpace(null);
    },
    [ctrl]
  );

  const handleContinueAutosave = async () => {
    const res = await loadGameFromSlot('autosave');
    if (res.ok) ctrl.loadSavedGame(res.envelope.gameState);
  };

  const handleSelectSpace = (idx: number | null) => {
    ctrl.setSelectedSpace(idx);
    if (idx !== null && ctrl.settings.autoFollowCamera) ctrl.requestCamera('PROPERTY_FOCUS', idx);
  };

  const gs = ctrl.gameState;
  const current = gs ? getCurrentPlayer(gs) : null;
  const isMyOnlineTurn = mp.role === 'offline' || !mp.myPlayerId || !current || current.id === mp.myPlayerId;

  return (
    <div className="app-root">
      {/* Live 3D World always visible behind every screen */}
      <GameCanvasV2
        gameState={gs}
        boardVersion={ctrl.boardVersion}
        displayPositions={ctrl.displayPositions}
        hoppingPlayerId={ctrl.hoppingPlayerId}
        tokenMotion={ctrl.tokenMotion}
        diceValues={ctrl.diceValues}
        isRollingDice={ctrl.isRollingDice}
        rollTriggerId={ctrl.rollTriggerId}
        selectedSpace={ctrl.selectedSpace}
        highlightSpace={ctrl.highlightSpace}
        cameraRequest={ctrl.cameraRequest}
        callouts={ctrl.callouts}
        quality={ctrl.settings.graphicsQuality}
        isMobile={isMobile}
        cameraSensitivity={ctrl.settings.cameraSensitivity}
        autoFollowCamera={ctrl.settings.autoFollowCamera}
        onSelectSpace={(idx) => handleSelectSpace(idx)}
        onGamepadCommand={handleGamepadCommand}
      />

      {ctrl.toast && <div className="toast-banner">{ctrl.toast}</div>}

      {ctrl.screen === 'menu' && (
        <MainMenuScreen
          hasAutosave={ctrl.hasAutosave}
          activeThemeName={ctrl.activeTheme.name}
          profileName={ctrl.profile.playerName}
          onNewGame={() => ctrl.setScreen('setup')}
          onOpenOnline={() => setOnlineOpen(true)}
          onContinue={handleContinueAutosave}
          onOpenLoads={() => setSaveModalMode('load')}
          onOpenThemes={() => setThemesOpen(true)}
          onOpenProfile={() => setProfileOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      )}

      {ctrl.screen === 'setup' && (
        <GameSetupModal
          profile={ctrl.profile}
          activeThemeName={ctrl.activeTheme.name}
          onOpenThemes={() => setThemesOpen(true)}
          onStart={(mode, players) => ctrl.startNewGame(mode, players)}
          onCancel={() => ctrl.setScreen('menu')}
        />
      )}

      {ctrl.screen === 'playing' && gs && current && (
        <>
          {mp.role !== 'offline' && mp.myPlayerId && current.id !== mp.myPlayerId && (
            <div
              style={{
                position: 'fixed',
                top: 14,
                left: '50%',
                transform: 'translateX(-50%)',
                zIndex: 60,
                background: 'rgba(15, 23, 42, 0.88)',
                color: '#fff',
                padding: '7px 16px',
                borderRadius: 999,
                fontSize: 13,
                fontWeight: 700,
                pointerEvents: 'none',
                boxShadow: '0 6px 20px rgba(0,0,0,0.22)',
              }}
            >
              ⏳ Сейчас ход: {current.name}
            </div>
          )}
          {isMobile ? (
            <MobileHUD
              gameState={gs}
              selectedSpace={ctrl.selectedSpace}
              isAnimating={ctrl.isAnimating || !isMyOnlineTurn}
              turnSecondsLeft={ctrl.turnSecondsLeft}
              turnTimerEnabled={ctrl.settings.turnTimerEnabled}
              onAction={dispatchAction}
              onSelectSpace={handleSelectSpace}
              onOpenTrade={() => setTradeOpen(true)}
              onOpenPause={() => setPauseOpen(true)}
              onCameraOverview={() => ctrl.requestCamera('OVERVIEW')}
              onCameraFollow={() => ctrl.requestCamera('FOLLOW_TOKEN', current.position)}
            />
          ) : (
            <DesktopHUD
              gameState={gs}
              selectedSpace={ctrl.selectedSpace}
              isAnimating={ctrl.isAnimating || !isMyOnlineTurn}
              aiSpeed={ctrl.settings.aiSpeed}
              turnSecondsLeft={ctrl.turnSecondsLeft}
              turnTimerEnabled={ctrl.settings.turnTimerEnabled}
              onAction={dispatchAction}
              onSelectSpace={handleSelectSpace}
              onOpenTrade={() => setTradeOpen(true)}
              onOpenPause={() => setPauseOpen(true)}
              onCameraOverview={() => ctrl.requestCamera('OVERVIEW')}
              onCameraIsometric={() => ctrl.requestCamera('ISOMETRIC')}
              onCameraTopDown={() => ctrl.requestCamera('TOP_DOWN')}
              onCameraCityView={() => ctrl.requestCamera('CITY_VIEW')}
              onCameraFollow={() => ctrl.requestCamera('FOLLOW_TOKEN', current.position)}
              autoFollowCamera={ctrl.settings.autoFollowCamera}
              onToggleAutoFollow={() => ctrl.updateSettings({ autoFollowCamera: !ctrl.settings.autoFollowCamera })}
              onToggleAiSpeed={() => ctrl.updateSettings({ aiSpeed: ctrl.settings.aiSpeed === 1 ? 2 : 1 })}
            />
          )}

          {gs.phase === 'HANDOFF' && (
            <HotseatBanner
              player={current}
              onReady={() => dispatchAction({ type: 'CONFIRM_HANDOFF' })}
            />
          )}

          {gs.phase === 'CARD_REVEAL' && (
            <CardRevealModal gameState={gs} onAction={dispatchAction} />
          )}

          {gs.phase === 'AUCTION' && (
            <AuctionModal gameState={gs} onAction={dispatchAction} />
          )}

          {gs.phase === 'DEBT_RESOLUTION' && (
            <DebtResolutionBar
              gameState={gs}
              onAction={dispatchAction}
              onOpenProperties={() => {
                const owned = Object.values(gs.properties).find((p) => p.ownerId === gs.pendingDebt?.debtorId);
                if (owned) handleSelectSpace(owned.spaceIndex);
              }}
            />
          )}

          {(tradeOpen ||
            (gs.phase === 'TRADE_PENDING' &&
              (mp.role === 'offline' ||
                !mp.myPlayerId ||
                !gs.pendingTrade ||
                gs.pendingTrade.fromPlayerId === mp.myPlayerId ||
                gs.pendingTrade.toPlayerId === mp.myPlayerId))) && (
            <TradeModal
              gameState={gs}
              actingPlayerId={mp.role !== 'offline' && mp.myPlayerId ? mp.myPlayerId : current.id}
              tradeSecondsLeft={ctrl.tradeSecondsLeft}
              tradeTimerSeconds={ctrl.settings.tradeTimerSeconds}
              onAction={dispatchAction}
              onClose={() => setTradeOpen(false)}
            />
          )}

          {gs.phase === 'GAME_OVER' && (
            <VictoryScreen
              gameState={gs}
              onPlayAgain={() => ctrl.setScreen('setup')}
              onMainMenu={ctrl.returnToMenu}
            />
          )}
        </>
      )}

      {pauseOpen && (
        <PauseModal
          onResume={() => setPauseOpen(false)}
          onSave={() => { setPauseOpen(false); setSaveModalMode('save'); }}
          onLoad={() => { setPauseOpen(false); setSaveModalMode('load'); }}
          onSettings={() => { setPauseOpen(false); setSettingsOpen(true); }}
          onMenu={() => { setPauseOpen(false); ctrl.returnToMenu(); }}
        />
      )}

      {saveModalMode && (
        <SaveLoadModal
          mode={saveModalMode}
          currentGameState={gs}
          onLoad={ctrl.loadSavedGame}
          onClose={() => setSaveModalMode(null)}
          onAutosaveChanged={ctrl.setHasAutosave}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          settings={ctrl.settings}
          onUpdate={ctrl.updateSettings}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {profileOpen && (
        <PlayerProfileModal
          profile={ctrl.profile}
          activeTheme={ctrl.activeTheme}
          onUpdateProfile={ctrl.updateProfile}
          onApplyTheme={ctrl.applyTheme}
          onOpenThemes={() => setThemesOpen(true)}
          onClose={() => setProfileOpen(false)}
        />
      )}

      {themesOpen && (
        <BoardThemesModal
          activeTheme={ctrl.activeTheme}
          profile={ctrl.profile}
          onApplyTheme={ctrl.applyTheme}
          onSaveCustomBoard={ctrl.saveCustomBoard}
          onDeleteCustomBoard={ctrl.deleteCustomBoard}
          onClose={() => setThemesOpen(false)}
        />
      )}

      {onlineOpen && (
        <OnlineLobbyModal
          role={mp.role}
          status={mp.status}
          statusMessage={mp.statusMessage}
          roomCode={mp.roomCode}
          lobbyPlayers={mp.lobbyPlayers}
          fillWithAI={mp.fillWithAI}
          relayUrl={mp.relayUrl}
          initialJoinCode={mp.pendingUrlRoom}
          onSetFillWithAI={mp.setFillWithAI}
          onSetRelayUrl={mp.setRelayUrl}
          onCreateRoom={() => void mp.createRoom()}
          onJoinRoom={(code) => void mp.joinRoom(code)}
          onStartMatch={mp.startOnlineMatch}
          onLeaveRoom={mp.leaveRoom}
          onClose={() => setOnlineOpen(false)}
        />
      )}
    </div>
  );
}
export default App;
