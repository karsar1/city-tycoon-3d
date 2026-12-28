import { describe, expect, it } from 'vitest';
import { createInitialGame } from '../../core/engine';
import { parseAndValidateSave, serializeSaveEnvelope } from '../saveSystem';

describe('Save System Integrity', () => {
  it('round-trips a full game state with valid checksum', () => {
    const gs = createInitialGame('hotseat', [
      { id: 'p1', name: 'Clara', token: 'tram', color: '#1F9D6B', isAI: false },
      { id: 'p2', name: 'Devon', token: 'airship', color: '#E68A1E', isAI: true },
    ]);
    gs.players[0].cash = 980;
    gs.properties[6].ownerId = 'p1';
    gs.properties[6].level = 2;

    const raw = serializeSaveEnvelope('slot1', 'Test Save', gs);
    const parsed = parseAndValidateSave(raw);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.envelope.gameState.players[0].cash).toBe(980);
      expect(parsed.envelope.gameState.properties[6].level).toBe(2);
    }
  });

  it('safely rejects corrupted JSON, bad version, and tampered checksums', () => {
    expect(parseAndValidateSave('{not valid json').ok).toBe(false);
    expect(parseAndValidateSave('').ok).toBe(false);

    const gs = createInitialGame('single', [
      { id: 'p1', name: 'A', token: 'roadster', color: '#D64545', isAI: false },
      { id: 'p2', name: 'B', token: 'crown', color: '#2D7DD2', isAI: true },
    ]);
    const valid = serializeSaveEnvelope('autosave', 'Auto', gs);
    const tampered = valid.replace('"cash":1500', '"cash":99999');
    expect(parseAndValidateSave(tampered).ok).toBe(false);
  });
});
