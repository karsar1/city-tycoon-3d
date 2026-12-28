import { BoardThemeDefinition } from '../core/boardGenerator';
import { AIDifficulty, PLAYER_COLORS, TOKEN_DEFINITIONS, TokenId } from '../core/types';
import { platformReadKey, platformWriteKey } from '../platform/platformBridge';

export interface RecentMatchRecord {
  id: string;
  playedAt: string;
  themeName: string;
  winnerName: string;
  playerWon: boolean;
  turns: number;
  netWorth: number;
}

export interface LocalProfileStats {
  gamesPlayed: number;
  gamesWon: number;
  highestNetWorth: number;
  recentMatches: RecentMatchRecord[];
}

export interface LocalPlayerProfile {
  version: 1;
  playerName: string;
  preferredToken: TokenId;
  preferredColor: string;
  preferredAiDifficulty: AIDifficulty;
  activeThemeId: string;
  savedCustomBoards: BoardThemeDefinition[];
  stats: LocalProfileStats;
}

const PROFILE_KEY = 'citytycoon3d_profile_v1';

export function createDefaultPlayerProfile(): LocalPlayerProfile {
  return {
    version: 1,
    playerName: 'Alex',
    preferredToken: 'roadster',
    preferredColor: PLAYER_COLORS[0],
    preferredAiDifficulty: 'normal',
    activeThemeId: 'global-titans',
    savedCustomBoards: [],
    stats: {
      gamesPlayed: 0,
      gamesWon: 0,
      highestNetWorth: 1500,
      recentMatches: [],
    },
  };
}

export const DEFAULT_PLAYER_PROFILE: LocalPlayerProfile = createDefaultPlayerProfile();

function isTokenId(value: unknown): value is TokenId {
  return TOKEN_DEFINITIONS.some((t) => t.id === value);
}

function isDifficulty(value: unknown): value is AIDifficulty {
  return value === 'easy' || value === 'normal' || value === 'strategic';
}

function sanitizeCustomBoards(value: unknown): BoardThemeDefinition[] {
  if (!Array.isArray(value)) return [];
  const out: BoardThemeDefinition[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== 'object') continue;
    const b = raw as Partial<BoardThemeDefinition>;
    if (typeof b.id !== 'string' || typeof b.name !== 'string' || !Array.isArray(b.streetCompanyIds)) continue;
    out.push({
      id: b.id,
      name: b.name.slice(0, 40) || 'Custom Board',
      subtitle: typeof b.subtitle === 'string' ? b.subtitle : 'Custom company board',
      regionFocus: typeof b.regionFocus === 'string' ? b.regionFocus : 'Custom',
      isClassic: false,
      isCustom: true,
      streetCompanyIds: b.streetCompanyIds.filter((x): x is string => typeof x === 'string'),
      transitCompanyIds: Array.isArray(b.transitCompanyIds)
        ? b.transitCompanyIds.filter((x): x is string => typeof x === 'string')
        : undefined,
      utilityCompanyIds: Array.isArray(b.utilityCompanyIds)
        ? b.utilityCompanyIds.filter((x): x is string => typeof x === 'string')
        : undefined,
    });
  }
  return out;
}

export async function loadPlayerProfile(): Promise<LocalPlayerProfile> {
  const fallback = createDefaultPlayerProfile();
  try {
    const raw = await platformReadKey(PROFILE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<LocalPlayerProfile>;
    return {
      version: 1,
      playerName:
        typeof parsed.playerName === 'string' && parsed.playerName.trim()
          ? parsed.playerName.trim().slice(0, 16)
          : fallback.playerName,
      preferredToken: isTokenId(parsed.preferredToken) ? parsed.preferredToken : fallback.preferredToken,
      preferredColor:
        typeof parsed.preferredColor === 'string' && parsed.preferredColor ? parsed.preferredColor : fallback.preferredColor,
      preferredAiDifficulty: isDifficulty(parsed.preferredAiDifficulty)
        ? parsed.preferredAiDifficulty
        : fallback.preferredAiDifficulty,
      activeThemeId: typeof parsed.activeThemeId === 'string' ? parsed.activeThemeId : fallback.activeThemeId,
      savedCustomBoards: sanitizeCustomBoards(parsed.savedCustomBoards),
      stats: {
        gamesPlayed: typeof parsed.stats?.gamesPlayed === 'number' ? parsed.stats.gamesPlayed : 0,
        gamesWon: typeof parsed.stats?.gamesWon === 'number' ? parsed.stats.gamesWon : 0,
        highestNetWorth:
          typeof parsed.stats?.highestNetWorth === 'number' ? parsed.stats.highestNetWorth : fallback.stats.highestNetWorth,
        recentMatches: Array.isArray(parsed.stats?.recentMatches)
          ? parsed.stats!.recentMatches.slice(0, 10)
          : [],
      },
    };
  } catch {
    return fallback;
  }
}

export async function savePlayerProfile(profile: LocalPlayerProfile): Promise<void> {
  await platformWriteKey(PROFILE_KEY, JSON.stringify(profile));
}

/** Pure helper: returns a new profile with one completed match folded into local statistics. */
export function withRecordedMatch(profile: LocalPlayerProfile, record: RecentMatchRecord): LocalPlayerProfile {
  return {
    ...profile,
    stats: {
      gamesPlayed: profile.stats.gamesPlayed + 1,
      gamesWon: profile.stats.gamesWon + (record.playerWon ? 1 : 0),
      highestNetWorth: Math.max(profile.stats.highestNetWorth, record.netWorth),
      recentMatches: [record, ...profile.stats.recentMatches].slice(0, 10),
    },
  };
}
