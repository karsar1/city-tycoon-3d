import { getCurrentPlayer } from '../core/rules';
import { GameAction, GameState, TokenId } from '../core/types';

export type NetworkRole = 'offline' | 'host' | 'guest';

export interface LobbyPlayer {
  id: string;
  peerId: string;
  name: string;
  tokenId: TokenId;
  color: string;
  isHost: boolean;
  isAI: boolean;
}

export type ClientToHostMessage =
  | { type: 'HELLO'; name: string; tokenId: TokenId }
  | { type: 'ACTION_REQUEST'; action: GameAction };

export type HostToClientMessage =
  | {
      type: 'LOBBY_UPDATE';
      roomCode: string;
      players: LobbyPlayer[];
      themeId: string;
      started: boolean;
      yourPeerId: string;
    }
  | {
      type: 'STATE_SYNC';
      gameState: GameState;
      themeId: string;
      yourPlayerId: string;
      diceValues: [number, number];
      rollTriggerId: number;
      toast?: string | null;
    }
  | { type: 'ERROR'; message: string };

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_PREFIX = 'CT3D-';
export const DEFAULT_RELAY_URL = 'ws://127.0.0.1:8787';

export const PLAYER_PALETTE = ['#2563EB', '#16A34A', '#EA580C', '#9333EA', '#DC2626', '#0D9488'];

export function generateRoomCode(length = 6): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    out += ROOM_CODE_ALPHABET[Math.floor(Math.random() * ROOM_CODE_ALPHABET.length)];
  }
  return `${ROOM_CODE_PREFIX}${out}`;
}

export function normalizeRoomCode(raw: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (!cleaned) return '';
  if (cleaned.startsWith(ROOM_CODE_PREFIX)) return cleaned;
  if (cleaned.startsWith('CT3D') && cleaned.length > 4 && cleaned[4] !== '-') {
    return `${ROOM_CODE_PREFIX}${cleaned.slice(4)}`;
  }
  return `${ROOM_CODE_PREFIX}${cleaned}`;
}

export function getRoomCodeFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('room');
  return raw ? normalizeRoomCode(raw) : null;
}

