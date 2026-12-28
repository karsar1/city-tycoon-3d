import { GameState } from '../core/types';
import { platformReadKey, platformRemoveKey, platformWriteKey } from '../platform/platformBridge';

export const SAVE_SCHEMA_VERSION = 1;
export const SAVE_SLOTS = ['autosave', 'slot1', 'slot2', 'slot3'] as const;
export type SaveSlotId = (typeof SAVE_SLOTS)[number];

export interface SaveEnvelopeV1 {
  schemaVersion: number;
  savedAt: string;
  slotId: SaveSlotId;
  label: string;
  turnNumber: number;
  playerCount: number;
  activePlayerName: string;
  themeName?: string;
  checksum: string;
  gameState: GameState;
}

export interface SaveMetadata {
  slotId: SaveSlotId;
  label: string;
  savedAt: string;
  turnNumber: number;
  playerCount: number;
  activePlayerName: string;
  themeName?: string;
}

function keyForSlot(slotId: SaveSlotId): string {
  return `citytycoon3d_save_${slotId}`;
}

export function computeChecksum(payload: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function serializeSaveEnvelope(slotId: SaveSlotId, label: string, gameState: GameState): string {
  const active = gameState.players[gameState.currentPlayerIndex];
  const serializedState = JSON.stringify(gameState);
  const envelope: SaveEnvelopeV1 = {
    schemaVersion: SAVE_SCHEMA_VERSION,
    savedAt: new Date().toISOString(),
    slotId,
    label,
    turnNumber: gameState.turnNumber,
    playerCount: gameState.players.length,
    activePlayerName: active?.name ?? 'Player',
    themeName: gameState.themeName ?? 'Harborview Metropolis',
    checksum: computeChecksum(serializedState),
    gameState,
  };
  return JSON.stringify(envelope);
}

export function parseAndValidateSave(raw: string): { ok: true; envelope: SaveEnvelopeV1 } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'string') {
    return { ok: false, error: 'Empty save data.' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'Save file is not valid JSON.' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Invalid save structure.' };
  }
  const env = parsed as Partial<SaveEnvelopeV1>;
  if (env.schemaVersion !== SAVE_SCHEMA_VERSION) {
    return { ok: false, error: `Unsupported save version (${String(env.schemaVersion)}).` };
  }
  if (!env.gameState || typeof env.gameState !== 'object') {
    return { ok: false, error: 'Missing game state payload.' };
  }

  const gs = env.gameState as Partial<GameState>;
  if (
    !Array.isArray(gs.players) ||
    gs.players.length < 2 ||
    gs.players.length > 6 ||
    !gs.properties ||
    typeof gs.properties !== 'object' ||
    typeof gs.currentPlayerIndex !== 'number' ||
    typeof gs.turnNumber !== 'number'
  ) {
    return { ok: false, error: 'Game state failed structural integrity checks.' };
  }

  const recomputed = computeChecksum(JSON.stringify(env.gameState));
  if (env.checksum !== recomputed) {
    return { ok: false, error: 'Save file checksum mismatch (data may be corrupted).' };
  }

  return { ok: true, envelope: env as SaveEnvelopeV1 };
}

export async function saveGameToSlot(slotId: SaveSlotId, gameState: GameState, customLabel?: string): Promise<SaveMetadata> {
  const label = customLabel ?? (slotId === 'autosave' ? 'Autosave' : `Save Slot ${slotId.replace('slot', '')}`);
  const payload = serializeSaveEnvelope(slotId, label, gameState);
  await platformWriteKey(keyForSlot(slotId), payload);
  const active = gameState.players[gameState.currentPlayerIndex];
  return {
    slotId,
    label,
    savedAt: new Date().toISOString(),
    turnNumber: gameState.turnNumber,
    playerCount: gameState.players.length,
    activePlayerName: active?.name ?? 'Player',
    themeName: gameState.themeName ?? 'Harborview Metropolis',
  };
}

export async function loadGameFromSlot(
  slotId: SaveSlotId
): Promise<{ ok: true; envelope: SaveEnvelopeV1 } | { ok: false; error: string }> {
  const raw = await platformReadKey(keyForSlot(slotId));
  if (!raw) return { ok: false, error: 'No save found in this slot.' };
  return parseAndValidateSave(raw);
}

export async function deleteSaveSlot(slotId: SaveSlotId): Promise<void> {
  await platformRemoveKey(keyForSlot(slotId));
}

export async function listSaveSlots(): Promise<Record<SaveSlotId, SaveMetadata | null>> {
  const out = {} as Record<SaveSlotId, SaveMetadata | null>;
  for (const slotId of SAVE_SLOTS) {
    const raw = await platformReadKey(keyForSlot(slotId));
    if (!raw) {
      out[slotId] = null;
      continue;
    }
    const parsed = parseAndValidateSave(raw);
    if (!parsed.ok) {
      out[slotId] = null;
      continue;
    }
    out[slotId] = {
      slotId,
      label: parsed.envelope.label,
      savedAt: parsed.envelope.savedAt,
      turnNumber: parsed.envelope.turnNumber,
      playerCount: parsed.envelope.playerCount,
      activePlayerName: parsed.envelope.activePlayerName,
      themeName: parsed.envelope.themeName ?? parsed.envelope.gameState.themeName,
    };
  }
  return out;
}

export function exportSaveAsJsonFile(gameState: GameState, label = 'City Tycoon 3D Backup'): void {
  const payload = serializeSaveEnvelope('slot1', label, gameState);
  const blob = new Blob([payload], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `city-tycoon-3d-turn-${gameState.turnNumber}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
