export type UrbanDistrictKind = 'residential' | 'commercial' | 'industrial' | 'energy' | 'transit' | 'landmark';

export interface CityLotMapping {
  spaceIndex: number;
  kind: UrbanDistrictKind;
  zoneId: string;
  worldPos: [number, number];
  rotY: number;
  l1: string;
  l2: string;
  l3: string;
  l4: string;
  l5: string;
  baseScale: number;
  /** true = sits on top of a paved architectural podium (elevated at CITY_TOP_Y + 0.24) */
  onPodium: boolean;
}

/**
 * Детерминированная таблица соответствия: игровой ID клетки (0..39) → участок
 * ВНУТРИ 6 выровненных архитектурных кварталов (NW, NE, W, E, SW, SE).
 * Все 28 покупаемых участков размещены на подиумах (onPodium: true), строго
 * вне дорог (x=0, z=-2.2, ±8.175) и канала (z ∈ [2.68, 5.02]).
 */
export const CITY_LOT_MAP: Record<number, CityLotMapping> = {
  // ===== SW HARBOR (Коричневый — жилые кварталы у южной набережной) =====
  1: {
    spaceIndex: 1, kind: 'residential', zoneId: 'harbor',
    worldPos: [-5.35, 6.95], rotY: Math.PI,
    l1: 'arch_residential_tower.glb', l2: 'arch_midrise_block.glb', l3: 'city_apartment.glb', l4: 'mega_residential_tower.glb', l5: 'arch_stepped_tower.glb',
    baseScale: 0.74, onPodium: true,
  },
  3: {
    spaceIndex: 3, kind: 'residential', zoneId: 'harbor',
    worldPos: [-3.65, 6.95], rotY: Math.PI,
    l1: 'arch_residential_tower.glb', l2: 'city_apartment.glb', l3: 'city_midrise.glb', l4: 'mega_residential_tower.glb', l5: 'arch_glass_tower.glb',
    baseScale: 0.74, onPodium: true,
  },

  // ===== SW / W MARKET (Голубой — торговый квартал и атриумы) =====
  6: {
    spaceIndex: 6, kind: 'commercial', zoneId: 'market',
    worldPos: [-2.05, 6.95], rotY: Math.PI,
    l1: 'arch_courtyard_mall.glb', l2: 'arch_midrise_block.glb', l3: 'mega_mall_plaza.glb', l4: 'arch_glass_tower.glb', l5: 'mega_business_center.glb',
    baseScale: 0.68, onPodium: true,
  },
  8: {
    spaceIndex: 8, kind: 'commercial', zoneId: 'market',
    worldPos: [-6.55, 0.85], rotY: 0,
    l1: 'arch_courtyard_mall.glb', l2: 'arch_midrise_block.glb', l3: 'mega_mall_plaza.glb', l4: 'arch_glass_tower.glb', l5: 'mega_business_center.glb',
    baseScale: 0.72, onPodium: true,
  },
  9: {
    spaceIndex: 9, kind: 'commercial', zoneId: 'market',
    worldPos: [-4.40, 0.85], rotY: 0,
    l1: 'arch_midrise_block.glb', l2: 'arch_courtyard_mall.glb', l3: 'city_office_glass.glb', l4: 'arch_glass_tower.glb', l5: 'mega_business_center.glb',
    baseScale: 0.70, onPodium: true,
  },

  // ===== W / NW ARTS (Розовый — культурно-коммерческий квартал) =====
  11: {
    spaceIndex: 11, kind: 'commercial', zoneId: 'arts',
    worldPos: [-2.25, 0.85], rotY: 0,
    l1: 'city_boutique_corner.glb', l2: 'city_museum.glb', l3: 'city_artdeco.glb', l4: 'arch_stepped_tower.glb', l5: 'mega_luxury_hotel.glb',
    baseScale: 0.76, onPodium: true,
  },
  13: {
    spaceIndex: 13, kind: 'commercial', zoneId: 'arts',
    worldPos: [-6.65, -4.05], rotY: 0,
    l1: 'arch_courtyard_mall.glb', l2: 'city_museum.glb', l3: 'city_artdeco.glb', l4: 'arch_glass_tower.glb', l5: 'mega_business_center.glb',
    baseScale: 0.74, onPodium: true,
  },
  14: {
    spaceIndex: 14, kind: 'commercial', zoneId: 'arts',
    worldPos: [-4.65, -4.05], rotY: 0,
    l1: 'city_boutique_corner.glb', l2: 'city_library.glb', l3: 'city_museum.glb', l4: 'city_artdeco.glb', l5: 'arch_stepped_tower.glb',
    baseScale: 0.78, onPodium: true,
  },

  // ===== NW PARKSIDE (Оранжевый — жилые высотки у городского парка) =====
  16: {
    spaceIndex: 16, kind: 'residential', zoneId: 'parkside',
    worldPos: [-6.65, -6.95], rotY: 0,
    l1: 'arch_residential_tower.glb', l2: 'arch_midrise_block.glb', l3: 'mega_residential_tower.glb', l4: 'arch_glass_tower.glb', l5: 'mega_luxury_hotel.glb',
    baseScale: 0.78, onPodium: true,
  },
  18: {
    spaceIndex: 18, kind: 'residential', zoneId: 'parkside',
    worldPos: [-4.65, -6.95], rotY: 0,
    l1: 'arch_residential_tower.glb', l2: 'mega_residential_tower.glb', l3: 'arch_stepped_tower.glb', l4: 'mega_luxury_hotel.glb', l5: 'arch_supertall.glb',
    baseScale: 0.80, onPodium: true,
  },
  19: {
    spaceIndex: 19, kind: 'residential', zoneId: 'parkside',
    worldPos: [-2.35, -6.95], rotY: 0,
    l1: 'arch_residential_tower.glb', l2: 'city_midrise.glb', l3: 'mega_residential_tower.glb', l4: 'arch_stepped_tower.glb', l5: 'mega_luxury_hotel.glb',
    baseScale: 0.78, onPodium: true,
  },

  // ===== NE MIDTOWN (Красный — деловое ядро небоскрёбов) =====
  21: {
    spaceIndex: 21, kind: 'commercial', zoneId: 'midtown',
    worldPos: [2.35, -6.95], rotY: 0,
    l1: 'arch_glass_tower.glb', l2: 'arch_stepped_tower.glb', l3: 'mega_business_center.glb', l4: 'mega_twin_towers.glb', l5: 'arch_supertall.glb',
    baseScale: 0.78, onPodium: true,
  },
  23: {
    spaceIndex: 23, kind: 'commercial', zoneId: 'midtown',
    worldPos: [4.60, -6.95], rotY: 0,
    l1: 'arch_stepped_tower.glb', l2: 'arch_glass_tower.glb', l3: 'mega_business_center.glb', l4: 'mega_twin_towers.glb', l5: 'mega_supertall.glb',
    baseScale: 0.76, onPodium: true,
  },
  24: {
    spaceIndex: 24, kind: 'commercial', zoneId: 'midtown',
    worldPos: [6.75, -6.95], rotY: 0,
    l1: 'arch_glass_tower.glb', l2: 'arch_stepped_tower.glb', l3: 'mega_luxury_hotel.glb', l4: 'mega_twin_towers.glb', l5: 'arch_supertall.glb',
    baseScale: 0.78, onPodium: true,
  },

  // ===== NE UPTOWN (Жёлтый — хайтек-индустрия) =====
  26: {
    spaceIndex: 26, kind: 'industrial', zoneId: 'uptown',
    worldPos: [3.85, -4.05], rotY: Math.PI,
    l1: 'arch_industrial_hub.glb', l2: 'arch_midrise_block.glb', l3: 'city_office_glass.glb', l4: 'mega_business_center.glb', l5: 'arch_supertall.glb',
    baseScale: 0.74, onPodium: true,
  },
  27: {
    spaceIndex: 27, kind: 'industrial', zoneId: 'uptown',
    worldPos: [5.55, -4.05], rotY: Math.PI,
    l1: 'arch_industrial_hub.glb', l2: 'arch_glass_tower.glb', l3: 'mega_business_center.glb', l4: 'mega_twin_towers.glb', l5: 'arch_supertall.glb',
    baseScale: 0.72, onPodium: true,
  },
  29: {
    spaceIndex: 29, kind: 'industrial', zoneId: 'uptown',
    worldPos: [7.15, -4.05], rotY: Math.PI,
    l1: 'arch_midrise_block.glb', l2: 'arch_industrial_hub.glb', l3: 'mega_business_center.glb', l4: 'arch_glass_tower.glb', l5: 'mega_supertall.glb',
    baseScale: 0.68, onPodium: true,
  },

  // ===== E CIVIC HEIGHTS (Зелёный — премиальная набережная) =====
  31: {
    spaceIndex: 31, kind: 'commercial', zoneId: 'civic',
    worldPos: [2.15, 0.85], rotY: 0,
    l1: 'arch_glass_tower.glb', l2: 'arch_stepped_tower.glb', l3: 'mega_luxury_hotel.glb', l4: 'mega_twin_towers.glb', l5: 'arch_supertall.glb',
    baseScale: 0.74, onPodium: true,
  },
  32: {
    spaceIndex: 32, kind: 'commercial', zoneId: 'civic',
    worldPos: [4.40, 0.85], rotY: 0,
    l1: 'city_artdeco.glb', l2: 'arch_stepped_tower.glb', l3: 'mega_luxury_hotel.glb', l4: 'mega_twin_towers.glb', l5: 'arch_supertall.glb',
    baseScale: 0.78, onPodium: true,
  },
  34: {
    spaceIndex: 34, kind: 'commercial', zoneId: 'civic',
    worldPos: [6.65, 0.85], rotY: 0,
    l1: 'arch_glass_tower.glb', l2: 'arch_stepped_tower.glb', l3: 'mega_luxury_hotel.glb', l4: 'arch_supertall.glb', l5: 'mega_supertall.glb',
    baseScale: 0.76, onPodium: true,
  },

  // ===== SE SKYLINE (Синий — элитные башни у южной набережной) =====
  37: {
    spaceIndex: 37, kind: 'landmark', zoneId: 'skyline',
    worldPos: [2.45, 6.95], rotY: Math.PI,
    l1: 'arch_glass_tower.glb', l2: 'arch_stepped_tower.glb', l3: 'mega_twin_towers.glb', l4: 'arch_supertall.glb', l5: 'mega_supertall.glb',
    baseScale: 0.80, onPodium: true,
  },
  39: {
    spaceIndex: 39, kind: 'landmark', zoneId: 'skyline',
    worldPos: [4.85, 6.95], rotY: Math.PI,
    l1: 'arch_stepped_tower.glb', l2: 'mega_luxury_hotel.glb', l3: 'mega_twin_towers.glb', l4: 'arch_supertall.glb', l5: 'landmark_tower.glb',
    baseScale: 0.78, onPodium: true,
  },

  // ===== 4 ТРАНСПОРТНЫХ ХАБА (современные стеклянные станции строго на подиумах) =====
  5: {
    spaceIndex: 5, kind: 'transit', zoneId: 'transit',
    worldPos: [3.50, -5.48], rotY: 0,
    l1: 'arch_transit_hub.glb', l2: 'arch_transit_hub.glb', l3: 'arch_transit_hub.glb', l4: 'arch_transit_hub.glb', l5: 'arch_transit_hub.glb',
    baseScale: 0.66, onPodium: true,
  },
  15: {
    spaceIndex: 15, kind: 'transit', zoneId: 'transit',
    worldPos: [-2.35, -4.05], rotY: Math.PI / 2,
    l1: 'arch_transit_hub.glb', l2: 'arch_transit_hub.glb', l3: 'arch_transit_hub.glb', l4: 'arch_transit_hub.glb', l5: 'arch_transit_hub.glb',
    baseScale: 0.68, onPodium: true,
  },
  25: {
    spaceIndex: 25, kind: 'transit', zoneId: 'transit',
    worldPos: [-5.65, -5.45], rotY: 0,
    l1: 'arch_transit_hub.glb', l2: 'arch_transit_hub.glb', l3: 'arch_transit_hub.glb', l4: 'arch_transit_hub.glb', l5: 'arch_transit_hub.glb',
    baseScale: 0.68, onPodium: true,
  },
  35: {
    spaceIndex: 35, kind: 'transit', zoneId: 'transit',
    worldPos: [7.10, 6.95], rotY: Math.PI / 2,
    l1: 'arch_transit_hub.glb', l2: 'arch_transit_hub.glb', l3: 'arch_transit_hub.glb', l4: 'arch_transit_hub.glb', l5: 'arch_transit_hub.glb',
    baseScale: 0.68, onPodium: true,
  },

  // ===== 2 ЭНЕРГЕТИЧЕСКИХ И КОММУНАЛЬНЫХ КОМПЛЕКСА =====
  12: {
    spaceIndex: 12, kind: 'energy', zoneId: 'energy',
    worldPos: [-7.10, 6.95], rotY: 0,
    l1: 'arch_industrial_hub.glb', l2: 'arch_industrial_hub.glb', l3: 'arch_industrial_hub.glb', l4: 'arch_industrial_hub.glb', l5: 'arch_industrial_hub.glb',
    baseScale: 0.58, onPodium: true,
  },
  28: {
    spaceIndex: 28, kind: 'energy', zoneId: 'energy',
    worldPos: [5.70, -5.48], rotY: Math.PI,
    l1: 'arch_industrial_hub.glb', l2: 'arch_industrial_hub.glb', l3: 'arch_industrial_hub.glb', l4: 'arch_industrial_hub.glb', l5: 'arch_industrial_hub.glb',
    baseScale: 0.62, onPodium: true,
  },
};
