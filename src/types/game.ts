export type WeatherType =
  | 'clear'
  | 'cloudy'
  | 'rain'
  | 'heavy_rain'
  | 'fog'
  | 'thunderstorm';

export type GraphicsPreset = 'low' | 'medium' | 'high' | 'ultra';

export interface GraphicsSettings {
  preset: GraphicsPreset;
  resolutionScale: number; // 0.5 to 1.25
  shadowQuality: 'off' | 'low' | 'medium' | 'high';
  textureQuality: 'low' | 'medium' | 'high';
  drawDistance: number; // 180 to 520
  antiAliasing: boolean;
  reflectionQuality: 'low' | 'medium' | 'high';
  crowdDensity: number; // 0.25 to 1.0
  trafficDensity: number; // 0.25 to 1.0
  grassDensity?: number; // 0 to 1.0
  shaderQuality?: 'standard' | 'enhanced';
}

export type ControllerVendor = 'none' | 'xbox' | 'playstation' | 'generic';

export type GameAction =
  | 'jump'
  | 'back'
  | 'interact'
  | 'exitVehicle'
  | 'prevEquip'
  | 'nextEquip'
  | 'secondary'
  | 'primary'
  | 'sprint'
  | 'cameraReset'
  | 'openMap'
  | 'pause';

export interface ControllerMapping {
  jump: number;        // Xbox A (0), PS Cross (0)
  back: number;        // Xbox B (1), PS Circle (1)
  interact: number;    // Xbox X (2), PS Square (2)
  exitVehicle: number; // Xbox Y (3), PS Triangle (3)
  prevEquip: number;   // LB / L1 (4)
  nextEquip: number;   // RB / R1 (5)
  secondary: number;   // LT / L2 (6)
  primary: number;     // RT / R2 (7)
  openMap: number;     // View / Share (8)
  pause: number;       // Menu / Options (9)
  sprint: number;      // L3 (10)
  cameraReset: number; // R3 (11)
}

export interface ControllerSettings {
  stickSensitivity: number;   // 0.5 - 2.0
  cameraSensitivity: number;  // 0.5 - 2.5
  deadZone: number;           // 0.05 - 0.35
  invertY: boolean;
  vibrationEnabled: boolean;
  vibrationIntensity: number; // 0.0 - 1.0
  mapping: ControllerMapping;
}

export interface AudioSettings {
  masterVolume: number;
  sfxVolume: number;
  ambientVolume: number;
  engineVolume: number;
}

export interface GameplaySettings {
  touchSensitivity: number;
  autoSprint: boolean;
  timeScale: number; // 1 = normal 24h cycle speed
  weatherAuto: boolean;
  hudScale: number; // 0.75 - 1.25
  buttonSize: number; // 0.8 - 1.3
  joystickSize: number; // 0.8 - 1.3
  showTouchControlsAlways?: boolean;
  minimapScale?: number; // 0.75 - 1.35
  joystickAnchor?: 'below' | 'right';
  joystickOffset?: number; // -30 to +30 px
}

export interface GameSettings {
  graphics: GraphicsSettings;
  controller: ControllerSettings;
  audio: AudioSettings;
  gameplay: GameplaySettings;
}

export type DistrictId =
  | 'downtown'
  | 'shopping_street'
  | 'luxury_hills'
  | 'residential'
  | 'village'
  | 'industrial'
  | 'port'
  | 'airport'
  | 'transit_hub'
  | 'waterfront'
  | 'central_park'
  | 'highlands'
  | 'campus'
  | 'civic_plaza';

export interface DistrictDef {
  id: DistrictId;
  name: string;
  subtitle: string;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  color: string;
  ambientMood: string;
}

export interface FogZoneDef {
  id: string;
  name: string;
  x: number;
  z: number;
  radiusX: number;
  radiusZ: number;
  peakDensity: number;
  maxHeight: number;
  tint: string;
}

export interface BridgeDef {
  id: string;
  name: string;
  x: number;
  z: number;
  length: number;
  width: number;
  axis: 'x' | 'z';
  deckHeight: number;
  archHeight: number;
}

