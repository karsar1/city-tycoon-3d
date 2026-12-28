import {
  BOARD_SPACES,
  DISTRICT_GROUPS,
  DISTRICT_NAMES,
  TRANSIT_INDICES,
  UTILITY_INDICES,
} from './boardData';
import {
  CatalogCompany,
  COMPANY_BY_ID,
  COMPANY_CATALOG,
  CompanyTier,
  TIER_CRITERIA,
  toBrandBadge,
} from './companyCatalog';
import { BoardSpace, DistrictId } from './types';

/** Street companies sorted ascending by gameplay tier (stable within the same tier). */
export function orderStreetCompaniesByTier(ids: string[]): CatalogCompany[] {
  return ids
    .map((id, idx) => ({ comp: COMPANY_BY_ID[id] as CatalogCompany | undefined, idx }))
    .filter((x): x is { comp: CatalogCompany; idx: number } => Boolean(x.comp))
    .sort((a, b) => TIER_CRITERIA[a.comp.tier].rank - TIER_CRITERIA[b.comp.tier].rank || a.idx - b.idx)
    .map((x) => x.comp);
}

/** The 8 colour districts in board order with their street slot indices. */
export const DISTRICT_SLOT_PLAN: Array<{ district: DistrictId; indices: number[] }> = (
  Object.keys(DISTRICT_GROUPS) as DistrictId[]
).map((district) => ({ district, indices: [...DISTRICT_GROUPS[district]] }));

/** Ordered 22 street property indices from cheapest (Old Harbor) to highest (Skyline Row). */
export const STREET_PROPERTY_INDICES: number[] = [
  1, 3,          // District 1: Starter ($60)
  6, 8, 9,       // District 2: Starter ($100-$120)
  11, 13, 14,    // District 3: Standard ($140-$160)
  16, 18, 19,    // District 4: Standard ($180-$200)
  21, 23, 24,    // District 5: Premium ($220-$240)
  26, 27, 29,    // District 6: Premium ($260-$280)
  31, 32, 34,    // District 7: Elite ($300-$320)
  37, 39,        // District 8: Legendary ($350-$400)
];

const DEFAULT_BOARD_SNAPSHOT: BoardSpace[] = BOARD_SPACES.map((s) => ({
  ...s,
  rents: s.rents ? [...s.rents] as [number, number, number, number, number, number] : undefined,
}));

const DEFAULT_DISTRICT_NAMES: Record<DistrictId, string> = { ...DISTRICT_NAMES };

export interface BoardThemeDefinition {
  id: string;
  name: string;
  subtitle: string;
  regionFocus: string;
  isClassic?: boolean;
  isCustom?: boolean;
  /** 22 unique company IDs for street properties (auto-sorted by tier to keep economy balanced). */
  streetCompanyIds: string[];
  /** Optional 4 unique Automotive car-marque company IDs for the dealership spaces (indices 5, 15, 25, 35). */
  transitCompanyIds?: string[];
  /** Optional 2 unique company IDs for Utilities (indices 12, 28). */
  utilityCompanyIds?: string[];
  districtLabels?: Partial<Record<DistrictId, string>>;
}

