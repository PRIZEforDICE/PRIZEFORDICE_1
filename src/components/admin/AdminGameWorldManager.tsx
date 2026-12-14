import { useCallback, useEffect, useState } from 'react';
import {
  Armchair,
  Award,
  Calendar,
  Compass,
  Dices,
  ExternalLink,
  Gamepad2,
  Layers,
  LayoutDashboard,
  PackageOpen,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Settings,
  Sparkles,
  Target,
  Trash2,
  Users,
} from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { PhotocardArtwork } from '../../game/components/PhotocardArtwork';
import { DEFAULT_GAME_WORLD_CATALOG } from '../../game/data/gameCatalogDefaults';
import type {
  GameWorldCatalog,
  MissionTriggerKey,
  MissionType,
  PhotocardCategory,
  PhotocardItem,
  PhotocardRarity,
} from '../../game/types/gameWorld';

type AdminGameTab =
  | 'overview'
  | 'players'
  | 'arcade'
  | 'photocards'
  | 'packs'
  | 'missions'
  | 'achievements'
  | 'furniture'
  | 'events'
  | 'world'
  | 'settings'
  | 'assets';

interface PlayerStatSummary {
  guestId: string;
  nickname: string;
  level: number;
  xp: number;
  dicePoints: number;
  cardsOwnedCount: number;
  achievementsUnlocked: number;
  treasuresFound: number;
  cafeOrdersServed: number;
  updatedAt: string;
}

const TABS: Array<{ id: AdminGameTab; label: string; icon: typeof Layers }> = [
  { id: 'overview', label: 'ภาพรวมเกม', icon: LayoutDashboard },
  { id: 'players', label: 'สถิติผู้เล่น', icon: Users },
  { id: 'arcade', label: 'Arcade & Quiz', icon: Gamepad2 },
  { id: 'photocards', label: 'Photocard', icon: Layers },
  { id: 'packs', label: 'Card Packs', icon: PackageOpen },
  { id: 'missions', label: 'ภารกิจ', icon: Target },
  { id: 'achievements', label: 'Achievements', icon: Award },
  { id: 'furniture', label: 'เฟอร์นิเจอร์', icon: Armchair },
  { id: 'events', label: 'กิจกรรม', icon: Calendar },
  { id: 'world', label: 'Adventure & Cafe', icon: Compass },
  { id: 'settings', label: 'ตั้งค่าเกม', icon: Settings },
  { id: 'assets', label: 'Asset Registry', icon: Sparkles },
];

