import { CHARACTER_PROFILES, DEFAULT_APPEARANCE, DEFAULT_SETTINGS } from '../data/gameData';
import { GameSettings, SaveSlotData } from '../types/game';

const SAVE_KEY = 'meridian_save_v1';
const SETTINGS_KEY = 'meridian_settings_v1';

export function createInitialSave(): SaveSlotData {
  return {
    version: 3,
    savedAt: new Date().toISOString(),
    activeCharacter: 'jason',
    characterAppearances: {
      jason: { ...CHARACTER_PROFILES.jason.defaultAppearance },
      lucia: { ...CHARACTER_PROFILES.lucia.defaultAppearance },
    },
    playerPos: { x: -24, y: 0, z: 22, yaw: 0 },
    health: 100,
    armor: 50,
    stamina: 100,
    cash: 2500,
    timeOfDay: 10.5,
    dayCount: 1,
    weather: 'clear',
    appearance: { ...DEFAULT_APPEARANCE },
    ownedVehicles: ['veh_apex_sedan', 'veh_spark_moto', 'veh_eco_bike'],
    activeVehicleId: 'veh_apex_sedan',
    ownedClothingIds: [
      'top_stridex_tank',
      'top_urban_crop',
      'bot_pacific_cargo_shorts',
      'bot_timber_cargo_jeans',
      'shoe_stridex_court_low',
    ],
    savedOutfits: [],
    inventory: [
      {
        itemId: 'food_water',
        name: 'Mineral Water',
        category: 'food',
        quantity: 2,
        purchasedAt: new Date().toISOString(),
      },
    ],
    purchaseHistory: [],
    completedMissions: [],
    discoveredLocations: ['Meridian Core'],
    collectedOrbIds: [],
    stats: {
      distanceWalked: 0,
      distanceDriven: 0,
      buildingsEntered: 0,
      missionsCompleted: 0,
      npcsTalkedTo: 0,
      collectiblesFound: 0,
      moneySpent: 0,
      moneyEarned: 0,
    },
  };
}

export function loadLocalSave(): SaveSlotData | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SaveSlotData;
    if (!parsed || typeof parsed.cash !== 'number') return null;
    const activeChar = parsed.activeCharacter === 'lucia' ? 'lucia' : 'jason';
    const baseApp = CHARACTER_PROFILES[activeChar].defaultAppearance;

    // Migrate pre-v3 default outfits smoothly if they still match old placeholder defaults
    const migratedSavedApp = { ...(parsed.appearance || {}) };
    if ((parsed.version || 1) < 3) {
      if (activeChar === 'jason' && migratedSavedApp.shirtColor === '#f1f5f9' && migratedSavedApp.hasJacket) {
        migratedSavedApp.shirtColor = baseApp.shirtColor;
        migratedSavedApp.pantsColor = baseApp.pantsColor;
        migratedSavedApp.shoeColor = baseApp.shoeColor;
        migratedSavedApp.hasJacket = false;
      }
      if (activeChar === 'lucia' && migratedSavedApp.shirtColor === '#f43f5e' && migratedSavedApp.hasJacket) {
        migratedSavedApp.shirtColor = baseApp.shirtColor;
        migratedSavedApp.pantsColor = baseApp.pantsColor;
        migratedSavedApp.shoeColor = baseApp.shoeColor;
        migratedSavedApp.hasJacket = false;
      }
    }

    return {
      ...parsed,
      version: 4,
      armor: typeof parsed.armor === 'number' ? parsed.armor : 50,
      activeCharacter: activeChar,
      ownedClothingIds: Array.isArray(parsed.ownedClothingIds)
        ? parsed.ownedClothingIds
        : [
            'top_stridex_tank',
            'top_urban_crop',
            'bot_pacific_cargo_shorts',
            'bot_timber_cargo_jeans',
            'shoe_stridex_court_low',
          ],
      savedOutfits: Array.isArray(parsed.savedOutfits) ? parsed.savedOutfits : [],
      appearance: {
        ...baseApp,
        ...migratedSavedApp,
        characterId: activeChar,
      },
      characterAppearances: {
        jason: {
          ...CHARACTER_PROFILES.jason.defaultAppearance,
          ...(parsed.characterAppearances?.jason || {}),
          ...(activeChar === 'jason' ? migratedSavedApp : {}),
          characterId: 'jason',
        },
        lucia: {
          ...CHARACTER_PROFILES.lucia.defaultAppearance,
          ...(parsed.characterAppearances?.lucia || {}),
          ...(activeChar === 'lucia' ? migratedSavedApp : {}),
          characterId: 'lucia',
        },
      },
    };
  } catch {
    return null;
  }
}

export function writeLocalSave(save: SaveSlotData): void {
  try {
    const payload: SaveSlotData = {
      ...save,
      version: 3,
      savedAt: new Date().toISOString(),
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
  } catch {
    // Storage full or unavailable
  }
}

export function clearLocalSave(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // Ignore
  }
}

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return structuredClone(DEFAULT_SETTINGS);
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      graphics: { ...DEFAULT_SETTINGS.graphics, ...(parsed.graphics || {}) },
      controller: {
        ...DEFAULT_SETTINGS.controller,
        ...(parsed.controller || {}),
        mapping: {
          ...DEFAULT_SETTINGS.controller.mapping,
          ...(parsed.controller?.mapping || {}),
        },
      },
      audio: { ...DEFAULT_SETTINGS.audio, ...(parsed.audio || {}) },
      gameplay: { ...DEFAULT_SETTINGS.gameplay, ...(parsed.gameplay || {}) },
    };
  } catch {
    return structuredClone(DEFAULT_SETTINGS);
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore
  }
}