export const CURATED_BOARD_THEMES: BoardThemeDefinition[] = [
  {
    id: 'harborview-classic',
    name: 'Harborview Metropolis',
    subtitle: 'Original sunlit miniature city streets, car showrooms & civic utilities.',
    regionFocus: 'Original Classic',
    isClassic: true,
    streetCompanyIds: [],
  },
  {
    id: 'global-titans',
    name: 'Global Titans Mix',
    subtitle: 'Flagship enterprises from all 7 world regions balanced across 8 tiers.',
    regionFocus: 'All 7 Regions',
    streetCompanyIds: [
      'na_starbucks', 'sa_juanvaldez',
      'as_jollibee', 'af_dangote', 'oc_fonterra',
      'eu_accor', 'as_capland', 'me_almarai',
      'sa_latam', 'af_shoprite', 'oc_xero',
      'na_disney', 'eu_inditex', 'as_tata',
      'sa_nubank', 'me_emaar', 'af_mtn',
      'na_jpmorgan', 'eu_ferrari', 'oc_csl',
      'na_apple', 'as_tsmc',
    ],
    transitCompanyIds: ['car_bmw', 'car_ford', 'car_honda', 'car_porsche'],
    utilityCompanyIds: ['eu_orsted', 'oc_meridian'],
    districtLabels: {
      harbor: 'Café & Everyday',
      market: 'Regional Pioneers',
      arts: 'Civic & Consumer',
      parkside: 'Growth Leaders',
      midtown: 'Global Brands',
      uptown: 'Skyward Finance & Tech',
      civic: 'Continental Elites',
      skyline: 'World Flagships',
    },
  },
  {
    id: 'tech-gaming-frontier',
    name: 'Tech, Gaming & Digital',
    subtitle: 'Semiconductors, cloud software, interactive gaming studios & 5G networks.',
    regionFocus: 'Global Innovation',
    streetCompanyIds: [
      'eu_spotify', 'me_anghami',
      'af_carry1st', 'af_dangote', 'oc_xero',
      'na_ea', 'eu_ubisoft', 'oc_telstra',
      'na_shopify', 'eu_sap', 'eu_deutsche_tel',
      'as_tata', 'as_singtel', 'me_stc',
      'af_naspers', 'af_safaricom', 'oc_atlassian',
      'sa_mercadolibre', 'as_nintendo', 'as_sony',
      'eu_asml', 'na_nvidia',
    ],
    transitCompanyIds: ['car_volkswagen', 'car_hyundai', 'car_honda', 'car_bmw'],
    utilityCompanyIds: ['me_etisalat', 'eu_orsted'],
  },
  {
    id: 'americas-enterprise',
    name: 'Pan-Americas Leaders',
    subtitle: 'Iconic businesses spanning the United States, Canada, Mexico, Brazil, Chile & Colombia.',
    regionFocus: 'North & South America',
    streetCompanyIds: [
      'na_starbucks', 'na_bimbo',
      'sa_juanvaldez', 'sa_havaianas', 'sa_quironsa',
      'na_marriott', 'na_ea', 'na_prologis',
      'sa_latam', 'sa_falabella', 'sa_rede_dor',
      'na_disney', 'na_nike', 'na_shopify',
      'na_tesla', 'sa_itau', 'sa_nubank',
      'na_walmart', 'na_jpmorgan', 'sa_mercadolibre',
      'na_microsoft', 'na_apple',
    ],
    transitCompanyIds: ['car_ford', 'car_chevrolet', 'car_jeep', 'car_volvo'],
    utilityCompanyIds: ['sa_ecopetrol', 'sa_petrobras'],
  },
  {
    id: 'european-heritage',
    name: 'European Heritage & Luxury',
    subtitle: 'Couture houses, precision engineering, clean wind power & alpine industry.',
    regionFocus: 'Europe',
    streetCompanyIds: [
      'eu_vonovia', 'eu_spotify',
      'sa_havaianas', 'na_starbucks', 'me_hikma',
      'eu_accor', 'eu_ubisoft', 'eu_novo',
      'na_marriott', 'as_capland', 'oc_xero',
      'eu_sap', 'eu_deutsche_tel', 'eu_inditex',
      'eu_adidas', 'na_shopify', 'as_sia',
      'eu_ferrari', 'eu_nestle', 'eu_hsbc',
      'eu_asml', 'eu_lvmh',
    ],
    transitCompanyIds: ['car_bmw', 'car_audi', 'car_porsche', 'car_volvo'],
    utilityCompanyIds: ['eu_orsted', 'oc_meridian'],
  },
  {
    id: 'asia-oceania-dynamo',
    name: 'Asia-Pacific Powerhouses',
    subtitle: 'Wafer foundries, car marques, biotech, banking & Pacific retail leaders.',
    regionFocus: 'Asia & Oceania',
    streetCompanyIds: [
      'as_asics', 'as_jollibee',
      'oc_fonterra', 'oc_ripcurl', 'oc_mainfreight',
      'as_capland', 'as_apollo', 'oc_qantas',
      'oc_telstra', 'oc_xero', 'oc_commbank',
      'as_tata', 'as_singtel', 'as_uniqlo',
      'as_sia', 'oc_atlassian', 'oc_woolworths',
      'as_sony', 'as_nintendo', 'oc_csl',
      'as_toyota', 'as_samsung',
    ],
    transitCompanyIds: ['car_honda', 'car_hyundai', 'car_nissan', 'car_kia'],
    utilityCompanyIds: ['oc_meridian', 'as_petronas'],
  },
  {
    id: 'mena-africa-champions',
    name: 'Middle East & Africa',
    subtitle: 'Aviation hubs, mobile fintech, solar grids, skyline real estate & telecoms.',
    regionFocus: 'Middle East & Africa',
    streetCompanyIds: [
      'me_hikma', 'me_majid',
      'me_anghami', 'af_dangote', 'af_woolworths_sa',
      'af_sun_intl', 'af_carry1st', 'me_almarai',
      'me_chalhoub', 'af_shoprite', 'af_aspen',
      'me_emaar', 'me_etisalat', 'me_stc',
      'af_mtn', 'af_standardbank', 'af_safaricom',
      'me_emirates', 'me_qnb', 'af_naspers',
      'eu_novo', 'me_aramco',
    ],
    transitCompanyIds: ['car_volkswagen', 'car_kia', 'car_honda', 'car_volvo'],
    utilityCompanyIds: ['af_sonatrach', 'eu_orsted'],
  },
  {
    id: 'consumer-travel-leisure',
    name: 'Lifestyle, Travel & Sports',
    subtitle: 'World airlines, grand hotels, sports outfitters, cafés & entertainment.',
    regionFocus: 'Consumer & Hospitality',
    streetCompanyIds: [
      'na_starbucks', 'na_bimbo',
      'sa_juanvaldez', 'as_jollibee', 'oc_ripcurl',
      'as_asics', 'af_sun_intl', 'me_majid',
      'na_marriott', 'eu_accor', 'sa_falabella',
      'na_disney', 'na_nike', 'eu_inditex',
      'eu_adidas', 'as_uniqlo', 'as_sia',
      'eu_nestle', 'eu_ferrari', 'me_emirates',
      'as_toyota', 'eu_lvmh',
    ],
    transitCompanyIds: ['car_volkswagen', 'car_ford', 'car_jeep', 'car_audi'],
    utilityCompanyIds: ['eu_orsted', 'oc_meridian'],
  },
];

