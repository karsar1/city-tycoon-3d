import { afterEach, describe, expect, it } from 'vitest';
import { computeNextAIAction } from '../ai';
import {
  BOARD_SPACES,
  DEFAULT_TRANSIT_BRAND_IDS,
  DISTRICT_GROUPS,
  TRANSIT_INDICES,
  UTILITY_INDICES,
} from '../boardData';
import {
  CURATED_BOARD_THEMES,
  STREET_PROPERTY_INDICES,
  applyThemeToRuntime,
  autoFillStreetSelection,
  generateBoardSpaces,
  resetToDefaultBoard,
  resolveThemeById,
  validateCustomBoardSelection,
} from '../boardGenerator';
import { PULSE_CARDS } from '../cardsData';
import {
  COMPANY_BY_ID,
  COMPANY_CATALOG,
  COMPANY_INDUSTRIES,
  COMPANY_REGIONS,
  COMPANY_TIERS,
  filterCatalogCompanies,
} from '../companyCatalog';
import { applyGameAction, createInitialGame } from '../engine';
import { getPlayerProperties, resolveSafeTurnTimeoutAction } from '../rules';
import { parseAndValidateSave, serializeSaveEnvelope } from '../../storage/saveSystem';
import { GameAction, GameState, PlayerConfig } from '../types';

const twoHumans: PlayerConfig[] = [
  { id: 'p1', name: 'Alice', token: 'roadster', color: '#D64545', isAI: false },
  { id: 'p2', name: 'Bob', token: 'yacht', color: '#2D7DD2', isAI: false },
];

const SPECIAL_INDICES = [0, 2, 4, 7, 10, 17, 20, 22, 30, 33, 36, 38];

function makeSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

afterEach(() => {
  resetToDefaultBoard();
});

describe('Global company catalog', () => {
  it('has 90+ unique companies covering every region, industry and tier', () => {
    expect(COMPANY_CATALOG.length).toBeGreaterThanOrEqual(90);
    const ids = new Set(COMPANY_CATALOG.map((c) => c.id));
    expect(ids.size).toBe(COMPANY_CATALOG.length);

    for (const region of COMPANY_REGIONS) {
      const inRegion = COMPANY_CATALOG.filter((c) => c.region === region);
      expect(inRegion.length, `region ${region}`).toBeGreaterThanOrEqual(10);
    }
    for (const industry of COMPANY_INDUSTRIES) {
      expect(COMPANY_CATALOG.some((c) => c.industry === industry), `industry ${industry}`).toBe(true);
    }
    for (const tier of COMPANY_TIERS) {
      expect(COMPANY_CATALOG.some((c) => c.tier === tier), `tier ${tier}`).toBe(true);
    }
  });

  it('keeps company names/badges clean and exposes complete metadata', () => {
    for (const c of COMPANY_CATALOG) {
      expect(c.name).toBe(c.name.trim());
      expect(c.name.length).toBeGreaterThan(1);
      expect(c.shortName.trim().length).toBeGreaterThan(0);
      expect(c.monogram.length).toBeGreaterThan(0);
      expect(c.monogram.length).toBeLessThanOrEqual(3);
      expect(c.badgeColor).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect(c.badgeAccent).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect([0, 1, 2, 3]).toContain(c.glyph);
      expect(c.summary.length).toBeGreaterThan(10);
      expect(['public_market_tier_band', 'curated_regional_leader']).toContain(c.classificationBasis);
      expect(COMPANY_BY_ID[c.id]).toBe(c);
    }
  });

  it('filters the catalog by region, industry, tier and search text', () => {
    const europeTech = filterCatalogCompanies({ region: 'Europe', industry: 'Technology' });
    expect(europeTech.length).toBeGreaterThan(0);
    expect(europeTech.every((c) => c.region === 'Europe' && c.industry === 'Technology')).toBe(true);

    const legendary = filterCatalogCompanies({ tier: 'Legendary' });
    expect(legendary.length).toBeGreaterThan(0);
    expect(legendary.every((c) => c.tier === 'Legendary')).toBe(true);

    const search = filterCatalogCompanies({ search: 'japan' });
    expect(search.length).toBeGreaterThan(0);
    expect(search.every((c) => c.country === 'Japan' || `${c.name} ${c.region} ${c.industry}`.toLowerCase().includes('japan'))).toBe(true);

    expect(filterCatalogCompanies({ search: 'zzzz-no-match' })).toHaveLength(0);
  });
});

