import {
  BOARD_SPACES,
  DETENTION_FINE,
  DISTRICT_GROUPS,
  TRANSIT_INDICES,
  UTILITY_INDICES,
  isOwnableSpace,
} from './boardData';
import { GameAction, GameState, PlayerState, PropertyState } from './types';

export function getPlayerById(state: GameState, playerId: string): PlayerState | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function getCurrentPlayer(state: GameState): PlayerState {
  return state.players[state.currentPlayerIndex];
}

export function getActivePlayers(state: GameState): PlayerState[] {
  return state.players.filter((p) => !p.bankrupt);
}

export function getPlayerProperties(state: GameState, playerId: string): PropertyState[] {
  return Object.values(state.properties).filter((p) => p.ownerId === playerId);
}

export function ownsFullDistrict(state: GameState, playerId: string, spaceIndex: number): boolean {
  const space = BOARD_SPACES[spaceIndex];
  if (!space || space.type !== 'property' || !space.district) return false;
  const group = DISTRICT_GROUPS[space.district];
  return group.every((idx) => state.properties[idx]?.ownerId === playerId);
}

export function districtHasAnyMortgaged(state: GameState, spaceIndex: number): boolean {
  const space = BOARD_SPACES[spaceIndex];
  if (!space?.district) return false;
  return DISTRICT_GROUPS[space.district].some((idx) => state.properties[idx]?.mortgaged);
}

export function districtHasAnyBuildings(state: GameState, spaceIndex: number): boolean {
  const space = BOARD_SPACES[spaceIndex];
  if (!space?.district) return false;
  return DISTRICT_GROUPS[space.district].some((idx) => (state.properties[idx]?.level ?? 0) > 0);
}

export function getCountOwnedInSet(state: GameState, ownerId: string, indices: number[]): number {
  return indices.filter((idx) => state.properties[idx]?.ownerId === ownerId).length;
}

export function calculateRent(
  state: GameState,
  spaceIndex: number,
  diceTotal: number,
  multiplier = 1
): number {
  const space = BOARD_SPACES[spaceIndex];
  const prop = state.properties[spaceIndex];
  if (!space || !prop || !prop.ownerId || prop.mortgaged) return 0;

  if (space.type === 'property' && space.rents) {
    if (prop.level > 0) {
      return space.rents[Math.min(5, prop.level)] * multiplier;
    }
    const base = space.rents[0];
    const hasMonopoly = ownsFullDistrict(state, prop.ownerId, spaceIndex);
    return base * (hasMonopoly ? 2 : 1) * multiplier;
  }

  if (space.type === 'transit') {
    const ownedCount = getCountOwnedInSet(state, prop.ownerId, TRANSIT_INDICES);
    const rentTable = [0, 25, 50, 100, 200];
    return (rentTable[ownedCount] ?? 25) * multiplier;
  }

  if (space.type === 'utility') {
    const ownedCount = getCountOwnedInSet(state, prop.ownerId, UTILITY_INDICES);
    const factor = ownedCount >= 2 ? 10 : 4;
    return Math.max(1, diceTotal) * factor;
  }

  return 0;
}

export function canBuildOnProperty(
  state: GameState,
  playerId: string,
  spaceIndex: number
): { ok: boolean; reason?: string; cost: number } {
  const space = BOARD_SPACES[spaceIndex];
  const prop = state.properties[spaceIndex];
  const player = getPlayerById(state, playerId);
  const cost = space?.houseCost ?? 0;

  if (!space || space.type !== 'property' || !space.district || !prop || !player) {
    return { ok: false, reason: 'Only street properties can be developed.', cost };
  }
  if (prop.ownerId !== playerId) {
    return { ok: false, reason: 'You do not own this property.', cost };
  }
  if (prop.mortgaged) {
    return { ok: false, reason: 'Unmortgage this property first.', cost };
  }
  if (!ownsFullDistrict(state, playerId, spaceIndex)) {
    return { ok: false, reason: 'Own all properties in this district to build.', cost };
  }
  if (districtHasAnyMortgaged(state, spaceIndex)) {
    return { ok: false, reason: 'Unmortgage all properties in this district first.', cost };
  }
  if (prop.level >= 5) {
    return { ok: false, reason: 'Maximum upgrade (Hotel) already built.', cost };
  }
  const group = DISTRICT_GROUPS[space.district];
  const minLevel = Math.min(...group.map((idx) => state.properties[idx]?.level ?? 0));
  if (prop.level > minLevel) {
    return { ok: false, reason: 'Build evenly across the district.', cost };
  }
  if (player.cash < cost) {
    return { ok: false, reason: `Need $${cost} to build.`, cost };
  }
  return { ok: true, cost };
}

export function canSellBuilding(
  state: GameState,
  playerId: string,
  spaceIndex: number
): { ok: boolean; reason?: string; refund: number } {
  const space = BOARD_SPACES[spaceIndex];
  const prop = state.properties[spaceIndex];
  const refund = Math.floor((space?.houseCost ?? 0) / 2);

  if (!space || space.type !== 'property' || !space.district || !prop) {
    return { ok: false, reason: 'No buildings on this space.', refund };
  }
  if (prop.ownerId !== playerId) {
    return { ok: false, reason: 'You do not own this property.', refund };
  }
  if (prop.level <= 0) {
    return { ok: false, reason: 'No buildings to sell here.', refund };
  }
  const group = DISTRICT_GROUPS[space.district];
  const maxLevel = Math.max(...group.map((idx) => state.properties[idx]?.level ?? 0));
  if (prop.level < maxLevel) {
    return { ok: false, reason: 'Sell buildings evenly (highest first).', refund };
  }
  return { ok: true, refund };
}

