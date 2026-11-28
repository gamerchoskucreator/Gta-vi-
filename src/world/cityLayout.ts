import { DISTRICTS } from '../data/gameData';
import {
  BridgeDef,
  BuildingDef,
  DistrictId,
  FogZoneDef,
  StreetNameDef,
} from '../types/game';

export const WORLD_HALF_SIZE = 420;
export const ROAD_WIDTH = 14;
export const SIDEWALK_WIDTH = 3;
export const PERIMETER_HIGHWAY = 356;

// Primary grid road coordinates
export const ROAD_X = [-300, -180, -120, -60, 0, 60, 120, 200, 290];
export const ROAD_Z = [-300, -180, -120, -60, 0, 60, 120, 210, 310];

// Coastal River flowing west-to-east across the city mid-corridor into the harbor bay
export function riverCenterZ(x: number): number {
  return 104 + Math.sin(x * 0.018) * 3.5;
}

export const RIVER_HALF_WIDTH = 7.2;

// Flagship multi-lane bridges + avenue spans crossing the Coastal River
export const BRIDGES: BridgeDef[] = [
  {
    id: 'bridge_west_express',
    name: 'Skyway Causeway Bridge',
    x: -300,
    z: riverCenterZ(-300),
    length: 28,
    width: 15,
    axis: 'z',
    deckHeight: 2.8,
    archHeight: 6.5,
  },
  {
    id: 'bridge_vanguard',
    name: 'Vanguard Suspension Bridge',
    x: -180,
    z: riverCenterZ(-180),
    length: 30,
    width: 16,
    axis: 'z',
    deckHeight: 3.4,
    archHeight: 11.5,
  },
  {
    id: 'bridge_midwest',
    name: 'Promenade Arch Bridge',
    x: -120,
    z: riverCenterZ(-120),
    length: 28,
    width: 15,
    axis: 'z',
    deckHeight: 2.9,
    archHeight: 7.2,
  },
  {
    id: 'bridge_westcore',
    name: 'Westgate Girder Bridge',
    x: -60,
    z: riverCenterZ(-60),
    length: 28,
    width: 15,
    axis: 'z',
    deckHeight: 2.9,
    archHeight: 6.8,
  },
  {
    id: 'bridge_meridian_central',
    name: 'Meridian Grand Cable Bridge',
    x: 0,
    z: riverCenterZ(0),
    length: 32,
    width: 16,
    axis: 'z',
    deckHeight: 3.6,
    archHeight: 13.0,
  },
  {
    id: 'bridge_eastcore',
    name: 'Solstice Crossing Bridge',
    x: 60,
    z: riverCenterZ(60),
    length: 28,
    width: 15,
    axis: 'z',
    deckHeight: 2.9,
    archHeight: 6.8,
  },
  {
    id: 'bridge_civic',
    name: 'Civic Steel Truss Bridge',
    x: 120,
    z: riverCenterZ(120),
    length: 30,
    width: 16,
    axis: 'z',
    deckHeight: 3.4,
    archHeight: 10.2,
  },
  {
    id: 'bridge_foundry',
    name: 'Foundry Freight Bridge',
    x: 200,
    z: riverCenterZ(200),
    length: 28,
    width: 15,
    axis: 'z',
    deckHeight: 2.9,
    archHeight: 7.0,
  },
  {
    id: 'bridge_village',
    name: 'Cedar Creek Span',
    x: 290,
    z: riverCenterZ(290),
    length: 28,
    width: 15,
    axis: 'z',
    deckHeight: 2.8,
    archHeight: 6.5,
  },
  {
    id: 'bridge_highway_east',
    name: 'East Coastal Beltway Bridge',
    x: PERIMETER_HIGHWAY,
    z: riverCenterZ(PERIMETER_HIGHWAY),
    length: 30,
    width: 16,
    axis: 'z',
    deckHeight: 3.2,
    archHeight: 8.5,
  },
  {
    id: 'bridge_highway_west',
    name: 'West Coastal Beltway Bridge',
    x: -PERIMETER_HIGHWAY,
    z: riverCenterZ(-PERIMETER_HIGHWAY),
    length: 30,
    width: 16,
    axis: 'z',
    deckHeight: 3.2,
    archHeight: 8.5,
  },
];

export const STREET_NAMES: StreetNameDef[] = [
  { id: 'st_w300', name: 'Union Terminal Pkwy', x: -300, z: -20, axis: 'z' },
  { id: 'st_w180', name: 'Vanguard Mile Ave', x: -180, z: -20, axis: 'z' },
  { id: 'st_w120', name: 'Promenade Way', x: -120, z: 25, axis: 'z' },
  { id: 'st_w60', name: 'Safehouse Row', x: -60, z: 25, axis: 'z' },
  { id: 'st_0', name: 'Meridian Grand Blvd', x: 0, z: 0, axis: 'z' },
  { id: 'st_e60', name: 'Solstice Ave', x: 60, z: -20, axis: 'z' },
  { id: 'st_e120', name: 'Civic Plaza Blvd', x: 120, z: 10, axis: 'z' },
  { id: 'st_e200', name: 'Foundry Industrial Way', x: 200, z: 150, axis: 'z' },
  { id: 'st_e290', name: 'Cedar Ridge Rd', x: 290, z: -80, axis: 'z' },
  { id: 'st_n300', name: 'Crestview Overlook Dr', x: -80, z: -300, axis: 'x' },
  { id: 'st_n180', name: 'Botanic Parkside Dr', x: 0, z: -180, axis: 'x' },
  { id: 'st_n120', name: 'Horizon North St', x: -80, z: -120, axis: 'x' },
  { id: 'st_n60', name: 'Dealership Row', x: 0, z: -60, axis: 'x' },
  { id: 'st_0_x', name: 'Central Crosstown St', x: -90, z: 0, axis: 'x' },
  { id: 'st_s60', name: 'Riverfront North St', x: -90, z: 60, axis: 'x' },
  { id: 'st_s120', name: 'Canal South Ave', x: 0, z: 120, axis: 'x' },
  { id: 'st_s210', name: 'Coral Bay Boardwalk Blvd', x: 0, z: 210, axis: 'x' },
  { id: 'st_s310', name: 'Port Meridian Causeway', x: 200, z: 310, axis: 'x' },
  { id: 'st_hwy_n', name: 'Meridian Outer Beltway N', x: 0, z: -PERIMETER_HIGHWAY, axis: 'x' },
  { id: 'st_hwy_s', name: 'Coastal Ring Highway S', x: -200, z: PERIMETER_HIGHWAY, axis: 'x' },
];

