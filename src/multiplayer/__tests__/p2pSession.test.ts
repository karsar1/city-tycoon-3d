import { describe, expect, it } from 'vitest';
import { createInitialGame } from '../../core/engine';
import {
  ROOM_CODE_PREFIX,
  canPeerDispatchAction,
  generateRoomCode,
  normalizeRoomCode,
} from '../p2pSession';

describe('p2pSession helpers', () => {
  it('generates readable room codes with CT3D- prefix', () => {
    const code = generateRoomCode();
    expect(code.startsWith(ROOM_CODE_PREFIX)).toBe(true);
    expect(code.length).toBe(ROOM_CODE_PREFIX.length + 6);
  });

  it('normalizes room codes entered with or without prefix/spaces', () => {
    expect(normalizeRoomCode('abc234')).toBe('CT3D-ABC234');
    expect(normalizeRoomCode('  ct3d-xyz789 ')).toBe('CT3D-XYZ789');
    expect(normalizeRoomCode('ct3dxyz789')).toBe('CT3D-XYZ789');
    expect(normalizeRoomCode('')).toBe('');
  });

  it('enforces host-side turn permissions for remote peers', () => {
    const gs = createInitialGame('hotseat', [
      { id: 'host_p1', name: 'Host', token: 'roadster', color: '#2563EB', isAI: false, aiDifficulty: 'normal' },
      { id: 'net_guest1', name: 'Guest', token: 'crown', color: '#16A34A', isAI: false, aiDifficulty: 'normal' },
    ]);

    expect(canPeerDispatchAction(gs, 'host_p1', { type: 'ROLL_DICE' })).toBe(true);
    expect(canPeerDispatchAction(gs, 'net_guest1', { type: 'ROLL_DICE' })).toBe(false);
    expect(canPeerDispatchAction(gs, 'net_guest1', { type: 'END_TURN' })).toBe(false);
    expect(canPeerDispatchAction(gs, '', { type: 'ROLL_DICE' })).toBe(false);
  });
});
