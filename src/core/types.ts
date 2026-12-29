import type { BoardThemeDefinition } from './boardGenerator';

export type DistrictId =
  | 'harbor'
  | 'market'
  | 'arts'
  | 'parkside'
  | 'midtown'
  | 'uptown'
  | 'civic'
  | 'skyline';

export type TokenId =
  | 'roadster'
  | 'sportscar'
  | 'crown'
  | 'rocket'
  | 'airplane'
  | 'yacht'
  | 'robot'
  | 'astronaut'
  | 'dragon'
  | 'cat'
  | 'dog'
  | 'penguin'
  | 'trophy'
  | 'helicopter'
  | 'hovercar'
  | 'tram'
  | 'airship'
  | 'tophat';

export type AIDifficulty = 'easy' | 'normal' | 'strategic';

export type SpaceType =
  | 'start'
  | 'property'
  | 'transit'
  | 'utility'
  | 'tax'
  | 'pulse'
  | 'civic'
  | 'detention'
  | 'plaza'
  | 'go_to_detention';

/** Original (non-logo) badge drawn on themed property tiles. */
export interface BrandBadge {
  companyId: string;
  monogram: string;
  color: string;
  accent: string;
  glyph: number; // 0..3 badge silhouette
  tier: string;
}

export interface BoardSpace {
  index: number;
  brand?: BrandBadge;
  id: string;
  name: string;
  shortName: string;
  type: SpaceType;
  district?: DistrictId;
  color?: string;
  price?: number;
  houseCost?: number;
  mortgageValue?: number;
  rents?: [number, number, number, number, number, number]; // base, 1h, 2h, 3h, 4h, hotel
  taxAmount?: number;
}

export interface PlayerConfig {
  id: string;
  name: string;
  token: TokenId;
  color: string;
  isAI: boolean;
  aiDifficulty?: AIDifficulty;
}

export interface PlayerStats {
  rentCollected: number;
  rentPaid: number;
  propertiesBought: number;
  housesBuilt: number;
  hotelsBuilt: number;
  timesInDetention: number;
  passedStartCount: number;
  tradesCompleted: number;
}

export interface PlayerState {
  id: string;
  name: string;
  token: TokenId;
  color: string;
  isAI: boolean;
  aiDifficulty: AIDifficulty;
  cash: number;
  position: number;
  inDetention: boolean;
  detentionTurns: number;
  detentionPasses: number;
  /** Number of consecutive doubles rolled by this player during the active turn (3 -> immediate Jail). */
  consecutiveDoubles?: number;
  bankrupt: boolean;
  stats: PlayerStats;
}

export interface PropertyState {
  spaceIndex: number;
  ownerId: string | null;
  level: number; // 0 = empty, 1..4 = houses, 5 = hotel
  mortgaged: boolean;
}

export type CardDeckType = 'pulse' | 'civic';

export type CardEffect =
  | { kind: 'cash'; amount: number }
  | { kind: 'move_to'; spaceIndex: number; collectStart: boolean }
  | { kind: 'move_delta'; delta: number }
  | { kind: 'nearest_transit'; doubleRent: boolean }
  | { kind: 'nearest_utility' }
  | { kind: 'detention_pass' }
  | { kind: 'go_to_detention' }
  | { kind: 'pay_each_player'; amount: number }
  | { kind: 'collect_each_player'; amount: number }
  | { kind: 'repair'; perHouse: number; perHotel: number };

export interface CardDefinition {
  id: string;
  deck: CardDeckType;
  title: string;
  description: string;
  effect: CardEffect;
}

export interface ActiveCardState {
  card: CardDefinition;
  playerId: string;
}

export interface AuctionState {
  spaceIndex: number;
  highestBid: number;
  highestBidderId: string | null;
  eligiblePlayerIds: string[];
  currentBidderIndex: number;
  passedPlayerIds: string[];
}

export interface TradeOffer {
  id: string;
  fromPlayerId: string;
  toPlayerId: string;
  offerCash: number;
  requestCash: number;
  offerProperties: number[];
  requestProperties: number[];
  offerPasses: number;
  requestPasses: number;
}

export interface PendingDebt {
  debtorId: string;
  creditorId: string | null; // null = bank
  amount: number;
  reason: string;
}

export interface LogEntry {
  id: number;
  turn: number;
  playerId?: string;
  message: string;
  tone: 'info' | 'positive' | 'negative' | 'event';
}

export type GamePhase =
  | 'HANDOFF'
  | 'PRE_ROLL'
  | 'BUY_OR_AUCTION'
  | 'CARD_REVEAL'
  | 'AUCTION'
  | 'TRADE_PENDING'
  | 'DEBT_RESOLUTION'
  | 'POST_ROLL'
  | 'GAME_OVER';

export type GameMode = 'single' | 'hotseat';

