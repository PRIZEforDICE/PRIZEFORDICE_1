import { useEffect, useState } from 'react';
import { ArrowLeft, Brain, Play, RotateCcw, Trophy } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { gameAudio } from '../utils/gameAudio';

interface MemoryCardSlot {
  uid: number;
  cardId: string;
  label: string;
  color: string;
  pip: number;
  flipped: boolean;
  matched: boolean;
}

type Difficulty = 'easy' | 'normal' | 'hard';

const DIFF_CONFIG: Record<Difficulty, { label: string; pairs: number; cols: string; bonusMult: number }> = {
  easy: { label: 'Easy (6 คู่)', pairs: 6, cols: 'grid-cols-3 sm:grid-cols-4', bonusMult: 1 },
  normal: { label: 'Normal (8 คู่)', pairs: 8, cols: 'grid-cols-4', bonusMult: 1.3 },
  hard: { label: 'Hard (10 คู่)', pairs: 10, cols: 'grid-cols-4 sm:grid-cols-5', bonusMult: 1.7 },
};

export function MemoryGame({ onExit }: { onExit: () => void }) {
  const catalog = useGameStore((s) => s.catalog);
  const recordMiniGameResult = useGameStore((s) => s.recordMiniGameResult);

  const [phase, setPhase] = useState<'intro' | 'playing' | 'result'>('intro');
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');
  const [deck, setDeck] = useState<MemoryCardSlot[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [score, setScore] = useState(0);
  const [earned, setEarned] = useState({ xp: 0, pts: 0 });
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    if (phase !== 'playing') return;
    const t = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [phase]);

  const startGame = (diff: Difficulty) => {
    const cfg = DIFF_CONFIG[diff];
    const pool = catalog.photocards.filter((c) => c.published).slice(0, cfg.pairs);
    const doubled = [...pool, ...pool].map((card, idx) => ({
      uid: idx,
      cardId: card.id,
      label: card.title,
      color: card.accentColor,
      pip: card.diceNumber,
      flipped: false,
      matched: false,
    }));
    for (let i = doubled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [doubled[i], doubled[j]] = [doubled[j], doubled[i]];
    }
    setDifficulty(diff);
    setDeck(doubled);
    setSelected([]);
    setMoves(0);
    setElapsedSec(0);
    setScore(0);
    setLocked(false);
    setPhase('playing');
    gameAudio.playClick();
  };

  const handleCardClick = (uid: number) => {
    if (locked) return;
    const target = deck.find((c) => c.uid === uid);
    if (!target || target.flipped || target.matched) return;

    gameAudio.playCardFlip();
    const nextDeck = deck.map((c) => (c.uid === uid ? { ...c, flipped: true } : c));
    const nextSel = [...selected, uid];
    setDeck(nextDeck);
    setSelected(nextSel);

    if (nextSel.length === 2) {
      setLocked(true);
      const nextMoves = moves + 1;
      setMoves(nextMoves);
      const [firstId, secondId] = nextSel;
      const first = nextDeck.find((c) => c.uid === firstId);
      const second = nextDeck.find((c) => c.uid === secondId);

      if (first && second && first.cardId === second.cardId) {
        setTimeout(() => {
          const matchedDeck = nextDeck.map((c) =>
            c.uid === firstId || c.uid === secondId ? { ...c, matched: true } : c
          );
          setDeck(matchedDeck);
          setSelected([]);
          setLocked(false);
          gameAudio.playSuccess();

          if (matchedDeck.every((c) => c.matched)) {
            const mult = DIFF_CONFIG[difficulty].bonusMult;
            const finalScore = Math.max(
              150,
              Math.round((1200 - nextMoves * 18 - elapsedSec * 4) * mult)
            );
            const xp = Math.round(35 * mult);
            const pts = Math.round(55 * mult);
            setScore(finalScore);
            setEarned({ xp, pts });
            setPhase('result');
            recordMiniGameResult({
              game: 'memory',
              score: finalScore,
              moves: nextMoves,
              xpReward: xp,
              pointsReward: pts,
              label: `DICE MEMORY (${difficulty})`,
            });
          }
        }, 280);
      } else {
        setTimeout(() => {
          setDeck((prev) =>
            prev.map((c) =>
              c.uid === firstId || c.uid === secondId ? { ...c, flipped: false } : c
            )
          );
          setSelected([]);
          setLocked(false);
        }, 620);
      }
    }
  };

  return (
    <div className="bg-white dark:bg-[#161322] border border-[#E6E0F6] dark:border-[#2C2645] rounded-2xl p-5 sm:p-6 max-w-3xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#ECE8F7] dark:border-[#2B2542]">
        <div className="flex items-center gap-2">
          <Brain className="w-5 h-5 text-[#6D4AFF]" />
          <h2 className="text-lg font-bold text-[#22212A] dark:text-white">DICE MEMORY</h2>
        </div>
        <button
          type="button"
          onClick={onExit}
          className="h-8 px-3 rounded-lg border border-[#E2DAF7] dark:border-[#322952] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>กลับ Arcade</span>
        </button>
      </div>

      {phase === 'intro' && (
        <div className="space-y-5 py-2">
          <div className="rounded-xl bg-[#FAF8FF] dark:bg-[#1E1A30] border border-[#ECE7FA] dark:border-[#2E2748] p-4 space-y-2">
            <h3 className="text-sm font-bold text-[#22212A] dark:text-white">วิธีการเล่น</h3>
            <p className="text-xs sm:text-sm text-[#6B6580] dark:text-[#A9A2C2] leading-relaxed">
              พลิกเปิดการ์ดทีละ 2 ใบเพื่อจับคู่ลายและสัญลักษณ์ที่เหมือนกันให้ครบทุกคู่ภายในเวลาและจำนวนครั้งที่น้อยที่สุด ยิ่งระดับความยากสูง รางวัล XP และ DICE Points ยิ่งมากขึ้น
            </p>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-bold text-[#4930A8] dark:text-[#D5C9FF]">
              เลือกระดับความยากเพื่อเริ่มเล่น
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(['easy', 'normal', 'hard'] as const).map((diff) => (
                <button
                  key={diff}
                  type="button"
                  onClick={() => startGame(diff)}
                  className="p-4 rounded-xl border border-[#DFD6FF] dark:border-[#342C54] hover:border-[#6D4AFF] bg-[#F7F4FF] dark:bg-[#221C3C] text-left space-y-1 cursor-pointer transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-[#22212A] dark:text-white">
                      {DIFF_CONFIG[diff].label}
                    </span>
                    <Play className="w-4 h-4 text-[#6D4AFF]" />
                  </div>
                  <p className="text-[11px] font-mono text-[#6D4AFF] dark:text-[#B9A7FF]">
                    โบนัส x{DIFF_CONFIG[diff].bonusMult}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {phase === 'playing' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs font-mono text-[#5B5278] dark:text-[#CEC8E6] tabular-nums">
            <span>
              ความยาก: <strong className="uppercase">{difficulty}</strong>
            </span>
            <span>ครั้งที่เปิด: {moves}</span>
            <span>เวลา: {elapsedSec}s</span>
          </div>

          <div className={`grid ${DIFF_CONFIG[difficulty].cols} gap-2.5 sm:gap-3`}>
            {deck.map((slot) => {
              const revealed = slot.flipped || slot.matched;
              return (
                <button
                  key={slot.uid}
                  type="button"
                  onClick={() => handleCardClick(slot.uid)}
                  className={`h-24 sm:h-28 rounded-xl border-2 transition-all cursor-pointer flex flex-col items-center justify-center p-2 ${
                    slot.matched
                      ? 'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-400'
                      : revealed
                        ? 'bg-white dark:bg-[#221C3C] border-[#6D4AFF]'
                        : 'bg-[#EDE7FF] dark:bg-[#282047] border-[#D8CEFF] dark:border-[#3D3268] hover:border-[#6D4AFF]'
                  }`}
                >
                  {revealed ? (
                    <>
                      <span
                        className="w-9 h-9 rounded-xl flex items-center justify-center text-white font-mono font-bold text-sm shadow-xs"
                        style={{ backgroundColor: slot.color }}
                      >
                        {slot.pip}
                      </span>
                      <span className="mt-1.5 text-[10px] font-semibold text-[#22212A] dark:text-white line-clamp-1">
                        {slot.label}
                      </span>
                    </>
                  ) : (
                    <span className="text-base font-mono font-bold text-[#7C5CFF] dark:text-[#C4B5FD]">
                      ?
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {phase === 'result' && (
        <div className="text-center py-6 space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#F3EEFF] dark:bg-[#261E45] flex items-center justify-center text-[#6D4AFF]">
            <Trophy className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h3 className="text-xl font-bold text-[#22212A] dark:text-white">จับคู่ครบทุกใบแล้ว!</h3>
            <p className="text-xs text-[#777584] dark:text-[#A19DB2] font-mono tabular-nums">
              คะแนน {score} · เปิดทั้งหมด {moves} ครั้ง · ใช้เวลา {elapsedSec} วินาที
            </p>
            <p className="text-sm font-bold text-[#6D4AFF] dark:text-[#B9A7FF] tabular-nums">
              ได้รับ +{earned.xp} XP · +{earned.pts} DICE Points
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => startGame(difficulty)}
              className="h-10 px-5 rounded-xl bg-[#6D4AFF] hover:bg-[#5B39EE] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>เล่นอีกครั้ง</span>
            </button>
            <button
              type="button"
              onClick={onExit}
              className="h-10 px-5 rounded-xl border border-[#DFD6FF] dark:border-[#342C54] text-xs font-semibold cursor-pointer"
            >
              กลับหน้า Arcade
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
