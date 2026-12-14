import { ArrowRight, Dices, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { prefetchGalaxyMessages } from '../services/galaxyApi';

interface LittleGalaxyShowcaseProps {
  onEnterGalaxy: () => void;
}

const GALAXY_STARS_DECOR = [
  { cx: 90, cy: 56, r: 2.4, opacity: 0.78 },
  { cx: 210, cy: 96, r: 1.7, opacity: 0.52 },
  { cx: 780, cy: 72, r: 2.5, opacity: 0.82 },
  { cx: 880, cy: 136, r: 1.9, opacity: 0.55 },
  { cx: 140, cy: 272, r: 1.9, opacity: 0.6 },
  { cx: 280, cy: 312, r: 1.5, opacity: 0.45 },
  { cx: 760, cy: 296, r: 2.4, opacity: 0.72 },
  { cx: 890, cy: 328, r: 1.7, opacity: 0.5 },
  { cx: 460, cy: 48, r: 1.7, opacity: 0.48 },
  { cx: 540, cy: 344, r: 1.9, opacity: 0.5 },
];

export function LittleGalaxyShowcase({ onEnterGalaxy }: LittleGalaxyShowcaseProps) {
  const { isEn } = useLanguage();
  const sectionRef = useRef<HTMLElement>(null);
  const preloadedRef = useRef(false);

  const preloadGalaxy = () => {
    if (preloadedRef.current) return;
    preloadedRef.current = true;
    void import('./galaxy/LittleGalaxyPage');
    void prefetchGalaxyMessages(150);
  };

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          preloadGalaxy();
          io.disconnect();
        }
      },
      { rootMargin: '220px 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <section
      ref={sectionRef}
      aria-label="A Little Galaxy for DICE"
      className="pfd-cv-section py-6 sm:py-10 px-3.5 sm:px-6"
    >
      <div className="max-w-7xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.12 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          onMouseEnter={preloadGalaxy}
          onTouchStart={preloadGalaxy}
          onFocusCapture={preloadGalaxy}
          className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-[radial-gradient(ellipse_at_top,#1D1148_0%,#0E0728_52%,#050212_100%)] border border-[#433185]/80 text-white px-5 py-12 sm:px-10 sm:py-16 lg:py-20 shadow-[0_26px_72px_-20px_rgba(37,20,96,0.68)]"
        >
          {/* Ambient Nebula Clouds */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-28 left-1/2 -translate-x-1/2 w-[560px] h-[320px] rounded-full opacity-65 bg-[radial-gradient(circle,rgba(139,92,246,0.34)_0%,rgba(109,74,255,0.12)_48%,transparent_74%)]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-28 right-8 w-[340px] h-[340px] rounded-full opacity-45 bg-[radial-gradient(circle,rgba(56,189,248,0.2)_0%,rgba(167,139,250,0.08)_50%,transparent_72%)]"
          />

          {/* Subtle Concentric Orbital Rings */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-35"
          >
            <div className="w-[340px] h-[160px] sm:w-[540px] sm:h-[230px] rounded-[100%] border border-[#DDD6FE]/25 -rotate-6" />
            <div className="absolute w-[480px] h-[220px] sm:w-[760px] sm:h-[320px] rounded-[100%] border border-dashed border-[#C4B5FD]/20 -rotate-6" />
          </div>

          {/* Static Twinkle Field */}
          <svg
            aria-hidden="true"
            viewBox="0 0 1000 400"
            preserveAspectRatio="xMidYMid slice"
            className="pointer-events-none absolute inset-0 w-full h-full"
          >
            {GALAXY_STARS_DECOR.map((st, idx) => (
              <circle
                key={idx}
                cx={st.cx}
                cy={st.cy}
                r={st.r}
                fill="#EDE9FE"
                opacity={st.opacity}
              />
            ))}
          </svg>

          {/* Centered Minimal Prompt & Galaxy CTA */}
          <div className="relative z-10 max-w-2xl mx-auto text-center space-y-5 sm:space-y-6">
            <div className="inline-flex items-center justify-center gap-2 text-[11px] sm:text-xs font-medium tracking-[0.22em] uppercase text-[#C9BAFF]/90">
              <Dices className="w-4 h-4 text-[#C4B5FD] shrink-0" />
              <span>A Little Galaxy for DICE</span>
            </div>

            <h2 className="text-xl sm:text-3xl lg:text-4xl font-semibold tracking-tight text-white leading-snug [text-wrap:balance]">
              {isEn
                ? "Is there anything P'PRIZE would like to tell DICE?"
                : 'พี่ไพรซ์มีอะไรอยากจะบอกน้องไดซ์ไหมคะ'}
            </h2>

            <div className="pt-1 flex justify-center">
              <button
                type="button"
                onClick={onEnterGalaxy}
                className="inline-flex items-center gap-2.5 px-6 py-3 sm:px-7 sm:py-3.5 rounded-full bg-gradient-to-r from-[#7C5CFF] via-[#6D4AFF] to-[#5B35F0] hover:from-[#8C70FF] hover:to-[#6D4AFF] text-white text-xs sm:text-sm font-semibold shadow-[0_14px_34px_-10px_rgba(124,92,255,0.8)] ring-1 ring-white/25 transition-all hover:-translate-y-0.5 active:scale-[0.99] cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>{isEn ? 'Enter Little Galaxy' : 'เข้าสู่ Little Galaxy'}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
