import type {
  PlacedFurniture,
  PlayerSaveData,
  PlayerSettings,
  PlayerStats,
  SavedRoomLayout,
} from '../types/gameWorld';

const DB_NAME = 'pfd_dice_game_world_db';
const DB_VERSION = 1;
const STORE_NAME = 'saves';
const SAVE_RECORD_KEY = 'active_player_save_v1';
const LOCAL_STORAGE_KEY = 'pfd_dice_game_save_v1';

function generateGuestId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `guest_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `guest_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}

const DEFAULT_STARTER_ROOM_ITEMS: PlacedFurniture[] = [
  {
    instanceId: 'starter-bed-1',
    itemId: 'fur-bed-lavender',
    x: -2.4,
    z: -1.8,
    rotationY: 0,
  },
  {
    instanceId: 'starter-desk-1',
    itemId: 'fur-desk-pastel',
    x: 2.3,
    z: -2.1,
    rotationY: -0.25,
  },
  {
    instanceId: 'starter-rug-1',
    itemId: 'fur-rug-cloud',
    x: 0,
    z: 0.6,
    rotationY: 0,
  },
  {
    instanceId: 'starter-sofa-1',
    itemId: 'fur-sofa-lavender',
    x: -0.1,
    z: -1.9,
    rotationY: 0,
  },
  {
    instanceId: 'starter-stand-1',
    itemId: 'fur-stand-card',
    x: 2.1,
    z: -0.2,
    rotationY: -0.45,
    attachedCardId: 'pc-prism-01',
  },
];

export function createInitialSaveData(nickname = 'PRIZE Explorer'): PlayerSaveData {
  const now = new Date().toISOString();
  const cleanName = nickname.trim().slice(0, 28) || 'PRIZE Explorer';
  return {
    schemaVersion: 1,
    guestId: generateGuestId(),
    nickname: cleanName,
    avatarColor: '#7652A8',
    avatarStyle: 'explorer',
    avatarAccessory: 'dice-cap',
    hasEnteredBefore: false,
    tutorialCompleted: false,
    level: 1,
    xp: 0,
    dicePoints: 180,
    lastDailyBonusDate: null,
    ownedCards: {
      'pc-prism-01': 1,
      'pc-prism-02': 1,
    },
    recentCardIds: ['pc-prism-01', 'pc-prism-02'],
    ownedFurniture: {
      'fur-bed-lavender': 1,
      'fur-desk-pastel': 1,
      'fur-sofa-lavender': 1,
      'fur-rug-cloud': 1,
      'fur-stand-card': 2,
    },
    room: {
      wallpaperColor: '#F8F5FC',
      floorTone: '#EDE7FA',
      lightingPreset: 'daylight',
      items: DEFAULT_STARTER_ROOM_ITEMS.map((item) => ({ ...item })),
      savedLayouts: [
        {
          id: 'layout-cozy-starter',
          name: 'Cozy Lavender Starter',
          updatedAt: now,
          wallpaperColor: '#F8F5FC',
          floorTone: '#EDE7FA',
          items: DEFAULT_STARTER_ROOM_ITEMS.map((item) => ({ ...item })),
        },
      ],
    },
    adventure: {
      unlockedMapIds: ['map-starlight-meadow'],
      collectedTreasureIds: [],
      visitedChapters: ['map-starlight-meadow'],
    },
    cafe: {
      activeThemeId: 'theme-lavender',
      selectedMenuIds: ['menu-lavender-latte', 'menu-cube-cake', 'menu-berry-fizz'],
      tableDecorId: 'vase-lavender',
      unlockedThemes: ['theme-lavender', 'theme-sakura', 'theme-sky'],
    },
    missionStates: {},
    achievementStates: {},
    rewardHistory: [
      {
        id: 'tx-welcome',
        claimKey: 'welcome-starter',
        source: 'Welcome Gift',
        xpDelta: 0,
        pointsDelta: 180,
        createdAt: now,
        note: 'Starter DICE Points for DICE GAME WORLD',
      },
    ],
    claimedKeys: ['welcome-starter'],
    stats: {
      memoryPlayed: 0,
      memoryBestScore: 0,
      quizPlayed: 0,
      quizBestScore: 0,
      puzzlePlayed: 0,
      puzzleBestMoves: null,
      rollDicePlayed: 0,
      rhythmPlayed: 0,
      rhythmBestScore: 0,
      packsOpened: 0,
      plazaInteractions: 0,
      treasuresFound: 0,
      cafeOrdersServed: 0,
      totalXpEarned: 0,
      totalPointsEarned: 180,
    },
    settings: {
      cameraSensitivity: 1,
      cameraMode: 'third-person',
      soundEnabled: true,
      sfxVolume: 0.55,
      graphicsQuality: 'auto',
      mode2DFallback: false,
      reducedMotion: false,
    },
    syncState: {
      linkedMemberEmail: null,
      lastCloudSyncAt: null,
    },
    updatedAt: now,
  };
}