export interface BoardValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  tierCounts: Record<CompanyTier, number>;
}

export function validateCustomBoardSelection(
  streetCompanyIds: string[],
  transitCompanyIds: string[] = [],
  utilityCompanyIds: string[] = []
): BoardValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const tierCounts: Record<CompanyTier, number> = {
    Starter: 0,
    Standard: 0,
    Premium: 0,
    Elite: 0,
    Legendary: 0,
  };

  if (streetCompanyIds.length !== 22) {
    errors.push(`Select exactly 22 street companies (currently ${streetCompanyIds.length}/22).`);
  }
  if (transitCompanyIds.length !== 0 && transitCompanyIds.length !== 4) {
    errors.push(`Car-dealership slots require either 0 (default showrooms) or 4 Automotive marques.`);
  }
  if (utilityCompanyIds.length !== 0 && utilityCompanyIds.length !== 2) {
    errors.push(`Utility slots require either 0 (default utilities) or 2 companies.`);
  }

  // Dealership spaces only host car marques (Automotive industry) so every showroom has a real car brand
  for (const id of transitCompanyIds) {
    const comp = COMPANY_BY_ID[id];
    if (comp && comp.industry !== 'Automotive') {
      errors.push(`${comp.name} is not a car marque — dealership spaces accept Automotive companies only.`);
    }
  }

  const allIds = [...streetCompanyIds, ...transitCompanyIds, ...utilityCompanyIds];
  const seen = new Set<string>();
  const dupes = new Set<string>();
  for (const id of allIds) {
    const comp = COMPANY_BY_ID[id];
    if (!comp) {
      errors.push(`Unknown company ID: ${id}`);
      continue;
    }
    if (seen.has(id)) dupes.add(comp.name);
    seen.add(id);
  }
  if (dupes.size > 0) {
    errors.push(`Duplicate company assignments are not allowed: ${Array.from(dupes).join(', ')}.`);
  }

  for (const id of streetCompanyIds) {
    const comp = COMPANY_BY_ID[id];
    if (comp) tierCounts[comp.tier] += 1;
  }

  const usedTiers = Object.values(tierCounts).filter((n) => n > 0).length;
  if (streetCompanyIds.length === 22 && usedTiers < 3) {
    warnings.push('Tip: Including companies from at least 3 tiers creates a smoother early-to-late board progression.');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    tierCounts,
  };
}