// Low-lying coastal, harbor, canal, and park valley pockets where nighttime fog settles
export const LOW_LYING_FOG_ZONES: FogZoneDef[] = [
  {
    id: 'fog_coral_bay',
    name: 'Coral Bay Coastal Mist',
    x: 0,
    z: 278,
    radiusX: 122,
    radiusZ: 74,
    peakDensity: 0.96,
    maxHeight: 5.8,
    tint: '#7ea2c9',
  },
  {
    id: 'fog_port_meridian',
    name: 'Port Meridian Harbor Fog',
    x: 245,
    z: 288,
    radiusX: 118,
    radiusZ: 96,
    peakDensity: 1.0,
    maxHeight: 6.4,
    tint: '#6f96bd',
  },
  {
    id: 'fog_botanic_basin',
    name: 'Botanic Commons Valley Mist',
    x: 0,
    z: -162,
    radiusX: 94,
    radiusZ: 64,
    peakDensity: 0.88,
    maxHeight: 5.0,
    tint: '#79a6b8',
  },
  {
    id: 'fog_industrial_canal',
    name: 'Coastal River Valley Mist',
    x: 40,
    z: 104,
    radiusX: 280,
    radiusZ: 34,
    peakDensity: 0.9,
    maxHeight: 4.8,
    tint: '#859eb8',
  },
  {
    id: 'fog_airport_tarmac',
    name: 'Airport Lowland Tarmac Mist',
    x: -245,
    z: 282,
    radiusX: 108,
    radiusZ: 70,
    peakDensity: 0.9,
    maxHeight: 5.2,
    tint: '#829bb8',
  },
];

export function isOnRoad(x: number, z: number): boolean {
  const half = ROAD_WIDTH * 0.5;
  for (const rx of ROAD_X) {
    if (Math.abs(x - rx) <= half && z >= -PERIMETER_HIGHWAY - 7 && z <= PERIMETER_HIGHWAY + 7) {
      return true;
    }
  }
  for (const rz of ROAD_Z) {
    if (Math.abs(z - rz) <= half && x >= -PERIMETER_HIGHWAY - 7 && x <= PERIMETER_HIGHWAY + 7) {
      return true;
    }
  }
  // Outer Perimeter Highway Loop
  if (
    (Math.abs(Math.abs(x) - PERIMETER_HIGHWAY) <= half + 1 && Math.abs(z) <= PERIMETER_HIGHWAY + 8) ||
    (Math.abs(Math.abs(z) - PERIMETER_HIGHWAY) <= half + 1 && Math.abs(x) <= PERIMETER_HIGHWAY + 8)
  ) {
    return true;
  }
  return false;
}

export function bridgeHeightAt(x: number, z: number): number | null {
  for (const b of BRIDGES) {
    const hw = b.width * 0.5 + 0.6;
    const hl = b.length * 0.5;
    const dx = Math.abs(x - b.x);
    const dz = Math.abs(z - b.z);
    if (b.axis === 'z') {
      if (dx <= hw && dz <= hl) {
        const t = dz / hl; // 0 at mid-span, 1 at approach ramp ends
        return b.deckHeight * Math.cos(t * Math.PI * 0.5);
      }
    } else {
      if (dz <= hw && dx <= hl) {
        const t = dx / hl;
        return b.deckHeight * Math.cos(t * Math.PI * 0.5);
      }
    }
  }
  return null;
}

export function isInRiverChannel(x: number, z: number): boolean {
  if (Math.abs(x) > 395) return false;
  return Math.abs(z - riverCenterZ(x)) < RIVER_HALF_WIDTH;
}

export function terrainBedHeightAt(x: number, z: number): number {
  // Island coastline falloff outside playable bounds
  const edgeDist = Math.max(Math.abs(x) - 392, Math.abs(z) - 392);
  if (edgeDist > 0) {
    return Math.max(-3.5, -edgeDist * 0.14);
  }

  // Coastal River carved channel (smooth banks outside road/bridge alignments)
  const distToRiver = Math.abs(z - riverCenterZ(x));
  if (distToRiver < RIVER_HALF_WIDTH + 4.5 && Math.abs(x) < 395) {
    const t = Math.max(0, 1 - distToRiver / (RIVER_HALF_WIDTH + 4.5));
    return -2.4 * t * t;
  }

  // Coral Bay sandy beach slope into water
  if (x > -108 && x < 108 && z > 248) {
    const t = (z - 248) / 80;
    return Math.max(-2.2, -t * 1.8);
  }

  // Keep road corridors cleanly graded
  if (isOnRoad(x, z)) return 0;

  // Keep building plots flat so structures and doorways never tilt or float
  for (const b of BUILDINGS) {
    if (Math.abs(x - b.x) < b.width * 0.72 + 4 && Math.abs(z - b.z) < b.depth * 0.72 + 4) {
      return 0;
    }
  }

  // Timber Ridge mountain & highlands in NW corner
  if (x < -195 && z < -225) {
    const dx = Math.max(0, -195 - x);
    const dz = Math.max(0, -225 - z);
    const dist = Math.sqrt(dx * dx + dz * dz);
    const ridge =
      Math.sin(x * 0.032) * Math.cos(z * 0.032) * 3.8 +
      Math.min(23, dist * 0.135);
    return Math.max(0, ridge);
  }

  // Gentle East Cedar Ridge hills in NE greenbelt
  if (x > 305 && z < -180) {
    const dx = Math.max(0, x - 305);
    const dz = Math.max(0, -180 - z);
    const hill = Math.sin(x * 0.04) * Math.cos(z * 0.04) * 2.2 + Math.min(11, Math.hypot(dx, dz) * 0.08);
    return Math.max(0, hill);
  }

  // Gentle rolling lawn relief in Botanic Commons outside paths
  if (x > -105 && x < 105 && z > -225 && z < -135) {
    return Math.max(0, Math.sin(x * 0.045) * Math.cos(z * 0.045) * 0.9);
  }

  return 0;
}