function sanitizeNumberMap(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const n = typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0;
    if (k && n > 0) result[k] = n;
  }
  return result;
}

function sanitizePlacedItems(raw: unknown): PlacedFurniture[] {
  if (!Array.isArray(raw)) return [];
  const valid: PlacedFurniture[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const instanceId = typeof obj.instanceId === 'string' && obj.instanceId.trim() ? obj.instanceId.trim() : '';
    const itemId = typeof obj.itemId === 'string' && obj.itemId.trim() ? obj.itemId.trim() : '';
    if (!instanceId || !itemId) continue;
    valid.push({
      instanceId,
      itemId,
      x: typeof obj.x === 'number' && Number.isFinite(obj.x) ? Math.max(-4.5, Math.min(4.5, obj.x)) : 0,
      z: typeof obj.z === 'number' && Number.isFinite(obj.z) ? Math.max(-4.5, Math.min(4.5, obj.z)) : 0,
      rotationY: typeof obj.rotationY === 'number' && Number.isFinite(obj.rotationY) ? obj.rotationY : 0,
      attachedCardId: typeof obj.attachedCardId === 'string' ? obj.attachedCardId : undefined,
      customColor: typeof obj.customColor === 'string' ? obj.customColor : undefined,
    });
  }
  return valid.slice(0, 48);
}

