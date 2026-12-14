import { useMemo, useState } from 'react';
import {
  Award,
  Brain,
  CheckCircle2,
  Coffee,
  Compass,
  Dices,
  Gamepad2,
  Grid,
  Home,
  Lock,
  Music,
  Sparkles,
  Target,
  Trophy,
} from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import type { GameAchievement, MissionType } from '../types/gameWorld';

const MISSION_TABS: Array<{ id: 'all' | MissionType; label: string }> = [
  { id: 'all', label: 'ทั้งหมด' },
  { id: 'daily', label: 'รายวัน (Daily)' },
  { id: 'collection', label: 'สะสม (Collection)' },
  { id: 'exploration', label: 'สำรวจ (Exploration)' },
  { id: 'mini-game', label: 'มินิเกม (Mini-game)' },
  { id: 'achievement', label: 'ความสำเร็จ (Milestone)' },
  { id: 'event', label: 'กิจกรรม (Event)' },
];

function AchievementIcon({ name }: { name: GameAchievement['iconName'] }) {
  const cls = 'w-5 h-5';
  switch (name) {
    case 'dice':
      return <Dices className={cls} />;
    case 'sparkles':
      return <Sparkles className={cls} />;
    case 'brain':
      return <Brain className={cls} />;
    case 'puzzle':
      return <Grid className={cls} />;
    case 'compass':
      return <Compass className={cls} />;
    case 'home':
      return <Home className={cls} />;
    case 'gamepad':
      return <Gamepad2 className={cls} />;
    case 'coffee':
      return <Coffee className={cls} />;
    case 'music':
      return <Music className={cls} />;
    default:
      return <Trophy className={cls} />;
  }
}

