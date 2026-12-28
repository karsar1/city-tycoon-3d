import { BrandBadge } from './types';

export const COMPANY_REGIONS = [
  'North America',
  'South America',
  'Europe',
  'Asia',
  'Middle East',
  'Africa',
  'Oceania',
] as const;
export type CompanyRegion = (typeof COMPANY_REGIONS)[number];

export const COMPANY_INDUSTRIES = [
  'Technology',
  'Automotive',
  'Food and beverages',
  'Fashion and luxury',
  'Finance',
  'Entertainment',
  'Gaming',
  'Telecommunications',
  'Energy',
  'Retail',
  'Travel and hospitality',
  'Transportation',
  'Real estate',
  'Healthcare',
  'Sports and leisure',
] as const;
export type CompanyIndustry = (typeof COMPANY_INDUSTRIES)[number];

export const COMPANY_TIERS = [
  'Starter',
  'Standard',
  'Premium',
  'Elite',
  'Legendary',
] as const;
export type CompanyTier = (typeof COMPANY_TIERS)[number];

/**
 * Transparent distinction between verified public-company scale bands and curated gameplay tiering.
 */
export type ClassificationBasis =
  | 'public_market_tier_band'
  | 'curated_regional_leader';

export interface TierCriterion {
  tier: CompanyTier;
  rank: number;
  boardPriceRange: string;
  targetDistricts: string;
  criteriaSummary: string;
}

export const TIER_CRITERIA: Record<CompanyTier, TierCriterion> = {
  Starter: {
    tier: 'Starter',
    rank: 1,
    boardPriceRange: '$60 – $120',
    targetDistricts: 'Old Harbor & Market Quarter (Districts 1–2)',
    criteriaSummary:
      'High-frequency everyday regional & consumer specialists assigned to early-board starter districts for accessible early-game monopolies.',
  },
  Standard: {
    tier: 'Standard',
    rank: 2,
    boardPriceRange: '$140 – $200',
    targetDistricts: 'Arts District & Parkside (Districts 3–4)',
    criteriaSummary:
      'Established national & multi-country category leaders mapped to mid-low board districts with $100 house upgrade costs.',
  },
  Premium: {
    tier: 'Premium',
    rank: 3,
    boardPriceRange: '$220 – $280',
    targetDistricts: 'Midtown Core & Uptown Terrace (Districts 5–6)',
    criteriaSummary:
      'Major international enterprises with broad cross-border footprint, mapped to high-traffic mid-board districts ($150 house upgrades).',
  },
  Elite: {
    tier: 'Elite',
    rank: 4,
    boardPriceRange: '$300 – $320',
    targetDistricts: 'Civic Heights (District 7)',
    criteriaSummary:
      'Top-tier global or continental flagship corporations with high industry centrality, mapped to late-board $300–$320 spaces ($200 house upgrades).',
  },
  Legendary: {
    tier: 'Legendary',
    rank: 5,
    boardPriceRange: '$350 – $400',
    targetDistricts: 'Skyline Row (District 8)',
    criteriaSummary:
      'Global market-cap & iconic flagship leaders reserved for the highest-stakes $350–$400 Skyline board spaces.',
  },
};

export const CATALOG_LEGAL_NOTICE =
  'Company names and brand marks are included strictly for descriptive board-customization identification. Official public-domain/open-licensed vector logos are paired with clean typographic wordmarks where official vector assets are unavailable; no official endorsement, sponsorship, or affiliation is implied. In-game property prices and rents are gameplay-balanced by tier rather than real-world financial valuations.';

export interface CatalogCompany {
  id: string;
  name: string;
  shortName: string; // 1-2 lines formatted cleanly for 3D board tiles
  country: string;
  region: CompanyRegion;
  industry: CompanyIndustry;
  tier: CompanyTier;
  classificationBasis: ClassificationBasis;
  summary: string;
  monogram: string;
  badgeColor: string;
  badgeAccent: string;
  glyph: 0 | 1 | 2 | 3; // 0=circle, 1=rounded-square, 2=hexagon, 3=shield
}

type RawEntry = [
  id: string,
  name: string,
  country: string,
  region: CompanyRegion,
  industry: CompanyIndustry,
  tier: CompanyTier,
  basis: ClassificationBasis,
  monogram: string,
  color: string,
  accent: string,
  glyph: 0 | 1 | 2 | 3,
  summary: string,
];

