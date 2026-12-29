import {
  BOARD_SPACES,
  DETENTION_FINE,
  DETENTION_INDEX,
  GO_TO_DETENTION_INDEX,
  MAX_DETENTION_TURNS,
  START_SALARY,
  STARTING_CASH,
  TRANSIT_INDICES,
  UTILITY_INDICES,
  isOwnableSpace,
} from './boardData';
import type { BoardThemeDefinition } from './boardGenerator';
import { ALL_CARDS_BY_ID, CIVIC_CARDS, PULSE_CARDS, shuffleIds } from './cardsData';
import {
  calculateRent,
  canBuildOnProperty,
  canMortgageProperty,
  canSellBuilding,
  canUnmortgageProperty,
  districtHasAnyBuildings,
  getActivePlayers,
  getCurrentPlayer,
  getMinAuctionBid,
  getPlayerById,
  getPlayerProperties,
  getTotalRepairCost,
  getUnmortgageCost,
} from './rules';
import {
  ActionResult,
  GameAction,
  GameEvent,
  GameMode,
  GamePhase,
  GameState,
  LogEntry,
  PlayerConfig,
  PlayerState,
  PropertyState,
} from './types';

function cloneState(state: GameState): GameState {
  const properties: Record<number, PropertyState> = {};
  for (const [k, v] of Object.entries(state.properties)) {
    properties[Number(k)] = { ...v };
  }
  return {
    ...state,
    players: state.players.map((p) => ({ ...p, stats: { ...p.stats } })),
    properties,
    lastDice: state.lastDice ? [state.lastDice[0], state.lastDice[1]] : null,
    activeCard: state.activeCard ? { ...state.activeCard } : null,
    auction: state.auction
      ? {
          ...state.auction,
          eligiblePlayerIds: [...state.auction.eligiblePlayerIds],
          passedPlayerIds: [...state.auction.passedPlayerIds],
        }
      : null,
    pendingTrade: state.pendingTrade
      ? {
          ...state.pendingTrade,
          offerProperties: [...state.pendingTrade.offerProperties],
          requestProperties: [...state.pendingTrade.requestProperties],
        }
      : null,
    pendingDebt: state.pendingDebt ? { ...state.pendingDebt } : null,
    pulseDeck: [...state.pulseDeck],
    civicDeck: [...state.civicDeck],
    log: [...state.log],
  };
}

function addLog(
  state: GameState,
  message: string,
  tone: LogEntry['tone'] = 'info',
  playerId?: string
): void {
  state.log.push({
    id: state.nextLogId++,
    turn: state.turnNumber,
    playerId,
    message,
    tone,
  });
  if (state.log.length > 80) {
    state.log = state.log.slice(-80);
  }
}

export function createInitialGame(
  mode: GameMode,
  playerConfigs: PlayerConfig[],
  options?: {
    rng?: () => number;
    hotseatHandoffEnabled?: boolean;
    boardTheme?: BoardThemeDefinition | null;
    rollForOrder?: boolean;
  }
): GameState {
  const rng = options?.rng ?? Math.random;
  if (playerConfigs.length < 2 || playerConfigs.length > 6) {
    throw new Error('City Tycoon 3D requires between 2 and 6 players.');
  }

  const players: PlayerState[] = playerConfigs.map((cfg) => ({
    id: cfg.id,
    name: cfg.name.trim() || 'Player',
    token: cfg.token,
    color: cfg.color,
    isAI: cfg.isAI,
    aiDifficulty: cfg.aiDifficulty ?? 'normal',
    cash: STARTING_CASH,
    position: 0,
    inDetention: false,
    detentionTurns: 0,
    detentionPasses: 0,
    consecutiveDoubles: 0,
    bankrupt: false,
    stats: {
      rentCollected: 0,
      rentPaid: 0,
      propertiesBought: 0,
      housesBuilt: 0,
      hotelsBuilt: 0,
      timesInDetention: 0,
      passedStartCount: 0,
      tradesCompleted: 0,
    },
  }));

  // Roll two dice for each player at match start to determine turn order when enabled
  const shouldRollForOrder = Boolean(options?.rollForOrder);
  const orderRolls = shouldRollForOrder
    ? players.map((player, index) => {
        const d1 = 1 + Math.floor(rng() * 6);
        const d2 = 1 + Math.floor(rng() * 6);
        return { player, index, d1, d2, total: d1 + d2 };
      })
    : players.map((player, index) => ({ player, index, d1: 0, d2: 0, total: 0 }));
  if (shouldRollForOrder) {
    orderRolls.sort((a, b) => (b.total !== a.total ? b.total - a.total : a.index - b.index));
  }
  const sortedPlayers = orderRolls.map((r) => r.player);

  const properties: Record<number, PropertyState> = {};
  for (const space of BOARD_SPACES) {
    if (isOwnableSpace(space)) {
      properties[space.index] = {
        spaceIndex: space.index,
        ownerId: null,
        level: 0,
        mortgaged: false,
      };
    }
  }

  const humanCount = players.filter((p) => !p.isAI).length;
  const startPhase: GamePhase =
    mode === 'hotseat' && humanCount > 1 && (options?.hotseatHandoffEnabled ?? false)
      ? 'HANDOFF'
      : 'PRE_ROLL';

  const state: GameState = {
    version: 1,
    mode,
    phase: startPhase,
    previousPhase: null,
    turnNumber: 1,
    currentPlayerIndex: 0,
    players: sortedPlayers,
    properties,
    lastDice: null,
    doublesCount: 0,
    canRollAgain: false,
    hasRolledThisTurn: false,
    pendingPurchaseSpace: null,
    activeCard: null,
    auction: null,
    pendingTrade: null,
    pendingDebt: null,
    pulseDeck: shuffleIds(PULSE_CARDS.map((c) => c.id), rng),
    civicDeck: shuffleIds(CIVIC_CARDS.map((c) => c.id), rng),
    winnerId: null,
    log: [],
    nextLogId: 1,
    nextTradeId: 1,
    hotseatHandoffEnabled: options?.hotseatHandoffEnabled ?? false,
    themeId: options?.boardTheme?.id ?? 'harborview-classic',
    themeName: options?.boardTheme?.name ?? 'Harborview Metropolis',
    boardTheme: options?.boardTheme ?? null,
  };

  if (shouldRollForOrder) {
    const rollSummary = orderRolls.map((r) => `${r.player.name} (${r.d1}+${r.d2}=${r.total})`).join(', ');
    addLog(
      state,
      `Бросок кубиков за очередность: ${rollSummary}. Первым ходит ${sortedPlayers[0].name}!`,
      'event',
      sortedPlayers[0].id
    );
  } else {
    addLog(
      state,
      `Welcome to ${state.themeName}! ${sortedPlayers[0].name} rolls first.`,
      'event',
      sortedPlayers[0].id
    );
  }
  return state;
}

