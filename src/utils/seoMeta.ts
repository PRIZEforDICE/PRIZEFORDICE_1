import { FANSUB_MAINTENANCE_ENABLED } from '../data/fansubDefaults';
import { FEATURE_FLAGS } from '../config/features';

export interface RouteSeoMeta {
  title: string;
  description: string;
  h1: string;
  lead: string;
  pageType: string;
  canonicalPath: string;
  breadcrumbLabel: string;
  parentPath?: string;
  noIndex?: boolean;
  ogType?: 'website' | 'article';
  ogImage?: string;
}

export interface PrimarySitelinkItem {
  path: string;
  navLabel: string;
  schemaName: string;
  description: string;
}

export const HOME_DEFAULT_TITLE =
  'PRIZE FOR DICE | ข่าวสาร ตารางงาน และผลงานวง DICE (SONRAY MUSIC)';

export const HOME_DEFAULT_DESCRIPTION =
  'เว็บไซต์แฟนคลับ PRIZE FOR DICE รวบรวมข่าว DICE ตารางงาน DICE (#DICESCHEDULE) ประวัติสมาชิกทั้ง 10 คน ผลงานเพลง และคลังภาพวงไดซ์ (SONRAY MUSIC)';

export const PRIMARY_SITELINK_ITEMS: PrimarySitelinkItem[] = [
  {
    path: '/schedule',
    navLabel: 'Schedule | ตารางงาน DICE',
    schemaName: 'ตารางงาน DICE (#DICESCHEDULE)',
    description: 'อัปเดตตารางงาน DICE งานเปิด งานปิด คอนเสิร์ต และรายการออกอากาศของวงไดซ์',
  },
  {
    path: '/news',
    navLabel: 'News | ข่าว DICE',
    schemaName: 'ข่าว DICE & Updates',
    description: 'ติดตามข่าวสาร ประกาศสำคัญ ผลงาน และความเคลื่อนไหวล่าสุดของวง DICE',
  },
  {
    path: '/dice/members',
    navLabel: 'DICE Members | สมาชิก 10 คน',
    schemaName: 'สมาชิกวง DICE ทั้ง 10 คน',
    description: 'ประวัติ ข้อมูล และช่องทางติดตามสมาชิกวง DICE ทั้ง 10 คน (SONRAY MUSIC)',
  },
  {
    path: '/works',
    navLabel: 'Works | ผลงานเพลงและอัลบั้ม',
    schemaName: 'Works & Discography | ผลงานเพลง DICE',
    description: 'รวมผลงานเพลง อัลบั้ม POSSIBILITIES และซิงเกิลยูนิต DICEBLUE / DICERED',
  },
  ...(FEATURE_FLAGS.galleryEnabled
    ? [
        {
          path: '/gallery',
          navLabel: 'Gallery | คลังภาพ DICE',
          schemaName: 'Gallery | คลังภาพและวิดีโอ DICE',
          description: 'คลังภาพถ่ายและวิดีโอโมเมนต์สเตจของวง DICE โดยแฟนคลับ PRIZE',
        },
      ]
    : []),
  {
    path: '/prize-guide',
    navLabel: "P'PRIZE Guide | คู่มือแฟนคลับ",
    schemaName: "P'PRIZE Guide | คู่มือแฟนคลับ DICE",
    description: 'คู่มือเริ่มต้นติดตามวง DICE สำหรับแฟนคลับใหม่และช่องทาง Official',
  },
  ...(FEATURE_FLAGS.littleGalaxyEnabled
    ? [
        {
          path: '/little-galaxy',
          navLabel: 'Little Galaxy | กาแล็กซีแห่งความทรงจำ',
          schemaName: 'A Little Galaxy for DICE — PRIZE FOR DICE',
          description: 'กาแล็กซีเล็ก ๆ ที่แฟนคลับสามารถฝากข้อความและกำลังใจถึงน้องไดซ์ทั้ง 10 คน',
        },
      ]
    : []),
  {
    path: '/about',
    navLabel: 'About Website | เกี่ยวกับเว็บ',
    schemaName: 'About Website | เกี่ยวกับ PRIZE FOR DICE',
    description: 'ข้อมูลความเป็นมาและเจตนารมณ์ของเว็บไซต์แฟนคลับ PRIZE FOR DICE',
  },
  {
    path: '/contact',
    navLabel: 'Contact | ติดต่อทีมงาน',
    schemaName: 'Contact | ติดต่อ PRIZE FOR DICE',
    description: 'ช่องทางติดต่อผู้ดูแลเว็บไซต์แฟนคลับ PRIZE FOR DICE',
  },
];

export function normalizeSeoPath(rawPath: string): string {
  const clean = (rawPath || '/').split('?')[0].trim() || '/';
  if (clean.length > 1 && clean.endsWith('/')) {
    return clean.slice(0, -1);
  }
  return clean;
}

export function slugifySeoSlug(input: string, fallbackPrefix = 'item'): string {
  const ascii = (input || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\u0E00-\u0E7F]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
  return ascii || `${fallbackPrefix}-${Date.now()}`;
}

export function truncateSeoText(text: string, maxLen: number): string {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  if (!clean || clean.length <= maxLen) return clean;
  return `${clean.slice(0, Math.max(10, maxLen - 1)).trim()}…`;
}

