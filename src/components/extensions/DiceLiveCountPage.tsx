import { motion } from 'motion/react';
import { Activity, ArrowLeft, Wrench } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { DiceMark } from '../DiceMark';
import { ExtensionHeaderBar } from './ExtensionHeaderBar';

interface DiceLiveCountPageProps {
  onNavigate: (path: string) => void;
}

export function DiceLiveCountPage({ onNavigate }: DiceLiveCountPageProps) {
  const { isEn } = useLanguage();

  return (
    <section className="pt-20 sm:pt-28 pb-12 sm:pb-16">
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 space-y-6 sm:space-y-8">
        <ExtensionHeaderBar activeSlug="dice-live-count" onNavigate={onNavigate} />

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="space-y-1.5 max-w-2xl"
        >
          <p className="inline-flex items-center gap-2 text-[11px] sm:text-xs font-semibold tracking-wider text-sky-600 dark:text-sky-400">
            <DiceMark className="w-4 h-4" pips={2} colorful />
            <span>EXTENSION · REAL-TIME VIEW &amp; FOLLOWER PULSE</span>
          </p>
          <h1 className="text-xl sm:text-3xl font-bold tracking-tight flex items-center gap-2.5 text-[#22212A] dark:text-[#F4F3F8]">
            <Activity className="w-6 h-6 sm:w-7 sm:h-7 text-sky-500" />
            <span>DICE LIVE COUNT</span>
          </h1>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.06 }}
          className="rounded-2xl sm:rounded-3xl border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#15131E] p-6 sm:p-12 text-center space-y-4 sm:space-y-5 shadow-xs max-w-3xl mx-auto"
        >
          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl sm:rounded-3xl bg-sky-50 dark:bg-sky-950/50 text-sky-600 dark:text-sky-300 mx-auto inline-flex items-center justify-center">
            <Wrench className="w-6 h-6 sm:w-7 sm:h-7" />
          </div>
          <div className="space-y-2">
            <h2 className="text-lg sm:text-2xl font-bold text-[#22212A] dark:text-[#F4F3F8]">
              {isEn
                ? 'Nong Web-PRIZE is polishing DICE LIVE COUNT!'
                : 'น้องเว็บไพรซ์กำลังพัฒนา DICE LIVE COUNT เพิ่มเติมอยู่ค้าบ'}
            </h2>
            <p className="text-xs sm:text-sm text-[#777584] dark:text-[#A19DB2] leading-relaxed">
              {isEn
                ? 'We are upgrading DICE LIVE COUNT to connect real-time milestones cleanly for P\'PRIZE.'
                : 'ทีมงานและน้องเว็บไพรซ์กำลังพัฒนาให้ดูยอดวิวและสถิติแบบเรียลไทม์ได้ลื่นไหลยิ่งขึ้น อดใจรออีกนิดน้าค้าบ'}
            </p>
          </div>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('/extension')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-[#DFD6FF]/85 dark:border-[#392E63] bg-[#EFEAFF]/80 dark:bg-[#251D40]/80 text-xs font-semibold text-[#4930A8] dark:text-[#EFEAFF] hover:bg-[#E4DBFF]/90 cursor-pointer transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{isEn ? 'Back to Extensions' : 'กลับไปหน้า Extension'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#6D4AFF]/90 hover:bg-[#5B3DF5] text-white text-xs font-semibold cursor-pointer transition-colors"
            >
              <span>{isEn ? 'Back to Home' : 'กลับหน้าแรก'}</span>
            </button>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
