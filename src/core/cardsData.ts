import { CardDefinition } from './types';

export const PULSE_CARDS: CardDefinition[] = [
  {
    id: 'p_start', deck: 'pulse', title: 'Express to Start',
    description: 'Board the express tram straight to Start Avenue. Collect $200.',
    effect: { kind: 'move_to', spaceIndex: 0, collectStart: true },
  },
  {
    id: 'p_grand_arcade', deck: 'pulse', title: 'Grand Arcade Premiere',
    description: 'Advance to Grand Arcade. If you pass Start Avenue, collect $200.',
    effect: { kind: 'move_to', spaceIndex: 24, collectStart: true },
  },
  {
    id: 'p_canvas', deck: 'pulse', title: 'Gallery Opening Night',
    description: 'Advance to Canvas Court. If you pass Start Avenue, collect $200.',
    effect: { kind: 'move_to', spaceIndex: 11, collectStart: true },
  },
  {
    id: 'p_crown', deck: 'pulse', title: 'Summit Gala',
    description: 'Take a scenic ride to Crown Point.',
    effect: { kind: 'move_to', spaceIndex: 39, collectStart: true },
  },
  {
    id: 'p_south_rail', deck: 'pulse', title: 'Showroom Test Drive',
    description: 'Take a test drive to the BMW dealership. If you pass Start Avenue, collect $200.',
    effect: { kind: 'move_to', spaceIndex: 5, collectStart: true },
  },
  {
    id: 'p_transit_1', deck: 'pulse', title: 'Highway Hype',
    description: 'Advance to the nearest Car Dealership. If owned, pay double rent.',
    effect: { kind: 'nearest_transit', doubleRent: true },
  },
  {
    id: 'p_transit_2', deck: 'pulse', title: 'Express Lane Detour',
    description: 'Advance to the nearest Car Dealership. If owned, pay double rent.',
    effect: { kind: 'nearest_transit', doubleRent: true },
  },
  {
    id: 'p_utility', deck: 'pulse', title: 'Grid Inspection',
    description: 'Advance to the nearest Utility. If owned, pay 10× your dice roll.',
    effect: { kind: 'nearest_utility' },
  },
  {
    id: 'p_back3', deck: 'pulse', title: 'Roadwork Detour',
    description: 'Traffic reroute! Move back 3 spaces.',
    effect: { kind: 'move_delta', delta: -3 },
  },
  {
    id: 'p_dividend', deck: 'pulse', title: 'Quarterly Dividend',
    description: 'City infrastructure bonds pay out. Collect $50.',
    effect: { kind: 'cash', amount: 50 },
  },
  {
    id: 'p_grant', deck: 'pulse', title: 'Smart City Award',
    description: 'Your neighborhood wins an architecture prize. Collect $150.',
    effect: { kind: 'cash', amount: 150 },
  },
  {
    id: 'p_fine', deck: 'pulse', title: 'Zoning Inspection Fee',
    description: 'Minor signage update required. Pay $15.',
    effect: { kind: 'cash', amount: -15 },
  },
  {
    id: 'p_repairs', deck: 'pulse', title: 'Boulevard Facelift',
    description: 'Refresh your buildings: pay $25 per house and $100 per hotel.',
    effect: { kind: 'repair', perHouse: 25, perHotel: 100 },
  },
  {
    id: 'p_board_chair', deck: 'pulse', title: 'Chamber Reception',
    description: 'You host the Harborview roundtable. Pay each player $50.',
    effect: { kind: 'pay_each_player', amount: 50 },
  },
  {
    id: 'p_pass', deck: 'pulse', title: 'Civic Appeal Pass',
    description: 'Keep this pass to leave Detention Plaza free of charge.',
    effect: { kind: 'detention_pass' },
  },
  {
    id: 'p_detention', deck: 'pulse', title: 'Permit Audit',
    description: 'Proceed directly to Detention Plaza. Do not collect $200.',
    effect: { kind: 'go_to_detention' },
  },
];

