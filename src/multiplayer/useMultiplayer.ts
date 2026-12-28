import { useCallback, useEffect, useRef, useState } from 'react';
import { GameAction, GameState, PlayerConfig, TokenId } from '../core/types';
import {
  LobbyPlayer,
  NetworkRole,
  P2PSessionManager,
  PLAYER_PALETTE,
  canPeerDispatchAction,
  getRelayUrlFromUrl,
  getRoomCodeFromUrl,
} from './p2pSession';

export type MultiplayerStatus = 'idle' | 'connecting' | 'connected' | 'error';

export interface UseMultiplayerOptions {
  playerName: string;
  tokenId: TokenId;
  activeThemeId: string;
  gameState: GameState | null;
  diceValues: [number, number];
  rollTriggerId: number;
  onRemoteAction: (action: GameAction) => void;
  onRemoteStateSync: (
    state: GameState,
    diceValues: [number, number],
    rollTriggerId: number,
    themeId: string,
    toast?: string | null
  ) => void;
  onStartMatchAsHost: (players: PlayerConfig[]) => void;
  onToast: (msg: string) => void;
}

export function useMultiplayer(opts: UseMultiplayerOptions) {
  const [role, setRole] = useState<NetworkRole>('offline');
  const [status, setStatus] = useState<MultiplayerStatus>('idle');
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [roomCode, setRoomCode] = useState<string>('');
  const [lobbyPlayers, setLobbyPlayers] = useState<LobbyPlayer[]>([]);
  const [myPlayerId, setMyPlayerId] = useState<string | null>(null);
  const [fillWithAI, setFillWithAI] = useState(true);
  const [relayUrl, setRelayUrl] = useState<string>(() => getRelayUrlFromUrl());
  const [pendingUrlRoom] = useState<string | null>(() => getRoomCodeFromUrl());

  const sessionRef = useRef<P2PSessionManager | null>(null);
  const optsRef = useRef(opts);
  optsRef.current = opts;
  const lobbyRef = useRef<LobbyPlayer[]>([]);
  lobbyRef.current = lobbyPlayers;
  const peerToPlayerIdRef = useRef<Map<string, string>>(new Map());
  const startedRef = useRef(false);

  const broadcastLobby = useCallback((code: string, players: LobbyPlayer[], started: boolean) => {
    const session = sessionRef.current;
    if (!session || session.getRole() !== 'host') return;
    session.broadcast((peerId) => ({
      type: 'LOBBY_UPDATE',
      roomCode: code,
      players,
      themeId: optsRef.current.activeThemeId,
      started,
      yourPeerId: peerId,
    }));
  }, []);

  const broadcastGameState = useCallback(
    (state: GameState, dice: [number, number], rollId: number, toast?: string | null) => {
      const session = sessionRef.current;
      if (!session || session.getRole() !== 'host') return;
      session.broadcast((peerId) => ({
        type: 'STATE_SYNC',
        gameState: state,
        themeId: optsRef.current.activeThemeId,
        yourPlayerId: peerToPlayerIdRef.current.get(peerId) ?? '',
        diceValues: dice,
        rollTriggerId: rollId,
        toast: toast ?? null,
      }));
    },
    []
  );

  // Lazily create P2P session manager and wire live callbacks
  const ensureSession = useCallback(() => {
    if (!sessionRef.current) {
      sessionRef.current = new P2PSessionManager();
    }
    sessionRef.current.setCallbacks({
      onStatus: (nextStatus, msg) => {
        setStatus(nextStatus);
        setStatusMessage(msg ?? '');
      },
      onClientMessage: (peerId, msg) => {
        if (msg.type === 'HELLO') {
          const existing = lobbyRef.current;
          if (existing.length >= 6) {
            sessionRef.current?.sendToGuest(peerId, { type: 'ERROR', message: 'Комната заполнена (макс. 6 игроков).' });
            return;
          }
          const playerId = `net_${peerId.slice(-6)}`;
          const nextColor = PLAYER_PALETTE[existing.length % PLAYER_PALETTE.length];
          peerToPlayerIdRef.current.set(peerId, playerId);
          const nextPlayer: LobbyPlayer = {
            id: playerId,
            peerId,
            name: msg.name.trim().slice(0, 16) || `Игрок ${existing.length + 1}`,
            tokenId: msg.tokenId,
            color: nextColor,
            isHost: false,
            isAI: false,
          };
          const updated = [...existing.filter((p) => p.peerId !== peerId), nextPlayer];
          lobbyRef.current = updated;
          setLobbyPlayers(updated);
          broadcastLobby(sessionRef.current?.getRoomCode() ?? '', updated, startedRef.current);
          optsRef.current.onToast(`${nextPlayer.name} присоединился к комнате`);
        } else if (msg.type === 'ACTION_REQUEST') {
          const gs = optsRef.current.gameState;
          const mappedId = peerToPlayerIdRef.current.get(peerId);
          if (!gs || !mappedId) return;
          if (!canPeerDispatchAction(gs, mappedId, msg.action)) {
            sessionRef.current?.sendToGuest(peerId, {
              type: 'ERROR',
              message: 'Сейчас не ваш ход или действие недоступно.',
            });
            return;
          }
          optsRef.current.onRemoteAction(msg.action);
        }
      },
      onHostMessage: (msg) => {
        if (msg.type === 'LOBBY_UPDATE') {
          setRoomCode(msg.roomCode);
          setLobbyPlayers(msg.players);
          const mine = msg.players.find((p) => p.peerId === msg.yourPeerId);
          if (mine) setMyPlayerId(mine.id);
        } else if (msg.type === 'STATE_SYNC') {
          if (msg.yourPlayerId) setMyPlayerId(msg.yourPlayerId);
          optsRef.current.onRemoteStateSync(
            msg.gameState,
            msg.diceValues,
            msg.rollTriggerId,
            msg.themeId,
            msg.toast
          );
        } else if (msg.type === 'ERROR') {
          optsRef.current.onToast(msg.message);
        }
      },
      onPeerDisconnected: (peerId) => {
        if (sessionRef.current?.getRole() === 'host') {
          const left = lobbyRef.current.find((p) => p.peerId === peerId);
          if (!startedRef.current) {
            const updated = lobbyRef.current.filter((p) => p.peerId !== peerId);
            lobbyRef.current = updated;
            setLobbyPlayers(updated);
            broadcastLobby(sessionRef.current.getRoomCode(), updated, false);
          }
          if (left) optsRef.current.onToast(`${left.name} отключился`);
        } else if (sessionRef.current?.getRole() === 'guest') {
          optsRef.current.onToast('Соединение с хостом потеряно');
        }
      },
    });
    return sessionRef.current;
  }, [broadcastLobby]);

  // Host automatically broadcasts new gameState snapshots to all connected friends
  useEffect(() => {
    if (role !== 'host' || !opts.gameState) return;
    startedRef.current = true;
    broadcastGameState(opts.gameState, opts.diceValues, opts.rollTriggerId);
  }, [role, opts.gameState, opts.diceValues, opts.rollTriggerId, broadcastGameState]);

  const createRoom = useCallback(async () => {
    const session = ensureSession();
    setRole('host');
    startedRef.current = false;
    peerToPlayerIdRef.current.clear();
    try {
      const code = await session.startHost(undefined, relayUrl);
      setRoomCode(code);
      const hostPlayer: LobbyPlayer = {
        id: 'host_p1',
        peerId: code,
        name: optsRef.current.playerName.trim().slice(0, 16) || 'Хост',
        tokenId: optsRef.current.tokenId,
        color: PLAYER_PALETTE[0],
        isHost: true,
        isAI: false,
      };
      setMyPlayerId(hostPlayer.id);
      setLobbyPlayers([hostPlayer]);
      lobbyRef.current = [hostPlayer];
      return code;
    } catch {
      setRole('offline');
      return null;
    }
  }, [ensureSession, relayUrl]);

  const joinRoom = useCallback(
    async (rawCode: string) => {
      const session = ensureSession();
      setRole('guest');
      startedRef.current = false;
      try {
        const code = await session.joinRoom(
          rawCode,
          optsRef.current.playerName.trim().slice(0, 16) || 'Игрок',
          optsRef.current.tokenId,
          relayUrl
        );
        setRoomCode(code);
        return code;
      } catch {
        setRole('offline');
        return null;
      }
    },
    [ensureSession, relayUrl]
  );

  const leaveRoom = useCallback(() => {
    sessionRef.current?.disconnect();
    setRole('offline');
    setStatus('idle');
    setStatusMessage('');
    setRoomCode('');
    setLobbyPlayers([]);
    setMyPlayerId(null);
    peerToPlayerIdRef.current.clear();
    startedRef.current = false;
  }, []);

  const startOnlineMatch = useCallback(() => {
    if (role !== 'host') return;
    const humans = lobbyRef.current;
    const configs: PlayerConfig[] = humans.map((p) => ({
      id: p.id,
      name: p.name,
      token: p.tokenId,
      color: p.color,
      isAI: false,
      aiDifficulty: 'normal',
    }));
    if (fillWithAI && configs.length < 2) {
      configs.push({
        id: 'ai_bot_1',
        name: 'Бот',
        token: 'crown',
        color: PLAYER_PALETTE[configs.length % PLAYER_PALETTE.length],
        isAI: true,
        aiDifficulty: 'normal',
      });
    }
    startedRef.current = true;
    broadcastLobby(roomCode, humans, true);
    optsRef.current.onStartMatchAsHost(configs);
  }, [role, fillWithAI, broadcastLobby, roomCode]);

  const sendActionAsGuest = useCallback((action: GameAction) => {
    const session = sessionRef.current;
    if (!session || session.getRole() !== 'guest') return false;
    return session.sendToHost({ type: 'ACTION_REQUEST', action });
  }, []);

  useEffect(() => {
    return () => {
      sessionRef.current?.disconnect();
    };
  }, []);

  return {
    role,
    status,
    statusMessage,
    roomCode,
    lobbyPlayers,
    myPlayerId,
    fillWithAI,
    setFillWithAI,
    relayUrl,
    setRelayUrl,
    pendingUrlRoom,
    createRoom,
    joinRoom,
    leaveRoom,
    startOnlineMatch,
    sendActionAsGuest,
  };
}