export type GameEvent =
  | { type: 'DICE_ROLLED'; playerId: string; dice: [number, number]; isDouble: boolean }
  | { type: 'TOKEN_MOVED'; playerId: string; from: number; to: number; viaWrap: boolean }
  | { type: 'PASSED_START'; playerId: string; amount: number }
  | { type: 'PROPERTY_BOUGHT'; playerId: string; spaceIndex: number; price: number }
  | { type: 'RENT_PAID'; fromId: string; toId: string; spaceIndex: number; amount: number }
  | { type: 'TAX_PAID'; playerId: string; spaceIndex: number; amount: number }
  | { type: 'CASH_CHANGE'; playerId: string; amount: number; reason: string; spaceIndex?: number }
  | { type: 'CARD_DRAWN'; playerId: string; card: CardDefinition }
  | { type: 'BUILDING_CHANGED'; playerId: string; spaceIndex: number; level: number }
  | { type: 'ENTERED_DETENTION'; playerId: string; from?: number; reason?: string }
  | { type: 'EXITED_DETENTION'; playerId: string; method: string }
  | { type: 'AUCTION_WON'; playerId: string; spaceIndex: number; amount: number }
  | { type: 'TRADE_COMPLETED'; fromId: string; toId: string }
  | { type: 'TRADE_EXPIRED'; fromId: string; toId: string }
  | { type: 'PLAYER_BANKRUPT'; playerId: string; creditorId: string | null }
  | { type: 'GAME_WON'; winnerId: string };

export interface GameState {
  version: number;
  mode: GameMode;
  phase: GamePhase;
  previousPhase: GamePhase | null;
  turnNumber: number;
  currentPlayerIndex: number;
  players: PlayerState[];
  properties: Record<number, PropertyState>;
  lastDice: [number, number] | null;
  doublesCount: number;
  canRollAgain: boolean;
  hasRolledThisTurn: boolean;
  pendingPurchaseSpace: number | null;
  activeCard: ActiveCardState | null;
  auction: AuctionState | null;
  pendingTrade: TradeOffer | null;
  pendingDebt: PendingDebt | null;
  pulseDeck: string[];
  civicDeck: string[];
  winnerId: string | null;
  log: LogEntry[];
  nextLogId: number;
  nextTradeId: number;
  hotseatHandoffEnabled: boolean;
  /** Active board theme (curated or custom) so saves restore the themed board. */
  themeId?: string;
  themeName?: string;
  boardTheme?: BoardThemeDefinition | null;
}

export type GameAction =
  | { type: 'CONFIRM_HANDOFF' }
  | { type: 'ROLL_DICE' }
  | { type: 'PAY_DETENTION_FINE' }
  | { type: 'USE_DETENTION_PASS' }
  | { type: 'BUY_PROPERTY' }
  | { type: 'START_AUCTION' }
  | { type: 'PLACE_BID'; amount: number }
  | { type: 'PASS_AUCTION' }
  | { type: 'ACKNOWLEDGE_CARD' }
  | { type: 'BUILD_PROPERTY'; spaceIndex: number }
  | { type: 'SELL_BUILDING'; spaceIndex: number }
  | { type: 'MORTGAGE_PROPERTY'; spaceIndex: number }
  | { type: 'UNMORTGAGE_PROPERTY'; spaceIndex: number }
  | { type: 'PROPOSE_TRADE'; offer: Omit<TradeOffer, 'id'> }
  | { type: 'RESPOND_TRADE'; accept: boolean }
  | { type: 'CANCEL_TRADE' }
  | { type: 'EXPIRE_TRADE'; tradeId: string }
  | { type: 'SETTLE_DEBT' }
  | { type: 'DECLARE_BANKRUPTCY' }
  | { type: 'END_TURN' };

export interface ActionResult {
  state: GameState;
  events: GameEvent[];
  error?: string;
}

export type TokenCategory = 'Vehicles' | 'Air & Space' | 'Characters' | 'Emblems';

export interface TokenDefinition {
  id: TokenId;
  label: string;
  tagline: string;
  category: TokenCategory;
  material: string;
  modelFile: string;
}

