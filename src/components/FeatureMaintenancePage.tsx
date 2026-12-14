import { ArrowLeft, Image as ImageIcon, Sparkles, Wrench } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

interface FeatureMaintenancePageProps {
  feature: 'little-galaxy' | 'gallery';
  onNavigateHome: () => void;
  isAdminAuthenticated?: boolean;
  onAdminPreviewFeature?: () => void;
}

export function FeatureMaintenancePage({
  feature,
  onNavigateHome,
  isAdminAuthenticated = false,
  onAdminPreviewFeature,
}: FeatureMaintenancePageProps) {
  const { isEn } = useLanguage();

  const isGalaxy = feature === 'little-galaxy';
  const featureName = isGalaxy ? 'A Little Galaxy' : 'Gallery';
  const subtitle = isGalaxy
    ? isEn
      ? 'A Little Galaxy for DICE is temporarily unavailable while we prepare and improve the experience.'
      : 'ระบบหน้า A Little Galaxy กำลังอยู่ระหว่างการอัปเดตและปรับปรุงประสิทธิภาพ เพื่อประสบการณ์ใช้งานที่ดียิ่งขึ้น'
    : isEn
      ? 'The PRIZE Gallery is temporarily unavailable while we organize and upgrade the media library.'
      : 'ระบบคลังภาพและวิดีโอ Gallery กำลังอยู่ระหว่างการอัปเดตและจัดระเบียบข้อมูลเพื่อการใช้งานที่ราบรื่นยิ่งขึ้น';

  return (
    <section
      aria-labelledby="feature-maintenance-heading"
      className="min-h-[76vh] flex items-center justify-center pt-28 pb-20 px-4 sm:px-6"
    >
      <div className="w-full max-w-2xl rounded-3xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] shadow-[0_24px_60px_-24px_rgba(34,33,42,0.14)] dark:shadow-[0_24px_60px_-24px_rgba(0,0,0,0.65)] overflow-hidden">
        <div
          aria-hidden="true"
          className="h-[3px] w-full bg-[linear-gradient(to_right,#6D4AFF,#D946EF,#0EA5E9,#F43F5E)]"
        />
        <div className="p-7 sm:p-11 space-y-6 text-center">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-[#F1ECFF] dark:bg-[#221B3A] border border-[#E2DCFF] dark:border-[#342C54] text-[#6D4AFF] dark:text-[#B9A7FF] flex items-center justify-center">
            {isGalaxy ? <Sparkles className="w-7 h-7" /> : <ImageIcon className="w-7 h-7" />}
          </div>

          <div className="space-y-3">
            <p className="inline-flex items-center justify-center gap-1.5 text-xs font-bold tracking-[0.18em] uppercase text-[#6D4AFF] dark:text-[#B9A7FF]">
              <Wrench className="w-3.5 h-3.5" />
              <span>{featureName}</span>
            </p>
            <h1
              id="feature-maintenance-heading"
              className="text-2xl sm:text-3xl font-bold tracking-tight text-[#22212A] dark:text-[#F4F3F8] leading-snug [text-wrap:balance]"
            >
              {isEn
                ? 'Sorry for the inconvenience, this page is currently under maintenance.'
                : 'ขออภัยในความไม่สะดวก อยู่ในระหว่างการปรับปรุง'}
            </h1>
            <p className="text-sm sm:text-base text-[#5E5B6B] dark:text-[#A19DB2] leading-relaxed max-w-lg mx-auto">
              {subtitle}
            </p>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onNavigateHome}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 rounded-full bg-[#6D4AFF] hover:bg-[#5734E6] text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{isEn ? 'Back to Home' : 'กลับสู่หน้าหลัก'}</span>
            </button>

            {isAdminAuthenticated && onAdminPreviewFeature && (
              <button
                type="button"
                onClick={onAdminPreviewFeature}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-full border border-[#DFD6FF] dark:border-[#342C54] bg-[#EFEAFF] dark:bg-[#221B3A] text-[#4930A8] dark:text-[#D5C9FF] text-xs sm:text-sm font-semibold hover:bg-[#E4DBFF] dark:hover:bg-[#2C234B] transition-colors cursor-pointer"
              >
                <span>{isEn ? 'Preview Page (Admin)' : 'ดูหน้าจริง (แอดมิน)'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
