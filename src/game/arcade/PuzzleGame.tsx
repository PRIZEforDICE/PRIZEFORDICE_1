import { useMemo, useState } from 'react';
import { ArrowLeft, Grid, Play, RotateCcw, Trophy } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { gameAudio } from '../utils/gameAudio';
import { createPuzzleArtworkDataUrl } from '../utils/proceduralArt';

function createSolvableBoard(size: number): number[] {
  const total = size * size;
  const board = Array.from({ length: total }, (_, i) => i);
  // Shuffle via legal empty-tile slides so puzzle is guaranteed solvable
  let emptyIdx = total - 1;
  const steps = size * size * 18;
  for (let s = 0; s < steps; s++) {
    const r = Math.floor(emptyIdx / size);
    const c = emptyIdx % size;
    const neighbors: number[] = [];
    if (r > 0) neighbors.push(emptyIdx - size);
    if (r < size - 1) neighbors.push(emptyIdx + size);
    if (c > 0) neighbors.push(emptyIdx - 1);
    if (c < size - 1) neighbors.push(emptyIdx + 1);
    const pick = neighbors[Math.floor(Math.random() * neighbors.length)];
    [board[emptyIdx], board[pick]] = [board[pick], board[emptyIdx]];
    emptyIdx = pick;
  }
  return board;
}

function isSolved(board: number[]): boolean {
  for (let i = 0; i < board.length; i++) {
    if (board[i] !== i) return false;
  }
  return true;
}

