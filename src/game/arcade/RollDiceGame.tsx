import { useState } from 'react';
import { ArrowLeft, Dices, Play, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { gameAudio } from '../utils/gameAudio';

interface BoardTile {
  index: number;
  label: string;
  kind: 'start' | 'points' | 'xp' | 'treasure' | 'boost' | 'event';
  color: string;
}

const BOARD_TILES: BoardTile[] = [
  { index: 0, label: 'START', kind: 'start', color: '#6D4AFF' },
  { index: 1, label: '+20 Pts', kind: 'points', color: '#A78BFA' },
  { index: 2, label: '+15 XP', kind: 'xp', color: '#38BDF8' },
  { index: 3, label: 'Prism Chest', kind: 'treasure', color: '#F472B6' },
  { index: 4, label: '+25 Pts', kind: 'points', color: '#A78BFA' },
  { index: 5, label: 'Warp +2', kind: 'boost', color: '#8B5CF6' },
  { index: 6, label: '+20 XP', kind: 'xp', color: '#38BDF8' },
  { index: 7, label: 'Event Tile', kind: 'event', color: '#EC4899' },
  { index: 8, label: '+30 Pts', kind: 'points', color: '#6D4AFF' },
  { index: 9, label: 'Lucky Star', kind: 'treasure', color: '#F472B6' },
  { index: 10, label: '+20 XP', kind: 'xp', color: '#38BDF8' },
  { index: 11, label: 'Boost +1', kind: 'boost', color: '#8B5CF6' },
];

export function RollDiceGame({ onExit }: { onExit: () => void }) {
  const recordMiniGameResult = useGameStore((s) => s.recordMiniGameResult);

  const [phase, setPhase] = useState<'intro' | 'playing' | 'result'>('intro');
  const [position, setPosition] = useState(0);
  const [turnsLeft, setTurnsLeft] = useState(5);
  const [lastRoll, setLastRoll] = useState<number>(6);
  const [rolling, setRolling] = useState(false);
  const [accumXp, setAccumXp] = useState(0);
  const [accumPts, setAccumPts] = useState(0);
  const [eventLog, setEventLog] = useState('กด "ทอยลูกเต๋า" เพื่อเริ่มเดินกระดาน!');

  const startBoard = () => {
    setPosition(0);
    setTurnsLeft(5);
    setAccumXp(0);
    setAccumPts(0);
    setLastRoll(6);
    setRolling(false);
    setEventLog('คุณมี 5 ตาในการเดินเก็บโบนัสบนกระดาน DICE!');
    setPhase('playing');
    gameAudio.playClick();
  };

  const rollNow = () => {
    if (rolling || turnsLeft <= 0) return;
    setRolling(true);
    gameAudio.playDiceRoll();

    setTimeout(() => {
      const rolled = Math.floor(Math.random() * 6) + 1;
      setLastRoll(rolled);

      let nextPos = (position + rolled) % BOARD_TILES.length;
      const tile = BOARD_TILES[nextPos];
      let xpDelta = 10;
      let ptsDelta = 10;
      let msg = `ทอยได้ ${rolled} -> หยุดที่ "${tile.label}"`;

      if (tile.kind === 'points') {
        ptsDelta += 25;
      } else if (tile.kind === 'xp') {
        xpDelta += 20;
      } else if (tile.kind === 'treasure') {
        xpDelta += 18;
        ptsDelta += 32;
        gameAudio.playTreasure();
      } else if (tile.kind === 'event') {
        xpDelta += 22;
        ptsDelta += 28;
      } else if (tile.kind === 'boost') {
        nextPos = (nextPos + 2) % BOARD_TILES.length;
        msg += ' (ขยับเพิ่มอีก 2 ช่อง!)';
      }

      const nextXp = accumXp + xpDelta;
      const nextPts = accumPts + ptsDelta;
      const nextTurns = turnsLeft - 1;

      setPosition(nextPos);
      setAccumXp(nextXp);
      setAccumPts(nextPts);
      setTurnsLeft(nextTurns);
      setEventLog(`${msg} (+${xpDelta} XP, +${ptsDelta} Pts)`);
      setRolling(false);

      if (nextTurns <= 0) {
        setTimeout(() => {
          setPhase('result');
          recordMiniGameResult({
            game: 'roll-dice',
            score: nextXp + nextPts,
            xpReward: nextXp,
            pointsReward: nextPts,
            label: 'ROLL THE DICE',
          });
        }, 500);
      }
    }, 360);
  };

  return (
    <div className="bg-white dark:bg-[#161322] border border-[#E6E0F6] dark:border-[#2C2645] rounded-2xl p-5 sm:p-6 max-w-2xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#ECE8F7] dark:border-[#2B2542]">
        <div className="flex items-center gap-2">
          <Dices className="w-5 h-5 text-[#6D4AFF]" />
          <h2 className="text-lg font-bold text-[#22212A] dark:text-white">ROLL THE DICE</h2>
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
              ทอยลูกเต๋า 5 รอบเพื่อเดินบนกระดาน 12 ช่องพิเศษ แต่ละช่องมีโบนัส XP, DICE Points, หีบสมบัติ หรือช่องเร่งความเร็วรอคุณอยู่!
            </p>
          </div>
          <button
            type="button"
            onClick={startBoard}
            className="w-full h-11 rounded-xl bg-[#6D4AFF] hover:bg-[#5B39EE] text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4" />
            <span>เริ่มทอยลูกเต๋า</span>
          </button>
        </div>
      )}

      {phase === 'playing' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs font-mono text-[#5B5278] dark:text-[#CEC8E6] tabular-nums">
            <span>เหลือโอกาสทอย: {turnsLeft} ตา</span>
            <span>
              สะสม: +{accumXp} XP · +{accumPts} Pts
            </span>
          </div>

          {/* 12-Tile Board Grid */}
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
            {BOARD_TILES.map((tile) => {
              const active = tile.index === position;
              return (
                <div
                  key={tile.index}
                  className={`rounded-xl border-2 p-3 transition-all flex flex-col justify-between min-h-[72px] ${
                    active
                      ? 'border-[#6D4AFF] bg-[#F3EEFF] dark:bg-[#2A204C] shadow-sm scale-[1.02]'
                      : 'border-[#EAE4FA] dark:border-[#2C2545] bg-[#FAF8FF] dark:bg-[#1B172B]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: tile.color }}
                    />
                    {active && (
                      <span className="px-1.5 py-0.5 rounded bg-[#6D4AFF] text-white text-[9px] font-bold">
                        YOU
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-bold text-[#22212A] dark:text-white">{tile.label}</p>
                </div>
              );
            })}
          </div>

          <div className="rounded-xl bg-[#FAF8FF] dark:bg-[#1E1A30] border border-[#ECE7FA] dark:border-[#2E2748] p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className={`w-12 h-12 rounded-xl bg-[#6D4AFF] text-white font-mono font-bold text-xl flex items-center justify-center shadow-md ${
                  rolling ? 'animate-spin' : ''
                }`}
              >
                {lastRoll}
              </div>
              <p className="text-xs sm:text-sm font-medium text-[#22212A] dark:text-white">
                {eventLog}
              </p>
            </div>
            <button
              type="button"
              disabled={rolling || turnsLeft <= 0}
              onClick={rollNow}
              className="h-10 px-5 rounded-xl bg-[#6D4AFF] hover:bg-[#5B39EE] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{rolling ? 'กำลังทอย...' : 'ทอยลูกเต๋า'}</span>
            </button>
          </div>
        </div>
      )}

      {phase === 'result' && (
        <div className="text-center py-6 space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#F3EEFF] dark:bg-[#261E45] flex items-center justify-center text-[#6D4AFF]">
            <Trophy className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h3 className="text-xl font-bold text-[#22212A] dark:text-white">จบกระดาน ROLL THE DICE!</h3>
            <p className="text-sm font-bold text-[#6D4AFF] dark:text-[#B9A7FF] tabular-nums">
              ได้รับรางวัลรวม +{accumXp} XP · +{accumPts} DICE Points
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={startBoard}
              className="h-10 px-5 rounded-xl bg-[#6D4AFF] hover:bg-[#5B39EE] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>ทอยรอบใหม่</span>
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
