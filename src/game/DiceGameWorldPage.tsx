import { lazy, Suspense, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Backpack,
  Coffee,
  Compass,
  Dices,
  Gamepad2,
  Home,
  Layers,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Settings,
  Sparkles,
  Sun,
  Target,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useGameStore, xpNeededForLevel } from './store/useGameStore';
import type { GameZoneId } from './types/gameWorld';

const DicePlazaZone = lazy(() =>
  import('./zones/DicePlazaZone').then((m) => ({ default: m.DicePlazaZone }))
);
const MyFanSpaceZone = lazy(() =>
  import('./zones/MyFanSpaceZone').then((m) => ({ default: m.MyFanSpaceZone }))
);
const DiceAdventureZone = lazy(() =>
  import('./zones/DiceAdventureZone').then((m) => ({ default: m.DiceAdventureZone }))
);
const DiceCafeZone = lazy(() =>
  import('./zones/DiceCafeZone').then((m) => ({ default: m.DiceCafeZone }))
);
const DiceCollectionView = lazy(() =>
  import('./views/DiceCollectionView').then((m) => ({ default: m.DiceCollectionView }))
);
const DiceArcadeView = lazy(() =>
  import('./views/DiceArcadeView').then((m) => ({ default: m.DiceArcadeView }))
);
const MissionsAndAchievementsView = lazy(() =>
  import('./views/MissionsAndAchievementsView').then((m) => ({
    default: m.MissionsAndAchievementsView,
  }))
);
const InventoryAndProfileView = lazy(() =>
  import('./views/InventoryAndProfileView').then((m) => ({
    default: m.InventoryAndProfileView,
  }))
);

interface DiceGameWorldPageProps {
  isDark: boolean;
  onToggleTheme: () => void;
  onNavigateHome: () => void;
}

const ZONES: Array<{
  id: GameZoneId;
  label: string;
  shortDesc: string;
  icon: typeof Compass;
}> = [
  { id: 'plaza', label: 'DICE PLAZA', shortDesc: 'Central Hub', icon: Compass },
  { id: 'fan-space', label: 'MY FAN SPACE', shortDesc: '3D Room', icon: Home },
  { id: 'collection', label: 'DICE COLLECTION', shortDesc: 'Photocards', icon: Layers },
  { id: 'arcade', label: 'DICE ARCADE', shortDesc: '5 Mini-Games', icon: Gamepad2 },
  { id: 'adventure', label: 'DICE ADVENTURE', shortDesc: 'Treasure Hunt', icon: Sparkles },
  { id: 'cafe', label: 'DICE CAFE', shortDesc: 'Cozy Bistro', icon: Coffee },
];

