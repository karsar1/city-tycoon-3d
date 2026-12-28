import { BOARD_SPACES, DETENTION_FINE, DISTRICT_GROUPS } from './boardData';
import {
  canBuildOnProperty,
  canMortgageProperty,
  canSellBuilding,
  canUnmortgageProperty,
  getCurrentPlayer,
  getMinAuctionBid,
  getPlayerById,
  getPlayerProperties,
  getUnmortgageCost,
} from './rules';
import { GameAction, GameState, PlayerState, TradeOffer } from './types';

function safetyReserve(player: PlayerState): number {
  if (player.aiDifficulty === 'easy') return 100;
  if (player.aiDifficulty === 'strategic') return 260;
  return 180;
}

function completesMonopoly(state: GameState, playerId: string, spaceIndex: number): boolean {
  const space = BOARD_SPACES[spaceIndex];
  if (!space || space.type !== 'property' || !space.district) return false;
  const group = DISTRICT_GROUPS[space.district];
  return group.every((idx) => idx === spaceIndex || state.properties[idx]?.ownerId === playerId);
}

function evaluatePropertyValue(state: GameState, player: PlayerState, spaceIndex: number): number {
  const space = BOARD_SPACES[spaceIndex];
  if (!space || !space.price) return 0;
  let value = space.price;
  if (space.type === 'property' && completesMonopoly(state, player.id, spaceIndex)) {
    value *= player.aiDifficulty === 'strategic' ? 1.55 : 1.35;
  } else if (space.type === 'transit') {
    value *= 1.15;
  } else if (player.aiDifficulty === 'easy') {
    value *= 0.92;
  }
  return Math.round(value);
}

function evaluateTradeScore(state: GameState, trade: TradeOffer, receiver: PlayerState): number {
  let gain = trade.offerCash - trade.requestCash + (trade.offerPasses - trade.requestPasses) * 45;

  for (const idx of trade.offerProperties) {
    const prop = state.properties[idx];
    const space = BOARD_SPACES[idx];
    const base = prop?.mortgaged ? (space?.mortgageValue ?? 0) * 0.9 : (space?.price ?? 0);
    gain += completesMonopoly(state, receiver.id, idx) ? base * 1.45 : base;
  }
  for (const idx of trade.requestProperties) {
    const prop = state.properties[idx];
    const space = BOARD_SPACES[idx];
    const base = prop?.mortgaged ? (space?.mortgageValue ?? 0) * 0.9 : (space?.price ?? 0);
    // Avoid giving away a property that completes the sender's monopoly without big premium
    const helpsSender = completesMonopoly(state, trade.fromPlayerId, idx);
    gain -= helpsSender ? base * 1.55 : base;
  }
  return gain;
}

export function getAIControlledPlayerId(state: GameState): string | null {
  if (state.phase === 'GAME_OVER') return null;

  if (state.phase === 'AUCTION' && state.auction) {
    const pid = state.auction.eligiblePlayerIds[state.auction.currentBidderIndex];
    const p = getPlayerById(state, pid);
    return p?.isAI ? p.id : null;
  }

  if (state.phase === 'TRADE_PENDING' && state.pendingTrade) {
    const to = getPlayerById(state, state.pendingTrade.toPlayerId);
    return to?.isAI ? to.id : null;
  }

  if (state.phase === 'DEBT_RESOLUTION' && state.pendingDebt) {
    const d = getPlayerById(state, state.pendingDebt.debtorId);
    return d?.isAI ? d.id : null;
  }

  if (state.phase === 'CARD_REVEAL' && state.activeCard) {
    const p = getPlayerById(state, state.activeCard.playerId);
    return p?.isAI ? p.id : null;
  }

  const cur = getCurrentPlayer(state);
  return cur?.isAI ? cur.id : null;
}

