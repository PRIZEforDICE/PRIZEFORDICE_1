export type GameZoneId =
  | 'plaza'
  | 'fan-space'
  | 'collection'
  | 'arcade'
  | 'adventure'
  | 'cafe';

export type GameSubView =
  | 'zone'
  | 'inventory'
  | 'missions'
  | 'achievements'
  | 'profile'
  | 'settings';

export type MiniGameId = 'memory' | 'quiz' | 'puzzle' | 'roll-dice' | 'rhythm';

export type PhotocardRarity = 'Common' | 'Rare' | 'Super Rare' | 'Limited';

export type PhotocardCategory =
  | 'Debut Era'
  | 'Studio Session'
  | 'Unit Prism'
  | 'Limited Festival';

export interface PhotocardItem {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  category: PhotocardCategory;
  rarity: PhotocardRarity;
  accentColor: string;
  secondaryColor: string;
  motif: 'dice-prism' | 'star-crest' | 'vinyl-wave' | 'stage-ticket' | 'crown-gem';
  diceNumber: 1 | 2 | 3 | 4 | 5 | 6;
  description: string;
  isLimited: boolean;
  published: boolean;
  publishAt?: string;
}

export interface CardPackDefinition {
  id: string;
  title: string;
  subtitle: string;
  costPoints: number;
  cardCount: number;
  guaranteeMinRarity: PhotocardRarity;
  accentColor: string;
  featuredCategory?: PhotocardCategory;
  published: boolean;
}

export type FurnitureCategory = 'seating' | 'display' | 'decor' | 'lighting' | 'cafe';

export interface FurnitureItem {
  id: string;
  title: string;
  category: FurnitureCategory;
  costPoints: number;
  primaryColor: string;
  accentColor: string;
  modelType:
    | 'sofa'
    | 'shelf'
    | 'photocard-stand'
    | 'poster-frame'
    | 'rug'
    | 'lamp'
    | 'plant'
    | 'dice-cube'
    | 'keyboard'
    | 'cafe-counter'
    | 'bistro-table'
    | 'pastry-case'
    | 'bed'
    | 'desk'
    | 'cabinet'
    | 'arcade-machine';
  width: number;
  depth: number;
  supportsCardDisplay?: boolean;
  description: string;
  unlockedByDefault?: boolean;
  published: boolean;
}

export interface PlacedFurniture {
  instanceId: string;
  itemId: string;
  x: number;
  z: number;
  rotationY: number;
  attachedCardId?: string;
  customColor?: string;
}

export interface SavedRoomLayout {
  id: string;
  name: string;
  updatedAt: string;
  wallpaperColor: string;
  floorTone: string;
  items: PlacedFurniture[];
}

export type QuizCategory = 'Members' | 'Music' | 'History' | 'PRIZE Fandom';

export interface QuizQuestion {
  id: string;
  category: QuizCategory;
  prompt: string;
  choices: string[];
  correctIndex: number;
  explanation: string;
  published: boolean;
}

export type MissionType =
  | 'daily'
  | 'collection'
  | 'exploration'
  | 'mini-game'
  | 'achievement'
  | 'event';

export type MissionTriggerKey =
  | 'plaza_interact'
  | 'pack_open'
  | 'collect_unique_cards'
  | 'room_place_furniture'
  | 'play_memory'
  | 'play_quiz'
  | 'play_puzzle'
  | 'play_roll_dice'
  | 'play_rhythm'
  | 'play_any_arcade'
  | 'adventure_treasure'
  | 'cafe_serve';

export interface GameMission {
  id: string;
  title: string;
  description: string;
  type: MissionType;
  triggerKey: MissionTriggerKey;
  requirement: number;
  rewardXp: number;
  rewardPoints: number;
  startDate?: string;
  endDate?: string;
  published: boolean;
}

export interface GameAchievement {
  id: string;
  iconName:
    | 'dice'
    | 'sparkles'
    | 'brain'
    | 'puzzle'
    | 'compass'
    | 'home'
    | 'gamepad'
    | 'coffee'
    | 'trophy'
    | 'music';
  title: string;
  description: string;
  triggerKey: MissionTriggerKey | 'level_reach';
  requirement: number;
  rewardXp: number;
  rewardPoints: number;
  published: boolean;
}

export interface GameEventBanner {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  zoneTarget: GameZoneId;
  accentColor: string;
  startDate: string;
  endDate: string;
  bonusLabel: string;
  published: boolean;
}