export function groundHeightAt(x: number, z: number): number {
  const bH = bridgeHeightAt(x, z);
  if (bH !== null) return bH;
  return terrainBedHeightAt(x, z);
}

export function sampleLowlandFogFactor(
  x: number,
  y: number,
  z: number
): { factor: number; zoneName: string | null; tint: string } {
  const groundY = groundHeightAt(x, z);
  if (groundY > 3.5) {
    return { factor: 0, zoneName: null, tint: '#6f96bd' };
  }

  let bestFactor = 0;
  let bestName: string | null = null;
  let bestTint = '#6f96bd';

  for (const zone of LOW_LYING_FOG_ZONES) {
    const nx = (x - zone.x) / zone.radiusX;
    const nz = (z - zone.z) / zone.radiusZ;
    const r2 = nx * nx + nz * nz;
    if (r2 >= 1.0) continue;

    const radialFalloff = Math.pow(1 - r2, 1.35);
    const relY = Math.max(0, y - groundY);
    const heightFalloff =
      relY >= zone.maxHeight
        ? 0
        : 1 - Math.pow(relY / zone.maxHeight, 1.8);
    const elevBoost = groundY < 0 ? 1.12 : 1.0;
    const f = Math.min(1, radialFalloff * heightFalloff * zone.peakDensity * elevBoost);
    if (f > bestFactor) {
      bestFactor = f;
      bestName = f > 0.16 ? zone.name : null;
      bestTint = zone.tint;
    }
  }

  return { factor: bestFactor, zoneName: bestName, tint: bestTint };
}

export function getDistrictAt(x: number, z: number): DistrictId {
  for (const d of DISTRICTS) {
    if (
      x >= d.bounds.minX &&
      x <= d.bounds.maxX &&
      z >= d.bounds.minZ &&
      z <= d.bounds.maxZ
    ) {
      return d.id;
    }
  }
  if (x < 0 && z < 0) return 'highlands';
  if (x >= 0 && z < 0) return 'residential';
  if (x < 0 && z >= 0) return 'airport';
  return 'port';
}

