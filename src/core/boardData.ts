import { COMPANY_BY_ID, toBrandBadge } from './companyCatalog';
import { BoardSpace, DistrictId } from './types';

export const DISTRICT_COLORS: Record<DistrictId, string> = {
  harbor: '#8B5E3C',   // Warm Sienna
  market: '#4EA8DE',   // Sky Azure
  arts: '#D96B98',     // Coral Rose
  parkside: '#E68A1E', // Sunlit Amber
  midtown: '#D64545',  // Terracotta Red
  uptown: '#E0B422',   // Marigold Gold
  civic: '#1F9D6B',    // Park Emerald
  skyline: '#2B4C8C',  // Royal Harbor Blue
};

export const DISTRICT_NAMES: Record<DistrictId, string> = {
  harbor: 'Old Harbor',
  market: 'Market Quarter',
  arts: 'Arts District',
  parkside: 'Parkside',
  midtown: 'Midtown Core',
  uptown: 'Uptown Terrace',
  civic: 'Civic Heights',
  skyline: 'Skyline Row',
};

export const START_SALARY = 200;
export const STARTING_CASH = 1500;
export const DETENTION_INDEX = 10;
export const GO_TO_DETENTION_INDEX = 30;
export const DETENTION_FINE = 50;
export const MAX_DETENTION_TURNS = 3;