export function PuzzleGame({ onExit }: { onExit: () => void }) {
  const recordMiniGameResult = useGameStore((s) => s.recordMiniGameResult);

  const [phase, setPhase] = useState<'intro' | 'playing' | 'result'>('intro');
  const [gridSize, setGridSize] = useState<3 | 4 | 5>(3);
  const [themeIdx, setThemeIdx] = useState(0);
  const [board, setBoard] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [earned, setEarned] = useState({ xp: 0, pts: 0 });

  const artUrl = useMemo(() => createPuzzleArtworkDataUrl(themeIdx), [themeIdx]);

  const startPuzzle = (size: 3 | 4 | 5) => {
    setGridSize(size);
    setThemeIdx((t) => (t + 1) % 3);
    setBoard(createSolvableBoard(size));
    setMoves(0);
    setPhase('playing');
    gameAudio.playClick();
  };

  const totalTiles = gridSize * gridSize;
  const emptyValue = totalTiles - 1;

  const handleTileClick = (idx: number) => {
    const emptyIdx = board.indexOf(emptyValue);
    const r1 = Math.floor(idx / gridSize);
    const c1 = idx % gridSize;
    const r2 = Math.floor(emptyIdx / gridSize);
    const c2 = emptyIdx % gridSize;
    if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return;

    const next = [...board];
    [next[idx], next[emptyIdx]] = [next[emptyIdx], next[idx]];
    const nextMoves = moves + 1;
    setBoard(next);
    setMoves(nextMoves);
    gameAudio.playClick();

    if (isSolved(next)) {
      const mult = gridSize === 5 ? 1.8 : gridSize === 4 ? 1.35 : 1;
      const xp = Math.round(45 * mult);
      const pts = Math.round(65 * mult);
      setEarned({ xp, pts });
      setPhase('result');
      recordMiniGameResult({
        game: 'puzzle',
        score: Math.max(200, Math.round((1000 - nextMoves * 4) * mult)),
        moves: nextMoves,
        xpReward: xp,
        pointsReward: pts,
        label: `DICE PUZZLE (${gridSize}x${gridSize})`,
      });
    }
  };

  return (
    <div className="bg-white dark:bg-[#161322] border border-[#E6E0F6] dark:border-[#2C2645] rounded-2xl p-5 sm:p-6 max-w-2xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#ECE8F7] dark:border-[#2B2542]">
        <div className="flex items-center gap-2">
          <Grid className="w-5 h-5 text-[#6D4AFF]" />
          <h2 className="text-lg font-bold text-[#22212A] dark:text-white">DICE PUZZLE</h2>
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
              แตะชิ้นส่วนที่อยู่ติดกับช่องว่างเพื่อเลื่อนเรียงภาพอาร์ตเวิร์กลูกเต๋าให้สมบูรณ์ 100% ยิ่งตารางใหญ่ ยิ่งได้รับโบนัส XP และ DICE Points สูงขึ้น
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {([3, 4, 5] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => startPuzzle(sz)}
                className="p-4 rounded-xl border border-[#DFD6FF] dark:border-[#342C54] hover:border-[#6D4AFF] bg-[#F7F4FF] dark:bg-[#221C3C] text-left space-y-1 cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-[#22212A] dark:text-white">
                    {sz} × {sz} Grid
                  </span>
                  <Play className="w-4 h-4 text-[#6D4AFF]" />
                </div>
                <p className="text-[11px] font-mono text-[#6D4AFF] dark:text-[#B9A7FF]">
                  {sz === 3 ? 'Easy' : sz === 4 ? 'Normal' : 'Challenge'}
                </p>
              </button>
            ))}
          </div>
        </div>
      )}

      {phase === 'playing' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs font-mono text-[#5B5278] dark:text-[#CEC8E6] tabular-nums">
            <span>
              ตาราง {gridSize} × {gridSize}
            </span>
            <span>จำนวนครั้งที่เลื่อน: {moves}</span>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-5 justify-center">
            <div
              className="grid gap-1 p-2 rounded-2xl bg-[#EFEAFF] dark:bg-[#241D3E] border border-[#D9CEFF] dark:border-[#3A3060] w-72 h-72 sm:w-80 sm:h-80 shrink-0"
              style={{
                gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))`,
              }}
            >
              {board.map((val, idx) => {
                if (val === emptyValue) {
                  return <div key={idx} className="rounded-lg bg-[#E4DCFA]/60 dark:bg-[#171326]" />;
                }
                const origRow = Math.floor(val / gridSize);
                const origCol = val % gridSize;
                const posX = gridSize > 1 ? (origCol / (gridSize - 1)) * 100 : 0;
                const posY = gridSize > 1 ? (origRow / (gridSize - 1)) * 100 : 0;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleTileClick(idx)}
                    className="relative rounded-lg border border-white/70 dark:border-white/15 shadow-xs overflow-hidden cursor-pointer hover:brightness-105 active:scale-[0.98] transition-transform"
                    style={{
                      backgroundImage: artUrl ? `url("${artUrl}")` : undefined,
                      backgroundSize: `${gridSize * 100}% ${gridSize * 100}%`,
                      backgroundPosition: `${posX}% ${posY}%`,
                    }}
                  >
                    <span className="absolute top-1 left-1 px-1 rounded bg-black/45 text-white text-[9px] font-mono">
                      {val + 1}
                    </span>
                  </button>
                );
              })}
            </div>

            {artUrl && (
              <div className="space-y-1.5 text-center">
                <p className="text-[11px] font-semibold text-[#777584]">ภาพตัวอย่าง</p>
                <img
                  src={artUrl}
                  alt="Puzzle target reference"
                  className="w-28 h-28 rounded-xl border border-[#DFD6FF] dark:border-[#342C54] object-cover"
                />
              </div>
            )}
          </div>
        </div>
      )}

      {phase === 'result' && (
        <div className="text-center py-6 space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#F3EEFF] dark:bg-[#261E45] flex items-center justify-center text-[#6D4AFF]">
            <Trophy className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h3 className="text-xl font-bold text-[#22212A] dark:text-white">
              ต่อภาพปริศนาสำเร็จแล้ว!
            </h3>
            <p className="text-xs text-[#777584] dark:text-[#A19DB2] font-mono tabular-nums">
              ขนาด {gridSize}×{gridSize} · เลื่อนทั้งหมด {moves} ครั้ง
            </p>
            <p className="text-sm font-bold text-[#6D4AFF] dark:text-[#B9A7FF] tabular-nums">
              ได้รับ +{earned.xp} XP · +{earned.pts} DICE Points
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => startPuzzle(gridSize)}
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