export function getRelayUrlFromUrl(): string {
  if (typeof window === 'undefined') return DEFAULT_RELAY_URL;
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('server');
  if (raw && raw.trim()) return raw.trim();
  const host = window.location.hostname;
  if (host && host !== '127.0.0.1' && host !== 'localhost') {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${host}:8787`;
  }
  return DEFAULT_RELAY_URL;
}

export function buildJoinUrl(roomCode: string, relayUrl?: string): string {
  if (typeof window === 'undefined') return roomCode;
  const url = new URL(window.location.href);
  url.searchParams.set('room', normalizeRoomCode(roomCode));
  if (relayUrl && relayUrl.trim()) {
    url.searchParams.set('server', relayUrl.trim());
  }
  return url.toString();
}

/**
 * Host-side permission check ensuring a remote peer only dispatches actions
 * they are legally allowed to perform for their assigned player seat.
 */
export function canPeerDispatchAction(
  state: GameState,
  peerPlayerId: string,
  action: GameAction
): boolean {
  if (!peerPlayerId) return false;
  const current = getCurrentPlayer(state);
  const isCurrent = current.id === peerPlayerId;

  switch (action.type) {
    case 'PLACE_BID':
    case 'PASS_AUCTION':
      return Boolean(state.auction && state.auction.eligiblePlayerIds[state.auction.currentBidderIndex] === peerPlayerId);
    case 'RESPOND_TRADE':
      return Boolean(state.pendingTrade && state.pendingTrade.toPlayerId === peerPlayerId);
    case 'PROPOSE_TRADE':
      return action.offer.fromPlayerId === peerPlayerId || isCurrent;
    case 'CANCEL_TRADE':
      return Boolean(state.pendingTrade && state.pendingTrade.fromPlayerId === peerPlayerId);
    case 'MORTGAGE_PROPERTY':
    case 'UNMORTGAGE_PROPERTY':
    case 'BUILD_PROPERTY':
    case 'SELL_BUILDING':
      return isCurrent;
    case 'SETTLE_DEBT':
    case 'DECLARE_BANKRUPTCY':
      return state.pendingDebt ? state.pendingDebt.debtorId === peerPlayerId : isCurrent;
    case 'ROLL_DICE':
    case 'BUY_PROPERTY':
    case 'START_AUCTION':
    case 'PAY_DETENTION_FINE':
    case 'USE_DETENTION_PASS':
    case 'ACKNOWLEDGE_CARD':
    case 'CONFIRM_HANDOFF':
    case 'END_TURN':
      return isCurrent;
    default:
      return isCurrent;
  }
}

export interface P2PSessionCallbacks {
  onStatus?: (status: 'idle' | 'connecting' | 'connected' | 'error', message?: string) => void;
  onClientMessage?: (peerId: string, msg: ClientToHostMessage) => void;
  onHostMessage?: (msg: HostToClientMessage) => void;
  onPeerDisconnected?: (peerId: string) => void;
}

/**
 * WebSocket relay session manager (no VPN, no external 0.peerjs.com dependency).
 * Works with `npm run server` locally, over LAN, or via any public wss:// tunnel.
 */
export class P2PSessionManager {
  private ws: WebSocket | null = null;
  private role: NetworkRole = 'offline';
  private roomCode = '';
  private peerId: string | null = null;
  private knownGuests = new Set<string>();
  private callbacks: P2PSessionCallbacks;

  constructor(callbacks: P2PSessionCallbacks = {}) {
    this.callbacks = callbacks;
  }

  getRole(): NetworkRole {
    return this.role;
  }

  getRoomCode(): string {
    return this.roomCode;
  }

  getPeerId(): string | null {
    return this.peerId;
  }

  setCallbacks(callbacks: P2PSessionCallbacks) {
    this.callbacks = callbacks;
  }

  private openSocket(relayUrl: string): Promise<WebSocket> {
    return new Promise((resolve, reject) => {
      let settled = false;
      let ws: WebSocket;
      try {
        ws = new WebSocket(relayUrl);
      } catch (err) {
        reject(err instanceof Error ? err : new Error(String(err)));
        return;
      }

      const timeout = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          try {
            ws.close();
          } catch {
            // ignore
          }
          reject(new Error(`Не удалось подключиться к серверу ${relayUrl}`));
        }
      }, 8_000);

      ws.onopen = () => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timeout);
          resolve(ws);
        }
      };

      ws.onerror = () => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timeout);
          reject(new Error(`Сервер недоступен (${relayUrl}). Запустите npm run server.`));
        }
      };
    });
  }

  private attachSocketHandlers(ws: WebSocket) {
    ws.onmessage = (event) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(event.data));
      } catch {
        return;
      }

      if (msg.type === 'FROM_GUEST' && typeof msg.peerId === 'string' && msg.payload) {
        this.knownGuests.add(msg.peerId);
        this.callbacks.onClientMessage?.(msg.peerId, msg.payload as ClientToHostMessage);
      } else if (msg.type === 'FROM_HOST' && msg.payload) {
        this.callbacks.onHostMessage?.(msg.payload as HostToClientMessage);
      } else if (msg.type === 'GUEST_DISCONNECTED' && typeof msg.peerId === 'string') {
        this.knownGuests.delete(msg.peerId);
        this.callbacks.onPeerDisconnected?.(msg.peerId);
      } else if (msg.type === 'HOST_DISCONNECTED') {
        this.callbacks.onStatus?.('idle', 'Хост закрыл комнату');
        this.callbacks.onPeerDisconnected?.(this.roomCode);
      } else if (msg.type === 'RELAY_ERROR' && typeof msg.message === 'string') {
        this.callbacks.onStatus?.('error', msg.message);
      }
    };

    ws.onclose = () => {
      if (this.ws === ws) {
        this.ws = null;
        if (this.role !== 'offline') {
          this.callbacks.onStatus?.('error', 'Соединение с сервером прервано.');
        }
      }
    };
  }

  async startHost(requestedCode?: string, relayUrl = DEFAULT_RELAY_URL): Promise<string> {
    this.disconnect();
    const code = requestedCode ? normalizeRoomCode(requestedCode) : generateRoomCode();
    this.role = 'host';
    this.roomCode = code;
    this.callbacks.onStatus?.('connecting', code);

    try {
      const ws = await this.openSocket(relayUrl);
      this.ws = ws;
      this.attachSocketHandlers(ws);

      return await new Promise<string>((resolve, reject) => {
        const prevOnMsg = ws.onmessage;
        ws.onmessage = (event) => {
          let msg: Record<string, unknown>;
          try {
            msg = JSON.parse(String(event.data));
          } catch {
            return;
          }
          if (msg.type === 'ROOM_CREATED' && typeof msg.roomCode === 'string') {
            this.roomCode = msg.roomCode;
            this.peerId = typeof msg.peerId === 'string' ? msg.peerId : null;
            ws.onmessage = prevOnMsg;
            this.callbacks.onStatus?.('connected', this.roomCode);
            resolve(this.roomCode);
            return;
          }
          if (msg.type === 'RELAY_ERROR' && typeof msg.message === 'string') {
            ws.onmessage = prevOnMsg;
            this.callbacks.onStatus?.('error', msg.message);
            reject(new Error(msg.message));
            return;
          }
          prevOnMsg?.call(ws, event);
        };
        ws.send(JSON.stringify({ type: 'CREATE_ROOM', roomCode: code }));
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.callbacks.onStatus?.('error', message);
      this.role = 'offline';
      throw err;
    }
  }

  async joinRoom(
    rawCode: string,
    name: string,
    tokenId: TokenId,
    relayUrl = DEFAULT_RELAY_URL
  ): Promise<string> {
    this.disconnect();
    const code = normalizeRoomCode(rawCode);
    if (!code) {
      throw new Error('Неверный код комнаты');
    }
    this.role = 'guest';
    this.roomCode = code;
    this.callbacks.onStatus?.('connecting', code);

    try {
      const ws = await this.openSocket(relayUrl);
      this.ws = ws;
      this.attachSocketHandlers(ws);

      return await new Promise<string>((resolve, reject) => {
        const prevOnMsg = ws.onmessage;
        ws.onmessage = (event) => {
          let msg: Record<string, unknown>;
          try {
            msg = JSON.parse(String(event.data));
          } catch {
            return;
          }
          if (msg.type === 'ROOM_JOINED' && typeof msg.roomCode === 'string') {
            this.roomCode = msg.roomCode;
            this.peerId = typeof msg.peerId === 'string' ? msg.peerId : null;
            ws.onmessage = prevOnMsg;
            this.callbacks.onStatus?.('connected', this.roomCode);
            this.sendToHost({ type: 'HELLO', name, tokenId });
            resolve(this.roomCode);
            return;
          }
          if (msg.type === 'RELAY_ERROR' && typeof msg.message === 'string') {
            ws.onmessage = prevOnMsg;
            this.callbacks.onStatus?.('error', msg.message);
            reject(new Error(msg.message));
            return;
          }
          prevOnMsg?.call(ws, event);
        };
        ws.send(JSON.stringify({ type: 'JOIN_ROOM', roomCode: code }));
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.callbacks.onStatus?.('error', message);
      this.role = 'offline';
      throw err;
    }
  }

  sendToHost(msg: ClientToHostMessage): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
    this.ws.send(JSON.stringify({ type: 'TO_HOST', payload: msg }));
    return true;
  }

  sendToGuest(peerId: string, msg: HostToClientMessage): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
    this.ws.send(JSON.stringify({ type: 'TO_GUEST', peerId, payload: msg }));
    return true;
  }

  broadcast(msgFactory: (peerId: string) => HostToClientMessage) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    const payloadByPeer: Record<string, HostToClientMessage> = {};
    for (const peerId of this.knownGuests) {
      payloadByPeer[peerId] = msgFactory(peerId);
    }
    this.ws.send(JSON.stringify({ type: 'BROADCAST', payloadByPeer }));
  }

  disconnect() {
    this.knownGuests.clear();
    if (this.ws) {
      const old = this.ws;
      this.ws = null;
      try {
        old.close();
      } catch {
        // ignore
      }
    }
    this.role = 'offline';
    this.roomCode = '';
    this.peerId = null;
  }
}
