import { describe, expect, it } from 'vitest';
import { computeNextAIAction } from '../ai';
import { BOARD_SPACES, DETENTION_INDEX, START_SALARY } from '../boardData';
import { applyGameAction, createInitialGame } from '../engine';
import { calculateRent, canBuildOnProperty, canMortgageProperty, canSellBuilding, getUnmortgageCost } from '../rules';
import { PlayerConfig } from '../types';

function makeRngSequence(values: number[]): () => number {
  let i = 0;
  return () => values[i++ % values.length];
}

function makeSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

const twoHumans: PlayerConfig[] = [
  { id: 'p1', name: 'Alice', token: 'roadster', color: '#D64545', isAI: false },
  { id: 'p2', name: 'Bob', token: 'yacht', color: '#2D7DD2', isAI: false },
];

describe('City Tycoon 3D — Core Rules Engine', () => {
  it('initializes 40 spaces and gives each player $1500 at Start', () => {
    const state = createInitialGame('hotseat', twoHumans);
    expect(BOARD_SPACES).toHaveLength(40);
    expect(state.players).toHaveLength(2);
    expect(state.players[0].cash).toBe(1500);
    expect(state.players[1].position).toBe(0);
    expect(state.phase).toBe('PRE_ROLL');
  });

  it('allows rolling, buying unowned property, and paying rent with monopoly bonus', () => {
    // Roll 1 + 2 = 3 (Cobbled Quay, price 60) -> deterministic rng: 0 -> 1, 0.2 -> 2
    let state = createInitialGame('hotseat', twoHumans);
    let res = applyGameAction(state, { type: 'ROLL_DICE' }, makeRngSequence([0.0, 0.2]));
    state = res.state;
    expect(state.players[0].position).toBe(3);
    expect(state.phase).toBe('BUY_OR_AUCTION');

    res = applyGameAction(state, { type: 'BUY_PROPERTY' });
    state = res.state;
    expect(state.properties[3].ownerId).toBe('p1');
    expect(state.players[0].cash).toBe(1440);
    expect(state.phase).toBe('POST_ROLL');

    // End turn -> Bob rolls 1 + 2 = 3 -> enters manual payment (DEBT_RESOLUTION) instead of auto-charging
    state = applyGameAction(state, { type: 'END_TURN' }).state;
    res = applyGameAction(state, { type: 'ROLL_DICE' }, makeRngSequence([0.0, 0.2]));
    state = res.state;
    expect(state.phase).toBe('DEBT_RESOLUTION');
    expect(state.pendingDebt?.amount).toBe(4);
    expect(state.players[1].cash).toBe(1500);
    // Bob manually settles the payment
    res = applyGameAction(state, { type: 'SETTLE_DEBT' });
    state = res.state;
    expect(state.players[1].cash).toBe(1496);
    expect(state.players[0].cash).toBe(1444);

    // Give Alice monopoly of Harbor district (1 & 3) -> rent doubles to $8
    state.properties[1].ownerId = 'p1';
    expect(calculateRent(state, 3, 5)).toBe(8);
  });

  it('enforces even-building and even-selling rules across a district', () => {
    let state = createInitialGame('hotseat', twoHumans);
    state.properties[1].ownerId = 'p1';
    state.properties[3].ownerId = 'p1';

    expect(canBuildOnProperty(state, 'p1', 1).ok).toBe(true);
    state = applyGameAction(state, { type: 'BUILD_PROPERTY', spaceIndex: 1 }).state;
    expect(state.properties[1].level).toBe(1);
    // Cannot build 2nd house on 1 before 3 has 1
    expect(canBuildOnProperty(state, 'p1', 1).ok).toBe(false);
    expect(canBuildOnProperty(state, 'p1', 3).ok).toBe(true);

    // Cannot mortgage while district has buildings
    expect(canMortgageProperty(state, 'p1', 3).ok).toBe(false);

    state = applyGameAction(state, { type: 'BUILD_PROPERTY', spaceIndex: 3 }).state;
    expect(canBuildOnProperty(state, 'p1', 1).ok).toBe(true);

    // Build up 1 to level 2, then must sell 1 before 3
    state = applyGameAction(state, { type: 'BUILD_PROPERTY', spaceIndex: 1 }).state;
    expect(canSellBuilding(state, 'p1', 3).ok).toBe(false);
    expect(canSellBuilding(state, 'p1', 1).ok).toBe(true);
  });

  it('awards $200 when passing Start Avenue', () => {
    let state = createInitialGame('hotseat', twoHumans);
    state.players[0].position = 38;
    // Roll 2 + 2 = 4 -> wraps to space 2
    const res = applyGameAction(state, { type: 'ROLL_DICE' }, makeRngSequence([0.2, 0.2]));
    state = res.state;
    expect(state.players[0].position).toBe(2);
    expect(state.players[0].cash).toBe(1500 + START_SALARY);
    expect(res.events.some((e) => e.type === 'PASSED_START')).toBe(true);
  });

  it('tracks consecutive doubles per player and immediately sends them to Jail on the 3rd consecutive double without extra roll', () => {
    let state = createInitialGame('hotseat', twoHumans);
    state.players[0].position = 36; // close to Start to verify 3rd double does NOT move or grant Start salary
    const doubles = makeRngSequence([0.0, 0.0]); // always 1+1 = 2 (doubles)

    // 1st double: moves 36 -> 38 (Luxury Tax), doublesCount = 1, consecutiveDoubles = 1, canRollAgain = true
    let res = applyGameAction(state, { type: 'ROLL_DICE' }, doubles);
    state = res.state;
    expect(state.players[0].position).toBe(38);
    expect(state.doublesCount).toBe(1);
    expect(state.players[0].consecutiveDoubles).toBe(1);
    expect(state.canRollAgain).toBe(true);
    // Settle tax debt manually to return to POST_ROLL
    state = applyGameAction(state, { type: 'SETTLE_DEBT' }).state;
    expect(state.phase).toBe('POST_ROLL');

    // 2nd double: moves 38 -> 0 (Start Avenue), doublesCount = 2, consecutiveDoubles = 2, canRollAgain = true
    res = applyGameAction(state, { type: 'ROLL_DICE' }, doubles);
    state = res.state;
    expect(state.players[0].position).toBe(0);
    expect(state.doublesCount).toBe(2);
    expect(state.players[0].consecutiveDoubles).toBe(2);
    expect(state.canRollAgain).toBe(true);
    const cashBeforeThirdDouble = state.players[0].cash;

    // 3rd consecutive double: immediately sent to Detention Plaza (10), NO extra roll, counters reset to 0, NO normal move
    res = applyGameAction(state, { type: 'ROLL_DICE' }, doubles);
    state = res.state;
    expect(state.players[0].inDetention).toBe(true);
    expect(state.players[0].position).toBe(DETENTION_INDEX);
    expect(state.players[0].cash).toBe(cashBeforeThirdDouble);
    expect(state.canRollAgain).toBe(false);
    expect(state.doublesCount).toBe(0);
    expect(state.players[0].consecutiveDoubles).toBe(0);
    expect(state.phase).toBe('POST_ROLL');
    expect(res.events.some((e) => e.type === 'TOKEN_MOVED')).toBe(false);
    expect(res.events.some((e) => e.type === 'ENTERED_DETENTION' && e.reason === '3 doubles in a row')).toBe(true);

    // Must reject another roll after the 3rd consecutive double
    const blockedRoll = applyGameAction(state, { type: 'ROLL_DICE' }, doubles);
    expect(blockedRoll.error).toBeTruthy();

    // Ending turn advances cleanly to Bob with zero leftover doubles
    state = applyGameAction(state, { type: 'END_TURN' }).state;
    expect(state.currentPlayerIndex).toBe(1);
    expect(state.doublesCount).toBe(0);
    expect(state.players[0].consecutiveDoubles).toBe(0);
    expect(state.players[1].consecutiveDoubles).toBe(0);
  });

  it('resets consecutive doubles counter when rolling a non-double after two doubles', () => {
    let state = createInitialGame('hotseat', twoHumans);
    state = applyGameAction(state, { type: 'ROLL_DICE' }, makeRngSequence([0.2, 0.2])).state; // 2+2=4 (Tax)
    state = applyGameAction(state, { type: 'SETTLE_DEBT' }).state;
    expect(state.doublesCount).toBe(1);
    expect(state.players[0].consecutiveDoubles).toBe(1);

    state = applyGameAction(state, { type: 'ROLL_DICE' }, makeRngSequence([0.4, 0.4])).state; // 3+3=6 -> 10 (Just Visiting)
    expect(state.doublesCount).toBe(2);
    expect(state.players[0].consecutiveDoubles).toBe(2);

    // 3rd roll is NOT a double (1+2=3 -> 13) -> counters reset to 0 and player is NOT jailed
    const res = applyGameAction(state, { type: 'ROLL_DICE' }, makeRngSequence([0.0, 0.2]));
    expect(res.state.players[0].inDetention).toBe(false);
    expect(res.state.doublesCount).toBe(0);
    expect(res.state.players[0].consecutiveDoubles).toBe(0);
    expect(res.state.canRollAgain).toBe(false);
  });

  it('handles auction bidding, mortgage/unmortgage, and trade execution', () => {
    let state = createInitialGame('hotseat', twoHumans);
    // Start auction on space 1
    state.pendingPurchaseSpace = 1;
    state.phase = 'BUY_OR_AUCTION';
    state = applyGameAction(state, { type: 'START_AUCTION' }).state;
    expect(state.phase).toBe('AUCTION');

    state = applyGameAction(state, { type: 'PLACE_BID', amount: 40 }).state;
    state = applyGameAction(state, { type: 'PASS_AUCTION' }).state;
    expect(state.properties[1].ownerId).toBe('p1');
    expect(state.players[0].cash).toBe(1460);

    // Mortgage & unmortgage
    state = applyGameAction(state, { type: 'MORTGAGE_PROPERTY', spaceIndex: 1 }).state;
    expect(state.properties[1].mortgaged).toBe(true);
    expect(state.players[0].cash).toBe(1490);
    const unmortCost = getUnmortgageCost(1);
    state = applyGameAction(state, { type: 'UNMORTGAGE_PROPERTY', spaceIndex: 1 }).state;
    expect(state.properties[1].mortgaged).toBe(false);
    expect(state.players[0].cash).toBe(1490 - unmortCost);

    // Trade space 1 + $50 for $120 from Bob
    state = applyGameAction(state, {
      type: 'PROPOSE_TRADE',
      offer: {
        fromPlayerId: 'p1',
        toPlayerId: 'p2',
        offerCash: 50,
        requestCash: 120,
        offerProperties: [1],
        requestProperties: [],
        offerPasses: 0,
        requestPasses: 0,
      },
    }).state;
    expect(state.phase).toBe('TRADE_PENDING');
    state = applyGameAction(state, { type: 'RESPOND_TRADE', accept: true }).state;
    expect(state.properties[1].ownerId).toBe('p2');
    expect(state.players[1].cash).toBe(1430);
  });

  it('handles debt resolution and bankruptcy cleanly', () => {
    let state = createInitialGame('hotseat', twoHumans);
    state.players[0].cash = 10;
    state.properties[39].ownerId = 'p2';
    state.properties[37].ownerId = 'p2';
    state.players[0].position = 36;
    // Roll 1 + 2 = 3 -> Crown Point (39) monopoly rent = $100
    const res = applyGameAction(state, { type: 'ROLL_DICE' }, makeRngSequence([0.0, 0.2]));
    state = res.state;
    expect(state.phase).toBe('DEBT_RESOLUTION');
    expect(state.pendingDebt?.amount).toBe(100);

    // Alice declares bankruptcy -> Bob wins!
    const bankrupt = applyGameAction(state, { type: 'DECLARE_BANKRUPTCY' });
    expect(bankrupt.state.players[0].bankrupt).toBe(true);
    expect(bankrupt.state.winnerId).toBe('p2');
    expect(bankrupt.state.phase).toBe('GAME_OVER');
  });

  it('runs a 200-step 4-player AI simulation with zero invalid states or NaN cash', () => {
    const configs: PlayerConfig[] = [
      { id: 'ai1', name: 'Bot A', token: 'roadster', color: '#D64545', isAI: true, aiDifficulty: 'easy' },
      { id: 'ai2', name: 'Bot B', token: 'tram', color: '#2D7DD2', isAI: true, aiDifficulty: 'normal' },
      { id: 'ai3', name: 'Bot C', token: 'yacht', color: '#1F9D6B', isAI: true, aiDifficulty: 'strategic' },
      { id: 'ai4', name: 'Bot D', token: 'crown', color: '#E68A1E', isAI: true, aiDifficulty: 'normal' },
    ];
    const rng = makeSeededRng(424242);
    let state = createInitialGame('single', configs, { rng });

    for (let step = 0; step < 600 && state.phase !== 'GAME_OVER'; step++) {
      const action = computeNextAIAction(state);
      expect(action, `AI returned null in phase ${state.phase} at step ${step}`).not.toBeNull();
      const res = applyGameAction(state, action!, rng);
      expect(res.error, `Invalid AI action ${action!.type}: ${res.error}`).toBeUndefined();
      state = res.state;
      for (const p of state.players) {
        expect(Number.isFinite(p.cash)).toBe(true);
        expect(p.cash).toBeGreaterThanOrEqual(0);
      }
    }
    expect(state.turnNumber).toBeGreaterThan(20);
  });
});
