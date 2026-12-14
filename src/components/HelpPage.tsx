import {
  Activity,
  ArrowLeft,
  Calendar,
  ChevronDown,
  Compass,
  Download,
  ExternalLink,
  FileText,
  Globe,
  HelpCircle,
  Image as ImageIcon,
  Info,
  Mail,
  MessageCircleQuestion,
  ShieldCheck,
  Smartphone,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { usePWAContext } from '../context/PWAInstallContext';
import { cmsStore } from '../services/cmsStore';
import { FaqCategory, SiteSettings } from '../types/cms';
import { DiceMark, DicePrismStrip } from './DiceMark';
import { PageCustomBlocks, usePageContent } from './PageCustomBlocks';

interface HelpPageProps {
  settings: SiteSettings;
  onNavigate: (path: string) => void;
}

function getFaqIcon(category?: string) {
  if (category === 'account') return UserCheck;
  if (category === 'guide') return Download;
  if (category === 'gallery') return ImageIcon;
  if (category === 'schedule') return Calendar;
  if (category === 'tools') return Sparkles;
  return HelpCircle;
}

export function HelpPage({ settings, onNavigate }: HelpPageProps) {
  const { isEn } = useLanguage();
  const { isStandalone, openGuide } = usePWAContext();
  const rawFaqs = cmsStore.getFaqs().filter((f) => f.isVisible !== false);
  const [openFaqId, setOpenFaqId] = useState<string | null>(() => rawFaqs[0]?.id ?? null);
  const pageContent = usePageContent('help', {
    eyebrow: 'PRIZE FOR DICE · HELP CENTER',
    heading: isEn ? "Nong Web-PRIZE's Help Center" : 'มีข้อสงสัยตรงไหน น้องเว็บไพรซ์ช่วยดูให้ค้าบ',
    subtitle: isEn
      ? "Whether it's signing in, installing our app on your phone, sharing moments in Gallery, reading #DICESCHEDULE, or reaching our team — find easy step-by-step answers here!"
      : 'สวัสดีพี่ไพรซ์ทุกคนค้าบ! ไม่ว่าจะเป็นการเข้าสู่ระบบ เชื่อมบัญชี X/Google ติดตั้งแอปลงมือถือ แชร์รูปใน Gallery อ่านปฏิทินตารางงาน หรือติดต่อทีมงาน น้องเว็บไพรซ์รวมวิธีใช้งานไว้ให้ครบเลยค้าบ',
  });
  if (pageContent.isHidden) return null;

  const quickGuides = [
    {
      id: 'guide-pwa',
      icon: Smartphone,
      title: isEn ? 'Install App (iPhone / Android)' : 'ติดตั้งแอป PRIZE FOR DICE',
      desc: isEn
        ? 'Add PRIZE FOR DICE to your Home Screen on iOS Safari, Android Chrome, or Desktop without an app store.'
        : 'เพิ่มเว็บไซต์เป็นแอปบนหน้าจอโฮมทั้ง iPhone (Safari), Android (Chrome) และคอมพิวเตอร์ พร้อมดูตำแหน่งกดแบบละเอียด',
      cta: isStandalone
        ? isEn
          ? 'Installed on This Device'
          : 'ติดตั้งบนเครื่องนี้แล้ว'
        : isEn
        ? 'View Step-by-Step Guide'
        : 'ดูวิธีติดตั้งทีละขั้น',
      action: () => openGuide(),
      disabled: isStandalone,
    },
    {
      id: 'guide-account',
      icon: UserCheck,
      title: isEn ? 'PRIZE Account & Linking' : 'บัญชีสมาชิก พี่ไพรซ์',
      desc: isEn
        ? 'Sign in with Email, Google, or X, set your display name, and keep your Recovery Key safe.'
        : 'สมัครหรือเข้าสู่ระบบด้วยอีเมล, Google หรือ X เชื่อมสองบัญชีเข้าด้วยกัน และจัดการข้อมูลส่วนตัวในแดชบอร์ดของฉัน',
      cta: isEn ? 'Open Account / Sign In' : 'ไปหน้าบัญชีสมาชิก',
      action: () => onNavigate('/dashboard'),
    },
    {
      id: 'guide-gallery',
      icon: ImageIcon,
      title: isEn ? 'Gallery & Fan Sharing Rules' : 'คลังสื่อ Gallery & กติกาการลงภาพ',
      desc: isEn
        ? 'Upload photos or short clips with proper credits, save high-res media, and keep community uploads respectful.'
        : 'แชร์รูปภาพและคลิป (PNG, JPG, WEBP, MP4, WEBM) พร้อมระบุเครดิตที่ชัดเจน ผ่านระบบคัดกรองความปลอดภัยอัตโนมัติ',
      cta: isEn ? 'Open Gallery' : 'เปิดคลังสื่อ Gallery',
      action: () => onNavigate('/gallery'),
    },
    {
      id: 'guide-schedule-ext',
      icon: Activity,
      title: isEn ? 'Schedule & Fan Extensions' : 'ตารางงาน & เครื่องมือติดตาม',
      desc: isEn
        ? 'Save DICE events to Google Calendar / .ics and track DICE Chart and DICE Live Count.'
        : 'บันทึก #DICESCHEDULE ลงปฏิทินมือถือ ดูสีประจำยูนิต และใช้งาน DICE Chart และ DICE Live Count',
      cta: isEn ? 'Open Schedule / Tools' : 'ดูตารางงาน / Extension',
      action: () => onNavigate('/schedule'),
    },
  ];

  const faqs = rawFaqs.map((item) => ({
    id: item.id,
    icon: getFaqIcon(item.category),
    q: isEn ? item.questionEn?.trim() || item.question : item.question,
    a: isEn ? item.answerEn?.trim() || item.answer : item.answer,
  }));

  return (
    <section className="pt-20 sm:pt-28 pb-12 sm:pb-16">
      <div className="max-w-5xl mx-auto px-3.5 sm:px-6 space-y-6 sm:space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-full bg-[#EFEAFF] dark:bg-[#2A214B] hover:bg-[#E2D8FF] text-[#4930A8] dark:text-[#EFEAFF] border border-[#6D4AFF]/25 text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{isEn ? 'Back to Home' : 'กลับหน้าหลัก'}</span>
          </button>
          <DicePrismStrip size="xs" />
        </div>

        {/* Hero Banner Card */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28 }}
          className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-white/78 dark:bg-[#15131E]/78 backdrop-blur-xl border border-[#E2DCFF] dark:border-[#2C2645] p-5 sm:p-9 space-y-3 sm:space-y-4 shadow-[0_20px_54px_-24px_rgba(109,74,255,0.22)]"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-[#6D4AFF] via-[#0EA5E9] to-[#F43F5E]"
          />
          <p className="inline-flex items-center gap-2 text-[11px] sm:text-xs font-semibold tracking-wider text-[#6D4AFF] dark:text-[#B9A7FF]">
            <DiceMark className="w-4 h-4" pips={5} colorful />
            <span>{pageContent.eyebrow}</span>
          </p>
          <h1 className="text-xl sm:text-4xl font-bold tracking-tight text-[#22212A] dark:text-[#F4F3F8]">
            {pageContent.heading}
          </h1>
          <p className="text-xs sm:text-base text-[#6E6A7C] dark:text-[#A19DB2] max-w-2xl leading-relaxed">
            {pageContent.subtitle}
          </p>

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('/prize-guide')}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#6D4AFF] hover:bg-[#5B3DF5] text-white text-xs font-semibold border border-white/25 shadow-sm transition-colors cursor-pointer"
            >
              <HelpCircle className="w-4 h-4" />
              <span>{isEn ? "Open P'PRIZE Guide" : 'เปิดคู่มือพี่ไพรซ์'}</span>
            </button>
            <button
              type="button"
              onClick={() => openGuide()}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#EFEAFF] dark:bg-[#2A214B] hover:bg-[#E2D8FF] text-[#4930A8] dark:text-[#EFEAFF] border border-[#6D4AFF]/25 text-xs font-semibold transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{isEn ? 'App Install Guide' : 'วิธีติดตั้งแอปบนมือถือ'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/contact')}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#EFEAFF] dark:bg-[#2A214B] hover:bg-[#E2D8FF] text-[#4930A8] dark:text-[#EFEAFF] border border-[#6D4AFF]/25 text-xs font-semibold transition-colors cursor-pointer"
            >
              <Mail className="w-4 h-4" />
              <span>{isEn ? 'Contact Us' : 'แจ้งปัญหา / ติดต่อทีมงาน'}</span>
            </button>
          </div>
        </motion.div>

        {/* Essential Quick Guides Grid */}
        <div className="space-y-3">
          <h2 className="text-base sm:text-lg font-bold text-[#22212A] dark:text-[#F4F3F8] flex items-center gap-2">
            <Compass className="w-5 h-5 text-[#6D4AFF]" />
            <span>{isEn ? 'Essential Quick Guides' : 'คู่มือสำคัญที่ควรรู้'}</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {quickGuides.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.id}
                  className="rounded-3xl bg-white/78 dark:bg-[#15131E]/78 backdrop-blur-xl border border-[#E6E3EF] dark:border-[#2C2645] p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="inline-flex items-center gap-2.5">
                      <span className="w-9 h-9 rounded-2xl bg-[#EFEAFF]/85 dark:bg-[#2A214B]/80 text-[#6D4AFF] dark:text-[#D5C9FF] inline-flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4" />
                      </span>
                      <h3 className="text-sm font-bold text-[#22212A] dark:text-[#F4F3F8]">
                        {item.title}
                      </h3>
                    </div>
                    <p className="text-xs text-[#6E6A7C] dark:text-[#B4AFC8] leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                  <div>
                    <button
                      type="button"
                      onClick={item.action}
                      disabled={item.disabled}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#EFEAFF] dark:bg-[#241C42] hover:bg-[#E2D8FF] text-[#4930A8] dark:text-[#D5C9FF] border border-[#6D4AFF]/25 text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-default"
                    >
                      <span>{item.cta}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Interactive FAQ Accordion */}
        <div className="space-y-3">
          <h2 className="text-base sm:text-lg font-bold text-[#22212A] dark:text-[#F4F3F8] flex items-center gap-2">
            <MessageCircleQuestion className="w-5 h-5 text-[#6D4AFF]" />
            <span>{isEn ? 'Frequently Asked Questions' : 'คำถามที่พบบ่อย (FAQ)'}</span>
          </h2>

          <div className="space-y-3">
            {faqs.map((faq, idx) => {
              const Icon = faq.icon;
              const isOpen = openFaqId === faq.id;
              return (
                <motion.div
                  key={faq.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22, delay: idx * 0.03 }}
                  className="rounded-3xl bg-white/78 dark:bg-[#15131E]/78 backdrop-blur-xl border border-[#E6E3EF] dark:border-[#2C2645] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                    aria-expanded={isOpen}
                    className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-[#EFEAFF]/40 dark:hover:bg-[#231C3E]/40 transition-colors"
                  >
                    <span className="inline-flex items-center gap-3 min-w-0">
                      <span className="w-9 h-9 rounded-full bg-[#EFEAFF]/85 dark:bg-[#2A214B]/80 text-[#6D4AFF] dark:text-[#D5C9FF] inline-flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4" />
                      </span>
                      <span className="text-sm font-bold text-[#22212A] dark:text-[#F4F3F8]">
                        {faq.q}
                      </span>
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#6D4AFF] shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        key={`faq-content-${faq.id}`}
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                      >
                        <div className="px-5 sm:px-6 pb-5 pt-1 pl-[68px] text-xs sm:text-sm text-[#6E6A7C] dark:text-[#B4AFC8] leading-relaxed">
                          {faq.a}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* Essential Usage Tips & Browser Notes */}
        <div className="rounded-3xl bg-white/78 dark:bg-[#15131E]/78 backdrop-blur-xl border border-[#E6E3EF] dark:border-[#2C2645] p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Info className="w-4 h-4 text-[#6D4AFF]" />
            <h2 className="text-sm sm:text-base font-bold text-[#22212A] dark:text-[#F4F3F8]">
              {isEn ? 'Essential Usage Tips' : 'คำแนะนำสำคัญในการใช้งาน'}
            </h2>
          </div>

          <ul className="space-y-2.5 text-xs sm:text-sm text-[#6E6A7C] dark:text-[#B4AFC8] leading-relaxed">
            <li className="flex items-start gap-2">
              <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#6D4AFF] shrink-0" />
              <span>
                {isEn
                  ? 'Recommended browsers: Use Safari on iPhone/iPad and Google Chrome on Android for the smoothest sign-in, media saving, and PWA app installation. If you opened a link inside LINE, Instagram, X, or Facebook, choose "Open in Safari / Chrome" first.'
                  : 'เบราว์เซอร์ที่แนะนำ: บน iPhone/iPad แนะนำให้เปิดผ่าน Safari และบน Android แนะนำ Google Chrome เพื่อให้การเข้าสู่ระบบ ดาวน์โหลดสื่อ และติดตั้งแอปทำงานได้สมบูรณ์ที่สุด (หากเปิดลิงก์จากในแอป LINE, IG, X หรือ Facebook ให้กดเลือก "เปิดใน Safari / Chrome" ก่อน)'}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#0EA5E9] shrink-0" />
              <span>
                {isEn
                  ? 'Shortcut: On desktop, press Ctrl + K (or Cmd + K on Mac) anywhere on the site to open quick search across news, schedules, works, and members.'
                  : 'คีย์ลัดค้นหาด่วน: บนคอมพิวเตอร์สามารถกด Ctrl + K (หรือ Cmd + K บน Mac) เพื่อเปิดหน้าต่างค้นหาข่าว ตารางงาน ผลงาน และสมาชิกได้ทันที'}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#F43F5E] shrink-0" />
              <span>
                {isEn
                  ? 'Offline & live updates: Static app screens stay ready even on unstable connections, while news, #DICESCHEDULE, and Gallery always fetch fresh updates directly from the server when online.'
                  : 'การทำงานเมื่อเน็ตช้าหรือออฟไลน์: หากสัญญาณขาดหาย ระบบจะแสดงหน้าแจ้งสถานะออฟไลน์ที่ปลอดภัย และเมื่อกลับมาออนไลน์ ข้อมูลข่าวสาร ตารางงาน และคลังภาพจะอัปเดตข้อมูลล่าสุดให้อัตโนมัติ'}
              </span>
            </li>
          </ul>

          <div className="pt-2 border-t border-[#E6E3EF]/80 dark:border-[#282438] flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('/about')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F7F7FA] dark:bg-[#1E1A2E] border border-[#E6E3EF] dark:border-[#322B4A] hover:border-[#6D4AFF] text-xs font-semibold text-[#22212A] dark:text-[#F4F3F8] cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-[#6D4AFF]" />
              <span>{isEn ? 'About PRIZE FOR DICE' : 'เกี่ยวกับเว็บไซต์'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/terms')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F7F7FA] dark:bg-[#1E1A2E] border border-[#E6E3EF] dark:border-[#322B4A] hover:border-[#6D4AFF] text-xs font-semibold text-[#22212A] dark:text-[#F4F3F8] cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-[#6D4AFF]" />
              <span>{isEn ? 'Terms of Service' : 'ข้อกำหนดการใช้งาน'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/privacy')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F7F7FA] dark:bg-[#1E1A2E] border border-[#E6E3EF] dark:border-[#322B4A] hover:border-[#6D4AFF] text-xs font-semibold text-[#22212A] dark:text-[#F4F3F8] cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#6D4AFF]" />
              <span>{isEn ? 'Privacy Policy' : 'นโยบายความเป็นส่วนตัว'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/disclaimer')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F7F7FA] dark:bg-[#1E1A2E] border border-[#E6E3EF] dark:border-[#322B4A] hover:border-[#6D4AFF] text-xs font-semibold text-[#22212A] dark:text-[#F4F3F8] cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-[#6D4AFF]" />
              <span>{isEn ? 'Disclaimer' : 'ข้อจำกัดความรับผิดชอบ'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/copyright')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F7F7FA] dark:bg-[#1E1A2E] border border-[#E6E3EF] dark:border-[#322B4A] hover:border-[#6D4AFF] text-xs font-semibold text-[#22212A] dark:text-[#F4F3F8] cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-[#6D4AFF]" />
              <span>{isEn ? 'Copyright Policy' : 'นโยบายลิขสิทธิ์'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/status')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F7F7FA] dark:bg-[#1E1A2E] border border-[#E6E3EF] dark:border-[#322B4A] hover:border-[#6D4AFF] text-xs font-semibold text-[#22212A] dark:text-[#F4F3F8] cursor-pointer"
            >
              <Activity className="w-3.5 h-3.5 text-[#6D4AFF]" />
              <span>{isEn ? 'System Status' : 'สถานะเว็บไซต์'}</span>
            </button>
          </div>
        </div>

        {/* Official PRIZE FOR DICE Social Channels */}
        <div className="rounded-3xl bg-white/78 dark:bg-[#15131E]/78 backdrop-blur-xl border border-[#E6E3EF] dark:border-[#2C2645] p-6 space-y-4">
          <div className="space-y-1">
            <h2 className="text-sm sm:text-base font-bold text-[#22212A] dark:text-[#F4F3F8]">
              {isEn ? 'Official PRIZE FOR DICE Channels' : 'ช่องทางติดต่อและติดตาม PRIZE FOR DICE'}
            </h2>
            <p className="text-xs text-[#777584] dark:text-[#A19DB2]">
              {isEn
                ? 'Follow updates or send direct feedback through our social channels and support email.'
                : 'ติดตามอัปเดตข่าวสารเว็บไซต์ หรือติดต่อสอบถามเพิ่มเติมผ่านช่องทางหลักของเรา'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {settings.socialLinks.map((social) => (
              <a
                key={social.label}
                href={social.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#EFEAFF] dark:bg-[#2A214B] hover:bg-[#E2D8FF] dark:hover:bg-[#372B63] text-[#4930A8] dark:text-[#EFEAFF] border border-[#6D4AFF]/25 dark:border-[#9E87FF]/30 text-xs font-semibold transition-colors"
              >
                <span>
                  {social.label}: {social.handle}
                </span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            ))}
            <a
              href={`mailto:${settings.contactEmail || 'contact@prizefordice.com'}`}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#EFEAFF] dark:bg-[#2A214B] hover:bg-[#E2D8FF] text-[#4930A8] dark:text-[#EFEAFF] border border-[#6D4AFF]/25 text-xs font-semibold transition-colors"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>{settings.contactEmail || 'contact@prizefordice.com'}</span>
            </a>
          </div>
        </div>

        <PageCustomBlocks pageKey="help" onNavigate={onNavigate} />
      </div>
    </section>
  );
}