function formatShortName(name: string): string {
  if (name.length <= 12) return name;
  const parts = name.split(' ');
  if (parts.length === 1) return name.slice(0, 13);
  const mid = Math.ceil(parts.length / 2);
  const l1 = parts.slice(0, mid).join(' ');
  const l2 = parts.slice(mid).join(' ');
  return `${l1.slice(0, 13)}\n${l2.slice(0, 13)}`;
}

const RAW_COMPANIES: RawEntry[] = [
  // ======================== NORTH AMERICA (16) ========================
  ['na_apple', 'Apple', 'United States', 'North America', 'Technology', 'Legendary', 'public_market_tier_band', 'AP', '#1E293B', '#E2E8F0', 0, 'Global consumer hardware, silicon, and digital ecosystem leader.'],
  ['na_microsoft', 'Microsoft', 'United States', 'North America', 'Technology', 'Legendary', 'public_market_tier_band', 'MS', '#2563EB', '#DBEAFE', 1, 'Enterprise cloud, productivity software, and computing platform pioneer.'],
  ['na_nvidia', 'NVIDIA', 'United States', 'North America', 'Technology', 'Legendary', 'public_market_tier_band', 'NV', '#1F9D6B', '#D1FAE5', 2, 'Accelerated computing and graphics architecture powerhouse.'],
  ['na_jpmorgan', 'JPMorgan', 'United States', 'North America', 'Finance', 'Elite', 'public_market_tier_band', 'JP', '#1E3A5F', '#F3D078', 3, 'Global commercial, investment banking, and financial services institution.'],
  ['na_walmart', 'Walmart', 'United States', 'North America', 'Retail', 'Elite', 'public_market_tier_band', 'WM', '#1D4ED8', '#FBBF24', 1, 'Omnichannel superstore and logistics retail network across the Americas.'],
  ['na_unitedhealth', 'Mayo Health', 'United States', 'North America', 'Healthcare', 'Elite', 'curated_regional_leader', 'MH', '#0F766E', '#CCFBF1', 3, 'Integrated medical research, hospital network, and clinical care leader.'],
  ['na_disney', 'Walt Disney', 'United States', 'North America', 'Entertainment', 'Premium', 'public_market_tier_band', 'WD', '#3B5BDB', '#FDE68A', 0, 'Animation studios, global resorts, and family entertainment network.'],
  ['na_tesla', 'Tesla Motors', 'United States', 'North America', 'Automotive', 'Premium', 'public_market_tier_band', 'TM', '#B91C1C', '#FEE2E2', 2, 'Electric vehicles, battery storage, and clean energy systems manufacturer.'],
  ['na_nike', 'Nike', 'United States', 'North America', 'Sports and leisure', 'Premium', 'public_market_tier_band', 'NK', '#111827', '#F59E0B', 0, 'Athletic footwear, performance apparel, and global sports equipment brand.'],
  ['na_shopify', 'Shopify', 'Canada', 'North America', 'Technology', 'Premium', 'public_market_tier_band', 'SH', '#15803D', '#DCFCE7', 1, 'Canadian multi-channel commerce infrastructure for independent retailers.'],
  ['na_marriott', 'Marriott', 'United States', 'North America', 'Travel and hospitality', 'Standard', 'public_market_tier_band', 'MR', '#881337', '#FDE68A', 3, 'International hotel, resort, and hospitality management portfolio.'],
  ['na_ea', 'Electronic Arts', 'United States', 'North America', 'Gaming', 'Standard', 'public_market_tier_band', 'EA', '#4338CA', '#E0E7FF', 2, 'Interactive sports and entertainment video game publisher.'],
  ['na_prologis', 'Prologis Hubs', 'United States', 'North America', 'Real estate', 'Standard', 'public_market_tier_band', 'PL', '#0E7490', '#CFFAFE', 1, 'Modern logistics warehouses and urban supply-chain real estate REIT.'],
  ['na_cnrail', 'Canadian Rail', 'Canada', 'North America', 'Transportation', 'Standard', 'public_market_tier_band', 'CN', '#991B1B', '#FEF3C7', 2, 'Transcontinental freight railway connecting Atlantic, Pacific, and Gulf ports.'],
  ['na_starbucks', 'Starbucks', 'United States', 'North America', 'Food and beverages', 'Starter', 'public_market_tier_band', 'SB', '#166534', '#BBF7D0', 0, 'Specialty coffeehouse chain and roastery network.'],
  ['na_bimbo', 'Grupo Bimbo', 'Mexico', 'North America', 'Food and beverages', 'Starter', 'public_market_tier_band', 'GB', '#C2410C', '#FFEDD5', 1, 'Mexican multinational bakery and packaged food producer.'],

  // ======================== SOUTH AMERICA (12) ========================
  ['sa_petrobras', 'Petrobras', 'Brazil', 'South America', 'Energy', 'Elite', 'public_market_tier_band', 'PB', '#15803D', '#FACC15', 2, 'Deep-water offshore energy producer and refining giant headquartered in Rio.'],
  ['sa_mercadolibre', 'MercadoLibre', 'Argentina', 'South America', 'Technology', 'Elite', 'public_market_tier_band', 'ML', '#D97706', '#FEF3C7', 0, 'Latin America’s flagship e-commerce marketplace and fintech ecosystem.'],
  ['sa_itau', 'Itaú Unibanco', 'Brazil', 'South America', 'Finance', 'Premium', 'public_market_tier_band', 'IU', '#EA580C', '#1E3A8A', 1, 'Leading Latin American retail and corporate banking group.'],
  ['sa_nubank', 'Nubank', 'Brazil', 'South America', 'Finance', 'Premium', 'public_market_tier_band', 'NU', '#6D28D9', '#EDE9FE', 0, 'Digital banking platform serving tens of millions across Brazil, Mexico, and Colombia.'],
  ['sa_embraer', 'Embraer', 'Brazil', 'South America', 'Transportation', 'Premium', 'public_market_tier_band', 'EM', '#1D4ED8', '#DBEAFE', 2, 'Regional commercial and executive aerospace manufacturer.'],
  ['sa_latam', 'LATAM Air', 'Chile', 'South America', 'Travel and hospitality', 'Standard', 'public_market_tier_band', 'LA', '#1E3A8A', '#F43F5E', 3, 'Pan-South American passenger and cargo airline network based in Santiago.'],
  ['sa_falabella', 'Falabella', 'Chile', 'South America', 'Retail', 'Standard', 'public_market_tier_band', 'FB', '#4D7C0F', '#ECFCCB', 1, 'Department stores, home improvement, and shopping centers across the Andes.'],
  ['sa_ecopetrol', 'Ecopetrol', 'Colombia', 'South America', 'Energy', 'Standard', 'public_market_tier_band', 'EC', '#166534', '#FDE047', 2, 'Integrated Colombian energy and grid infrastructure company.'],
  ['sa_rede_dor', 'Rede D’Or', 'Brazil', 'South America', 'Healthcare', 'Standard', 'public_market_tier_band', 'RD', '#0F766E', '#CCFBF1', 3, 'Hospital care and oncology clinic network across Brazilian cities.'],
  ['sa_juanvaldez', 'Juan Valdez', 'Colombia', 'South America', 'Food and beverages', 'Starter', 'curated_regional_leader', 'JV', '#7C2D12', '#FED7AA', 0, 'Colombian coffee growers’ specialty café and roastery brand.'],
  ['sa_havaianas', 'Alpargatas', 'Brazil', 'South America', 'Fashion and luxury', 'Starter', 'public_market_tier_band', 'AL', '#DB2777', '#FCE7F3', 0, 'Iconic Brazilian resort footwear and casual lifestyle maker.'],
  ['sa_quironsa', 'Parque Arauco', 'Chile', 'South America', 'Real estate', 'Starter', 'public_market_tier_band', 'PA', '#0369A1', '#E0F2FE', 1, 'Urban retail boulevards and mixed-use commercial centers in South America.'],

  // ======================== EUROPE (16) ========================
  ['eu_lvmh', 'LVMH Maison', 'France', 'Europe', 'Fashion and luxury', 'Legendary', 'public_market_tier_band', 'LV', '#4A2C18', '#F3D078', 3, 'Parisian luxury houses spanning couture, leather goods, and fine watchmaking.'],
  ['eu_asml', 'ASML Systems', 'Netherlands', 'Europe', 'Technology', 'Legendary', 'public_market_tier_band', 'AS', '#1E40AF', '#DBEAFE', 2, 'Extreme ultraviolet lithography systems powering advanced chipmaking.'],
  ['eu_novo', 'Novo Nordisk', 'Denmark', 'Europe', 'Healthcare', 'Legendary', 'public_market_tier_band', 'NN', '#0284C7', '#E0F2FE', 0, 'Danish biopharmaceutical research and metabolic care pioneer.'],
  ['eu_ferrari', 'Ferrari', 'Italy', 'Europe', 'Automotive', 'Elite', 'public_market_tier_band', 'FR', '#B91C1C', '#FACC15', 3, 'Maranello high-performance grand tourers and motorsport engineering.'],
  ['eu_nestle', 'Nestlé', 'Switzerland', 'Europe', 'Food and beverages', 'Elite', 'public_market_tier_band', 'NS', '#78350F', '#FEF3C7', 0, 'Swiss global nutrition, coffee, confectionery, and culinary group.'],
  ['eu_hsbc', 'HSBC', 'United Kingdom', 'Europe', 'Finance', 'Elite', 'public_market_tier_band', 'HS', '#991B1B', '#FFFFFF', 2, 'International trade finance and commercial banking network based in London.'],
  ['eu_sap', 'SAP', 'Germany', 'Europe', 'Technology', 'Premium', 'public_market_tier_band', 'SP', '#0369A1', '#BAE6FD', 1, 'Enterprise resource planning and business software suite from Walldorf.'],
  ['eu_deutsche_tel', 'Deutsche Tel', 'Germany', 'Europe', 'Telecommunications', 'Premium', 'public_market_tier_band', 'DT', '#BE185D', '#FCE7F3', 1, 'Pan-European 5G fiber and mobile telecommunications carrier.'],
  ['eu_inditex', 'Inditex Zara', 'Spain', 'Europe', 'Retail', 'Premium', 'public_market_tier_band', 'IZ', '#1F2937', '#E5E7EB', 1, 'Fast-moving Iberian apparel design and flagship high-street retail group.'],
  ['eu_adidas', 'Adidas', 'Germany', 'Europe', 'Sports and leisure', 'Premium', 'public_market_tier_band', 'AD', '#111827', '#F9FAFB', 2, 'Herzogenaurach athletic footwear, football kits, and sportswear maker.'],
  ['eu_maersk', 'Maersk Line', 'Denmark', 'Europe', 'Transportation', 'Standard', 'public_market_tier_band', 'MK', '#0284C7', '#F8FAFC', 2, 'Integrated container shipping and port terminal logistics operator.'],
  ['eu_accor', 'Accor Hotels', 'France', 'Europe', 'Travel and hospitality', 'Standard', 'public_market_tier_band', 'AC', '#1E3A5F', '#FDE68A', 3, 'European hospitality group operating boutique and grand city hotels.'],
  ['eu_ubisoft', 'CD Projekt', 'Poland', 'Europe', 'Gaming', 'Standard', 'public_market_tier_band', 'CD', '#B91C1C', '#FECACA', 2, 'Warsaw story-driven RPG game studio and digital distribution platform.'],
  ['eu_orsted', 'Ørsted Wind', 'Denmark', 'Europe', 'Energy', 'Standard', 'public_market_tier_band', 'OR', '#0D9488', '#CCFBF1', 0, 'Offshore wind farms and renewable North Sea energy developer.'],
  ['eu_vonovia', 'Unibail Mall', 'France', 'Europe', 'Real estate', 'Starter', 'public_market_tier_band', 'UR', '#475569', '#E2E8F0', 1, 'European flagship commercial shopping gallerias and urban offices.'],
  ['eu_spotify', 'Spotify', 'Sweden', 'Europe', 'Entertainment', 'Starter', 'public_market_tier_band', 'SF', '#15803D', '#DCFCE7', 0, 'Stockholm audio streaming, podcasting, and music discovery platform.'],

  // ======================== ASIA (16) ========================
  ['as_tsmc', 'TSMC Foundry', 'Taiwan', 'Asia', 'Technology', 'Legendary', 'public_market_tier_band', 'TS', '#991B1B', '#FEE2E2', 2, 'World’s premier dedicated semiconductor wafer fabrication foundry.'],
  ['as_toyota', 'Toyota Motor', 'Japan', 'Asia', 'Automotive', 'Legendary', 'public_market_tier_band', 'TY', '#B91C1C', '#F8FAFC', 0, 'Global hybrid, electric, and reliability-engineered automotive leader.'],
  ['as_samsung', 'Samsung', 'South Korea', 'Asia', 'Technology', 'Legendary', 'public_market_tier_band', 'SS', '#1D4ED8', '#DBEAFE', 0, 'Displays, memory semiconductors, smartphones, and connected appliances.'],
  ['as_sony', 'Sony Group', 'Japan', 'Asia', 'Entertainment', 'Elite', 'public_market_tier_band', 'SN', '#111827', '#E5E7EB', 1, 'Cinema, music, imaging sensors, and interactive entertainment conglomerate.'],
  ['as_nintendo', 'Nintendo', 'Japan', 'Asia', 'Gaming', 'Elite', 'public_market_tier_band', 'NT', '#DC2626', '#FFFFFF', 1, 'Kyoto creator of beloved family gaming consoles and iconic game worlds.'],
  ['as_dbs', 'DBS Bank', 'Singapore', 'Asia', 'Finance', 'Elite', 'public_market_tier_band', 'DB', '#991B1B', '#FDE68A', 3, 'Southeast Asia’s leading digital and institutional banking group.'],
  ['as_tata', 'TCS Digital', 'India', 'Asia', 'Technology', 'Premium', 'public_market_tier_band', 'TC', '#1E40AF', '#FDE047', 2, 'Mumbai global IT consulting, enterprise engineering, and cloud services.'],
  ['as_singtel', 'NTT Telecom', 'Japan', 'Asia', 'Telecommunications', 'Premium', 'public_market_tier_band', 'NT', '#0369A1', '#E0F2FE', 0, 'Optical fiber networks, mobile communications, and data centers across Asia.'],
  ['as_uniqlo', 'Fast Retailing', 'Japan', 'Asia', 'Retail', 'Premium', 'public_market_tier_band', 'FR', '#B91C1C', '#FFFBEB', 1, 'Functional everyday apparel stores across Tokyo and global capitals.'],
  ['as_sia', 'Singapore Air', 'Singapore', 'Asia', 'Travel and hospitality', 'Premium', 'public_market_tier_band', 'SQ', '#1E3A8A', '#F59E0B', 3, 'Long-haul flagship carrier renowned for cabin hospitality out of Changi.'],
  ['as_capland', 'CapitaLand', 'Singapore', 'Asia', 'Real estate', 'Standard', 'public_market_tier_band', 'CL', '#0F766E', '#CCFBF1', 1, 'Integrated urban developments, business parks, and lodging REITs.'],
  ['as_apollo', 'Apollo Health', 'India', 'Asia', 'Healthcare', 'Standard', 'public_market_tier_band', 'AH', '#0E7490', '#CFFAFE', 3, 'Multi-specialty hospitals, diagnostics, and pharmacy care across India.'],
  ['as_jr_east', 'JR East Rail', 'Japan', 'Asia', 'Transportation', 'Standard', 'public_market_tier_band', 'JR', '#15803D', '#DCFCE7', 2, 'High-speed Shinkansen bullet trains and metropolitan commuter lines.'],
  ['as_petronas', 'Petronas', 'Malaysia', 'Asia', 'Energy', 'Standard', 'curated_regional_leader', 'PT', '#0D9488', '#CCFBF1', 2, 'Integrated energy and LNG infrastructure group headquartered in Kuala Lumpur.'],
  ['as_asics', 'Yonex Sports', 'Japan', 'Asia', 'Sports and leisure', 'Starter', 'public_market_tier_band', 'YX', '#1D4ED8', '#BBF7D0', 0, 'Precision racquet, running, and tournament sports equipment maker.'],
  ['as_jollibee', 'Jollibee Foods', 'Philippines', 'Asia', 'Food and beverages', 'Starter', 'public_market_tier_band', 'JF', '#DC2626', '#FDE047', 0, 'Fast-growing family dining and café restaurant group from Manila.'],

  // ======================== MIDDLE EAST (12) ========================
  ['me_aramco', 'Saudi Aramco', 'Saudi Arabia', 'Middle East', 'Energy', 'Legendary', 'public_market_tier_band', 'SA', '#15803D', '#BAE6FD', 2, 'Integrated global energy, refining, and industrial chemicals producer.'],
  ['me_emirates', 'Emirates', 'UAE', 'Middle East', 'Travel and hospitality', 'Elite', 'curated_regional_leader', 'EK', '#991B1B', '#F3D078', 3, 'International aviation hub connecting six continents via Dubai.'],
  ['me_qnb', 'QNB Group', 'Qatar', 'Middle East', 'Finance', 'Elite', 'public_market_tier_band', 'QN', '#701A3C', '#FDE68A', 3, 'Commercial and institutional financial powerhouse across the Middle East.'],
  ['me_emaar', 'Emaar', 'UAE', 'Middle East', 'Real estate', 'Premium', 'public_market_tier_band', 'EM', '#1E293B', '#F3D078', 1, 'Master developer of skyline towers, waterfront districts, and retail boulevards.'],
  ['me_etisalat', 'e& Telecom', 'UAE', 'Middle East', 'Telecommunications', 'Premium', 'public_market_tier_band', 'E&', '#B91C1C', '#FEE2E2', 0, 'High-speed 5G, subsea cable, and enterprise digital connectivity provider.'],
  ['me_stc', 'stc Digital', 'Saudi Arabia', 'Middle East', 'Telecommunications', 'Premium', 'public_market_tier_band', 'ST', '#5B21B6', '#EDE9FE', 1, 'Cloud, fiber, fintech, and telecommunications operator in Riyadh.'],
  ['me_dpworld', 'DP World', 'UAE', 'Middle East', 'Transportation', 'Standard', 'curated_regional_leader', 'DP', '#1E40AF', '#BAE6FD', 2, 'Global smart port terminals, marine logistics, and trade zones operator.'],
  ['me_almarai', 'Almarai', 'Saudi Arabia', 'Middle East', 'Food and beverages', 'Standard', 'public_market_tier_band', 'AM', '#15803D', '#DBEAFE', 0, 'Vertically integrated dairy, bakery, and fresh juice producer.'],
  ['me_chalhoub', 'Chalhoub Luxe', 'UAE', 'Middle East', 'Fashion and luxury', 'Standard', 'curated_regional_leader', 'CH', '#4A2C18', '#FDE68A', 3, 'Luxury retail curation and flagship fashion boutiques across the Gulf.'],
  ['me_hikma', 'Hikma Pharma', 'Jordan', 'Middle East', 'Healthcare', 'Starter', 'public_market_tier_band', 'HK', '#be123c', '#FFE4E6', 3, 'Injectable and branded generic medicines manufacturer founded in Amman.'],
  ['me_majid', 'Majid Retail', 'UAE', 'Middle East', 'Retail', 'Starter', 'curated_regional_leader', 'MF', '#0369A1', '#FDE68A', 1, 'Lifestyle shopping centers, hypermarkets, and family leisure venues.'],
  ['me_anghami', 'Anghami Media', 'UAE', 'Middle East', 'Entertainment', 'Starter', 'public_market_tier_band', 'AN', '#7E22CE', '#F3E8FF', 0, 'MENA music streaming, live concerts, and original Arabic audio platform.'],

  // ======================== AFRICA (12) ========================
  ['af_naspers', 'Naspers Tech', 'South Africa', 'Africa', 'Technology', 'Elite', 'public_market_tier_band', 'NP', '#1E3A8A', '#DBEAFE', 2, 'Cape Town global consumer internet, classifieds, and fintech investor.'],
  ['af_mtn', 'MTN Group', 'South Africa', 'Africa', 'Telecommunications', 'Premium', 'public_market_tier_band', 'MT', '#CA8A04', '#1E293B', 0, 'Pan-African mobile voice, data, and Mobile Money network.'],
  ['af_standardbank', 'Standard Bank', 'South Africa', 'Africa', 'Finance', 'Premium', 'public_market_tier_band', 'SB', '#1D4ED8', '#EFF6FF', 3, 'Africa’s largest banking group by assets, serving 20 African markets.'],
  ['af_safaricom', 'Safaricom', 'Kenya', 'Africa', 'Telecommunications', 'Premium', 'public_market_tier_band', 'SF', '#15803D', '#DCFCE7', 0, 'Nairobi telecom and M-Pesa mobile financial inclusion pioneer.'],
  ['af_ethiopian', 'Ethiopian Air', 'Ethiopia', 'Africa', 'Transportation', 'Standard', 'curated_regional_leader', 'ET', '#166534', '#FACC15', 3, 'Africa’s largest aviation network connecting Addis Ababa to the world.'],
  ['af_shoprite', 'Shoprite', 'South Africa', 'Africa', 'Retail', 'Standard', 'public_market_tier_band', 'SR', '#B91C1C', '#FEF2F2', 1, 'Supermarket and food distribution chain serving communities across Africa.'],
  ['af_sonatrach', 'Noor Solar', 'Morocco', 'Africa', 'Energy', 'Standard', 'curated_regional_leader', 'NR', '#D97706', '#FEF3C7', 2, 'Concentrated solar and renewable grid infrastructure in North Africa.'],
  ['af_aspen', 'Aspen Pharma', 'South Africa', 'Africa', 'Healthcare', 'Standard', 'public_market_tier_band', 'AP', '#0F766E', '#CCFBF1', 3, 'Durban specialty pharmaceuticals and sterile manufacturing provider.'],
  ['af_dangote', 'Flutterwave', 'Nigeria', 'Africa', 'Finance', 'Starter', 'curated_regional_leader', 'FW', '#D97706', '#1E293B', 2, 'Lagos cross-border enterprise payment infrastructure across Africa.'],
  ['af_woolworths_sa', 'Maxhosa Luxe', 'South Africa', 'Africa', 'Fashion and luxury', 'Starter', 'curated_regional_leader', 'MX', '#9A3412', '#FDE68A', 1, 'Contemporary African heritage knitwear and luxury textile house.'],
  ['af_sun_intl', 'Sun Resorts', 'Mauritius', 'Africa', 'Travel and hospitality', 'Starter', 'public_market_tier_band', 'SN', '#0284C7', '#FEF08A', 0, 'Indian Ocean beachfront resorts and island hospitality retreats.'],
  ['af_carry1st', 'Carry1st', 'South Africa', 'Africa', 'Gaming', 'Starter', 'curated_regional_leader', 'C1', '#4F46E5', '#E0E7FF', 2, 'Mobile game publishing and interactive content platform in Africa.'],

  // ======================== OCEANIA (12) ========================
  ['oc_csl', 'CSL Biotech', 'Australia', 'Oceania', 'Healthcare', 'Elite', 'public_market_tier_band', 'CS', '#991B1B', '#E0F2FE', 3, 'Melbourne biotherapies, vaccine science, and plasma medicine leader.'],
  ['oc_commbank', 'CommBank', 'Australia', 'Oceania', 'Finance', 'Elite', 'public_market_tier_band', 'CB', '#CA8A04', '#111827', 2, 'Sydney flagship retail, business, and digital banking institution.'],
  ['oc_atlassian', 'Atlassian', 'Australia', 'Oceania', 'Technology', 'Premium', 'public_market_tier_band', 'AT', '#1D4ED8', '#DBEAFE', 2, 'Sydney software collaboration and developer workflow platform.'],
  ['oc_macquarie', 'Goodman Hubs', 'Australia', 'Oceania', 'Real estate', 'Premium', 'public_market_tier_band', 'GM', '#15803D', '#DCFCE7', 1, 'Global urban logistics centers and data-center industrial property group.'],
  ['oc_woolworths', 'Wesfarmers', 'Australia', 'Oceania', 'Retail', 'Premium', 'public_market_tier_band', 'WF', '#166534', '#FEF9C3', 1, 'Australian home improvement, retail, and industrial businesses group.'],
  ['oc_qantas', 'Qantas', 'Australia', 'Oceania', 'Travel and hospitality', 'Standard', 'public_market_tier_band', 'QF', '#B91C1C', '#FFFFFF', 3, 'Long-distance Pacific and Kangaroo-route flagship airline.'],
  ['oc_telstra', 'Telstra', 'Australia', 'Oceania', 'Telecommunications', 'Standard', 'public_market_tier_band', 'TL', '#0369A1', '#FDE68A', 0, 'National mobile, subsea Pacific fiber, and enterprise network operator.'],
  ['oc_meridian', 'Meridian Hydro', 'New Zealand', 'Oceania', 'Energy', 'Standard', 'public_market_tier_band', 'MH', '#0284C7', '#CCFBF1', 0, '100% renewable hydro and wind electricity generator in Aotearoa.'],
  ['oc_xero', 'Xero Cloud', 'New Zealand', 'Oceania', 'Technology', 'Standard', 'public_market_tier_band', 'XR', '#0284C7', '#E0F2FE', 0, 'Wellington cloud accounting platform for small businesses worldwide.'],
  ['oc_fonterra', 'Fonterra', 'New Zealand', 'Oceania', 'Food and beverages', 'Starter', 'public_market_tier_band', 'FN', '#1E40AF', '#BBF7D0', 0, 'Cooperative dairy nutrition exporter from New Zealand pastures.'],
  ['oc_ripcurl', 'Kathmandu Gear', 'New Zealand', 'Oceania', 'Sports and leisure', 'Starter', 'public_market_tier_band', 'KM', '#1F2937', '#86EFAC', 2, 'Alpine, surf, and outdoor adventure apparel across Oceania.'],
  ['oc_mainfreight', 'Mainfreight', 'New Zealand', 'Oceania', 'Transportation', 'Starter', 'public_market_tier_band', 'MF', '#1E3A8A', '#DBEAFE', 1, 'Auckland global supply-chain, rail-air-sea freight logistics team.'],

  // ======================== CAR MARQUES (12) — Automotive dealership spaces ========================
  ['car_bmw', 'BMW', 'Germany', 'Europe', 'Automotive', 'Premium', 'public_market_tier_band', 'BM', '#0066B1', '#E2E8F0', 0, 'Bavarian luxury performance marque famous for inline-six engines, M motorsport and the kidney grille.'],
  ['car_audi', 'Audi', 'Germany', 'Europe', 'Automotive', 'Premium', 'public_market_tier_band', 'AU', '#BB0A30', '#FFFFFF', 1, 'Ingolstadt premium marque known for quattro all-wheel drive, four-ring emblem and LED lighting.'],
  ['car_porsche', 'Porsche', 'Germany', 'Europe', 'Automotive', 'Elite', 'public_market_tier_band', 'PO', '#B12B28', '#FDE68A', 3, 'Stuttgart sports-car specialist building the 911, Taycan and Le Mans-winning prototypes.'],
  ['car_volkswagen', 'Volkswagen', 'Germany', 'Europe', 'Automotive', 'Standard', 'public_market_tier_band', 'VW', '#151F5D', '#DBEAFE', 0, 'Wolfsburg volume brand behind the Golf, Beetle and ID. electric family.'],
  ['car_volvo', 'Volvo', 'Sweden', 'Europe', 'Automotive', 'Premium', 'public_market_tier_band', 'VO', '#003057', '#E2E8F0', 3, 'Gothenburg safety pioneer known for Scandinavian design and electrified SUVs.'],
  ['car_ford', 'Ford', 'United States', 'North America', 'Automotive', 'Standard', 'public_market_tier_band', 'FO', '#00274E', '#38BDF8', 0, 'Dearborn automaker famous for the Model T, Mustang and F-Series trucks.'],
  ['car_chevrolet', 'Chevrolet', 'United States', 'North America', 'Automotive', 'Standard', 'public_market_tier_band', 'CH', '#CD9834', '#1E293B', 3, 'All-American bowtie brand behind the Corvette, Silverado and Camaro.'],
  ['car_jeep', 'Jeep', 'United States', 'North America', 'Automotive', 'Premium', 'public_market_tier_band', 'JP', '#111827', '#F59E0B', 1, 'Trail-rated off-road icon born from the wartime Willys and Wrangler.'],
  ['car_honda', 'Honda', 'Japan', 'Asia', 'Automotive', 'Premium', 'public_market_tier_band', 'HO', '#E40521', '#FFFFFF', 0, 'Tokyo engine maker and mobility group behind Civic, Accord and Type R.'],
  ['car_hyundai', 'Hyundai', 'South Korea', 'Asia', 'Automotive', 'Standard', 'public_market_tier_band', 'HY', '#002C5E', '#E2E8F0', 2, 'Seoul automaker with leading EV platforms and the IONIQ electric lineup.'],
  ['car_nissan', 'Nissan', 'Japan', 'Asia', 'Automotive', 'Standard', 'public_market_tier_band', 'NI', '#C3002F', '#FFFFFF', 2, 'Yokohama marque behind GT-R, Z sports coupes and the Leaf EV pioneer.'],
  ['car_kia', 'Kia', 'South Korea', 'Asia', 'Automotive', 'Starter', 'public_market_tier_band', 'KI', '#05141F', '#BB162B', 1, 'Seoul design-led brand known for value EVs, the Sportage and the Telluride.'],
];