export interface AdventureMapConfig {
  id: string;
  title: string;
  chapterLabel: string;
  subtitle: string;
  unlockLevel: number;
  skyColor: string;
  groundColor: string;
  accentColor: string;
  treasuresCount: number;
  storyLines: string[];
  published: boolean;
}

export interface CafeMenuItem {
  id: string;
  name: string;
  type: 'drink' | 'pastry';
  color: string;
  rewardXp: number;
  rewardPoints: number;
}

export interface CafeThemeConfig {
  id: string;
  name: string;
  wallColor: string;
  floorColor: string;
  accentColor: string;
  seasonLabel: string;
}

export interface GameWorldSettings {
  gameName: string;
  tagline: string;
  welcomeNotice: string;
  dailyLoginBonusPoints: number;
  dailyLoginBonusXp: number;
  xpPerLevelBase: number;
  arcadeRewardMultiplier: number;
  maintenanceBanner: string;
  assetRegistry: Array<{
    id: string;
    label: string;
    assetType: '3d-procedural' | 'vector-card' | 'synth-audio';
    zone: GameZoneId;
    status: 'active' | 'draft';
  }>;
}

export interface GameWorldCatalog {
  version: number;
  updatedAt: string;
  photocards: PhotocardItem[];
  cardPacks: CardPackDefinition[];
  furniture: FurnitureItem[];
  quizQuestions: QuizQuestion[];
  missions: GameMission[];
  achievements: GameAchievement[];
  events: GameEventBanner[];
  adventureMaps: AdventureMapConfig[];
  cafeThemes: CafeThemeConfig[];
  cafeMenuDefaults: CafeMenuItem[];
  settings: GameWorldSettings;
}

export interface RewardTransaction {
  id: string;
  claimKey: string;
  source: string;
  xpDelta: number;
  pointsDelta: number;
  createdAt: string;
  note: string;
}

export interface PlayerSettings {
  cameraSensitivity: number;
  cameraMode: 'third-person' | 'isometric';
  soundEnabled: boolean;
  sfxVolume: number;
  graphicsQuality: 'auto' | 'high' | 'medium' | 'low';
  mode2DFallback: boolean;
  reducedMotion: boolean;
}

export interface PlayerMissionState {
  progress: number;
  completed: boolean;
  claimed: boolean;
  claimedAt?: string;
}

export interface PlayerAchievementState {
  unlocked: boolean;
  unlockedAt?: string;
}

export interface PlayerStats {
  memoryPlayed: number;
  memoryBestScore: number;
  quizPlayed: number;
  quizBestScore: number;
  puzzlePlayed: number;
  puzzleBestMoves: number | null;
  rollDicePlayed: number;
  rhythmPlayed: number;
  rhythmBestScore: number;
  packsOpened: number;
  plazaInteractions: number;
  treasuresFound: number;
  cafeOrdersServed: number;
  totalXpEarned: number;
  totalPointsEarned: number;
}

export interface PlayerSaveData {
  schemaVersion: 1;
  guestId: string;
  nickname: string;
  avatarColor: string;
  avatarStyle: 'explorer' | 'idol' | 'barista' | 'dreamer';
  avatarAccessory: 'dice-cap' | 'star-pin' | 'headphones' | 'crown';
  hasEnteredBefore: boolean;
  tutorialCompleted: boolean;
  level: number;
  xp: number;
  dicePoints: number;
  lastDailyBonusDate: string | null;
  ownedCards: Record<string, number>;
  recentCardIds: string[];
  ownedFurniture: Record<string, number>;
  room: {
    wallpaperColor: string;
    floorTone: string;
    lightingPreset: 'daylight' | 'pastel' | 'cozy';
    items: PlacedFurniture[];
    savedLayouts: SavedRoomLayout[];
  };
  adventure: {
    unlockedMapIds: string[];
    collectedTreasureIds: string[];
    visitedChapters: string[];
  };
  cafe: {
    activeThemeId: string;
    selectedMenuIds: string[];
    tableDecorId: string;
    unlockedThemes: string[];
  };
  missionStates: Record<string, PlayerMissionState>;
  achievementStates: Record<string, PlayerAchievementState>;
  rewardHistory: RewardTransaction[];
  claimedKeys: string[];
  stats: PlayerStats;
  settings: PlayerSettings;
  syncState: {
    linkedMemberEmail: string | null;
    lastCloudSyncAt: string | null;
  };
  updatedAt: string;
}