export function canMortgageProperty(
  state: GameState,
  playerId: string,
  spaceIndex: number
): { ok: boolean; reason?: string; value: number } {
  const space = BOARD_SPACES[spaceIndex];
  const prop = state.properties[spaceIndex];
  const value = space?.mortgageValue ?? 0;

  if (!space || !isOwnableSpace(space) || !prop) {
    return { ok: false, reason: 'Property cannot be mortgaged.', value };
  }
  if (prop.ownerId !== playerId) {
    return { ok: false, reason: 'You do not own this property.', value };
  }
  if (prop.mortgaged) {
    return { ok: false, reason: 'Already mortgaged.', value };
  }
  if (space.type === 'property' && districtHasAnyBuildings(state, spaceIndex)) {
    return { ok: false, reason: 'Sell all district buildings before mortgaging.', value };
  }
  return { ok: true, value };
}

export function getUnmortgageCost(spaceIndex: number): number {
  const mv = BOARD_SPACES[spaceIndex]?.mortgageValue ?? 0;
  return Math.ceil(mv * 1.1);
}

export function canUnmortgageProperty(
  state: GameState,
  playerId: string,
  spaceIndex: number
): { ok: boolean; reason?: string; cost: number } {
  const prop = state.properties[spaceIndex];
  const player = getPlayerById(state, playerId);
  const cost = getUnmortgageCost(spaceIndex);

  if (!prop || !player) return { ok: false, reason: 'Invalid property.', cost };
  if (prop.ownerId !== playerId) return { ok: false, reason: 'You do not own this property.', cost };
  if (!prop.mortgaged) return { ok: false, reason: 'Property is not mortgaged.', cost };
  if (player.cash < cost) return { ok: false, reason: `Need $${cost} to unmortgage.`, cost };
  return { ok: true, cost };
}

export function getPlayerLiquidatableValue(state: GameState, playerId: string): number {
  let total = 0;
  for (const prop of getPlayerProperties(state, playerId)) {
    const space = BOARD_SPACES[prop.spaceIndex];
    if (!space) continue;
    if (prop.level > 0 && space.houseCost) {
      total += prop.level * Math.floor(space.houseCost / 2);
    }
    if (!prop.mortgaged && space.mortgageValue) {
      total += space.mortgageValue;
    }
  }
  return total;
}

export function getPlayerNetWorth(state: GameState, playerId: string): number {
  const player = getPlayerById(state, playerId);
  if (!player || player.bankrupt) return 0;
  let total = player.cash;
  for (const prop of getPlayerProperties(state, playerId)) {
    const space = BOARD_SPACES[prop.spaceIndex];
    if (!space) continue;
    total += prop.mortgaged ? (space.mortgageValue ?? 0) : (space.price ?? 0);
    if (prop.level > 0 && space.houseCost) {
      total += prop.level * space.houseCost;
    }
  }
  return total;
}

export function getTotalRepairCost(
  state: GameState,
  playerId: string,
  perHouse: number,
  perHotel: number
): number {
  let cost = 0;
  for (const prop of getPlayerProperties(state, playerId)) {
    if (prop.level >= 5) cost += perHotel;
    else if (prop.level > 0) cost += prop.level * perHouse;
  }
  return cost;
}

export function getMinAuctionBid(state: GameState): number {
  if (!state.auction) return 10;
  return state.auction.highestBidderId ? state.auction.highestBid + 10 : 10;
}

export function canAffordDetentionFine(player: PlayerState): boolean {
  return player.cash >= DETENTION_FINE;
}

/**
 * Safe, predictable default action applied when the turn timer expires.
 * Never buys properties, never proposes/accepts trades and never bids at auction,
 * so a timeout can never silently cost a player money by choice.
 */
export function resolveSafeTurnTimeoutAction(state: GameState): GameAction | null {
  if (state.phase === 'GAME_OVER' || state.phase === 'TRADE_PENDING') return null;
  const current = getCurrentPlayer(state);

  switch (state.phase) {
    case 'HANDOFF':
      return { type: 'CONFIRM_HANDOFF' };

    case 'PRE_ROLL':
      return { type: 'ROLL_DICE' };

    case 'BUY_OR_AUCTION':
      // Declines the purchase by sending the property to auction.
      return { type: 'START_AUCTION' };

    case 'AUCTION':
      return { type: 'PASS_AUCTION' };

    case 'CARD_REVEAL':
      return { type: 'ACKNOWLEDGE_CARD' };

    case 'DEBT_RESOLUTION': {
      const debt = state.pendingDebt;
      const debtor = debt ? getPlayerById(state, debt.debtorId) : undefined;
      if (!debt || !debtor) return null;
      if (debtor.cash >= debt.amount) return { type: 'SETTLE_DEBT' };
      const owned = getPlayerProperties(state, debtor.id);
      for (const prop of owned) {
        if (!prop.mortgaged && prop.level === 0 && canMortgageProperty(state, debtor.id, prop.spaceIndex).ok) {
          return { type: 'MORTGAGE_PROPERTY', spaceIndex: prop.spaceIndex };
        }
      }
      const withBuildings = [...owned].filter((p) => p.level > 0).sort((a, b) => b.level - a.level);
      for (const prop of withBuildings) {
        if (canSellBuilding(state, debtor.id, prop.spaceIndex).ok) {
          return { type: 'SELL_BUILDING', spaceIndex: prop.spaceIndex };
        }
      }
      return { type: 'DECLARE_BANKRUPTCY' };
    }

    case 'POST_ROLL':
      if (state.canRollAgain && !current.inDetention) return { type: 'ROLL_DICE' };
      return { type: 'END_TURN' };

    default:
      return null;
  }
}