function sendPlayerToDetention(state: GameState, player: PlayerState, events: GameEvent[], reason: string): void {
  const from = player.position;
  player.position = DETENTION_INDEX;
  player.inDetention = true;
  player.detentionTurns = 0;
  player.consecutiveDoubles = 0;
  player.stats.timesInDetention += 1;
  state.canRollAgain = false;
  state.doublesCount = 0;
  state.pendingPurchaseSpace = null;
  events.push({ type: 'ENTERED_DETENTION', playerId: player.id, from, reason });
  addLog(state, `${player.name} was sent to Detention Plaza (${reason}).`, 'negative', player.id);
}

function chargePlayer(
  state: GameState,
  debtor: PlayerState,
  creditor: PlayerState | null,
  amount: number,
  reason: string,
  events: GameEvent[],
  spaceIndex?: number
): void {
  if (amount <= 0 || debtor.bankrupt) return;

  // Игрок-человек всегда подтверждает и оплачивает все счета вручную через панель оплаты.
  // Автоматическое списание оставлено только для ИИ, чтобы ходы ботов не застревали.
  if (debtor.isAI && debtor.cash >= amount) {
    debtor.cash -= amount;
    if (creditor && !creditor.bankrupt) {
      creditor.cash += amount;
      if (spaceIndex !== undefined && reason === 'Rent') {
        debtor.stats.rentPaid += amount;
        creditor.stats.rentCollected += amount;
        events.push({ type: 'RENT_PAID', fromId: debtor.id, toId: creditor.id, spaceIndex, amount });
      } else {
        events.push({ type: 'CASH_CHANGE', playerId: debtor.id, amount: -amount, reason, spaceIndex });
        events.push({ type: 'CASH_CHANGE', playerId: creditor.id, amount, reason, spaceIndex });
      }
      addLog(state, `${debtor.name} paid $${amount} to ${creditor.name} (${reason}).`, 'negative', debtor.id);
    } else {
      if (spaceIndex !== undefined && reason === 'Tax') {
        events.push({ type: 'TAX_PAID', playerId: debtor.id, spaceIndex, amount });
      } else {
        events.push({ type: 'CASH_CHANGE', playerId: debtor.id, amount: -amount, reason, spaceIndex });
      }
      addLog(state, `${debtor.name} paid $${amount} (${reason}).`, 'negative', debtor.id);
    }
    return;
  }

  // Переводим в режим ручной оплаты (или поиска средств при нехватке денег)
  state.pendingDebt = {
    debtorId: debtor.id,
    creditorId: creditor ? creditor.id : null,
    amount,
    reason,
  };
  state.previousPhase = state.phase === 'DEBT_RESOLUTION' ? state.previousPhase : 'POST_ROLL';
  state.phase = 'DEBT_RESOLUTION';
  addLog(
    state,
    debtor.cash >= amount
      ? `${debtor.name} must pay $${amount} for ${reason}. Confirm payment manually.`
      : `${debtor.name} needs $${amount} for ${reason} (has $${debtor.cash}). Raise funds or declare bankruptcy.`,
    'negative',
    debtor.id
  );
}

function checkForWinner(state: GameState, events: GameEvent[]): boolean {
  const active = getActivePlayers(state);
  if (active.length === 1) {
    state.winnerId = active[0].id;
    state.phase = 'GAME_OVER';
    events.push({ type: 'GAME_WON', winnerId: active[0].id });
    addLog(state, `${active[0].name} wins City Tycoon 3D!`, 'event', active[0].id);
    return true;
  }
  return false;
}

