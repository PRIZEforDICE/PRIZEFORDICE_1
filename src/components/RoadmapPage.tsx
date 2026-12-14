import { motion } from 'motion/react';
import { resolveAppAssetUrl, resolveOptimizedImageUrl } from '../utils/assetUrl';
import { PageCustomBlocks, usePageContent } from './PageCustomBlocks';

interface RoadmapPageProps {
  onNavigate?: (path: string) => void;
}

export function RoadmapPage(props: RoadmapPageProps) {
  const pageContent = usePageContent('roadmap', {
    eyebrow: 'DICE ROADMAP',
    heading: 'มาส่องแผนเดินทางของน้องไดซ์ (DICE Roadmap) กันค้าบ',
    subtitle: 'น้องเว็บไพรซ์รวมภาพรวมโปรเจกต์และก้าวสำคัญของน้องไดซ์มาให้พี่ไพรซ์เช็กกันแบบชัด ๆ เลยค้าบ',
  });
  if (pageContent.isHidden) return null;

  return (
    <section className="pt-20 sm:pt-28 pb-12 sm:pb-16">
      <div className="max-w-4xl mx-auto px-3.5 sm:px-6 space-y-5 sm:space-y-6">
        <div className="space-y-1">
          <p className="text-[11px] sm:text-xs font-semibold tracking-wider uppercase text-[#6D4AFF] dark:text-[#B9A7FF]">
            {pageContent.eyebrow}
          </p>
          <h1 className="text-xl sm:text-3xl font-bold text-[#22212A] dark:text-[#F4F3F8]">
            {pageContent.heading}
          </h1>
          {pageContent.subtitle && (
            <p className="text-xs sm:text-sm text-[#777584] dark:text-[#A19DB2]">{pageContent.subtitle}</p>
          )}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 12, scale: 0.99 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
          className="overflow-hidden rounded-2xl sm:rounded-3xl border border-[#E6E3EF] dark:border-[#282438] bg-white/80 dark:bg-[#15131E]/80 shadow-[0_24px_60px_-20px_rgba(109,74,255,0.22)]"
        >
          <img
            src={resolveOptimizedImageUrl('/assets/aistudio/ROADMAP_c21460b4.jpg', 1600)}
            alt="DICE 2027 Roadmap"
            loading="eager"
            fetchPriority="high"
            decoding="async"
            onError={(e) => {
              const el = e.currentTarget;
              const direct = resolveAppAssetUrl('/assets/aistudio/ROADMAP_c21460b4.jpg');
              if (el.dataset.fb !== '1' && direct && el.src !== direct) {
                el.dataset.fb = '1';
                el.src = direct;
              }
            }}
            className="w-full h-auto block object-contain"
          />
        </motion.div>

        <PageCustomBlocks pageKey="roadmap" onNavigate={props.onNavigate} />
      </div>
    </section>
  );
}