export function AdminGameWorldManager() {
  const { accessToken } = useAdminAuth();
  const [tab, setTab] = useState<AdminGameTab>('overview');
  const [catalog, setCatalog] = useState<GameWorldCatalog>(DEFAULT_GAME_WORLD_CATALOG);
  const [players, setPlayers] = useState<PlayerStatSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [previewCard, setPreviewCard] = useState<PhotocardItem | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/game-world', {
        headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
      });
      if (res.ok) {
        const data = (await res.json()) as {
          ok?: boolean;
          catalog?: GameWorldCatalog;
          players?: PlayerStatSummary[];
        };
        if (data.catalog) setCatalog(data.catalog);
        if (Array.isArray(data.players)) setPlayers(data.players);
      }
    } catch {
      // Keep default fallback
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const mutateCatalog = (updater: (prev: GameWorldCatalog) => GameWorldCatalog) => {
    setCatalog((prev) => updater(prev));
    setDirty(true);
  };

  const handleSave = async () => {
    setSaving(true);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/admin/game-world', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify(catalog),
      });
      if (!res.ok) throw new Error('Save failed');
      const data = (await res.json()) as { catalog?: GameWorldCatalog };
      if (data.catalog) setCatalog(data.catalog);
      setDirty(false);
      setStatusMessage('บันทึกข้อมูล DICE GAME WORLD เรียบร้อยแล้ว');
    } catch {
      setStatusMessage('ไม่สามารถบันทึกข้อมูลได้ กรุณาตรวจสอบสิทธิ์แอดมินอีกครั้ง');
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/admin/game-world/reset-defaults', {
        method: 'POST',
        headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
      });
      if (res.ok) {
        const data = (await res.json()) as { catalog?: GameWorldCatalog };
        if (data.catalog) setCatalog(data.catalog);
        setDirty(false);
        setStatusMessage('รีเซ็ตแคตตาล็อกเป็นค่าเริ่มต้นเรียบร้อยแล้ว');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Sticky Admin Action Bar */}
      <div className="rounded-2xl bg-white dark:bg-[#14121C] border border-[#E6E3EF] dark:border-[#282438] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-[#F3EEFF] dark:bg-[#231D3D] text-[#6D4AFF] flex items-center justify-center">
            <Dices className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-[#22212A] dark:text-[#F4F3F8]">
              DICE GAME WORLD Admin Console
            </h2>
            <p className="text-[11px] text-[#777584] dark:text-[#A19DB2]">
              จัดการเนื้อหา ภารกิจ การ์ด คำถาม Quiz และระบบเศรษฐกิจของเกมแบบเรียลไทม์
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/game"
            target="_blank"
            rel="noreferrer"
            className="h-9 px-3 rounded-lg border border-[#E2DAF7] dark:border-[#322952] text-xs font-semibold inline-flex items-center gap-1.5 text-[#4930A8] dark:text-[#D5C9FF]"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>เปิดหน้าเกม (/game)</span>
          </a>
          <button
            type="button"
            onClick={() => void loadData()}
            className="h-9 px-3 rounded-lg border border-[#E2DAF7] dark:border-[#322952] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>รีเฟรช</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className={`h-9 px-4 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer text-white ${
              dirty ? 'bg-[#6D4AFF] hover:bg-[#5B39EE]' : 'bg-[#7C5CFF]'
            }`}
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'กำลังบันทึก...' : dirty ? 'บันทึกการแก้ไข *' : 'บันทึกเรียบร้อย'}</span>
          </button>
        </div>
      </div>

      {statusMessage && (
        <div className="rounded-xl bg-[#F3EEFF] dark:bg-[#231D3D] border border-[#DFD6FF] dark:border-[#342C54] px-4 py-2.5 text-xs font-semibold text-[#4930A8] dark:text-[#DFD5FF]">
          {statusMessage}
        </div>
      )}

      {/* 12-Module Tab Strip */}
      <div className="flex flex-wrap gap-1.5">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`h-9 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                active
                  ? 'bg-[#6D4AFF] text-white'
                  : 'bg-white dark:bg-[#14121C] border border-[#E6E3EF] dark:border-[#282438] text-[#5C5375] dark:text-[#CEC8E6]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. OVERVIEW */}
      {tab === 'overview' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: 'Photocards', val: catalog.photocards.length },
              { label: 'Card Packs', val: catalog.cardPacks.length },
              { label: 'Quiz คำถาม', val: catalog.quizQuestions.length },
              { label: 'Missions', val: catalog.missions.length },
              { label: 'Furniture', val: catalog.furniture.length },
              { label: 'ผู้เล่นที่ซิงก์', val: players.length },
            ].map((k) => (
              <div
                key={k.label}
                className="rounded-2xl bg-white dark:bg-[#14121C] border border-[#E6E3EF] dark:border-[#282438] p-4"
              >
                <p className="text-[11px] text-[#777584] dark:text-[#A19DB2]">{k.label}</p>
                <p className="text-2xl font-bold font-mono tabular-nums mt-1">{k.val}</p>
              </div>
            ))}
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#14121C] border border-[#E6E3EF] dark:border-[#282438] p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="text-sm font-bold">คืนค่าข้อมูลเกมเริ่มต้น (Reset Catalog)</h3>
              <p className="text-xs text-[#777584] dark:text-[#A19DB2]">
                กู้คืน Photocard, คำถาม Quiz, ภารกิจ และเฟอร์นิเจอร์ทั้งหมดกลับเป็นชุดค่ามาตรฐานเริ่มต้น
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleResetDefaults()}
              className="h-9 px-4 rounded-lg border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>คืนค่าเริ่มต้น</span>
            </button>
          </div>
        </div>
      )}

      {/* 2. PLAYER STATS */}
      {tab === 'players' && (
        <div className="rounded-2xl bg-white dark:bg-[#14121C] border border-[#E6E3EF] dark:border-[#282438] p-5 space-y-3">
          <h3 className="text-sm font-bold">ข้อมูลผู้เล่นที่ซิงก์ล่าสุด ({players.length} บัญชี)</h3>
          {players.length === 0 ? (
            <p className="text-xs text-[#777584]">
              ยังไม่มีข้อมูลผู้เล่นที่ซิงก์ขึ้นเซิร์ฟเวอร์ (ผู้เล่น Guest ปกติจะบันทึกในเบราว์เซอร์อัตโนมัติ)
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-[#E6E3EF] dark:border-[#282438] text-[#777584]">
                    <th className="py-2 pr-3">Nickname</th>
                    <th className="py-2 pr-3">Level</th>
                    <th className="py-2 pr-3">DICE Pts</th>
                    <th className="py-2 pr-3">Cards</th>
                    <th className="py-2 pr-3">Treasures</th>
                    <th className="py-2">Updated</th>
                  </tr>
                </thead>
                <tbody>
                  {players.map((p) => (
                    <tr
                      key={p.guestId}
                      className="border-b border-[#F1EEF8] dark:border-[#221E32] font-mono tabular-nums"
                    >
                      <td className="py-2 pr-3 font-sans font-semibold">{p.nickname}</td>
                      <td className="py-2 pr-3">Lv.{p.level}</td>
                      <td className="py-2 pr-3">{p.dicePoints}</td>
                      <td className="py-2 pr-3">{p.cardsOwnedCount}</td>
                      <td className="py-2 pr-3">{p.treasuresFound}</td>
                      <td className="py-2">{p.updatedAt.slice(0, 10)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* 3. ARCADE & QUIZ DATABASE */}
      {tab === 'arcade' && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-white dark:bg-[#14121C] border border-[#E6E3EF] dark:border-[#282438] p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-bold">คลังคำถาม DICE QUIZ ({catalog.quizQuestions.length} ข้อ)</h3>
              <p className="text-xs text-[#777584]">
                เพิ่ม แก้ไข หรือเลือกเผยแพร่คำถามที่แสดงในมินิเกม DICE QUIZ
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                mutateCatalog((prev) => ({
                  ...prev,
                  quizQuestions: [
                    {
                      id: `q-${Date.now()}`,
                      category: 'Music',
                      prompt: 'คำถามใหม่เกี่ยวกับวง DICE',
                      choices: ['ตัวเลือก 1', 'ตัวเลือก 2', 'ตัวเลือก 3', 'ตัวเลือก 4'],
                      correctIndex: 0,
                      explanation: 'คำอธิบายเฉลย',
                      published: true,
                    },
                    ...prev.quizQuestions,
                  ],
                }))
              }
              className="h-9 px-3.5 rounded-lg bg-[#6D4AFF] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>เพิ่มคำถามใหม่</span>
            </button>
          </div>

          <div className="space-y-3">
            {catalog.quizQuestions.map((q) => (
              <div
                key={q.id}
                className="rounded-2xl bg-white dark:bg-[#14121C] border border-[#E6E3EF] dark:border-[#282438] p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <select
                    value={q.category}
                    onChange={(e) =>
                      mutateCatalog((prev) => ({
                        ...prev,
                        quizQuestions: prev.quizQuestions.map((x) =>
                          x.id === q.id
                            ? { ...x, category: e.target.value as typeof q.category }
                            : x
                        ),
                      }))
                    }
                    className="h-8 px-2.5 rounded-lg border border-[#E2DAF7] dark:border-[#322952] bg-transparent text-xs"
                  >
                    <option value="Members">Members</option>
                    <option value="Music">Music</option>
                    <option value="History">History</option>
                    <option value="PRIZE Fandom">PRIZE Fandom</option>
                  </select>

                  <div className="flex items-center gap-3 text-xs">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={q.published}
                        onChange={(e) =>
                          mutateCatalog((prev) => ({
                            ...prev,
                            quizQuestions: prev.quizQuestions.map((x) =>
                              x.id === q.id ? { ...x, published: e.target.checked } : x
                            ),
                          }))
                        }
                      />
                      <span>เผยแพร่</span>
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        mutateCatalog((prev) => ({
                          ...prev,
                          quizQuestions: prev.quizQuestions.filter((x) => x.id !== q.id),
                        }))
                      }
                      className="text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <input
                  type="text"
                  value={q.prompt}
                  onChange={(e) =>
                    mutateCatalog((prev) => ({
                      ...prev,
                      quizQuestions: prev.quizQuestions.map((x) =>
                        x.id === q.id ? { ...x, prompt: e.target.value } : x
                      ),
                    }))
                  }
                  className="w-full h-9 px-3 rounded-lg border border-[#E2DAF7] dark:border-[#322952] bg-transparent text-xs font-semibold"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {q.choices.map((c, idx) => (
                    <div key={idx} className="flex items-center gap-1.5">
                      <input
                        type="radio"
                        name={`correct-${q.id}`}
                        checked={q.correctIndex === idx}
                        onChange={() =>
                          mutateCatalog((prev) => ({
                            ...prev,
                            quizQuestions: prev.quizQuestions.map((x) =>
                              x.id === q.id ? { ...x, correctIndex: idx } : x
                            ),
                          }))
                        }
                      />
                      <input
                        type="text"
                        value={c}
                        onChange={(e) =>
                          mutateCatalog((prev) => ({
                            ...prev,
                            quizQuestions: prev.quizQuestions.map((x) =>
                              x.id === q.id
                                ? {
                                    ...x,
                                    choices: x.choices.map((ch, cI) =>
                                      cI === idx ? e.target.value : ch
                                    ),
                                  }
                                : x
                            ),
                          }))
                        }
                        className="flex-1 h-8 px-2.5 rounded-lg border border-[#E2DAF7] dark:border-[#322952] bg-transparent text-xs"
                      />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. PHOTOCARDS CRUD */}
      {tab === 'photocards' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-[#777584]">
              จัดการการ์ดสะสมทั้งหมด ({catalog.photocards.length} ใบ) พร้อมดูตัวอย่างการ์ดทันที
            </p>
            <button
              type="button"
              onClick={() =>
                mutateCatalog((prev) => ({
                  ...prev,
                  photocards: [
                    {
                      id: `pc-${Date.now()}`,
                      code: `NEW-${prev.photocards.length + 1}`,
                      title: 'New Prism Emblem',
                      subtitle: 'Custom Collection · Stylized Motif',
                      category: 'Debut Era',
                      rarity: 'Rare',
                      accentColor: '#6D4AFF',
                      secondaryColor: '#EFEAFF',
                      motif: 'dice-prism',
                      diceNumber: 6,
                      description: 'การ์ดสะสมที่สร้างโดยแอดมิน',
                      isLimited: false,
                      published: true,
                    },
                    ...prev.photocards,
                  ],
                }))
              }
              className="h-9 px-3.5 rounded-lg bg-[#6D4AFF] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>เพิ่ม Photocard ใหม่</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {catalog.photocards.map((c) => (
              <div
                key={c.id}
                className="rounded-2xl bg-white dark:bg-[#14121C] border border-[#E6E3EF] dark:border-[#282438] p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <input
                    type="text"
                    value={c.code}
                    onChange={(e) =>
                      mutateCatalog((prev) => ({
                        ...prev,
                        photocards: prev.photocards.map((x) =>
                          x.id === c.id ? { ...x, code: e.target.value } : x
                        ),
                      }))
                    }
                    className="w-24 h-8 px-2 rounded-lg border border-[#E2DAF7] dark:border-[#322952] bg-transparent text-xs font-mono"
                  />
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setPreviewCard(c)}
                      className="text-[#6D4AFF] font-semibold hover:underline cursor-pointer"
                    >
                      ดูตัวอย่าง
                    </button>
                    <label className="inline-flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={c.published}
                        onChange={(e) =>
                          mutateCatalog((prev) => ({
                            ...prev,
                            photocards: prev.photocards.map((x) =>
                              x.id === c.id ? { ...x, published: e.target.checked } : x
                            ),
                          }))
                        }
                      />
                      <span>เผยแพร่</span>
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        mutateCatalog((prev) => ({
                          ...prev,
                          photocards: prev.photocards.filter((x) => x.id !== c.id),
                        }))
                      }
                      className="text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <input
                  type="text"
                  value={c.title}
                  onChange={(e) =>
                    mutateCatalog((prev) => ({
                      ...prev,
                      photocards: prev.photocards.map((x) =>
                        x.id === c.id ? { ...x, title: e.target.value } : x
                      ),
                    }))
                  }
                  className="w-full h-8 px-2.5 rounded-lg border border-[#E2DAF7] dark:border-[#322952] bg-transparent text-xs font-bold"
                />

                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={c.rarity}
                    onChange={(e) =>
                      mutateCatalog((prev) => ({
                        ...prev,
                        photocards: prev.photocards.map((x) =>
                          x.id === c.id ? { ...x, rarity: e.target.value as PhotocardRarity } : x
                        ),
                      }))
                    }
                    className="h-8 px-2 rounded-lg border border-[#E2DAF7] dark:border-[#322952] bg-transparent text-[11px]"
                  >
                    <option value="Common">Common</option>
                    <option value="Rare">Rare</option>
                    <option value="Super Rare">Super Rare</option>
                    <option value="Limited">Limited</option>
                  </select>

                  <select
                    value={c.category}
                    onChange={(e) =>
                      mutateCatalog((prev) => ({
                        ...prev,
                        photocards: prev.photocards.map((x) =>
                          x.id === c.id
                            ? { ...x, category: e.target.value as PhotocardCategory }
                            : x
                        ),
                      }))
                    }
                    className="h-8 px-2 rounded-lg border border-[#E2DAF7] dark:border-[#322952] bg-transparent text-[11px]"
                  >
                    <option value="Debut Era">Debut Era</option>
                    <option value="Studio Session">Studio Session</option>
                    <option value="Unit Prism">Unit Prism</option>
                    <option value="Limited Festival">Limited Festival</option>
                  </select>

                  <input
                    type="date"
                    value={c.publishAt ? c.publishAt.slice(0, 10) : ''}
                    onChange={(e) =>
                      mutateCatalog((prev) => ({
                        ...prev,
                        photocards: prev.photocards.map((x) =>
                          x.id === c.id ? { ...x, publishAt: e.target.value || undefined } : x
                        ),
                      }))
                    }
                    className="h-8 px-2 rounded-lg border border-[#E2DAF7] dark:border-[#322952] bg-transparent text-[11px]"
                    title="กำหนดวันเปิดเผยแพร่อัตโนมัติ"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. CARD PACKS */}
      {tab === 'packs' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {catalog.cardPacks.map((pack) => (
            <div
              key={pack.id}
              className="rounded-2xl bg-white dark:bg-[#14121C] border border-[#E6E3EF] dark:border-[#282438] p-4 space-y-2.5"
            >
              <input
                type="text"
                value={pack.title}
                onChange={(e) =>
                  mutateCatalog((prev) => ({
                    ...prev,
                    cardPacks: prev.cardPacks.map((p) =>
                      p.id === pack.id ? { ...p, title: e.target.value } : p
                    ),
                  }))
                }
                className="w-full h-8 px-2.5 rounded-lg border border-[#E2DAF7] dark:border-[#322952] bg-transparent text-xs font-bold"
              />
              <div className="grid grid-cols-2 gap-2 text-xs">
                <label className="space-y-1">
                  <span className="text-[10px] text-[#777584]">ราคา (Points)</span>
                  <input
                    type="number"
                    value={pack.costPoints}
                    onChange={(e) =>
                      mutateCatalog((prev) => ({
                        ...prev,
                        cardPacks: prev.cardPacks.map((p) =>
                          p.id === pack.id ? { ...p, costPoints: Number(e.target.value) || 0 } : p
                        ),
                      }))
                    }
                    className="w-full h-8 px-2 rounded-lg border border-[#E2DAF7] dark:border-[#322952] bg-transparent text-xs font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] text-[#777584]">จำนวนการ์ด/ซอง</span>
                  <input
                    type="number"
                    value={pack.cardCount}
                    onChange={(e) =>
                      mutateCatalog((prev) => ({
                        ...prev,
                        cardPacks: prev.cardPacks.map((p) =>
                          p.id === pack.id ? { ...p, cardCount: Number(e.target.value) || 1 } : p
                        ),
                      }))
                    }
                    className="w-full h-8 px-2 rounded-lg border border-[#E2DAF7] dark:border-[#322952] bg-transparent text-xs font-mono"
                  />
                </label>
              </div>
              <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={pack.published}
                  onChange={(e) =>
                    mutateCatalog((prev) => ({
                      ...prev,
                      cardPacks: prev.cardPacks.map((p) =>
                        p.id === pack.id ? { ...p, published: e.target.checked } : p
                      ),
                    }))
                  }
                />
                <span>เปิดจำหน่ายใน DICE COLLECTION</span>
              </label>
            </div>
          ))}
        </div>
      )}

      {/* 6. MISSIONS */}
      {tab === 'missions' && (
        <div className="space-y-3">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() =>
                mutateCatalog((prev) => ({
                  ...prev,
                  missions: [
                    {
                      id: `mis-${Date.now()}`,
                      title: 'ภารกิจใหม่',
                      description: 'รายละเอียดภารกิจสำหรับผู้เล่น',
                      type: 'daily',
                      triggerKey: 'play_any_arcade',
                      requirement: 1,
                      rewardXp: 50,
                      rewardPoints: 75,
                      published: true,
                    },
                    ...prev.missions,
                  ],
                }))
              }
              className="h-9 px-3.5 rounded-lg bg-[#6D4AFF] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>เพิ่มภารกิจ</span>
            </button>
          </div>
          {catalog.missions.map((m) => (
            <div
              key={m.id}
              className="rounded-2xl bg-white dark:bg-[#14121C] border border-[#E6E3EF] dark:border-[#282438] p-4 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <input
                  type="text"
                  value={m.title}
                  onChange={(e) =>
                    mutateCatalog((prev) => ({
                      ...prev,
                      missions: prev.missions.map((x) =>
                        x.id === m.id ? { ...x, title: e.target.value } : x
                      ),
                    }))
                  }
                  className="flex-1 min-w-[200px] h-8 px-2.5 rounded-lg border border-[#E2DAF7] dark:border-[#322952] bg-transparent text-xs font-bold"
                />
                <div className="flex items-center gap-2 text-xs">
                  <select
                    value={m.type}
                    onChange={(e) =>
                      mutateCatalog((prev) => ({
                        ...prev,
                        missions: prev.missions.map((x) =>
                          x.id === m.id ? { ...x, type: e.target.value as MissionType } : x
                        ),
                      }))
                    }
                    className="h-8 px-2 rounded-lg border border-[#E2DAF7] dark:border-[#322952] bg-transparent text-[11px]"
                  >
                    <option value="daily">daily</option>
                    <option value="collection">collection</option>
                    <option value="exploration">exploration</option>
                    <option value="mini-game">mini-game</option>
                    <option value="achievement">achievement</option>
                    <option value="event">event</option>
                  </select>
                  <select
                    value={m.triggerKey}
                    onChange={(e) =>
                      mutateCatalog((prev) => ({
                        ...prev,
                        missions: prev.missions.map((x) =>
                          x.id === m.id
                            ? { ...x, triggerKey: e.target.value as MissionTriggerKey }
                            : x
                        ),
                      }))
                    }
                    className="h-8 px-2 rounded-lg border border-[#E2DAF7] dark:border-[#322952] bg-transparent text-[11px]"
                  >
                    <option value="plaza_interact">plaza_interact</option>
                    <option value="pack_open">pack_open</option>
                    <option value="collect_unique_cards">collect_unique_cards</option>
                    <option value="room_place_furniture">room_place_furniture</option>
                    <option value="play_any_arcade">play_any_arcade</option>
                    <option value="play_memory">play_memory</option>
                    <option value="play_quiz">play_quiz</option>
                    <option value="play_puzzle">play_puzzle</option>
                    <option value="play_roll_dice">play_roll_dice</option>
                    <option value="play_rhythm">play_rhythm</option>
                    <option value="adventure_treasure">adventure_treasure</option>
                    <option value="cafe_serve">cafe_serve</option>
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      mutateCatalog((prev) => ({
                        ...prev,
                        missions: prev.missions.filter((x) => x.id !== m.id),
                      }))
                    }
                    className="text-rose-500 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs">
                <input
                  type="number"
                  value={m.requirement}
                  onChange={(e) =>
                    mutateCatalog((prev) => ({
                      ...prev,
                      missions: prev.missions.map((x) =>
                        x.id === m.id ? { ...x, requirement: Number(e.target.value) || 1 } : x
                      ),
                    }))
                  }
                  placeholder="Target"
                  className="h-8 px-2 rounded-lg border border-[#E2DAF7] dark:border-[#322952] bg-transparent font-mono"
                />
                <input
                  type="number"
                  value={m.rewardXp}
                  onChange={(e) =>
                    mutateCatalog((prev) => ({
                      ...prev,
                      missions: prev.missions.map((x) =>
                        x.id === m.id ? { ...x, rewardXp: Number(e.target.value) || 0 } : x
                      ),
                    }))
                  }
                  placeholder="XP"
                  className="h-8 px-2 rounded-lg border border-[#E2DAF7] dark:border-[#322952] bg-transparent font-mono"
                />
                <input
                  type="number"
                  value={m.rewardPoints}
                  onChange={(e) =>
                    mutateCatalog((prev) => ({
                      ...prev,
                      missions: prev.missions.map((x) =>
                        x.id === m.id ? { ...x, rewardPoints: Number(e.target.value) || 0 } : x
                      ),
                    }))
                  }
                  placeholder="Points"
                  className="h-8 px-2 rounded-lg border border-[#E2DAF7] dark:border-[#322952] bg-transparent font-mono"
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 7. ACHIEVEMENTS */}
      {tab === 'achievements' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {catalog.achievements.map((a) => (
            <div
              key={a.id}
              className="rounded-2xl bg-white dark:bg-[#14121C] border border-[#E6E3EF] dark:border-[#282438] p-4 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  value={a.title}
                  onChange={(e) =>
                    mutateCatalog((prev) => ({
                      ...prev,
                      achievements: prev.achievements.map((x) =>
                        x.id === a.id ? { ...x, title: e.target.value } : x
                      ),
                    }))
                  }
                  className="flex-1 h-8 px-2.5 rounded-lg border border-[#E2DAF7] dark:border-[#322952] bg-transparent text-xs font-bold"
                />
                <label className="inline-flex items-center gap-1 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={a.published}
                    onChange={(e) =>
                      mutateCatalog((prev) => ({
                        ...prev,
                        achievements: prev.achievements.map((x) =>
                          x.id === a.id ? { ...x, published: e.target.checked } : x
                        ),
                      }))
                    }
                  />
                  <span>เปิด</span>
                </label>
              </div>
              <input
                type="text"
                value={a.description}
                onChange={(e) =>
                  mutateCatalog((prev) => ({
                    ...prev,
                    achievements: prev.achievements.map((x) =>
                      x.id === a.id ? { ...x, description: e.target.value } : x
                    ),
                  }))
                }
                className="w-full h-8 px-2.5 rounded-lg border border-[#E2DAF7] dark:border-[#322952] bg-transparent text-xs"
              />
            </div>
          ))}
        </div>
      )}

      {/* 8. FURNITURE */}
      {tab === 'furniture' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {catalog.furniture.map((f) => (
            <div
              key={f.id}
              className="rounded-2xl bg-white dark:bg-[#14121C] border border-[#E6E3EF] dark:border-[#282438] p-4 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  value={f.title}
                  onChange={(e) =>
                    mutateCatalog((prev) => ({
                      ...prev,
                      furniture: prev.furniture.map((x) =>
                        x.id === f.id ? { ...x, title: e.target.value } : x
                      ),
                    }))
                  }
                  className="flex-1 h-8 px-2.5 rounded-lg border border-[#E2DAF7] dark:border-[#322952] bg-transparent text-xs font-bold"
                />
                <input
                  type="number"
                  value={f.costPoints}
                  onChange={(e) =>
                    mutateCatalog((prev) => ({
                      ...prev,
                      furniture: prev.furniture.map((x) =>
                        x.id === f.id ? { ...x, costPoints: Number(e.target.value) || 0 } : x
                      ),
                    }))
                  }
                  className="w-20 h-8 px-2 rounded-lg border border-[#E2DAF7] dark:border-[#322952] bg-transparent text-xs font-mono"
                />
              </div>
              <p className="text-[11px] text-[#777584]">
                Model: {f.modelType} · Category: {f.category}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* 9. EVENTS */}
      {tab === 'events' && (
        <div className="space-y-3">
          {catalog.events.map((evt) => (
            <div
              key={evt.id}
              className="rounded-2xl bg-white dark:bg-[#14121C] border border-[#E6E3EF] dark:border-[#282438] p-4 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <input
                  type="text"
                  value={evt.title}
                  onChange={(e) =>
                    mutateCatalog((prev) => ({
                      ...prev,
                      events: prev.events.map((x) =>
                        x.id === evt.id ? { ...x, title: e.target.value } : x
                      ),
                    }))
                  }
                  className="flex-1 h-8 px-2.5 rounded-lg border border-[#E2DAF7] dark:border-[#322952] bg-transparent text-xs font-bold"
                />
                <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={evt.published}
                    onChange={(e) =>
                      mutateCatalog((prev) => ({
                        ...prev,
                        events: prev.events.map((x) =>
                          x.id === evt.id ? { ...x, published: e.target.checked } : x
                        ),
                      }))
                    }
                  />
                  <span>เผยแพร่กิจกรรม</span>
                </label>
              </div>
              <textarea
                rows={2}
                value={evt.description}
                onChange={(e) =>
                  mutateCatalog((prev) => ({
                    ...prev,
                    events: prev.events.map((x) =>
                      x.id === evt.id ? { ...x, description: e.target.value } : x
                    ),
                  }))
                }
                className="w-full p-2.5 rounded-lg border border-[#E2DAF7] dark:border-[#322952] bg-transparent text-xs"
              />
            </div>
          ))}
        </div>
      )}

      {/* 10. ADVENTURE & CAFE */}
      {tab === 'world' && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-white dark:bg-[#14121C] border border-[#E6E3EF] dark:border-[#282438] p-5 space-y-3">
            <h3 className="text-sm font-bold">Adventure Maps ({catalog.adventureMaps.length} ด่าน)</h3>
            {catalog.adventureMaps.map((m) => (
              <div
                key={m.id}
                className="rounded-xl border border-[#ECE8F7] dark:border-[#282438] p-3 grid grid-cols-1 sm:grid-cols-3 gap-2 items-center"
              >
                <input
                  type="text"
                  value={m.title}
                  onChange={(e) =>
                    mutateCatalog((prev) => ({
                      ...prev,
                      adventureMaps: prev.adventureMaps.map((x) =>
                        x.id === m.id ? { ...x, title: e.target.value } : x
                      ),
                    }))
                  }
                  className="h-8 px-2.5 rounded-lg border border-[#E2DAF7] dark:border-[#322952] bg-transparent text-xs font-bold"
                />
                <input
                  type="number"
                  value={m.unlockLevel}
                  onChange={(e) =>
                    mutateCatalog((prev) => ({
                      ...prev,
                      adventureMaps: prev.adventureMaps.map((x) =>
                        x.id === m.id ? { ...x, unlockLevel: Number(e.target.value) || 1 } : x
                      ),
                    }))
                  }
                  className="h-8 px-2.5 rounded-lg border border-[#E2DAF7] dark:border-[#322952] bg-transparent text-xs font-mono"
                />
                <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={m.published}
                    onChange={(e) =>
                      mutateCatalog((prev) => ({
                        ...prev,
                        adventureMaps: prev.adventureMaps.map((x) =>
                          x.id === m.id ? { ...x, published: e.target.checked } : x
                        ),
                      }))
                    }
                  />
                  <span>เปิดให้เข้าสำรวจ</span>
                </label>
              </div>
            ))}
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#14121C] border border-[#E6E3EF] dark:border-[#282438] p-5 space-y-3">
            <h3 className="text-sm font-bold">DICE CAFE Menu ({catalog.cafeMenuDefaults.length} เมนู)</h3>
            {catalog.cafeMenuDefaults.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-[#ECE8F7] dark:border-[#282438] p-3 grid grid-cols-3 gap-2"
              >
                <input
                  type="text"
                  value={item.name}
                  onChange={(e) =>
                    mutateCatalog((prev) => ({
                      ...prev,
                      cafeMenuDefaults: prev.cafeMenuDefaults.map((x) =>
                        x.id === item.id ? { ...x, name: e.target.value } : x
                      ),
                    }))
                  }
                  className="h-8 px-2.5 rounded-lg border border-[#E2DAF7] dark:border-[#322952] bg-transparent text-xs font-semibold"
                />
                <input
                  type="number"
                  value={item.rewardXp}
                  onChange={(e) =>
                    mutateCatalog((prev) => ({
                      ...prev,
                      cafeMenuDefaults: prev.cafeMenuDefaults.map((x) =>
                        x.id === item.id ? { ...x, rewardXp: Number(e.target.value) || 0 } : x
                      ),
                    }))
                  }
                  className="h-8 px-2.5 rounded-lg border border-[#E2DAF7] dark:border-[#322952] bg-transparent text-xs font-mono"
                />
                <input
                  type="number"
                  value={item.rewardPoints}
                  onChange={(e) =>
                    mutateCatalog((prev) => ({
                      ...prev,
                      cafeMenuDefaults: prev.cafeMenuDefaults.map((x) =>
                        x.id === item.id
                          ? { ...x, rewardPoints: Number(e.target.value) || 0 }
                          : x
                      ),
                    }))
                  }
                  className="h-8 px-2.5 rounded-lg border border-[#E2DAF7] dark:border-[#322952] bg-transparent text-xs font-mono"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 11. GAME SETTINGS */}
      {tab === 'settings' && (
        <div className="rounded-2xl bg-white dark:bg-[#14121C] border border-[#E6E3EF] dark:border-[#282438] p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <label className="space-y-1">
              <span className="font-semibold">ชื่อเกม</span>
              <input
                type="text"
                value={catalog.settings.gameName}
                onChange={(e) =>
                  mutateCatalog((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, gameName: e.target.value },
                  }))
                }
                className="w-full h-9 px-3 rounded-lg border border-[#E2DAF7] dark:border-[#322952] bg-transparent"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">คำโปรย (Tagline)</span>
              <input
                type="text"
                value={catalog.settings.tagline}
                onChange={(e) =>
                  mutateCatalog((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, tagline: e.target.value },
                  }))
                }
                className="w-full h-9 px-3 rounded-lg border border-[#E2DAF7] dark:border-[#322952] bg-transparent"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">โบนัสเข้าเล่นรายวัน (Points)</span>
              <input
                type="number"
                value={catalog.settings.dailyLoginBonusPoints}
                onChange={(e) =>
                  mutateCatalog((prev) => ({
                    ...prev,
                    settings: {
                      ...prev.settings,
                      dailyLoginBonusPoints: Number(e.target.value) || 0,
                    },
                  }))
                }
                className="w-full h-9 px-3 rounded-lg border border-[#E2DAF7] dark:border-[#322952] bg-transparent font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">ตัวคูณรางวัล Arcade (Multiplier)</span>
              <input
                type="number"
                step={0.1}
                value={catalog.settings.arcadeRewardMultiplier}
                onChange={(e) =>
                  mutateCatalog((prev) => ({
                    ...prev,
                    settings: {
                      ...prev.settings,
                      arcadeRewardMultiplier: Number(e.target.value) || 1,
                    },
                  }))
                }
                className="w-full h-9 px-3 rounded-lg border border-[#E2DAF7] dark:border-[#322952] bg-transparent font-mono"
              />
            </label>
          </div>
          <label className="block space-y-1 text-xs">
            <span className="font-semibold">แบนเนอร์ประกาศด้านบนหน้าเกม (เว้นว่างหากไม่มี)</span>
            <input
              type="text"
              value={catalog.settings.maintenanceBanner}
              onChange={(e) =>
                mutateCatalog((prev) => ({
                  ...prev,
                  settings: { ...prev.settings, maintenanceBanner: e.target.value },
                }))
              }
              className="w-full h-9 px-3 rounded-lg border border-[#E2DAF7] dark:border-[#322952] bg-transparent"
            />
          </label>
        </div>
      )}

      {/* 12. ASSET REGISTRY */}
      {tab === 'assets' && (
        <div className="rounded-2xl bg-white dark:bg-[#14121C] border border-[#E6E3EF] dark:border-[#282438] p-5 space-y-3">
          <h3 className="text-sm font-bold">Procedural & Stylized Asset Registry</h3>
          <div className="space-y-2">
            {catalog.settings.assetRegistry.map((a) => (
              <div
                key={a.id}
                className="rounded-xl border border-[#ECE8F7] dark:border-[#282438] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
              >
                <div>
                  <p className="font-bold">{a.label}</p>
                  <p className="text-[11px] text-[#777584]">
                    {a.assetType} · Zone: {a.zone}
                  </p>
                </div>
                <span className="px-2.5 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold">
                  {a.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Card Preview Modal */}
      {previewCard && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-xs rounded-2xl bg-white dark:bg-[#171426] p-4 space-y-3 shadow-2xl">
            <PhotocardArtwork card={previewCard} size="lg" />
            <button
              type="button"
              onClick={() => setPreviewCard(null)}
              className="w-full h-9 rounded-lg bg-[#6D4AFF] text-white text-xs font-bold cursor-pointer"
            >
              ปิดตัวอย่าง
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
