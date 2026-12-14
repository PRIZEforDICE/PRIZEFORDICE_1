import { AnimatePresence, motion } from 'motion/react';
import { Cookie, ShieldCheck, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';

const CONSENT_STORAGE_KEY = 'pfd_cookie_consent_v1';

type ConsentChoice = 'all' | 'essential';

interface StoredConsent {
  choice: ConsentChoice;
  updatedAt: number;
}

function readStoredConsent(): StoredConsent | null {
  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredConsent>;
    if (parsed.choice === 'all' || parsed.choice === 'essential') {
      return {
        choice: parsed.choice,
        updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
      };
    }
  } catch {
    // Ignore storage read error
  }
  return null;
}

function persistConsent(choice: ConsentChoice) {
  const payload: StoredConsent = { choice, updatedAt: Date.now() };
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage write error
  }
  try {
    document.cookie = `pfd_cookie_consent=${choice}; path=/; max-age=31536000; SameSite=Lax`;
  } catch {
    // Ignore cookie error
  }
}

interface CookieConsentBannerProps {
  onNavigate: (path: string) => void;
}

export function CookieConsentBanner({ onNavigate }: CookieConsentBannerProps) {
  const { isEn } = useLanguage();
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const existing = readStoredConsent();
    if (!existing) {
      setIsVisible(true);
    }

    const onOpenSettings = () => {
      setIsVisible(true);
    };
    window.addEventListener('pfd-open-cookie-settings', onOpenSettings);
    return () => window.removeEventListener('pfd-open-cookie-settings', onOpenSettings);
  }, []);

  const handleAccept = (choice: ConsentChoice) => {
    persistConsent(choice);
    setIsVisible(false);
  };

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          key="cookie-consent-banner"
          role="region"
          aria-label={isEn ? 'Cookie consent notice' : 'การแจ้งเตือนการใช้งานคุกกี้'}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] inset-x-4 z-30 pointer-events-none flex justify-center"
        >
          <div className="pointer-events-auto w-full max-w-4xl rounded-3xl bg-white/90 dark:bg-[#15131E]/90 backdrop-blur-xl border border-[#DFD6FF]/85 dark:border-[#392E63] shadow-[0_20px_50px_-12px_rgba(109,74,255,0.22)] dark:shadow-[0_20px_50px_-12px_rgba(0,0,0,0.65)] p-4 sm:p-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-9 h-9 rounded-2xl bg-[#EFEAFF] dark:bg-[#241D3D] text-[#6D4AFF] dark:text-[#C5B6FF] flex items-center justify-center shrink-0 mt-0.5">
                  <Cookie className="w-4 h-4" />
                </div>
                <div className="space-y-1 text-xs min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-bold text-[#22212A] dark:text-[#F4F3F8]">
                      {isEn ? 'Cookie Preferences' : 'เว็บไซต์นี้ใช้คุกกี้เพื่อประสบการณ์ใช้งานที่ดีขึ้น'}
                    </p>
                    <button
                      type="button"
                      onClick={() => handleAccept('essential')}
                      aria-label={isEn ? 'Dismiss cookie banner' : 'ปิดแถบคุกกี้'}
                      className="md:hidden w-7 h-7 rounded-full inline-flex items-center justify-center bg-[#EFEAFF]/80 dark:bg-[#251D40]/80 text-[#4930A8] dark:text-[#EFEAFF] cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-[11px] leading-relaxed text-[#6E6A7C] dark:text-[#A19DB2]">
                    {isEn
                      ? 'We use essential session cookies for PRIZE member sign-in, language/theme preferences, and site performance.'
                      : 'เราใช้คุกกี้ที่จำเป็นสำหรับการเข้าสู่ระบบ พี่ไพรซ์ จดจำการตั้งค่าภาษา/โหมดสี และปรับปรุงการใช้งานเว็บไซต์ โดยคุณสามารถอ่านรายละเอียดได้ที่ '}
                    {isEn && ' '}
                    <button
                      type="button"
                      onClick={() => onNavigate('/privacy')}
                      className="font-semibold text-[#6D4AFF] dark:text-[#B9A7FF] hover:underline cursor-pointer"
                    >
                      {isEn ? 'Privacy Policy' : 'นโยบายความเป็นส่วนตัว'}
                    </button>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0 justify-end">
                <button
                  type="button"
                  onClick={() => handleAccept('essential')}
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full border border-[#DFD6FF]/85 dark:border-[#392E63] bg-[#EFEAFF] dark:bg-[#251D40] hover:bg-[#E4DBFF] dark:hover:bg-[#2E2450] text-xs font-semibold text-[#4930A8] dark:text-[#EFEAFF] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[#6D4AFF] dark:text-[#B9A7FF]" />
                  <span>{isEn ? 'Essential Only' : 'เฉพาะคุกกี้ที่จำเป็น'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleAccept('all')}
                  className="inline-flex items-center justify-center h-9 px-5 rounded-full bg-[#6D4AFF] hover:bg-[#5B3DF5] border border-[#8E73FF]/50 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shadow-xs"
                >
                  {isEn ? 'Accept All' : 'อนุญาตคุกกี้ทั้งหมด'}
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