function advanceTurnToNextActivePlayer(state: GameState, events: GameEvent[]): void {
  if (checkForWinner(state, events)) return;

  const total = state.players.length;
  let nextIdx = state.currentPlayerIndex;
  for (let i = 0; i < total; i++) {
    nextIdx = (nextIdx + 1) % total;
    if (!state.players[nextIdx].bankrupt) break;
  }

  state.currentPlayerIndex = nextIdx;
  state.turnNumber += 1;
  state.doublesCount = 0;
  state.canRollAgain = false;
  for (const p of state.players) {
    p.consecutiveDoubles = 0;
  }
  state.hasRolledThisTurn = false;
  state.pendingPurchaseSpace = null;
  state.activeCard = null;
  state.auction = null;
  state.pendingTrade = null;
  state.pendingDebt = null;

  const nextPlayer = state.players[nextIdx];
  const humanCount = getActivePlayers(state).filter((p) => !p.isAI).length;
  if (state.mode === 'hotseat' && !nextPlayer.isAI && humanCount > 1 && state.hotseatHandoffEnabled) {
    state.phase = 'HANDOFF';
  } else {
    state.phase = 'PRE_ROLL';
  }
  addLog(state, `Turn ${state.turnNumber}: ${nextPlayer.name}'s turn.`, 'info', nextPlayer.id);
}

function executeBankruptcy(
  state: GameState,
  debtor: PlayerState,
  creditorId: string | null,
  events: GameEvent[]
): void {
  const creditor = creditorId ? getPlayerById(state, creditorId) : undefined;
  debtor.bankrupt = true;
  const remainingCash = debtor.cash;
  debtor.cash = 0;

  const ownedProps = getPlayerProperties(state, debtor.id);
  for (const prop of ownedProps) {
    if (creditor && !creditor.bankrupt) {
      prop.ownerId = creditor.id;
    } else {
      prop.ownerId = null;
      prop.level = 0;
      prop.mortgaged = false;
    }
  }

  if (creditor && !creditor.bankrupt) {
    creditor.cash += remainingCash;
    creditor.detentionPasses += debtor.detentionPasses;
  }
  debtor.detentionPasses = 0;
  state.pendingDebt = null;

  events.push({ type: 'PLAYER_BANKRUPT', playerId: debtor.id, creditorId });
  addLog(
    state,
    creditor
      ? `${debtor.name} went bankrupt! Assets transferred to ${creditor.name}.`
      : `${debtor.name} went bankrupt! Properties returned to the City Bank.`,
    'negative',
    debtor.id
  );

  if (!checkForWinner(state, events)) {
    advanceTurnToNextActivePlayer(state, events);
  }
}

function movePlayerTo(
  state: GameState,
  player: PlayerState,
  destination: number,
  collectStartIfPassed: boolean,
  events: GameEvent[]
): void {
  const from = player.position;
  const to = ((destination % 40) + 40) % 40;
  const wrapped = collectStartIfPassed && to < from;
  player.position = to;

  events.push({ type: 'TOKEN_MOVED', playerId: player.id, from, to, viaWrap: wrapped });

  if (wrapped) {
    player.cash += START_SALARY;
    player.stats.passedStartCount += 1;
    events.push({ type: 'PASSED_START', playerId: player.id, amount: START_SALARY });
    addLog(state, `${player.name} passed Start Avenue and collected $${START_SALARY}!`, 'positive', player.id);
  }
}

function drawCard(state: GameState, deckType: 'pulse' | 'civic', player: PlayerState, events: GameEvent[]): void {
  const deck = deckType === 'pulse' ? state.pulseDeck : state.civicDeck;
  if (deck.length === 0) {
    const source = deckType === 'pulse' ? PULSE_CARDS : CIVIC_CARDS;
    deck.push(...source.map((c) => c.id));
  }
  const cardId = deck.shift()!;
  deck.push(cardId);
  const card = ALL_CARDS_BY_ID[cardId];
  state.activeCard = { card, playerId: player.id };
  state.phase = 'CARD_REVEAL';
  events.push({ type: 'CARD_DRAWN', playerId: player.id, card });
  addLog(state, `${player.name} drew ${deckType === 'pulse' ? 'Metro Pulse' : 'Civic Chest'}: "${card.title}"`, 'event', player.id);
}

function resolveLanding(
  state: GameState,
  player: PlayerState,
  events: GameEvent[],
  options?: { rentMultiplier?: number; forceUtilityMax?: boolean; allowCardDraw?: boolean }
): void {
  const space = BOARD_SPACES[player.position];
  const rentMultiplier = options?.rentMultiplier ?? 1;
  const allowCardDraw = options?.allowCardDraw ?? true;
  const diceTotal = state.lastDice ? state.lastDice[0] + state.lastDice[1] : 7;

  state.phase = 'POST_ROLL';

  if (space.type === 'start') {
    addLog(state, `${player.name} landed on Start Avenue.`, 'positive', player.id);
    return;
  }

  if (space.type === 'detention') {
    addLog(state, `${player.name} is just visiting Detention Plaza.`, 'info', player.id);
    return;
  }

  if (space.type === 'plaza') {
    addLog(state, `${player.name} relaxes at Free Parking.`, 'info', player.id);
    return;
  }

  if (space.type === 'go_to_detention') {
    sendPlayerToDetention(state, player, events, 'Go to Detention space');
    return;
  }

  if (space.type === 'tax' && space.taxAmount) {
    chargePlayer(state, player, null, space.taxAmount, 'Tax', events, space.index);
    return;
  }

  if ((space.type === 'pulse' || space.type === 'civic') && allowCardDraw) {
    drawCard(state, space.type, player, events);
    return;
  }

  if (isOwnableSpace(space)) {
    const prop = state.properties[space.index];
    if (!prop.ownerId) {
      state.pendingPurchaseSpace = space.index;
      state.phase = 'BUY_OR_AUCTION';
      addLog(state, `${player.name} landed on unowned ${space.name} ($${space.price}).`, 'info', player.id);
      return;
    }

    if (prop.ownerId === player.id) {
      addLog(state, `${player.name} visited their own property, ${space.name}.`, 'info', player.id);
      return;
    }

    const owner = getPlayerById(state, prop.ownerId);
    if (!owner || owner.bankrupt) return;

    if (prop.mortgaged) {
      addLog(state, `${space.name} is mortgaged — no rent owed.`, 'info', player.id);
      return;
    }

    const rent = options?.forceUtilityMax && space.type === 'utility'
      ? Math.max(1, diceTotal) * 10
      : calculateRent(state, space.index, diceTotal, rentMultiplier);

    chargePlayer(state, player, owner, rent, 'Rent', events, space.index);
  }
}