export const BUILDINGS: BuildingDef[] = [
  // === ENTERABLE CORE & STORY BUILDINGS ===
  {
    id: 'bld_safehouse',
    name: 'Meridian Safehouse Loft',
    district: 'downtown',
    category: 'house',
    x: -36,
    z: 28,
    width: 18,
    depth: 16,
    height: 11,
    rotationY: 0,
    facadeColor: '#334155',
    trimColor: '#f59e0b',
    style: 'modern',
    enterable: true,
    openingHours: 'Private 24H',
    interior: {
      floorColor: '#785a40',
      wallColor: '#e2e8f0',
      accentColor: '#f59e0b',
      lightingColor: '#fde68a',
      layoutType: 'apartment',
      floors: 2,
    },
  },
  {
    id: 'bld_girlfriend',
    name: "Lucia's Coastal Loft",
    district: 'waterfront',
    category: 'girlfriend_house',
    x: -90,
    z: 155,
    width: 18,
    depth: 16,
    height: 10,
    rotationY: 0,
    facadeColor: '#9f1239',
    trimColor: '#fda4af',
    style: 'modern',
    enterable: true,
    openingHours: 'Private 24H',
    interior: {
      floorColor: '#7c5338',
      wallColor: '#fff1f2',
      accentColor: '#ec4899',
      lightingColor: '#fecdd3',
      layoutType: 'apartment',
      floors: 2,
    },
  },
  {
    id: 'bld_office',
    name: 'Meridian Apex Tower',
    district: 'downtown',
    category: 'office',
    x: 32,
    z: -32,
    width: 24,
    depth: 22,
    height: 36,
    rotationY: Math.PI,
    facadeColor: '#1e293b',
    trimColor: '#38bdf8',
    style: 'skyscraper',
    enterable: true,
    openingHours: '08:00 – 19:00',
    interior: {
      floorColor: '#cbd5e1',
      wallColor: '#f1f5f9',
      accentColor: '#0284c7',
      lightingColor: '#e0f2fe',
      layoutType: 'office',
      floors: 3,
      hasElevator: true,
    },
  },
  {
    id: 'bld_bistro',
    name: 'Skyline Bistro & Cafe',
    district: 'shopping_street',
    category: 'restaurant',
    x: -152,
    z: -28,
    width: 18,
    depth: 16,
    height: 8,
    rotationY: Math.PI / 2,
    facadeColor: '#7c2d12',
    trimColor: '#fbbf24',
    style: 'brick',
    enterable: true,
    shopId: 'shop_bistro',
    openingHours: '07:00 – 23:30',
    interior: {
      floorColor: '#5c4033',
      wallColor: '#fef3c7',
      accentColor: '#d97706',
      lightingColor: '#fcd34d',
      layoutType: 'restaurant',
      floors: 1,
    },
  },

  // === 7 ENTERABLE CLOTHING & FASHION STORES ===
  {
    id: 'bld_fashion',
    name: 'Meridian Outfitters (General)',
    district: 'shopping_street',
    category: 'clothing_store',
    x: -152,
    z: 30,
    width: 18,
    depth: 16,
    height: 9,
    rotationY: Math.PI / 2,
    facadeColor: '#1e1b4b',
    trimColor: '#818cf8',
    style: 'modern',
    enterable: true,
    shopId: 'shop_general_clothing',
    openingHours: '09:00 – 22:00',
    interior: {
      floorColor: '#e4e4e7',
      wallColor: '#fafafa',
      accentColor: '#6366f1',
      lightingColor: '#ffffff',
      layoutType: 'boutique',
      floors: 1,
      clothingStoreType: 'general',
    },
  },
  {
    id: 'bld_cloth_sportswear',
    name: 'Stridex Athletics (Sportswear)',
    district: 'shopping_street',
    category: 'clothing_store',
    x: -210,
    z: 81,
    width: 18,
    depth: 12,
    height: 8,
    rotationY: -Math.PI / 2,
    facadeColor: '#064e3b',
    trimColor: '#10b981',
    style: 'modern',
    enterable: true,
    shopId: 'shop_sportswear',
    openingHours: '08:00 – 22:00',
    interior: {
      floorColor: '#d1fae5',
      wallColor: '#f8fafc',
      accentColor: '#10b981',
      lightingColor: '#ecfdf5',
      layoutType: 'boutique',
      floors: 1,
      clothingStoreType: 'sportswear',
    },
  },
  {
    id: 'bld_cloth_luxury',
    name: 'Maison Aurelia (Luxury)',
    district: 'downtown',
    category: 'clothing_store',
    x: -34,
    z: -32,
    width: 18,
    depth: 16,
    height: 10,
    rotationY: 0,
    facadeColor: '#18181b',
    trimColor: '#eab308',
    style: 'modern',
    enterable: true,
    shopId: 'shop_luxury',
    openingHours: '10:00 – 22:00',
    interior: {
      floorColor: '#e7e5e4',
      wallColor: '#fafaf9',
      accentColor: '#ca8a04',
      lightingColor: '#fef9c3',
      layoutType: 'boutique',
      floors: 1,
      clothingStoreType: 'luxury',
    },
  },
  {
    id: 'bld_cloth_streetwear',
    name: 'District Nine Studio (Streetwear)',
    district: 'shopping_street',
    category: 'clothing_store',
    x: -152,
    z: 81,
    width: 16,
    depth: 12,
    height: 9,
    rotationY: Math.PI / 2,
    facadeColor: '#27272a',
    trimColor: '#f43f5e',
    style: 'modern',
    enterable: true,
    shopId: 'shop_streetwear',
    openingHours: '11:00 – 23:00',
    interior: {
      floorColor: '#3f3f46',
      wallColor: '#18181b',
      accentColor: '#f43f5e',
      lightingColor: '#ffe4e6',
      layoutType: 'boutique',
      floors: 1,
      clothingStoreType: 'streetwear',
    },
  },
  {
    id: 'bld_cloth_sneakers',
    name: 'SoleVault Meridian (Sneakers)',
    district: 'shopping_street',
    category: 'shoe_store',
    x: -260,
    z: -90,
    width: 18,
    depth: 16,
    height: 8,
    rotationY: 0,
    facadeColor: '#0c4a6e',
    trimColor: '#38bdf8',
    style: 'mall',
    enterable: true,
    shopId: 'shop_sneakers',
    openingHours: '10:00 – 21:30',
    interior: {
      floorColor: '#e2e8f0',
      wallColor: '#f1f5f9',
      accentColor: '#0284c7',
      lightingColor: '#e0f2fe',
      layoutType: 'boutique',
      floors: 1,
      clothingStoreType: 'sneakers',
    },
  },
  {
    id: 'bld_cloth_jersey',
    name: 'Hardwood Legacy (Jerseys)',
    district: 'downtown',
    category: 'clothing_store',
    x: 32,
    z: 81,
    width: 16,
    depth: 12,
    height: 8,
    rotationY: 0,
    facadeColor: '#7c2d12',
    trimColor: '#f97316',
    style: 'modern',
    enterable: true,
    shopId: 'shop_jersey',
    openingHours: '10:00 – 22:00',
    interior: {
      floorColor: '#92400e',
      wallColor: '#fef3c7',
      accentColor: '#ea580c',
      lightingColor: '#ffedd5',
      layoutType: 'boutique',
      floors: 1,
      clothingStoreType: 'jersey',
    },
  },
  {
    id: 'bld_cloth_accessories',
    name: 'Carat & Chrono (Accessories)',
    district: 'downtown',
    category: 'clothing_store',
    x: -34,
    z: 81,
    width: 14,
    depth: 12,
    height: 8,
    rotationY: 0,
    facadeColor: '#3b0764',
    trimColor: '#ec4899',
    style: 'modern',
    enterable: true,
    shopId: 'shop_accessories',
    openingHours: '10:00 – 21:00',
    interior: {
      floorColor: '#f8fafc',
      wallColor: '#fdf2f8',
      accentColor: '#db2777',
      lightingColor: '#fce7f3',
      layoutType: 'boutique',
      floors: 1,
      clothingStoreType: 'accessories',
    },
  },

  // === ESSENTIAL BUSINESSES & SPECIALTY SHOPS ===
  {
    id: 'bld_electronics',
    name: 'Circuit & Lens Smartphone Store',
    district: 'shopping_street',
    category: 'smartphone_store',
    x: -210,
    z: -30,
    width: 18,
    depth: 16,
    height: 9,
    rotationY: -Math.PI / 2,
    facadeColor: '#0f172a',
    trimColor: '#06b6d4',
    style: 'mall',
    enterable: true,
    shopId: 'shop_electronics',
    openingHours: '09:00 – 21:00',
    interior: {
      floorColor: '#1e293b',
      wallColor: '#334155',
      accentColor: '#06b6d4',
      lightingColor: '#cffafe',
      layoutType: 'electronics',
      floors: 1,
    },
  },
  {
    id: 'bld_market',
    name: 'FreshLane Grocery & Market',
    district: 'shopping_street',
    category: 'grocery_store',
    x: -210,
    z: 32,
    width: 22,
    depth: 18,
    height: 8,
    rotationY: -Math.PI / 2,
    facadeColor: '#14532d',
    trimColor: '#4ade80',
    style: 'mall',
    enterable: true,
    shopId: 'shop_market',
    openingHours: '06:00 – 23:00',
    interior: {
      floorColor: '#f1f5f9',
      wallColor: '#ecfdf5',
      accentColor: '#16a34a',
      lightingColor: '#ffffff',
      layoutType: 'supermarket',
      floors: 1,
    },
  },
  {
    id: 'bld_gun_shop',
    name: 'Meridian Arms & Tactical',
    district: 'downtown',
    category: 'gun_shop',
    x: 88,
    z: -90,
    width: 18,
    depth: 16,
    height: 8,
    rotationY: 0,
    facadeColor: '#27272a',
    trimColor: '#dc2626',
    style: 'industrial',
    enterable: true,
    shopId: 'shop_gun',
    openingHours: '08:00 – 22:00',
    interior: {
      floorColor: '#475569',
      wallColor: '#1e293b',
      accentColor: '#ef4444',
      lightingColor: '#fee2e2',
      layoutType: 'gun_shop',
      floors: 1,
    },
  },
  {
    id: 'bld_barber',
    name: 'SharpEdge Barber Studio',
    district: 'downtown',
    category: 'barber',
    x: -90,
    z: 81,
    width: 14,
    depth: 12,
    height: 7,
    rotationY: 0,
    facadeColor: '#7c2d12',
    trimColor: '#f97316',
    style: 'brick',
    enterable: true,
    shopId: 'shop_barber',
    openingHours: '09:00 – 20:00',
    interior: {
      floorColor: '#d6d3d1',
      wallColor: '#fef3c7',
      accentColor: '#ea580c',
      lightingColor: '#fffbeb',
      layoutType: 'barber',
      floors: 1,
    },
  },
  {
    id: 'bld_bank',
    name: 'Meridian National Bank',
    district: 'waterfront',
    category: 'bank',
    x: 90,
    z: 156,
    width: 24,
    depth: 18,
    height: 14,
    rotationY: 0,
    facadeColor: '#1e293b',
    trimColor: '#eab308',
    style: 'civic',
    enterable: true,
    openingHours: '09:00 – 17:00',
    interior: {
      floorColor: '#e2e8f0',
      wallColor: '#f8fafc',
      accentColor: '#ca8a04',
      lightingColor: '#fef9c3',
      layoutType: 'bank',
      floors: 1,
    },
  },
  {
    id: 'bld_gym',
    name: 'IronPeak Fitness Club',
    district: 'luxury_hills',
    category: 'gym',
    x: -246,
    z: -152,
    width: 22,
    depth: 18,
    height: 9,
    rotationY: 0,
    facadeColor: '#1e293b',
    trimColor: '#84cc16',
    style: 'modern',
    enterable: true,
    shopId: 'shop_gym',
    openingHours: '05:00 – 23:00',
    interior: {
      floorColor: '#334155',
      wallColor: '#0f172a',
      accentColor: '#84cc16',
      lightingColor: '#ecfccb',
      layoutType: 'gym',
      floors: 1,
    },
  },
  {
    id: 'bld_nightclub',
    name: 'Club Neon Mirage',
    district: 'waterfront',
    category: 'nightclub',
    x: -88,
    z: 242,
    width: 22,
    depth: 18,
    height: 10,
    rotationY: 0,
    facadeColor: '#1e1b4b',
    trimColor: '#c084fc',
    style: 'modern',
    enterable: true,
    shopId: 'shop_nightclub',
    openingHours: '21:00 – 04:00',
    interior: {
      floorColor: '#09090b',
      wallColor: '#1e1b4b',
      accentColor: '#a855f7',
      lightingColor: '#e879f9',
      layoutType: 'nightclub',
      floors: 1,
    },
  },
  {
    id: 'bld_dealership',
    name: 'Meridian Prestige Motors',
    district: 'downtown',
    category: 'dealership',
    x: -34,
    z: -88,
    width: 26,
    depth: 20,
    height: 10,
    rotationY: 0,
    facadeColor: '#0f172a',
    trimColor: '#38bdf8',
    style: 'modern',
    enterable: true,
    shopId: 'shop_dealership',
    openingHours: '08:00 – 21:00',
    interior: {
      floorColor: '#94a3b8',
      wallColor: '#1e293b',
      accentColor: '#38bdf8',
      lightingColor: '#f8fafc',
      layoutType: 'dealership',
      floors: 1,
    },
  },
  {
    id: 'bld_police',
    name: 'Precinct 4 Police HQ',
    district: 'civic_plaza',
    category: 'police',
    x: 158,
    z: -32,
    width: 24,
    depth: 20,
    height: 14,
    rotationY: -Math.PI / 2,
    facadeColor: '#1e3a5f',
    trimColor: '#60a5fa',
    style: 'civic',
    enterable: true,
    openingHours: 'Open 24 Hours',
    interior: {
      floorColor: '#cbd5e1',
      wallColor: '#e2e8f0',
      accentColor: '#2563eb',
      lightingColor: '#eff6ff',
      layoutType: 'police',
      floors: 2,
    },
  },
  {
    id: 'bld_hospital',
    name: 'Meridian Central Hospital',
    district: 'civic_plaza',
    category: 'hospital',
    x: 160,
    z: 32,
    width: 26,
    depth: 22,
    height: 18,
    rotationY: -Math.PI / 2,
    facadeColor: '#f8fafc',
    trimColor: '#ef4444',
    style: 'civic',
    enterable: true,
    openingHours: 'Open 24 Hours',
    interior: {
      floorColor: '#f8fafc',
      wallColor: '#f1f5f9',
      accentColor: '#dc2626',
      lightingColor: '#ffffff',
      layoutType: 'hospital',
      floors: 2,
      hasElevator: true,
    },
  },
  {
    id: 'bld_hotel',
    name: 'Coral Bay Grand Hotel',
    district: 'waterfront',
    category: 'hotel',
    x: -36,
    z: 155,
    width: 26,
    depth: 20,
    height: 24,
    rotationY: 0,
    facadeColor: '#fef3c7',
    trimColor: '#0ea5e9',
    style: 'modern',
    enterable: true,
    openingHours: 'Open 24 Hours',
    interior: {
      floorColor: '#7c2d12',
      wallColor: '#fefce8',
      accentColor: '#eab308',
      lightingColor: '#fef08a',
      layoutType: 'hotel',
      floors: 3,
      hasElevator: true,
    },
  },
  {
    id: 'bld_garage',
    name: 'Harbor Custom & Repair',
    district: 'industrial',
    category: 'garage',
    x: 158,
    z: 156,
    width: 22,
    depth: 18,
    height: 9,
    rotationY: -Math.PI / 2,
    facadeColor: '#3f3f46',
    trimColor: '#f97316',
    style: 'industrial',
    enterable: true,
    shopId: 'shop_garage',
    openingHours: '06:00 – 22:00',
    interior: {
      floorColor: '#52525b',
      wallColor: '#27272a',
      accentColor: '#f97316',
      lightingColor: '#fed7aa',
      layoutType: 'garage',
      floors: 1,
    },
  },
  {
    id: 'bld_warehouse',
    name: 'Foundry Freight Depot',
    district: 'industrial',
    category: 'office',
    x: 245,
    z: 156,
    width: 24,
    depth: 20,
    height: 10,
    rotationY: Math.PI,
    facadeColor: '#475569',
    trimColor: '#eab308',
    style: 'industrial',
    enterable: true,
    openingHours: '06:00 – 20:00',
    interior: {
      floorColor: '#64748b',
      wallColor: '#334155',
      accentColor: '#eab308',
      lightingColor: '#fef9c3',
      layoutType: 'warehouse',
      floors: 1,
    },
  },
  {
    id: 'bld_villa',
    name: 'Crestview Horizon Villa',
    district: 'luxury_hills',
    category: 'house',
    x: -235,
    z: -235,
    width: 22,
    depth: 18,
    height: 10,
    rotationY: 0,
    facadeColor: '#f8fafc',
    trimColor: '#ca8a04',
    style: 'villa',
    enterable: true,
    openingHours: 'Private 24H',
    interior: {
      floorColor: '#d6d3d1',
      wallColor: '#fafaf9',
      accentColor: '#ca8a04',
      lightingColor: '#fef3c7',
      layoutType: 'villa',
      floors: 2,
    },
  },
  {
    id: 'bld_cottage',
    name: 'Cedar Creek Tavern',
    district: 'village',
    category: 'restaurant',
    x: 326,
    z: -88,
    width: 16,
    depth: 14,
    height: 7,
    rotationY: -Math.PI / 2,
    facadeColor: '#78350f',
    trimColor: '#65a30d',
    style: 'cottage',
    enterable: true,
    shopId: 'shop_bistro',
    openingHours: '08:00 – 23:00',
    interior: {
      floorColor: '#451a03',
      wallColor: '#fef3c7',
      accentColor: '#84cc16',
      lightingColor: '#fde68a',
      layoutType: 'restaurant',
      floors: 1,
    },
  },

  // === SPECIAL LANDMARKS FOR ALL REMAINING MAP ICON CATEGORIES ===
  {
    id: 'bld_car_wash',
    name: 'SplashPro Auto Wash',
    district: 'waterfront',
    category: 'car_wash',
    x: -90,
    z: 186,
    width: 14,
    depth: 12,
    height: 5,
    rotationY: 0,
    facadeColor: '#0284c7',
    trimColor: '#38bdf8',
    style: 'modern',
    enterable: false,
    shopId: 'shop_carwash',
    openingHours: '07:00 – 22:00',
  },
  {
    id: 'bld_dealer',
    name: 'Vance Underground Contact',
    district: 'industrial',
    category: 'dealer',
    x: 158,
    z: 255,
    width: 14,
    depth: 12,
    height: 7,
    rotationY: 0,
    facadeColor: '#27272a',
    trimColor: '#a855f7',
    style: 'industrial',
    enterable: false,
    openingHours: '20:00 – 05:00',
  },
  {
    id: 'bld_prison',
    name: 'Meridian State Penitentiary',
    district: 'civic_plaza',
    category: 'prison',
    x: 246,
    z: -90,
    width: 34,
    depth: 26,
    height: 11,
    rotationY: 0,
    facadeColor: '#475569',
    trimColor: '#94a3b8',
    style: 'industrial',
    enterable: false,
    openingHours: 'Restricted 24H',
  },
  {
    id: 'bld_marina',
    name: 'Coral Bay Yacht Marina',
    district: 'waterfront',
    category: 'marina',
    x: 88,
    z: 278,
    width: 18,
    depth: 14,
    height: 5,
    rotationY: 0,
    facadeColor: '#0f766e',
    trimColor: '#2dd4bf',
    style: 'modern',
    enterable: false,
    openingHours: '05:00 – 23:00',
  },
  {
    id: 'bld_helipad_park',
    name: 'Meridian North Helipad',
    district: 'central_park',
    category: 'helipad',
    x: 28,
    z: -248,
    width: 14,
    depth: 14,
    height: 1.5,
    rotationY: 0,
    facadeColor: '#334155',
    trimColor: '#38bdf8',
    style: 'modern',
    enterable: false,
    openingHours: 'Open 24 Hours',
  },
  {
    id: 'bld_helipad_port',
    name: 'Port Horizon Helipad',
    district: 'port',
    category: 'helipad',
    x: 245,
    z: 282,
    width: 14,
    depth: 14,
    height: 1.5,
    rotationY: 0,
    facadeColor: '#334155',
    trimColor: '#f59e0b',
    style: 'modern',
    enterable: false,
    openingHours: 'Open 24 Hours',
  },
  {
    id: 'atm_downtown',
    name: 'Meridian Plaza ATM',
    district: 'downtown',
    category: 'atm',
    x: -48,
    z: -16,
    width: 2.2,
    depth: 2.2,
    height: 2.4,
    rotationY: 0,
    facadeColor: '#0f172a',
    trimColor: '#10b981',
    style: 'modern',
    enterable: false,
    openingHours: 'Open 24 Hours',
  },
  {
    id: 'atm_boardwalk',
    name: 'Coral Bay Boardwalk ATM',
    district: 'waterfront',
    category: 'atm',
    x: 12,
    z: 222,
    width: 2.2,
    depth: 2.2,
    height: 2.4,
    rotationY: 0,
    facadeColor: '#0f172a',
    trimColor: '#10b981',
    style: 'modern',
    enterable: false,
    openingHours: 'Open 24 Hours',
  },

  // === LANDMARK NON-ENTERABLE CITY ARCHITECTURE ===
  { id: 'dt_1', name: 'Aegis Financial Center', district: 'downtown', category: 'office', x: 32, z: 32, width: 26, depth: 24, height: 54, rotationY: 0, facadeColor: '#0f172a', trimColor: '#38bdf8', style: 'skyscraper', enterable: false },
  { id: 'dt_2', name: 'Meridian Trade Spire', district: 'downtown', category: 'office', x: -90, z: -32, width: 22, depth: 22, height: 48, rotationY: 0, facadeColor: '#1e293b', trimColor: '#cbd5e1', style: 'skyscraper', enterable: false },
  { id: 'dt_3', name: 'Beacon Media Tower', district: 'downtown', category: 'office', x: -90, z: 32, width: 20, depth: 20, height: 42, rotationY: 0, facadeColor: '#334155', trimColor: '#f59e0b', style: 'skyscraper', enterable: false },
  { id: 'dt_4', name: 'Solstice Plaza', district: 'downtown', category: 'office', x: 90, z: -32, width: 22, depth: 20, height: 38, rotationY: 0, facadeColor: '#1e293b', trimColor: '#0ea5e9', style: 'skyscraper', enterable: false },
  { id: 'dt_5', name: 'Vanguard Residences', district: 'downtown', category: 'house', x: 90, z: 32, width: 22, depth: 20, height: 30, rotationY: 0, facadeColor: '#475569', trimColor: '#e2e8f0', style: 'modern', enterable: false },
  { id: 'dt_6', name: 'Central Plaza Lofts', district: 'downtown', category: 'house', x: 32, z: -88, width: 22, depth: 18, height: 28, rotationY: 0, facadeColor: '#64748b', trimColor: '#fbbf24', style: 'modern', enterable: false },
  { id: 'dt_7', name: 'Horizon West Suites', district: 'downtown', category: 'hotel', x: -90, z: -88, width: 22, depth: 18, height: 34, rotationY: 0, facadeColor: '#27272a', trimColor: '#38bdf8', style: 'skyscraper', enterable: false },
  { id: 'dt_8', name: 'Metro Fuel Station', district: 'downtown', category: 'fuel', x: 88, z: 81, width: 16, depth: 12, height: 5, rotationY: 0, facadeColor: '#b91c1c', trimColor: '#f8fafc', style: 'modern', enterable: false },

  // Civic Quarter
  { id: 'cv_1', name: 'Fire Station Engine 4', district: 'civic_plaza', category: 'fire', x: 160, z: -90, width: 24, depth: 18, height: 10, rotationY: 0, facadeColor: '#991b1b', trimColor: '#f8fafc', style: 'civic', enterable: false },
  { id: 'cv_2', name: 'Municipal Court Hall', district: 'civic_plaza', category: 'office', x: 240, z: -30, width: 24, depth: 22, height: 16, rotationY: 0, facadeColor: '#e2e8f0', trimColor: '#475569', style: 'civic', enterable: false },
  { id: 'cv_3', name: 'Civic Fuel Depot', district: 'civic_plaza', category: 'fuel', x: 240, z: 32, width: 14, depth: 12, height: 5, rotationY: 0, facadeColor: '#0284c7', trimColor: '#f8fafc', style: 'modern', enterable: false },

  // Shopping Street
  { id: 'sh_1', name: 'Vanguard Grand Mall', district: 'shopping_street', category: 'clothing_store', x: -152, z: -90, width: 26, depth: 22, height: 15, rotationY: 0, facadeColor: '#334155', trimColor: '#f59e0b', style: 'mall', enterable: false },
  { id: 'sh_2', name: 'Cinema Meridian', district: 'shopping_street', category: 'cinema', x: -210, z: -90, width: 22, depth: 20, height: 14, rotationY: 0, facadeColor: '#18181b', trimColor: '#ec4899', style: 'mall', enterable: false },

  // Transit Hub (Railway + Bus Terminal)
  { id: 'tr_1', name: 'Union Rail Station', district: 'transit_hub', category: 'transit', x: -260, z: -32, width: 32, depth: 20, height: 13, rotationY: Math.PI / 2, facadeColor: '#7c2d12', trimColor: '#e2e8f0', style: 'civic', enterable: false },
  { id: 'tr_2', name: 'Metro Bus Concourse', district: 'transit_hub', category: 'transit', x: -260, z: 32, width: 28, depth: 18, height: 8, rotationY: Math.PI / 2, facadeColor: '#0369a1', trimColor: '#f8fafc', style: 'modern', enterable: false },

  // University Campus
  { id: 'un_1', name: 'Meridian Library Hall', district: 'campus', category: 'office', x: 160, z: -152, width: 28, depth: 20, height: 14, rotationY: 0, facadeColor: '#7f1d1d', trimColor: '#fde68a', style: 'brick', enterable: false },
  { id: 'un_2', name: 'Science & Tech Wing', district: 'campus', category: 'office', x: 240, z: -152, width: 26, depth: 18, height: 12, rotationY: 0, facadeColor: '#e2e8f0', trimColor: '#6366f1', style: 'modern', enterable: false },
  { id: 'un_3', name: 'Varsity Commons Cafe', district: 'campus', category: 'restaurant', x: 160, z: -214, width: 18, depth: 14, height: 8, rotationY: 0, facadeColor: '#78350f', trimColor: '#fbbf24', style: 'brick', enterable: false },

  // Oakwood Residential & Apartments
  { id: 'rs_1', name: 'Oakwood Towers A', district: 'residential', category: 'house', x: 160, z: -268, width: 20, depth: 18, height: 20, rotationY: 0, facadeColor: '#94a3b8', trimColor: '#3b82f6', style: 'modern', enterable: false },
  { id: 'rs_2', name: 'Oakwood Towers B', district: 'residential', category: 'house', x: 240, z: -268, width: 20, depth: 18, height: 22, rotationY: 0, facadeColor: '#78716c', trimColor: '#f59e0b', style: 'modern', enterable: false },
  { id: 'rs_3', name: 'Maple Row Homes 1', district: 'residential', category: 'house', x: 160, z: -332, width: 14, depth: 12, height: 7, rotationY: 0, facadeColor: '#b45309', trimColor: '#fef3c7', style: 'brick', enterable: false },
  { id: 'rs_4', name: 'Maple Row Homes 2', district: 'residential', category: 'house', x: 240, z: -332, width: 14, depth: 12, height: 7, rotationY: 0, facadeColor: '#475569', trimColor: '#e2e8f0', style: 'brick', enterable: false },

  // Luxury Hills
  { id: 'lx_1', name: 'Belvedere Estate', district: 'luxury_hills', category: 'house', x: -152, z: -235, width: 22, depth: 18, height: 10, rotationY: 0, facadeColor: '#f8fafc', trimColor: '#eab308', style: 'villa', enterable: false },
  { id: 'lx_2', name: 'Summit Residence', district: 'luxury_hills', category: 'house', x: -152, z: -152, width: 20, depth: 16, height: 9, rotationY: 0, facadeColor: '#f1f5f9', trimColor: '#0ea5e9', style: 'villa', enterable: false },

  // Cedar Creek Village
  { id: 'vg_1', name: 'Cedar Cottage East', district: 'village', category: 'house', x: 326, z: -152, width: 12, depth: 10, height: 6, rotationY: 0, facadeColor: '#92400e', trimColor: '#fef3c7', style: 'cottage', enterable: false },
  { id: 'vg_2', name: 'Cedar Farmstead', district: 'village', category: 'house', x: 326, z: -30, width: 14, depth: 12, height: 6, rotationY: 0, facadeColor: '#78350f', trimColor: '#d97706', style: 'cottage', enterable: false },

  // Industrial & Port
  { id: 'in_1', name: 'Foundry Steel Plant', district: 'industrial', category: 'office', x: 245, z: 240, width: 32, depth: 24, height: 14, rotationY: 0, facadeColor: '#3f3f46', trimColor: '#f97316', style: 'industrial', enterable: false },
  { id: 'in_2', name: 'Port Fuel Terminal', district: 'port', category: 'fuel', x: 160, z: 340, width: 18, depth: 14, height: 6, rotationY: 0, facadeColor: '#b91c1c', trimColor: '#eab308', style: 'industrial', enterable: false },
  { id: 'in_3', name: 'Harbor Logistics Shed', district: 'port', category: 'office', x: 250, z: 342, width: 30, depth: 18, height: 9, rotationY: 0, facadeColor: '#0369a1', trimColor: '#f8fafc', style: 'industrial', enterable: false },

  // Waterfront
  { id: 'wf_1', name: 'Coral Bay Beach Club', district: 'waterfront', category: 'restaurant', x: 36, z: 155, width: 20, depth: 14, height: 8, rotationY: 0, facadeColor: '#fef9c3', trimColor: '#06b6d4', style: 'modern', enterable: false },

  // Airport
  { id: 'ap_1', name: 'Skyway International Airport', district: 'airport', category: 'airport', x: -240, z: 160, width: 42, depth: 22, height: 12, rotationY: 0, facadeColor: '#cbd5e1', trimColor: '#0284c7', style: 'modern', enterable: false },
  { id: 'ap_2', name: 'ATC Control Tower', district: 'airport', category: 'office', x: -165, z: 245, width: 12, depth: 12, height: 34, rotationY: 0, facadeColor: '#475569', trimColor: '#38bdf8', style: 'skyscraper', enterable: false },
  { id: 'ap_3', name: 'Cargo Hangar 1', district: 'airport', category: 'garage', x: -335, z: 160, width: 26, depth: 24, height: 11, rotationY: 0, facadeColor: '#64748b', trimColor: '#f59e0b', style: 'industrial', enterable: false },
];

