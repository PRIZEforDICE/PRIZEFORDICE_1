import { useMemo, useState } from 'react';
import { ArrowLeft, CheckCircle2, HelpCircle, Play, RotateCcw, Trophy, XCircle } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import type { QuizCategory } from '../types/gameWorld';
import { gameAudio } from '../utils/gameAudio';

const CATEGORIES: Array<'All' | QuizCategory> = ['All', 'Members', 'Music', 'History', 'PRIZE Fandom'];

export function QuizGame({ onExit }: { onExit: () => void }) {
  const catalog = useGameStore((s) => s.catalog);
  const recordMiniGameResult = useGameStore((s) => s.recordMiniGameResult);

  const [phase, setPhase] = useState<'intro' | 'playing' | 'result'>('intro');
  const [category, setCategory] = useState<'All' | QuizCategory>('All');
  const [questions, setQuestions] = useState(catalog.quizQuestions);
  const [index, setIndex] = useState(0);
  const [pickedChoice, setPickedChoice] = useState<number | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [earned, setEarned] = useState({ xp: 0, pts: 0 });

  const availablePool = useMemo(() => {
    const published = catalog.quizQuestions.filter((q) => q.published);
    return category === 'All' ? published : published.filter((q) => q.category === category);
  }, [catalog.quizQuestions, category]);

  const startQuiz = () => {
    const pool = [...availablePool];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    setQuestions(pool.slice(0, Math.min(6, pool.length)));
    setIndex(0);
    setPickedChoice(null);
    setCorrectCount(0);
    setPhase('playing');
    gameAudio.playClick();
  };

  const current = questions[index];

  const handleSelectChoice = (choiceIdx: number) => {
    if (pickedChoice !== null || !current) return;
    setPickedChoice(choiceIdx);
    const isCorrect = choiceIdx === current.correctIndex;
    if (isCorrect) {
      setCorrectCount((c) => c + 1);
      gameAudio.playSuccess();
    } else {
      gameAudio.playError();
    }
  };

  const handleNext = () => {
    if (index + 1 < questions.length) {
      setIndex((i) => i + 1);
      setPickedChoice(null);
      gameAudio.playClick();
    } else {
      const finalScore = correctCount * 100;
      const xp = Math.max(20, 20 + correctCount * 12);
      const pts = Math.max(25, 25 + correctCount * 18);
      setEarned({ xp, pts });
      setPhase('result');
      recordMiniGameResult({
        game: 'quiz',
        score: finalScore,
        xpReward: xp,
        pointsReward: pts,
        label: `DICE QUIZ (${correctCount}/${questions.length})`,
      });
    }
  };

  return (
    <div className="bg-white dark:bg-[#161322] border border-[#E6E0F6] dark:border-[#2C2645] rounded-2xl p-5 sm:p-6 max-w-2xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#ECE8F7] dark:border-[#2B2542]">
        <div className="flex items-center gap-2">
          <HelpCircle className="w-5 h-5 text-[#6D4AFF]" />
          <h2 className="text-lg font-bold text-[#22212A] dark:text-white">DICE QUIZ</h2>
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
              ตอบคำถามทดสอบความรู้เกี่ยวกับสมาชิก ผลงานเพลง ประวัติวง DICE และชุมชน PRIZE จากคลังคำถามที่แอดมินดูแล ตอบถูกทุกข้อรับโบนัส XP และ DICE Points เพิ่มขึ้น
            </p>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-bold text-[#4930A8] dark:text-[#D5C9FF]">
              เลือกหมวดคำถาม ({availablePool.length} ข้อพร้อมเล่น)
            </p>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                    category === cat
                      ? 'bg-[#6D4AFF] text-white'
                      : 'bg-[#F3EEFF] dark:bg-[#231C3E] text-[#4930A8] dark:text-[#D5C9FF]'
                  }`}
                >
                  {cat === 'All' ? 'ทุกหมวดหมู่' : cat}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            disabled={availablePool.length === 0}
            onClick={startQuiz}
            className="w-full h-11 rounded-xl bg-[#6D4AFF] hover:bg-[#5B39EE] text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4" />
            <span>เริ่มตอบคำถาม DICE QUIZ</span>
          </button>
        </div>
      )}

      {phase === 'playing' && current && (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs font-mono text-[#6B6487] dark:text-[#B9B0D6] tabular-nums">
            <span>
              ข้อที่ {index + 1} / {questions.length} · {current.category}
            </span>
            <span>ตอบถูกแล้ว: {correctCount}</span>
          </div>

          <h3 className="text-base sm:text-lg font-bold text-[#22212A] dark:text-white leading-snug">
            {current.prompt}
          </h3>

          <div className="space-y-2.5">
            {current.choices.map((choice, cIdx) => {
              const isPicked = pickedChoice === cIdx;
              const isCorrect = cIdx === current.correctIndex;
              let cls =
                'border-[#E6E0F6] dark:border-[#2C2645] bg-[#FAF8FF] dark:bg-[#1E1A30] hover:border-[#6D4AFF]';
              if (pickedChoice !== null) {
                if (isCorrect) {
                  cls = 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200';
                } else if (isPicked) {
                  cls = 'border-rose-400 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200';
                }
              }

              return (
                <button
                  key={cIdx}
                  type="button"
                  disabled={pickedChoice !== null}
                  onClick={() => handleSelectChoice(cIdx)}
                  className={`w-full rounded-xl border p-3.5 text-left text-xs sm:text-sm font-medium flex items-center justify-between gap-2 cursor-pointer transition-colors ${cls}`}
                >
                  <span>{choice}</span>
                  {pickedChoice !== null && isCorrect && (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  )}
                  {pickedChoice !== null && isPicked && !isCorrect && (
                    <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          {pickedChoice !== null && (
            <div className="rounded-xl bg-[#F4F0FF] dark:bg-[#241D40] border border-[#DFD6FF] dark:border-[#362C5E] p-3.5 space-y-3">
              <p className="text-xs text-[#433384] dark:text-[#DFD5FF] leading-relaxed">
                {current.explanation}
              </p>
              <button
                type="button"
                onClick={handleNext}
                className="w-full h-10 rounded-lg bg-[#6D4AFF] hover:bg-[#5B39EE] text-white text-xs font-bold cursor-pointer"
              >
                {index + 1 < questions.length ? 'ข้อถัดไป' : 'ดูผลคะแนน'}
              </button>
            </div>
          )}
        </div>
      )}

      {phase === 'result' && (
        <div className="text-center py-6 space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#F3EEFF] dark:bg-[#261E45] flex items-center justify-center text-[#6D4AFF]">
            <Trophy className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h3 className="text-xl font-bold text-[#22212A] dark:text-white">สรุปผล DICE QUIZ</h3>
            <p className="text-xs text-[#777584] dark:text-[#A19DB2] font-mono tabular-nums">
              ตอบถูก {correctCount} จาก {questions.length} ข้อ · คะแนน {correctCount * 100}
            </p>
            <p className="text-sm font-bold text-[#6D4AFF] dark:text-[#B9A7FF] tabular-nums">
              ได้รับ +{earned.xp} XP · +{earned.pts} DICE Points
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={startQuiz}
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
