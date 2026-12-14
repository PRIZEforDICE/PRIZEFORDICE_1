import { ArrowRight, Calendar, Dices, ExternalLink, Mail, Printer } from 'lucide-react';
import { motion } from 'motion/react';
import { useLanguage } from '../context/LanguageContext';
import { SiteSettings } from '../types/cms';
import { resolveAppAssetUrl, resolveOptimizedImageUrl } from '../utils/assetUrl';
import { DicePrismStrip } from './DiceMark';
import { PageCustomBlocks, usePageContent } from './PageCustomBlocks';

interface AboutWebsitePageProps {
  settings: SiteSettings;
  onNavigate: (path: string) => void;
}

interface PolicyTocItem {
  id: string;
  number: string;
  titleTh: string;
  titleEn: string;
}

const POLICY_TOC: PolicyTocItem[] = [
  { id: 'about-01', number: '01', titleTh: 'ข้อมูลทั่วไปเกี่ยวกับเว็บไซต์', titleEn: 'General Information' },
  { id: 'about-02', number: '02', titleTh: 'วัตถุประสงค์และเจตนารมณ์', titleEn: 'Purpose & Mission' },
  { id: 'about-03', number: '03', titleTh: 'ขอบเขตการดำเนินงาน', titleEn: 'Scope of Operations' },
  { id: 'about-04', number: '04', titleTh: 'นโยบายไม่แสวงหาผลกำไร', titleEn: 'Non-Profit Policy' },
  { id: 'about-05', number: '05', titleTh: 'นโยบายเกี่ยวกับข้อมูลและเนื้อหา', titleEn: 'Content Policy' },
  { id: 'about-06', number: '06', titleTh: 'ลิขสิทธิ์และทรัพย์สินทางปัญญา', titleEn: 'Copyright & Intellectual Property' },
  { id: 'about-07', number: '07', titleTh: 'สถานะเว็บไซต์และข้อสงวนสิทธิ์', titleEn: 'Independent Fan Website Disclaimer' },
  { id: 'about-08', number: '08', titleTh: 'เนื้อหาจากผู้เข้าชม', titleEn: 'User-Generated Content' },
  { id: 'about-09', number: '09', titleTh: 'ช่องทางติดต่อและการปรับปรุงนโยบาย', titleEn: 'Contact & Policy Updates' },
];

const SCOPE_ITEMS = [
  {
    name: 'News & Updates',
    href: '/news',
    descTh: 'พื้นที่รวบรวมข่าวสาร ประกาศ และความเคลื่อนไหวของวง DICE',
    descEn: 'News, official announcements, and updates related to DICE.',
  },
  {
    name: 'Schedule',
    href: '/schedule',
    descTh: 'พื้นที่รวบรวมตารางงาน กิจกรรม และกำหนดการต่าง ๆ ของศิลปิน',
    descEn: 'Schedules, public appearances, broadcasts, and event calendar.',
  },
  {
    name: 'Artist Information',
    href: '/dice',
    descTh: 'พื้นที่รวบรวมข้อมูล ประวัติ และรายละเอียดของสมาชิกวง DICE',
    descEn: 'Profiles, background, and member details for all 10 members of DICE.',
  },
  {
    name: 'Gallery',
    href: '/gallery',
    descTh: 'คลังภาพและพื้นที่รวบรวมสื่อที่เกี่ยวข้องกับศิลปิน',
    descEn: 'Curated photo archive and community media gallery.',
  },
  {
    name: 'A Little Galaxy for DICE',
    href: '/little-galaxy',
    descTh:
      'โปรเจกต์ออนไลน์ที่เปิดโอกาสให้แฟนคลับร่วมสร้างดวงดาวและส่งข้อความ ความรู้สึก และกำลังใจถึงศิลปิน เพื่อรวบรวมความทรงจำและความรักที่แฟนคลับมีต่อวง DICE',
    descEn:
      'Interactive 3D galaxy where fans create stars and send heartfelt messages, memories, and encouragement to DICE.',
  },
];

const NON_PROFIT_RULES_TH = [
  'ไม่มีการจัดหารายได้เข้าสู่ตัวบุคคลหรือทีมงานจากการดำเนินงานเว็บไซต์',
  'ไม่มีการเปิดรับเงินบริจาค (Donation) หรือเรี่ยไรเงินจากแฟนคลับและบุคคลภายนอก',
  'ไม่มีการเปิดรับเงินสนับสนุนเว็บไซต์ ไม่ว่าจะเป็นค่าบำรุงรักษา ค่าเซิร์ฟเวอร์ หรือค่าพัฒนาเว็บไซต์',
  'ไม่มีการเรียกเก็บค่าบริการหรือค่าธรรมเนียมเพื่อเข้าถึงข้อมูลและบริการภายในเว็บไซต์',
  'ไม่มีระบบสมาชิกแบบชำระเงินหรือสิทธิประโยชน์ที่ต้องแลกกับการชำระเงิน',
  'ไม่มีการจำหน่ายสินค้าและบริการเพื่อสร้างรายได้ให้แก่ผู้จัดทำ',
  'ไม่มีการนำพื้นที่ภายในเว็บไซต์ไปแสวงหารายได้จากการโฆษณาหรือการประชาสัมพันธ์เชิงพาณิชย์',
  'ไม่มีการนำชื่อ ภาพลักษณ์ โลโก้ หรือผลงานของศิลปินไปใช้เพื่อแสวงหาผลประโยชน์ทางการค้า',
];

const NON_PROFIT_RULES_EN = [
  'No personal or team income is generated from operating this website.',
  'No monetary donations or fundraising are solicited from fans or the public.',
  'No sponsorships or funding are accepted for website maintenance, servers, or development.',
  'No service fees or paywalls are charged to access information or features on the website.',
  'No paid memberships or paid-tier benefits exist.',
  'No merchandise or commercial services are sold for creator profit.',
  'No site space is used to generate advertising revenue or commercial promotions.',
  "No artist names, likenesses, logos, or works are used for commercial gain.",
];

