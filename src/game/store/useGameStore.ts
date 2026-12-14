import { create } from 'zustand';
import { DEFAULT_GAME_WORLD_CATALOG } from '../data/gameCatalogDefaults';
import {
  clearAllPlayerSave,
  createInitialSaveData,
  loadPlayerSave,
  persistPlayerSave,
} from '../storage/gameSaveStorage';
import type {
  GameAchievement,
  GameMission,
  GameSubView,
  GameWorldCatalog,
  GameZoneId,
  MissionTriggerKey,
  PhotocardItem,
  PhotocardRarity,
  PlacedFurniture,
  PlayerSaveData,
  PlayerSettings,
} from '../types/gameWorld';
import { gameAudio } from '../utils/gameAudio';

export interface GameToast {
  id: string;
  title: string;
  subtitle?: string;
  tone: 'purple' | 'pink' | 'sky' | 'emerald';
}

interface GameWorldStore {
  catalog: GameWorldCatalog;
  catalogLoaded: boolean;
  save: PlayerSaveData;
  hydrated: boolean;
  activeZone: GameZoneId;
  activeSubView: GameSubView;
  selectedAdventureMapId: string;
  toasts: GameToast[];
  syncStatus: 'local' | 'syncing' | 'synced' | 'error';

  initGameWorld: () => Promise<void>;
  refreshCatalog: () => Promise<void>;
  setActiveZone: (zone: GameZoneId) => void;
  setActiveSubView: (view: GameSubView) => void;
  setSelectedAdventureMapId: (mapId: string) => void;
  pushToast: (toast: Omit<GameToast, 'id'>) => void;
  dismissToast: (id: string) => void;

  enterWorldAsGuest: (
    nickname?: string,
    profilePatch?: {
      avatarColor?: string;
      avatarStyle?: PlayerSaveData['avatarStyle'];
      avatarAccessory?: PlayerSaveData['avatarAccessory'];
    }
  ) => void;
  completeTutorial: () => void;
  claimDailyLoginBonus: () => boolean;
  updateProfile: (patch: {
    nickname?: string;
    avatarColor?: string;
    avatarStyle?: PlayerSaveData['avatarStyle'];
    avatarAccessory?: PlayerSaveData['avatarAccessory'];
  }) => void;
  updateSettings: (patch: Partial<PlayerSettings>) => void;

  grantReward: (params: {
    claimKey?: string;
    source: string;
    xp?: number;
    points?: number;
    note: string;
  }) => boolean;

  recordProgress: (trigger: MissionTriggerKey, delta?: number) => void;
  claimMissionReward: (mission: GameMission) => boolean;

  openCardPack: (packId: string) => {
    ok: boolean;
    error?: string;
    drawnCards: PhotocardItem[];
  };

  buyFurniture: (itemId: string) => { ok: boolean; error?: string };
  placeFurnitureInRoom: (itemId: string) => void;
  updatePlacedFurniture: (instanceId: string, patch: Partial<PlacedFurniture>) => void;
  removePlacedFurniture: (instanceId: string) => void;
  setRoomAppearance: (patch: {
    wallpaperColor?: string;
    floorTone?: string;
    lightingPreset?: PlayerSaveData['room']['lightingPreset'];
  }) => void;
  restoreRoomSnapshot: (roomSnapshot: PlayerSaveData['room']) => void;
  saveRoomLayoutPreset: (name: string) => void;
  loadRoomLayoutPreset: (layoutId: string) => void;

  collectAdventureTreasure: (mapId: string, treasureId: string) => boolean;
  visitAdventureChapter: (mapId: string) => void;

  setCafeTheme: (themeId: string) => void;
  toggleCafeMenuSelection: (menuId: string) => void;
  setCafeTableDecor: (decorId: string) => void;
  serveCafeOrder: (menuId: string) => void;

  recordMiniGameResult: (params: {
    game: 'memory' | 'quiz' | 'puzzle' | 'roll-dice' | 'rhythm';
    score: number;
    moves?: number;
    xpReward: number;
    pointsReward: number;
    label: string;
  }) => void;

  importSave: (newSave: PlayerSaveData) => Promise<void>;
  resetSave: () => Promise<void>;
  syncWithMemberAccount: (token: string | null) => Promise<void>;
}

const RARITY_ORDER: Record<PhotocardRarity, number> = {
  Common: 1,
  Rare: 2,
  'Super Rare': 3,
  Limited: 4,
};

let saveTimer: ReturnType<typeof setTimeout> | null = null;

function schedulePersist(save: PlayerSaveData) {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    void persistPlayerSave(save);
  }, 180);
}

