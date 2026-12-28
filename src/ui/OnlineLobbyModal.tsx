import { useState } from 'react';
import { Check, Copy, Link2, LogOut, Play, Users, Wifi, X } from 'lucide-react';
import { LobbyPlayer, NetworkRole, buildJoinUrl } from '../multiplayer/p2pSession';
import { MultiplayerStatus } from '../multiplayer/useMultiplayer';

interface OnlineLobbyModalProps {
  role: NetworkRole;
  status: MultiplayerStatus;
  statusMessage: string;
  roomCode: string;
  lobbyPlayers: LobbyPlayer[];
  fillWithAI: boolean;
  relayUrl: string;
  initialJoinCode?: string | null;
  onSetFillWithAI: (val: boolean) => void;
  onSetRelayUrl: (val: string) => void;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onStartMatch: () => void;
  onLeaveRoom: () => void;
  onClose: () => void;
}

export function OnlineLobbyModal({
  role,
  status,
  statusMessage,
  roomCode,
  lobbyPlayers,
  fillWithAI,
  relayUrl,
  initialJoinCode,
  onSetFillWithAI,
  onSetRelayUrl,
  onCreateRoom,
  onJoinRoom,
  onStartMatch,
  onLeaveRoom,
  onClose,
}: OnlineLobbyModalProps) {
  const [joinInput, setJoinInput] = useState(initialJoinCode ?? '');
  const [copied, setCopied] = useState<null | 'code' | 'link'>(null);

  const copyText = (text: string, kind: 'code' | 'link') => {
    navigator.clipboard?.writeText(text).catch(() => {
      /* ignore */
    });
    setCopied(kind);
    window.setTimeout(() => setCopied(null), 1800);
  };

  const canStart = role === 'host' && (lobbyPlayers.length >= 2 || fillWithAI);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
            <Wifi size={20} /> Онлайн-игра (P2P)
          </h2>
          <button className="btn-icon" onClick={onClose} aria-label="Закрыть">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {role === 'offline' ? (
            <>
              <p style={{ margin: 0, fontSize: 13, opacity: 0.85 }}>
                Работает через встроенный WebSocket-сервер (без VPN и без <code>0.peerjs.com</code>). Создайте комнату
                и отправьте код или ссылку друзьям.
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <label style={{ fontSize: 12, fontWeight: 600, opacity: 0.75 }}>Адрес сервера</label>
                <input
                  className="input-field"
                  value={relayUrl}
                  onChange={(e) => onSetRelayUrl(e.target.value)}
                  placeholder="ws://127.0.0.1:8787"
                />
              </div>

              <button
                className="btn btn-primary btn-lg"
                onClick={onCreateRoom}
                disabled={status === 'connecting'}
                style={{ width: '100%' }}
              >
                <Users size={18} /> {status === 'connecting' ? 'Создание комнаты...' : 'Создать комнату'}
              </button>

              <div
                style={{
                  borderTop: '1px solid rgba(15, 23, 42, 0.12)',
                  paddingTop: 12,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <label style={{ fontSize: 13, fontWeight: 600 }}>Присоединиться по коду комнаты</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    className="input-field"
                    value={joinInput}
                    onChange={(e) => setJoinInput(e.target.value.toUpperCase())}
                    placeholder="CT3D-XXXXXX"
                    style={{ flex: 1 }}
                  />
                  <button
                    className="btn btn-amber"
                    onClick={() => onJoinRoom(joinInput)}
                    disabled={!joinInput.trim() || status === 'connecting'}
                  >
                    Войти
                  </button>
                </div>
              </div>

              {status === 'error' && statusMessage && (
                <div style={{ color: '#DC2626', fontSize: 12, fontWeight: 600 }}>Ошибка: {statusMessage}</div>
              )}
            </>
          ) : (
            <>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: 'rgba(15, 23, 42, 0.06)',
                }}
              >
                <div>
                  <div style={{ fontSize: 11, opacity: 0.7 }}>КОД КОМНАТЫ</div>
                  <div style={{ fontSize: 18, fontWeight: 800, letterSpacing: 1 }}>{roomCode || '...'}</div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    className="btn btn-secondary"
                    onClick={() => copyText(roomCode, 'code')}
                    title="Скопировать код"
                  >
                    {copied === 'code' ? <Check size={15} /> : <Copy size={15} />} Код
                  </button>
                  <button
                    className="btn btn-secondary"
                    onClick={() => copyText(buildJoinUrl(roomCode, relayUrl), 'link')}
                    title="Скопировать ссылку-приглашение"
                  >
                    {copied === 'link' ? <Check size={15} /> : <Link2 size={15} />} Ссылка
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ fontSize: 12, fontWeight: 700, opacity: 0.8 }}>
                  Игроки в лобби ({lobbyPlayers.length}/6)
                </div>
                {lobbyPlayers.map((p) => (
                  <div
                    key={p.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 10px',
                      borderRadius: 8,
                      border: '1px solid rgba(15, 23, 42, 0.1)',
                    }}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
                      <span
                        style={{
                          width: 10,
                          height: 10,
                          borderRadius: '50%',
                          background: p.color,
                          display: 'inline-block',
                        }}
                      />
                      {p.name}
                    </span>
                    <span style={{ fontSize: 11, opacity: 0.65 }}>{p.isHost ? 'Хост' : 'Друг'}</span>
                  </div>
                ))}
              </div>

              {role === 'host' && lobbyPlayers.length < 2 && (
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                  <input
                    type="checkbox"
                    checked={fillWithAI}
                    onChange={(e) => onSetFillWithAI(e.target.checked)}
                  />
                  Добавить ИИ-соперника для теста, если вы пока один
                </label>
              )}

              {role === 'guest' && (
                <div style={{ fontSize: 13, opacity: 0.75, textAlign: 'center' }}>
                  Ожидание запуска игры хостом...
                </div>
              )}

              <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                {role === 'host' && (
                  <button className="btn btn-primary btn-lg" style={{ flex: 1 }} onClick={onStartMatch} disabled={!canStart}>
                    <Play size={16} /> Начать матч
                  </button>
                )}
                <button className="btn btn-secondary" onClick={onLeaveRoom}>
                  <LogOut size={15} /> Выйти
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