const COPYRIGHT_RULES_TH = [
  'ระบุแหล่งที่มาของเนื้อหาและสื่อเมื่อสามารถตรวจสอบได้',
  'ไม่แสดงตนเป็นเจ้าของผลงานที่ไม่ได้จัดทำขึ้นเอง',
  'ไม่จำหน่ายหรือใช้ผลงานของบุคคลอื่นเพื่อประโยชน์ทางการค้า',
  'เคารพเงื่อนไขและข้อจำกัดในการใช้งานที่เจ้าของสิทธิ์กำหนด',
  'พร้อมตรวจสอบ แก้ไข ระงับ หรือนำเนื้อหาออกเมื่อได้รับแจ้งจากเจ้าของสิทธิ์หรือผู้มีอำนาจตามกฎหมาย',
];

const COPYRIGHT_RULES_EN = [
  'Credit original sources and media owners whenever verifiable.',
  'Never claim ownership of works not created by the fan team.',
  'Never sell or exploit third-party works for commercial purposes.',
  'Respect all usage terms and restrictions set by copyright holders.',
  'Promptly review, correct, restrict, or remove content upon notice from rights holders or lawful authorities.',
];

function SectionHeading({
  number,
  titleTh,
  titleEn,
  subEn,
}: {
  number: string;
  titleTh: string;
  titleEn: string;
  subEn: string;
}) {
  const { isEn } = useLanguage();
  return (
    <div className="space-y-1 pb-3 border-b border-[#E7E4EE] dark:border-[#262236]">
      <div className="flex items-baseline gap-3">
        <span className="font-mono text-2xl sm:text-[26px] font-bold tracking-tight text-[#2A2834] dark:text-[#D5C9FF] tabular-nums shrink-0 leading-none">
          {number}
        </span>
        <div className="space-y-0.5">
          <h2 className="text-lg sm:text-xl font-bold text-[#1B1A22] dark:text-[#F4F3F8] leading-snug">
            {isEn ? titleEn : titleTh}
          </h2>
          <p className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#7A7788] dark:text-[#9893AB]">
            {subEn}
          </p>
        </div>
      </div>
    </div>
  );
}