// === A* ROAD INTERSECTION GPS GRAPH ===
interface RoadNode {
  id: number;
  x: number;
  z: number;
  neighbors: number[];
}

const ROAD_NODES: RoadNode[] = [];
const nodeMap = new Map<string, number>();

for (let xi = 0; xi < ROAD_X.length; xi++) {
  for (let zi = 0; zi < ROAD_Z.length; zi++) {
    const id = ROAD_NODES.length;
    ROAD_NODES.push({ id, x: ROAD_X[xi], z: ROAD_Z[zi], neighbors: [] });
    nodeMap.set(`${xi}_${zi}`, id);
  }
}

for (let xi = 0; xi < ROAD_X.length; xi++) {
  for (let zi = 0; zi < ROAD_Z.length; zi++) {
    const id = nodeMap.get(`${xi}_${zi}`)!;
    if (xi > 0) ROAD_NODES[id].neighbors.push(nodeMap.get(`${xi - 1}_${zi}`)!);
    if (xi < ROAD_X.length - 1) ROAD_NODES[id].neighbors.push(nodeMap.get(`${xi + 1}_${zi}`)!);
    if (zi > 0) ROAD_NODES[id].neighbors.push(nodeMap.get(`${xi}_${zi - 1}`)!);
    if (zi < ROAD_Z.length - 1) ROAD_NODES[id].neighbors.push(nodeMap.get(`${xi}_${zi + 1}`)!);
  }
}