export interface DynamicNewsMetaInput {
  id: string;
  slug?: string;
  title: string;
  description?: string;
  displayDate?: string;
  coverImage?: string;
  seoTitle?: string;
  seoDescription?: string;
}

export function buildNewsItemSeoMeta(item: DynamicNewsMetaInput): RouteSeoMeta {
  const slugOrId = (item.slug || item.id).trim();
  const baseTitle = item.seoTitle?.trim()
    ? item.seoTitle.trim()
    : `${truncateSeoText(item.title, 62)} | ข่าว DICE — PRIZE FOR DICE`;
  const rawDesc =
    item.seoDescription?.trim() ||
    item.description?.trim() ||
    `${item.title}${item.displayDate ? ` (${item.displayDate})` : ''} — อ่านข่าวสารและอัปเดตวง DICE บน PRIZE FOR DICE`;
  return {
    title: baseTitle,
    description: truncateSeoText(rawDesc, 160),
    h1: item.title,
    lead: truncateSeoText(item.description?.trim() || item.title, 220),
    pageType: 'NewsArticle',
    canonicalPath: `/news/${encodeURIComponent(slugOrId)}`,
    breadcrumbLabel: truncateSeoText(item.title, 42),
    parentPath: '/news',
    ogType: 'article',
    ogImage: item.coverImage?.trim() || undefined,
  };
}

export interface DynamicScheduleMetaInput {
  id: string;
  title: string;
  date?: string;
  timeDisplay?: string;
  location?: string;
  relatedArtist?: string;
  description?: string;
  posterImage?: string;
  seoTitle?: string;
  seoDescription?: string;
}

export function buildScheduleItemSeoMeta(item: DynamicScheduleMetaInput): RouteSeoMeta {
  const datePart = item.date ? ` (${item.date})` : '';
  const baseTitle = item.seoTitle?.trim()
    ? item.seoTitle.trim()
    : `${truncateSeoText(item.title, 52)}${datePart} | ตารางงาน DICE`;
  const locationPart = item.location && item.location !== '-' ? ` สถานที่: ${item.location}` : '';
  const timePart = item.timeDisplay ? ` เวลา ${item.timeDisplay}` : '';
  const artistPart = item.relatedArtist ? ` ศิลปิน: ${item.relatedArtist}` : '';
  const autoDesc = `ตารางงาน DICE วันที่ ${item.date || ''}${timePart} — ${item.title}${locationPart}${artistPart}`.trim();
  const rawDesc = item.seoDescription?.trim() || item.description?.trim() || autoDesc;
  return {
    title: baseTitle,
    description: truncateSeoText(rawDesc, 160),
    h1: `${item.title} — ตารางงาน DICE (${item.date || 'TBA'})`,
    lead: truncateSeoText(item.description?.trim() || autoDesc, 220),
    pageType: 'WebPage',
    canonicalPath: `/schedule/${encodeURIComponent(item.id)}`,
    breadcrumbLabel: truncateSeoText(item.title, 40),
    parentPath: '/schedule',
    ogType: 'website',
    ogImage: item.posterImage?.trim() || undefined,
  };
}