export function AboutWebsitePage({ settings, onNavigate }: AboutWebsitePageProps) {
  const { isEn } = useLanguage();
  const about = settings.aboutWebsite;

  const pageContent = usePageContent('about', {
    eyebrow: 'OFFICIAL INFORMATION DOCUMENT · PRIZEFORDICE.COM',
    heading: isEn ? 'ABOUT US & WEBSITE POLICY' : 'เกี่ยวกับ PRIZE FOR DICE และนโยบายเว็บไซต์',
    subtitle: isEn
      ? 'An official statement of status, purpose, scope of operations, and operating policies published openly for fans and the general public.'
      : about?.lead ||
        'เอกสารชี้แจงสถานะ วัตถุประสงค์ ขอบเขตการดำเนินงาน และนโยบายของเว็บไซต์ เพื่อเผยแพร่ให้แฟนคลับและบุคคลทั่วไปได้รับทราบ',
  });
  if (pageContent.isHidden) return null;

  const scrollToSection = (id: string) => {
    if (typeof document === 'undefined') return;
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handlePrintPdf = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const contactEmail = (settings.contactEmail || 'contact@prizefordice.com').trim();
  const isCustomSubtitle =
    Boolean(about?.lead) &&
    about?.lead !==
      'PRIZEFORDICE.COM เว็บไซต์ที่จัดทำขึ้นเพื่อประชาสัมพันธ์ข่าวสาร ตารางงาน และผลงานของวง DICE เพื่อให้แฟนคลับและผู้ที่สนใจรู้จัก DICE มากขึ้น';
  const documentDeck = isEn
    ? 'An official statement of status, purpose, scope of operations, and operating policies published openly for fans and the general public.'
    : isCustomSubtitle
      ? pageContent.subtitle
      : 'เอกสารชี้แจงสถานะ วัตถุประสงค์ ขอบเขตการดำเนินงาน และนโยบายของเว็บไซต์ เพื่อเผยแพร่ให้แฟนคลับและบุคคลทั่วไปได้รับทราบ';

  return (
    <section className="pt-20 sm:pt-28 pb-14 sm:pb-20 bg-[#F6F5F9] dark:bg-[#0D0C12] print:bg-white print:pt-0 print:pb-0">
      <div className="max-w-4xl mx-auto px-3.5 sm:px-6 space-y-5 sm:space-y-6">
        {/* Document Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div className="flex items-center gap-2.5 text-xs text-[#6B677B] dark:text-[#A19DB2]">
            <DicePrismStrip size="xs" />
            <span className="font-semibold tracking-wider text-[#4930A8] dark:text-[#C5B6FF]">
              PRIZEFORDICE.COM
            </span>
            <span aria-hidden="true">·</span>
            <span>{isEn ? 'About & Policy Document' : 'เอกสารข้อมูลเว็บไซต์และนโยบาย'}</span>
          </div>

          <button
            type="button"
            onClick={handlePrintPdf}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#161722] dark:bg-[#231C3E] hover:bg-[#252738] dark:hover:bg-[#312854] text-white text-xs font-semibold border border-[#2C2D3D] dark:border-[#3E3366] shadow-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{isEn ? 'Print / Save PDF' : 'พิมพ์ / บันทึก PDF'}</span>
          </button>
        </div>

        {/* Main Archival Document Sheet */}
        <motion.article
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="rounded-2xl sm:rounded-3xl overflow-hidden bg-white dark:bg-[#15131E] border border-[#E2DFEC] dark:border-[#2A2440] shadow-[0_24px_60px_-24px_rgba(20,18,40,0.16)] print:rounded-none print:border-0 print:shadow-none"
        >
          {/* Editorial Obsidian Header Cover (Matches Document Visual Identity) */}
          <header className="relative bg-[#141724] text-white px-5 sm:px-10 py-8 sm:py-11 border-b border-[#252A3F]">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-white/10">
              <div className="flex items-center gap-3">
                <div className="relative h-7 w-[74px] overflow-hidden flex items-center justify-center shrink-0">
                  <img
                    src={resolveOptimizedImageUrl('/assets/aistudio/PRIZEFORDICEWTnoBG_29681887.png', 480)}
                    alt={settings.websiteName}
                    decoding="async"
                    onError={(e) => {
                      const el = e.currentTarget;
                      const direct = resolveAppAssetUrl('/assets/aistudio/PRIZEFORDICEWTnoBG_29681887.png');
                      if (el.dataset.fb !== '1' && direct && el.src !== direct) {
                        el.dataset.fb = '1';
                        el.src = direct;
                      }
                    }}
                    className="w-[96px] aspect-square max-w-none object-contain"
                  />
                </div>
                <span className="text-white/25">|</span>
                <span className="text-[11px] font-semibold tracking-[0.18em] uppercase text-white/80">
                  WEBSITE
                </span>
              </div>

              <div className="flex items-center gap-2.5 text-[11px] font-medium tracking-[0.14em] uppercase text-white/65">
                <span>PRIZEFORDICE.COM</span>
              </div>
            </div>

            <div className="pt-7 space-y-3 max-w-2xl">
              <p className="text-[11px] font-semibold tracking-[0.18em] uppercase text-[#B9A7FF]">
                OFFICIAL INFORMATION DOCUMENT · PRIZEFORDICE.COM
              </p>
              <h1 className="text-3xl sm:text-[42px] font-bold tracking-tight leading-[1.08] text-white [text-wrap:balance]">
                ABOUT US &amp;
                <br />
                WEBSITE POLICY
              </h1>
              <p className="text-base sm:text-xl font-semibold text-[#EFEAFF]">
                {isEn ? 'About PRIZE FOR DICE & Website Policy' : 'เกี่ยวกับ PRIZE FOR DICE และนโยบายเว็บไซต์'}
              </p>
              <p className="text-xs sm:text-sm text-white/75 leading-relaxed pt-1">
                {documentDeck}
              </p>
            </div>
          </header>

          {/* 3-Column Document Metadata Strip */}
          <dl className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#ECEAF3] dark:divide-[#262238] border-b border-[#ECEAF3] dark:border-[#262238] bg-[#FAF9FC] dark:bg-[#191625]">
            <div className="px-5 sm:px-8 py-4 space-y-1">
              <dt className="text-[10px] font-bold tracking-[0.14em] uppercase text-[#7B7789] dark:text-[#9893AB]">
                ผู้จัดทำ / PUBLISHED BY
              </dt>
              <dd className="text-xs sm:text-sm font-semibold text-[#1E1D26] dark:text-[#F4F3F8]">
                PRIZE FOR DICE
              </dd>
              <dd className="text-xs text-[#6D697B] dark:text-[#A19DB2]">
                {isEn ? 'Independent Fan Website' : 'เว็บไซต์แฟนคลับอิสระ'}
              </dd>
            </div>
            <div className="px-5 sm:px-8 py-4 space-y-1">
              <dt className="text-[10px] font-bold tracking-[0.14em] uppercase text-[#7B7789] dark:text-[#9893AB]">
                เว็บไซต์ / WEBSITE
              </dt>
              <dd className="text-xs sm:text-sm font-semibold text-[#1E1D26] dark:text-[#F4F3F8]">
                prizefordice.com
              </dd>
            </div>
            <div className="px-5 sm:px-8 py-4 space-y-1">
              <dt className="text-[10px] font-bold tracking-[0.14em] uppercase text-[#7B7789] dark:text-[#9893AB]">
                ปรับปรุงล่าสุด / LAST UPDATED
              </dt>
              <dd className="text-xs sm:text-sm font-semibold text-[#1E1D26] dark:text-[#F4F3F8] tabular-nums">
                10 ธันวาคม 2569
              </dd>
              <dd className="text-xs text-[#6D697B] dark:text-[#A19DB2] tabular-nums">
                10 December 2026
              </dd>
            </div>
          </dl>

          {/* Document Body */}
          <div className="px-5 sm:px-10 py-7 sm:py-10 space-y-9 sm:space-y-11 text-[#2E2C38] dark:text-[#D5D1E4]">
            {/* Welcome / Intro Callout */}
            <div className="rounded-xl border border-[#DFD8EE] dark:border-[#312A4A] bg-[#FAF9FD] dark:bg-[#191625] p-5 sm:p-6 space-y-3">
              <h2 className="text-sm sm:text-base font-bold text-[#1B1A22] dark:text-[#F4F3F8]">
                {isEn ? 'Welcome to PRIZE FOR DICE' : 'ยินดีต้อนรับสู่ PRIZE FOR DICE'}
              </h2>
              <p className="text-xs sm:text-[14px] leading-relaxed text-[#454252] dark:text-[#CCC7DC]">
                {isEn
                  ? 'PRIZE FOR DICE is an independent fan-made website built voluntarily by fans to support the artist group DICE under SONRAY MUSIC. Our goal is to gather news, updates, works, schedules, and stories related to DICE in one organized and accessible space for fans and the general public.'
                  : 'PRIZE FOR DICE คือเว็บไซต์แฟนคลับที่จัดทำขึ้นโดยอิสระจากความตั้งใจของแฟนคลับ เพื่อสนับสนุนศิลปินวง DICE ภายใต้การดูแลของ SONRAY MUSIC โดยมีเป้าหมายในการสร้างพื้นที่ที่รวบรวมข้อมูล ข่าวสาร ความเคลื่อนไหว ผลงาน และเรื่องราวต่าง ๆ ที่เกี่ยวข้องกับศิลปิน เพื่อให้แฟนคลับและบุคคลทั่วไปสามารถเข้าถึงข้อมูลได้อย่างสะดวกและเป็นระเบียบ'}
              </p>
              <p className="text-xs sm:text-[14px] leading-relaxed text-[#454252] dark:text-[#CCC7DC]">
                {isEn
                  ? 'This website was created out of genuine affection and dedication to support the artists, hoping to serve as a warm space for preserving memories, sharing encouragement, and creating meaningful experiences for fans.'
                  : 'เว็บไซต์แห่งนี้เกิดขึ้นจากความรักและความตั้งใจที่จะสนับสนุนศิลปิน โดยมุ่งหวังให้เป็นอีกหนึ่งพื้นที่ที่ช่วยเก็บรวบรวมความทรงจำ ส่งต่อกำลังใจ และสร้างประสบการณ์ที่ดีให้แก่แฟนคลับ'}
              </p>
            </div>

            {/* Table of Contents */}
            <nav
              aria-label={isEn ? 'Document contents' : 'สารบัญ'}
              className="rounded-xl border border-[#ECEAF3] dark:border-[#262238] bg-[#FCFBFE] dark:bg-[#181523] p-5 sm:p-6 space-y-3"
            >
              <p className="text-[11px] font-bold tracking-[0.16em] uppercase text-[#6D687B] dark:text-[#9893AB]">
                สารบัญ · CONTENTS
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
                {POLICY_TOC.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => scrollToSection(item.id)}
                    className="flex items-baseline gap-2.5 text-left py-1 text-xs sm:text-[13px] text-[#3B3847] dark:text-[#D5D1E4] hover:text-[#6D4AFF] dark:hover:text-[#C5B6FF] transition-colors cursor-pointer"
                  >
                    <span className="font-mono text-[11px] font-semibold text-[#6D4AFF] dark:text-[#B9A7FF] tabular-nums shrink-0">
                      {item.number}
                    </span>
                    <span>{isEn ? item.titleEn : item.titleTh}</span>
                  </button>
                ))}
              </div>
            </nav>

            {/* Section 01 */}
            <section id="about-01" className="scroll-mt-24 space-y-4">
              <SectionHeading
                number="01"
                titleTh="ข้อมูลทั่วไปเกี่ยวกับเว็บไซต์"
                titleEn="General Information"
                subEn="GENERAL INFORMATION"
              />
              <div className="space-y-3 text-sm sm:text-[15px] leading-relaxed text-[#434050] dark:text-[#CFCAD9] max-w-3xl">
                <p>
                  {isEn
                    ? 'PRIZE FOR DICE (PRIZEFORDICE.COM) is an independent fan website built to support and share information and news about the artist group DICE under SONRAY MUSIC, operated entirely voluntarily by fans.'
                    : 'PRIZE FOR DICE (PRIZEFORDICE.COM) เป็นเว็บไซต์แฟนคลับอิสระที่จัดทำขึ้นเพื่อสนับสนุนและเผยแพร่ข้อมูลข่าวสารที่เกี่ยวข้องกับศิลปินวง DICE ซึ่งอยู่ภายใต้การดูแลของ SONRAY MUSIC โดยดำเนินงานจากความสมัครใจของแฟนคลับ'}
                </p>
                <p>
                  {isEn
                    ? 'PRIZE FOR DICE operates independently, is not an official website of the artists or label, and holds no status as a representative of the company or related personnel.'
                    : 'PRIZE FOR DICE ดำเนินงานอย่างเป็นอิสระ ไม่ใช่เว็บไซต์ทางการของศิลปินหรือต้นสังกัด และไม่มีสถานะเป็นตัวแทนของบริษัทหรือบุคลากรที่เกี่ยวข้อง'}
                </p>
              </div>
            </section>

            {/* Section 02 */}
            <section id="about-02" className="scroll-mt-24 space-y-4">
              <SectionHeading
                number="02"
                titleTh="วัตถุประสงค์และเจตนารมณ์"
                titleEn="Purpose & Mission"
                subEn="PURPOSE & MISSION"
              />
              <div className="space-y-3 text-sm sm:text-[15px] leading-relaxed text-[#434050] dark:text-[#CFCAD9] max-w-3xl">
                <p>
                  {isEn
                    ? 'PRIZE FOR DICE operates with the following objectives:'
                    : 'PRIZE FOR DICE มีวัตถุประสงค์ในการดำเนินงานดังต่อไปนี้'}
                </p>
                <ul className="space-y-1.5 pl-5 list-disc marker:text-[#6D4AFF] dark:marker:text-[#B9A7FF]">
                  {(isEn
                    ? [
                        'Collect and publish information about the artist group DICE',
                        'Present news, updates, and official announcements related to the artists',
                        'Compile event schedules and activities for fan convenience',
                        'Provide a gallery space for collecting artist-related photos and media',
                        'Develop interactive online features and activities to encourage fan participation',
                        'Build a dedicated space for preserving memories and fan encouragement for the artists',
                      ]
                    : [
                        'รวบรวมและเผยแพร่ข้อมูลเกี่ยวกับศิลปินวง DICE',
                        'นำเสนอข่าวสาร ความเคลื่อนไหว และประกาศที่เกี่ยวข้องกับศิลปิน',
                        'รวบรวมตารางงาน และกิจกรรมต่าง ๆ เพื่ออำนวยความสะดวกแก่แฟนคลับ',
                        'จัดทำพื้นที่แกลเลอรีสำหรับรวบรวมภาพถ่ายและสื่อที่เกี่ยวข้อง',
                        'พัฒนาระบบและกิจกรรมออนไลน์เพื่อส่งเสริมการมีส่วนร่วมของแฟนคลับ',
                        'สร้างพื้นที่สำหรับเก็บรวบรวมความทรงจำและกำลังใจที่แฟนคลับมีต่อศิลปิน',
                      ]
                  ).map((bullet, idx) => (
                    <li key={idx}>{bullet}</li>
                  ))}
                </ul>
                <p>
                  {isEn
                    ? 'This website was born from love and a heartfelt wish to support the artists, hoping to help pass on encouragement and create great experiences for fans.'
                    : 'เว็บไซต์แห่งนี้เกิดขึ้นจากความรักและความตั้งใจที่จะสนับสนุนศิลปิน และมุ่งหวังให้เป็นพื้นที่ที่ช่วยส่งต่อกำลังใจและสร้างประสบการณ์ที่ดีให้แก่แฟนคลับ'}
                </p>
              </div>
            </section>

            {/* Section 03 */}
            <section id="about-03" className="scroll-mt-24 space-y-4">
              <SectionHeading
                number="03"
                titleTh="ขอบเขตการดำเนินงาน"
                titleEn="Scope of Operations"
                subEn="SCOPE OF OPERATIONS"
              />
              <div className="space-y-4 text-sm sm:text-[15px] leading-relaxed text-[#434050] dark:text-[#CFCAD9] max-w-3xl">
                <p>
                  {isEn
                    ? 'The website comprises systems and sections developed to support following the artists, including:'
                    : 'เว็บไซต์ประกอบด้วยระบบและพื้นที่ต่าง ๆ ที่พัฒนาขึ้นเพื่อสนับสนุนการติดตามศิลปิน ได้แก่'}
                </p>

                <div className="rounded-xl border border-[#ECEAF3] dark:border-[#262238] divide-y divide-[#ECEAF3] dark:divide-[#262238] overflow-hidden">
                  {SCOPE_ITEMS.map((item) => (
                    <button
                      key={item.name}
                      type="button"
                      onClick={() => onNavigate(item.href)}
                      className="w-full text-left px-4 sm:px-5 py-3.5 bg-white dark:bg-[#15131E] hover:bg-[#F9F7FD] dark:hover:bg-[#1B1729] transition-colors grid grid-cols-1 sm:grid-cols-12 gap-1.5 sm:gap-4 items-baseline cursor-pointer"
                    >
                      <span className="sm:col-span-4 font-semibold text-xs sm:text-sm text-[#1E1D26] dark:text-[#F4F3F8]">
                        {item.name}
                      </span>
                      <span className="sm:col-span-8 text-xs sm:text-sm text-[#4A4758] dark:text-[#C5C0D6]">
                        {isEn ? item.descEn : item.descTh}
                      </span>
                    </button>
                  ))}
                </div>

                <p>
                  {isEn
                    ? 'Systems and services within the website may be improved or further developed as appropriate to better serve fans.'
                    : 'ทั้งนี้ ระบบและบริการภายในเว็บไซต์อาจมีการปรับปรุงหรือพัฒนาเพิ่มเติมตามความเหมาะสม เพื่อให้สามารถตอบสนองการใช้งานของแฟนคลับได้ดียิ่งขึ้น'}
                </p>
              </div>
            </section>

            {/* Section 04 */}
            <section id="about-04" className="scroll-mt-24 space-y-4">
              <SectionHeading
                number="04"
                titleTh="นโยบายไม่แสวงหาผลกำไร"
                titleEn="Non-Profit Policy"
                subEn="NON-PROFIT POLICY"
              />
              <div className="space-y-4 text-sm sm:text-[15px] leading-relaxed text-[#434050] dark:text-[#CFCAD9] max-w-3xl">
                <p>
                  {isEn
                    ? 'PRIZE FOR DICE affirms that this website was created solely to support the artists and provide information for fans, with no intention of generating profit or personal/team revenue under any circumstances. For clarity, our policy states:'
                    : 'PRIZE FOR DICE ขอยืนยันเจตนารมณ์ในการดำเนินงานว่า เว็บไซต์แห่งนี้จัดทำขึ้นเพื่อสนับสนุนศิลปินและให้บริการข้อมูลแก่แฟนคลับเท่านั้น โดยไม่มีวัตถุประสงค์เพื่อแสวงหาผลกำไรหรือหารายได้เข้าสู่ตัวบุคคลหรือทีมงานผู้จัดทำไม่ว่ากรณีใด ๆ เพื่อให้เกิดความชัดเจน เว็บไซต์มีนโยบายดังต่อไปนี้'}
                </p>

                <ol className="space-y-2 pl-1">
                  {(isEn ? NON_PROFIT_RULES_EN : NON_PROFIT_RULES_TH).map((rule, idx) => (
                    <li key={idx} className="flex items-baseline gap-2.5">
                      <span className="font-mono text-xs sm:text-sm font-bold text-[#6D4AFF] dark:text-[#B9A7FF] tabular-nums shrink-0">
                        {idx + 1}.
                      </span>
                      <span>{rule}</span>
                    </li>
                  ))}
                </ol>

                <p>
                  {isEn
                    ? 'All costs of developing, maintaining, and operating the website—such as domain registration, hosting servers, and technical expenses—are borne entirely by the creator without charging or passing costs to users.'
                    : 'ค่าใช้จ่ายในการพัฒนา ดูแล และบำรุงรักษาเว็บไซต์ เช่น ค่าโดเมน ค่าเซิร์ฟเวอร์ และค่าใช้จ่ายด้านเทคนิคต่าง ๆ เป็นความรับผิดชอบของผู้จัดทำทั้งสิ้น โดยไม่มีการเรียกเก็บหรือผลักภาระค่าใช้จ่ายดังกล่าวให้แก่ผู้ใช้งาน'}
                </p>

                <blockquote className="rounded-xl border border-[#DFD8EE] dark:border-[#342D4F] bg-[#FAF9FD] dark:bg-[#191625] px-5 py-4 text-xs sm:text-sm font-medium text-[#2A2736] dark:text-[#E7E2F7] leading-relaxed">
                  {isEn
                    ? 'We believe supporting an artist never requires financial return, and this website exists purely out of dedication to send love and encouragement to DICE.'
                    : 'เราเชื่อว่าการสนับสนุนศิลปินไม่จำเป็นต้องมีผลตอบแทนทางการเงิน และเว็บไซต์แห่งนี้เกิดขึ้นจากความตั้งใจที่จะส่งต่อความรักและกำลังใจให้กับ DICE เท่านั้น'}
                </blockquote>
              </div>
            </section>

            {/* Section 05 */}
            <section id="about-05" className="scroll-mt-24 space-y-4">
              <SectionHeading
                number="05"
                titleTh="นโยบายเกี่ยวกับข้อมูลและเนื้อหา"
                titleEn="Content Policy"
                subEn="CONTENT POLICY"
              />
              <div className="space-y-3 text-sm sm:text-[15px] leading-relaxed text-[#434050] dark:text-[#CFCAD9] max-w-3xl">
                <p>
                  {isEn
                    ? 'PRIZE FOR DICE prioritizes accuracy and appropriateness in all published information through the following guidelines:'
                    : 'PRIZE FOR DICE ให้ความสำคัญกับความถูกต้องและความเหมาะสมของข้อมูลที่นำเสนอ โดยมีแนวทางดังต่อไปนี้'}
                </p>
                <ul className="space-y-1.5 pl-5 list-disc marker:text-[#6D4AFF] dark:marker:text-[#B9A7FF]">
                  {(isEn
                    ? [
                        'Prioritize information from official announcements by the company and artists',
                        'Verify information prior to publication and cite sources whenever possible',
                        'Never publish false, distorted, or misleading information',
                        'Never publish personal data or content that violates individual privacy',
                        'Never publish content intended to harm the artists, company, or others',
                      ]
                    : [
                        'ให้ความสำคัญกับข้อมูลจากช่องทางประชาสัมพันธ์อย่างเป็นทางการของบริษัทและศิลปิน',
                        'ตรวจสอบข้อมูลก่อนเผยแพร่และระบุแหล่งที่มาเมื่อสามารถทำได้',
                        'ไม่นำเสนอข้อมูลที่เป็นเท็จ บิดเบือน หรือสร้างความเข้าใจผิด',
                        'ไม่เผยแพร่ข้อมูลส่วนบุคคลหรือข้อมูลที่ละเมิดความเป็นส่วนตัว',
                        'ไม่เผยแพร่เนื้อหาที่มีเจตนาสร้างความเสียหายแก่ศิลปิน บริษัท หรือบุคคลอื่น',
                      ]
                  ).map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
                <p>
                  {isEn
                    ? 'The website may update, correct, or unpublish content whenever inaccuracies are found or reasonable cause arises.'
                    : 'เว็บไซต์อาจมีการปรับปรุง แก้ไข หรือระงับการเผยแพร่ข้อมูลเมื่อพบว่ามีข้อผิดพลาดหรือมีเหตุอันสมควร'}
                </p>
              </div>
            </section>

            {/* Section 06 */}
            <section id="about-06" className="scroll-mt-24 space-y-4">
              <SectionHeading
                number="06"
                titleTh="ลิขสิทธิ์และทรัพย์สินทางปัญญา"
                titleEn="Copyright & Intellectual Property"
                subEn="COPYRIGHT & INTELLECTUAL PROPERTY"
              />
              <div className="space-y-3 text-sm sm:text-[15px] leading-relaxed text-[#434050] dark:text-[#CFCAD9] max-w-3xl">
                <p>
                  {isEn
                    ? 'Artist names, group names, logos, photographs, videos, music, and related works associated with DICE may constitute intellectual property belonging to the company, artists, photographers, producers, or respective rights holders.'
                    : 'ชื่อศิลปิน ชื่อวง โลโก้ ภาพถ่าย วิดีโอ เพลง และผลงานต่าง ๆ ที่เกี่ยวข้องกับ DICE อาจเป็นทรัพย์สินทางปัญญาของ บริษัท ศิลปิน ช่างภาพ ผู้ผลิต หรือเจ้าของสิทธิ์ที่เกี่ยวข้อง'}
                </p>
                <p>
                  {isEn
                    ? 'PRIZE FOR DICE claims no ownership over third-party photos, videos, music, logos, trademarks, or works, and citing credits or sources does not imply automatic license. We respect every rights holder under the following principles:'
                    : 'PRIZE FOR DICE ไม่ได้อ้างสิทธิ์ความเป็นเจ้าของในภาพถ่าย วิดีโอ เพลง โลโก้ เครื่องหมายการค้า หรือผลงานที่เป็นของบุคคลอื่น และไม่ได้ถือว่าการระบุเครดิตหรือแหล่งที่มาเป็นการได้รับอนุญาตให้ใช้งานโดยอัตโนมัติ ทั้งนี้ เว็บไซต์ให้ความสำคัญกับการเคารพสิทธิ์ของเจ้าของผลงานทุกฝ่าย โดยมีแนวทางดังนี้'}
                </p>
                <ol className="space-y-2 pl-1">
                  {(isEn ? COPYRIGHT_RULES_EN : COPYRIGHT_RULES_TH).map((rule, idx) => (
                    <li key={idx} className="flex items-baseline gap-2.5">
                      <span className="font-mono text-xs sm:text-sm font-bold text-[#6D4AFF] dark:text-[#B9A7FF] tabular-nums shrink-0">
                        {idx + 1}.
                      </span>
                      <span>{rule}</span>
                    </li>
                  ))}
                </ol>
                <p>
                  {isEn
                    ? 'If you identify any content that may infringe copyright or personal rights, please contact our team using the details in Section 09.'
                    : 'หากพบเนื้อหาที่อาจละเมิดลิขสิทธิ์หรือสิทธิ์ของบุคคลอื่น สามารถติดต่อทีมงานเพื่อแจ้งตรวจสอบได้ตามช่องทางในข้อ 09'}
                </p>
              </div>
            </section>

            {/* Section 07 */}
            <section id="about-07" className="scroll-mt-24 space-y-4">
              <SectionHeading
                number="07"
                titleTh="สถานะเว็บไซต์และข้อสงวนสิทธิ์"
                titleEn="Independent Fan Website Disclaimer"
                subEn="INDEPENDENT FAN WEBSITE DISCLAIMER"
              />
              <div className="space-y-3 text-sm sm:text-[15px] leading-relaxed text-[#434050] dark:text-[#CFCAD9] max-w-3xl">
                <p>
                  {isEn
                    ? 'PRIZEFORDICE.COM is an independent fan website created and managed by fans. It is not an official website of the company or DICE, does not represent DICE or SONRAY MUSIC, claims no endorsement or sponsorship from the label, and has no involvement in internal management at SONRAY MUSIC.'
                    : 'PRIZEFORDICE.COM เป็นเว็บไซต์แฟนคลับที่จัดทำและบริหารงานโดยอิสระจากแฟนคลับ ไม่ใช่เว็บไซต์ทางการของบริษัทหรือวง DICE ไม่ใช่ตัวแทนของ DICE หรือ SONRAY MUSIC และไม่ได้แสดงตนว่าได้รับการรับรองหรือสนับสนุนจากต้นสังกัด รวมถึงไม่มีความเกี่ยวข้องกับการบริหารงานภายในของ SONRAY MUSIC'}
                </p>
                <p>
                  {isEn
                    ? 'This website holds no status as an agent, representative, or official communications channel for the artists or label unless explicitly announced or certified in writing by authorized parties.'
                    : 'เว็บไซต์ไม่ได้รับสถานะเป็นตัวแทน ผู้แทน หรือช่องทางประชาสัมพันธ์อย่างเป็นทางการของศิลปินหรือต้นสังกัด เว้นแต่จะมีการแจ้งหรือรับรองอย่างเป็นทางการเป็นลายลักษณ์อักษรจากผู้มีอำนาจที่เกี่ยวข้อง'}
                </p>
                <p>
                  {isEn
                    ? 'All content, information, and activities on this website are prepared solely to support and inform fans. Users should always verify announcements and official notices via the company and artists’ official channels as well.'
                    : 'เนื้อหา ข้อมูล และกิจกรรมภายในเว็บไซต์จัดทำขึ้นเพื่อสนับสนุนและให้ข้อมูลแก่แฟนคลับเท่านั้น ผู้ใช้งานควรตรวจสอบประกาศและข้อมูลสำคัญจากช่องทางอย่างเป็นทางการของบริษัทและศิลปินควบคู่กันไป'}
                </p>
              </div>
            </section>

            {/* Section 08 */}
            <section id="about-08" className="scroll-mt-24 space-y-4">
              <SectionHeading
                number="08"
                titleTh="เนื้อหาจากผู้เข้าชม"
                titleEn="User-Generated Content"
                subEn="USER-GENERATED CONTENT"
              />
              <div className="space-y-3 text-sm sm:text-[15px] leading-relaxed text-[#434050] dark:text-[#CFCAD9] max-w-3xl">
                <p>
                  {isEn
                    ? 'Where the website allows visitors to submit messages, photos, or content (such as stars and encouragement messages in A Little Galaxy for DICE), PRIZE FOR DICE reserves the right to review, moderate, hide, or remove content that is inappropriate, infringes rights, or violates our terms, prioritizing appropriateness, safety, and respect for others.'
                    : 'ในกรณีที่เว็บไซต์เปิดให้ผู้ใช้งานส่งข้อความ ภาพ หรือเนื้อหาเข้ามาในระบบ (เช่น ข้อความและกำลังใจใน A Little Galaxy for DICE) PRIZE FOR DICE ขอสงวนสิทธิ์ในการตรวจสอบ จัดการ ซ่อน หรือระงับเนื้อหาที่ไม่เหมาะสม ละเมิดสิทธิ์ผู้อื่น หรือขัดต่อข้อกำหนดการให้บริการ โดยให้ความสำคัญกับความเหมาะสม ความปลอดภัย และการไม่ละเมิดสิทธิ์ของผู้อื่น'}
                </p>
                <p>
                  {isEn
                    ? 'Users should only submit content they have the right to publish and must never submit personal information belonging to others without permission.'
                    : 'ผู้ใช้งานควรส่งเฉพาะเนื้อหาที่ตนเองมีสิทธิ์ในการเผยแพร่ และไม่ส่งข้อมูลส่วนบุคคลของบุคคลอื่นโดยไม่ได้รับอนุญาต'}
                </p>
              </div>
            </section>

            {/* Section 09 */}
            <section id="about-09" className="scroll-mt-24 space-y-4">
              <SectionHeading
                number="09"
                titleTh="ช่องทางติดต่อและการปรับปรุงนโยบาย"
                titleEn="Contact & Policy Updates"
                subEn="CONTACT & POLICY UPDATES"
              />
              <div className="space-y-4 text-sm sm:text-[15px] leading-relaxed text-[#434050] dark:text-[#CFCAD9] max-w-3xl">
                <p>
                  {isEn
                    ? 'If you find inaccurate details, inappropriate material, or content that may infringe rights, please contact the PRIZE FOR DICE team with details for review. We welcome feedback and will investigate promptly.'
                    : 'หากพบข้อมูลที่ไม่ถูกต้อง เนื้อหาที่ไม่เหมาะสม หรือเนื้อหาที่อาจละเมิดสิทธิ์ สามารถติดต่อทีมงาน PRIZE FOR DICE เพื่อแจ้งรายละเอียดให้ตรวจสอบได้ ทางทีมงานยินดีรับฟังข้อเสนอแนะและดำเนินการตรวจสอบตามความเหมาะสม'}
                </p>

                <dl className="rounded-xl border border-[#ECEAF3] dark:border-[#262238] divide-y divide-[#ECEAF3] dark:divide-[#262238] bg-[#FAF9FD] dark:bg-[#191625] overflow-hidden">
                  <div className="px-4 sm:px-5 py-3.5 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4 items-center">
                    <dt className="sm:col-span-3 text-[11px] font-bold tracking-[0.14em] uppercase text-[#7B7789] dark:text-[#9893AB]">
                      EMAIL
                    </dt>
                    <dd className="sm:col-span-9">
                      <a
                        href={`mailto:${contactEmail}`}
                        className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#5B35F5] dark:text-[#C5B6FF] hover:underline"
                      >
                        <Mail className="w-3.5 h-3.5 shrink-0" />
                        <span>{contactEmail}</span>
                      </a>
                    </dd>
                  </div>
                  <div className="px-4 sm:px-5 py-3.5 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4 items-center">
                    <dt className="sm:col-span-3 text-[11px] font-bold tracking-[0.14em] uppercase text-[#7B7789] dark:text-[#9893AB]">
                      WEBSITE
                    </dt>
                    <dd className="sm:col-span-9">
                      <a
                        href="https://prizefordice.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#5B35F5] dark:text-[#C5B6FF] hover:underline"
                      >
                        <span>https://prizefordice.com</span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      </a>
                    </dd>
                  </div>
                </dl>

                <p>
                  {isEn
                    ? 'PRIZE FOR DICE may update operational details and website policies as appropriate to reflect service updates, relevant terms, and user rights. The latest revision date appears at the top of this document, and significant updates will be communicated through appropriate channels.'
                    : 'PRIZE FOR DICE อาจปรับปรุงรายละเอียดเกี่ยวกับการดำเนินงานและนโยบายของเว็บไซต์ตามความเหมาะสม เพื่อให้สอดคล้องกับรูปแบบการให้บริการ ข้อกำหนดที่เกี่ยวข้อง และสิทธิ์ของผู้ใช้งาน โดยจะแสดงวันที่ปรับปรุงล่าสุดไว้ที่ส่วนหัวของเอกสารเมื่อมีการแก้ไข และการเปลี่ยนแปลงที่สำคัญจะได้รับการแจ้งให้ผู้ใช้งานทราบผ่านช่องทางที่เหมาะสม'}
                </p>
              </div>
            </section>

            {/* Centered Closing Statement */}
            <div className="pt-8 border-t border-[#ECEAF3] dark:border-[#262238] text-center space-y-2 max-w-lg mx-auto">
              <p className="text-xs text-[#7A7788] dark:text-[#9893AB]">
                {isEn ? 'With dedication to support DICE' : 'ด้วยความตั้งใจที่จะสนับสนุน DICE'}
              </p>
              <p className="text-xl sm:text-2xl font-bold tracking-tight text-[#141724] dark:text-white">
                PRIZE FOR DICE
              </p>
              <p className="text-xs text-[#6B677B] dark:text-[#A19DB2] leading-relaxed">
                {isEn
                  ? 'An independent fan website built with love, care, and voluntary dedication from fans.'
                  : 'เว็บไซต์แฟนคลับอิสระที่จัดทำขึ้นด้วยความรัก ความตั้งใจ และความสมัครใจของแฟนคลับ'}
              </p>
              <p className="text-[11px] font-semibold tracking-[0.2em] uppercase text-[#6D4AFF] dark:text-[#B9A7FF] pt-1">
                PRIZEFORDICE.COM
              </p>
            </div>

            {/* Bottom Actions & Related Policies */}
            <div className="pt-6 border-t border-[#ECEAF3] dark:border-[#262238] flex flex-wrap items-center justify-between gap-4 print:hidden">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onNavigate('/dice/members')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#6D4AFF] hover:bg-[#5734E6] text-white text-xs sm:text-sm font-semibold shadow-xs transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Dices className="w-4 h-4" />
                  <span>{isEn ? 'Meet DICE Members' : 'รู้จักสมาชิก DICE'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/schedule')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#EFEAFF] dark:bg-[#241C40] border border-[#DFD6FF] dark:border-[#392E63] text-xs sm:text-sm font-semibold text-[#4930A8] dark:text-[#EFEAFF] hover:bg-[#E4DBFF] dark:hover:bg-[#2E2450] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Calendar className="w-4 h-4 text-[#6D4AFF] dark:text-[#C5B6FF]" />
                  <span>{isEn ? 'View #DICESCHEDULE' : 'ดูปฏิทินตารางงาน'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/contact')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#EFEAFF] dark:bg-[#241C40] border border-[#DFD6FF] dark:border-[#392E63] text-xs sm:text-sm font-semibold text-[#4930A8] dark:text-[#EFEAFF] hover:bg-[#E4DBFF] dark:hover:bg-[#2E2450] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Mail className="w-4 h-4 text-[#6D4AFF] dark:text-[#C5B6FF]" />
                  <span>{isEn ? 'Contact' : 'ติดต่อสอบถาม'}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-[#777584] dark:text-[#A19DB2]">
                <button
                  type="button"
                  onClick={() => onNavigate('/')}
                  className="text-[#6D4AFF] dark:text-[#B9A7FF] hover:underline cursor-pointer"
                >
                  {isEn ? 'Home' : 'หน้าหลัก'}
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => onNavigate('/terms')}
                  className="text-[#6D4AFF] dark:text-[#B9A7FF] hover:underline cursor-pointer"
                >
                  {isEn ? 'Terms of Service' : 'Terms of Service'}
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => onNavigate('/privacy')}
                  className="text-[#6D4AFF] dark:text-[#B9A7FF] hover:underline cursor-pointer"
                >
                  {isEn ? 'Privacy Policy' : 'Privacy Policy'}
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => onNavigate('/disclaimer')}
                  className="text-[#6D4AFF] dark:text-[#B9A7FF] hover:underline cursor-pointer"
                >
                  {isEn ? 'Disclaimer' : 'Disclaimer'}
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => onNavigate('/copyright')}
                  className="text-[#6D4AFF] dark:text-[#B9A7FF] hover:underline cursor-pointer"
                >
                  {isEn ? 'Copyright Policy' : 'Copyright Policy'}
                </button>
              </div>
            </div>
          </div>
        </motion.article>

        <div className="mt-6 print:hidden">
          <PageCustomBlocks pageKey="about" onNavigate={onNavigate} />
        </div>
      </div>
    </section>
  );
}