export function xpNeededForLevel(level: number, base = 160): number {
  return Math.max(80, Math.round(base * (1 + (level - 1) * 0.28)));
}

function applyXpGain(
  currentLevel: number,
  currentXp: number,
  gainedXp: number,
  base: number
): { level: number; xp: number; leveledUp: boolean } {
  let level = Math.max(1, currentLevel);
  let xp = Math.max(0, currentXp + Math.max(0, Math.round(gainedXp)));
  let leveledUp = false;
  while (xp >= xpNeededForLevel(level, base) && level < 99) {
    xp -= xpNeededForLevel(level, base);
    level += 1;
    leveledUp = true;
  }
  return { level, xp, leveledUp };
}

function evaluateAchievements(
  save: PlayerSaveData,
  catalog: GameWorldCatalog
): {
  nextSave: PlayerSaveData;
  newlyUnlocked: GameAchievement[];
} {
  const uniqueCardCount = Object.keys(save.ownedCards).length;
  const placedCount = save.room.items.length;
  const totalArcade =
    save.stats.memoryPlayed +
    save.stats.quizPlayed +
    save.stats.puzzlePlayed +
    save.stats.rollDicePlayed +
    save.stats.rhythmPlayed;

  const metricForTrigger = (triggerKey: GameAchievement['triggerKey']): number => {
    switch (triggerKey) {
      case 'plaza_interact':
        return save.stats.plazaInteractions;
      case 'pack_open':
        return save.stats.packsOpened;
      case 'collect_unique_cards':
        return uniqueCardCount;
      case 'room_place_furniture':
        return placedCount;
      case 'play_memory':
        return save.stats.memoryPlayed;
      case 'play_quiz':
        return save.stats.quizPlayed;
      case 'play_puzzle':
        return save.stats.puzzlePlayed;
      case 'play_roll_dice':
        return save.stats.rollDicePlayed;
      case 'play_rhythm':
        return save.stats.rhythmPlayed;
      case 'play_any_arcade':
        return totalArcade;
      case 'adventure_treasure':
        return save.stats.treasuresFound;
      case 'cafe_serve':
        return save.stats.cafeOrdersServed;
      case 'level_reach':
        return save.level;
      default:
        return 0;
    }
  };

  let next = save;
  const newlyUnlocked: GameAchievement[] = [];
  const nextAchStates = { ...save.achievementStates };
  let bonusXp = 0;
  let bonusPoints = 0;

  for (const ach of catalog.achievements) {
    if (!ach.published) continue;
    if (nextAchStates[ach.id]?.unlocked) continue;
    const progress = metricForTrigger(ach.triggerKey);
    if (progress >= ach.requirement) {
      const claimKey = `ach:${ach.id}`;
      nextAchStates[ach.id] = {
        unlocked: true,
        unlockedAt: new Date().toISOString(),
      };
      if (!next.claimedKeys.includes(claimKey)) {
        bonusXp += ach.rewardXp;
        bonusPoints += ach.rewardPoints;
        next = {
          ...next,
          claimedKeys: [...next.claimedKeys, claimKey].slice(-300),
          rewardHistory: [
            {
              id: `tx-ach-${ach.id}-${Date.now()}`,
              claimKey,
              source: `Achievement: ${ach.title}`,
              xpDelta: ach.rewardXp,
              pointsDelta: ach.rewardPoints,
              createdAt: new Date().toISOString(),
              note: ach.description,
            },
            ...next.rewardHistory,
          ].slice(0, 80),
        };
      }
      newlyUnlocked.push(ach);
    }
  }

  if (newlyUnlocked.length > 0) {
    const xpRes = applyXpGain(
      next.level,
      next.xp,
      bonusXp,
      catalog.settings.xpPerLevelBase
    );
    next = {
      ...next,
      level: xpRes.level,
      xp: xpRes.xp,
      dicePoints: next.dicePoints + bonusPoints,
      achievementStates: nextAchStates,
      stats: {
        ...next.stats,
        totalXpEarned: next.stats.totalXpEarned + bonusXp,
        totalPointsEarned: next.stats.totalPointsEarned + bonusPoints,
      },
    };
  }

  return { nextSave: next, newlyUnlocked };
}

