import type { Express, Request, RequestHandler, Response } from 'express';
import type { SupabaseClient } from '@supabase/supabase-js';
import { DEFAULT_GAME_WORLD_CATALOG } from './src/game/data/gameCatalogDefaults.ts';
import type {
  GameWorldCatalog,
  PlayerSaveData,
} from './src/game/types/gameWorld.ts';

export interface RegisterGameWorldDeps {
  app: Express;
  gameWorldFile: string;
  gamePlayerStatsFile: string;
  readCloudBackedJson: <T>(
    filePath: string,
    fallback: T,
    options?: { bypassCache?: boolean }
  ) => Promise<T>;
  writeJsonAtomic: (
    filePath: string,
    data: unknown,
    options?: { skipRelay?: boolean; backgroundCloudSync?: boolean }
  ) => Promise<boolean | void>;
  withFileLock: <T>(key: string, fn: () => Promise<T>) => Promise<T>;
  getSupabaseAdminClient: () => SupabaseClient | null;
  resolveOptionalMember: (req: Request) => Promise<{ id: string; displayName: string } | null>;
  requireAdminRole: RequestHandler;
  getAdminFromReq: (req: Request) => { id: string; email: string; role: string } | undefined;
  checkRateLimit: (key: string, maxRequests?: number, windowMs?: number) => boolean;
}

interface StoredPlayerSummary {
  guestId: string;
  nickname: string;
  level: number;
  xp: number;
  dicePoints: number;
  cardsOwnedCount: number;
  achievementsUnlocked: number;
  treasuresFound: number;
  cafeOrdersServed: number;
  linkedMemberId?: string | null;
  updatedAt: string;
}

interface StoredGamePlayersFile {
  players: Record<string, StoredPlayerSummary>;
  memberSaves: Record<string, PlayerSaveData>;
}

function mergeWithDefaultCatalog(raw: unknown): GameWorldCatalog {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Partial<GameWorldCatalog>;
  return {
    version: typeof input.version === 'number' ? input.version : DEFAULT_GAME_WORLD_CATALOG.version,
    updatedAt: typeof input.updatedAt === 'string' ? input.updatedAt : new Date().toISOString(),
    photocards: Array.isArray(input.photocards)
      ? input.photocards
      : DEFAULT_GAME_WORLD_CATALOG.photocards,
    cardPacks: Array.isArray(input.cardPacks)
      ? input.cardPacks
      : DEFAULT_GAME_WORLD_CATALOG.cardPacks,
    furniture: Array.isArray(input.furniture)
      ? input.furniture
      : DEFAULT_GAME_WORLD_CATALOG.furniture,
    quizQuestions: Array.isArray(input.quizQuestions)
      ? input.quizQuestions
      : DEFAULT_GAME_WORLD_CATALOG.quizQuestions,
    missions: Array.isArray(input.missions)
      ? input.missions
      : DEFAULT_GAME_WORLD_CATALOG.missions,
    achievements: Array.isArray(input.achievements)
      ? input.achievements
      : DEFAULT_GAME_WORLD_CATALOG.achievements,
    events: Array.isArray(input.events) ? input.events : DEFAULT_GAME_WORLD_CATALOG.events,
    adventureMaps: Array.isArray(input.adventureMaps)
      ? input.adventureMaps
      : DEFAULT_GAME_WORLD_CATALOG.adventureMaps,
    cafeThemes: Array.isArray(input.cafeThemes)
      ? input.cafeThemes
      : DEFAULT_GAME_WORLD_CATALOG.cafeThemes,
    cafeMenuDefaults: Array.isArray(input.cafeMenuDefaults)
      ? input.cafeMenuDefaults
      : DEFAULT_GAME_WORLD_CATALOG.cafeMenuDefaults,
    settings:
      input.settings && typeof input.settings === 'object'
        ? {
            ...DEFAULT_GAME_WORLD_CATALOG.settings,
            ...input.settings,
            assetRegistry: Array.isArray(input.settings.assetRegistry)
              ? input.settings.assetRegistry
              : DEFAULT_GAME_WORLD_CATALOG.settings.assetRegistry,
          }
        : DEFAULT_GAME_WORLD_CATALOG.settings,
  };
}

function filterPublishedCatalog(full: GameWorldCatalog): GameWorldCatalog {
  const nowIso = new Date().toISOString().slice(0, 10);
  return {
    ...full,
    photocards: full.photocards.filter(
      (c) => c.published && (!c.publishAt || c.publishAt <= nowIso)
    ),
    cardPacks: full.cardPacks.filter((p) => p.published),
    furniture: full.furniture.filter((f) => f.published),
    quizQuestions: full.quizQuestions.filter((q) => q.published),
    missions: full.missions.filter((m) => m.published),
    achievements: full.achievements.filter((a) => a.published),
    events: full.events.filter((e) => e.published),
    adventureMaps: full.adventureMaps.filter((m) => m.published),
  };
}