export const TOKEN_DEFINITIONS: TokenDefinition[] = [
  {
    id: 'roadster',
    label: 'Classic Racing Car',
    tagline: 'Vintage grand-prix boulevard roadster with chrome grille & spoked rims.',
    category: 'Vehicles',
    material: 'Lacquered Enamel & Chrome',
    modelFile: 'token_roadster.glb',
  },
  {
    id: 'sportscar',
    label: 'Supercar GT',
    tagline: 'Low-slung aerodynamic wedge coupe with carbon rear wing & splitter.',
    category: 'Vehicles',
    material: 'Metallic Gloss & Carbon',
    modelFile: 'token_sportscar.glb',
  },
  {
    id: 'crown',
    label: 'Sovereign Crown',
    tagline: 'Metropolis royal crest set with sapphires, emeralds & velvet cushion.',
    category: 'Emblems',
    material: '24k Gilded Brass & Gems',
    modelFile: 'token_crown.glb',
  },
  {
    id: 'rocket',
    label: 'Orbital Rocket',
    tagline: 'Retro-futuristic three-fin starship rising on a sculpted launch plume.',
    category: 'Air & Space',
    material: 'Porcelain Hull & Brass',
    modelFile: 'token_rocket.glb',
  },
  {
    id: 'airplane',
    label: 'Executive Jet',
    tagline: 'Swept-wing twin-turbofan airliner banked in a dynamic climb.',
    category: 'Air & Space',
    material: 'Aerospace Alloy & Enamel',
    modelFile: 'token_airplane.glb',
  },
  {
    id: 'yacht',
    label: 'Harbor Ship',
    tagline: 'Multi-deck luxury motor yacht with teak promenade & brass radar mast.',
    category: 'Vehicles',
    material: 'Marine Gelcoat & Teak',
    modelFile: 'token_yacht.glb',
  },
  {
    id: 'robot',
    label: 'Metro Automaton',
    tagline: 'Articulated vintage-modern robot with glowing visor eyes & power core.',
    category: 'Characters',
    material: 'Brushed Steel & Anodized Tint',
    modelFile: 'token_robot.glb',
  },
  {
    id: 'astronaut',
    label: 'Space Explorer',
    tagline: 'Sculpted EVA spacesuit figurine with reflective gold solar visor.',
    category: 'Characters',
    material: 'Matte Ceramic & Gold Foil',
    modelFile: 'token_astronaut.glb',
  },
  {
    id: 'dragon',
    label: 'Heraldic Dragon',
    tagline: 'Winged wyvern guardian perched atop a limestone & gold plinth.',
    category: 'Characters',
    material: 'Patina Bronze & Gilt',
    modelFile: 'token_dragon.glb',
  },
  {
    id: 'cat',
    label: 'Lucky Cat',
    tagline: 'Poised Harborview feline figurine with golden collar bell & curled tail.',
    category: 'Characters',
    material: 'Satin Porcelain & Brass',
    modelFile: 'token_cat.glb',
  },
  {
    id: 'dog',
    label: 'Loyal Terrier',
    tagline: 'Dapper sitting terrier with folded ears and a sculpted brass bow-tie.',
    category: 'Characters',
    material: 'Satin Ceramic & Brass',
    modelFile: 'token_dog.glb',
  },
  {
    id: 'penguin',
    label: 'Tuxedo Penguin',
    tagline: 'Distinguished emperor penguin wearing a tycoon scarf & cap.',
    category: 'Characters',
    material: 'Obsidian Glaze & Enamel',
    modelFile: 'token_penguin.glb',
  },
  {
    id: 'trophy',
    label: 'Golden Trophy',
    tagline: 'Twin-handled championship cup crowned with a star finial on marble.',
    category: 'Emblems',
    material: 'Polished Gold & Marble',
    modelFile: 'token_trophy.glb',
  },
  {
    id: 'helicopter',
    label: 'Sky Chopper',
    tagline: 'Executive rotorcraft with panoramic bubble cockpit & helipad skids.',
    category: 'Air & Space',
    material: 'Composite Gloss & Chrome',
    modelFile: 'token_helicopter.glb',
  },
  {
    id: 'hovercar',
    label: 'Futuristic Cruiser',
    tagline: 'Magnetic-levitation cyber vehicle with glowing anti-gravity thrusters.',
    category: 'Vehicles',
    material: 'Iridescent Alloy & Neon',
    modelFile: 'token_hovercar.glb',
  },
  {
    id: 'tram',
    label: 'Heritage Tram',
    tagline: 'Iconic Harborview streetcar with brass roof arch & pantograph.',
    category: 'Vehicles',
    material: 'Enamel & Polished Brass',
    modelFile: 'token_tram.glb',
  },
  {
    id: 'airship',
    label: 'Grand Airship',
    tagline: 'Classic sky dirigible moored with brass gondola & twin propellers.',
    category: 'Air & Space',
    material: 'Satin Envelope & Brass',
    modelFile: 'token_airship.glb',
  },
  {
    id: 'tophat',
    label: 'Tycoon Top Hat',
    tagline: 'Classic founder silk top hat wrapped in a buckled gold ribbon.',
    category: 'Emblems',
    material: 'Satin Silk & Gold Band',
    modelFile: 'token_tophat.glb',
  },
];

export const PLAYER_COLORS: string[] = [
  '#D64545', // Crimson
  '#2D7DD2', // Cobalt
  '#1F9D6B', // Emerald
  '#E68A1E', // Amber
  '#7B5CD6', // Royal Plum
  '#0E9AA7', // Harbor Teal
  '#DB2777', // Rose Magenta
  '#CA8A04', // Imperial Gold
  '#EA580C', // Vermilion Coral
  '#2563EB', // Sapphire Blue
];