export function DiceGameWorldPage({
  isDark,
  onToggleTheme,
  onNavigateHome,
}: DiceGameWorldPageProps) {
  const hydrated = useGameStore((s) => s.hydrated);
  const catalog = useGameStore((s) => s.catalog);
  const save = useGameStore((s) => s.save);
  const activeZone = useGameStore((s) => s.activeZone);
  const activeSubView = useGameStore((s) => s.activeSubView);
  const toasts = useGameStore((s) => s.toasts);
  const initGameWorld = useGameStore((s) => s.initGameWorld);
  const setActiveZone = useGameStore((s) => s.setActiveZone);
  const setActiveSubView = useGameStore((s) => s.setActiveSubView);
  const enterWorldAsGuest = useGameStore((s) => s.enterWorldAsGuest);
  const completeTutorial = useGameStore((s) => s.completeTutorial);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const dismissToast = useGameStore((s) => s.dismissToast);

  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [pauseOpen, setPauseOpen] = useState(false);
  const [guestNameDraft, setGuestNameDraft] = useState('');
  const [tourStep, setTourStep] = useState<number | null>(null);

  useEffect(() => {
    void initGameWorld();
  }, [initGameWorld]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPauseOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  if (!hydrated) {
    return (
      <div className="min-h-screen bg-[#F7F4FF] dark:bg-[#0D0C14] flex flex-col items-center justify-center p-6 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-[#6D4AFF] text-white flex items-center justify-center shadow-lg">
          <Dices className="w-7 h-7 animate-pulse" />
        </div>
        <div className="space-y-1">
          <h1 className="text-xl font-bold text-[#22212A] dark:text-white">DICE GAME WORLD</h1>
          <p className="text-xs text-[#777584] dark:text-[#A19DB2]">
            กำลังจัดเตรียมโลก 3 มิติและข้อมูลสะสมของคุณ...
          </p>
        </div>
      </div>
    );
  }

  // Welcome flow on first visit (immediate Guest play, no mandatory registration)
  if (!save.hasEnteredBefore) {
    return (
      <div className="min-h-screen bg-[#F8F5FF] dark:bg-[#0E0C16] flex items-center justify-center p-4">
        <div className="w-full max-w-xl rounded-3xl bg-white dark:bg-[#161322] border border-[#E2DAF8] dark:border-[#2F274D] p-6 sm:p-8 shadow-xl space-y-6">
          <div className="flex items-center justify-between">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#6D4AFF] dark:text-[#B9A7FF]">
              <Dices className="w-4 h-4" />
              <span>PRIZE FOR DICE · INTERACTIVE WORLD</span>
            </div>
            <button
              type="button"
              onClick={onNavigateHome}
              className="text-xs font-semibold text-[#777584] hover:text-[#22212A] dark:hover:text-white inline-flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>กลับเว็บหลัก</span>
            </button>
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#22212A] dark:text-white">
              {catalog.settings.gameName}
            </h1>
            <p className="text-sm font-medium text-[#6D4AFF] dark:text-[#B9A7FF]">
              {catalog.settings.tagline}
            </p>
            <p className="text-xs sm:text-sm text-[#6B6580] dark:text-[#A9A2C2] leading-relaxed">
              {catalog.settings.welcomeNotice}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
            {[
              'DICE PLAZA 3 มิติ',
              'MY FAN SPACE แต่งห้อง',
              'Photocard Album',
              '5 Playable Mini-Games',
              'DICE ADVENTURE',
              'DICE CAFE จำลอง',
            ].map((feat) => (
              <div
                key={feat}
                className="rounded-xl bg-[#FAF8FF] dark:bg-[#1F1A33] border border-[#ECE7FA] dark:border-[#30284D] px-3 py-2 font-semibold text-[#3C2F72] dark:text-[#E2DAFF]"
              >
                {feat}
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-[#5E5678] dark:text-[#C5BFDD]">
              ตั้งชื่อตัวละครของคุณ (แก้ไขภายหลังได้ตลอดเวลา)
            </label>
            <input
              type="text"
              value={guestNameDraft}
              onChange={(e) => setGuestNameDraft(e.target.value)}
              placeholder={save.nickname}
              maxLength={28}
              className="w-full h-11 px-3.5 rounded-xl border border-[#DFD6FF] dark:border-[#342C54] bg-[#FCFAFF] dark:bg-[#120F1C] text-sm"
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={() => {
                enterWorldAsGuest(guestNameDraft || save.nickname);
                if (!save.tutorialCompleted) setTourStep(0);
              }}
              className="flex-1 h-11 rounded-xl bg-[#6D4AFF] hover:bg-[#5B39EE] text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-md cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>เข้าสู่ DICE GAME WORLD ทันที (Guest)</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const nextLevelXp = xpNeededForLevel(save.level, catalog.settings.xpPerLevelBase);
  const xpPct = Math.min(100, Math.round((save.xp / nextLevelXp) * 100));
  const activeZoneMeta = ZONES.find((z) => z.id === activeZone) || ZONES[0];

  const publishedDaily = catalog.missions.filter((m) => m.published && m.type === 'daily');
  const publishedEvents = catalog.events.filter((e) => e.published);
  const unlockedAchList = catalog.achievements.filter((a) => save.achievementStates[a.id]?.unlocked);

  return (
    <div className="min-h-screen bg-[#F7F5FC] dark:bg-[#0D0C14] text-[#22212A] dark:text-[#F4F3F8] flex flex-col">
      {catalog.settings.maintenanceBanner.trim() && (
        <div className="bg-[#6D4AFF] text-white text-xs font-medium text-center py-1.5 px-4">
          {catalog.settings.maintenanceBanner}
        </div>
      )}

      {/* Top HUD Bar */}
      <header className="sticky top-0 z-30 h-16 bg-white/95 dark:bg-[#141120]/95 border-b border-[#E6E0F6] dark:border-[#28223E] px-3 sm:px-5 flex items-center justify-between gap-3">
        {/* Left: Brand & Player summary */}
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onNavigateHome}
            className="h-9 px-2.5 rounded-xl border border-[#E6E0F6] dark:border-[#2C2645] text-xs font-semibold text-[#5E5678] dark:text-[#CEC8E6] hover:border-[#6D4AFF] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            title="กลับหน้าหลัก PRIZE FOR DICE"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">PRIZE Site</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubView('profile')}
            className="flex items-center gap-2.5 rounded-xl bg-[#FAF8FF] dark:bg-[#1D192D] border border-[#E8E2FA] dark:border-[#30284D] px-2.5 py-1.5 cursor-pointer min-w-0"
          >
            <span
              className="w-7 h-7 rounded-lg flex items-center justify-center text-white text-[11px] font-bold shrink-0"
              style={{ backgroundColor: save.avatarColor }}
            >
              {save.nickname.slice(0, 2).toUpperCase()}
            </span>
            <div className="text-left min-w-0 hidden sm:block">
              <div className="flex items-center gap-1.5 text-xs font-bold leading-none">
                <span className="truncate max-w-[110px]">{save.nickname}</span>
                <span className="text-[#6D4AFF] dark:text-[#B9A7FF] font-mono tabular-nums">
                  Lv.{save.level}
                </span>
              </div>
              <div className="mt-1 w-24 h-1.5 rounded-full bg-[#EAE3FF] dark:bg-[#2C244A] overflow-hidden">
                <div className="h-full bg-[#6D4AFF]" style={{ width: `${xpPct}%` }} />
              </div>
            </div>
          </button>

          <div className="h-9 px-3 rounded-xl bg-[#F3EEFF] dark:bg-[#241D3E] text-[#4930A8] dark:text-[#DFD5FF] inline-flex items-center gap-1.5 text-xs font-mono font-bold tabular-nums shrink-0">
            <Dices className="w-3.5 h-3.5 text-[#6D4AFF] dark:text-[#B9A7FF]" />
            <span>{save.dicePoints}</span>
            <span className="hidden md:inline font-sans text-[11px] font-semibold">Pts</span>
          </div>
        </div>

        {/* Center: Zone Title */}
        <div className="hidden md:flex flex-col items-center text-center">
          <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#6D4AFF] dark:text-[#B9A7FF]">
            {catalog.settings.gameName}
          </span>
          <span className="text-sm font-bold leading-tight">
            {activeSubView === 'zone' ? activeZoneMeta.label : activeSubView.toUpperCase()}
          </span>
        </div>

        {/* Right: Audio, Theme, Settings, Panel Toggles */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => updateSettings({ soundEnabled: !save.settings.soundEnabled })}
            className="w-9 h-9 rounded-xl border border-[#E6E0F6] dark:border-[#2C2645] flex items-center justify-center text-[#5E5678] dark:text-[#CEC8E6] cursor-pointer"
            aria-label="Toggle sound"
          >
            {save.settings.soundEnabled ? (
              <Volume2 className="w-4 h-4 text-[#6D4AFF]" />
            ) : (
              <VolumeX className="w-4 h-4" />
            )}
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            className="w-9 h-9 rounded-xl border border-[#E6E0F6] dark:border-[#2C2645] flex items-center justify-center text-[#5E5678] dark:text-[#CEC8E6] cursor-pointer"
            aria-label="Toggle theme"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setActiveSubView('settings')}
            className="w-9 h-9 rounded-xl border border-[#E6E0F6] dark:border-[#2C2645] flex items-center justify-center text-[#5E5678] dark:text-[#CEC8E6] cursor-pointer"
            aria-label="Settings"
          >
            <Settings className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setRightOpen((v) => !v)}
            className="hidden xl:flex w-9 h-9 rounded-xl border border-[#E6E0F6] dark:border-[#2C2645] items-center justify-center text-[#5E5678] dark:text-[#CEC8E6] cursor-pointer"
            aria-label="Toggle quick mission panel"
          >
            {rightOpen ? (
              <PanelRightClose className="w-4 h-4" />
            ) : (
              <PanelRightOpen className="w-4 h-4" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="lg:hidden w-9 h-9 rounded-xl bg-[#6D4AFF] text-white flex items-center justify-center cursor-pointer"
            aria-label="Open zone navigation"
          >
            <Menu className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main 3-Column Game Shell */}
      <div className="flex-1 flex gap-4 p-3 sm:p-4 pb-20 lg:pb-4 max-w-[1680px] w-full mx-auto">
        {/* Left Collapsible Zone Rail */}
        <aside
          className={`hidden lg:flex flex-col shrink-0 bg-white dark:bg-[#151221] border border-[#E6E0F6] dark:border-[#28223E] rounded-2xl p-2.5 transition-all ${
            leftOpen ? 'w-56' : 'w-16'
          }`}
        >
          <div className="flex items-center justify-between px-1.5 pb-2 mb-2 border-b border-[#EFEAF9] dark:border-[#251F3A]">
            {leftOpen && (
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#7C7594]">
                Game Zones
              </span>
            )}
            <button
              type="button"
              onClick={() => setLeftOpen((v) => !v)}
              className="w-8 h-8 rounded-lg hover:bg-[#F3EEFF] dark:hover:bg-[#231D3D] flex items-center justify-center text-[#6D4AFF] cursor-pointer mx-auto"
              aria-label="Collapse zone navigation"
            >
              {leftOpen ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
            </button>
          </div>

          <nav className="space-y-1 flex-1">
            {ZONES.map((z) => {
              const Icon = z.icon;
              const active = activeSubView === 'zone' && activeZone === z.id;
              return (
                <button
                  key={z.id}
                  type="button"
                  onClick={() => setActiveZone(z.id)}
                  className={`w-full rounded-xl px-2.5 py-2.5 flex items-center gap-3 text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#6D4AFF] text-white shadow-sm'
                      : 'text-[#4C4563] dark:text-[#CEC8E6] hover:bg-[#F5F1FF] dark:hover:bg-[#221C3A]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {leftOpen && (
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate leading-tight">{z.label}</p>
                      <p
                        className={`text-[10px] truncate ${
                          active ? 'text-white/80' : 'text-[#877FA1]'
                        }`}
                      >
                        {z.shortDesc}
                      </p>
                    </div>
                  )}
                </button>
              );
            })}
          </nav>

          {leftOpen && (
            <div className="pt-2 mt-2 border-t border-[#EFEAF9] dark:border-[#251F3A] space-y-1">
              {[
                { id: 'inventory' as const, label: 'Inventory', icon: Backpack },
                { id: 'missions' as const, label: 'Missions', icon: Target },
                { id: 'achievements' as const, label: 'Achievements', icon: Award },
                { id: 'profile' as const, label: 'Profile & Save', icon: User },
              ].map((item) => {
                const Icon = item.icon;
                const active = activeSubView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveSubView(item.id)}
                    className={`w-full rounded-xl px-2.5 py-2 flex items-center gap-2.5 text-xs font-semibold cursor-pointer ${
                      active
                        ? 'bg-[#F1ECFF] dark:bg-[#292149] text-[#6D4AFF] dark:text-white'
                        : 'text-[#625B7A] dark:text-[#B4AED0] hover:bg-[#F7F4FF] dark:hover:bg-[#1E1933]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        {/* Central Dynamic Viewport */}
        <main className="flex-1 min-w-0 flex flex-col">
          <Suspense
            fallback={
              <div className="flex-1 rounded-2xl bg-white dark:bg-[#151221] border border-[#E6E0F6] dark:border-[#28223E] flex items-center justify-center text-xs text-[#777584]">
                กำลังโหลดโซนเกม...
              </div>
            }
          >
            {activeSubView === 'zone' && activeZone === 'plaza' && <DicePlazaZone />}
            {activeSubView === 'zone' && activeZone === 'fan-space' && <MyFanSpaceZone />}
            {activeSubView === 'zone' && activeZone === 'collection' && <DiceCollectionView />}
            {activeSubView === 'zone' && activeZone === 'arcade' && <DiceArcadeView />}
            {activeSubView === 'zone' && activeZone === 'adventure' && <DiceAdventureZone />}
            {activeSubView === 'zone' && activeZone === 'cafe' && <DiceCafeZone />}

            {activeSubView === 'missions' && (
              <MissionsAndAchievementsView initialSection="missions" />
            )}
            {activeSubView === 'achievements' && (
              <MissionsAndAchievementsView initialSection="achievements" />
            )}
            {(activeSubView === 'inventory' ||
              activeSubView === 'profile' ||
              activeSubView === 'settings') && <InventoryAndProfileView mode={activeSubView} />}
          </Suspense>
        </main>

        {/* Right Collapsible Quick Panel */}
        {rightOpen && (
          <aside className="hidden xl:flex flex-col w-72 shrink-0 bg-white dark:bg-[#151221] border border-[#E6E0F6] dark:border-[#28223E] rounded-2xl p-4 gap-4 max-h-[calc(100vh-6rem)] overflow-y-auto">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-[#6D4AFF] dark:text-[#B9A7FF]">
                  Daily Missions
                </p>
                <button
                  type="button"
                  onClick={() => setActiveSubView('missions')}
                  className="text-[11px] font-semibold text-[#6D4AFF] hover:underline cursor-pointer"
                >
                  ทั้งหมด
                </button>
              </div>
              {publishedDaily.slice(0, 3).map((m) => {
                const st = save.missionStates[m.id] || { progress: 0, completed: false, claimed: false };
                return (
                  <div
                    key={m.id}
                    className="rounded-xl bg-[#FAF8FF] dark:bg-[#1E1A30] border border-[#ECE7FA] dark:border-[#2E2748] p-2.5 text-xs space-y-1"
                  >
                    <p className="font-bold truncate">{m.title}</p>
                    <p className="text-[10px] font-mono text-[#7C7594] tabular-nums">
                      {Math.min(st.progress, m.requirement)}/{m.requirement} · +{m.rewardPoints} Pts
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="space-y-2 pt-2 border-t border-[#EFEAF9] dark:border-[#251F3A]">
              <p className="text-xs font-bold uppercase tracking-wider text-pink-600 dark:text-pink-300">
                Active Events
              </p>
              {publishedEvents.slice(0, 2).map((e) => (
                <button
                  key={e.id}
                  type="button"
                  onClick={() => setActiveZone(e.zoneTarget)}
                  className="w-full text-left rounded-xl bg-[#FFF6FA] dark:bg-[#23192B] border border-pink-200/70 dark:border-pink-900/50 p-2.5 text-xs space-y-0.5 cursor-pointer"
                >
                  <p className="font-bold truncate">{e.title}</p>
                  <p className="text-[10px] text-pink-600 dark:text-pink-300">{e.bonusLabel}</p>
                </button>
              ))}
            </div>

            <div className="space-y-2 pt-2 border-t border-[#EFEAF9] dark:border-[#251F3A]">
              <p className="text-xs font-bold uppercase tracking-wider text-sky-600 dark:text-sky-300">
                Recent Achievements ({unlockedAchList.length})
              </p>
              {unlockedAchList.length === 0 ? (
                <p className="text-[11px] text-[#7C7594]">ยังไม่มี Achievement ที่ปลดล็อก</p>
              ) : (
                unlockedAchList.slice(0, 3).map((a) => (
                  <div
                    key={a.id}
                    className="rounded-xl bg-[#F2FAFF] dark:bg-[#172230] border border-sky-200/70 dark:border-sky-900/50 p-2.5 text-xs"
                  >
                    <p className="font-bold">{a.title}</p>
                  </div>
                ))
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Bottom Mobile / Compact Quick Bar */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-16 bg-white/95 dark:bg-[#141120]/95 border-t border-[#E6E0F6] dark:border-[#28223E] grid grid-cols-5 px-2">
        {[
          { label: 'Home', active: activeSubView === 'zone' && activeZone === 'plaza', onClick: () => setActiveZone('plaza'), icon: Compass },
          { label: 'Cards', active: activeSubView === 'zone' && activeZone === 'collection', onClick: () => setActiveZone('collection'), icon: Layers },
          { label: 'Bag', active: activeSubView === 'inventory', onClick: () => setActiveSubView('inventory'), icon: Backpack },
          { label: 'Missions', active: activeSubView === 'missions', onClick: () => setActiveSubView('missions'), icon: Target },
          { label: 'Profile', active: activeSubView === 'profile', onClick: () => setActiveSubView('profile'), icon: User },
        ].map((btn) => {
          const Icon = btn.icon;
          return (
            <button
              key={btn.label}
              type="button"
              onClick={btn.onClick}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
                btn.active ? 'text-[#6D4AFF] dark:text-[#B9A7FF]' : 'text-[#777584] dark:text-[#A19DB2]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{btn.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Mobile Zone Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 lg:hidden flex">
          <div className="w-72 bg-white dark:bg-[#151221] h-full p-4 space-y-4 overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#EFEAF9] dark:border-[#28223E]">
              <span className="text-sm font-bold text-[#6D4AFF]">DICE GAME WORLD</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1.5">
              {ZONES.map((z) => {
                const Icon = z.icon;
                return (
                  <button
                    key={z.id}
                    type="button"
                    onClick={() => {
                      setActiveZone(z.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full rounded-xl px-3 py-2.5 flex items-center gap-3 text-left text-xs font-bold cursor-pointer ${
                      activeSubView === 'zone' && activeZone === z.id
                        ? 'bg-[#6D4AFF] text-white'
                        : 'bg-[#FAF8FF] dark:bg-[#1E1A30]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{z.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="pt-3 border-t border-[#EFEAF9] dark:border-[#28223E] space-y-1.5">
              <button
                type="button"
                onClick={() => {
                  setActiveSubView('achievements');
                  setMobileMenuOpen(false);
                }}
                className="w-full rounded-xl px-3 py-2 text-left text-xs font-semibold bg-[#FAF8FF] dark:bg-[#1E1A30]"
              >
                Achievements
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveSubView('settings');
                  setMobileMenuOpen(false);
                }}
                className="w-full rounded-xl px-3 py-2 text-left text-xs font-semibold bg-[#FAF8FF] dark:bg-[#1E1A30]"
              >
                Settings & Controls
              </button>
            </div>
          </div>
          <div className="flex-1" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      {/* Optional First-Time 3-Step Quick Tour */}
      {tourStep !== null && !save.tutorialCompleted && (
        <div className="fixed bottom-20 lg:bottom-6 right-4 z-40 w-80 rounded-2xl bg-white dark:bg-[#171426] border-2 border-[#6D4AFF] p-4 shadow-2xl space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#6D4AFF] dark:text-[#B9A7FF]">
              Quick Tour ({tourStep + 1}/3)
            </span>
            <button
              type="button"
              onClick={() => {
                setTourStep(null);
                completeTutorial();
              }}
              className="text-[11px] text-[#777584] hover:underline cursor-pointer"
            >
              ข้าม
            </button>
          </div>
          <p className="text-xs text-[#22212A] dark:text-white leading-relaxed">
            {tourStep === 0
              ? 'ยินดีต้อนรับสู่ DICE PLAZA! เดินสำรวจด้วย WASD / จอยสติ๊ก หรือคลิกอาคารรอบลานเพื่อเข้าแต่ละโซน'
              : tourStep === 1
                ? 'เล่นมินิเกมใน DICE ARCADE หรือเสิร์ฟออเดอร์ใน DICE CAFE เพื่อรับ XP และ DICE Points'
                : 'นำ DICE Points ไปเปิดซอง Photocard แล้ววางโชว์ในห้อง MY FAN SPACE ได้เลย!'}
          </p>
          <button
            type="button"
            onClick={() => {
              if (tourStep < 2) {
                setTourStep(tourStep + 1);
              } else {
                setTourStep(null);
                completeTutorial();
              }
            }}
            className="w-full h-8 rounded-lg bg-[#6D4AFF] text-white text-xs font-bold cursor-pointer"
          >
            {tourStep < 2 ? 'ถัดไป' : 'เข้าใจแล้ว เริ่มผจญภัย!'}
          </button>
        </div>
      )}

      {/* ESC Pause Modal */}
      {pauseOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#171426] border border-[#DFD6FF] dark:border-[#342C54] p-5 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-[#ECE8F7] dark:border-[#2B2542]">
              <h3 className="text-base font-bold">เมนูเกม (Pause)</h3>
              <button
                type="button"
                onClick={() => setPauseOpen(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => setPauseOpen(false)}
              className="w-full h-10 rounded-xl bg-[#6D4AFF] text-white text-xs font-bold cursor-pointer"
            >
              กลับเข้าเล่นเกมต่อ
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveSubView('settings');
                setPauseOpen(false);
              }}
              className="w-full h-10 rounded-xl bg-[#F3EEFF] dark:bg-[#231D3D] text-[#4930A8] dark:text-[#D5C9FF] text-xs font-bold cursor-pointer"
            >
              ตั้งค่ากราฟิก & การควบคุม
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveSubView('profile');
                setPauseOpen(false);
              }}
              className="w-full h-10 rounded-xl bg-[#F3EEFF] dark:bg-[#231D3D] text-[#4930A8] dark:text-[#D5C9FF] text-xs font-bold cursor-pointer"
            >
              จัดการเซฟ / Export Save
            </button>
            <button
              type="button"
              onClick={onNavigateHome}
              className="w-full h-10 rounded-xl border border-[#DFD6FF] dark:border-[#342C54] text-xs font-semibold cursor-pointer"
            >
              ออกจากเกมกลับหน้าเว็บไซต์หลัก
            </button>
          </div>
        </div>
      )}

      {/* Non-blocking Toasts */}
      <div className="pointer-events-none fixed top-20 right-4 z-50 space-y-2 max-w-xs w-full">
        {toasts.map((t) => (
          <div
            key={t.id}
            onClick={() => dismissToast(t.id)}
            className="pointer-events-auto rounded-xl bg-white dark:bg-[#191628] border border-[#DFD6FF] dark:border-[#392E63] px-4 py-3 shadow-lg cursor-pointer"
          >
            <p className="text-xs font-bold text-[#22212A] dark:text-white">{t.title}</p>
            {t.subtitle && (
              <p className="text-[11px] text-[#6D4AFF] dark:text-[#B9A7FF] mt-0.5">{t.subtitle}</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
