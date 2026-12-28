import { useMemo, useState } from 'react';
import { Bot, Check, Lock, Palette, Play, Shuffle, Sparkles, User, X } from 'lucide-react';
import {
  AIDifficulty,
  GameMode,
  PLAYER_COLORS,
  PlayerConfig,
  TOKEN_DEFINITIONS,
  TokenCategory,
  TokenId,
} from '../core/types';
import { TokenPreview3D } from '../scene/TokenPreview3D';
import { LocalPlayerProfile } from '../storage/profileStore';
import { translateTokenLabel, useI18n } from '../i18n/i18n';

interface GameSetupModalProps {
  profile: LocalPlayerProfile;
  activeThemeName: string;
  onOpenThemes: () => void;
  onStart: (mode: GameMode, players: PlayerConfig[]) => void;
  onCancel: () => void;
}

const DEFAULT_NAMES = ['Alex', 'Jordan', 'Maya', 'Sam', 'Elena', 'Noah'];
const TOKEN_CATEGORIES: Array<'ALL' | TokenCategory> = [
  'ALL',
  'Vehicles',
  'Air & Space',
  'Characters',
  'Emblems',
];

export function GameSetupModal({
  profile,
  activeThemeName,
  onOpenThemes,
  onStart,
  onCancel,
}: GameSetupModalProps) {
  const { lang, t } = useI18n();
  const [mode, setMode] = useState<GameMode>('single');
  const [count, setCount] = useState(4);
  const [editingIdx, setEditingIdx] = useState(0);
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | TokenCategory>('ALL');

  const [players, setPlayers] = useState<PlayerConfig[]>(() => {
    const validToken = TOKEN_DEFINITIONS.some((t) => t.id === profile.preferredToken)
      ? profile.preferredToken
      : TOKEN_DEFINITIONS[0].id;
    const p1Color = profile.preferredColor || PLAYER_COLORS[0];
    const palette = [p1Color, ...PLAYER_COLORS.filter((c) => c !== p1Color)];
    const usedTokens = new Set<TokenId>([validToken]);

    return DEFAULT_NAMES.map((name, i) => {
      if (i === 0) {
        return {
          id: 'p1',
          name: profile.playerName || name,
          token: validToken,
          color: p1Color,
          isAI: false,
          aiDifficulty: 'normal' as AIDifficulty,
        };
      }
      const token =
        TOKEN_DEFINITIONS.find((t) => !usedTokens.has(t.id))?.id ??
        TOKEN_DEFINITIONS[i % TOKEN_DEFINITIONS.length].id;
      usedTokens.add(token);
      return {
        id: `p${i + 1}`,
        name,
        token,
        color: palette[i % palette.length],
        isAI: true,
        aiDifficulty: profile.preferredAiDifficulty,
      };
    });
  });

  const safeEditingIdx = Math.min(editingIdx, count - 1);
  const activeList = players.slice(0, count);
  const selectedPlayer = activeList[safeEditingIdx] ?? activeList[0];
  const selectedTokenDef =
    TOKEN_DEFINITIONS.find((t) => t.id === selectedPlayer.token) ?? TOKEN_DEFINITIONS[0];

  // Map tokens currently claimed by OTHER active players (0..count-1) to prevent duplicate picks
  const takenByMap = useMemo(() => {
    const map = new Map<TokenId, PlayerConfig>();
    activeList.forEach((p, idx) => {
      if (idx !== safeEditingIdx) {
        map.set(p.token, p);
      }
    });
    return map;
  }, [activeList, safeEditingIdx]);

  const filteredTokens = useMemo(
    () =>
      categoryFilter === 'ALL'
        ? TOKEN_DEFINITIONS
        : TOKEN_DEFINITIONS.filter((t) => t.category === categoryFilter),
    [categoryFilter]
  );

  const handleModeChange = (nextMode: GameMode) => {
    setMode(nextMode);
    setPlayers((prev) =>
      prev.map((p, i) => ({
        ...p,
        isAI: nextMode === 'single' ? i > 0 : false,
      }))
    );
  };

  const handleCountChange = (nextCount: number) => {
    setCount(nextCount);
    // Ensure newly included slots don't collide with an already-selected token
    setPlayers((prev) => {
      const used = new Set<TokenId>();
      return prev.map((p, idx) => {
        if (idx >= nextCount) return p;
        if (!used.has(p.token)) {
          used.add(p.token);
          return p;
        }
        const free = TOKEN_DEFINITIONS.find((t) => !used.has(t.id))?.id ?? p.token;
        used.add(free);
        return { ...p, token: free };
      });
    });
    if (editingIdx >= nextCount) setEditingIdx(nextCount - 1);
  };

  const updatePlayer = (idx: number, patch: Partial<PlayerConfig>) => {
    setPlayers((prev) => prev.map((p, i) => (i === idx ? { ...p, ...patch } : p)));
  };

  const handleSelectTokenForActive = (tokenId: TokenId) => {
    if (takenByMap.has(tokenId)) return; // Prevent duplicate selection among active players
    updatePlayer(safeEditingIdx, { token: tokenId });
  };

  const handleRandomizeToken = () => {
    const available = TOKEN_DEFINITIONS.filter(
      (t) => !takenByMap.has(t.id) && t.id !== selectedPlayer.token
    );
    if (available.length === 0) return;
    const pick = available[Math.floor(Math.random() * available.length)];
    const unusedColors = PLAYER_COLORS.filter(
      (c) => !activeList.some((p, i) => i !== safeEditingIdx && p.color.toLowerCase() === c.toLowerCase())
    );
    const nextColor =
      unusedColors.length > 0
        ? unusedColors[Math.floor(Math.random() * unusedColors.length)]
        : selectedPlayer.color;
    updatePlayer(safeEditingIdx, { token: pick.id, color: nextColor });
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-card setup-studio-modal">
        <div className="modal-header" style={{ marginBottom: 12 }}>
          <h2 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={20} color="#1F9D6B" /> {t('setupTitle')}
          </h2>
          <button className="btn btn-ghost icon-btn" onClick={onCancel} aria-label={t('close')}>
            <X size={18} />
          </button>
        </div>

        {/* Top Bar: Game Mode, Board Theme & Player Count */}
        <div className="setup-top-controls">
          <div className="setup-mode-pair">
            <button
              className={`btn btn-sm ${mode === 'single' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => handleModeChange('single')}
            >
              <Bot size={16} /> {t('singlePlayer')}
            </button>
            <button
              className={`btn btn-sm ${mode === 'hotseat' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => handleModeChange('hotseat')}
            >
              <User size={16} /> {t('localHotseat')}
            </button>
          </div>

          <div className="setup-count-bar">
            <span style={{ fontWeight: 800, fontSize: 13 }}>{t('playersLabel')}:</span>
            {[2, 3, 4, 5, 6].map((n) => (
              <button
                key={n}
                className={`btn btn-sm ${count === n ? 'btn-amber' : 'btn-secondary'}`}
                onClick={() => handleCountChange(n)}
              >
                {n}
              </button>
            ))}
          </div>

          <div className="setup-theme-pill">
            <span className="setup-theme-name">
              <Palette size={15} color="#1F9D6B" /> <strong>{activeThemeName}</strong>
            </span>
            <button className="btn btn-sm btn-secondary" onClick={onOpenThemes}>
              {t('boardThemes')}
            </button>
          </div>
        </div>

        {/* Two-Column Studio: Left = Player Roster, Right = 3D Token Showcase & Gallery */}
        <div className="setup-studio-grid">
          {/* LEFT: Players Roster */}
          <div className="setup-roster-col">
            <div className="setup-col-header">
              <span>{lang === 'ru' ? `Выберите игрока (${count})` : `Select a Player to Customize (${count})`}</span>
            </div>
            <div className="setup-roster-list">
              {activeList.map((p, idx) => {
                const isEditing = idx === safeEditingIdx;
                const tokDef = TOKEN_DEFINITIONS.find((t) => t.id === p.token) ?? TOKEN_DEFINITIONS[0];
                return (
                  <div
                    key={p.id}
                    className={`setup-player-row ${isEditing ? 'editing' : ''}`}
                    style={{
                      borderLeftColor: p.color,
                      borderColor: isEditing ? p.color : undefined,
                    }}
                    onClick={() => setEditingIdx(idx)}
                  >
                    <div className="setup-player-row-top">
                      <span className="player-dot" style={{ background: p.color }} />
                      <input
                        className="input setup-name-input"
                        value={p.name}
                        maxLength={16}
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingIdx(idx);
                        }}
                        onChange={(e) => updatePlayer(idx, { name: e.target.value })}
                        aria-label={`Player ${idx + 1} name`}
                      />
                      {mode === 'single' && idx > 0 ? (
                        <select
                          className="input setup-ai-select"
                          value={p.aiDifficulty ?? 'normal'}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) =>
                            updatePlayer(idx, { aiDifficulty: e.target.value as AIDifficulty })
                          }
                          aria-label={`Player ${idx + 1} AI difficulty`}
                        >
                          <option value="easy">{lang === 'ru' ? 'Лёгкий ИИ' : 'Easy AI'}</option>
                          <option value="normal">{lang === 'ru' ? 'Средний ИИ' : 'Normal AI'}</option>
                          <option value="strategic">{lang === 'ru' ? 'Умный ИИ' : 'Smart AI'}</option>
                        </select>
                      ) : (
                        <span className="badge">{p.isAI ? t('aiBadge') : t('human')}</span>
                      )}
                    </div>

                    <div className="setup-player-row-sub">
                      <span>
                        {lang === 'ru' ? 'Фишка:' : '3D Token:'}{' '}
                        <strong>{translateTokenLabel(tokDef.id, tokDef.label, lang)}</strong>
                      </span>
                      <span className={`setup-customize-chip ${isEditing ? 'active' : ''}`}>
                        {isEditing ? (
                          <>
                            <Check size={12} /> {lang === 'ru' ? 'Выбран' : 'Customizing'}
                          </>
                        ) : (
                          lang === 'ru' ? 'Настроить →' : 'Customize 3D →'
                        )}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* RIGHT: Live 360° 3D Token Preview, Color Swatches & 18-Token Gallery */}
          <div className="setup-showcase-col">
            <div className="setup-showcase-top">
              <TokenPreview3D
                tokenId={selectedPlayer.token}
                color={selectedPlayer.color}
                height={196}
              />

              <div className="setup-token-info">
                <div className="setup-token-info-head">
                  <div>
                    <span className="token-cat-badge">{selectedTokenDef.category}</span>
                    <h3 className="setup-token-title">{translateTokenLabel(selectedTokenDef.id, selectedTokenDef.label, lang)}</h3>
                  </div>
                  <button
                    className="btn btn-sm btn-secondary"
                    onClick={handleRandomizeToken}
                    title={lang === 'ru' ? 'Случайная фишка' : 'Pick a random available 3D token'}
                  >
                    <Shuffle size={14} /> {lang === 'ru' ? 'Случайная' : 'Surprise'}
                  </button>
                </div>
                <p className="setup-token-desc">{selectedTokenDef.tagline}</p>
                <div className="setup-token-material">
                  Material finish: <strong>{selectedTokenDef.material}</strong>
                </div>

                {/* Color Palette + Custom Picker */}
                <div className="setup-color-bar">
                  <span className="setup-color-label">{selectedPlayer.name}&apos;s Finish:</span>
                  <div className="setup-color-swatches">
                    {PLAYER_COLORS.map((c) => (
                      <button
                        key={c}
                        onClick={() => updatePlayer(safeEditingIdx, { color: c })}
                        aria-label={`Select color ${c}`}
                        className={`color-swatch-btn ${
                          selectedPlayer.color.toLowerCase() === c.toLowerCase() ? 'selected' : ''
                        }`}
                        style={{ background: c }}
                      />
                    ))}
                    <label className="custom-color-picker" title="Custom color">
                      <input
                        type="color"
                        value={selectedPlayer.color}
                        onChange={(e) => updatePlayer(safeEditingIdx, { color: e.target.value })}
                        aria-label="Custom token color"
                      />
                      <span>+</span>
                    </label>
                  </div>
                </div>
              </div>
            </div>

            {/* Category Filter Tabs */}
            <div className="token-cat-tabs" role="tablist">
              {TOKEN_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  role="tab"
                  aria-selected={categoryFilter === cat}
                  className={`token-cat-tab ${categoryFilter === cat ? 'active' : ''}`}
                  onClick={() => setCategoryFilter(cat)}
                >
                  {cat === 'ALL' ? `All Models (${TOKEN_DEFINITIONS.length})` : cat}
                </button>
              ))}
            </div>

            {/* 18-Token Sculpted 3D Gallery */}
            <div className="token-gallery-grid" role="listbox" aria-label="3D Player Tokens">
              {filteredTokens.map((tok) => {
                const isSelected = tok.id === selectedPlayer.token;
                const claimedBy = takenByMap.get(tok.id);
                return (
                  <button
                    key={tok.id}
                    role="option"
                    aria-selected={isSelected}
                    disabled={Boolean(claimedBy)}
                    className={`token-gallery-card ${isSelected ? 'selected' : ''} ${
                      claimedBy ? 'claimed' : ''
                    }`}
                    onClick={() => handleSelectTokenForActive(tok.id)}
                    style={
                      isSelected
                        ? { borderColor: selectedPlayer.color, boxShadow: `0 0 0 2px ${selectedPlayer.color}33` }
                        : undefined
                    }
                  >
                    <div className="token-gallery-card-top">
                      <span className="token-gallery-name">{translateTokenLabel(tok.id, tok.label, lang)}</span>
                      {isSelected && (
                        <span className="token-selected-pill" style={{ background: selectedPlayer.color }}>
                          <Check size={11} /> {lang === 'ru' ? 'Выбрана' : 'Selected'}
                        </span>
                      )}
                      {claimedBy && (
                        <span className="token-claimed-pill">
                          <Lock size={10} /> {claimedBy.name}
                        </span>
                      )}
                    </div>
                    <div className="token-gallery-mat">{tok.material}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="setup-footer">
          <div className="setup-footer-summary">
            {lang === 'ru'
              ? `Все ${count} 3D-фишки готовы к старту и сохраняются в локальном профиле.`
              : `All ${count} selected 3D tokens are confirmed and saved to your profile & match autosave.`}
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn btn-secondary" onClick={onCancel}>
              {t('cancel')}
            </button>
            <button className="btn btn-primary btn-lg" onClick={() => onStart(mode, activeList)}>
              <Play size={18} /> {t('startGame')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