export const CIVIC_CARDS: CardDefinition[] = [
  {
    id: 'c_start', deck: 'civic', title: 'Parade on Start Avenue',
    description: 'Advance to Start Avenue and collect $200.',
    effect: { kind: 'move_to', spaceIndex: 0, collectStart: true },
  },
  {
    id: 'c_bank_error', deck: 'civic', title: 'Harbor Rebate',
    description: 'A municipal billing error works in your favor. Collect $200.',
    effect: { kind: 'cash', amount: 200 },
  },
  {
    id: 'c_clinic', deck: 'civic', title: 'City Clinic Checkup',
    description: 'Annual wellness fee. Pay $50.',
    effect: { kind: 'cash', amount: -50 },
  },
  {
    id: 'c_shares', deck: 'civic', title: 'Market Booth Sale',
    description: 'You sell a weekend market stall. Collect $50.',
    effect: { kind: 'cash', amount: 50 },
  },
  {
    id: 'c_pass', deck: 'civic', title: 'Mayor’s Pardon Pass',
    description: 'Keep this pass to leave Detention Plaza free of charge.',
    effect: { kind: 'detention_pass' },
  },
  {
    id: 'c_detention', deck: 'civic', title: 'Missed Hearing',
    description: 'Proceed directly to Detention Plaza. Do not collect $200.',
    effect: { kind: 'go_to_detention' },
  },
  {
    id: 'c_concert', deck: 'civic', title: 'Parkside Festival',
    description: 'Collect $50 from every player for festival sponsorships.',
    effect: { kind: 'collect_each_player', amount: 50 },
  },
  {
    id: 'c_holiday', deck: 'civic', title: 'Summer Tourism Surge',
    description: 'Harborview hits record visitors. Collect $100.',
    effect: { kind: 'cash', amount: 100 },
  },
  {
    id: 'c_refund', deck: 'civic', title: 'Green Building Refund',
    description: 'Solar roofing rebate arrives! Collect $20.',
    effect: { kind: 'cash', amount: 20 },
  },
  {
    id: 'c_birthday', deck: 'civic', title: 'Founders Day Bonus',
    description: 'Celebrate with the city! Collect $10 from each player.',
    effect: { kind: 'collect_each_player', amount: 10 },
  },
  {
    id: 'c_policy', deck: 'civic', title: 'Property Insurance',
    description: 'Annual policy payout matures. Collect $100.',
    effect: { kind: 'cash', amount: 100 },
  },
  {
    id: 'c_hospital', deck: 'civic', title: 'Community Library Fund',
    description: 'Contribute to the new reading hall. Pay $100.',
    effect: { kind: 'cash', amount: -100 },
  },
  {
    id: 'c_school', deck: 'civic', title: 'Academy Tuition',
    description: 'Sponsor local urban design workshops. Pay $50.',
    effect: { kind: 'cash', amount: -50 },
  },
  {
    id: 'c_consult', deck: 'civic', title: 'Design Consultation',
    description: 'Advisory fee received from the city council. Collect $25.',
    effect: { kind: 'cash', amount: 25 },
  },
  {
    id: 'c_repairs', deck: 'civic', title: 'Sidewalk Assessment',
    description: 'Pay $40 per house and $115 per hotel for street paving.',
    effect: { kind: 'repair', perHouse: 40, perHotel: 115 },
  },
  {
    id: 'c_garden', deck: 'civic', title: 'Best Courtyard Prize',
    description: 'Second prize in the Harborview Blossom contest. Collect $10.',
    effect: { kind: 'cash', amount: 10 },
  },
];

export const ALL_CARDS_BY_ID: Record<string, CardDefinition> = Object.fromEntries(
  [...PULSE_CARDS, ...CIVIC_CARDS].map((card) => [card.id, card])
);

export function shuffleIds(ids: string[], rng: () => number): string[] {
  const arr = [...ids];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