export interface StreetNameDef {
  id: string;
  name: string;
  x: number;
  z: number;
  axis: 'x' | 'z';
}

export interface StairVolume {
  buildingId: string;
  localMinX: number;
  localMaxX: number;
  localMinZ: number;
  localMaxZ: number;
  startZ: number; // local Z where baseY starts
  endZ: number;   // local Z where topY ends
  baseY: number;
  topY: number;
}

export type DogBreed = 'shepherd' | 'retriever' | 'husky' | 'terrier' | 'stray';
export type DogAiState = 'walk' | 'run' | 'sit' | 'sleep' | 'stand' | 'look' | 'sniff' | 'play' | 'drink' | 'eat';

export type MarkerCategory =
  | 'house'
  | 'shop'
  | 'restaurant'
  | 'hospital'
  | 'police'
  | 'fire'
  | 'garage'
  | 'fuel'
  | 'dealership'
  | 'mission'
  | 'transit'
  | 'office'
  | 'hotel'
  | 'vehicle'
  | 'smartphone_store'
  | 'gun_shop'
  | 'girlfriend_house'
  | 'dealer'
  | 'car_wash'
  | 'barber'
  | 'clothing_store'
  | 'shoe_store'
  | 'grocery_store'
  | 'bank'
  | 'prison'
  | 'airport'
  | 'helipad'
  | 'marina'
  | 'gym'
  | 'cinema'
  | 'nightclub'
  | 'atm';

export type ClothingStoreType =
  | 'sportswear'
  | 'luxury'
  | 'streetwear'
  | 'sneakers'
  | 'jersey'
  | 'general'
  | 'accessories';

export type ClothingCategory =
  | 'tops'
  | 'bottoms'
  | 'shoes'
  | 'caps'
  | 'accessories'
  | 'undergarments'
  | 'outfits';

export type ClothingFit = 'unisex' | 'mens' | 'womens';

export interface ClothingItemDef {
  id: string;
  name: string;
  brand: string;
  storeTypes: ClothingStoreType[];
  category: ClothingCategory;
  fit: ClothingFit;
  price: number;
  description: string;
  colors: string[];
  defaultColor: string;
  colorTargetField?: keyof PlayerAppearance;
  appearancePatch: Partial<PlayerAppearance>;
}

export interface ClothingStoreMeta {
  shopId: string;
  storeType: ClothingStoreType;
  name: string;
  keeperName: string;
  tagline: string;
  featuredBrands: string[];
  accentColor: string;
}

export interface SavedOutfitPreset {
  id: string;
  name: string;
  tag: string;
  appearance: PlayerAppearance;
  createdAt: string;
}

export interface BuildingInteriorStyle {
  floorColor: string;
  wallColor: string;
  accentColor: string;
  lightingColor: string;
  layoutType:
    | 'apartment'
    | 'restaurant'
    | 'boutique'
    | 'supermarket'
    | 'hospital'
    | 'police'
    | 'garage'
    | 'dealership'
    | 'office'
    | 'hotel'
    | 'villa'
    | 'warehouse'
    | 'electronics'
    | 'gun_shop'
    | 'barber'
    | 'bank'
    | 'gym'
    | 'nightclub';
  floors: number;
  hasElevator?: boolean;
  clothingStoreType?: ClothingStoreType;
}

export interface BuildingDef {
  id: string;
  name: string;
  district: DistrictId;
  category: MarkerCategory;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  rotationY: number; // 0, Math.PI/2, Math.PI, -Math.PI/2 (door faces local +Z)
  facadeColor: string;
  trimColor: string;
  style: 'skyscraper' | 'modern' | 'brick' | 'industrial' | 'villa' | 'cottage' | 'mall' | 'civic';
  enterable: boolean;
  interior?: BuildingInteriorStyle;
  shopId?: string;
  openingHours?: string;
}

export interface InteractiveObject {
  id: string;
  type:
    | 'door'
    | 'chair'
    | 'bed'
    | 'tv'
    | 'computer'
    | 'fridge'
    | 'wardrobe'
    | 'lamp'
    | 'elevator'
    | 'vending'
    | 'atm'
    | 'shop'
    | 'garage_bay'
    | 'fuel_pump'
    | 'npc'
    | 'vehicle'
    | 'collectible'
    | 'mission_marker';
  label: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  buildingId?: string;
  payload?: Record<string, unknown>;
}