export const COMPANY_CATALOG: CatalogCompany[] = RAW_COMPANIES.map(
  ([id, name, country, region, industry, tier, classificationBasis, monogram, badgeColor, badgeAccent, glyph, summary]) => ({
    id,
    name,
    shortName: formatShortName(name),
    country,
    region,
    industry,
    tier,
    classificationBasis,
    summary,
    monogram,
    badgeColor,
    badgeAccent,
    glyph,
  })
);

export const COMPANY_BY_ID: Record<string, CatalogCompany> = Object.fromEntries(
  COMPANY_CATALOG.map((c) => [c.id, c])
);

export function toBrandBadge(company: CatalogCompany): BrandBadge {
  return {
    companyId: company.id,
    monogram: company.monogram,
    color: company.badgeColor,
    accent: company.badgeAccent,
    glyph: company.glyph,
    tier: company.tier,
  };
}

export interface CatalogFilter {
  region?: CompanyRegion | 'ALL';
  industry?: CompanyIndustry | 'ALL';
  tier?: CompanyTier | 'ALL';
  search?: string;
}

export function filterCatalogCompanies(filter: CatalogFilter): CatalogCompany[] {
  const q = (filter.search ?? '').trim().toLowerCase();
  return COMPANY_CATALOG.filter((c) => {
    if (filter.region && filter.region !== 'ALL' && c.region !== filter.region) return false;
    if (filter.industry && filter.industry !== 'ALL' && c.industry !== filter.industry) return false;
    if (filter.tier && filter.tier !== 'ALL' && c.tier !== filter.tier) return false;
    if (q) {
      const hay = `${c.name} ${c.country} ${c.region} ${c.industry} ${c.tier}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}
