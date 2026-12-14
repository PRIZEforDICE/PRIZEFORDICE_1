import { motion } from 'motion/react';
import { ArrowLeft, Mail } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { DicePrismStrip } from './DiceMark';
import { PageCustomBlocks, usePageContent } from './PageCustomBlocks';

interface LetterToSonrayPageProps {
  onNavigate: (path: string) => void;
}

export function LetterToSonrayPage({ onNavigate }: LetterToSonrayPageProps) {
  const { isEn } = useLanguage();
  const pageContent = usePageContent('letter-to-sonray', {
    eyebrow: 'LETTER TO SONRAY',
    heading: isEn ? "P'PRIZE's Letter to SONRAY" : 'จดหมายน้อยจากพี่ไพรซ์ถึงซันเรย์ค้าบ',
  });

  if (pageContent.isHidden) return null;

  return (
    <section className="pt-20 sm:pt-28 pb-14 sm:pb-20 min-h-[70vh]">
      <div className="max-w-5xl mx-auto px-3.5 sm:px-6 space-y-6 sm:space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-full bg-[#EFEAFF]/80 dark:bg-[#2A214B]/75 hover:bg-[#E2D8FF] text-[#4930A8] dark:text-[#EFEAFF] border border-[#6D4AFF]/25 backdrop-blur-md text-[11px] sm:text-xs font-semibold transition-all cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{isEn ? 'Back to Home' : 'กลับหน้าหลัก'}</span>
          </button>
          <DicePrismStrip size="xs" />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28 }}
          className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-white/80 dark:bg-[#15131E]/80 backdrop-blur-xl border border-[#E2DCFF] dark:border-[#2C2645] p-5 sm:p-9 space-y-2.5 sm:space-y-3 shadow-[0_20px_54px_-24px_rgba(109,74,255,0.2)]"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 inset-x-0 h-1.5 bg-[linear-gradient(to_right,#6D4AFF,#0EA5E9,#F43F5E,#10B981)]"
          />
          {pageContent.eyebrow && (
            <div className="inline-flex items-center gap-2 text-[11px] sm:text-xs font-semibold uppercase tracking-widest text-[#6D4AFF] dark:text-[#B9A7FF] pt-1">
              <Mail className="w-4 h-4" />
              <span>{pageContent.eyebrow}</span>
            </div>
          )}
          <h1 className="text-xl sm:text-4xl font-bold tracking-tight text-[#22212A] dark:text-[#F4F3F8]">
            {pageContent.heading}
          </h1>
          {pageContent.subtitle && (
            <p className="text-sm sm:text-base font-medium text-[#4930A8] dark:text-[#D5C9FF] leading-relaxed">
              {pageContent.subtitle}
            </p>
          )}
          {pageContent.description && (
            <p className="text-xs sm:text-sm text-[#777584] dark:text-[#A19DB2] leading-relaxed">
              {pageContent.description}
            </p>
          )}
        </motion.div>

        <PageCustomBlocks
          pageKey="letter-to-sonray"
          onNavigate={onNavigate}
          className="!px-0 !max-w-none"
        />
      </div>
    </section>
  );
}