export type VehicleClass =
  | 'sedan'
  | 'sports'
  | 'hypercar'
  | 'ev'
  | 'compact'
  | 'classic'
  | 'pickup'
  | 'suv'
  | 'flying_proto'
  | 'taxi'
  | 'police'
  | 'ambulance'
  | 'firetruck'
  | 'van'
  | 'bus'
  | 'motorcycle'
  | 'superbike'
  | 'cruiser'
  | 'scooter'
  | 'bicycle';

export interface VehicleSpec {
  id: string;
  name: string;
  brand?: string;
  vehicleClass: VehicleClass;
  price: number;
  maxSpeed: number; // m/s
  accel: number;
  handling: number;
  mass: number;
  color: string;
  secondaryColor: string;
  isEmergency?: boolean;
  dealershipAvailable?: boolean;
  canFly?: boolean;
}

export interface ShopItem {
  id: string;
  name: string;
  description: string;
  price: number;
  category: 'food' | 'clothing' | 'electronics' | 'fuel' | 'repair' | 'vehicle';
  effect?: {
    health?: number;
    armor?: number;
    stamina?: number;
    outfitPart?: keyof PlayerAppearance;
    outfitValue?: string;
    vehicleSpecId?: string;
    fuel?: number;
    repair?: boolean;
  };
}

export interface ShopDef {
  id: string;
  name: string;
  shopType:
    | 'clothing'
    | 'clothing_sportswear'
    | 'clothing_luxury'
    | 'clothing_streetwear'
    | 'clothing_sneakers'
    | 'clothing_jersey'
    | 'clothing_general'
    | 'clothing_accessories'
    | 'supermarket'
    | 'restaurant'
    | 'cafe'
    | 'dealership'
    | 'garage'
    | 'fuel'
    | 'electronics'
    | 'gun_shop'
    | 'barber'
    | 'car_wash'
    | 'gym'
    | 'nightclub';
  keeperName: string;
  greeting: string;
  clothingStoreType?: ClothingStoreType;
  items: ShopItem[];
}

export type CharacterId = 'jason' | 'lucia';

export type DrivingCameraMode = 'chase' | 'far' | 'cockpit' | 'hood';

export type PreviewCameraZoom = 'full' | 'face' | 'hands' | 'outfit';

export type EquipmentId = 'unarmed' | 'm9_pistol' | 'medkit' | 'flashlight';

export interface EquipmentSlotInfo {
  id: EquipmentId;
  name: string;
  shortLabel: string;
  ammo: number;
  maxAmmo: number;
  reserve: number;
}

export interface PlayerAppearance {
  characterId?: CharacterId;
  skinTone?: string;
  shirtColor: string;
  jacketColor: string;
  hasJacket: boolean;
  pantsColor: string;
  shoeColor: string;
  hairStyle: 'short' | 'fade' | 'long' | 'cap';
  hairColor: string;
  accessory: 'none' | 'sunglasses' | 'watch' | 'backpack';
  hatStyle?: 'none' | 'cap' | 'fedora';
  necklace?: boolean;
  topStyle?: 'tank' | 'tshirt' | 'oversized' | 'polo' | 'hoodie' | 'sweatshirt' | 'jersey' | 'jacket' | 'formal' | 'crop';
  bottomStyle?: 'cargo_shorts' | 'cargo_jeans' | 'jeans' | 'skinny' | 'baggy' | 'joggers' | 'shorts' | 'formal_trousers' | 'skirt';
  shoeStyle?: 'sneakers' | 'hightop' | 'running' | 'boots' | 'formal' | 'sandals';
  capStyle?: 'none' | 'cap' | 'snapback' | 'flatbrim' | 'beanie' | 'fedora';
  underwearStyle?: 'boxers' | 'briefs' | 'athletic';
  underwearColor?: string;
  watchColor?: string;
  earrings?: boolean;
  bracelet?: boolean;
  ring?: boolean;
  topBrand?: string;
  fit?: 'regular' | 'slim' | 'oversized';
}