export function getRouteSeoMeta(rawPath: string, isNotFound = false): RouteSeoMeta {
  const pathname = normalizeSeoPath(rawPath);

  if (isNotFound) {
    return {
      title: 'ไม่พบหน้าที่ต้องการ (404) — PRIZE FOR DICE',
      description: 'ไม่พบหน้าที่คุณต้องการบนเว็บไซต์แฟนคลับ PRIZE FOR DICE (prizefordice.com)',
      h1: '404 — ไม่พบหน้าที่ต้องการ (Page Not Found)',
      lead: 'ลิงก์หรือเส้นทางที่คุณเปิดไม่มีอยู่ในระบบ กรุณากลับสู่หน้าหลักหรือเลือกหมวดหมู่ที่ต้องการ',
      pageType: 'WebPage',
      canonicalPath: pathname,
      breadcrumbLabel: '404 Not Found',
      noIndex: true,
    };
  }

  if (
    pathname === '/admin' ||
    pathname.startsWith('/admin/') ||
    pathname === '/login' ||
    pathname === '/signup' ||
    pathname === '/forgot-password' ||
    pathname === '/dashboard' ||
    pathname === '/account'
  ) {
    const isAdmin = pathname === '/admin' || pathname.startsWith('/admin/');
    return {
      title: isAdmin ? 'Admin Console — PRIZE FOR DICE' : 'Member Account — PRIZE FOR DICE',
      description: 'พื้นที่จัดการบัญชีและระบบหลังบ้านสำหรับสมาชิกและผู้ดูแล PRIZE FOR DICE',
      h1: isAdmin ? 'ระบบจัดการเว็บไซต์ PRIZE FOR DICE' : 'บัญชีสมาชิก PRIZE FOR DICE',
      lead: 'พื้นที่สำหรับเข้าสู่ระบบและจัดการข้อมูลบัญชีบน prizefordice.com',
      pageType: 'WebPage',
      canonicalPath: pathname,
      breadcrumbLabel: isAdmin ? 'Admin' : 'Account',
      noIndex: true,
    };
  }

  switch (pathname) {
    case '/':
      return {
        title: HOME_DEFAULT_TITLE,
        description: HOME_DEFAULT_DESCRIPTION,
        h1: 'PRIZE FOR DICE — รวมข่าวสาร ตารางงาน และข้อมูลวง DICE โดยแฟนคลับ',
        lead: 'พื้นที่แฟนคลับอิสระสำหรับติดตามวง DICE (ไดซ์) ค่าย SONRAY MUSIC ทั้งข่าว DICE ตารางงาน #DICESCHEDULE ผลงานเพลง คลังภาพ และประวัติสมาชิกทั้ง 10 คน',
        pageType: 'WebPage',
        canonicalPath: '/',
        breadcrumbLabel: 'Home',
      };
    case '/about':
      return {
        title: 'เกี่ยวกับ PRIZE FOR DICE (Fan Website for DICE) — prizefordice.com',
        description:
          'ทำความรู้จักเว็บไซต์ PRIZE FOR DICE เว็บไซต์แฟนคลับอิสระของวง DICE (ไดซ์) ค่าย SONRAY MUSIC ที่รวบรวมข่าว ตารางงาน ผลงาน และข้อมูลสมาชิกทั้ง 10 คน',
        h1: 'เกี่ยวกับเว็บไซต์แฟนคลับ PRIZE FOR DICE',
        lead: 'เว็บไซต์ที่จัดทำขึ้นโดยแฟนคลับเพื่อประชาสัมพันธ์ข่าวสาร ตารางงาน #DICESCHEDULE ผลงานเพลง คลังภาพ และข้อมูลวง DICE ให้แฟนคลับและผู้สนใจรู้จัก DICE มากขึ้น',
        pageType: 'AboutPage',
        canonicalPath: '/about',
        breadcrumbLabel: 'About Website',
      };
    case '/contact':
      return {
        title: 'ติดต่อทีมงาน PRIZE FOR DICE (Contact Fan Site Admins)',
        description:
          'ช่องทางติดต่อผู้ดูแลเว็บไซต์แฟนคลับ PRIZE FOR DICE สำหรับแจ้งแก้ไขข้อมูลข่าว ตารางงาน แจ้งปัญหาการใช้งาน หรือส่งข้อเสนอแนะ',
        h1: 'ติดต่อทีมงาน PRIZE FOR DICE (Contact)',
        lead: 'สอบถาม แจ้งปัญหาการใช้งานเว็บไซต์ หรือส่งข้อมูลเพิ่มเติมถึงผู้ดูแล PRIZE FOR DICE ได้ทางอีเมลและช่องทางทางการของเรา',
        pageType: 'ContactPage',
        canonicalPath: '/contact',
        breadcrumbLabel: 'Contact',
      };
    case '/terms':
    case '/terms-of-service':
      return {
        title: 'ข้อกำหนดการใช้งาน (Terms of Service) — PRIZE FOR DICE',
        description:
          'ข้อกำหนดและเงื่อนไขการใช้งานเว็บไซต์แฟนคลับ PRIZE FOR DICE (prizefordice.com) และกติกาการแบ่งปันสื่อในคลังภาพวง DICE',
        h1: 'ข้อกำหนดการใช้งาน (Terms of Service)',
        lead: 'เงื่อนไขการใช้งานแพลตฟอร์มแฟนคลับอิสระ prizefordice.com และแนวทางการอัปโหลดภาพถ่ายในคลังแกลเลอรี่',
        pageType: 'WebPage',
        canonicalPath: '/terms',
        breadcrumbLabel: 'Terms of Service',
      };
    case '/privacy':
    case '/privacy-policy':
      return {
        title: 'นโยบายความเป็นส่วนตัว (Privacy Policy) — PRIZE FOR DICE',
        description:
          'นโยบายความเป็นส่วนตัวและการคุ้มครองข้อมูลส่วนบุคคลสำหรับสมาชิกและผู้เข้าชมเว็บไซต์ PRIZE FOR DICE (prizefordice.com)',
        h1: 'นโยบายความเป็นส่วนตัว (Privacy Policy)',
        lead: 'รายละเอียดการเก็บรวบรวม ใช้ และคุ้มครองข้อมูลของสมาชิกบนเว็บไซต์ prizefordice.com',
        pageType: 'WebPage',
        canonicalPath: '/privacy',
        breadcrumbLabel: 'Privacy Policy',
      };
    case '/disclaimer':
      return {
        title: 'ข้อจำกัดความรับผิดชอบ (Disclaimer) — PRIZE FOR DICE',
        description:
          'คำชี้แจงสถานะเว็บไซต์แฟนคลับอิสระ PRIZEFORDICE.COM สิทธิ์ในทรัพย์สินทางปัญญา ความถูกต้องของข้อมูล การไม่แสวงหากำไร และข้อจำกัดความรับผิดชอบ',
        h1: 'ข้อจำกัดความรับผิดชอบ (Disclaimer)',
        lead: 'PRIZEFORDICE.COM เป็นเว็บไซต์แฟนคลับอิสระสำหรับสนับสนุนวง DICE โดยไม่เกี่ยวข้องอย่างเป็นทางการกับต้นสังกัด SONRAY MUSIC และไม่แสวงหากำไร',
        pageType: 'WebPage',
        canonicalPath: '/disclaimer',
        breadcrumbLabel: 'Disclaimer',
      };
    case '/copyright':
    case '/copyright-policy':
      return {
        title: 'นโยบายลิขสิทธิ์และทรัพย์สินทางปัญญา (Copyright Policy) — PRIZE FOR DICE',
        description:
          'นโยบายลิขสิทธิ์ของ PRIZEFORDICE.COM คำชี้แจงสถานะเว็บไซต์แฟนคลับอิสระไม่แสวงหากำไร การให้เครดิตเจ้าของสิทธิ์ และขั้นตอนแจ้งลบเนื้อหา',
        h1: 'นโยบายลิขสิทธิ์และทรัพย์สินทางปัญญา (Copyright Policy)',
        lead: 'คำชี้แจงเรื่องสิทธิ์ในภาพถ่าย วิดีโอ ชื่อศิลปิน และผลงานของบุคคลที่สาม รวมถึงช่องทางติดต่อสำหรับเจ้าของลิขสิทธิ์บน PRIZEFORDICE.COM',
        pageType: 'WebPage',
        canonicalPath: '/copyright',
        breadcrumbLabel: 'Copyright Policy',
      };
    case '/help':
      return {
        title: 'ศูนย์ช่วยเหลือและคำถามที่พบบ่อย (Help & FAQ) — PRIZE FOR DICE',
        description:
          'คู่มือการใช้งานเว็บไซต์ PRIZE FOR DICE วิธีบันทึกตารางงาน DICE ลงปฏิทิน การติดตั้งแอป และคำถามที่พบบ่อยสำหรับแฟนคลับ',
        h1: 'ศูนย์ช่วยเหลือและคำถามที่พบบ่อย (Help & FAQ)',
        lead: 'รวมคำตอบและวิธีใช้งานปฏิทินตารางงาน #DICESCHEDULE คลังภาพ Gallery ระบบสมาชิก และการติดตั้งแอป',
        pageType: 'FAQPage',
        canonicalPath: '/help',
        breadcrumbLabel: 'Help & FAQ',
      };
    case '/status':
      return {
        title: 'สถานะเว็บไซต์และบริการหลัก (System Status) — PRIZE FOR DICE',
        description:
          'ตรวจสอบสถานะความพร้อมใช้งานของเว็บไซต์ PRIZE FOR DICE ระบบสมาชิก คลังภาพ Gallery และ A Little Galaxy for DICE แบบเรียลไทม์',
        h1: 'สถานะเว็บไซต์ PRIZE FOR DICE (System Status)',
        lead: 'ตรวจสอบความพร้อมใช้งานของ API ระบบสมาชิก คลังข้อมูล และ A Little Galaxy for DICE',
        pageType: 'WebPage',
        canonicalPath: '/status',
        breadcrumbLabel: 'System Status',
      };
    case '/schedule':
      return {
        title: 'ตารางงาน DICE (#DICESCHEDULE) อัปเดตอีเวนต์ล่าสุด — PRIZE FOR DICE',
        description:
          'เช็กตารางงานวง DICE (#DICESCHEDULE) ครบทุกงานเปิด งานปิด รายการทีวี คอนเสิร์ต และไลฟ์สตรีม พร้อมเวลา สถานที่ และรายชื่อสมาชิกที่เข้าร่วม',
        h1: 'ตารางงานวง DICE (#DICESCHEDULE)',
        lead: 'ติดตามกำหนดการอีเวนต์ งานเปิด งานปิด รายการออกอากาศ และตารางงานทั้งหมดของวง DICE (SONRAY MUSIC) ในปฏิทินเดียว',
        pageType: 'CollectionPage',
        canonicalPath: '/schedule',
        breadcrumbLabel: 'ตารางงาน DICE',
      };
    case '/news':
      return {
        title: 'ข่าว DICE อัปเดตข่าวสารและประกาศล่าสุดของวงไดซ์ — PRIZE FOR DICE',
        description:
          'รวมข่าว DICE ประกาศสำคัญ รีแคปงานอีเวนต์ สถิติยอดสตรีม และความเคลื่อนไหวล่าสุดของสมาชิกวง DICE (SONRAY MUSIC)',
        h1: 'ข่าวสารและประกาศล่าสุดของวง DICE',
        lead: 'ติดตามข่าว DICE ประกาศงานแฟนคอนเสิร์ต ผลงานเพลงใหม่ และกิจกรรมของสมาชิกทั้ง 10 คน',
        pageType: 'CollectionPage',
        canonicalPath: '/news',
        breadcrumbLabel: 'ข่าวสาร DICE',
      };
    case '/works':
      return {
        title: 'ผลงานเพลงและอัลบั้มวง DICE (Discography) — PRIZE FOR DICE',
        description:
          'รวมผลงานเพลงและอัลบั้มทั้งหมดของวง DICE ค่าย SONRAY MUSIC ทั้งอัลบั้ม POSSIBILITIES, DICE 1st Single Album 2 และยูนิต DICEBLUE / DICERED',
        h1: 'ผลงานเพลงและอัลบั้มของวง DICE (Works & Discography)',
        lead: 'สำรวจสตูดิโออัลบั้ม POSSIBILITIES (9 เพลง), DICE 1st Single Album 2 และซิงเกิลจากยูนิต DICEBLUE / DICERED พร้อมลิงก์ฟังเพลง Official',
        pageType: 'CollectionPage',
        canonicalPath: '/works',
        breadcrumbLabel: 'ผลงานเพลง DICE',
      };
    case '/works/music':
      return {
        title: 'รวมเพลงทั้งหมดของ DICE (All Songs & Singles) — PRIZE FOR DICE',
        description:
          'ฟังและดูรายชื่อซิงเกิลทั้งหมดของวง DICE ตั้งแต่ Mona Lisa ถึงเพลงล่าสุดและยูนิต DICEBLUE / DICERED พร้อมลิงก์สตรีมมิงทางการ',
        h1: 'เพลงและซิงเกิลทั้งหมดของ DICE (All Songs)',
        lead: 'รวมเพลงทุกซิงเกิลของวง DICE ค่าย SONRAY MUSIC และยูนิตย่อย พร้อมลิงก์รับฟังและรับชม MV อย่างเป็นทางการ',
        pageType: 'CollectionPage',
        canonicalPath: '/works/music',
        breadcrumbLabel: 'All Songs',
        parentPath: '/works',
      };
    case '/works/albums':
      return {
        title: 'อัลบั้มและยูนิตวง DICE (Albums & Units) — PRIZE FOR DICE',
        description:
          'รายละเอียดอัลบั้ม POSSIBILITIES, DICE 1st Single Album 2 และยูนิตพิเศษ DICEBLUE / DICERED ของวง DICE พร้อมรายชื่อแทร็กครบทุกเพลง',
        h1: 'อัลบั้มและยูนิตของวง DICE (Albums & Units)',
        lead: 'รวบรวมข้อมูลสตูดิโออัลบั้ม ซิงเกิลอัลบั้ม และโปรเจกต์ยูนิต DICEBLUE / DICERED ของ DICE',
        pageType: 'CollectionPage',
        canonicalPath: '/works/albums',
        breadcrumbLabel: 'Albums & Units',
        parentPath: '/works',
      };
    case '/dice':
      return {
        title: 'วง DICE (ไดซ์) ค่าย SONRAY MUSIC ข้อมูลและภาพรวมวง — PRIZE FOR DICE',
        description:
          'ทำความรู้จักวง DICE (ไดซ์) บอยกรุ๊ป T-Pop 10 สมาชิกภายใต้สังกัด SONRAY MUSIC (TADA Entertainment) เดบิวต์ 19 มีนาคม 2567 พร้อมสมาชิก ผลงาน และข้อมูลวง',
        h1: 'ทำความรู้จักวง DICE (ไดซ์) — SONRAY MUSIC',
        lead: 'ศูนย์รวมข้อมูลวง DICE บอยกรุ๊ป T-Pop 10 คนจากรายการ 789 SURVIVAL สู่การเดบิวต์ภายใต้ SONRAY MUSIC',
        pageType: 'ProfilePage',
        canonicalPath: '/dice',
        breadcrumbLabel: 'รู้จักวง DICE',
      };
    case '/dice/members':
      return {
        title: 'สมาชิกวง DICE ทั้ง 10 คน ประวัติและช่องทางติดตาม — PRIZE FOR DICE',
        description:
          'ประวัติสมาชิกวง DICE ทั้ง 10 คน: MIN (มิน), ALEX (อเล็กซ์), JAY (เจย์), APO (อาโป), JISANG (จีซัง), OBO (โอโบ), CHEESE (ชีส), MADDOC (แมดดอค), OTTO (อ๊อตโต้), FRAME (เฟรม)',
        h1: 'สมาชิกวง DICE ทั้ง 10 คน (DICE Members)',
        lead: 'ทำความรู้จักสมาชิกทั้ง 10 คนของวง DICE ยูนิต DICEBLUE และ DICERED พร้อมวันเกิด ตำแหน่ง และช่องทาง IG / X / TikTok',
        pageType: 'ProfilePage',
        canonicalPath: '/dice/members',
        breadcrumbLabel: 'สมาชิก DICE',
        parentPath: '/dice',
      };
    case '/dice/about':
    case '/dice/meaning':
      return {
        title: 'ความหมายชื่อวง DICE, แฟนคลับ PRIZE และยูนิตย่อย — PRIZE FOR DICE',
        description:
          'ความหมายของชื่อวง DICE (Every Roll Moves Forward), ที่มาของชื่อแฟนคลับ PRIZE และแนวคิดยูนิต DICEBLUE กับ DICERED',
        h1: 'ความหมายชื่อวง DICE, ยูนิต และแฟนคลับ PRIZE',
        lead: 'เจาะลึกความหมายชื่อวง DICE สัญลักษณ์ลูกเต๋า ความหมายของคำว่า PRIZE และความแตกต่างของยูนิต DICEBLUE และ DICERED',
        pageType: 'AboutPage',
        canonicalPath: '/dice/about',
        breadcrumbLabel: 'ความหมายวง DICE',
        parentPath: '/dice',
      };
    case '/dice/information':
    case '/dice/history':
    case '/information':
      return {
        title: 'ประวัติและเส้นทางเดบิวต์วง DICE (789 SURVIVAL สู่ SONRAY MUSIC) — PRIZE FOR DICE',
        description:
          'ประวัติวง DICE ตั้งแต่จุดเริ่มต้นในรายการ 789 SURVIVAL การฟอร์มวง 10 สมาชิก และวันเดบิวต์ 19 มีนาคม 2567 ด้วยซิงเกิล Mona Lisa',
        h1: 'เส้นทางและประวัติของวง DICE (SONRAY MUSIC)',
        lead: 'ไทม์ไลน์เส้นทางการเติบโตของสมาชิกวง DICE ตั้งแต่ช่วงฝึกซ้อม 789 SURVIVAL จนถึงการเดบิวต์และผลงานปัจจุบัน',
        pageType: 'AboutPage',
        canonicalPath: pathname === '/information' ? '/dice' : '/dice/information',
        breadcrumbLabel: 'ประวัติวง DICE',
        parentPath: '/dice',
      };
    case '/gallery':
    case '/dice/gallery':
      return {
        title: 'Gallery คลังภาพและวิดีโอวง DICE & PRIZE — PRIZE FOR DICE',
        description:
          'ชมภาพถ่ายและวิดีโอสเตจของวง DICE จากแฟนคลับ PRIZE แบ่งปันโมเมนต์ความทรงจำของสมาชิกทั้ง 10 คนในงานอีเวนต์และคอนเสิร์ต',
        h1: 'คลังภาพและวิดีโอวง DICE (PRIZE Gallery)',
        lead: 'พื้นที่รวบรวมภาพถ่าย วิดีโอโมเมนต์สเตจ และความทรงจำร่วมกันของชาว PRIZE และวง DICE',
        pageType: 'ImageGallery',
        canonicalPath: '/gallery',
        breadcrumbLabel: 'Gallery',
      };
    case '/gallery/upload':
      return {
        title: 'อัปโหลดภาพและวิดีโอเข้าคลัง Gallery DICE — PRIZE FOR DICE',
        description:
          'ร่วมแบ่งปันภาพถ่ายและคลิปโมเมนต์น่ารักของวง DICE เข้าสู่คลังแกลเลอรี่ชุมชนแฟนคลับ PRIZE FOR DICE',
        h1: 'แบ่งปันภาพถ่ายและวิดีโอเข้าคลังแกลเลอรี่ DICE',
        lead: 'อัปโหลดภาพถ่ายหรืองานสเตจของวง DICE พร้อมระบุเครดิตผู้ถ่ายเพื่อแบ่งปันให้ชาว PRIZE',
        pageType: 'WebPage',
        canonicalPath: '/gallery/upload',
        breadcrumbLabel: 'Upload Gallery',
        parentPath: '/gallery',
      };
    case '/prize-guide':
      return {
        title: "P'PRIZE Guide | คู่มือเริ่มต้นติดตามวง DICE สำหรับแฟนคลับใหม่",
        description:
          'คู่มือพี่ไพรซ์สำหรับผู้ที่เพิ่งเริ่มรู้จักวง DICE รวมขั้นตอนติดตามประวัติสมาชิก ผลงานเพลง ตารางงาน #DICESCHEDULE และลิงก์ Official ครบทุกช่องทาง',
        h1: "คู่มือพี่ไพรซ์ (P'PRIZE Guide) สำหรับติดตามวง DICE",
        lead: 'เริ่มต้นทำความรู้จักวง DICE อย่างเป็นระบบ ตั้งแต่สมาชิก 10 คน เพลงแนะนำ ตารางงาน ไปจนถึงช่องทาง Official ของ SONRAY MUSIC',
        pageType: 'WebPage',
        canonicalPath: '/prize-guide',
        breadcrumbLabel: "P'PRIZE Guide",
      };
    case '/fanbase':
    case '/fanbases':
      return {
        title: 'ข้อมูลแฟนเบสวง DICE (PRIZE Fanbases) — PRIZE FOR DICE',
        description:
          'ศูนย์รวบรวมข้อมูลบ้านแฟนเบสสมาชิกวง DICE ทั้ง 10 คน ทีมซัพพอร์ตในไทย และบ้านแฟนเบสต่างประเทศของชาว PRIZE',
        h1: 'ข้อมูลบ้านแฟนเบสวง DICE (PRIZE Fanbases)',
        lead: 'ศูนย์รวมรายชื่อบ้านแฟนเบสสมาชิก 10 คน ทีมซัพพอร์ตในไทย (DICE Chart, PRIZE PROJECT, VOTE & STREAM) และบ้านแฟนเบสต่างประเทศ',
        pageType: 'WebPage',
        canonicalPath: '/fanbase',
        breadcrumbLabel: 'ข้อมูลแฟนเบส',
      };
    case '/roadmap':
      return {
        title: 'แผนพัฒนาเว็บไซต์ (Roadmap) — PRIZE FOR DICE',
        description:
          'ติดตามแผนพัฒนาฟีเจอร์ใหม่และการปรับปรุงประสบการณ์ใช้งานเว็บไซต์แฟนคลับ PRIZE FOR DICE',
        h1: 'แผนพัฒนาเว็บไซต์ PRIZE FOR DICE (Roadmap)',
        lead: 'อัปเดตฟีเจอร์ใหม่และเป้าหมายการพัฒนาแพลตฟอร์ม PRIZE FOR DICE สำหรับแฟนคลับวง DICE',
        pageType: 'WebPage',
        canonicalPath: '/roadmap',
        breadcrumbLabel: 'Roadmap',
      };
    case '/search':
      return {
        title: 'ค้นหาข้อมูลวง DICE — PRIZE FOR DICE',
        description:
          'ค้นหาข่าว DICE ตารางงาน #DICESCHEDULE ผลงานเพลง สมาชิก และภาพในคลังแกลเลอรี่บน PRIZE FOR DICE',
        h1: 'ค้นหาข้อมูลใน PRIZE FOR DICE',
        lead: 'ค้นหาข่าวสาร ตารางงาน เพลง อัลบั้ม และข้อมูลสมาชิกวง DICE ทั้งหมดในเว็บไซต์',
        pageType: 'SearchResultsPage',
        canonicalPath: '/search',
        breadcrumbLabel: 'Search',
        noIndex: true,
      };
    case '/extension':
      return {
        title: 'Extensions & Tools | เครื่องมือติดตามชาร์ตและสถิติวง DICE — PRIZE FOR DICE',
        description:
          'รวมเครื่องมือเสริมสำหรับแฟนคลับ PRIZE ทั้ง DICE Chart และ DICE Live Count สำหรับติดตามผลงานวง DICE',
        h1: 'ส่วนเสริมและเครื่องมือติดตามสถิติวง DICE',
        lead: 'รวมหน้า DICE Chart และ DICE Live Count สำหรับติดตามชาร์ตเพลงและยอดวิวของวง DICE',
        pageType: 'WebPage',
        canonicalPath: '/extension',
        breadcrumbLabel: 'Extensions',
      };
    case '/extension/dice-chart':
      return {
        title: 'DICE CHART | DICE Music Ranking & Streaming Tracker — PRIZE FOR DICE',
        description:
          'DICE CHART ศูนย์รวมติดตามอันดับเพลง ยอดวิว YouTube / YouTube Music และสถิติสตรีมมิงวง DICE บน Spotify',
        h1: 'DICE CHART — DICE Music Ranking & Streaming Tracker',
        lead: 'ศูนย์รวมอันดับเพลงและสถิติสตรีมมิงวง DICE บน YouTube / YouTube Music และ Spotify',
        pageType: 'WebPage',
        canonicalPath: '/extension/dice-chart',
        breadcrumbLabel: 'DICE CHART',
        parentPath: '/extension',
      };
    case '/extension/dice-live-count':
    case '/dice-live-count':
    case '/dice-mv-counter':
    case '/extension/dice-mv-counter':
    case '/mv-counter':
      return {
        title: 'DICE LIVE COUNT | ติดตามยอดวิว MV วง DICE แบบอัตโนมัติ — PRIZE FOR DICE',
        description:
          'DICE LIVE COUNT ระบบติดตามและแสดงยอดวิว Music Video อย่างเป็นทางการของวง DICE จาก YouTube Data API v3 อัปเดตทุก 60 วินาที พร้อมกราฟการเติบโต',
        h1: 'DICE LIVE COUNT — ระบบติดตามยอดวิว MV วง DICE',
        lead: 'ติดตามยอดรับชมจริงจาก YouTube Data API v3 เป้าหมายยอดวิว และกราฟสถิติการเติบโตของทุก MV วง DICE',
        pageType: 'WebPage',
        canonicalPath: '/extension/dice-live-count',
        breadcrumbLabel: 'DICE LIVE COUNT',
        parentPath: '/extension',
      };
    case '/letter-to-sonray':
      return {
        title: 'Letter to SONRAY | ข้อความจากแฟนคลับ PRIZE ถึง DICE — PRIZE FOR DICE',
        description:
          'พื้นที่รวบรวมจดหมายและกำลังใจจากแฟนคลับ PRIZE ส่งถึงสมาชิกวง DICE และทีมงาน SONRAY MUSIC',
        h1: 'Letter to SONRAY — จดหมายถึงวง DICE',
        lead: 'พื้นที่ส่งต่อความรู้สึกและกำลังใจจากแฟนคลับถึงน้องไดซ์และทีมงาน SONRAY MUSIC',
        pageType: 'WebPage',
        canonicalPath: '/letter-to-sonray',
        breadcrumbLabel: 'Letter to SONRAY',
      };
    case '/little-galaxy':
      return {
        title: 'A Little Galaxy for DICE | กาแล็กซีฝากข้อความถึงวง DICE — PRIZE FOR DICE',
        description:
          'กาแล็กซี 3 มิติสำหรับแฟนคลับ PRIZE ร่วมฝากดวงดาว ข้อความ และกำลังใจถึงสมาชิกวง DICE ทั้ง 10 คน (ในจักรวาลที่กว้างใหญ่ ดีใจที่ได้มาเจอกัน)',
        h1: 'A Little Galaxy for DICE — กาแล็กซีแห่งความทรงจำ',
        lead: 'กาแล็กซีเล็ก ๆ ที่เต็มไปด้วยดวงดาว ลูกเต๋า และข้อความดี ๆ ที่ชาว PRIZE อยากส่งถึงน้องไดซ์ทั้ง 10 คน',
        pageType: 'CollectionPage',
        canonicalPath: '/little-galaxy',
        breadcrumbLabel: 'A Little Galaxy for DICE',
      };
    case '/extension/fansub':
    case '/fansub':
      return {
        title: FANSUB_MAINTENANCE_ENABLED
          ? 'FANSUB (ปิดปรับปรุงชั่วคราว) — PRIZE FOR DICE'
          : 'FANSUB — SUBTITLES BY PRIZE FOR DICE',
        description: FANSUB_MAINTENANCE_ENABLED
          ? 'หน้า FANSUB อยู่ระหว่างปิดปรับปรุงชั่วคราว (เปิดให้เฉพาะผู้ดูแลระบบเข้าชมเท่านั้น)'
          : 'Enjoy PRIZE FOR DICE contents with Thai and English subtitles (THAI SUB / ENG SUB). Curated DICE fan-subtitled video library.',
        h1: FANSUB_MAINTENANCE_ENABLED
          ? 'FANSUB ปิดปรับปรุงชั่วคราว — PRIZE FOR DICE'
          : 'FANSUB — PRIZE FOR DICE',
        lead: FANSUB_MAINTENANCE_ENABLED
          ? 'หน้า FANSUB ปิดปรับปรุงชั่วคราว เปิดให้เฉพาะแอดมินเข้าชมได้เท่านั้น'
          : 'Enjoy PRIZE FOR DICE contents with subtitles (THAI SUB / ENG SUB).',
        pageType: 'CollectionPage',
        canonicalPath: '/fansub',
        breadcrumbLabel: 'FANSUB',
        noIndex: FANSUB_MAINTENANCE_ENABLED,
      };
    default:
      if (pathname.startsWith('/extension/fansub/') || pathname.startsWith('/fansub/')) {
        return {
          title: FANSUB_MAINTENANCE_ENABLED
            ? 'FANSUB (ปิดปรับปรุงชั่วคราว) — PRIZE FOR DICE'
            : 'FANSUB Video Player — PRIZE FOR DICE',
          description: FANSUB_MAINTENANCE_ENABLED
            ? 'หน้า FANSUB อยู่ระหว่างปิดปรับปรุงชั่วคราว (เปิดให้เฉพาะผู้ดูแลระบบเข้าชมเท่านั้น)'
            : 'Watch DICE fan-subtitled video with Thai and English subtitles on PRIZE FOR DICE.',
          h1: FANSUB_MAINTENANCE_ENABLED
            ? 'FANSUB ปิดปรับปรุงชั่วคราว — PRIZE FOR DICE'
            : 'FANSUB Video Player — PRIZE FOR DICE',
          lead: FANSUB_MAINTENANCE_ENABLED
            ? 'หน้า FANSUB ปิดปรับปรุงชั่วคราว เปิดให้เฉพาะแอดมินเข้าชมได้เท่านั้น'
            : 'Enjoy PRIZE FOR DICE contents with Thai and English subtitles.',
          pageType: 'WebPage',
          canonicalPath: pathname,
          breadcrumbLabel: 'Watch Video',
          parentPath: '/fansub',
          noIndex: FANSUB_MAINTENANCE_ENABLED,
        };
      }
      if (pathname.startsWith('/extension/dice-chart/')) {
        return {
          title: 'DICE CHART | DICE Music Ranking & Streaming Tracker — PRIZE FOR DICE',
          description:
            'ติดตามอันดับเพลง ยอดวิว YouTube / YouTube Music และสถิติเพลงวง DICE บน Spotify ผ่านระบบ DICE CHART',
          h1: 'DICE CHART — DICE Music Ranking & Streaming Tracker',
          lead: 'ศูนย์รวมอันดับเพลงและสถิติสตรีมมิงวง DICE บน YouTube และ Spotify',
          pageType: 'WebPage',
          canonicalPath: pathname,
          breadcrumbLabel: 'DICE CHART',
          parentPath: '/extension/dice-chart',
        };
      }
      if (pathname.startsWith('/gallery/uploader/')) {
        return {
          title: 'Contributor Gallery | แกลเลอรี่ภาพถ่ายวง DICE — PRIZE FOR DICE',
          description: 'รวมภาพถ่ายและวิดีโอวง DICE จากผู้ร่วมแบ่งปันบน PRIZE FOR DICE Gallery',
          h1: 'ผลงานภาพถ่ายและวิดีโอในคลังแกลเลอรี่ DICE',
          lead: 'รวมภาพถ่ายและวิดีโอวง DICE ที่แบ่งปันโดยสมาชิกชาว PRIZE',
          pageType: 'ImageGallery',
          canonicalPath: pathname,
          breadcrumbLabel: 'Contributor',
          parentPath: '/gallery',
        };
      }
      return {
        title: HOME_DEFAULT_TITLE,
        description: HOME_DEFAULT_DESCRIPTION,
        h1: 'PRIZE FOR DICE — รวมข่าวสาร ตารางงาน และข้อมูลวง DICE โดยแฟนคลับ',
        lead: 'พื้นที่แฟนคลับอิสระสำหรับติดตามวง DICE (ไดซ์) ค่าย SONRAY MUSIC ทั้งข่าว DICE ตารางงาน #DICESCHEDULE ผลงานเพลง คลังภาพ และประวัติสมาชิกทั้ง 10 คน',
        pageType: 'WebPage',
        canonicalPath: '/',
        breadcrumbLabel: 'Home',
      };
  }
}