/**
 * Generates a complete, economically balanced 40-space board from a theme definition.
 * Preserves all classic board indices, corners, taxes, card spaces, district colors,
 * purchase prices ($60 -> $400), house costs ($50 -> $200), and rent progressions.
 */
export function generateBoardSpaces(theme: BoardThemeDefinition): BoardSpace[] {
  const baseSpaces: BoardSpace[] = DEFAULT_BOARD_SNAPSHOT.map((s) => ({
    ...s,
    brand: s.brand ? { ...s.brand } : undefined,
    rents: s.rents ? ([...s.rents] as [number, number, number, number, number, number]) : undefined,
  }));

  if (theme.isClassic || theme.streetCompanyIds.length === 0) {
    return baseSpaces;
  }

  const validation = validateCustomBoardSelection(
    theme.streetCompanyIds,
    theme.transitCompanyIds ?? [],
    theme.utilityCompanyIds ?? []
  );
  if (!validation.valid) {
    throw new Error(`Invalid board theme "${theme.name}": ${validation.errors.join(' ')}`);
  }

  // Sort selected 22 companies ascending by Tier rank (preserving user relative order within same tier)
  const orderedStreet: CatalogCompany[] = orderStreetCompaniesByTier(theme.streetCompanyIds);

  STREET_PROPERTY_INDICES.forEach((spaceIdx, slotPos) => {
    const comp = orderedStreet[slotPos];
    const target = baseSpaces[spaceIdx];
    target.id = `co_${comp.id}`;
    target.name = comp.name;
    target.shortName = comp.shortName;
    target.brand = toBrandBadge(comp);
  });

  if (theme.transitCompanyIds && theme.transitCompanyIds.length === 4) {
    TRANSIT_INDICES.forEach((spaceIdx, i) => {
      const comp = COMPANY_BY_ID[theme.transitCompanyIds![i]];
      const target = baseSpaces[spaceIdx];
      target.id = `tr_${comp.id}`;
      target.name = comp.name;
      target.shortName = comp.shortName;
      target.brand = toBrandBadge(comp);
    });
  }

  if (theme.utilityCompanyIds && theme.utilityCompanyIds.length === 2) {
    UTILITY_INDICES.forEach((spaceIdx, i) => {
      const comp = COMPANY_BY_ID[theme.utilityCompanyIds![i]];
      const target = baseSpaces[spaceIdx];
      target.name = comp.name;
      target.shortName = comp.shortName;
      target.brand = toBrandBadge(comp);
    });
  }

  return baseSpaces;
}