function advanceAuctionBidder(state: GameState): void {
  if (!state.auction) return;
  const { eligiblePlayerIds, passedPlayerIds } = state.auction;
  const total = eligiblePlayerIds.length;
  for (let i = 1; i <= total; i++) {
    const idx = (state.auction.currentBidderIndex + i) % total;
    const pid = eligiblePlayerIds[idx];
    const p = getPlayerById(state, pid);
    if (p && !p.bankrupt && !passedPlayerIds.includes(pid)) {
      state.auction.currentBidderIndex = idx;
      return;
    }
  }
}

function finalizeAuctionIfDone(state: GameState, events: GameEvent[]): void {
  const auction = state.auction;
  if (!auction) return;

  const remaining = auction.eligiblePlayerIds.filter((pid) => {
    const p = getPlayerById(state, pid);
    return p && !p.bankrupt && !auction.passedPlayerIds.includes(pid);
  });

  if (remaining.length === 0 || (remaining.length === 1 && auction.highestBidderId === remaining[0])) {
    const space = BOARD_SPACES[auction.spaceIndex];
    if (auction.highestBidderId) {
      const winner = getPlayerById(state, auction.highestBidderId);
      if (winner) {
        winner.cash -= auction.highestBid;
        winner.stats.propertiesBought += 1;
        state.properties[auction.spaceIndex].ownerId = winner.id;
        events.push({
          type: 'AUCTION_WON',
          playerId: winner.id,
          spaceIndex: auction.spaceIndex,
          amount: auction.highestBid,
        });
        addLog(
          state,
          `${winner.name} won the auction for ${space.name} at $${auction.highestBid}!`,
          'positive',
          winner.id
        );
      }
    } else {
      addLog(state, `No bids for ${space.name}. It stays unowned.`, 'info');
    }
    state.auction = null;
    state.pendingPurchaseSpace = null;
    state.phase = 'POST_ROLL';
  }
}

function startAuctionForSpace(state: GameState, spaceIndex: number): void {
  const eligible = getActivePlayers(state).map((p) => p.id);
  const startIdx = Math.max(0, eligible.indexOf(getCurrentPlayer(state).id));
  state.auction = {
    spaceIndex,
    highestBid: 0,
    highestBidderId: null,
    eligiblePlayerIds: eligible,
    currentBidderIndex: startIdx,
    passedPlayerIds: [],
  };
  state.phase = 'AUCTION';
  addLog(state, `Auction started for ${BOARD_SPACES[spaceIndex].name}!`, 'event');
}

function rollDie(rng: () => number): number {
  return Math.floor(rng() * 6) + 1;
}