export function validatePlayerSaveData(raw: unknown): PlayerSaveData | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (obj.schemaVersion !== 1 && typeof obj.nickname !== 'string') {
    return null;
  }

  const base = createInitialSaveData(
    typeof obj.nickname === 'string' && obj.nickname.trim() ? obj.nickname.trim() : 'PRIZE Explorer'
  );

  const rawStats = (obj.stats && typeof obj.stats === 'object' ? obj.stats : {}) as Partial<PlayerStats>;
  const rawSettings = (obj.settings && typeof obj.settings === 'object'
    ? obj.settings
    : {}) as Partial<PlayerSettings>;
  const rawRoom = (obj.room && typeof obj.room === 'object' ? obj.room : {}) as Record<string, unknown>;
  const rawAdv = (obj.adventure && typeof obj.adventure === 'object'
    ? obj.adventure
    : {}) as Record<string, unknown>;
  const rawCafe = (obj.cafe && typeof obj.cafe === 'object' ? obj.cafe : {}) as Record<string, unknown>;

  const savedLayouts: SavedRoomLayout[] = Array.isArray(rawRoom.savedLayouts)
    ? rawRoom.savedLayouts
        .filter((l): l is SavedRoomLayout => Boolean(l && typeof l === 'object' && typeof (l as SavedRoomLayout).id === 'string'))
        .slice(0, 10)
        .map((l) => ({
          id: l.id,
          name: typeof l.name === 'string' ? l.name.slice(0, 40) : 'Saved Layout',
          updatedAt: typeof l.updatedAt === 'string' ? l.updatedAt : new Date().toISOString(),
          wallpaperColor: typeof l.wallpaperColor === 'string' ? l.wallpaperColor : base.room.wallpaperColor,
          floorTone: typeof l.floorTone === 'string' ? l.floorTone : base.room.floorTone,
          items: sanitizePlacedItems(l.items),
        }))
    : base.room.savedLayouts;

  const ownedCards = sanitizeNumberMap(obj.ownedCards);
  const ownedFurniture = sanitizeNumberMap(obj.ownedFurniture);

  return {
    schemaVersion: 1,
    guestId: typeof obj.guestId === 'string' && obj.guestId.trim() ? obj.guestId.trim() : base.guestId,
    nickname: typeof obj.nickname === 'string' && obj.nickname.trim() ? obj.nickname.trim().slice(0, 28) : base.nickname,
    avatarColor: typeof obj.avatarColor === 'string' ? obj.avatarColor : base.avatarColor,
    avatarStyle:
      obj.avatarStyle === 'idol' ||
      obj.avatarStyle === 'barista' ||
      obj.avatarStyle === 'dreamer' ||
      obj.avatarStyle === 'explorer'
        ? obj.avatarStyle
        : 'explorer',
    avatarAccessory:
      obj.avatarAccessory === 'star-pin' ||
      obj.avatarAccessory === 'headphones' ||
      obj.avatarAccessory === 'crown' ||
      obj.avatarAccessory === 'dice-cap'
        ? obj.avatarAccessory
        : 'dice-cap',
    hasEnteredBefore: Boolean(obj.hasEnteredBefore),
    tutorialCompleted: Boolean(obj.tutorialCompleted),
    level: typeof obj.level === 'number' && Number.isFinite(obj.level) ? Math.max(1, Math.min(99, Math.floor(obj.level))) : 1,
    xp: typeof obj.xp === 'number' && Number.isFinite(obj.xp) ? Math.max(0, Math.floor(obj.xp)) : 0,
    dicePoints:
      typeof obj.dicePoints === 'number' && Number.isFinite(obj.dicePoints)
        ? Math.max(0, Math.floor(obj.dicePoints))
        : base.dicePoints,
    lastDailyBonusDate: typeof obj.lastDailyBonusDate === 'string' ? obj.lastDailyBonusDate : null,
    ownedCards: Object.keys(ownedCards).length > 0 ? ownedCards : base.ownedCards,
    recentCardIds: Array.isArray(obj.recentCardIds)
      ? obj.recentCardIds.filter((x): x is string => typeof x === 'string').slice(0, 8)
      : base.recentCardIds,
    ownedFurniture: Object.keys(ownedFurniture).length > 0 ? ownedFurniture : base.ownedFurniture,
    room: {
      wallpaperColor:
        typeof rawRoom.wallpaperColor === 'string' ? rawRoom.wallpaperColor : base.room.wallpaperColor,
      floorTone: typeof rawRoom.floorTone === 'string' ? rawRoom.floorTone : base.room.floorTone,
      lightingPreset:
        rawRoom.lightingPreset === 'pastel' ||
        rawRoom.lightingPreset === 'cozy' ||
        rawRoom.lightingPreset === 'daylight'
          ? rawRoom.lightingPreset
          : 'daylight',
      items: Array.isArray(rawRoom.items) ? sanitizePlacedItems(rawRoom.items) : base.room.items,
      savedLayouts: savedLayouts.length > 0 ? savedLayouts : base.room.savedLayouts,
    },
    adventure: {
      unlockedMapIds: Array.isArray(rawAdv.unlockedMapIds)
        ? rawAdv.unlockedMapIds.filter((x): x is string => typeof x === 'string')
        : base.adventure.unlockedMapIds,
      collectedTreasureIds: Array.isArray(rawAdv.collectedTreasureIds)
        ? rawAdv.collectedTreasureIds.filter((x): x is string => typeof x === 'string')
        : [],
      visitedChapters: Array.isArray(rawAdv.visitedChapters)
        ? rawAdv.visitedChapters.filter((x): x is string => typeof x === 'string')
        : ['map-starlight-meadow'],
    },
    cafe: {
      activeThemeId:
        typeof rawCafe.activeThemeId === 'string' ? rawCafe.activeThemeId : base.cafe.activeThemeId,
      selectedMenuIds: Array.isArray(rawCafe.selectedMenuIds)
        ? rawCafe.selectedMenuIds.filter((x): x is string => typeof x === 'string').slice(0, 5)
        : base.cafe.selectedMenuIds,
      tableDecorId: typeof rawCafe.tableDecorId === 'string' ? rawCafe.tableDecorId : base.cafe.tableDecorId,
      unlockedThemes: Array.isArray(rawCafe.unlockedThemes)
        ? rawCafe.unlockedThemes.filter((x): x is string => typeof x === 'string')
        : base.cafe.unlockedThemes,
    },
    missionStates:
      obj.missionStates && typeof obj.missionStates === 'object' && !Array.isArray(obj.missionStates)
        ? (obj.missionStates as PlayerSaveData['missionStates'])
        : {},
    achievementStates:
      obj.achievementStates &&
      typeof obj.achievementStates === 'object' &&
      !Array.isArray(obj.achievementStates)
        ? (obj.achievementStates as PlayerSaveData['achievementStates'])
        : {},
    rewardHistory: Array.isArray(obj.rewardHistory)
      ? (obj.rewardHistory as PlayerSaveData['rewardHistory']).slice(0, 80)
      : base.rewardHistory,
    claimedKeys: Array.isArray(obj.claimedKeys)
      ? obj.claimedKeys.filter((x): x is string => typeof x === 'string').slice(-300)
      : base.claimedKeys,
    stats: {
      memoryPlayed: Number(rawStats.memoryPlayed) || 0,
      memoryBestScore: Number(rawStats.memoryBestScore) || 0,
      quizPlayed: Number(rawStats.quizPlayed) || 0,
      quizBestScore: Number(rawStats.quizBestScore) || 0,
      puzzlePlayed: Number(rawStats.puzzlePlayed) || 0,
      puzzleBestMoves:
        typeof rawStats.puzzleBestMoves === 'number' && Number.isFinite(rawStats.puzzleBestMoves)
          ? rawStats.puzzleBestMoves
          : null,
      rollDicePlayed: Number(rawStats.rollDicePlayed) || 0,
      rhythmPlayed: Number(rawStats.rhythmPlayed) || 0,
      rhythmBestScore: Number(rawStats.rhythmBestScore) || 0,
      packsOpened: Number(rawStats.packsOpened) || 0,
      plazaInteractions: Number(rawStats.plazaInteractions) || 0,
      treasuresFound: Number(rawStats.treasuresFound) || 0,
      cafeOrdersServed: Number(rawStats.cafeOrdersServed) || 0,
      totalXpEarned: Number(rawStats.totalXpEarned) || 0,
      totalPointsEarned: Number(rawStats.totalPointsEarned) || base.dicePoints,
    },
    settings: {
      cameraSensitivity:
        typeof rawSettings.cameraSensitivity === 'number'
          ? Math.max(0.4, Math.min(2, rawSettings.cameraSensitivity))
          : 1,
      cameraMode: rawSettings.cameraMode === 'isometric' ? 'isometric' : 'third-person',
      soundEnabled: typeof rawSettings.soundEnabled === 'boolean' ? rawSettings.soundEnabled : true,
      sfxVolume:
        typeof rawSettings.sfxVolume === 'number'
          ? Math.max(0, Math.min(1, rawSettings.sfxVolume))
          : 0.55,
      graphicsQuality:
        rawSettings.graphicsQuality === 'high' ||
        rawSettings.graphicsQuality === 'medium' ||
        rawSettings.graphicsQuality === 'low' ||
        rawSettings.graphicsQuality === 'auto'
          ? rawSettings.graphicsQuality
          : 'auto',
      mode2DFallback: Boolean(rawSettings.mode2DFallback),
      reducedMotion: Boolean(rawSettings.reducedMotion),
    },
    syncState: {
      linkedMemberEmail:
        obj.syncState &&
        typeof obj.syncState === 'object' &&
        typeof (obj.syncState as Record<string, unknown>).linkedMemberEmail === 'string'
          ? ((obj.syncState as Record<string, unknown>).linkedMemberEmail as string)
          : null,
      lastCloudSyncAt:
        obj.syncState &&
        typeof obj.syncState === 'object' &&
        typeof (obj.syncState as Record<string, unknown>).lastCloudSyncAt === 'string'
          ? ((obj.syncState as Record<string, unknown>).lastCloudSyncAt as string)
          : null,
    },
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : new Date().toISOString(),
  };
}

function openIndexedDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadPlayerSave(): Promise<PlayerSaveData> {
  if (typeof window === 'undefined') return createInitialSaveData();

  try {
    const db = await openIndexedDb();
    if (db) {
      const idbVal = await new Promise<unknown>((resolve) => {
        try {
          const tx = db.transaction(STORE_NAME, 'readonly');
          const store = tx.objectStore(STORE_NAME);
          const getReq = store.get(SAVE_RECORD_KEY);
          getReq.onsuccess = () => resolve(getReq.result);
          getReq.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      });
      const validated = validatePlayerSaveData(idbVal);
      if (validated) return validated;
    }
  } catch {
    // Fallback to localStorage below
  }

  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const validated = validatePlayerSaveData(JSON.parse(raw));
      if (validated) return validated;
    }
  } catch {
    // Fallback to fresh save
  }

  return createInitialSaveData();
}

export async function persistPlayerSave(save: PlayerSaveData): Promise<void> {
  if (typeof window === 'undefined') return;
  const payload: PlayerSaveData = {
    ...save,
    updatedAt: new Date().toISOString(),
  };

  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }

  try {
    const db = await openIndexedDb();
    if (db) {
      await new Promise<void>((resolve) => {
        try {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          const store = tx.objectStore(STORE_NAME);
          store.put(payload, SAVE_RECORD_KEY);
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch {
          resolve();
        }
      });
    }
  } catch {
    // IndexedDB unavailable in private browsing; localStorage already saved
  }
}

export function exportSaveJson(save: PlayerSaveData): string {
  return JSON.stringify(
    {
      format: 'DICE_GAME_WORLD_SAVE',
      exportedAt: new Date().toISOString(),
      data: save,
    },
    null,
    2
  );
}

export function importSaveJson(rawText: string): PlayerSaveData {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('ไฟล์ JSON ไม่ถูกต้อง ไม่สามารถอ่านข้อมูลเซฟได้');
  }
  const candidate =
    parsed &&
    typeof parsed === 'object' &&
    'data' in (parsed as Record<string, unknown>)
      ? (parsed as Record<string, unknown>).data
      : parsed;
  const validated = validatePlayerSaveData(candidate);
  if (!validated) {
    throw new Error('โครงสร้างไฟล์เซฟไม่ตรงกับระบบ DICE GAME WORLD');
  }
  return validated;
}

export async function clearAllPlayerSave(): Promise<PlayerSaveData> {
  const fresh = createInitialSaveData();
  await persistPlayerSave(fresh);
  return fresh;
}