/**
 * Applies a 40-space board into the live runtime BOARD_SPACES array so all engine, AI,
 * deed cards, and 3D board textures immediately reflect the chosen theme.
 */
export function applyBoardSpacesToRuntime(
  spaces: BoardSpace[],
  districtLabels?: Partial<Record<DistrictId, string>>
): void {
  if (spaces.length !== 40) {
    throw new Error('Board must contain exactly 40 spaces.');
  }
  for (let i = 0; i < 40; i++) {
    const src = spaces[i];
    BOARD_SPACES[i] = {
      ...src,
      rents: src.rents ? ([...src.rents] as [number, number, number, number, number, number]) : undefined,
      brand: src.brand ? { ...src.brand } : undefined,
    };
  }
  (Object.keys(DEFAULT_DISTRICT_NAMES) as DistrictId[]).forEach((d) => {
    DISTRICT_NAMES[d] = districtLabels?.[d] ?? DEFAULT_DISTRICT_NAMES[d];
  });
}

export function resetToDefaultBoard(): void {
  applyBoardSpacesToRuntime(DEFAULT_BOARD_SNAPSHOT, DEFAULT_DISTRICT_NAMES);
}

/** Deep copy of a theme definition so stored/saved themes are never mutated by callers. */
export function cloneThemeDefinition(theme: BoardThemeDefinition): BoardThemeDefinition {
  return {
    ...theme,
    streetCompanyIds: [...theme.streetCompanyIds],
    transitCompanyIds: theme.transitCompanyIds ? [...theme.transitCompanyIds] : undefined,
    utilityCompanyIds: theme.utilityCompanyIds ? [...theme.utilityCompanyIds] : undefined,
    districtLabels: theme.districtLabels ? { ...theme.districtLabels } : undefined,
  };
}

/** Resolves a theme id against curated presets first, then locally saved custom boards. */
export function resolveThemeById(
  themeId: string | null | undefined,
  customBoards: BoardThemeDefinition[] = []
): BoardThemeDefinition {
  return (
    CURATED_BOARD_THEMES.find((t) => t.id === themeId) ??
    customBoards.find((t) => t.id === themeId) ??
    CURATED_BOARD_THEMES[0]
  );
}

/** Applies a theme to the live runtime board and returns the generated 40 spaces. */
export function applyThemeToRuntime(theme: BoardThemeDefinition): BoardSpace[] {
  const spaces = generateBoardSpaces(theme);
  applyBoardSpacesToRuntime(spaces, theme.districtLabels);
  return spaces;
}

/** Helper to smart-fill remaining street slots up to 22 from a candidate pool without duplicates. */
export function autoFillStreetSelection(
  existingIds: string[],
  candidatePool: CatalogCompany[] = COMPANY_CATALOG
): string[] {
  const result = [...existingIds];
  const used = new Set(result);

  // Aim for balanced tier distribution: 5 Starter, 6 Standard, 6 Premium, 3 Elite, 2 Legendary
  const targets: Array<[CompanyTier, number]> = [
    ['Starter', 5],
    ['Standard', 6],
    ['Premium', 6],
    ['Elite', 3],
    ['Legendary', 2],
  ];

  for (const [tier, quota] of targets) {
    let currentInTier = result.filter((id) => COMPANY_BY_ID[id]?.tier === tier).length;
    for (const c of candidatePool) {
      if (result.length >= 22 || currentInTier >= quota) break;
      if (c.tier === tier && !used.has(c.id)) {
        result.push(c.id);
        used.add(c.id);
        currentInTier += 1;
      }
    }
  }

  // Top up from remaining candidatePool or full catalog if filtered pool was narrow
  for (const c of [...candidatePool, ...COMPANY_CATALOG]) {
    if (result.length >= 22) break;
    if (!used.has(c.id)) {
      result.push(c.id);
      used.add(c.id);
    }
  }
  return result.slice(0, 22);
}