export function computeNextAIAction(state: GameState): GameAction | null {
  const actorId = getAIControlledPlayerId(state);
  if (!actorId) return null;
  const player = getPlayerById(state, actorId);
  if (!player || player.bankrupt) return null;

  const reserve = safetyReserve(player);

  switch (state.phase) {
    case 'HANDOFF':
      return { type: 'CONFIRM_HANDOFF' };

    case 'CARD_REVEAL':
      return { type: 'ACKNOWLEDGE_CARD' };

    case 'TRADE_PENDING': {
      if (!state.pendingTrade) return null;
      const score = evaluateTradeScore(state, state.pendingTrade, player);
      const threshold = player.aiDifficulty === 'easy' ? -25 : player.aiDifficulty === 'strategic' ? 20 : 0;
      return { type: 'RESPOND_TRADE', accept: score >= threshold };
    }

    case 'AUCTION': {
      if (!state.auction) return null;
      if (state.auction.highestBidderId === player.id) return { type: 'PASS_AUCTION' };
      const minBid = getMinAuctionBid(state);
      const maxWilling = Math.min(
        player.cash - Math.floor(reserve * 0.5),
        evaluatePropertyValue(state, player, state.auction.spaceIndex)
      );
      if (minBid <= maxWilling) {
        return { type: 'PLACE_BID', amount: minBid };
      }
      return { type: 'PASS_AUCTION' };
    }

    case 'BUY_OR_AUCTION': {
      if (state.pendingPurchaseSpace === null) return { type: 'START_AUCTION' };
      const space = BOARD_SPACES[state.pendingPurchaseSpace];
      const price = space.price ?? 0;
      const completes = completesMonopoly(state, player.id, space.index);
      const minCashAfter = completes ? 40 : Math.floor(reserve * 0.65);
      if (player.cash >= price && (player.cash - price >= minCashAfter || player.aiDifficulty === 'easy')) {
        return { type: 'BUY_PROPERTY' };
      }
      return { type: 'START_AUCTION' };
    }

    case 'DEBT_RESOLUTION': {
      if (!state.pendingDebt) return null;
      if (player.cash >= state.pendingDebt.amount) {
        return { type: 'SETTLE_DEBT' };
      }
      // 1. Mortgage non-monopoly unimproved properties first
      const owned = getPlayerProperties(state, player.id);
      for (const prop of owned) {
        if (!prop.mortgaged && prop.level === 0) {
          const check = canMortgageProperty(state, player.id, prop.spaceIndex);
          if (check.ok) return { type: 'MORTGAGE_PROPERTY', spaceIndex: prop.spaceIndex };
        }
      }
      // 2. Sell buildings evenly from highest level down
      const withBuildings = owned.filter((p) => p.level > 0).sort((a, b) => b.level - a.level);
      for (const prop of withBuildings) {
        const check = canSellBuilding(state, player.id, prop.spaceIndex);
        if (check.ok) return { type: 'SELL_BUILDING', spaceIndex: prop.spaceIndex };
      }
      return { type: 'DECLARE_BANKRUPTCY' };
    }

    case 'PRE_ROLL': {
      if (player.inDetention) {
        if (player.detentionPasses > 0) return { type: 'USE_DETENTION_PASS' };
        // Early game stay or leave based on owned properties ratio
        const unownedCount = Object.values(state.properties).filter((p) => !p.ownerId).length;
        if (unownedCount > 8 && player.cash >= DETENTION_FINE + reserve) {
          return { type: 'PAY_DETENTION_FINE' };
        }
        return { type: 'ROLL_DICE' };
      }

      // Unmortgage when comfortable
      for (const prop of getPlayerProperties(state, player.id)) {
        if (prop.mortgaged && player.cash - getUnmortgageCost(prop.spaceIndex) >= reserve + 80) {
          const check = canUnmortgageProperty(state, player.id, prop.spaceIndex);
          if (check.ok) return { type: 'UNMORTGAGE_PROPERTY', spaceIndex: prop.spaceIndex };
        }
      }

      // Build houses/hotels on monopolies while keeping safety reserve
      const ownedSorted = getPlayerProperties(state, player.id)
        .filter((p) => p.level < 5)
        .sort((a, b) => (BOARD_SPACES[b.spaceIndex].price ?? 0) - (BOARD_SPACES[a.spaceIndex].price ?? 0));
      for (const prop of ownedSorted) {
        const check = canBuildOnProperty(state, player.id, prop.spaceIndex);
        if (check.ok && player.cash - check.cost >= reserve) {
          return { type: 'BUILD_PROPERTY', spaceIndex: prop.spaceIndex };
        }
      }

      return { type: 'ROLL_DICE' };
    }

    case 'POST_ROLL': {
      // Build if flush with cash
      for (const prop of getPlayerProperties(state, player.id)) {
        const check = canBuildOnProperty(state, player.id, prop.spaceIndex);
        if (check.ok && player.cash - check.cost >= reserve) {
          return { type: 'BUILD_PROPERTY', spaceIndex: prop.spaceIndex };
        }
      }
      if (state.canRollAgain && !player.inDetention) {
        return { type: 'ROLL_DICE' };
      }
      return { type: 'END_TURN' };
    }

    default:
      return null;
  }
}
