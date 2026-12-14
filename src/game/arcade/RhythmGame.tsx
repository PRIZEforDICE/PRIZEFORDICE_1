import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Music, Play, RotateCcw, Trophy } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { gameAudio } from '../utils/gameAudio';

interface RhythmNote {
  id: number;
  lane: 0 | 1 | 2 | 3;
  hitTimeSec: number;
  judged?: 'perfect' | 'good' | 'miss';
}

type RhythmDiff = 'easy' | 'normal' | 'hard';

const DIFF_PARAMS: Record<RhythmDiff, { label: string; count: number; gapSec: number; speed: number; mult: number }> = {
  easy: { label: 'Chill Tempo (Easy)', count: 20, gapSec: 0.9, speed: 0.45, mult: 1 },
  normal: { label: 'Prism Beat (Normal)', count: 28, gapSec: 0.65, speed: 0.56, mult: 1.35 },
  hard: { label: 'Stage Encore (Hard)', count: 36, gapSec: 0.48, speed: 0.68, mult: 1.75 },
};

const LANE_KEYS = ['d', 'f', 'j', 'k'];
const LANE_LABELS = ['D', 'F', 'J', 'K'];
const LANE_COLORS = ['#7C5CFF', '#F472B6', '#38BDF8', '#A855F7'];