describe('Board generator & economic balance', () => {
  const classic = generateBoardSpaces(CURATED_BOARD_THEMES[0]);

  it('every curated theme is valid, complete and preserves the 40-space economy', () => {
    for (const theme of CURATED_BOARD_THEMES) {
      if (theme.isClassic) {
        expect(generateBoardSpaces(theme)).toHaveLength(40);
        continue;
      }
      const validation = validateCustomBoardSelection(
        theme.streetCompanyIds,
        theme.transitCompanyIds ?? [],
        theme.utilityCompanyIds ?? []
      );
      expect(validation.valid, `${theme.id}: ${validation.errors.join('; ')}`).toBe(true);

      const spaces = generateBoardSpaces(theme);
      expect(spaces).toHaveLength(40);

      for (const idx of SPECIAL_INDICES) {
        expect(spaces[idx].type, `${theme.id} special ${idx}`).toBe(classic[idx].type);
        expect(spaces[idx].name).toBe(classic[idx].name);
      }

      for (const idx of STREET_PROPERTY_INDICES) {
        expect(spaces[idx].brand, `${theme.id} street ${idx} has badge`).toBeDefined();
        expect(spaces[idx].name).toBe(COMPANY_BY_ID[spaces[idx].brand!.companyId].name);
        expect(spaces[idx].price).toBe(classic[idx].price);
        expect(spaces[idx].houseCost).toBe(classic[idx].houseCost);
        expect(spaces[idx].mortgageValue).toBe(classic[idx].mortgageValue);
        expect(spaces[idx].rents).toEqual(classic[idx].rents);
        expect(spaces[idx].color).toBe(classic[idx].color);
        expect(spaces[idx].district).toBe(classic[idx].district);
      }

      // Street companies are placed in ascending tier order (Starter first, Legendary last)
      const rank = (i: number) => COMPANY_TIERS.indexOf(spaces[i].brand!.tier as (typeof COMPANY_TIERS)[number]);
      for (let i = 1; i < STREET_PROPERTY_INDICES.length; i++) {
        expect(rank(STREET_PROPERTY_INDICES[i])).toBeGreaterThanOrEqual(rank(STREET_PROPERTY_INDICES[i - 1]));
      }

      // No company is used twice on the same board
      const used = [
        ...STREET_PROPERTY_INDICES.map((i) => spaces[i].brand!.companyId),
        ...TRANSIT_INDICES.map((i) => spaces[i].brand!.companyId),
        ...UTILITY_INDICES.map((i) => spaces[i].brand!.companyId),
      ];
      expect(new Set(used).size).toBe(used.length);

      for (const idx of [...TRANSIT_INDICES, ...UTILITY_INDICES]) {
        expect(spaces[idx].brand, `${theme.id} ${idx}`).toBeDefined();
      }
    }
  });

  it('keeps the classic board untouched for the default theme (with car-marque dealerships)', () => {
    for (let i = 0; i < 40; i++) {
      expect(classic[i].name).toBe(BOARD_SPACES[i].name);
      if ((TRANSIT_INDICES as number[]).includes(i)) {
        expect(classic[i].type).toBe('transit');
        expect(classic[i].brand).toBeDefined();
        expect(COMPANY_BY_ID[classic[i].brand!.companyId].industry).toBe('Automotive');
        expect(DEFAULT_TRANSIT_BRAND_IDS).toContain(classic[i].brand!.companyId);
      } else {
        expect(classic[i].brand).toBeUndefined();
      }
    }
  });

  it('uses Automotive car-marque dealerships instead of rail stations on every board', () => {
    // Default board: no rail/station wording left on the four dealership spaces
    for (const idx of TRANSIT_INDICES) {
      expect(BOARD_SPACES[idx].type).toBe('transit');
      expect(BOARD_SPACES[idx].name).not.toMatch(/rail|station/i);
      expect(BOARD_SPACES[idx].brand).toBeDefined();
    }

    // Catalog: 12 new car marques, all Automotive, unique ids & names
    const carMarques = COMPANY_CATALOG.filter((c) => c.id.startsWith('car_'));
    expect(carMarques).toHaveLength(12);
    expect(new Set(carMarques.map((c) => c.name)).size).toBe(12);
    for (const c of carMarques) {
      expect(c.industry, c.id).toBe('Automotive');
      expect(c.summary.length).toBeGreaterThan(10);
      expect(c.country.length).toBeGreaterThan(1);
    }

    // Every curated theme deals its 4 dealerships with Automotive car marques
    for (const theme of CURATED_BOARD_THEMES.filter((t) => !t.isClassic)) {
      expect(theme.transitCompanyIds, theme.id).toHaveLength(4);
      for (const id of theme.transitCompanyIds!) {
        expect(COMPANY_BY_ID[id]?.industry, `${theme.id}: ${id}`).toBe('Automotive');
      }
      const spaces = generateBoardSpaces(theme);
      for (const idx of TRANSIT_INDICES) {
        expect(spaces[idx].brand, `${theme.id} dealership ${idx}`).toBeDefined();
        expect(COMPANY_BY_ID[spaces[idx].brand!.companyId].industry).toBe('Automotive');
      }
    }

    // Non-Automotive companies are rejected for dealership slots; car marques are accepted
    const base = CURATED_BOARD_THEMES[1].streetCompanyIds;
    const rejected = validateCustomBoardSelection(base, ['na_cnrail', 'eu_maersk', 'as_jr_east', 'me_dpworld'], []);
    expect(rejected.valid).toBe(false);
    expect(rejected.errors.some((e) => /car marque/i.test(e))).toBe(true);
    expect(validateCustomBoardSelection(base, ['car_bmw', 'car_audi', 'car_porsche', 'car_kia'], []).valid).toBe(true);
  });

  it('rejects duplicate slots, wrong counts and unknown companies', () => {
    const base = CURATED_BOARD_THEMES[1].streetCompanyIds;
    expect(validateCustomBoardSelection(base, [], []).valid).toBe(true);

    const dupStreet = [...base.slice(0, 21), base[0]];
    expect(validateCustomBoardSelection(dupStreet, [], []).valid).toBe(false);

    expect(validateCustomBoardSelection(base.slice(0, 21), [], []).valid).toBe(false);
    expect(validateCustomBoardSelection([...base, base[0]], [], []).valid).toBe(false);
    expect(validateCustomBoardSelection(base, ['na_cnrail'], []).valid).toBe(false);
    expect(validateCustomBoardSelection(base, [], ['eu_orsted']).valid).toBe(false);
    expect(validateCustomBoardSelection([...base.slice(0, 21), 'no_such_company'], [], []).valid).toBe(false);

    // Transit/utility companies may not duplicate a street company
    expect(validateCustomBoardSelection(base, ['na_starbucks', 'na_cnrail', 'eu_maersk', 'as_jr_east'], []).valid).toBe(false);
    expect(validateCustomBoardSelection(base, [], ['na_starbucks', 'eu_orsted']).valid).toBe(false);

    expect(() =>
      generateBoardSpaces({
        id: 'bad',
        name: 'Bad Board',
        subtitle: '',
        regionFocus: 'Test',
        streetCompanyIds: dupStreet,
      })
    ).toThrow();
  });

  it('auto-fills a balanced 22-company street selection without duplicates', () => {
    const seeded = ['na_starbucks', 'na_apple'];
    const filled = autoFillStreetSelection(seeded);
    expect(filled).toHaveLength(22);
    expect(new Set(filled).size).toBe(22);
    expect(filled.slice(0, 2)).toEqual(seeded);
    expect(validateCustomBoardSelection(filled, [], []).valid).toBe(true);

    // Auto-fill respects a narrowed candidate pool
    const pool = COMPANY_CATALOG.filter((c) => c.region === 'Europe');
    const filledEurope = autoFillStreetSelection([], pool);
    expect(filledEurope).toHaveLength(22);
    expect(new Set(filledEurope).size).toBe(22);
  });

  it('applies a themed board to the live runtime and resets back to classic', () => {
    const theme = CURATED_BOARD_THEMES.find((t) => t.id === 'global-titans')!;
    applyThemeToRuntime(theme);

    for (const idx of STREET_PROPERTY_INDICES) {
      expect(BOARD_SPACES[idx].brand).toBeDefined();
      expect(BOARD_SPACES[idx].type).toBe('property');
    }
    expect(BOARD_SPACES[0].type).toBe('start');
    expect(BOARD_SPACES[4].type).toBe('tax');

    resetToDefaultBoard();
    expect(BOARD_SPACES[1].name).toBe('Lantern Wharf');
    expect(BOARD_SPACES[1].brand).toBeUndefined();
  });

  it('resolves curated and saved custom themes by id with a classic fallback', () => {
    expect(resolveThemeById('tech-gaming-frontier').id).toBe('tech-gaming-frontier');
    const custom = {
      id: 'custom-1',
      name: 'My Board',
      subtitle: 'Custom',
      regionFocus: 'Custom',
      isCustom: true,
      streetCompanyIds: CURATED_BOARD_THEMES[2].streetCompanyIds,
    };
    expect(resolveThemeById('custom-1', [custom]).id).toBe('custom-1');
    expect(resolveThemeById('missing-theme', [custom]).id).toBe(CURATED_BOARD_THEMES[0].id);
  });
});

