import { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from '../audio/soundEngine';
import { computeNextAIAction, getAIControlledPlayerId } from '../core/ai';
import {
  BoardThemeDefinition,
  CURATED_BOARD_THEMES,
  applyThemeToRuntime,
  cloneThemeDefinition,
  resetToDefaultBoard,
  resolveThemeById,
  validateCustomBoardSelection,
} from '../core/boardGenerator';
import { applyGameAction, createInitialGame } from '../core/engine';
import { getPlayerById, getPlayerNetWorth, resolveSafeTurnTimeoutAction } from '../core/rules';
import { GameAction, GameEvent, GameMode, GameState, PlayerConfig } from '../core/types';
import { registerLifecycleHooks } from '../platform/platformBridge';
import { getTileTransform } from '../sceneV2/worldLayout';
import { CameraMode, CameraRequest, FloatingCallout, TokenMotion } from '../sceneV2/types';
import {
  LocalPlayerProfile,
  RecentMatchRecord,
  createDefaultPlayerProfile,
  loadPlayerProfile,
  savePlayerProfile,
  withRecordedMatch,
} from '../storage/profileStore';
import { loadGameFromSlot, saveGameToSlot } from '../storage/saveSystem';
import { DEFAULT_SETTINGS, GameSettings, loadSettings, saveSettings } from '../storage/settingsStore';
import { getLanguage, setLanguage } from '../i18n/i18n';

export type AppScreen = 'menu' | 'setup' | 'playing';

export type CustomBoardDraft = Omit<BoardThemeDefinition, 'id' | 'isClassic' | 'isCustom'> & { id?: string };

const CLASSIC_THEME: BoardThemeDefinition = CURATED_BOARD_THEMES[1] ?? CURATED_BOARD_THEMES[0];
const TURN_TIMER_TICK_MS = 200;
/** Time granted to resolve the follow-up decision after a turn timeout fired. */
const TURN_TIMEOUT_GRACE_MS = 10_000;

function describeTimeoutAction(action: GameAction): string {
  switch (action.type) {
    case 'ROLL_DICE':
      return 'rolling the dice automatically';
    case 'START_AUCTION':
      return 'declining the purchase — the property goes to auction';
    case 'PASS_AUCTION':
      return 'passing the auction bid';
    case 'ACKNOWLEDGE_CARD':
      return 'continuing after the card';
    case 'SETTLE_DEBT':
      return 'settling the pending debt';
    case 'MORTGAGE_PROPERTY':
      return 'mortgaging a property to raise funds';
    case 'SELL_BUILDING':
      return 'selling a building to raise funds';
    case 'DECLARE_BANKRUPTCY':
      return 'declaring bankruptcy (no funds left to raise)';
    case 'END_TURN':
      return 'ending the turn';
    case 'CONFIRM_HANDOFF':
      return 'starting the turn';
    default:
      return 'applying the safe default action';
  }
}

export function useGameController() {
  const [screen, setScreen] = useState<AppScreen>('menu');
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [settings, setSettings] = useState<GameSettings>(DEFAULT_SETTINGS);
  const [hasAutosave, setHasAutosave] = useState(false);

  const [boardVersion, setBoardVersion] = useState(1);
  const [activeTheme, setActiveTheme] = useState<BoardThemeDefinition>(CLASSIC_THEME);
  const [profile, setProfile] = useState<LocalPlayerProfile>(createDefaultPlayerProfile);
  const [gameEpoch, setGameEpoch] = useState(0);

  const [turnSecondsLeft, setTurnSecondsLeft] = useState(DEFAULT_SETTINGS.turnTimerSeconds);
  const [tradeSecondsLeft, setTradeSecondsLeft] = useState(DEFAULT_SETTINGS.tradeTimerSeconds);
  const [turnTimeoutNonce, setTurnTimeoutNonce] = useState(0);
  const [externalPaused, setExternalPausedState] = useState(false);

  const [displayPositions, setDisplayPositions] = useState<Record<string, number>>({});
  const [hoppingPlayerId, setHoppingPlayerId] = useState<string | null>(null);
  const [tokenMotion, setTokenMotion] = useState<TokenMotion | null>(null);
  const [diceValues, setDiceValues] = useState<[number, number]>([3, 5]);
  const [isRollingDice, setIsRollingDice] = useState(false);
  const [rollTriggerId, setRollTriggerId] = useState(0);
  const [isAnimating, setIsAnimating] = useState(false);

  const [selectedSpace, setSelectedSpace] = useState<number | null>(null);
  const [highlightSpace, setHighlightSpace] = useState<number | null>(null);
  const [callouts, setCallouts] = useState<FloatingCallout[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const [cameraRequest, setCameraRequest] = useState<CameraRequest>({
    mode: 'MENU_ORBIT',
    nonce: 1,
  });

  const gameStateRef = useRef<GameState | null>(null);
  const settingsRef = useRef<GameSettings>(settings);
  settingsRef.current = settings;
  const profileRef = useRef<LocalPlayerProfile>(profile);
  const activeThemeRef = useRef<BoardThemeDefinition>(activeTheme);
  const animTimerRefs = useRef<number[]>([]);
  const calloutIdRef = useRef(1);
  const motionNonceRef = useRef(1);
  const nonceRef = useRef(2);
  const hiddenRef = useRef(false);
  const matchRecordedRef = useRef(false);
  const dispatchRef = useRef<(action: GameAction) => void>(() => { /* replaced after render */ });
  const showToastRef = useRef<(msg: string) => void>(() => { /* replaced after render */ });
  const turnTimerRef = useRef({ key: '', remainingMs: 0, lastTick: 0, warned: false });
  const tradeTimerRef = useRef({ id: '', remainingMs: 0, lastTick: 0, warned: false });
  const timerEnvRef = useRef({
    gameState: null as GameState | null,
    settings: DEFAULT_SETTINGS,
    screen: 'menu' as AppScreen,
    isAnimating: false,
    aiControlledId: null as string | null,
    externalPaused: false,
    gameEpoch: 0,
  });

  gameStateRef.current = gameState;
  profileRef.current = profile;
  activeThemeRef.current = activeTheme;

  const requestCamera = useCallback((mode: CameraMode, spaceIndex?: number) => {
    setCameraRequest({ mode, spaceIndex, nonce: nonceRef.current++ });
  }, []);

  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    // Dedicated dismiss timer: clearTimers() (new game / load / menu) must not leave a toast stuck on screen.
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      setToast((prev) => (prev === msg ? null : prev));
    }, 2800);
  }, []);

  const spawnCallout = useCallback((spaceIndex: number, text: string, color: string) => {
    const t = getTileTransform(spaceIndex);
    const id = calloutIdRef.current++;
    setCallouts((prev) => [...prev.slice(-6), { id, position: [t.x, 0.4, t.z], text, color, createdAt: Date.now() }]);
    const tid = window.setTimeout(() => {
      setCallouts((prev) => prev.filter((c) => c.id !== id));
    }, 1850);
    animTimerRefs.current.push(tid);
  }, []);

  const clearTimers = useCallback(() => {
    for (const id of animTimerRefs.current) window.clearTimeout(id);
    animTimerRefs.current = [];
  }, []);

  const persistProfile = useCallback((next: LocalPlayerProfile) => {
    profileRef.current = next;
    setProfile(next);
    savePlayerProfile(next).catch(() => { /* ignore */ });
  }, []);

  const applyTheme = useCallback(
    (theme: BoardThemeDefinition): boolean => {
      const cloned = cloneThemeDefinition(theme);
      try {
        applyThemeToRuntime(cloned);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not apply this board theme.');
        return false;
      }
      activeThemeRef.current = cloned;
      setActiveTheme(cloned);
      setBoardVersion((v) => v + 1);
      if (profileRef.current.activeThemeId !== cloned.id) {
        persistProfile({ ...profileRef.current, activeThemeId: cloned.id });
      }
      return true;
    },
    [persistProfile, showToast]
  );

  const updateProfile = useCallback(
    (patch: Partial<Pick<LocalPlayerProfile, 'playerName' | 'preferredToken' | 'preferredColor' | 'preferredAiDifficulty'>>) => {
      const prev = profileRef.current;
      const next: LocalPlayerProfile = { ...prev, ...patch };
      if (typeof next.playerName === 'string') {
        next.playerName = next.playerName.trim().slice(0, 16) || prev.playerName;
      }
      persistProfile(next);
    },
    [persistProfile]
  );

  const saveCustomBoard = useCallback(
    (draft: CustomBoardDraft): BoardThemeDefinition | null => {
      const id = draft.id ?? `custom-${Date.now().toString(36)}`;
      const theme: BoardThemeDefinition = {
        id,
        name: draft.name.trim().slice(0, 40) || 'Custom Board',
        subtitle: draft.subtitle.trim() || 'Custom company board',
        regionFocus: draft.regionFocus?.trim() || 'Custom',
        isClassic: false,
        isCustom: true,
        streetCompanyIds: [...draft.streetCompanyIds],
        transitCompanyIds: draft.transitCompanyIds ? [...draft.transitCompanyIds] : undefined,
        utilityCompanyIds: draft.utilityCompanyIds ? [...draft.utilityCompanyIds] : undefined,
        districtLabels: draft.districtLabels ? { ...draft.districtLabels } : undefined,
      };
      const validation = validateCustomBoardSelection(
        theme.streetCompanyIds,
        theme.transitCompanyIds ?? [],
        theme.utilityCompanyIds ?? []
      );
      if (!validation.valid) {
        showToast(validation.errors[0] ?? 'This custom board is not valid.');
        return null;
      }
      if (!applyTheme(theme)) return null;
      const prev = profileRef.current;
      persistProfile({
        ...prev,
        activeThemeId: theme.id,
        savedCustomBoards: [...prev.savedCustomBoards.filter((b) => b.id !== theme.id), cloneThemeDefinition(theme)],
      });
      return theme;
    },
    [applyTheme, persistProfile, showToast]
  );

  const deleteCustomBoard = useCallback(
    (id: string) => {
      const prev = profileRef.current;
      const remaining = prev.savedCustomBoards.filter((b) => b.id !== id);
      if (prev.activeThemeId === id) {
        const classic = cloneThemeDefinition(CLASSIC_THEME);
        resetToDefaultBoard();
        activeThemeRef.current = classic;
        setActiveTheme(classic);
        setBoardVersion((v) => v + 1);
        persistProfile({ ...prev, savedCustomBoards: remaining, activeThemeId: classic.id });
      } else {
        persistProfile({ ...prev, savedCustomBoards: remaining });
      }
    },
    [persistProfile]
  );

  const setExternalPaused = useCallback((paused: boolean) => {
    setExternalPausedState((prev) => (prev === paused ? prev : paused));
  }, []);

  useEffect(() => {
    loadSettings().then((s) => {
      setSettings(s);
      soundEngine.setVolumes(s.sfxVolume, s.musicVolume);
    });
    loadGameFromSlot('autosave').then((res) => {
      setHasAutosave(res.ok);
    });
    loadPlayerProfile().then((loaded) => {
      profileRef.current = loaded;
      setProfile(loaded);
      let resolved = resolveThemeById(loaded.activeThemeId, loaded.savedCustomBoards);
      let cloned = cloneThemeDefinition(resolved);
      try {
        applyThemeToRuntime(cloned);
      } catch {
        cloned = cloneThemeDefinition(CLASSIC_THEME);
        resetToDefaultBoard();
      }
      activeThemeRef.current = cloned;
      setActiveTheme(cloned);
      setBoardVersion((v) => v + 1);
    });
    const cleanup = registerLifecycleHooks({
      onPause: () => {
        hiddenRef.current = true;
        soundEngine.setPaused(true);
        if (gameStateRef.current && gameStateRef.current.phase !== 'GAME_OVER') {
          saveGameToSlot('autosave', gameStateRef.current).catch(() => { /* ignore */ });
        }
      },
      onResume: () => {
        hiddenRef.current = false;
        soundEngine.setPaused(false);
      },
    });
    return () => {
      cleanup();
      clearTimers();
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
    };
  }, [clearTimers]);

  // ---------- Turn timer (45s default) & independent trade acceptance timer (25s default) ----------
  useEffect(() => {
    const intervalId = window.setInterval(() => {
      const now = performance.now();
      const env = timerEnvRef.current;
      const gs = env.gameState;
      const st = env.settings;
      const pausedExternally = env.externalPaused || hiddenRef.current;

      // ---- Independent trade-response timer ----
      const pendingTradeId = gs && gs.phase === 'TRADE_PENDING' && gs.pendingTrade ? gs.pendingTrade.id : null;
      const trade = tradeTimerRef.current;
      if (env.screen === 'playing' && pendingTradeId) {
        if (trade.id !== pendingTradeId) {
          trade.id = pendingTradeId;
          trade.remainingMs = st.tradeTimerSeconds * 1000;
          trade.lastTick = now;
          trade.warned = false;
        }
        const dt = Math.max(0, now - trade.lastTick);
        trade.lastTick = now;
        if (!pausedExternally) trade.remainingMs = Math.max(0, trade.remainingMs - dt);
        const secs = Math.ceil(trade.remainingMs / 1000);
        setTradeSecondsLeft((prev) => (prev === secs ? prev : secs));
        if (!pausedExternally) {
          if (!trade.warned && secs <= 7 && secs > 0) {
            trade.warned = true;
            soundEngine.playTimerWarning();
          }
          if (trade.remainingMs <= 0) {
            trade.id = '';
            trade.remainingMs = st.tradeTimerSeconds * 1000;
            dispatchRef.current({ type: 'EXPIRE_TRADE', tradeId: pendingTradeId });
          }
        }
      } else if (trade.id !== '') {
        trade.id = '';
        trade.remainingMs = 0;
      }

      // ---- Turn timer ----
      const turn = turnTimerRef.current;
      if (env.screen !== 'playing' || !gs || gs.phase === 'GAME_OVER' || !st.turnTimerEnabled) {
        turn.key = '';
        return;
      }
      const key = `${env.gameEpoch}:${gs.turnNumber}:${gs.currentPlayerIndex}`;
      if (turn.key !== key) {
        // Reset only when a new turn begins (or a new/loaded game starts) — never on animations.
        turn.key = key;
        turn.remainingMs = st.turnTimerSeconds * 1000;
        turn.lastTick = now;
        turn.warned = false;
      }
      const paused =
        pausedExternally ||
        env.isAnimating ||
        env.aiControlledId !== null ||
        gs.phase === 'TRADE_PENDING';
      const dt = Math.max(0, now - turn.lastTick);
      turn.lastTick = now;
      if (!paused) turn.remainingMs = Math.max(0, turn.remainingMs - dt);
      const secs = Math.ceil(turn.remainingMs / 1000);
      setTurnSecondsLeft((prev) => (prev === secs ? prev : secs));
      if (paused) return;
      if (!turn.warned && secs <= 5 && secs > 0) {
        turn.warned = true;
        soundEngine.playTimerWarning();
      }
      if (turn.remainingMs <= 0) {
        const action = resolveSafeTurnTimeoutAction(gs);
        if (!action) {
          turn.remainingMs = 1000;
          return;
        }
        turn.remainingMs = TURN_TIMEOUT_GRACE_MS;
        turn.warned = true;
        soundEngine.playTimeout();
        showToastRef.current(
          getLanguage() === 'ru'
            ? 'Время хода истекло — выполнено безопасное действие.'
            : `Turn timer expired — ${describeTimeoutAction(action)}.`
        );
        setTurnTimeoutNonce((n) => n + 1);
        dispatchRef.current(action);
      }
    }, TURN_TIMER_TICK_MS);
    return () => window.clearInterval(intervalId);
  }, []);

  const updateSettings = useCallback((patch: Partial<GameSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      soundEngine.setVolumes(next.sfxVolume, next.musicVolume);
      if (patch.language !== undefined) {
        const clampedLang = next.language === 'en' ? 'en' : 'ru';
        setLanguage(clampedLang);
      }
      saveSettings(next).catch(() => {
        /* ignore */
      });
      return next;
    });
  }, []);

  const syncDisplayPositions = useCallback((state: GameState) => {
    const map: Record<string, number> = {};
    for (const p of state.players) map[p.id] = p.position;
    setDisplayPositions(map);
  }, []);

  const playEventsSideEffects = useCallback(
    (state: GameState, events: GameEvent[]) => {
      for (const ev of events) {
        switch (ev.type) {
          case 'PASSED_START':
            soundEngine.playCoins();
            spawnCallout(0, `+$${ev.amount}`, '#1F9D6B');
            break;
          case 'PROPERTY_BOUGHT':
            soundEngine.playBuyProperty();
            spawnCallout(ev.spaceIndex, `BOUGHT -$${ev.price}`, '#1F9D6B');
            if (settingsRef.current.autoFollowCamera) requestCamera('PROPERTY_FOCUS', ev.spaceIndex);
            setHighlightSpace(ev.spaceIndex);
            break;
          case 'RENT_PAID':
            soundEngine.playPayment();
            spawnCallout(ev.spaceIndex, `RENT -$${ev.amount}`, '#D64545');
            break;
          case 'TAX_PAID':
            soundEngine.playPayment();
            spawnCallout(ev.spaceIndex, `TAX -$${ev.amount}`, '#D64545');
            break;
          case 'BUILDING_CHANGED':
            soundEngine.playBuild();
            spawnCallout(
              ev.spaceIndex,
              ev.level === 5 ? 'HOTEL BUILT!' : ev.level === 0 ? 'SOLD' : `HOUSE #${ev.level}`,
              '#E68A1E'
            );
            if (settingsRef.current.autoFollowCamera) requestCamera('BUILD_FOCUS', ev.spaceIndex);
            setHighlightSpace(ev.spaceIndex);
            break;
          case 'CARD_DRAWN':
            soundEngine.playCardReveal();
            break;
          case 'ENTERED_DETENTION': {
            soundEngine.playDetention();
            const isThreeDoubles = ev.reason === '3 doubles in a row';
            const jailed = getPlayerById(state, ev.playerId);
            const lang = getLanguage();
            const calloutText = isThreeDoubles
              ? lang === 'ru'
                ? '3 ДУБЛЯ → ТЮРЬМА!'
                : '3× DOUBLES → JAIL!'
              : lang === 'ru'
                ? 'В ТЮРЬМУ!'
                : 'JAIL!';
            spawnCallout(10, calloutText, '#D64545');
            setHighlightSpace(10);
            if (isThreeDoubles && jailed) {
              showToast(
                lang === 'ru'
                  ? `3 дубля подряд! ${jailed.name} отправляется в тюрьму!`
                  : `3 consecutive doubles! ${jailed.name} goes straight to Jail!`
              );
            }
            if (settingsRef.current.autoFollowCamera) requestCamera('PROPERTY_FOCUS', 10);
            break;
          }
          case 'AUCTION_WON':
            soundEngine.playBuyProperty();
            spawnCallout(ev.spaceIndex, `WON -$${ev.amount}`, '#1F9D6B');
            if (settingsRef.current.autoFollowCamera) requestCamera('PROPERTY_FOCUS', ev.spaceIndex);
            break;
          case 'TRADE_COMPLETED':
            soundEngine.playCoins();
            showToast('Trade completed!');
            break;
          case 'TRADE_EXPIRED': {
            soundEngine.playTimeout();
            const from = getPlayerById(state, ev.fromId)?.name ?? 'Player';
            const to = getPlayerById(state, ev.toId)?.name ?? 'Player';
            showToast(`Trade offer from ${from} to ${to} expired — automatically rejected.`);
            break;
          }
          case 'CASH_CHANGE':
            if (ev.spaceIndex !== undefined) {
              spawnCallout(ev.spaceIndex, `${ev.amount >= 0 ? '+' : '-'}$${Math.abs(ev.amount)}`, ev.amount >= 0 ? '#1F9D6B' : '#D64545');
            }
            if (ev.amount > 0) soundEngine.playCoins();
            break;
          case 'GAME_WON':
            soundEngine.playVictory();
            requestCamera('VICTORY_ORBIT');
            break;
        }
      }
      if (state.phase === 'BUY_OR_AUCTION' && state.pendingPurchaseSpace !== null) {
        setHighlightSpace(state.pendingPurchaseSpace);
      }
    },
    [requestCamera, showToast, spawnCallout]
  );

  const dispatchAction = useCallback(
    (action: GameAction) => {
      soundEngine.unlock();
      const prev = gameStateRef.current;
      if (!prev || isAnimating) return;

      const result = applyGameAction(prev, action);
      if (result.error) {
        showToast(result.error);
        return;
      }

      const next = result.state;
      const moveEvent = result.events.find((e) => e.type === 'TOKEN_MOVED');
      const diceEvent = result.events.find((e) => e.type === 'DICE_ROLLED');

      // Animated dice roll + step-by-step hop choreography across all tiles
      if (diceEvent && diceEvent.type === 'DICE_ROLLED') {
        setIsAnimating(true);
        setIsRollingDice(true);
        setDiceValues(diceEvent.dice);
        setRollTriggerId((id) => id + 1);
        soundEngine.playDiceRoll();
        if (settingsRef.current.autoFollowCamera) requestCamera('DICE_FOCUS');

        const isFastAI = settings.aiSpeed === 2 && prev.players[prev.currentPlayerIndex].isAI;
        // Synced with 0.90s rigid-body dice simulation + brief readable settle beat before hopping
        const rollDuration = isFastAI ? 560 : 1020;

        const t1 = window.setTimeout(() => {
          setIsRollingDice(false);

          if (moveEvent && moveEvent.type === 'TOKEN_MOVED') {
            const totalSteps = ((moveEvent.to - moveEvent.from) + 40) % 40;
            const steps = Math.max(1, totalSteps);
            const stepMs =
              steps > 14
                ? (isFastAI ? 42 : 68)
                : (isFastAI ? 105 : 210);
            const startTime = performance.now() + 50;

            setHoppingPlayerId(moveEvent.playerId);
            if (settingsRef.current.autoFollowCamera) requestCamera('FOLLOW_TOKEN', moveEvent.from);
            // Continuous eased path animation (TokensV2 + MovementTrailHighlightV2 run at 60fps)
            setTokenMotion({
              nonce: motionNonceRef.current++,
              playerId: moveEvent.playerId,
              from: moveEvent.from,
              to: moveEvent.to,
              dir: 1,
              steps,
              stepMs,
              startTime,
            });

            const leadInMs = Math.max(0, startTime - performance.now());
            for (let s = 1; s <= steps; s++) {
              const posAtStep = totalSteps === 0 ? moveEvent.to : (moveEvent.from + s) % 40;
              const isCorner = posAtStep % 10 === 0;
              const isFinal = s === steps;
              // Logical tile position per hop → drives tile highlight, camera target & nuanced step SFX
              const tid = window.setTimeout(() => {
                setDisplayPositions((d) => ({ ...d, [moveEvent.playerId]: posAtStep }));
                setHighlightSpace(posAtStep);
                if (steps <= 14 || s % 2 === 1 || isCorner || isFinal) {
                  soundEngine.playHop(s, isCorner, isFinal);
                }
              }, leadInMs + s * stepMs);
              animTimerRefs.current.push(tid);
            }

            const tFinish = window.setTimeout(() => {
              setHoppingPlayerId(null);
              setTokenMotion(null);
              setGameState(next);
              syncDisplayPositions(next);
              setHighlightSpace(next.players[next.currentPlayerIndex]?.position ?? moveEvent.to);
              if (settingsRef.current.autoFollowCamera) {
                requestCamera('TILE_LANDING', next.players[next.currentPlayerIndex]?.position ?? moveEvent.to);
              }
              playEventsSideEffects(next, result.events);
              // Auto-display property deed info in desktop side drawer when human lands
              const landedPlayer = next.players[next.currentPlayerIndex];
              if (
                landedPlayer &&
                !landedPlayer.isAI &&
                typeof window !== 'undefined' &&
                window.innerWidth >= 768 &&
                next.phase !== 'CARD_REVEAL' &&
                next.phase !== 'GAME_OVER'
              ) {
                setSelectedSpace(landedPlayer.position);
              }
              setIsAnimating(false);
            }, leadInMs + steps * stepMs + 70);
            animTimerRefs.current.push(tFinish);
          } else {
            // Stayed in Detention OR sent straight to Jail on 3 consecutive doubles
            const detentionEv = result.events.find((e) => e.type === 'ENTERED_DETENTION');
            setGameState(next);
            syncDisplayPositions(next);
            if (detentionEv) {
              setHighlightSpace(10);
              setSelectedSpace(null);
            }
            playEventsSideEffects(next, result.events);
            setIsAnimating(false);
          }
        }, rollDuration);
        animTimerRefs.current.push(t1);
        return;
      }

      // Card movement hop (without dice roll) — step smoothly across intermediate spaces
      if (moveEvent && moveEvent.type === 'TOKEN_MOVED') {
        setIsAnimating(true);
        setHoppingPlayerId(moveEvent.playerId);
        const forwardDist = ((moveEvent.to - moveEvent.from) + 40) % 40;
        const isBackwardShort = !moveEvent.viaWrap && forwardDist > 30;
        const steps = isBackwardShort ? (40 - forwardDist) : Math.max(1, forwardDist);
        const dir: 1 | -1 = isBackwardShort ? -1 : 1;
        const isFastAI = settings.aiSpeed === 2 && prev.players[prev.currentPlayerIndex].isAI;
        const stepMs = steps > 12 ? (isFastAI ? 42 : 66) : (isFastAI ? 100 : 185);
        const startTime = performance.now() + 50;
        const leadInMs = Math.max(0, startTime - performance.now());

        if (settingsRef.current.autoFollowCamera) requestCamera('FOLLOW_TOKEN', moveEvent.from);
        setTokenMotion({
          nonce: motionNonceRef.current++,
          playerId: moveEvent.playerId,
          from: moveEvent.from,
          to: moveEvent.to,
          dir,
          steps,
          stepMs,
          startTime,
        });

        for (let s = 1; s <= steps; s++) {
          const posAtStep = ((moveEvent.from + dir * s) % 40 + 40) % 40;
          const isCorner = posAtStep % 10 === 0;
          const isFinal = s === steps;
          const tid = window.setTimeout(() => {
            setDisplayPositions((d) => ({ ...d, [moveEvent.playerId]: posAtStep }));
            setHighlightSpace(posAtStep);
            if (steps <= 14 || s % 2 === 1 || isCorner || isFinal) {
              soundEngine.playHop(s, isCorner, isFinal);
            }
          }, leadInMs + s * stepMs);
          animTimerRefs.current.push(tid);
        }

        const tFinish = window.setTimeout(() => {
          setHoppingPlayerId(null);
          setTokenMotion(null);
          setGameState(next);
          syncDisplayPositions(next);
          const finalPos = next.players[next.currentPlayerIndex]?.position ?? moveEvent.to;
          setHighlightSpace(finalPos);
          if (settingsRef.current.autoFollowCamera) requestCamera('TILE_LANDING', finalPos);
          playEventsSideEffects(next, result.events);
          const landedPlayer = next.players[next.currentPlayerIndex];
          if (
            landedPlayer &&
            !landedPlayer.isAI &&
            typeof window !== 'undefined' &&
            window.innerWidth >= 768 &&
            next.phase !== 'CARD_REVEAL' &&
            next.phase !== 'GAME_OVER'
          ) {
            setSelectedSpace(landedPlayer.position);
          }
          setIsAnimating(false);
        }, leadInMs + steps * stepMs + 70);
        animTimerRefs.current.push(tFinish);
        return;
      }

      // Immediate updates (buy, build, trade, auction, end turn, etc.)
      setGameState(next);
      syncDisplayPositions(next);
      playEventsSideEffects(next, result.events);

      if (action.type === 'END_TURN') {
        soundEngine.playClick();
        setHighlightSpace(next.players[next.currentPlayerIndex].position);
        if (settingsRef.current.autoFollowCamera) requestCamera('OVERVIEW');
        saveGameToSlot('autosave', next).then(() => setHasAutosave(true)).catch(() => { /* ignore */ });
      }
    },
    [isAnimating, playEventsSideEffects, requestCamera, settings.aiSpeed, showToast, syncDisplayPositions]
  );

  dispatchRef.current = dispatchAction;
  showToastRef.current = showToast;
  timerEnvRef.current = {
    gameState,
    settings,
    screen,
    isAnimating,
    aiControlledId: gameState ? getAIControlledPlayerId(gameState) : null,
    externalPaused,
    gameEpoch,
  };

  // Automatic paced AI opponent driver
  useEffect(() => {
    if (screen !== 'playing' || !gameState || isAnimating) return;
    const aiId = getAIControlledPlayerId(gameState);
    if (!aiId) return;

    const action = computeNextAIAction(gameState);
    if (!action) return;

    const baseDelay =
      action.type === 'PLACE_BID' || action.type === 'PASS_AUCTION' ? 520 :
      action.type === 'ACKNOWLEDGE_CARD' ? 1100 :
      action.type === 'ROLL_DICE' ? 580 : 680;
    const delay = settings.aiSpeed === 2 ? Math.round(baseDelay * 0.45) : baseDelay;

    const tid = window.setTimeout(() => {
      dispatchAction(action);
    }, delay);
    return () => window.clearTimeout(tid);
  }, [dispatchAction, gameState, isAnimating, screen, settings.aiSpeed]);

  // Record finished matches in the local player profile
  useEffect(() => {
    if (screen !== 'playing' || !gameState || gameState.phase !== 'GAME_OVER') return;
    if (matchRecordedRef.current) return;
    matchRecordedRef.current = true;

    const winner = gameState.winnerId ? getPlayerById(gameState, gameState.winnerId) : undefined;
    const me = gameState.players.find((p) => !p.isAI) ?? gameState.players[0];
    if (!me) return;
    const record: RecentMatchRecord = {
      id: `match_${Date.now().toString(36)}`,
      playedAt: new Date().toISOString(),
      themeName: gameState.themeName ?? 'Harborview Metropolis',
      winnerName: winner?.name ?? me.name,
      playerWon: gameState.winnerId === me.id,
      turns: gameState.turnNumber,
      netWorth: getPlayerNetWorth(gameState, me.id),
    };
    persistProfile(withRecordedMatch(profileRef.current, record));
  }, [gameState, screen, persistProfile]);

  const resetTimerClock = useCallback(() => {
    turnTimerRef.current.key = '';
    turnTimerRef.current.remainingMs = 0;
    tradeTimerRef.current.id = '';
    tradeTimerRef.current.remainingMs = 0;
    setTurnSecondsLeft(settings.turnTimerSeconds);
    setTradeSecondsLeft(settings.tradeTimerSeconds);
  }, [settings.tradeTimerSeconds, settings.turnTimerSeconds]);

  const startNewGame = useCallback(
    (mode: GameMode, players: PlayerConfig[]) => {
      clearTimers();
      soundEngine.unlock();
      soundEngine.playBuyProperty();
      const theme = activeThemeRef.current;
      const gs = createInitialGame(mode, players, {
        hotseatHandoffEnabled: settings.hotseatHandoff,
        boardTheme: theme.isClassic ? null : cloneThemeDefinition(theme),
        rollForOrder: true,
      });
      setGameState(gs);
      syncDisplayPositions(gs);
      setIsAnimating(false);
      setIsRollingDice(false);
      setHoppingPlayerId(null);
      setTokenMotion(null);
      setSelectedSpace(null);
      setHighlightSpace(0);
      setScreen('playing');
      requestCamera('OVERVIEW');
      matchRecordedRef.current = false;
      setGameEpoch((e) => e + 1);
      resetTimerClock();
      saveGameToSlot('autosave', gs).then(() => setHasAutosave(true)).catch(() => { /* ignore */ });

      // Remember the human player's setup choices in the local profile
      const firstHuman = players.find((p) => !p.isAI);
      if (firstHuman) {
        const prev = profileRef.current;
        const nextName = firstHuman.name.trim().slice(0, 16) || prev.playerName;
        const nextDifficulty = players.find((p) => p.isAI)?.aiDifficulty ?? prev.preferredAiDifficulty;
        if (
          prev.playerName !== nextName ||
          prev.preferredToken !== firstHuman.token ||
          prev.preferredColor !== firstHuman.color ||
          prev.preferredAiDifficulty !== nextDifficulty
        ) {
          persistProfile({
            ...prev,
            playerName: nextName,
            preferredToken: firstHuman.token,
            preferredColor: firstHuman.color,
            preferredAiDifficulty: nextDifficulty,
          });
        }
      }
    },
    [clearTimers, persistProfile, requestCamera, resetTimerClock, settings.hotseatHandoff, syncDisplayPositions]
  );

  const loadSavedGame = useCallback(
    (loadedInput: GameState) => {
      clearTimers();
      soundEngine.unlock();
      soundEngine.playClick();

      // Restore the board theme the save was created with
      let loaded = loadedInput;
      let themeToUse: BoardThemeDefinition | null = null;
      if (loaded.boardTheme) {
        const candidate = cloneThemeDefinition(loaded.boardTheme);
        try {
          applyThemeToRuntime(candidate);
          themeToUse = candidate;
        } catch {
          themeToUse = null;
        }
      }
      if (!themeToUse) {
        resetToDefaultBoard();
        themeToUse = cloneThemeDefinition(CLASSIC_THEME);
        if (loaded.boardTheme) {
          loaded = { ...loaded, boardTheme: null, themeId: themeToUse.id, themeName: themeToUse.name };
        }
      }
      activeThemeRef.current = themeToUse;
      setActiveTheme(themeToUse);
      setBoardVersion((v) => v + 1);
      const knownTheme =
        CURATED_BOARD_THEMES.some((t) => t.id === themeToUse!.id) ||
        profileRef.current.savedCustomBoards.some((b) => b.id === themeToUse!.id);
      if (knownTheme && profileRef.current.activeThemeId !== themeToUse.id) {
        persistProfile({ ...profileRef.current, activeThemeId: themeToUse.id });
      }

      setGameState(loaded);
      syncDisplayPositions(loaded);
      setIsAnimating(false);
      setIsRollingDice(false);
      setHoppingPlayerId(null);
      setTokenMotion(null);
      setSelectedSpace(null);
      setHighlightSpace(loaded.players[loaded.currentPlayerIndex]?.position ?? 0);
      setScreen('playing');
      matchRecordedRef.current = false;
      setGameEpoch((e) => e + 1);
      resetTimerClock();
      requestCamera(loaded.phase === 'GAME_OVER' ? 'VICTORY_ORBIT' : 'OVERVIEW');
      showToast(`Loaded Turn ${loaded.turnNumber}`);
    },
    [clearTimers, persistProfile, requestCamera, resetTimerClock, showToast, syncDisplayPositions]
  );

  const applyRemoteState = useCallback(
    (
      remoteState: GameState,
      remoteDice: [number, number],
      remoteRollTriggerId: number,
      _remoteThemeId: string,
      remoteToast?: string | null
    ) => {
      setGameState(remoteState);
      syncDisplayPositions(remoteState);
      setDiceValues(remoteDice);
      if (remoteRollTriggerId !== rollTriggerId) {
        setRollTriggerId(remoteRollTriggerId);
      }
      setHighlightSpace(remoteState.players[remoteState.currentPlayerIndex]?.position ?? 0);
      if (screen !== 'playing') {
        setScreen('playing');
        requestCamera(remoteState.phase === 'GAME_OVER' ? 'VICTORY_ORBIT' : 'OVERVIEW');
      }
      if (remoteToast) showToast(remoteToast);
    },
    [requestCamera, rollTriggerId, screen, showToast, syncDisplayPositions]
  );

  const returnToMenu = useCallback(() => {
    clearTimers();
    if (gameStateRef.current && gameStateRef.current.phase !== 'GAME_OVER') {
      saveGameToSlot('autosave', gameStateRef.current).then(() => setHasAutosave(true)).catch(() => { /* ignore */ });
    }
    setScreen('menu');
    setHoppingPlayerId(null);
    setTokenMotion(null);
    setSelectedSpace(null);
    setHighlightSpace(null);
    requestCamera('MENU_ORBIT');
  }, [clearTimers, requestCamera]);

  return {
    screen,
    setScreen,
    gameState,
    settings,
    updateSettings,
    hasAutosave,
    setHasAutosave,
    displayPositions,
    hoppingPlayerId,
    tokenMotion,
    diceValues,
    isRollingDice,
    rollTriggerId,
    isAnimating,
    selectedSpace,
    setSelectedSpace,
    highlightSpace,
    callouts,
    toast,
    cameraRequest,
    requestCamera,
    dispatchAction,
    startNewGame,
    loadSavedGame,
    applyRemoteState,
    returnToMenu,
    showToast,
    boardVersion,
    activeTheme,
    profile,
    updateProfile,
    applyTheme,
    saveCustomBoard,
    deleteCustomBoard,
    turnSecondsLeft,
    tradeSecondsLeft,
    turnTimeoutNonce,
    setExternalPaused,
  };
}