function updateMissionsAndAchievements(
  save: PlayerSaveData,
  catalog: GameWorldCatalog,
  trigger: MissionTriggerKey,
  delta: number
): { nextSave: PlayerSaveData; newlyUnlocked: GameAchievement[] } {
  const uniqueCardsCount = Object.keys(save.ownedCards).length;
  const placedCount = save.room.items.length;
  const nextMissionStates = { ...save.missionStates };

  for (const mission of catalog.missions) {
    if (!mission.published || mission.triggerKey !== trigger) continue;
    const current = nextMissionStates[mission.id] || {
      progress: 0,
      completed: false,
      claimed: false,
    };
    const nextProgress =
      trigger === 'collect_unique_cards'
        ? Math.max(current.progress, uniqueCardsCount)
        : trigger === 'room_place_furniture'
          ? Math.max(current.progress, placedCount)
          : current.progress + delta;

    nextMissionStates[mission.id] = {
      ...current,
      progress: Math.min(mission.requirement, nextProgress),
      completed: current.completed || nextProgress >= mission.requirement,
    };
  }

  // Also sync play_any_arcade whenever any individual arcade trigger fires
  if (
    trigger === 'play_memory' ||
    trigger === 'play_quiz' ||
    trigger === 'play_puzzle' ||
    trigger === 'play_roll_dice' ||
    trigger === 'play_rhythm'
  ) {
    for (const mission of catalog.missions) {
      if (!mission.published || mission.triggerKey !== 'play_any_arcade') continue;
      const current = nextMissionStates[mission.id] || {
        progress: 0,
        completed: false,
        claimed: false,
      };
      const nextProgress = current.progress + delta;
      nextMissionStates[mission.id] = {
        ...current,
        progress: Math.min(mission.requirement, nextProgress),
        completed: current.completed || nextProgress >= mission.requirement,
      };
    }
  }

  // Unlock adventure maps based on player level
  const unlockedMapIds = new Set(save.adventure.unlockedMapIds);
  for (const map of catalog.adventureMaps) {
    if (map.published && save.level >= map.unlockLevel) {
      unlockedMapIds.add(map.id);
    }
  }

  const intermediate: PlayerSaveData = {
    ...save,
    missionStates: nextMissionStates,
    adventure: {
      ...save.adventure,
      unlockedMapIds: Array.from(unlockedMapIds),
    },
  };

  return evaluateAchievements(intermediate, catalog);
}