export function applyGameAction(
  prevState: GameState,
  action: GameAction,
  rng: () => number = Math.random
): ActionResult {
  const state = cloneState(prevState);
  const events: GameEvent[] = [];

  if (state.phase === 'GAME_OVER') {
    return { state: prevState, events: [], error: 'The game is already over.' };
  }

  const current = getCurrentPlayer(state);

  switch (action.type) {
    case 'CONFIRM_HANDOFF': {
      if (state.phase !== 'HANDOFF') return { state: prevState, events, error: 'Not awaiting handoff.' };
      state.phase = 'PRE_ROLL';
      return { state, events };
    }

    case 'PAY_DETENTION_FINE': {
      if (state.phase !== 'PRE_ROLL' || !current.inDetention) {
        return { state: prevState, events, error: 'Not in Detention.' };
      }
      if (current.cash < DETENTION_FINE) {
        return { state: prevState, events, error: `Need $${DETENTION_FINE} to pay the fine.` };
      }
      current.cash -= DETENTION_FINE;
      current.inDetention = false;
      current.detentionTurns = 0;
      events.push({ type: 'EXITED_DETENTION', playerId: current.id, method: 'fine' });
      events.push({ type: 'CASH_CHANGE', playerId: current.id, amount: -DETENTION_FINE, reason: 'Detention fine', spaceIndex: DETENTION_INDEX });
      addLog(state, `${current.name} paid $${DETENTION_FINE} and left Detention Plaza.`, 'info', current.id);
      return { state, events };
    }

    case 'USE_DETENTION_PASS': {
      if (state.phase !== 'PRE_ROLL' || !current.inDetention) {
        return { state: prevState, events, error: 'Not in Detention.' };
      }
      if (current.detentionPasses <= 0) {
        return { state: prevState, events, error: 'No release pass available.' };
      }
      current.detentionPasses -= 1;
      current.inDetention = false;
      current.detentionTurns = 0;
      events.push({ type: 'EXITED_DETENTION', playerId: current.id, method: 'pass' });
      addLog(state, `${current.name} used a Release Pass and exited Detention Plaza!`, 'positive', current.id);
      return { state, events };
    }

    case 'ROLL_DICE': {
      if (state.phase !== 'PRE_ROLL' && !(state.phase === 'POST_ROLL' && state.canRollAgain)) {
        return { state: prevState, events, error: 'Cannot roll dice right now.' };
      }

      const d1 = rollDie(rng);
      const d2 = rollDie(rng);
      const total = d1 + d2;
      const isDouble = d1 === d2;

      state.lastDice = [d1, d2];
      state.hasRolledThisTurn = true;
      state.canRollAgain = false;
      events.push({ type: 'DICE_ROLLED', playerId: current.id, dice: [d1, d2], isDouble });
      addLog(
        state,
        `${current.name} rolled ${d1} + ${d2} = ${total}${isDouble ? ' (DOUBLES!)' : ''}.`,
        'info',
        current.id
      );

      // Detention roll logic
      if (current.inDetention) {
        if (isDouble) {
          current.inDetention = false;
          current.detentionTurns = 0;
          current.consecutiveDoubles = 0;
          state.doublesCount = 0;
          state.canRollAgain = false;
          events.push({ type: 'EXITED_DETENTION', playerId: current.id, method: 'doubles' });
          addLog(state, `${current.name} rolled doubles and escaped Detention Plaza!`, 'positive', current.id);
          movePlayerTo(state, current, current.position + total, true, events);
          resolveLanding(state, current, events);
          return { state, events };
        }

        current.detentionTurns += 1;
        current.consecutiveDoubles = 0;
        state.doublesCount = 0;
        if (current.detentionTurns >= MAX_DETENTION_TURNS) {
          current.inDetention = false;
          current.detentionTurns = 0;
          events.push({ type: 'EXITED_DETENTION', playerId: current.id, method: 'forced_fine' });
          addLog(state, `${current.name} served 3 turns and must pay $${DETENTION_FINE} to move.`, 'negative', current.id);
          movePlayerTo(state, current, current.position + total, true, events);
          resolveLanding(state, current, events);
          if (state.pendingDebt && (state.phase as GamePhase) === 'DEBT_RESOLUTION') {
            state.pendingDebt.amount += DETENTION_FINE;
            state.pendingDebt.reason += ' + Detention fine';
          } else {
            chargePlayer(state, current, null, DETENTION_FINE, 'Detention fine', events, DETENTION_INDEX);
          }
          return { state, events };
        }

        state.phase = 'POST_ROLL';
        addLog(
          state,
          `${current.name} stayed in Detention Plaza (attempt ${current.detentionTurns}/${MAX_DETENTION_TURNS}).`,
          'info',
          current.id
        );
        return { state, events };
      }

      // Standard three-consecutive-doubles check (tracked per player & on turn state)
      if (isDouble) {
        const nextDoubles = Math.max(state.doublesCount, current.consecutiveDoubles ?? 0) + 1;
        state.doublesCount = nextDoubles;
        current.consecutiveDoubles = nextDoubles;
        if (nextDoubles >= 3) {
          sendPlayerToDetention(state, current, events, '3 doubles in a row');
          state.phase = 'POST_ROLL';
          return { state, events };
        }
        state.canRollAgain = true;
      } else {
        state.doublesCount = 0;
        current.consecutiveDoubles = 0;
        state.canRollAgain = false;
      }

      movePlayerTo(state, current, current.position + total, true, events);
      resolveLanding(state, current, events);
      return { state, events };
    }

    case 'BUY_PROPERTY': {
      if (state.phase !== 'BUY_OR_AUCTION' || state.pendingPurchaseSpace === null) {
        return { state: prevState, events, error: 'No property available to buy.' };
      }
      const space = BOARD_SPACES[state.pendingPurchaseSpace];
      const prop = state.properties[state.pendingPurchaseSpace];
      const price = space.price ?? 0;
      if (prop.ownerId) {
        return { state: prevState, events, error: 'Property is already owned.' };
      }
      if (current.cash < price) {
        return { state: prevState, events, error: `Insufficient funds ($${price} needed).` };
      }

      current.cash -= price;
      current.stats.propertiesBought += 1;
      prop.ownerId = current.id;
      state.pendingPurchaseSpace = null;
      state.phase = 'POST_ROLL';

      events.push({ type: 'PROPERTY_BOUGHT', playerId: current.id, spaceIndex: space.index, price });
      addLog(state, `${current.name} purchased ${space.name} for $${price}!`, 'positive', current.id);
      return { state, events };
    }

    case 'START_AUCTION': {
      if (state.phase !== 'BUY_OR_AUCTION' || state.pendingPurchaseSpace === null) {
        return { state: prevState, events, error: 'No property to auction.' };
      }
      startAuctionForSpace(state, state.pendingPurchaseSpace);
      return { state, events };
    }

    case 'PLACE_BID': {
      if (state.phase !== 'AUCTION' || !state.auction) {
        return { state: prevState, events, error: 'No active auction.' };
      }
      const bidderId = state.auction.eligiblePlayerIds[state.auction.currentBidderIndex];
      const bidder = getPlayerById(state, bidderId);
      const minBid = getMinAuctionBid(state);
      if (!bidder || bidder.bankrupt) {
        return { state: prevState, events, error: 'Invalid bidder.' };
      }
      if (action.amount < minBid) {
        return { state: prevState, events, error: `Bid must be at least $${minBid}.` };
      }
      if (bidder.cash < action.amount) {
        return { state: prevState, events, error: `Not enough cash to bid $${action.amount}.` };
      }

      state.auction.highestBid = action.amount;
      state.auction.highestBidderId = bidder.id;
      addLog(state, `${bidder.name} bid $${action.amount}.`, 'info', bidder.id);
      advanceAuctionBidder(state);
      finalizeAuctionIfDone(state, events);
      return { state, events };
    }

    case 'PASS_AUCTION': {
      if (state.phase !== 'AUCTION' || !state.auction) {
        return { state: prevState, events, error: 'No active auction.' };
      }
      const bidderId = state.auction.eligiblePlayerIds[state.auction.currentBidderIndex];
      const bidder = getPlayerById(state, bidderId);
      if (!state.auction.passedPlayerIds.includes(bidderId)) {
        state.auction.passedPlayerIds.push(bidderId);
      }
      if (bidder) {
        addLog(state, `${bidder.name} passed on the auction.`, 'info', bidder.id);
      }
      advanceAuctionBidder(state);
      finalizeAuctionIfDone(state, events);
      return { state, events };
    }

    case 'ACKNOWLEDGE_CARD': {
      if (state.phase !== 'CARD_REVEAL' || !state.activeCard) {
        return { state: prevState, events, error: 'No active card.' };
      }
      const { card, playerId } = state.activeCard;
      const player = getPlayerById(state, playerId);
      state.activeCard = null;
      state.phase = 'POST_ROLL';

      if (!player || player.bankrupt) return { state, events };

      const eff = card.effect;
      switch (eff.kind) {
        case 'cash':
          if (eff.amount >= 0) {
            player.cash += eff.amount;
            events.push({ type: 'CASH_CHANGE', playerId: player.id, amount: eff.amount, reason: card.title, spaceIndex: player.position });
            addLog(state, `${player.name} received $${eff.amount} (${card.title}).`, 'positive', player.id);
          } else {
            chargePlayer(state, player, null, Math.abs(eff.amount), card.title, events, player.position);
          }
          break;

        case 'move_to':
          movePlayerTo(state, player, eff.spaceIndex, eff.collectStart, events);
          resolveLanding(state, player, events);
          break;

        case 'move_delta': {
          const target = ((player.position + eff.delta) % 40 + 40) % 40;
          movePlayerTo(state, player, target, false, events);
          resolveLanding(state, player, events);
          break;
        }

        case 'nearest_transit': {
          const next = TRANSIT_INDICES.find((idx) => idx > player.position) ?? TRANSIT_INDICES[0];
          movePlayerTo(state, player, next, true, events);
          resolveLanding(state, player, events, { rentMultiplier: eff.doubleRent ? 2 : 1 });
          break;
        }

        case 'nearest_utility': {
          const next = UTILITY_INDICES.find((idx) => idx > player.position) ?? UTILITY_INDICES[0];
          movePlayerTo(state, player, next, true, events);
          resolveLanding(state, player, events, { forceUtilityMax: true });
          break;
        }

        case 'detention_pass':
          player.detentionPasses += 1;
          addLog(state, `${player.name} kept a Detention Release Pass.`, 'positive', player.id);
          break;

        case 'go_to_detention':
          sendPlayerToDetention(state, player, events, card.title);
          break;

        case 'pay_each_player': {
          const others = getActivePlayers(state).filter((p) => p.id !== player.id);
          const totalOwed = others.length * eff.amount;
          if (player.cash >= totalOwed) {
            for (const other of others) {
              player.cash -= eff.amount;
              other.cash += eff.amount;
              events.push({ type: 'CASH_CHANGE', playerId: other.id, amount: eff.amount, reason: card.title });
            }
            events.push({ type: 'CASH_CHANGE', playerId: player.id, amount: -totalOwed, reason: card.title });
            addLog(state, `${player.name} paid $${eff.amount} to each player ($${totalOwed} total).`, 'negative', player.id);
          } else {
            chargePlayer(state, player, null, totalOwed, card.title, events);
          }
          break;
        }

        case 'collect_each_player': {
          const others = getActivePlayers(state).filter((p) => p.id !== player.id);
          let collected = 0;
          for (const other of others) {
            const paid = Math.min(other.cash, eff.amount);
            other.cash -= paid;
            player.cash += paid;
            collected += paid;
            events.push({ type: 'CASH_CHANGE', playerId: other.id, amount: -paid, reason: card.title });
          }
          if (collected > 0) {
            events.push({ type: 'CASH_CHANGE', playerId: player.id, amount: collected, reason: card.title });
          }
          addLog(state, `${player.name} collected $${collected} from other players.`, 'positive', player.id);
          break;
        }

        case 'repair': {
          const total = getTotalRepairCost(state, player.id, eff.perHouse, eff.perHotel);
          if (total > 0) {
            chargePlayer(state, player, null, total, card.title, events);
          } else {
            addLog(state, `${player.name} has no buildings to repair ($0).`, 'info', player.id);
          }
          break;
        }
      }
      return { state, events };
    }

    case 'BUILD_PROPERTY': {
      const check = canBuildOnProperty(state, current.id, action.spaceIndex);
      if (!check.ok) return { state: prevState, events, error: check.reason };
      const prop = state.properties[action.spaceIndex];
      const space = BOARD_SPACES[action.spaceIndex];
      current.cash -= check.cost;
      prop.level += 1;
      if (prop.level === 5) current.stats.hotelsBuilt += 1;
      else current.stats.housesBuilt += 1;
      events.push({ type: 'BUILDING_CHANGED', playerId: current.id, spaceIndex: space.index, level: prop.level });
      addLog(
        state,
        `${current.name} built a ${prop.level === 5 ? 'Hotel' : `House #${prop.level}`} on ${space.name} (-$${check.cost}).`,
        'positive',
        current.id
      );
      return { state, events };
    }

    case 'SELL_BUILDING': {
      const actorId = state.phase === 'DEBT_RESOLUTION' && state.pendingDebt ? state.pendingDebt.debtorId : current.id;
      const actor = getPlayerById(state, actorId);
      if (!actor) return { state: prevState, events, error: 'Invalid player.' };
      const check = canSellBuilding(state, actor.id, action.spaceIndex);
      if (!check.ok) return { state: prevState, events, error: check.reason };
      const prop = state.properties[action.spaceIndex];
      const space = BOARD_SPACES[action.spaceIndex];
      prop.level -= 1;
      actor.cash += check.refund;
      events.push({ type: 'BUILDING_CHANGED', playerId: actor.id, spaceIndex: space.index, level: prop.level });
      events.push({ type: 'CASH_CHANGE', playerId: actor.id, amount: check.refund, reason: 'Sold building', spaceIndex: space.index });
      addLog(state, `${actor.name} sold a building on ${space.name} (+$${check.refund}).`, 'info', actor.id);
      return { state, events };
    }

    case 'MORTGAGE_PROPERTY': {
      const actorId = state.phase === 'DEBT_RESOLUTION' && state.pendingDebt ? state.pendingDebt.debtorId : current.id;
      const actor = getPlayerById(state, actorId);
      if (!actor) return { state: prevState, events, error: 'Invalid player.' };
      const check = canMortgageProperty(state, actor.id, action.spaceIndex);
      if (!check.ok) return { state: prevState, events, error: check.reason };
      const prop = state.properties[action.spaceIndex];
      const space = BOARD_SPACES[action.spaceIndex];
      prop.mortgaged = true;
      actor.cash += check.value;
      events.push({ type: 'CASH_CHANGE', playerId: actor.id, amount: check.value, reason: 'Mortgage', spaceIndex: space.index });
      addLog(state, `${actor.name} mortgaged ${space.name} for $${check.value}.`, 'info', actor.id);
      return { state, events };
    }

    case 'UNMORTGAGE_PROPERTY': {
      const check = canUnmortgageProperty(state, current.id, action.spaceIndex);
      if (!check.ok) return { state: prevState, events, error: check.reason };
      const prop = state.properties[action.spaceIndex];
      const space = BOARD_SPACES[action.spaceIndex];
      const cost = getUnmortgageCost(action.spaceIndex);
      prop.mortgaged = false;
      current.cash -= cost;
      events.push({ type: 'CASH_CHANGE', playerId: current.id, amount: -cost, reason: 'Unmortgage', spaceIndex: space.index });
      addLog(state, `${current.name} unmortgaged ${space.name} for $${cost}.`, 'positive', current.id);
      return { state, events };
    }

    case 'PROPOSE_TRADE': {
      if (state.phase !== 'PRE_ROLL' && state.phase !== 'POST_ROLL') {
        return { state: prevState, events, error: 'Trades can only be proposed before rolling or before ending your turn.' };
      }
      const { offer } = action;
      const from = getPlayerById(state, offer.fromPlayerId);
      const to = getPlayerById(state, offer.toPlayerId);
      if (!from || !to || from.bankrupt || to.bankrupt || from.id === to.id) {
        return { state: prevState, events, error: 'Invalid trade participants.' };
      }
      if (offer.offerCash < 0 || offer.requestCash < 0 || offer.offerCash > from.cash || offer.requestCash > to.cash) {
        return { state: prevState, events, error: 'Invalid cash amount in trade offer.' };
      }
      if (offer.offerPasses > from.detentionPasses || offer.requestPasses > to.detentionPasses) {
        return { state: prevState, events, error: 'Insufficient Release Passes for trade.' };
      }
      const hasContent =
        offer.offerCash > 0 ||
        offer.requestCash > 0 ||
        offer.offerProperties.length > 0 ||
        offer.requestProperties.length > 0 ||
        offer.offerPasses > 0 ||
        offer.requestPasses > 0;
      if (!hasContent) {
        return { state: prevState, events, error: 'Add at least one item to trade.' };
      }
      for (const idx of offer.offerProperties) {
        if (state.properties[idx]?.ownerId !== from.id || districtHasAnyBuildings(state, idx)) {
          return { state: prevState, events, error: 'Offered properties must be owned and have no district buildings.' };
        }
      }
      for (const idx of offer.requestProperties) {
        if (state.properties[idx]?.ownerId !== to.id || districtHasAnyBuildings(state, idx)) {
          return { state: prevState, events, error: 'Requested properties must be owned by recipient and have no district buildings.' };
        }
      }

      state.previousPhase = state.phase;
      state.pendingTrade = { ...offer, id: `trade_${state.nextTradeId++}` };
      state.phase = 'TRADE_PENDING';
      addLog(state, `${from.name} proposed a trade to ${to.name}.`, 'event', from.id);
      return { state, events };
    }

    case 'RESPOND_TRADE': {
      if (state.phase !== 'TRADE_PENDING' || !state.pendingTrade) {
        return { state: prevState, events, error: 'No pending trade offer.' };
      }
      const trade = state.pendingTrade;
      const from = getPlayerById(state, trade.fromPlayerId);
      const to = getPlayerById(state, trade.toPlayerId);
      const returnPhase = state.previousPhase ?? 'POST_ROLL';
      state.pendingTrade = null;
      state.phase = returnPhase;
      state.previousPhase = null;

      if (!from || !to) return { state, events };

      if (!action.accept) {
        addLog(state, `${to.name} declined ${from.name}'s trade offer.`, 'info', to.id);
        return { state, events };
      }

      // Execute trade atomically
      from.cash = from.cash - trade.offerCash + trade.requestCash;
      to.cash = to.cash - trade.requestCash + trade.offerCash;
      from.detentionPasses = from.detentionPasses - trade.offerPasses + trade.requestPasses;
      to.detentionPasses = to.detentionPasses - trade.requestPasses + trade.offerPasses;
      for (const idx of trade.offerProperties) state.properties[idx].ownerId = to.id;
      for (const idx of trade.requestProperties) state.properties[idx].ownerId = from.id;
      from.stats.tradesCompleted += 1;
      to.stats.tradesCompleted += 1;

      events.push({ type: 'TRADE_COMPLETED', fromId: from.id, toId: to.id });
      addLog(state, `${from.name} and ${to.name} completed a trade!`, 'positive', to.id);
      return { state, events };
    }

    case 'CANCEL_TRADE': {
      if (state.phase !== 'TRADE_PENDING' || !state.pendingTrade) {
        return { state: prevState, events, error: 'No pending trade.' };
      }
      state.pendingTrade = null;
      state.phase = state.previousPhase ?? 'POST_ROLL';
      state.previousPhase = null;
      addLog(state, `Trade offer cancelled.`, 'info');
      return { state, events };
    }

    case 'EXPIRE_TRADE': {
      // Idempotent: an offer that is already resolved (or a stale timer id) is a silent no-op,
      // so an expired offer can never be accepted or double-resolved later.
      if (state.phase !== 'TRADE_PENDING' || !state.pendingTrade) {
        return { state: prevState, events };
      }
      if (state.pendingTrade.id !== action.tradeId) {
        return { state: prevState, events };
      }
      const trade = state.pendingTrade;
      const from = getPlayerById(state, trade.fromPlayerId);
      const to = getPlayerById(state, trade.toPlayerId);
      state.pendingTrade = null;
      state.phase = state.previousPhase ?? 'POST_ROLL';
      state.previousPhase = null;
      events.push({ type: 'TRADE_EXPIRED', fromId: trade.fromPlayerId, toId: trade.toPlayerId });
      addLog(
        state,
        `${from?.name ?? 'Player'}'s trade offer to ${to?.name ?? 'Player'} expired and was automatically rejected.`,
        'event',
        trade.toPlayerId
      );
      return { state, events };
    }

    case 'SETTLE_DEBT': {
      if (state.phase !== 'DEBT_RESOLUTION' || !state.pendingDebt) {
        return { state: prevState, events, error: 'No debt to settle.' };
      }
      const debt = state.pendingDebt;
      const debtor = getPlayerById(state, debt.debtorId);
      const creditor = debt.creditorId ? getPlayerById(state, debt.creditorId) : null;
      if (!debtor || debtor.cash < debt.amount) {
        return { state: prevState, events, error: `Still short $${debt.amount - (debtor?.cash ?? 0)}.` };
      }
      debtor.cash -= debt.amount;
      if (creditor && !creditor.bankrupt) {
        creditor.cash += debt.amount;
        if (debt.reason === 'Rent') {
          debtor.stats.rentPaid += debt.amount;
          creditor.stats.rentCollected += debt.amount;
        }
      }
      state.pendingDebt = null;
      state.phase = 'POST_ROLL';
      events.push({ type: 'CASH_CHANGE', playerId: debtor.id, amount: -debt.amount, reason: debt.reason });
      addLog(state, `${debtor.name} settled their $${debt.amount} debt (${debt.reason}).`, 'positive', debtor.id);
      return { state, events };
    }

    case 'DECLARE_BANKRUPTCY': {
      const targetId = state.phase === 'DEBT_RESOLUTION' && state.pendingDebt ? state.pendingDebt.debtorId : current.id;
      const creditorId = state.phase === 'DEBT_RESOLUTION' && state.pendingDebt ? state.pendingDebt.creditorId : null;
      const debtor = getPlayerById(state, targetId);
      if (!debtor || debtor.bankrupt) return { state: prevState, events, error: 'Player already bankrupt.' };
      executeBankruptcy(state, debtor, creditorId, events);
      return { state, events };
    }

    case 'END_TURN': {
      if (state.phase !== 'POST_ROLL') {
        return { state: prevState, events, error: 'Resolve pending actions before ending your turn.' };
      }
      if (state.canRollAgain && !current.inDetention) {
        return { state: prevState, events, error: 'You rolled doubles — roll again!' };
      }
      advanceTurnToNextActivePlayer(state, events);
      return { state, events };
    }
  }
}

export { GO_TO_DETENTION_INDEX };