export function MissionsAndAchievementsView({
  initialSection = 'missions',
}: {
  initialSection?: 'missions' | 'achievements';
}) {
  const catalog = useGameStore((s) => s.catalog);
  const save = useGameStore((s) => s.save);
  const claimMissionReward = useGameStore((s) => s.claimMissionReward);

  const [section, setSection] = useState<'missions' | 'achievements'>(initialSection);
  const [missionFilter, setMissionFilter] = useState<'all' | MissionType>('all');

  const missions = useMemo(
    () =>
      catalog.missions.filter(
        (m) => m.published && (missionFilter === 'all' || m.type === missionFilter)
      ),
    [catalog.missions, missionFilter]
  );

  const achievements = useMemo(
    () => catalog.achievements.filter((a) => a.published),
    [catalog.achievements]
  );

  const unlockedCount = useMemo(
    () =>
      achievements.filter((a) => save.achievementStates[a.id]?.unlocked).length,
    [achievements, save.achievementStates]
  );

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-[#161322] border border-[#E6E0F6] dark:border-[#2C2645] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#6D4AFF] dark:text-[#B9A7FF]">
            {section === 'missions' ? <Target className="w-4 h-4" /> : <Award className="w-4 h-4" />}
            <span>{section === 'missions' ? 'MISSION BOARD' : 'ACHIEVEMENT GALLERY'}</span>
          </div>
          <h2 className="text-xl font-bold text-[#22212A] dark:text-white">
            {section === 'missions'
              ? 'ภารกิจรับ XP และ DICE Points'
              : `ความสำเร็จทั้งหมด (${unlockedCount}/${achievements.length})`}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSection('missions')}
            className={`h-9 px-4 rounded-xl text-xs font-bold cursor-pointer ${
              section === 'missions'
                ? 'bg-[#6D4AFF] text-white'
                : 'bg-[#F3EEFF] dark:bg-[#231C3E] text-[#4930A8] dark:text-[#D5C9FF]'
            }`}
          >
            ภารกิจ (Missions)
          </button>
          <button
            type="button"
            onClick={() => setSection('achievements')}
            className={`h-9 px-4 rounded-xl text-xs font-bold cursor-pointer ${
              section === 'achievements'
                ? 'bg-[#6D4AFF] text-white'
                : 'bg-[#F3EEFF] dark:bg-[#231C3E] text-[#4930A8] dark:text-[#D5C9FF]'
            }`}
          >
            ความสำเร็จ ({unlockedCount})
          </button>
        </div>
      </div>

      {section === 'missions' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {MISSION_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setMissionFilter(t.id)}
                className={`h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                  missionFilter === t.id
                    ? 'bg-[#6D4AFF] text-white'
                    : 'bg-white dark:bg-[#161322] border border-[#E6E0F6] dark:border-[#2C2645] text-[#5C5375] dark:text-[#CEC8E6]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {missions.map((m) => {
              const st = save.missionStates[m.id] || {
                progress: 0,
                completed: false,
                claimed: false,
              };
              const pct = Math.min(100, Math.round((st.progress / Math.max(1, m.requirement)) * 100));
              return (
                <div
                  key={m.id}
                  className="bg-white dark:bg-[#161322] border border-[#E6E0F6] dark:border-[#2C2645] rounded-2xl p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-bold uppercase tracking-wider text-[#6D4AFF] dark:text-[#B9A7FF]">
                        {m.type}
                      </span>
                      <span className="font-mono text-[#6D4AFF] dark:text-[#B9A7FF] tabular-nums">
                        +{m.rewardXp} XP · +{m.rewardPoints} Pts
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-[#22212A] dark:text-white">{m.title}</h3>
                    <p className="text-xs text-[#777584] dark:text-[#A19DB2]">{m.description}</p>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-mono text-[#7C7594] tabular-nums">
                      <span>ความคืบหน้า</span>
                      <span>
                        {Math.min(st.progress, m.requirement)} / {m.requirement}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#EFEAFF] dark:bg-[#262040] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#6D4AFF] transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <button
                      type="button"
                      disabled={!st.completed || st.claimed}
                      onClick={() => claimMissionReward(m)}
                      className={`w-full h-9 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                        st.claimed
                          ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 cursor-default'
                          : st.completed
                            ? 'bg-[#6D4AFF] hover:bg-[#5B39EE] text-white'
                            : 'bg-[#F4F0FF] dark:bg-[#231D3D] text-[#8C84A8] cursor-not-allowed'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>
                        {st.claimed
                          ? 'รับรางวัลเรียบร้อยแล้ว'
                          : st.completed
                            ? 'กดรับรางวัลภารกิจ'
                            : 'ยังไม่ครบเงื่อนไข'}
                      </span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {section === 'achievements' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {achievements.map((ach) => {
            const st = save.achievementStates[ach.id];
            const unlocked = Boolean(st?.unlocked);
            return (
              <div
                key={ach.id}
                className={`rounded-2xl border p-4 space-y-3 transition-colors ${
                  unlocked
                    ? 'bg-white dark:bg-[#161322] border-[#6D4AFF]/50'
                    : 'bg-[#FAF8FF] dark:bg-[#13101D] border-[#E6E0F6] dark:border-[#252038] opacity-75'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                      unlocked
                        ? 'bg-[#6D4AFF] text-white'
                        : 'bg-[#ECE7FA] dark:bg-[#241E3C] text-[#8E86A8]'
                    }`}
                  >
                    {unlocked ? <AchievementIcon name={ach.iconName} /> : <Lock className="w-4 h-4" />}
                  </div>
                  <span className="text-[11px] font-mono text-[#6D4AFF] dark:text-[#B9A7FF] tabular-nums">
                    +{ach.rewardXp} XP · +{ach.rewardPoints} Pts
                  </span>
                </div>

                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-[#22212A] dark:text-white">{ach.title}</h3>
                  <p className="text-xs text-[#777584] dark:text-[#A19DB2]">{ach.description}</p>
                </div>

                <p className="text-[10px] font-mono text-[#7C7594]">
                  {unlocked && st?.unlockedAt
                    ? `ปลดล็อกเมื่อ ${st.unlockedAt.slice(0, 10)}`
                    : `เป้าหมาย: ${ach.requirement}`}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
