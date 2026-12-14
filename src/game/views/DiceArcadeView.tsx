import { useState } from 'react';
import { Brain, Dices, Gamepad2, Grid, HelpCircle, Music, Play } from 'lucide-react';
import { MemoryGame } from '../arcade/MemoryGame';
import { PuzzleGame } from '../arcade/PuzzleGame';
import { QuizGame } from '../arcade/QuizGame';
import { RhythmGame } from '../arcade/RhythmGame';
import { RollDiceGame } from '../arcade/RollDiceGame';
import { useGameStore } from '../store/useGameStore';
import type { MiniGameId } from '../types/gameWorld';

const ARCADE_GAMES: Array<{
  id: MiniGameId;
  title: string;
  subtitle: string;
  accent: string;
  icon: typeof Brain;
}> = [
  {
    id: 'memory',
    title: 'DICE MEMORY',
    subtitle: 'จับคู่การ์ดสไตล์ DICE แข่งกับเวลา 3 ระดับความยาก',
    accent: '#7C5CFF',
    icon: Brain,
  },
  {
    id: 'quiz',
    title: 'DICE QUIZ',
    subtitle: 'ตอบคำถามความรู้ DICE & PRIZE จากคลังคำถามของแอดมิน',
    accent: '#0EA5E9',
    icon: HelpCircle,
  },
  {
    id: 'puzzle',
    title: 'DICE PUZZLE',
    subtitle: 'เลื่อนเรียงภาพปริศนา 3x3, 4x4 และ 5x5',
    accent: '#EC4899',
    icon: Grid,
  },
  {
    id: 'roll-dice',
    title: 'ROLL THE DICE',
    subtitle: 'ทอยลูกเต๋าเดินกระดาน 12 ช่อง พร้อมอีเวนต์และหีบสมบัติ',
    accent: '#8B5CF6',
    icon: Dices,
  },
  {
    id: 'rhythm',
    title: 'DICE RHYTHM',
    subtitle: 'กดจังหวะดนตรี 4 เลนด้วยเสียงซินธ์ในเกม (D/F/J/K หรือแตะ)',
    accent: '#A855F7',
    icon: Music,
  },
];

export function DiceArcadeView() {
  const save = useGameStore((s) => s.save);
  const [activeGame, setActiveGame] = useState<MiniGameId | null>(null);

  if (activeGame === 'memory') return <MemoryGame onExit={() => setActiveGame(null)} />;
  if (activeGame === 'quiz') return <QuizGame onExit={() => setActiveGame(null)} />;
  if (activeGame === 'puzzle') return <PuzzleGame onExit={() => setActiveGame(null)} />;
  if (activeGame === 'roll-dice') return <RollDiceGame onExit={() => setActiveGame(null)} />;
  if (activeGame === 'rhythm') return <RhythmGame onExit={() => setActiveGame(null)} />;

  const statSummary = (id: MiniGameId): string => {
    switch (id) {
      case 'memory':
        return `เล่น ${save.stats.memoryPlayed} รอบ · สูงสุด ${save.stats.memoryBestScore}`;
      case 'quiz':
        return `เล่น ${save.stats.quizPlayed} รอบ · สูงสุด ${save.stats.quizBestScore}`;
      case 'puzzle':
        return `เล่น ${save.stats.puzzlePlayed} รอบ · สถิติดีสุด ${
          save.stats.puzzleBestMoves ?? '-'
        } ครั้ง`;
      case 'roll-dice':
        return `เล่นทั้งหมด ${save.stats.rollDicePlayed} กระดาน`;
      case 'rhythm':
        return `เล่น ${save.stats.rhythmPlayed} เพลง · สูงสุด ${save.stats.rhythmBestScore}`;
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-[#161322] border border-[#E6E0F6] dark:border-[#2C2645] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#6D4AFF] dark:text-[#B9A7FF]">
            <Gamepad2 className="w-4 h-4" />
            <span>DICE ARCADE</span>
          </div>
          <h2 className="text-xl font-bold text-[#22212A] dark:text-white">
            ศูนย์รวม 5 มินิเกมรับ XP และ DICE Points
          </h2>
          <p className="text-xs sm:text-sm text-[#777584] dark:text-[#A19DB2]">
            เลือกเล่นมินิเกมที่ชอบเพื่อสะสมคะแนน ปลดล็อกภารกิจ และรับการ์ดใหม่ในอัลบั้ม
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {ARCADE_GAMES.map((g) => {
          const Icon = g.icon;
          return (
            <div
              key={g.id}
              className="bg-white dark:bg-[#161322] border border-[#E6E0F6] dark:border-[#2C2645] hover:border-[#6D4AFF] rounded-2xl p-5 flex flex-col justify-between gap-4 transition-colors"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div
                    className="w-11 h-11 rounded-xl flex items-center justify-center text-white"
                    style={{ backgroundColor: g.accent }}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-[11px] font-mono text-[#7C7594] tabular-nums">
                    {statSummary(g.id)}
                  </span>
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-bold text-[#22212A] dark:text-white">{g.title}</h3>
                  <p className="text-xs text-[#777584] dark:text-[#A19DB2] leading-relaxed">
                    {g.subtitle}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveGame(g.id)}
                className="w-full h-10 rounded-xl bg-[#F3EEFF] hover:bg-[#6D4AFF] dark:bg-[#231C3E] dark:hover:bg-[#6D4AFF] text-[#4930A8] hover:text-white dark:text-[#D5C9FF] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>เข้าเล่น {g.title}</span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