export const useGameStore = create<GameWorldStore>((set, get) => ({
  catalog: DEFAULT_GAME_WORLD_CATALOG,
  catalogLoaded: false,
  save: createInitialSaveData(),
  hydrated: false,
  activeZone: 'plaza',
  activeSubView: 'zone',
  selectedAdventureMapId: 'map-starlight-meadow',
  toasts: [],
  syncStatus: 'local',

  initGameWorld: async () => {
    const [loadedSave] = await Promise.all([loadPlayerSave(), get().refreshCatalog()]);
    gameAudio.configure(loadedSave.settings.soundEnabled, loadedSave.settings.sfxVolume);
    set({
      save: loadedSave,
      hydrated: true,
    });
  },

  refreshCatalog: async () => {
    try {
      const res = await fetch('/api/game/catalog', { cache: 'no-store' });
      if (!res.ok) return;
      const body = (await res.json()) as { ok?: boolean; catalog?: GameWorldCatalog };
      if (body?.ok && body.catalog) {
        set({ catalog: body.catalog, catalogLoaded: true });
        return;
      }
    } catch {
      // Offline/local fallback to default catalog
    }
    set({ catalogLoaded: true });
  },

  setActiveZone: (zone) => {
    gameAudio.playClick();
    set({ activeZone: zone, activeSubView: 'zone' });
  },

  setActiveSubView: (view) => {
    gameAudio.playClick();
    set({ activeSubView: view });
  },

  setSelectedAdventureMapId: (mapId) => {
    set({ selectedAdventureMapId: mapId });
  },

  pushToast: (toast) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    set((s) => ({ toasts: [...s.toasts.slice(-2), { ...toast, id }] }));
    setTimeout(() => {
      get().dismissToast(id);
    }, 3600);
  },

  dismissToast: (id) => {
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
  },

  enterWorldAsGuest: (nickname, profilePatch) => {
    const current = get().save;
    const clean = (nickname || current.nickname || 'PRIZE Explorer').trim().slice(0, 28);
    const updated: PlayerSaveData = {
      ...current,
      nickname: clean || 'PRIZE Explorer',
      avatarColor: profilePatch?.avatarColor ?? current.avatarColor,
      avatarStyle: profilePatch?.avatarStyle ?? current.avatarStyle,
      avatarAccessory: profilePatch?.avatarAccessory ?? current.avatarAccessory,
      hasEnteredBefore: true,
    };
    set({ save: updated });
    schedulePersist(updated);
    get().claimDailyLoginBonus();
  },

  completeTutorial: () => {
    const current = get().save;
    const updated = { ...current, tutorialCompleted: true };
    set({ save: updated });
    schedulePersist(updated);
  },

  claimDailyLoginBonus: () => {
    const { save, catalog } = get();
    const today = new Date().toISOString().slice(0, 10);
    const claimKey = `daily:${today}`;
    if (save.lastDailyBonusDate === today || save.claimedKeys.includes(claimKey)) {
      return false;
    }
    const ok = get().grantReward({
      claimKey,
      source: 'Daily Check-in',
      xp: catalog.settings.dailyLoginBonusXp,
      points: catalog.settings.dailyLoginBonusPoints,
      note: `Daily login gift (${today})`,
    });
    if (ok) {
      const next = { ...get().save, lastDailyBonusDate: today };
      set({ save: next });
      schedulePersist(next);
      get().pushToast({
        title: `รับโบนัสเข้าเล่นรายวันแล้ว!`,
        subtitle: `+${catalog.settings.dailyLoginBonusXp} XP · +${catalog.settings.dailyLoginBonusPoints} DICE Points`,
        tone: 'purple',
      });
    }
    return ok;
  },

  updateProfile: (patch) => {
    const current = get().save;
    const updated: PlayerSaveData = {
      ...current,
      nickname: patch.nickname !== undefined ? patch.nickname.trim().slice(0, 28) || current.nickname : current.nickname,
      avatarColor: patch.avatarColor ?? current.avatarColor,
      avatarStyle: patch.avatarStyle ?? current.avatarStyle,
      avatarAccessory: patch.avatarAccessory ?? current.avatarAccessory,
    };
    set({ save: updated });
    schedulePersist(updated);
  },

  updateSettings: (patch) => {
    const current = get().save;
    const nextSettings: PlayerSettings = { ...current.settings, ...patch };
    gameAudio.configure(nextSettings.soundEnabled, nextSettings.sfxVolume);
    const updated: PlayerSaveData = {
      ...current,
      settings: nextSettings,
    };
    set({ save: updated });
    schedulePersist(updated);
  },

  grantReward: ({ claimKey, source, xp = 0, points = 0, note }) => {
    const { save, catalog } = get();
    if (claimKey && save.claimedKeys.includes(claimKey)) {
      return false;
    }
    const xpGain = Math.max(0, Math.round(xp));
    const ptsGain = Math.max(0, Math.round(points));
    const xpRes = applyXpGain(save.level, save.xp, xpGain, catalog.settings.xpPerLevelBase);

    const unlockedMapIds = new Set(save.adventure.unlockedMapIds);
    for (const map of catalog.adventureMaps) {
      if (map.published && xpRes.level >= map.unlockLevel) {
        unlockedMapIds.add(map.id);
      }
    }

    const updated: PlayerSaveData = {
      ...save,
      level: xpRes.level,
      xp: xpRes.xp,
      dicePoints: save.dicePoints + ptsGain,
      adventure: {
        ...save.adventure,
        unlockedMapIds: Array.from(unlockedMapIds),
      },
      claimedKeys: claimKey ? [...save.claimedKeys, claimKey].slice(-300) : save.claimedKeys,
      rewardHistory: [
        {
          id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          claimKey: claimKey || `one-off-${Date.now()}`,
          source,
          xpDelta: xpGain,
          pointsDelta: ptsGain,
          createdAt: new Date().toISOString(),
          note,
        },
        ...save.rewardHistory,
      ].slice(0, 80),
      stats: {
        ...save.stats,
        totalXpEarned: save.stats.totalXpEarned + xpGain,
        totalPointsEarned: save.stats.totalPointsEarned + ptsGain,
      },
    };

    const achEval = evaluateAchievements(updated, catalog);
    set({ save: achEval.nextSave });
    schedulePersist(achEval.nextSave);

    if (xpRes.leveledUp) {
      gameAudio.playLevelUp();
      get().pushToast({
        title: `เลเวลอัป! Lv.${xpRes.level}`,
        subtitle: 'ปลดล็อกขีดความสามารถและพื้นที่ผจญภัยใหม่แล้ว',
        tone: 'emerald',
      });
    }
    for (const ach of achEval.newlyUnlocked) {
      get().pushToast({
        title: `ปลดล็อก Achievement: ${ach.title}`,
        subtitle: `+${ach.rewardXp} XP · +${ach.rewardPoints} Points`,
        tone: 'sky',
      });
    }
    return true;
  },

  recordProgress: (trigger, delta = 1) => {
    const { save, catalog } = get();
    const stats = { ...save.stats };
    if (trigger === 'plaza_interact') stats.plazaInteractions += delta;
    if (trigger === 'pack_open') stats.packsOpened += delta;
    if (trigger === 'adventure_treasure') stats.treasuresFound += delta;
    if (trigger === 'cafe_serve') stats.cafeOrdersServed += delta;

    const { nextSave, newlyUnlocked } = updateMissionsAndAchievements(
      { ...save, stats },
      catalog,
      trigger,
      delta
    );
    set({ save: nextSave });
    schedulePersist(nextSave);
    for (const ach of newlyUnlocked) {
      get().pushToast({
        title: `ปลดล็อก Achievement: ${ach.title}`,
        subtitle: `+${ach.rewardXp} XP · +${ach.rewardPoints} Points`,
        tone: 'sky',
      });
    }
  },

  claimMissionReward: (mission) => {
    const { save } = get();
    const state = save.missionStates[mission.id];
    const claimKey = `mission:${mission.id}`;
    if (!state?.completed || state.claimed || save.claimedKeys.includes(claimKey)) {
      return false;
    }

    const ok = get().grantReward({
      claimKey,
      source: `Mission: ${mission.title}`,
      xp: mission.rewardXp,
      points: mission.rewardPoints,
      note: mission.description,
    });
    if (!ok) return false;

    const next = get().save;
    const finalSave: PlayerSaveData = {
      ...next,
      missionStates: {
        ...next.missionStates,
        [mission.id]: {
          ...state,
          claimed: true,
          claimedAt: new Date().toISOString(),
        },
      },
    };
    set({ save: finalSave });
    schedulePersist(finalSave);
    gameAudio.playSuccess();
    get().pushToast({
      title: `รับรางวัลภารกิจสำเร็จ!`,
      subtitle: `+${mission.rewardXp} XP · +${mission.rewardPoints} DICE Points`,
      tone: 'emerald',
    });
    return true;
  },

  openCardPack: (packId) => {
    const { save, catalog } = get();
    const pack = catalog.cardPacks.find((p) => p.id === packId && p.published);
    if (!pack) return { ok: false, error: 'ไม่พบแพ็กการ์ดที่เลือก', drawnCards: [] };
    if (save.dicePoints < pack.costPoints) {
      return {
        ok: false,
        error: `DICE Points ไม่เพียงพอ (ต้องการ ${pack.costPoints} Points)`,
        drawnCards: [],
      };
    }

    const pool = catalog.photocards.filter((c) => c.published);
    if (pool.length === 0) return { ok: false, error: 'ยังไม่มีการ์ดในคลัง', drawnCards: [] };

    const drawnCards: PhotocardItem[] = [];
    const minRank = RARITY_ORDER[pack.guaranteeMinRarity];
    const guaranteedPool = pool.filter(
      (c) =>
        RARITY_ORDER[c.rarity] >= minRank &&
        (!pack.featuredCategory || c.category === pack.featuredCategory || RARITY_ORDER[c.rarity] >= 3)
    );
    const firstCardPool = guaranteedPool.length > 0 ? guaranteedPool : pool;
    drawnCards.push(firstCardPool[Math.floor(Math.random() * firstCardPool.length)]);

    for (let i = 1; i < pack.cardCount; i++) {
      const roll = Math.random();
      let candidatePool = pool;
      if (roll > 0.88) {
        const high = pool.filter((c) => c.rarity === 'Limited' || c.rarity === 'Super Rare');
        if (high.length > 0) candidatePool = high;
      } else if (roll > 0.58) {
        const rare = pool.filter((c) => c.rarity === 'Rare');
        if (rare.length > 0) candidatePool = rare;
      }
      drawnCards.push(candidatePool[Math.floor(Math.random() * candidatePool.length)]);
    }

    const nextOwnedCards = { ...save.ownedCards };
    for (const c of drawnCards) {
      nextOwnedCards[c.id] = (nextOwnedCards[c.id] || 0) + 1;
    }

    const drawnIds = drawnCards.map((c) => c.id);
    const mergedRecent = Array.from(new Set([...drawnIds, ...(save.recentCardIds || [])])).slice(0, 8);

    const afterDeduction: PlayerSaveData = {
      ...save,
      dicePoints: save.dicePoints - pack.costPoints,
      ownedCards: nextOwnedCards,
      recentCardIds: mergedRecent,
      stats: {
        ...save.stats,
        packsOpened: save.stats.packsOpened + 1,
      },
      rewardHistory: [
        {
          id: `tx-pack-${Date.now()}`,
          claimKey: `pack-spend-${Date.now()}`,
          source: `Card Pack: ${pack.title}`,
          xpDelta: 0,
          pointsDelta: -pack.costPoints,
          createdAt: new Date().toISOString(),
          note: `Opened ${drawnCards.length} photocards`,
        },
        ...save.rewardHistory,
      ].slice(0, 80),
    };

    const eval1 = updateMissionsAndAchievements(afterDeduction, catalog, 'pack_open', 1);
    const eval2 = updateMissionsAndAchievements(eval1.nextSave, catalog, 'collect_unique_cards', 0);

    set({ save: eval2.nextSave });
    schedulePersist(eval2.nextSave);
    gameAudio.playCardFlip();

    for (const ach of [...eval1.newlyUnlocked, ...eval2.newlyUnlocked]) {
      get().pushToast({
        title: `ปลดล็อก Achievement: ${ach.title}`,
        subtitle: `+${ach.rewardXp} XP · +${ach.rewardPoints} Points`,
        tone: 'sky',
      });
    }

    return { ok: true, drawnCards };
  },

  buyFurniture: (itemId) => {
    const { save, catalog } = get();
    const item = catalog.furniture.find((f) => f.id === itemId && f.published);
    if (!item) return { ok: false, error: 'ไม่พบเฟอร์นิเจอร์ชิ้นนี้' };
    if (save.dicePoints < item.costPoints) {
      return { ok: false, error: `DICE Points ไม่เพียงพอ (ต้องการ ${item.costPoints})` };
    }
    const nextSave: PlayerSaveData = {
      ...save,
      dicePoints: save.dicePoints - item.costPoints,
      ownedFurniture: {
        ...save.ownedFurniture,
        [item.id]: (save.ownedFurniture[item.id] || 0) + 1,
      },
    };
    set({ save: nextSave });
    schedulePersist(nextSave);
    gameAudio.playSuccess();
    get().pushToast({
      title: `ปลดล็อกเฟอร์นิเจอร์: ${item.title}`,
      subtitle: 'นำไปจัดวางในห้อง My Fan Space ได้ทันที',
      tone: 'purple',
    });
    return { ok: true };
  },

  placeFurnitureInRoom: (itemId) => {
    const { save, catalog } = get();
    const offset = (save.room.items.length % 5) * 0.65 - 1.3;
    const newItem: PlacedFurniture = {
      instanceId: `fur-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      itemId,
      x: Number(offset.toFixed(2)),
      z: Number((((save.room.items.length % 3) - 1) * 0.9).toFixed(2)),
      rotationY: 0,
      attachedCardId: Object.keys(save.ownedCards)[0],
    };
    const updated: PlayerSaveData = {
      ...save,
      room: {
        ...save.room,
        items: [...save.room.items, newItem],
      },
    };
    const evalRes = updateMissionsAndAchievements(updated, catalog, 'room_place_furniture', 1);
    set({ save: evalRes.nextSave });
    schedulePersist(evalRes.nextSave);
    gameAudio.playClick();
  },

  updatePlacedFurniture: (instanceId, patch) => {
    const { save } = get();
    const updated: PlayerSaveData = {
      ...save,
      room: {
        ...save.room,
        items: save.room.items.map((item) =>
          item.instanceId === instanceId ? { ...item, ...patch } : item
        ),
      },
    };
    set({ save: updated });
    schedulePersist(updated);
  },

  removePlacedFurniture: (instanceId) => {
    const { save } = get();
    const updated: PlayerSaveData = {
      ...save,
      room: {
        ...save.room,
        items: save.room.items.filter((item) => item.instanceId !== instanceId),
      },
    };
    set({ save: updated });
    schedulePersist(updated);
    gameAudio.playClick();
  },

  setRoomAppearance: (patch) => {
    const { save } = get();
    const updated: PlayerSaveData = {
      ...save,
      room: {
        ...save.room,
        wallpaperColor: patch.wallpaperColor ?? save.room.wallpaperColor,
        floorTone: patch.floorTone ?? save.room.floorTone,
        lightingPreset: patch.lightingPreset ?? save.room.lightingPreset,
      },
    };
    set({ save: updated });
    schedulePersist(updated);
  },

  restoreRoomSnapshot: (roomSnapshot) => {
    const { save } = get();
    const updated: PlayerSaveData = {
      ...save,
      room: {
        ...roomSnapshot,
        items: roomSnapshot.items.map((item) => ({ ...item })),
        savedLayouts: save.room.savedLayouts,
      },
    };
    set({ save: updated });
    schedulePersist(updated);
    gameAudio.playClick();
  },

  saveRoomLayoutPreset: (name) => {
    const { save } = get();
    const clean = name.trim().slice(0, 36) || `Room Layout ${save.room.savedLayouts.length + 1}`;
    const nextLayout = {
      id: `layout-${Date.now()}`,
      name: clean,
      updatedAt: new Date().toISOString(),
      wallpaperColor: save.room.wallpaperColor,
      floorTone: save.room.floorTone,
      items: save.room.items.map((item) => ({ ...item })),
    };
    const updated: PlayerSaveData = {
      ...save,
      room: {
        ...save.room,
        savedLayouts: [nextLayout, ...save.room.savedLayouts].slice(0, 8),
      },
    };
    set({ save: updated });
    schedulePersist(updated);
    gameAudio.playSuccess();
    get().pushToast({
      title: `บันทึกเลย์เอาต์ "${clean}" แล้ว`,
      tone: 'purple',
    });
  },

  loadRoomLayoutPreset: (layoutId) => {
    const { save } = get();
    const target = save.room.savedLayouts.find((l) => l.id === layoutId);
    if (!target) return;
    const updated: PlayerSaveData = {
      ...save,
      room: {
        ...save.room,
        wallpaperColor: target.wallpaperColor,
        floorTone: target.floorTone,
        items: target.items.map((i) => ({ ...i })),
      },
    };
    set({ save: updated });
    schedulePersist(updated);
    gameAudio.playClick();
    get().pushToast({
      title: `โหลดเลย์เอาต์ "${target.name}" แล้ว`,
      tone: 'sky',
    });
  },

  collectAdventureTreasure: (mapId, treasureId) => {
    const { save } = get();
    const fullKey = `${mapId}:${treasureId}`;
    if (save.adventure.collectedTreasureIds.includes(fullKey)) return false;

    const nextSave: PlayerSaveData = {
      ...save,
      adventure: {
        ...save.adventure,
        collectedTreasureIds: [...save.adventure.collectedTreasureIds, fullKey],
      },
    };
    set({ save: nextSave });
    get().grantReward({
      claimKey: `treasure:${fullKey}`,
      source: 'DICE Adventure Treasure',
      xp: 35,
      points: 55,
      note: `Collected hidden crystal in ${mapId}`,
    });
    get().recordProgress('adventure_treasure', 1);
    gameAudio.playTreasure();
    get().pushToast({
      title: 'ค้นพบคริสตัลสมบัติ!',
      subtitle: '+35 XP · +55 DICE Points',
      tone: 'sky',
    });
    return true;
  },

  visitAdventureChapter: (mapId) => {
    const { save } = get();
    if (save.adventure.visitedChapters.includes(mapId)) return;
    const updated: PlayerSaveData = {
      ...save,
      adventure: {
        ...save.adventure,
        visitedChapters: [...save.adventure.visitedChapters, mapId],
      },
    };
    set({ save: updated });
    schedulePersist(updated);
  },

  setCafeTheme: (themeId) => {
    const { save } = get();
    const updated: PlayerSaveData = {
      ...save,
      cafe: {
        ...save.cafe,
        activeThemeId: themeId,
      },
    };
    set({ save: updated });
    schedulePersist(updated);
    gameAudio.playClick();
  },

  toggleCafeMenuSelection: (menuId) => {
    const { save } = get();
    const exists = save.cafe.selectedMenuIds.includes(menuId);
    const nextList = exists
      ? save.cafe.selectedMenuIds.filter((id) => id !== menuId)
      : [...save.cafe.selectedMenuIds, menuId].slice(0, 4);
    const updated: PlayerSaveData = {
      ...save,
      cafe: {
        ...save.cafe,
        selectedMenuIds: nextList.length > 0 ? nextList : [menuId],
      },
    };
    set({ save: updated });
    schedulePersist(updated);
  },

  setCafeTableDecor: (decorId) => {
    const { save } = get();
    const updated: PlayerSaveData = {
      ...save,
      cafe: {
        ...save.cafe,
        tableDecorId: decorId,
      },
    };
    set({ save: updated });
    schedulePersist(updated);
  },

  serveCafeOrder: (menuId) => {
    const { catalog } = get();
    const item =
      catalog.cafeMenuDefaults.find((m) => m.id === menuId) || catalog.cafeMenuDefaults[0];
    if (!item) return;
    get().grantReward({
      source: `DICE Cafe Order: ${item.name}`,
      xp: item.rewardXp,
      points: item.rewardPoints,
      note: `Served ${item.name} in DICE CAFE`,
    });
    get().recordProgress('cafe_serve', 1);
    gameAudio.playSuccess();
    get().pushToast({
      title: `เสิร์ฟ ${item.name} สำเร็จ!`,
      subtitle: `+${item.rewardXp} XP · +${item.rewardPoints} DICE Points`,
      tone: 'pink',
    });
  },

  recordMiniGameResult: ({ game, score, moves, xpReward, pointsReward, label }) => {
    const { save, catalog } = get();
    const mult = catalog.settings.arcadeRewardMultiplier || 1;
    const finalXp = Math.max(10, Math.round(xpReward * mult));
    const finalPts = Math.max(15, Math.round(pointsReward * mult));

    const stats = { ...save.stats };
    let trigger: MissionTriggerKey = 'play_memory';
    if (game === 'memory') {
      stats.memoryPlayed += 1;
      stats.memoryBestScore = Math.max(stats.memoryBestScore, score);
      trigger = 'play_memory';
    } else if (game === 'quiz') {
      stats.quizPlayed += 1;
      stats.quizBestScore = Math.max(stats.quizBestScore, score);
      trigger = 'play_quiz';
    } else if (game === 'puzzle') {
      stats.puzzlePlayed += 1;
      if (typeof moves === 'number' && moves > 0) {
        stats.puzzleBestMoves =
          stats.puzzleBestMoves === null ? moves : Math.min(stats.puzzleBestMoves, moves);
      }
      trigger = 'play_puzzle';
    } else if (game === 'roll-dice') {
      stats.rollDicePlayed += 1;
      trigger = 'play_roll_dice';
    } else if (game === 'rhythm') {
      stats.rhythmPlayed += 1;
      stats.rhythmBestScore = Math.max(stats.rhythmBestScore, score);
      trigger = 'play_rhythm';
    }

    const withStats = { ...save, stats };
    const evalMissions = updateMissionsAndAchievements(withStats, catalog, trigger, 1);
    set({ save: evalMissions.nextSave });

    get().grantReward({
      source: `Arcade: ${label}`,
      xp: finalXp,
      points: finalPts,
      note: `Score ${score}${moves ? ` · ${moves} moves` : ''}`,
    });
    gameAudio.playSuccess();
  },

  importSave: async (newSave) => {
    await persistPlayerSave(newSave);
    gameAudio.configure(newSave.settings.soundEnabled, newSave.settings.sfxVolume);
    set({ save: newSave });
    get().pushToast({
      title: 'นำเข้าข้อมูลเซฟสำเร็จแล้ว!',
      tone: 'emerald',
    });
  },

  resetSave: async () => {
    const fresh = await clearAllPlayerSave();
    gameAudio.configure(fresh.settings.soundEnabled, fresh.settings.sfxVolume);
    set({ save: fresh, activeZone: 'plaza', activeSubView: 'zone' });
    get().pushToast({
      title: 'รีเซ็ตข้อมูลผู้เล่นเริ่มต้นเรียบร้อยแล้ว',
      tone: 'purple',
    });
  },

  syncWithMemberAccount: async (token) => {
    const { save } = get();
    set({ syncStatus: 'syncing' });
    try {
      const res = await fetch('/api/game/player/sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          guestId: save.guestId,
          saveData: token ? save : undefined,
          summary: {
            guestId: save.guestId,
            nickname: save.nickname,
            level: save.level,
            xp: save.xp,
            dicePoints: save.dicePoints,
            cardsOwnedCount: Object.keys(save.ownedCards).length,
            achievementsUnlocked: Object.values(save.achievementStates).filter((a) => a.unlocked)
              .length,
            treasuresFound: save.stats.treasuresFound,
            cafeOrdersServed: save.stats.cafeOrdersServed,
          },
        }),
      });
      if (!res.ok) throw new Error('Sync failed');
      const data = (await res.json()) as { ok?: boolean; memberLinked?: boolean };
      const now = new Date().toISOString();
      const nextSave: PlayerSaveData = {
        ...save,
        syncState: {
          linkedMemberEmail: data.memberLinked ? 'Synced to PRIZE Member' : save.syncState.linkedMemberEmail,
          lastCloudSyncAt: now,
        },
      };
      set({ save: nextSave, syncStatus: 'synced' });
      schedulePersist(nextSave);
      get().pushToast({
        title: data.memberLinked ? 'ซิงก์เซฟขึ้นบัญชีสมาชิกสำเร็จ!' : 'อัปเดตสถิติผู้เล่นแล้ว',
        tone: 'emerald',
      });
    } catch {
      set({ syncStatus: 'error' });
      get().pushToast({
        title: 'ยังไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ซิงก์ได้ (บันทึกในเครื่องเรียบร้อย)',
        tone: 'sky',
      });
    }
  },
}));