function findNearestRoadNode(x: number, z: number): number {
  let best = 0;
  let bestD = Infinity;
  for (const n of ROAD_NODES) {
    const d = (n.x - x) ** 2 + (n.z - z) ** 2;
    if (d < bestD) {
      bestD = d;
      best = n.id;
    }
  }
  return best;
}

export function computeGpsRoute(
  startX: number,
  startZ: number,
  endX: number,
  endZ: number
): Array<{ x: number; z: number }> {
  const startId = findNearestRoadNode(startX, startZ);
  const goalId = findNearestRoadNode(endX, endZ);

  if (startId === goalId) {
    return [
      { x: startX, z: startZ },
      { x: endX, z: endZ },
    ];
  }

  const open = new Set<number>([startId]);
  const cameFrom = new Map<number, number>();
  const gScore = new Map<number, number>([[startId, 0]]);
  const fScore = new Map<number, number>([
    [
      startId,
      Math.hypot(ROAD_NODES[goalId].x - ROAD_NODES[startId].x, ROAD_NODES[goalId].z - ROAD_NODES[startId].z),
    ],
  ]);

  while (open.size > 0) {
    let current = -1;
    let lowest = Infinity;
    for (const id of open) {
      const f = fScore.get(id) ?? Infinity;
      if (f < lowest) {
        lowest = f;
        current = id;
      }
    }

    if (current === goalId) {
      const path: Array<{ x: number; z: number }> = [{ x: endX, z: endZ }];
      let cur: number | undefined = current;
      while (cur !== undefined) {
        path.push({ x: ROAD_NODES[cur].x, z: ROAD_NODES[cur].z });
        cur = cameFrom.get(cur);
      }
      path.push({ x: startX, z: startZ });
      path.reverse();
      return path;
    }

    open.delete(current);
    const curNode = ROAD_NODES[current];
    for (const nb of curNode.neighbors) {
      const nbNode = ROAD_NODES[nb];
      const tentative =
        (gScore.get(current) ?? Infinity) +
        Math.hypot(nbNode.x - curNode.x, nbNode.z - curNode.z);
      if (tentative < (gScore.get(nb) ?? Infinity)) {
        cameFrom.set(nb, current);
        gScore.set(nb, tentative);
        fScore.set(
          nb,
          tentative +
            Math.hypot(ROAD_NODES[goalId].x - nbNode.x, ROAD_NODES[goalId].z - nbNode.z)
        );
        open.add(nb);
      }
    }
  }

  return [
    { x: startX, z: startZ },
    { x: endX, z: endZ },
  ];
}