describe('Safe timeout behavior & trade expiration', () => {
  function baseState(): GameState {
    return createInitialGame('hotseat', twoHumans, { rng: makeSeededRng(7) });
  }

  it('PRE_ROLL / POST_ROLL / BUY_OR_AUCTION / AUCTION / CARD_REVEAL / HANDOFF use safe defaults', () => {
    let state = baseState();
    expect(state.phase).toBe('PRE_ROLL');
    expect(resolveSafeTurnTimeoutAction(state)).toEqual({ type: 'ROLL_DICE' });

    // PRE_ROLL safe action is actually accepted by the engine
    const rolled = applyGameAction(state, resolveSafeTurnTimeoutAction(state)!, makeSeededRng(11));
    expect(rolled.error).toBeUndefined();

    // BUY_OR_AUCTION -> decline (auction), never auto-buy
    const buyState: GameState = { ...state, phase: 'BUY_OR_AUCTION', pendingPurchaseSpace: 1 };
    const buyAction = resolveSafeTurnTimeoutAction(buyState)!;
    expect(buyAction).toEqual({ type: 'START_AUCTION' });
    const auctionState = applyGameAction(buyState, buyAction).state;
    expect(auctionState.phase).toBe('AUCTION');
    expect(auctionState.properties[1].ownerId).toBeNull();

    // AUCTION -> pass without spending
    expect(resolveSafeTurnTimeoutAction(auctionState)).toEqual({ type: 'PASS_AUCTION' });

    // CARD_REVEAL -> acknowledge
    const cardState: GameState = {
      ...state,
      phase: 'CARD_REVEAL',
      activeCard: { card: PULSE_CARDS[0], playerId: 'p1' },
    };
    expect(resolveSafeTurnTimeoutAction(cardState)).toEqual({ type: 'ACKNOWLEDGE_CARD' });

    // POST_ROLL -> end turn (or reroll after doubles)
    const postState: GameState = { ...state, phase: 'POST_ROLL', hasRolledThisTurn: true };
    expect(resolveSafeTurnTimeoutAction(postState)).toEqual({ type: 'END_TURN' });
    const doublesState: GameState = { ...postState, canRollAgain: true };
    expect(resolveSafeTurnTimeoutAction(doublesState)).toEqual({ type: 'ROLL_DICE' });

    // HANDOFF -> confirm
    const handoffState: GameState = { ...state, phase: 'HANDOFF' };
    expect(resolveSafeTurnTimeoutAction(handoffState)).toEqual({ type: 'CONFIRM_HANDOFF' });

    // GAME_OVER / TRADE_PENDING -> no turn action
    expect(resolveSafeTurnTimeoutAction({ ...state, phase: 'GAME_OVER' })).toBeNull();
    expect(resolveSafeTurnTimeoutAction({ ...state, phase: 'TRADE_PENDING' })).toBeNull();
  });

  it('DEBT_RESOLUTION timeout settles, mortgages, sells, then declares bankruptcy', () => {
    let state = baseState();
    state.properties[1].ownerId = 'p1';

    // Enough cash -> settle debt
    state = { ...state, phase: 'DEBT_RESOLUTION', pendingDebt: { debtorId: 'p1', creditorId: null, amount: 100, reason: 'Tax' }, previousPhase: 'POST_ROLL' };
    expect(resolveSafeTurnTimeoutAction(state)).toEqual({ type: 'SETTLE_DEBT' });
    const settled = applyGameAction(state, { type: 'SETTLE_DEBT' });
    expect(settled.error).toBeUndefined();
    expect(settled.state.phase).toBe('POST_ROLL');

    // Short on cash with an unimproved property -> mortgage it
    state.players[0].cash = 20;
    const mortgageAction = resolveSafeTurnTimeoutAction(state)!;
    expect(mortgageAction).toEqual({ type: 'MORTGAGE_PROPERTY', spaceIndex: 1 });
    const mortgaged = applyGameAction(state, mortgageAction);
    expect(mortgaged.error).toBeUndefined();
    expect(mortgaged.state.properties[1].mortgaged).toBe(true);

    // Buildings only -> sell a building
    const buildingState: GameState = {
      ...state,
      players: state.players.map((p) => (p.id === 'p1' ? { ...p, cash: 20 } : p)),
      properties: {
        ...state.properties,
        1: { spaceIndex: 1, ownerId: 'p1', level: 1, mortgaged: false },
        3: { spaceIndex: 3, ownerId: 'p1', level: 1, mortgaged: false },
      },
    };
    const sellAction = resolveSafeTurnTimeoutAction(buildingState)!;
    expect(sellAction.type).toBe('SELL_BUILDING');

    // Nothing left -> bankruptcy
    const brokeState: GameState = {
      ...state,
      players: state.players.map((p) => (p.id === 'p1' ? { ...p, cash: 20 } : p)),
      properties: Object.fromEntries(
        Object.entries(state.properties).map(([k, v]) => [k, { ...v, ownerId: v.ownerId === 'p1' ? null : v.ownerId }])
      ),
    };
    expect(resolveSafeTurnTimeoutAction(brokeState)).toEqual({ type: 'DECLARE_BANKRUPTCY' });
  });

  it('never chooses purchases, bids or trades as a timeout default in any phase', () => {
    const forbidden = new Set<GameAction['type']>(['BUY_PROPERTY', 'PLACE_BID', 'PROPOSE_TRADE', 'RESPOND_TRADE']);
    const phases: GameState['phase'][] = [
      'HANDOFF', 'PRE_ROLL', 'BUY_OR_AUCTION', 'AUCTION', 'CARD_REVEAL', 'TRADE_PENDING', 'DEBT_RESOLUTION', 'POST_ROLL', 'GAME_OVER',
    ];
    for (const phase of phases) {
      const state: GameState = {
        ...baseState(),
        phase,
        pendingPurchaseSpace: phase === 'BUY_OR_AUCTION' ? 1 : null,
        pendingDebt: phase === 'DEBT_RESOLUTION' ? { debtorId: 'p1', creditorId: null, amount: 50, reason: 'Tax' } : null,
        activeCard: phase === 'CARD_REVEAL' ? { card: PULSE_CARDS[0], playerId: 'p1' } : null,
        auction:
          phase === 'AUCTION'
            ? { spaceIndex: 1, highestBid: 0, highestBidderId: null, eligiblePlayerIds: ['p1', 'p2'], currentBidderIndex: 0, passedPlayerIds: [] }
            : null,
      };
      const action = resolveSafeTurnTimeoutAction(state);
      if (action) expect(forbidden.has(action.type), `phase ${phase} -> ${action.type}`).toBe(false);
    }
  });

  it('expires a pending trade idempotently and rejects late acceptance', () => {
    let state = baseState();
    state = applyGameAction(state, {
      type: 'PROPOSE_TRADE',
      offer: {
        fromPlayerId: 'p1',
        toPlayerId: 'p2',
        offerCash: 50,
        requestCash: 0,
        offerProperties: [],
        requestProperties: [],
        offerPasses: 0,
        requestPasses: 0,
      },
    }).state;
    expect(state.phase).toBe('TRADE_PENDING');
    const tradeId = state.pendingTrade!.id;

    // Stale timer id is a silent no-op
    const stale = applyGameAction(state, { type: 'EXPIRE_TRADE', tradeId: 'trade_999' });
    expect(stale.state.pendingTrade?.id).toBe(tradeId);
    expect(stale.state.phase).toBe('TRADE_PENDING');
    expect(stale.events).toHaveLength(0);

    // Matching id expires the offer and restores the previous phase
    const expired = applyGameAction(state, { type: 'EXPIRE_TRADE', tradeId });
    expect(expired.state.pendingTrade).toBeNull();
    expect(expired.state.phase).toBe('PRE_ROLL');
    expect(expired.events).toEqual([{ type: 'TRADE_EXPIRED', fromId: 'p1', toId: 'p2' }]);
    expect(expired.state.players[0].cash).toBe(1500);
    expect(expired.state.players[1].cash).toBe(1500);

    // Expired offers can never be accepted afterwards
    const lateAccept = applyGameAction(expired.state, { type: 'RESPOND_TRADE', accept: true });
    expect(lateAccept.error).toBeDefined();
    expect(lateAccept.state).toBe(expired.state);

    // Re-sending the same expiration is a no-op
    const again = applyGameAction(expired.state, { type: 'EXPIRE_TRADE', tradeId });
    expect(again.state).toBe(expired.state);

    // Expiration outside TRADE_PENDING is a no-op as well
    expect(applyGameAction(baseState(), { type: 'EXPIRE_TRADE', tradeId }).state.phase).toBe('PRE_ROLL');
  });
});