export interface CharacterProfileDef {
  id: CharacterId;
  firstName: string;
  fullName: string;
  role: string;
  origin: string;
  bio: string;
  traits: [string, string, string];
  accentColor: string;
  defaultAppearance: PlayerAppearance;
}

export type MissionType = 'story' | 'delivery' | 'taxi' | 'race' | 'explore';

export interface MissionStep {
  id: string;
  description: string;
  targetX: number;
  targetZ: number;
  targetRadius: number;
  type: 'goto' | 'enter_building' | 'drive_vehicle' | 'interact_npc' | 'collect';
  buildingId?: string;
  npcName?: string;
}

export interface MissionDef {
  id: string;
  title: string;
  type: MissionType;
  giver: string;
  description: string;
  rewardCash: number;
  startX: number;
  startZ: number;
  steps: MissionStep[];
  timeLimitSec?: number;
}

export interface InventoryEntry {
  itemId: string;
  name: string;
  category: ShopItem['category'];
  quantity: number;
  purchasedAt: string;
}

export interface PurchaseRecord {
  id: string;
  itemName: string;
  shopName: string;
  price: number;
  timestamp: string;
}

export interface PlayerStats {
  distanceWalked: number;
  distanceDriven: number;
  buildingsEntered: number;
  missionsCompleted: number;
  npcsTalkedTo: number;
  collectiblesFound: number;
  moneySpent: number;
  moneyEarned: number;
}

export interface LocalPhotoEntry {
  id: string;
  dataUrl: string;
  caption: string;
  locationName: string;
  takenAt: string;
  authorName: string;
}

export interface GameHUDState {
  activeCharacter: CharacterId;
  cameraMode: DrivingCameraMode;
  health: number;
  maxHealth: number;
  armor: number;
  maxArmor: number;
  stamina: number;
  maxStamina: number;
  cash: number;
  wantedLevel: number; // 0 to 3
  timeOfDay: number; // 0..24 hours
  dayCount: number;
  weather: WeatherType;
  localFogLevel: number; // 0..1 volumetric lowland fog intensity at player position
  fogZoneName: string | null;
  districtName: string;
  currentBuildingName: string | null;
  currentFloor: number;
  playerPos: { x: number; y: number; z: number; yaw: number };
  inVehicle: {
    name: string;
    vehicleClass: VehicleClass;
    speedKmh: number;
    fuel: number;
    health: number;
    headlights: boolean;
    wipers: boolean;
    siren: boolean;
    canFly?: boolean;
    flightActive?: boolean;
    altitude?: number;
  } | null;
  nearbyPrompt: InteractiveObject | null;
  activeMission: {
    def: MissionDef;
    stepIndex: number;
    timeRemaining?: number;
  } | null;
  gpsTarget: {
    label: string;
    x: number;
    z: number;
    distance: number;
    bearingRad: number;
    routePoints: Array<{ x: number; z: number }>;
  } | null;
  controllerVendor: ControllerVendor;
  controllerConnected: boolean;
  inputMode: 'touch' | 'keyboard' | 'controller';
  discoveredLocations: string[];
  ownedVehicles: string[];
  completedMissions: string[];
  collectedOrbIds: string[];
  equipmentIndex: number;
  activeEquipment: EquipmentSlotInfo;
  fps: number;
}

export interface SaveSlotData {
  version: number;
  savedAt: string;
  activeCharacter?: CharacterId;
  characterAppearances?: Partial<Record<CharacterId, PlayerAppearance>>;
  playerPos: { x: number; y: number; z: number; yaw: number };
  health: number;
  armor?: number;
  stamina: number;
  cash: number;
  timeOfDay: number;
  dayCount: number;
  weather: WeatherType;
  appearance: PlayerAppearance;
  ownedVehicles: string[];
  activeVehicleId: string;
  ownedClothingIds?: string[];
  savedOutfits?: SavedOutfitPreset[];
  inventory: InventoryEntry[];
  purchaseHistory: PurchaseRecord[];
  completedMissions: string[];
  discoveredLocations: string[];
  collectedOrbIds: string[];
  stats: PlayerStats;
}
