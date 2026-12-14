import { MegaMenuColumn, MegaMenuSpotlight, NavMenuItem } from '../types/cms';

export const navMenuItems: NavMenuItem[] = [
  { id: 'nav-home', label: 'หน้าหลัก', href: '/', order: 1, isVisible: true, hasMegaMenu: false },
  { id: 'nav-news', label: 'ข่าวสาร', href: '/news', order: 2, isVisible: true, hasMegaMenu: false },
  { id: 'nav-schedule', label: 'ตารางงาน', href: '/schedule', order: 3, isVisible: true, hasMegaMenu: false },
  { id: 'nav-prize-guide', label: 'คู่มือพี่ไพรซ์', href: '/prize-guide', order: 4, isVisible: true, hasMegaMenu: false },
  { id: 'nav-works', label: 'ผลงาน', href: '/works', order: 5, isVisible: true, hasMegaMenu: false },
  { id: 'nav-dice', label: 'DICE', href: '/dice', order: 6, isVisible: true, hasMegaMenu: false },
  { id: 'nav-extension', label: 'Extension', href: '/extension', order: 7, isVisible: true, hasMegaMenu: false },
  { id: 'nav-gallery', label: 'Gallery', href: '/gallery', order: 8, isVisible: true, hasMegaMenu: false },
  { id: 'nav-little-galaxy', label: 'A Little Galaxy', href: '/little-galaxy', order: 9, isVisible: true, hasMegaMenu: false },
];

export const megaMenuColumns: MegaMenuColumn[] = [
  {
    id: 'col-explore',
    heading: 'หลักและอัปเดต',
    englishHeading: 'Main & Updates',
    href: '/',
    hasSubLinks: true,
    links: [
      { id: 'mm-exp-home', label: 'หน้าหลัก', href: '/', isVisible: true },
      { id: 'mm-exp-news', label: 'ข่าวสาร', href: '/news', isVisible: true },
      { id: 'mm-exp-schedule', label: 'ตารางงาน', href: '/schedule', isVisible: true },
      { id: 'mm-exp-roadmap', label: 'ROADMAP', href: '/roadmap', isVisible: true },
      { id: 'mm-exp-search', label: 'ค้นหา', href: '/search', isVisible: true },
    ],
  },
  {
    id: 'col-dice',
    heading: 'ศิลปิน DICE',
    englishHeading: 'DICE Artist',
    href: '/dice',
    hasSubLinks: true,
    links: [
      { id: 'mm-d-home', label: 'หน้าหลัก DICE', href: '/dice', isVisible: true },
      { id: 'mm-d-members', label: 'Members', href: '/dice/members', isVisible: true },
      { id: 'mm-d-about', label: 'About DICE', href: '/dice/about', isVisible: true },
      { id: 'mm-d-info', label: 'Information', href: '/dice/information', isVisible: true },
      { id: 'mm-d-gallery', label: 'Gallery', href: '/gallery', isVisible: true },
    ],
  },
  {
    id: 'col-prize',
    heading: 'พื้นที่พี่ไพรซ์',
    englishHeading: 'PRIZE Space',
    href: '/little-galaxy',
    hasSubLinks: true,
    links: [
      { id: 'mm-p-galaxy', label: 'A Little Galaxy', href: '/little-galaxy', isVisible: true },
      { id: 'mm-p-guide', label: 'คู่มือพี่ไพรซ์', href: '/prize-guide', isVisible: true },
      { id: 'mm-p-fanbase', label: 'ข้อมูลแฟนเบส', href: '/fanbase', isVisible: true },
      { id: 'mm-p-fansub', label: 'FANSUB', href: '/fansub', isVisible: true },
    ],
  },
  {
    id: 'col-works',
    heading: 'ผลงานและสื่อ',
    englishHeading: 'Works & Media',
    href: '/works',
    hasSubLinks: true,
    links: [
      { id: 'mm-w-all', label: 'ผลงานทั้งหมด', href: '/works', isVisible: true },
      { id: 'mm-w-music', label: 'All Song', href: '/works/music', isVisible: true },
      { id: 'mm-w-albums', label: 'Album', href: '/works/albums', isVisible: true },
      { id: 'mm-w-dicetube', label: 'DICETUBE', href: 'https://dicetube.prizefordice.com', isVisible: true },
      { id: 'mm-w-documentary', label: 'สารคดีน้องไดซ์', href: 'https://documentary.prizefordice.com', isVisible: true },
    ],
  },
  {
    id: 'col-extension',
    heading: 'Extension',
    englishHeading: 'DICE Tools',
    href: '/extension',
    hasSubLinks: true,
    links: [
      { id: 'mm-ext-chart', label: 'DICE CHART', href: '/extension/dice-chart', isVisible: true },
      { id: 'mm-ext-live', label: 'DICE LIVE COUNT', href: '/extension/dice-live-count', isVisible: true },
    ],
  },
];

export const megaMenuSpotlights: MegaMenuSpotlight[] = [
  {
    id: 'spot-1',
    category: 'Schedule · 31 DEC',
    date: '31 ธ.ค. 2569',
    title: 'Amazing Thailand Countdown 2027 ณ River Park, ICONSIAM',
    thumbnail: '/assets/aistudio/X2Twitter.com_HYWINtUasAAIUAH_3d924e7e.jpg',
    targetSection: '/schedule',
    targetId: 'sch-2026-12-31',
  },
  {
    id: 'spot-2',
    category: 'Official News',
    date: '25 พ.ย. 2569',
    title: 'DICEBLUE ALL MEMBERS ร่วมงาน ELLE MEN Style Awards',
    thumbnail: '/src/assets/images/news_lead_showcase_1795877650029.jpg',
    targetSection: '/news',
    targetId: 'news-1',
  },
  {
    id: 'spot-3',
    category: 'อัลบั้ม & เพลง',
    date: 'SONRAY MUSIC',
    title: 'สำรวจเพลงฮิต Mona Lisa, Trap U และอัลบั้ม Possibilities',
    thumbnail: '/src/assets/images/work_album_vinyl_1795877649867.jpg',
    targetSection: '/works/albums',
    targetId: 'work-album-possibilities',
  },
];