export function registerGameWorldRoutes(deps: RegisterGameWorldDeps) {
  const {
    app,
    gameWorldFile,
    gamePlayerStatsFile,
    readCloudBackedJson,
    writeJsonAtomic,
    withFileLock,
    getSupabaseAdminClient,
    resolveOptionalMember,
    requireAdminRole,
    getAdminFromReq,
    checkRateLimit,
  } = deps;

  const readCatalog = async (): Promise<GameWorldCatalog> => {
    const localData = await readCloudBackedJson<GameWorldCatalog>(
      gameWorldFile,
      DEFAULT_GAME_WORLD_CATALOG
    );
    const merged = mergeWithDefaultCatalog(localData);
    return merged;
  };

  // 1. Public dynamic catalog endpoint (graceful fallback, zero auth required)
  app.get('/api/game/catalog', async (_req: Request, res: Response) => {
    try {
      let catalog = await readCatalog();

      // Opportunistically check Supabase catalog if newer
      const sb = getSupabaseAdminClient();
      if (sb) {
        try {
          const { data } = await sb
            .from('dice_game_catalog')
            .select('version, catalog_json')
            .eq('id', 'main')
            .maybeSingle();
          if (
            data?.catalog_json &&
            typeof data.version === 'number' &&
            data.version > catalog.version
          ) {
            catalog = mergeWithDefaultCatalog(data.catalog_json);
          }
        } catch {
          // Graceful fallback to local/default catalog if Supabase table not migrated yet
        }
      }

      res.json({ ok: true, catalog: filterPublishedCatalog(catalog) });
    } catch {
      res.json({ ok: true, catalog: filterPublishedCatalog(DEFAULT_GAME_WORLD_CATALOG) });
    }
  });

  // 2. Guest/Member player summary & optional cloud save sync
  app.post('/api/game/player/sync', async (req: Request, res: Response) => {
    const ip = req.ip || 'anon';
    if (!checkRateLimit(`game-sync:${ip}`, 40, 60_000)) {
      res.status(429).json({ error: 'RATE_LIMITED' });
      return;
    }

    const body = req.body as { save?: Partial<PlayerSaveData> };
    const save = body?.save;
    if (!save || typeof save.guestId !== 'string' || !save.guestId.trim()) {
      res.status(400).json({ error: 'INVALID_SAVE_PAYLOAD' });
      return;
    }

    const member = await resolveOptionalMember(req).catch(() => null);
    const guestId = save.guestId.trim().slice(0, 80);
    const cardsOwnedCount = save.ownedCards ? Object.keys(save.ownedCards).length : 0;
    const achievementsUnlocked = save.achievementStates
      ? Object.values(save.achievementStates).filter((a) => a?.unlocked).length
      : 0;

    const summary: StoredPlayerSummary = {
      guestId,
      nickname:
        typeof save.nickname === 'string' && save.nickname.trim()
          ? save.nickname.trim().slice(0, 32)
          : 'PRIZE Explorer',
      level: Math.max(1, Math.min(999, Number(save.level || 1))),
      xp: Math.max(0, Number(save.xp || 0)),
      dicePoints: Math.max(0, Number(save.dicePoints || 0)),
      cardsOwnedCount,
      achievementsUnlocked,
      treasuresFound: Math.max(0, Number(save.stats?.treasuresFound || 0)),
      cafeOrdersServed: Math.max(0, Number(save.stats?.cafeOrdersServed || 0)),
      linkedMemberId: member?.id ?? null,
      updatedAt: new Date().toISOString(),
    };

    try {
      await withFileLock('game-player-stats', async () => {
        const current = await readCloudBackedJson<StoredGamePlayersFile>(gamePlayerStatsFile, {
          players: {},
          memberSaves: {},
        });
        current.players = current.players || {};
        current.memberSaves = current.memberSaves || {};
        current.players[guestId] = summary;
        if (member?.id && save.schemaVersion === 1) {
          current.memberSaves[member.id] = save as PlayerSaveData;
        }
        await writeJsonAtomic(gamePlayerStatsFile, current, { backgroundCloudSync: true });
      });

      const sb = getSupabaseAdminClient();
      if (sb && save.schemaVersion === 1) {
        try {
          await sb.from('dice_game_player_saves').upsert(
            {
              player_key: member?.id ? `member:${member.id}` : `guest:${guestId}`,
              member_user_id: member?.id ?? null,
              nickname: summary.nickname,
              level: summary.level,
              xp: summary.xp,
              dice_points: summary.dicePoints,
              save_payload: save,
              updated_at: summary.updatedAt,
            },
            { onConflict: 'player_key' }
          );
        } catch {
          // Non-blocking if Supabase table is not provisioned yet
        }
      }

      res.json({
        ok: true,
        syncedAt: summary.updatedAt,
        cloudLinked: Boolean(member?.id),
      });
    } catch {
      res.status(500).json({ error: 'SYNC_FAILED' });
    }
  });

  app.get('/api/game/player/sync', async (req: Request, res: Response) => {
    const member = await resolveOptionalMember(req).catch(() => null);
    if (!member?.id) {
      res.json({ ok: true, save: null });
      return;
    }

    try {
      const sb = getSupabaseAdminClient();
      if (sb) {
        try {
          const { data } = await sb
            .from('dice_game_player_saves')
            .select('save_payload')
            .eq('member_user_id', member.id)
            .maybeSingle();
          if (data?.save_payload) {
            res.json({ ok: true, save: data.save_payload });
            return;
          }
        } catch {
          // Fallback to local store
        }
      }

      const current = await readCloudBackedJson<StoredGamePlayersFile>(gamePlayerStatsFile, {
        players: {},
        memberSaves: {},
      });
      res.json({ ok: true, save: current.memberSaves?.[member.id] ?? null });
    } catch {
      res.json({ ok: true, save: null });
    }
  });

  // 3. Admin Management Endpoints (Read / Update / Reset / Player Stats)
  app.get('/api/admin/game-world', requireAdminRole, async (_req: Request, res: Response) => {
    try {
      const [catalog, playersFile] = await Promise.all([
        readCatalog(),
        readCloudBackedJson<StoredGamePlayersFile>(gamePlayerStatsFile, {
          players: {},
          memberSaves: {},
        }),
      ]);
      const players = Object.values(playersFile.players || {}).sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      );
      res.json({
        ok: true,
        catalog,
        players,
      });
    } catch {
      res.status(500).json({ error: 'ADMIN_GAME_READ_FAILED' });
    }
  });

  app.put('/api/admin/game-world', requireAdminRole, async (req: Request, res: Response) => {
    const admin = getAdminFromReq(req);
    const body = req.body as { catalog?: Partial<GameWorldCatalog> };
    if (!body?.catalog || typeof body.catalog !== 'object') {
      res.status(400).json({ error: 'INVALID_CATALOG_PAYLOAD' });
      return;
    }

    try {
      const saved = await withFileLock('game-world-catalog', async () => {
        const current = await readCatalog();
        const nextCatalog: GameWorldCatalog = {
          ...mergeWithDefaultCatalog(body.catalog),
          version: (current.version || 1) + 1,
          updatedAt: new Date().toISOString(),
        };
        await writeJsonAtomic(gameWorldFile, nextCatalog, { backgroundCloudSync: true });

        const sb = getSupabaseAdminClient();
        if (sb) {
          try {
            await sb.from('dice_game_catalog').upsert(
              {
                id: 'main',
                version: nextCatalog.version,
                catalog_json: nextCatalog,
                updated_by: admin?.email || 'admin',
                updated_at: nextCatalog.updatedAt,
              },
              { onConflict: 'id' }
            );
          } catch {
            // Non-blocking if Supabase table is not provisioned yet
          }
        }

        return nextCatalog;
      });

      res.json({ ok: true, catalog: saved });
    } catch {
      res.status(500).json({ error: 'ADMIN_GAME_SAVE_FAILED' });
    }
  });

  app.post(
    '/api/admin/game-world/reset-defaults',
    requireAdminRole,
    async (req: Request, res: Response) => {
      const admin = getAdminFromReq(req);
      try {
        const current = await readCatalog();
        const resetCatalog: GameWorldCatalog = {
          ...DEFAULT_GAME_WORLD_CATALOG,
          version: (current.version || 1) + 1,
          updatedAt: new Date().toISOString(),
        };
        await writeJsonAtomic(gameWorldFile, resetCatalog, { backgroundCloudSync: true });

        const sb = getSupabaseAdminClient();
        if (sb) {
          try {
            await sb.from('dice_game_catalog').upsert(
              {
                id: 'main',
                version: resetCatalog.version,
                catalog_json: resetCatalog,
                updated_by: admin?.email || 'admin',
                updated_at: resetCatalog.updatedAt,
              },
              { onConflict: 'id' }
            );
          } catch {
            // Non-blocking
          }
        }

        res.json({ ok: true, catalog: resetCatalog });
      } catch {
        res.status(500).json({ error: 'ADMIN_GAME_RESET_FAILED' });
      }
    }
  );
}
