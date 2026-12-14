import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Download,
  Lock,
  Monitor,
  MoreVertical,
  PlusSquare,
  Share,
  Smartphone,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { usePWAContext } from '../context/PWAInstallContext';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import type { InstallPlatform } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'dropdown-item' | 'mobile-drawer' | 'footer';
  onAfterClick?: () => void;
  className?: string;
}

export function PWAInstallButton({
  variant = 'footer',
  onAfterClick,
  className = '',
}: PWAInstallButtonProps) {
  const { lang } = useLanguage();
  const { isStandalone, triggerInstall } = usePWAContext();

  if (isStandalone) {
    return null;
  }

  const label =
    lang === 'th' ? 'ติดตั้งแอป PRIZE FOR DICE' : 'Install PRIZE FOR DICE App';

  const handleClick = () => {
    onAfterClick?.();
    void triggerInstall();
  };

  if (variant === 'dropdown-item') {
    return (
      <button
        type="button"
        onClick={handleClick}
        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-full text-xs font-semibold text-[#22212A] dark:text-[#F4F3F8] hover:bg-[#EFEAFF]/80 dark:hover:bg-[#2A214B]/75 hover:text-[#4930A8] dark:hover:text-[#D5C9FF] transition-colors cursor-pointer ${className}`}
      >
        <Smartphone className="w-4 h-4 text-[#6F35B5] dark:text-[#B9A7FF] shrink-0" />
        <span className="truncate">{label}</span>
      </button>
    );
  }

  if (variant === 'mobile-drawer') {
    return (
      <button
        type="button"
        onClick={handleClick}
        className={`w-full min-h-[44px] py-2.5 px-4 rounded-full border border-[#6F35B5]/30 dark:border-[#9E87FF]/35 bg-[#EFEAFF]/90 dark:bg-[#241C42]/90 hover:bg-[#E4DCFF] dark:hover:bg-[#312659] text-[#4930A8] dark:text-[#EFEAFF] text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer ${className}`}
      >
        <span className="inline-flex items-center gap-2 truncate">
          <Download className="w-4 h-4 text-[#6F35B5] dark:text-[#B9A7FF] shrink-0" />
          <span className="truncate">{label}</span>
        </span>
        <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className={`inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-full bg-[#6F35B5] hover:bg-[#5E2A9D] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer whitespace-nowrap ${className}`}
    >
      <Smartphone className="w-3.5 h-3.5 shrink-0" />
      <span>{label}</span>
    </button>
  );
}

export function PWAInstallGuideModal() {
  const { lang } = useLanguage();
  const { isGuideOpen, closeGuide, platform, isIOSSafari } = usePWAContext();
  const [selectedTab, setSelectedTab] = useState<InstallPlatform>(platform);

  useEffect(() => {
    if (isGuideOpen) {
      setSelectedTab(platform);
    }
  }, [isGuideOpen, platform]);

  useEffect(() => {
    if (!isGuideOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeGuide();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isGuideOpen, closeGuide]);

  const isThai = lang === 'th';

  return (
    <AnimatePresence>
      {isGuideOpen && (
        <motion.div
          key="pwa-install-guide-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) closeGuide();
          }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#090810]/65 backdrop-blur-sm p-3 sm:p-5 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
        >
          <motion.div
            key="pwa-install-guide-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pfd-pwa-guide-title"
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-3xl bg-white dark:bg-[#15131E] border border-[#E2DCFF] dark:border-[#2F274B] shadow-2xl p-5 sm:p-6 space-y-4 text-[#22212A] dark:text-[#F4F3F8]"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 rounded-2xl border border-[#E2DCFF] dark:border-[#2F274B] bg-white overflow-hidden shrink-0 flex items-center justify-center">
                  <img
                    src="/pwa-192x192.png"
                    alt="PRIZE FOR DICE"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <h2
                    id="pfd-pwa-guide-title"
                    className="text-base font-bold text-[#22212A] dark:text-[#F4F3F8] truncate"
                  >
                    {isThai
                      ? 'วิธีติดตั้งแอป PRIZE FOR DICE'
                      : 'How to Install PRIZE FOR DICE'}
                  </h2>
                  <p className="text-xs text-[#777584] dark:text-[#A19DB2] mt-0.5">
                    {isThai
                      ? 'ไม่ต้องโหลดผ่าน App Store / Play Store — เปิดใช้งานจากหน้าจอโฮมได้ทันที'
                      : 'No App Store needed — launch directly from your Home Screen'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={closeGuide}
                aria-label={isThai ? 'ปิดหน้าต่าง' : 'Close dialog'}
                className="w-10 h-10 rounded-full flex items-center justify-center bg-[#EFEAFF] dark:bg-[#241C42] text-[#4930A8] dark:text-[#D5C9FF] hover:bg-[#E2D8FF] dark:hover:bg-[#312659] transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Platform Switcher Tabs */}
            <div
              role="tablist"
              aria-label={isThai ? 'เลือกอุปกรณ์ของคุณ' : 'Select your device'}
              className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[#F4F1FF] dark:bg-[#1E1933] border border-[#E4DCFF] dark:border-[#2E264C]"
            >
              {(
                [
                  {
                    id: 'ios' as const,
                    label: 'iPhone / iPad',
                  },
                  {
                    id: 'android' as const,
                    label: 'Android',
                  },
                  {
                    id: 'desktop' as const,
                    label: isThai ? 'คอมพิวเตอร์' : 'Desktop',
                  },
                ]
              ).map((tab) => {
                const active = selectedTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedTab(tab.id)}
                    className={`min-h-[38px] px-2 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#6F35B5] text-white shadow-xs'
                        : 'text-[#545066] dark:text-[#A19DB2] hover:text-[#22212A] dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {selectedTab === 'ios' ? (
              <div className="space-y-3.5">
                {platform === 'ios' && !isIOSSafari && (
                  <div className="rounded-2xl border border-amber-300/70 dark:border-amber-500/40 bg-amber-50/90 dark:bg-amber-950/35 px-3.5 py-2.5 text-xs text-amber-950 dark:text-amber-100 leading-relaxed">
                    <span className="font-bold">
                      {isThai ? 'สำคัญ (เปิดจากในแอปอื่น): ' : 'Important: '}
                    </span>
                    {isThai
                      ? 'หากคุณเปิดลิงก์จาก LINE, Instagram, X หรือ Facebook ปุ่มแชร์จะไม่มีเมนูติดตั้ง ให้กด ⋯ หรือไอคอนเข็มทิศ แล้วเลือก "เปิดใน Safari" ก่อน'
                      : 'If opened inside LINE, Instagram, X, or Facebook, tap the menu/compass icon and choose "Open in Safari" first.'}
                  </div>
                )}

                {/* Visual Pointer Diagram for iOS Safari */}
                <div className="rounded-2xl border border-[#DFD6FF] dark:border-[#342B56] bg-[#FAF8FF] dark:bg-[#191529] p-3.5 space-y-2.5">
                  <p className="text-[11px] font-bold text-[#4930A8] dark:text-[#D5C9FF]">
                    {isThai
                      ? 'ตำแหน่งปุ่มบนหน้าจอ iPhone (Safari)'
                      : 'Where to tap on iPhone Safari'}
                  </p>

                  <div className="rounded-xl border border-[#E4DEFA] dark:border-[#2C2449] bg-white dark:bg-[#100E18] p-2.5 space-y-2">
                    <div className="flex items-center justify-center gap-1.5 rounded-lg bg-[#F4F3F8] dark:bg-[#1C1829] px-3 py-1.5 text-[11px] text-[#545066] dark:text-[#B9B3CC]">
                      <Lock className="w-3 h-3 shrink-0" />
                      <span className="font-medium">prizefordice.com</span>
                    </div>

                    <div className="flex items-center justify-between px-2 pt-1 text-[#777584] dark:text-[#A19DB2]">
                      <ChevronLeft className="w-4 h-4 opacity-50" />
                      <ChevronRight className="w-4 h-4 opacity-35" />

                      <div className="relative flex flex-col items-center">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#6F35B5] text-white text-[10px] font-bold mb-1 shadow-xs whitespace-nowrap">
                          <span>{isThai ? 'กดปุ่มนี้' : 'Tap here'}</span>
                          <ArrowDown className="w-3 h-3" />
                        </span>
                        <div className="w-9 h-9 rounded-xl border-2 border-[#6F35B5] bg-[#EFEAFF] dark:bg-[#2B204F] text-[#6F35B5] dark:text-[#D5C9FF] flex items-center justify-center shadow-sm">
                          <Share className="w-4 h-4" />
                        </div>
                      </div>

                      <div className="w-4 h-4 rounded-sm border border-current opacity-40" />
                      <div className="w-4 h-4 rounded-sm border border-current opacity-40" />
                    </div>
                  </div>
                </div>

                {/* Numbered Detailed Steps for iOS */}
                <ol className="space-y-2.5 text-xs sm:text-[13px]">
                  <li className="flex items-start gap-3 rounded-2xl bg-[#F8F6FF] dark:bg-[#1B172A] border border-[#EAE4FF] dark:border-[#2C2545] p-3">
                    <span className="w-7 h-7 rounded-full bg-[#6F35B5] text-white text-xs font-bold flex items-center justify-center shrink-0">
                      1
                    </span>
                    <div className="space-y-0.5 min-w-0">
                      <p className="font-semibold">
                        {isThai
                          ? 'เปิดเว็บ prizefordice.com ด้วยแอป Safari'
                          : 'Open prizefordice.com in Safari'}
                      </p>
                      <p className="text-xs text-[#777584] dark:text-[#A19DB2] leading-relaxed">
                        {isThai
                          ? 'แนะนำให้เปิดจาก Safari โดยตรง (ไม่ใช่เบราว์เซอร์ในแอป LINE หรือ IG)'
                          : 'Make sure you are using Apple Safari directly.'}
                      </p>
                    </div>
                  </li>

                  <li className="flex items-start gap-3 rounded-2xl bg-[#F8F6FF] dark:bg-[#1B172A] border border-[#EAE4FF] dark:border-[#2C2545] p-3">
                    <span className="w-7 h-7 rounded-full bg-[#6F35B5] text-white text-xs font-bold flex items-center justify-center shrink-0">
                      2
                    </span>
                    <div className="space-y-0.5 min-w-0">
                      <p className="font-semibold flex items-center gap-1.5 flex-wrap">
                        <span>
                          {isThai
                            ? 'แตะไอคอน "แชร์" (รูปกล่องสี่เหลี่ยมมีลูกศรชี้ขึ้น)'
                            : 'Tap the Share icon (square with upward arrow)'}
                        </span>
                        <Share className="w-4 h-4 text-[#6F35B5] dark:text-[#B9A7FF] shrink-0" />
                      </p>
                      <p className="text-xs text-[#777584] dark:text-[#A19DB2] leading-relaxed">
                        {isThai
                          ? 'อยู่ตรงกลางแถบเครื่องมือด้านล่างหน้าจอ iPhone (หรือมุมขวาบนสำหรับ iPad)'
                          : 'Located at the bottom center toolbar on iPhone (or top right on iPad).'}
                      </p>
                    </div>
                  </li>

                  <li className="flex items-start gap-3 rounded-2xl bg-[#F8F6FF] dark:bg-[#1B172A] border border-[#EAE4FF] dark:border-[#2C2545] p-3">
                    <span className="w-7 h-7 rounded-full bg-[#6F35B5] text-white text-xs font-bold flex items-center justify-center shrink-0">
                      3
                    </span>
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <p className="font-semibold flex items-center gap-1.5 flex-wrap">
                        <span>
                          {isThai
                            ? 'เลื่อนหน้าต่างแชร์ขึ้น แล้วเลือก "เพิ่มลงในหน้าจอโฮม"'
                            : 'Scroll down and select "Add to Home Screen"'}
                        </span>
                      </p>
                      <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white dark:bg-[#12101B] border border-[#DCD2FF] dark:border-[#392E63] text-xs font-semibold text-[#4930A8] dark:text-[#D5C9FF]">
                        <PlusSquare className="w-4 h-4 text-[#6F35B5] dark:text-[#B9A7FF] shrink-0" />
                        <span>
                          {isThai
                            ? 'เพิ่มลงในหน้าจอโฮม (Add to Home Screen)'
                            : 'Add to Home Screen'}
                        </span>
                      </div>
                    </div>
                  </li>

                  <li className="flex items-start gap-3 rounded-2xl bg-[#F8F6FF] dark:bg-[#1B172A] border border-[#EAE4FF] dark:border-[#2C2545] p-3">
                    <span className="w-7 h-7 rounded-full bg-[#6F35B5] text-white text-xs font-bold flex items-center justify-center shrink-0">
                      4
                    </span>
                    <div className="space-y-0.5 min-w-0">
                      <p className="font-semibold">
                        {isThai
                          ? 'แตะคำว่า "เพิ่ม" (Add) ที่มุมขวาบน'
                          : 'Tap "Add" at the top-right corner'}
                      </p>
                      <p className="text-xs text-[#777584] dark:text-[#A19DB2] leading-relaxed">
                        {isThai
                          ? 'ไอคอนแอป PRIZE FOR DICE จะขึ้นบนหน้าจอโฮมทันที แตะเข้าใช้งานแบบเต็มจอได้เลย!'
                          : 'The PRIZE FOR DICE icon will appear on your Home Screen right away.'}
                      </p>
                    </div>
                  </li>
                </ol>
              </div>
            ) : selectedTab === 'android' ? (
              <div className="space-y-3.5">
                {/* Visual Pointer Diagram for Android Chrome */}
                <div className="rounded-2xl border border-[#DFD6FF] dark:border-[#342B56] bg-[#FAF8FF] dark:bg-[#191529] p-3.5 space-y-2.5">
                  <p className="text-[11px] font-bold text-[#4930A8] dark:text-[#D5C9FF]">
                    {isThai
                      ? 'ตำแหน่งปุ่มบนหน้าจอ Android (Google Chrome)'
                      : 'Where to tap on Android Chrome'}
                  </p>

                  <div className="rounded-xl border border-[#E4DEFA] dark:border-[#2C2449] bg-white dark:bg-[#100E18] p-2.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex-1 flex items-center gap-1.5 rounded-full bg-[#F4F3F8] dark:bg-[#1C1829] px-3 py-1.5 text-[11px] text-[#545066] dark:text-[#B9B3CC] min-w-0">
                        <Lock className="w-3 h-3 shrink-0" />
                        <span className="truncate font-medium">prizefordice.com</span>
                      </div>

                      <div className="flex flex-col items-end shrink-0">
                        <div className="w-9 h-9 rounded-xl border-2 border-[#6F35B5] bg-[#EFEAFF] dark:bg-[#2B204F] text-[#6F35B5] dark:text-[#D5C9FF] flex items-center justify-center shadow-sm">
                          <MoreVertical className="w-4 h-4" />
                        </div>
                      </div>
                    </div>

                    <div className="flex justify-end pr-0.5">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#6F35B5] text-white text-[10px] font-bold shadow-xs whitespace-nowrap">
                        <ArrowUp className="w-3 h-3" />
                        <span>{isThai ? 'กดปุ่มจุด 3 จุดตรงมุมขวาบน' : 'Tap ⋮ top-right'}</span>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Numbered Detailed Steps for Android */}
                <ol className="space-y-2.5 text-xs sm:text-[13px]">
                  <li className="flex items-start gap-3 rounded-2xl bg-[#F8F6FF] dark:bg-[#1B172A] border border-[#EAE4FF] dark:border-[#2C2545] p-3">
                    <span className="w-7 h-7 rounded-full bg-[#6F35B5] text-white text-xs font-bold flex items-center justify-center shrink-0">
                      1
                    </span>
                    <div className="space-y-0.5 min-w-0">
                      <p className="font-semibold">
                        {isThai
                          ? 'เปิดผ่าน Google Chrome (หรือ Microsoft Edge)'
                          : 'Open prizefordice.com in Google Chrome'}
                      </p>
                      <p className="text-xs text-[#777584] dark:text-[#A19DB2] leading-relaxed">
                        {isThai
                          ? 'หากเปิดจากลิงก์ใน LINE / IG / X แนะนำให้กด "เปิดด้วย Chrome" ก่อน หรือกดปุ่ม "ติดตั้งแอป PRIZE FOR DICE" บนหน้าเว็บเพื่อให้ป๊อปอัปติดตั้งเด้งขึ้นอัตโนมัติ'
                          : 'If opened inside another app, choose "Open in Chrome" first.'}
                      </p>
                    </div>
                  </li>

                  <li className="flex items-start gap-3 rounded-2xl bg-[#F8F6FF] dark:bg-[#1B172A] border border-[#EAE4FF] dark:border-[#2C2545] p-3">
                    <span className="w-7 h-7 rounded-full bg-[#6F35B5] text-white text-xs font-bold flex items-center justify-center shrink-0">
                      2
                    </span>
                    <div className="space-y-0.5 min-w-0">
                      <p className="font-semibold flex items-center gap-1.5 flex-wrap">
                        <span>
                          {isThai
                            ? 'แตะปุ่ม ⋮ (จุดสามจุด) ที่มุมขวาบนของ Chrome'
                            : 'Tap ⋮ at the top-right corner of Chrome'}
                        </span>
                        <MoreVertical className="w-4 h-4 text-[#6F35B5] dark:text-[#B9A7FF] shrink-0" />
                      </p>
                      <p className="text-xs text-[#777584] dark:text-[#A19DB2] leading-relaxed">
                        {isThai
                          ? 'ปุ่มจะอยู่ข้างช่องกรอกชื่อเว็บไซต์ (หรือข้างปุ่มจำนวนแท็บ)'
                          : 'Located right next to the tab switcher in the top toolbar.'}
                      </p>
                    </div>
                  </li>

                  <li className="flex items-start gap-3 rounded-2xl bg-[#F8F6FF] dark:bg-[#1B172A] border border-[#EAE4FF] dark:border-[#2C2545] p-3">
                    <span className="w-7 h-7 rounded-full bg-[#6F35B5] text-white text-xs font-bold flex items-center justify-center shrink-0">
                      3
                    </span>
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <p className="font-semibold">
                        {isThai
                          ? 'เลือก "เพิ่มลงในหน้าจอหลัก" หรือ "ติดตั้งแอป"'
                          : 'Tap "Add to Home screen" or "Install app"'}
                      </p>
                      <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white dark:bg-[#12101B] border border-[#DCD2FF] dark:border-[#392E63] text-xs font-semibold text-[#4930A8] dark:text-[#D5C9FF]">
                        <Smartphone className="w-4 h-4 text-[#6F35B5] dark:text-[#B9A7FF] shrink-0" />
                        <span>
                          {isThai
                            ? 'ติดตั้งแอป / Add to Home screen'
                            : 'Install app / Add to Home screen'}
                        </span>
                      </div>
                    </div>
                  </li>

                  <li className="flex items-start gap-3 rounded-2xl bg-[#F8F6FF] dark:bg-[#1B172A] border border-[#EAE4FF] dark:border-[#2C2545] p-3">
                    <span className="w-7 h-7 rounded-full bg-[#6F35B5] text-white text-xs font-bold flex items-center justify-center shrink-0">
                      4
                    </span>
                    <div className="space-y-0.5 min-w-0">
                      <p className="font-semibold">
                        {isThai
                          ? 'กดยืนยัน "ติดตั้ง" (Install)'
                          : 'Confirm by tapping "Install"'}
                      </p>
                      <p className="text-xs text-[#777584] dark:text-[#A19DB2] leading-relaxed">
                        {isThai
                          ? 'รอ 2–3 วินาที ไอคอน PRIZE FOR DICE จะถูกสร้างไว้ในหน้าจอโฮมและหน้ารวมแอปมือถือของคุณ'
                          : 'The PRIZE FOR DICE app icon will appear on your Home Screen within seconds.'}
                      </p>
                    </div>
                  </li>
                </ol>
              </div>
            ) : (
              <div className="space-y-3.5">
                {/* Visual Pointer Diagram for Desktop */}
                <div className="rounded-2xl border border-[#DFD6FF] dark:border-[#342B56] bg-[#FAF8FF] dark:bg-[#191529] p-3.5 space-y-2.5">
                  <p className="text-[11px] font-bold text-[#4930A8] dark:text-[#D5C9FF]">
                    {isThai
                      ? 'ตำแหน่งปุ่มติดตั้งบนคอมพิวเตอร์ (Chrome / Edge)'
                      : 'Where to click on Desktop (Chrome / Edge)'}
                  </p>

                  <div className="rounded-xl border border-[#E4DEFA] dark:border-[#2C2449] bg-white dark:bg-[#100E18] p-2.5 space-y-2">
                    <div className="flex items-center justify-between gap-2 rounded-full bg-[#F4F3F8] dark:bg-[#1C1829] px-3 py-1.5">
                      <div className="flex items-center gap-1.5 text-[11px] text-[#545066] dark:text-[#B9B3CC] min-w-0">
                        <Lock className="w-3 h-3 shrink-0" />
                        <span className="truncate font-medium">https://prizefordice.com</span>
                      </div>
                      <div className="w-7 h-7 rounded-lg border-2 border-[#6F35B5] bg-[#EFEAFF] dark:bg-[#2B204F] text-[#6F35B5] dark:text-[#D5C9FF] flex items-center justify-center shrink-0">
                        <Monitor className="w-3.5 h-3.5" />
                      </div>
                    </div>

                    <div className="flex justify-end pr-0.5">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#6F35B5] text-white text-[10px] font-bold shadow-xs whitespace-nowrap">
                        <ArrowUp className="w-3 h-3" />
                        <span>
                          {isThai
                            ? 'คลิกไอคอนติดตั้งท้ายแถบ URL'
                            : 'Click install icon in address bar'}
                        </span>
                      </span>
                    </div>
                  </div>
                </div>

                <ol className="space-y-2.5 text-xs sm:text-[13px]">
                  <li className="flex items-start gap-3 rounded-2xl bg-[#F8F6FF] dark:bg-[#1B172A] border border-[#EAE4FF] dark:border-[#2C2545] p-3">
                    <span className="w-7 h-7 rounded-full bg-[#6F35B5] text-white text-xs font-bold flex items-center justify-center shrink-0">
                      1
                    </span>
                    <div className="space-y-0.5 min-w-0">
                      <p className="font-semibold">
                        {isThai
                          ? 'Google Chrome / Microsoft Edge (Windows & Mac)'
                          : 'Google Chrome / Microsoft Edge (Windows & Mac)'}
                      </p>
                      <p className="text-xs text-[#777584] dark:text-[#A19DB2] leading-relaxed">
                        {isThai
                          ? 'คลิกไอคอนติดตั้ง (รูปหน้าจอมีลูกศรชี้ลง) ที่ด้านขวาสุดของช่อง URL หรือเปิดเมนู ⋮ > Cast, save, and share > Install page as app'
                          : 'Click the install icon on the right side of the address bar, or open menu ⋮ > Install PRIZE FOR DICE.'}
                      </p>
                    </div>
                  </li>

                  <li className="flex items-start gap-3 rounded-2xl bg-[#F8F6FF] dark:bg-[#1B172A] border border-[#EAE4FF] dark:border-[#2C2545] p-3">
                    <span className="w-7 h-7 rounded-full bg-[#6F35B5] text-white text-xs font-bold flex items-center justify-center shrink-0">
                      2
                    </span>
                    <div className="space-y-0.5 min-w-0">
                      <p className="font-semibold">
                        {isThai ? 'Safari บน macOS' : 'Safari on macOS'}
                      </p>
                      <p className="text-xs text-[#777584] dark:text-[#A19DB2] leading-relaxed">
                        {isThai
                          ? 'กดเมนู File ด้านบนซ้าย > เลือก "Add to Dock..." แล้วกด Add เพื่อวางไอคอนไว้ที่ Dock'
                          : 'Open File > Add to Dock... from the macOS menu bar and confirm Add.'}
                      </p>
                    </div>
                  </li>
                </ol>
              </div>
            )}

            <button
              type="button"
              onClick={closeGuide}
              className="w-full min-h-[44px] py-2.5 px-5 rounded-full bg-[#6F35B5] hover:bg-[#5E2A9D] text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
            >
              {isThai ? 'เข้าใจแล้ว' : 'Got it'}
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function OfflineIndicator() {
  const { lang } = useLanguage();
  const { isOnline, justReconnected } = useOnlineStatus();
  const isThai = lang === 'th';

  return (
    <AnimatePresence>
      {(!isOnline || justReconnected) && (
        <motion.div
          key={!isOnline ? 'pfd-offline-pill' : 'pfd-online-pill'}
          role="status"
          aria-live="polite"
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="fixed top-[max(0.75rem,env(safe-area-inset-top))] left-1/2 -translate-x-1/2 z-50 pointer-events-none px-3 w-full max-w-md flex justify-center"
        >
          <div
            className={`pointer-events-auto inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold shadow-lg border backdrop-blur-md ${
              !isOnline
                ? 'bg-[#1B1528]/95 border-[#6F35B5]/50 text-white'
                : 'bg-[#113126]/95 border-emerald-400/40 text-emerald-50'
            }`}
          >
            {!isOnline ? (
              <>
                <WifiOff className="w-3.5 h-3.5 text-[#D5C9FF] shrink-0" />
                <span>
                  {isThai
                    ? 'คุณกำลังออฟไลน์ — กรุณาเชื่อมต่ออินเทอร์เน็ตเพื่ออัปเดตข้อมูลล่าสุด'
                    : 'You are offline — reconnect to load latest updates'}
                </span>
              </>
            ) : (
              <>
                <Wifi className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                <span>
                  {isThai ? 'เชื่อมต่ออินเทอร์เน็ตแล้ว' : 'Back online'}
                </span>
              </>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