export function RhythmGame({ onExit }: { onExit: () => void }) {
  const recordMiniGameResult = useGameStore((s) => s.recordMiniGameResult);

  const [phase, setPhase] = useState<'intro' | 'playing' | 'result'>('intro');
  const [diff, setDiff] = useState<RhythmDiff>('easy');
  const [notes, setNotes] = useState<RhythmNote[]>([]);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [feedback, setFeedback] = useState<string>('กด D / F / J / K หรือแตะปุ่มเมื่อโน้ตลงถึงเส้น!');
  const [earned, setEarned] = useState({ xp: 0, pts: 0 });

  const notesRef = useRef<RhythmNote[]>([]);
  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const startMsRef = useRef(0);
  const lastBeatRef = useRef(-1);

  const finishSong = useCallback(
    (finalDiff: RhythmDiff) => {
      const cfg = DIFF_PARAMS[finalDiff];
      const finalScore = scoreRef.current;
      const xp = Math.max(25, Math.round(35 * cfg.mult + finalScore * 0.015));
      const pts = Math.max(35, Math.round(50 * cfg.mult + finalScore * 0.025));
      setEarned({ xp, pts });
      setPhase('result');
      recordMiniGameResult({
        game: 'rhythm',
        score: finalScore,
        xpReward: xp,
        pointsReward: pts,
        label: `DICE RHYTHM (${finalDiff})`,
      });
    },
    [recordMiniGameResult]
  );

  const startSong = (selectedDiff: RhythmDiff) => {
    const cfg = DIFF_PARAMS[selectedDiff];
    const generated: RhythmNote[] = [];
    for (let i = 0; i < cfg.count; i++) {
      generated.push({
        id: i,
        lane: (i % 4 === 0 ? 0 : Math.floor(Math.random() * 4)) as 0 | 1 | 2 | 3,
        hitTimeSec: 1.8 + i * cfg.gapSec,
      });
    }
    setDiff(selectedDiff);
    notesRef.current = generated;
    scoreRef.current = 0;
    comboRef.current = 0;
    lastBeatRef.current = -1;
    startMsRef.current = performance.now();
    setNotes(generated);
    setScore(0);
    setCombo(0);
    setElapsedSec(0);
    setFeedback('เริ่มจับจังหวะได้เลย!');
    setPhase('playing');
    gameAudio.playClick();
  };

  const triggerLane = useCallback(
    (laneIdx: number) => {
      if (phase !== 'playing') return;
      const nowSec = (performance.now() - startMsRef.current) / 1000;
      const candidate = notesRef.current.find(
        (n) => !n.judged && n.lane === laneIdx && Math.abs(n.hitTimeSec - nowSec) <= 0.34
      );
      if (!candidate) {
        comboRef.current = 0;
        setCombo(0);
        return;
      }

      const delta = Math.abs(candidate.hitTimeSec - nowSec);
      const judgment: 'perfect' | 'good' = delta <= 0.14 ? 'perfect' : 'good';
      candidate.judged = judgment;
      comboRef.current += 1;
      const ptsGain = (judgment === 'perfect' ? 120 : 75) + comboRef.current * 5;
      scoreRef.current += ptsGain;

      setCombo(comboRef.current);
      setScore(scoreRef.current);
      setFeedback(judgment === 'perfect' ? `PERFECT! +${ptsGain}` : `GOOD! +${ptsGain}`);
      setNotes([...notesRef.current]);
      gameAudio.playRhythmNote(laneIdx, judgment);
    },
    [phase]
  );

  useEffect(() => {
    if (phase !== 'playing') return;
    const onKey = (e: KeyboardEvent) => {
      const idx = LANE_KEYS.indexOf(e.key.toLowerCase());
      if (idx !== -1) {
        e.preventDefault();
        triggerLane(idx);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, triggerLane]);

  useEffect(() => {
    if (phase !== 'playing') return;
    let raf = 0;
    const cfg = DIFF_PARAMS[diff];
    const songEndSec = 1.8 + cfg.count * cfg.gapSec + 1.2;

    const tick = () => {
      const nowSec = (performance.now() - startMsRef.current) / 1000;
      setElapsedSec(nowSec);

      const beatIdx = Math.floor(nowSec / cfg.gapSec);
      if (beatIdx !== lastBeatRef.current && beatIdx >= 0) {
        lastBeatRef.current = beatIdx;
        gameAudio.playRhythmBeatStep(beatIdx);
      }

      let missedChanged = false;
      for (const n of notesRef.current) {
        if (!n.judged && nowSec - n.hitTimeSec > 0.35) {
          n.judged = 'miss';
          comboRef.current = 0;
          missedChanged = true;
        }
      }
      if (missedChanged) {
        setCombo(0);
        setFeedback('MISS');
        setNotes([...notesRef.current]);
      }

      if (nowSec >= songEndSec) {
        finishSong(diff);
        return;
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, diff, finishSong]);

  return (
    <div className="bg-white dark:bg-[#161322] border border-[#E6E0F6] dark:border-[#2C2645] rounded-2xl p-5 sm:p-6 max-w-2xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#ECE8F7] dark:border-[#2B2542]">
        <div className="flex items-center gap-2">
          <Music className="w-5 h-5 text-[#6D4AFF]" />
          <h2 className="text-lg font-bold text-[#22212A] dark:text-white">DICE RHYTHM</h2>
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
        <div className="space-y-5">
          <div className="rounded-xl bg-[#FAF8FF] dark:bg-[#1E1A30] border border-[#ECE7FA] dark:border-[#2E2748] p-4 space-y-2">
            <h3 className="text-sm font-bold text-[#22212A] dark:text-white">วิธีการเล่น</h3>
            <p className="text-xs sm:text-sm text-[#6B6580] dark:text-[#A9A2C2] leading-relaxed">
              บรรเลงจังหวะซินธ์ต้นฉบับในเกม! กดปุ่ม <strong>D / F / J / K</strong> บนคีย์บอร์ด หรือแตะ 4 ปุ่มสีด้านล่างให้ตรงจังหวะเมื่อโน้ตตกลงมาถึงเส้นเป้าหมาย
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {(['easy', 'normal', 'hard'] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => startSong(d)}
                className="p-4 rounded-xl border border-[#DFD6FF] dark:border-[#342C54] hover:border-[#6D4AFF] bg-[#F7F4FF] dark:bg-[#221C3C] text-left space-y-1 cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-[#22212A] dark:text-white">
                    {DIFF_PARAMS[d].label}
                  </span>
                  <Play className="w-4 h-4 text-[#6D4AFF]" />
                </div>
                <p className="text-[11px] font-mono text-[#6D4AFF] dark:text-[#B9A7FF]">
                  {DIFF_PARAMS[d].count} Notes · x{DIFF_PARAMS[d].mult}
                </p>
              </button>
            ))}
          </div>
        </div>
      )}

      {phase === 'playing' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs font-mono tabular-nums">
            <span className="font-bold text-[#6D4AFF] dark:text-[#B9A7FF]">{feedback}</span>
            <span>Combo: {combo}</span>
            <span>Score: {score}</span>
          </div>

          {/* 4-Lane Vertical Track */}
          <div className="relative h-72 rounded-2xl bg-[#F7F4FF] dark:bg-[#1E1A30] border border-[#E0D8F6] dark:border-[#342C54] overflow-hidden grid grid-cols-4">
            {[0, 1, 2, 3].map((lane) => (
              <div
                key={lane}
                className="relative border-r last:border-r-0 border-[#E9E2FA] dark:border-[#2C2548]"
              >
                {notes
                  .filter((n) => !n.judged && n.lane === lane)
                  .map((n) => {
                    const timeLeft = n.hitTimeSec - elapsedSec;
                    const travelWindow = 1.6 / DIFF_PARAMS[diff].speed;
                    const progress = 1 - timeLeft / travelWindow;
                    if (progress < -0.1 || progress > 1.15) return null;
                    const topPct = Math.min(95, Math.max(-8, progress * 84));
                    return (
                      <div
                        key={n.id}
                        className="absolute inset-x-2 h-5 rounded-lg shadow-sm border border-white/60"
                        style={{
                          top: `${topPct}%`,
                          backgroundColor: LANE_COLORS[lane],
                        }}
                      />
                    );
                  })}
              </div>
            ))}

            {/* Target Hit Line */}
            <div className="pointer-events-none absolute inset-x-0 bottom-[14%] h-1.5 bg-[#6D4AFF]/35 border-y border-[#6D4AFF]" />
          </div>

          {/* Touch & Keyboard Lane Pads */}
          <div className="grid grid-cols-4 gap-2">
            {[0, 1, 2, 3].map((lane) => (
              <button
                key={lane}
                type="button"
                onPointerDown={() => triggerLane(lane)}
                className="h-14 rounded-xl font-mono font-bold text-white text-sm shadow-sm active:scale-95 transition-transform cursor-pointer"
                style={{ backgroundColor: LANE_COLORS[lane] }}
              >
                {LANE_LABELS[lane]}
              </button>
            ))}
          </div>
        </div>
      )}

      {phase === 'result' && (
        <div className="text-center py-6 space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#F3EEFF] dark:bg-[#261E45] flex items-center justify-center text-[#6D4AFF]">
            <Trophy className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h3 className="text-xl font-bold text-[#22212A] dark:text-white">จบเพลง DICE RHYTHM!</h3>
            <p className="text-xs text-[#777584] dark:text-[#A19DB2] font-mono tabular-nums">
              คะแนนรวม: {score}
            </p>
            <p className="text-sm font-bold text-[#6D4AFF] dark:text-[#B9A7FF] tabular-nums">
              ได้รับ +{earned.xp} XP · +{earned.pts} DICE Points
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => startSong(diff)}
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
