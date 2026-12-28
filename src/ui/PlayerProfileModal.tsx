import { useState } from 'react';
import { ArrowLeftRight, Palette, Save, Trophy, UserRound, X } from 'lucide-react';
import { AIDifficulty, PLAYER_COLORS, TOKEN_DEFINITIONS, TokenId } from '../core/types';
import { BoardThemeDefinition } from '../core/boardGenerator';
import { TokenPreview3D } from '../scene/TokenPreview3D';
import { LocalPlayerProfile } from '../storage/profileStore';

interface PlayerProfileModalProps {
  profile: LocalPlayerProfile;
  activeTheme: BoardThemeDefinition;
  onUpdateProfile: (
    patch: Partial<Pick<LocalPlayerProfile, 'playerName' | 'preferredToken' | 'preferredColor' | 'preferredAiDifficulty'>>
  ) => void;
  onApplyTheme: (theme: BoardThemeDefinition) => boolean;
  onOpenThemes: () => void;
  onClose: () => void;
}

const DIFFICULTY_OPTIONS: Array<{ id: AIDifficulty; label: string }> = [
  { id: 'easy', label: 'Easy' },
  { id: 'normal', label: 'Normal' },
  { id: 'strategic', label: 'Strategic' },
];

function formatMatchDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function PlayerProfileModal({
  profile,
  activeTheme,
  onUpdateProfile,
  onApplyTheme,
  onOpenThemes,
  onClose,
}: PlayerProfileModalProps) {
  const [name, setName] = useState(profile.playerName);
  const stats = profile.stats;
  const winRate = stats.gamesPlayed > 0 ? Math.round((stats.gamesWon / stats.gamesPlayed) * 100) : 0;

  const commitName = () => {
    const trimmed = name.trim().slice(0, 16);
    if (trimmed && trimmed !== profile.playerName) {
      onUpdateProfile({ playerName: trimmed });
    } else if (!trimmed) {
      setName(profile.playerName);
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-card" style={{ maxWidth: 820 }}>
        <div className="modal-header">
          <h2 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <UserRound size={20} color="#1F9D6B" /> Local Player Profile
          </h2>
          <button className="btn btn-ghost icon-btn" onClick={onClose} aria-label="Close profile">
            <X size={18} />
          </button>
        </div>

        <div className="profile-grid">
          <div>
            <div className="profile-section-title">Identity</div>
            <label className="profile-label" htmlFor="profile-name">Player name</label>
            <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
              <input
                id="profile-name"
                className="input"
                value={name}
                maxLength={16}
                onChange={(e) => setName(e.target.value)}
                onBlur={commitName}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitName();
                }}
              />
              <button className="btn btn-sm btn-primary" onClick={commitName} title="Save name">
                <Save size={14} />
              </button>
            </div>

            <div className="profile-label">Preferred 3D token ({TOKEN_DEFINITIONS.length} models)</div>
            <div style={{ marginBottom: 10 }}>
              <TokenPreview3D
                tokenId={profile.preferredToken}
                color={profile.preferredColor}
                height={156}
              />
            </div>
            <div className="profile-token-grid" style={{ maxHeight: 170, overflowY: 'auto', paddingRight: 4 }}>
              {TOKEN_DEFINITIONS.map((t) => (
                <button
                  key={t.id}
                  className={`profile-token ${profile.preferredToken === t.id ? 'active' : ''}`}
                  onClick={() => onUpdateProfile({ preferredToken: t.id as TokenId })}
                  title={`${t.tagline} (${t.material})`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="profile-label">Preferred color</div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
              {PLAYER_COLORS.map((c) => (
                <button
                  key={c}
                  aria-label={`Select color ${c}`}
                  onClick={() => onUpdateProfile({ preferredColor: c })}
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: '50%',
                    background: c,
                    border: profile.preferredColor === c ? '3px solid #1E293B' : '2px solid #FAF7F0',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
                    cursor: 'pointer',
                  }}
                />
              ))}
            </div>

            <div className="profile-label">Preferred AI difficulty</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
              {DIFFICULTY_OPTIONS.map((d) => (
                <button
                  key={d.id}
                  className={`btn btn-sm ${profile.preferredAiDifficulty === d.id ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => onUpdateProfile({ preferredAiDifficulty: d.id })}
                >
                  {d.label}
                </button>
              ))}
            </div>

            <div className="profile-section-title" style={{ marginTop: 16 }}>
              <Palette size={15} color="#1F9D6B" /> Board Theme
            </div>
            <div className="profile-theme-box">
              <div>
                <div style={{ fontWeight: 800 }}>{activeTheme.name}</div>
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{activeTheme.regionFocus}</div>
              </div>
              <button className="btn btn-sm btn-secondary" onClick={onOpenThemes}>
                Themes &amp; Catalog
              </button>
            </div>
            {profile.savedCustomBoards.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginTop: 8 }}>
                <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-muted)' }}>Saved custom boards</div>
                {profile.savedCustomBoards.map((b) => (
                  <button
                    key={b.id}
                    className={`btn btn-sm ${b.id === activeTheme.id ? 'btn-amber' : 'btn-secondary'}`}
                    style={{ justifyContent: 'space-between' }}
                    onClick={() => onApplyTheme(b)}
                  >
                    <span>{b.name}</span>
                    <span style={{ fontSize: 11, opacity: 0.8 }}>{b.id === activeTheme.id ? 'Active' : 'Apply'}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <div className="profile-section-title">
              <Trophy size={15} color="#E68A1E" /> Local Match Statistics
            </div>
            <div className="profile-stats-grid">
              <div className="profile-stat">
                <strong>{stats.gamesPlayed}</strong>
                <span>Games played</span>
              </div>
              <div className="profile-stat">
                <strong>{stats.gamesWon}</strong>
                <span>Wins</span>
              </div>
              <div className="profile-stat">
                <strong>{winRate}%</strong>
                <span>Win rate</span>
              </div>
              <div className="profile-stat">
                <strong>${stats.highestNetWorth}</strong>
                <span>Best net worth</span>
              </div>
            </div>

            <div className="profile-label" style={{ marginTop: 12 }}>Recent matches</div>
            <div className="profile-recent">
              {stats.recentMatches.length === 0 && (
                <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                  No completed matches yet. Finish a game and your result will appear here.
                </div>
              )}
              {stats.recentMatches.map((m) => (
                <div key={m.id} className="profile-match-row">
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 800, fontSize: 13 }}>
                      {m.playerWon ? 'Victory' : `${m.winnerName} won`}{' '}
                      <span style={{ fontWeight: 600, color: 'var(--text-muted)' }}>· {m.themeName}</span>
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      {formatMatchDate(m.playedAt)} · {m.turns} turns · Net worth ${m.netWorth}
                    </div>
                  </div>
                  <span className={`badge ${m.playerWon ? 'badge-gold' : ''}`}>{m.playerWon ? 'WIN' : 'PLAYED'}</span>
                </div>
              ))}
            </div>

            <div className="profile-note">
              <ArrowLeftRight size={13} /> Profile data, saved boards, rules and statistics are stored only on this device — no online account or cloud service is used.
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 14 }}>
          <button className="btn btn-primary" onClick={onClose}>Done</button>
        </div>
      </div>
    </div>
  );
}