export const BOARD_SPACES: BoardSpace[] = [
  // Bottom row (right -> left: 0..10)
  { index: 0, id: 'start', name: 'Start Avenue', shortName: 'START', type: 'start' },
  {
    index: 1, id: 'harbor_lane', name: 'Lantern Wharf', shortName: 'Lantern\nWharf',
    type: 'property', district: 'harbor', color: DISTRICT_COLORS.harbor,
    price: 60, houseCost: 50, mortgageValue: 30, rents: [2, 10, 30, 90, 160, 250],
  },
  { index: 2, id: 'civic_1', name: 'Civic Chest', shortName: 'CIVIC\nCHEST', type: 'civic' },
  {
    index: 3, id: 'cobbled_quay', name: 'Cobbled Quay', shortName: 'Cobbled\nQuay',
    type: 'property', district: 'harbor', color: DISTRICT_COLORS.harbor,
    price: 60, houseCost: 50, mortgageValue: 30, rents: [4, 20, 60, 180, 320, 450],
  },
  { index: 4, id: 'city_tax', name: 'Municipal Tax', shortName: 'CITY TAX', type: 'tax', taxAmount: 200 },
  // The 4 former rail spaces are now car-dealership showrooms (same ownership / rent structure)
  {
    index: 5, id: 'car_bmw', name: 'BMW', shortName: 'BMW',
    type: 'transit', price: 200, mortgageValue: 100,
    brand: toBrandBadge(COMPANY_BY_ID.car_bmw),
  },
  {
    index: 6, id: 'bakers_row', name: 'Bakers Row', shortName: 'Bakers\nRow',
    type: 'property', district: 'market', color: DISTRICT_COLORS.market,
    price: 100, houseCost: 50, mortgageValue: 50, rents: [6, 30, 90, 270, 400, 550],
  },
  { index: 7, id: 'pulse_1', name: 'Metro Pulse', shortName: 'METRO\nPULSE', type: 'pulse' },
  {
    index: 8, id: 'spice_market', name: 'Spice Market', shortName: 'Spice\nMarket',
    type: 'property', district: 'market', color: DISTRICT_COLORS.market,
    price: 100, houseCost: 50, mortgageValue: 50, rents: [6, 30, 90, 270, 400, 550],
  },
  {
    index: 9, id: 'canal_walk', name: 'Canal Walk', shortName: 'Canal\nWalk',
    type: 'property', district: 'market', color: DISTRICT_COLORS.market,
    price: 120, houseCost: 50, mortgageValue: 60, rents: [8, 40, 100, 300, 450, 600],
  },
  { index: 10, id: 'detention', name: 'Detention Plaza', shortName: 'DETENTION', type: 'detention' },

  // Left row (bottom -> top: 11..19)
  {
    index: 11, id: 'canvas_court', name: 'Canvas Court', shortName: 'Canvas\nCourt',
    type: 'property', district: 'arts', color: DISTRICT_COLORS.arts,
    price: 140, houseCost: 100, mortgageValue: 70, rents: [10, 50, 150, 450, 625, 750],
  },
  {
    index: 12, id: 'solar_grid', name: 'Solar Power Co.', shortName: 'Solar\nPower Co.',
    type: 'utility', price: 150, mortgageValue: 75,
  },
  {
    index: 13, id: 'lyric_lane', name: 'Lyric Lane', shortName: 'Lyric\nLane',
    type: 'property', district: 'arts', color: DISTRICT_COLORS.arts,
    price: 140, houseCost: 100, mortgageValue: 70, rents: [10, 50, 150, 450, 625, 750],
  },
  {
    index: 14, id: 'gallery_square', name: 'Gallery Square', shortName: 'Gallery\nSquare',
    type: 'property', district: 'arts', color: DISTRICT_COLORS.arts,
    price: 160, houseCost: 100, mortgageValue: 80, rents: [12, 60, 180, 500, 700, 900],
  },
  {
    index: 15, id: 'car_ford', name: 'Ford', shortName: 'Ford',
    type: 'transit', price: 200, mortgageValue: 100,
    brand: toBrandBadge(COMPANY_BY_ID.car_ford),
  },
  {
    index: 16, id: 'maple_commons', name: 'Maple Commons', shortName: 'Maple\nCommons',
    type: 'property', district: 'parkside', color: DISTRICT_COLORS.parkside,
    price: 180, houseCost: 100, mortgageValue: 90, rents: [14, 70, 200, 550, 750, 950],
  },
  { index: 17, id: 'civic_2', name: 'Civic Chest', shortName: 'CIVIC\nCHEST', type: 'civic' },
  {
    index: 18, id: 'fountain_way', name: 'Fountain Way', shortName: 'Fountain\nWay',
    type: 'property', district: 'parkside', color: DISTRICT_COLORS.parkside,
    price: 180, houseCost: 100, mortgageValue: 90, rents: [14, 70, 200, 550, 750, 950],
  },
  {
    index: 19, id: 'linden_park', name: 'Linden Park', shortName: 'Linden\nPark',
    type: 'property', district: 'parkside', color: DISTRICT_COLORS.parkside,
    price: 200, houseCost: 100, mortgageValue: 100, rents: [16, 80, 220, 600, 800, 1000],
  },
  { index: 20, id: 'plaza', name: 'Free Parking', shortName: 'FREE\nPARKING', type: 'plaza' },

  // Top row (left -> right: 21..29)
  {
    index: 21, id: 'clocktower_blvd', name: 'Clocktower Blvd', shortName: 'Clocktower\nBlvd',
    type: 'property', district: 'midtown', color: DISTRICT_COLORS.midtown,
    price: 220, houseCost: 150, mortgageValue: 110, rents: [18, 90, 250, 700, 875, 1050],
  },
  { index: 22, id: 'pulse_2', name: 'Metro Pulse', shortName: 'METRO\nPULSE', type: 'pulse' },
  {
    index: 23, id: 'commerce_st', name: 'Commerce Street', shortName: 'Commerce\nStreet',
    type: 'property', district: 'midtown', color: DISTRICT_COLORS.midtown,
    price: 220, houseCost: 150, mortgageValue: 110, rents: [18, 90, 250, 700, 875, 1050],
  },
  {
    index: 24, id: 'grand_arcade', name: 'Grand Arcade', shortName: 'Grand\nArcade',
    type: 'property', district: 'midtown', color: DISTRICT_COLORS.midtown,
    price: 240, houseCost: 150, mortgageValue: 120, rents: [20, 100, 300, 750, 925, 1100],
  },
  {
    index: 25, id: 'car_honda', name: 'Honda', shortName: 'Honda',
    type: 'transit', price: 200, mortgageValue: 100,
    brand: toBrandBadge(COMPANY_BY_ID.car_honda),
  },
  {
    index: 26, id: 'suncrest_ave', name: 'Suncrest Ave', shortName: 'Suncrest\nAve',
    type: 'property', district: 'uptown', color: DISTRICT_COLORS.uptown,
    price: 260, houseCost: 150, mortgageValue: 130, rents: [22, 110, 330, 800, 975, 1150],
  },
  {
    index: 27, id: 'orchard_hill', name: 'Orchard Hill', shortName: 'Orchard\nHill',
    type: 'property', district: 'uptown', color: DISTRICT_COLORS.uptown,
    price: 260, houseCost: 150, mortgageValue: 130, rents: [22, 110, 330, 800, 975, 1150],
  },
  {
    index: 28, id: 'hydro_works', name: 'Harbor Waterworks', shortName: 'Harbor\nWaterworks',
    type: 'utility', price: 150, mortgageValue: 75,
  },
  {
    index: 29, id: 'belvedere_row', name: 'Belvedere Row', shortName: 'Belvedere\nRow',
    type: 'property', district: 'uptown', color: DISTRICT_COLORS.uptown,
    price: 280, houseCost: 150, mortgageValue: 140, rents: [24, 120, 360, 850, 1025, 1200],
  },
  { index: 30, id: 'go_to_detention', name: 'Go to Detention', shortName: 'GO TO\nDETENTION', type: 'go_to_detention' },

  // Right row (top -> bottom: 31..39)
  {
    index: 31, id: 'botanic_drive', name: 'Botanic Drive', shortName: 'Botanic\nDrive',
    type: 'property', district: 'civic', color: DISTRICT_COLORS.civic,
    price: 300, houseCost: 200, mortgageValue: 150, rents: [26, 130, 390, 900, 1100, 1275],
  },
  {
    index: 32, id: 'founders_plaza', name: 'Founders Plaza', shortName: 'Founders\nPlaza',
    type: 'property', district: 'civic', color: DISTRICT_COLORS.civic,
    price: 300, houseCost: 200, mortgageValue: 150, rents: [26, 130, 390, 900, 1100, 1275],
  },
  { index: 33, id: 'civic_3', name: 'Civic Chest', shortName: 'CIVIC\nCHEST', type: 'civic' },
  {
    index: 34, id: 'emerald_promenade', name: 'Emerald Walk', shortName: 'Emerald\nWalk',
    type: 'property', district: 'civic', color: DISTRICT_COLORS.civic,
    price: 320, houseCost: 200, mortgageValue: 160, rents: [28, 150, 450, 1000, 1200, 1400],
  },
  {
    index: 35, id: 'car_porsche', name: 'Porsche', shortName: 'Porsche',
    type: 'transit', price: 200, mortgageValue: 100,
    brand: toBrandBadge(COMPANY_BY_ID.car_porsche),
  },
  { index: 36, id: 'pulse_3', name: 'Metro Pulse', shortName: 'METRO\nPULSE', type: 'pulse' },
  {
    index: 37, id: 'beacon_tower', name: 'Beacon Terrace', shortName: 'Beacon\nTerrace',
    type: 'property', district: 'skyline', color: DISTRICT_COLORS.skyline,
    price: 350, houseCost: 200, mortgageValue: 175, rents: [35, 175, 500, 1100, 1300, 1500],
  },
  { index: 38, id: 'luxury_tax', name: 'Skyline Levy', shortName: 'SKYLINE\nLEVY', type: 'tax', taxAmount: 100 },
  {
    index: 39, id: 'crown_point', name: 'Crown Point', shortName: 'Crown\nPoint',
    type: 'property', district: 'skyline', color: DISTRICT_COLORS.skyline,
    price: 400, houseCost: 200, mortgageValue: 200, rents: [50, 200, 600, 1400, 1700, 2000],
  },
];

export const DISTRICT_GROUPS: Record<DistrictId, number[]> = {
  harbor: [1, 3],
  market: [6, 8, 9],
  arts: [11, 13, 14],
  parkside: [16, 18, 19],
  midtown: [21, 23, 24],
  uptown: [26, 27, 29],
  civic: [31, 32, 34],
  skyline: [37, 39],
};

/** Car-dealership showroom indices (kept as `transit` type for the count-based rent rules). */
export const TRANSIT_INDICES = [5, 15, 25, 35];
/** Car marques shown on the default classic board dealerships (BMW, Ford, Honda, Porsche). */
export const DEFAULT_TRANSIT_BRAND_IDS = ['car_bmw', 'car_ford', 'car_honda', 'car_porsche'];
export const UTILITY_INDICES = [12, 28];

export function isOwnableSpace(space: BoardSpace): boolean {
  return space.type === 'property' || space.type === 'transit' || space.type === 'utility';
}