describe('Theme persistence & themed game simulation', () => {
  it('stores the chosen theme in GameState and survives save serialization', () => {
    const theme = CURATED_BOARD_THEMES.find((t) => t.id === 'european-heritage')!;
    const state = createInitialGame('hotseat', twoHumans, { boardTheme: theme });
    expect(state.themeId).toBe('european-heritage');
    expect(state.themeName).toBe(theme.name);
    expect(state.boardTheme?.id).toBe('european-heritage');

    const raw = serializeSaveEnvelope('slot1', 'Theme test', state);
    const parsed = parseAndValidateSave(raw);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.envelope.gameState.themeId).toBe('european-heritage');
      expect(parsed.envelope.gameState.boardTheme?.streetCompanyIds).toHaveLength(22);
    }

    const classic = createInitialGame('hotseat', twoHumans);
    expect(classic.themeId).toBe('harborview-classic');
    expect(classic.boardTheme).toBeNull();
    expect(classic.themeName).toBe('Harborview Metropolis');
  });

  it('runs a full AI simulation on a themed runtime board without invalid states', () => {
    const theme = CURATED_BOARD_THEMES.find((t) => t.id === 'global-titans')!;
    applyThemeToRuntime(theme);

    const configs: PlayerConfig[] = [
      { id: 'ai1', name: 'Bot A', token: 'roadster', color: '#D64545', isAI: true, aiDifficulty: 'easy' },
      { id: 'ai2', name: 'Bot B', token: 'tram', color: '#2D7DD2', isAI: true, aiDifficulty: 'normal' },
      { id: 'ai3', name: 'Bot C', token: 'yacht', color: '#1F9D6B', isAI: true, aiDifficulty: 'strategic' },
    ];
    const rng = makeSeededRng(1337);
    let state = createInitialGame('single', configs, { rng, boardTheme: theme });

    for (let step = 0; step < 400 && state.phase !== 'GAME_OVER'; step++) {
      const action = computeNextAIAction(state);
      expect(action, `AI returned null in phase ${state.phase} at step ${step}`).not.toBeNull();
      const res = applyGameAction(state, action!, rng);
      expect(res.error, `Invalid AI action ${action!.type}: ${res.error}`).toBeUndefined();
      state = res.state;
    }
    expect(state.turnNumber).toBeGreaterThan(15);

    // Themed district labels did not break ownership / district grouping
    expect(Object.keys(DISTRICT_GROUPS)).toHaveLength(8);
    const ownedTotal = state.players.reduce((sum, p) => sum + getPlayerProperties(state, p.id).length, 0);
    expect(ownedTotal).toBeGreaterThan(0);
  });
});
