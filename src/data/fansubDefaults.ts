import type { FansubCategory, FansubSubLang, FansubVideo } from '../types/fansub';

export const FANSUB_MAINTENANCE_ENABLED = true;

export const FANSUB_CATEGORIES: FansubCategory[] = [
  'VARIETY',
  'BEHIND THE SCENES',
  'INTERVIEWS',
  'SPECIAL CONTENT',
  'SHORT CLIPS',
];

export function matchesFansubCategoryFilter(
  videoCategory: FansubCategory,
  filterCategory: 'ALL VIDEOS' | FansubCategory
): boolean {
  if (filterCategory === 'ALL VIDEOS') return true;
  if (videoCategory === filterCategory) return true;
  // Backward compatibility with legacy LIVE / SPECIAL records
  if (filterCategory === 'SPECIAL CONTENT' && (videoCategory === 'SPECIAL' || videoCategory === 'LIVE')) {
    return true;
  }
  return false;
}

export const FANSUB_SUB_LABEL: Record<FansubSubLang, string> = {
  TH: 'THAI SUB',
  EN: 'ENG SUB',
};

export function extractYouTubeVideoId(raw: string): string {
  const input = (raw || '').trim();
  if (!input) return '';
  if (/^[a-zA-Z0-9_-]{11}$/.test(input)) return input;
  try {
    const url = new URL(input);
    const host = url.hostname.toLowerCase();
    if (host === 'youtu.be' || host.endsWith('.youtu.be')) {
      const seg = url.pathname.replace(/^\/+/, '').split('/')[0] || '';
      if (/^[a-zA-Z0-9_-]{11}$/.test(seg)) return seg;
    }
    if (
      host === 'youtube.com' ||
      host.endsWith('.youtube.com') ||
      host === 'youtube-nocookie.com' ||
      host.endsWith('.youtube-nocookie.com')
    ) {
      const vParam = url.searchParams.get('v') || '';
      if (/^[a-zA-Z0-9_-]{11}$/.test(vParam)) return vParam;
      const parts = url.pathname.split('/').filter(Boolean);
      const markerIdx = parts.findIndex(
        (p) => p === 'shorts' || p === 'embed' || p === 'live' || p === 'v'
      );
      if (
        markerIdx >= 0 &&
        parts[markerIdx + 1] &&
        /^[a-zA-Z0-9_-]{11}$/.test(parts[markerIdx + 1])
      ) {
        return parts[markerIdx + 1];
      }
    }
  } catch {
    return '';
  }
  return '';
}

export function getYouTubeThumbnailUrl(
  videoId: string,
  quality: 'maxresdefault' | 'sddefault' | 'hqdefault' | 'mqdefault' = 'hqdefault'
): string {
  const clean = extractYouTubeVideoId(videoId);
  if (!clean) return '';
  return `https://i.ytimg.com/vi/${encodeURIComponent(clean)}/${quality}.jpg`;
}

export function getYouTubeEmbedUrl(
  videoId: string,
  options?: { enableJsApi?: boolean; ccLang?: 'th' | 'en'; ccLoadPolicy?: 0 | 1 }
): string {
  const clean = extractYouTubeVideoId(videoId);
  if (!clean) return '';
  const params = new URLSearchParams({
    rel: '0',
    modestbranding: '1',
    playsinline: '1',
  });
  if (options?.enableJsApi) {
    params.set('enablejsapi', '1');
    if (typeof window !== 'undefined' && window.location?.origin) {
      params.set('origin', window.location.origin);
    }
  }
  if (typeof options?.ccLoadPolicy === 'number') {
    params.set('cc_load_policy', String(options.ccLoadPolicy));
  }
  if (options?.ccLang) {
    params.set('cc_lang_pref', options.ccLang);
  }
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(clean)}?${params.toString()}`;
}

export function formatFansubDate(dateStr: string): string {
  if (!dateStr) return '';
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  });
}

export const DEFAULT_FANSUB_VIDEOS: FansubVideo[] = [
  {
    id: 'fansub-year-one-live',
    slug: 'dice-year-one-first-fancon-talk-stage',
    title: 'DICE — Birthday & Year One Anniversary Fancon Special',
    description:
      'Celebrate special moments with DICE in this exclusive fan-subtitled stage talk and full anniversary performance memories with Thai & English subtitles.',
    youtubeUrl: 'https://www.youtube.com/watch?v=28IIlNRoJgU',
    youtubeId: '28IIlNRoJgU',
    thumbnailUrl: 'https://i.ytimg.com/vi/28IIlNRoJgU/hqdefault.jpg',
    publishedDate: '2026-11-24',
    category: 'SPECIAL CONTENT',
    subtitles: ['TH', 'EN'],
    translatorNote: 'Subtitled & timed by PRIZE FOR DICE Fansub Team',
    duration: '18:42',
    isPublished: true,
    createdAt: '2026-11-24T10:00:00.000Z',
    updatedAt: '2026-11-24T10:00:00.000Z',
  },
  {
    id: 'fansub-teach-me-bts',
    slug: 'dicered-teach-me-mv-behind-the-scenes',
    title: "DICERED ft. GALCHANIE 'สอนที (Teach Me)' — MV Behind The Scenes",
    description:
      'เบื้องหลังการถ่ายทำมิวสิกวิดีโอเพลง สอนที (Teach Me) ของยูนิต DICERED (มิน อาโป แมดดอค อ๊อตโต้ เฟรม) พร้อมบทสัมภาษณ์สุดสนุกหลังกล้อง',
    youtubeUrl: 'https://www.youtube.com/watch?v=WumsLvZhHhk',
    youtubeId: 'WumsLvZhHhk',
    thumbnailUrl: 'https://i.ytimg.com/vi/WumsLvZhHhk/hqdefault.jpg',
    publishedDate: '2026-11-18',
    category: 'BEHIND THE SCENES',
    subtitles: ['TH', 'EN'],
    translatorNote: 'Full dialogue & lyric captions included',
    duration: '11:15',
    isPublished: true,
    createdAt: '2026-11-18T10:00:00.000Z',
    updatedAt: '2026-11-18T10:00:00.000Z',
  },
  {
    id: 'fansub-one-kiss-special',
    slug: 'diceblue-one-kiss-ost-special-interview',
    title: "DICEBLUE 'จุ๊บทีดิ (One Kiss)' — OST Studio Session & Member Interview",
    description:
      'รวมเบื้องหลังห้องอัดและบทสัมภาษณ์พิเศษจากยูนิต DICEBLUE สำหรับเพลงประกอบซีรีส์ ที่สามของเธอ (Your Third Series) พร้อมซับอังกฤษ',
    youtubeUrl: 'https://www.youtube.com/watch?v=P37FEyb3QMM',
    youtubeId: 'P37FEyb3QMM',
    thumbnailUrl: 'https://i.ytimg.com/vi/P37FEyb3QMM/hqdefault.jpg',
    publishedDate: '2026-11-10',
    category: 'INTERVIEWS',
    subtitles: ['TH', 'EN'],
    translatorNote: 'Bilingual translation & lyric timing',
    duration: '09:04',
    isPublished: true,
    createdAt: '2026-11-10T10:00:00.000Z',
    updatedAt: '2026-11-10T10:00:00.000Z',
  },
  {
    id: 'fansub-mona-lisa-variety',
    slug: 'dice-debut-variety-game-night-subtitled',
    title: 'DICE Variety House — 10-Member Mission & Mystery Box Challenge',
    description:
      'ย้อนชมความสนุกของสมาชิกวง DICE ทั้ง 10 คนในภารกิจวาไรตี้และเกมทายใจสุดป่วน พร้อมคำบรรยายภาษาไทยและอังกฤษอ่านง่าย',
    youtubeUrl: 'https://www.youtube.com/watch?v=KMph40w8Lo4',
    youtubeId: 'KMph40w8Lo4',
    thumbnailUrl: 'https://i.ytimg.com/vi/KMph40w8Lo4/hqdefault.jpg',
    publishedDate: '2026-11-04',
    category: 'VARIETY',
    subtitles: ['TH', 'EN'],
    translatorNote: 'Thai & English closed-caption formatting',
    duration: '15:30',
    isPublished: true,
    createdAt: '2026-11-04T10:00:00.000Z',
    updatedAt: '2026-11-04T10:00:00.000Z',
  },
  {
    id: 'fansub-variety-team-relay',
    slug: 'dice-team-relay-games-episode-2',
    title: 'DICE Team Relay EP.02 — Speed Quiz & Silent Charades',
    description:
      'เกมทายคำใบ้แบบไร้เสียงของหนุ่มๆ DICE กับบทลงโทษสุดฮาที่ทำเอาหัวเราะกันทั้งสตูดิโอ',
    youtubeUrl: 'https://www.youtube.com/watch?v=28IIlNRoJgU',
    youtubeId: '28IIlNRoJgU',
    thumbnailUrl: '/src/assets/images/gallery_fan_ocean_1795877650776.jpg',
    publishedDate: '2026-10-26',
    category: 'VARIETY',
    subtitles: ['TH', 'EN'],
    translatorNote: 'Full color-coded speaker subtitles',
    duration: '16:48',
    isPublished: true,
    createdAt: '2026-10-26T10:00:00.000Z',
    updatedAt: '2026-10-26T10:00:00.000Z',
  },
  {
    id: 'fansub-variety-late-night',
    slug: 'dice-dorm-kitchen-variety-special',
    title: 'DICE Dorm Kitchen — Midnight Cook-Off & Taste Test',
    description:
      'ภารกิจทำอาหารมื้อดึกฉบับ DICE เมื่อเมมเบอร์ต้องแบ่งทีมปรุงเมนูพิเศษในเวลาจำกัด',
    youtubeUrl: 'https://www.youtube.com/watch?v=WumsLvZhHhk',
    youtubeId: 'WumsLvZhHhk',
    thumbnailUrl: 'https://i.ytimg.com/vi/WumsLvZhHhk/hqdefault.jpg',
    publishedDate: '2026-10-19',
    category: 'VARIETY',
    subtitles: ['TH'],
    translatorNote: 'Thai fansub edition',
    duration: '19:12',
    isPublished: true,
    createdAt: '2026-10-19T10:00:00.000Z',
    updatedAt: '2026-10-19T10:00:00.000Z',
  },
  {
    id: 'fansub-mystic-roll-recap',
    slug: 'dice-the-mystic-roll-special-documentary',
    title: 'DICE The First Concert: The Mystic Roll — Rehearsal & Encore Diary',
    description:
      'บันทึกการซ้อมใหญ่และวินาทีประทับใจก่อนขึ้นเวทีคอนเสิร์ตใหญ่ครั้งแรกของ DICE พร้อมคำแปลบทสัมภาษณ์เมมเบอร์ทั้งสองภาษา',
    youtubeUrl: 'https://www.youtube.com/watch?v=28IIlNRoJgU',
    youtubeId: '28IIlNRoJgU',
    thumbnailUrl: '/src/assets/images/hero_concert_stage_1795877648971.jpg',
    publishedDate: '2026-10-12',
    category: 'BEHIND THE SCENES',
    subtitles: ['TH', 'EN'],
    translatorNote: 'Bilingual fan subtitles — manageable via Admin FANSUB',
    duration: '22:10',
    isPublished: true,
    createdAt: '2026-10-12T10:00:00.000Z',
    updatedAt: '2026-10-12T10:00:00.000Z',
  },
  {
    id: 'fansub-dance-practice-bts',
    slug: 'dice-choreography-studio-cam-behind',
    title: 'DICE Choreography Lab — Late-Night Formation Breakdown',
    description:
      'เกาะติดเบื้องหลังห้องซ้อมเต้นกับการปรับบล็อกกิ้ง 10 คนให้เป๊ะทุกจังหวะก่อนวันแสดงจริง',
    youtubeUrl: 'https://www.youtube.com/watch?v=KMph40w8Lo4',
    youtubeId: 'KMph40w8Lo4',
    thumbnailUrl: 'https://i.ytimg.com/vi/KMph40w8Lo4/hqdefault.jpg',
    publishedDate: '2026-10-03',
    category: 'BEHIND THE SCENES',
    subtitles: ['TH', 'EN'],
    translatorNote: 'Studio rehearsal commentary',
    duration: '12:40',
    isPublished: true,
    createdAt: '2026-10-03T10:00:00.000Z',
    updatedAt: '2026-10-03T10:00:00.000Z',
  },
  {
    id: 'fansub-to-prize-letter',
    slug: 'dice-special-message-to-prize-fandom',
    title: 'Special Video Message from DICE to PRIZE — Thank You Always',
    description:
      'ข้อความขอบคุณจากสมาชิก DICE ส่งถึงชาว PRIZE ทุกคน พร้อมคำบรรยายภาษาไทยและภาษาอังกฤษสำหรับแฟนคลับทั่วโลก',
    youtubeUrl: 'https://www.youtube.com/watch?v=WumsLvZhHhk',
    youtubeId: 'WumsLvZhHhk',
    thumbnailUrl: '/src/assets/images/gallery_fan_ocean_1795877650776.jpg',
    publishedDate: '2026-09-25',
    category: 'SPECIAL CONTENT',
    subtitles: ['TH', 'EN'],
    translatorNote: 'PRIZE FOR DICE Archive Edition',
    duration: '06:48',
    isPublished: true,
    createdAt: '2026-09-25T10:00:00.000Z',
    updatedAt: '2026-09-25T10:00:00.000Z',
  },
  {
    id: 'fansub-rookie-talk-interview',
    slug: 'dice-deep-dive-artist-roundtable-interview',
    title: 'DICE Artist Roundtable — Looking Back on Our Journey Together',
    description:
      'บทสัมภาษณ์เจาะลึกมุมมองการทำงานเพลง การซ้อมเต้น และความทรงจำร่วมกันของสมาชิก DICE ตั้งแต่เดบิวต์จนถึงวันนี้',
    youtubeUrl: 'https://www.youtube.com/watch?v=KMph40w8Lo4',
    youtubeId: 'KMph40w8Lo4',
    thumbnailUrl: 'https://i.ytimg.com/vi/KMph40w8Lo4/hqdefault.jpg',
    publishedDate: '2026-09-18',
    category: 'INTERVIEWS',
    subtitles: ['TH', 'EN'],
    translatorNote: 'Full interview transcript translated for international fans',
    duration: '14:05',
    isPublished: true,
    createdAt: '2026-09-18T10:00:00.000Z',
    updatedAt: '2026-09-18T10:00:00.000Z',
  },
  {
    id: 'fansub-backstage-qna-clip',
    slug: 'dice-quickfire-backstage-interview-clip',
    title: 'DICE Quickfire Backstage Q&A — Rapid Member Prompts',
    description:
      'คลิปสั้นเบื้องหลังช่วงพักรอขึ้นเวทีกับคำถามไวของเมมเบอร์ DICE ที่ชวนยิ้มตามได้ในไม่กี่นาที',
    youtubeUrl: 'https://www.youtube.com/watch?v=P37FEyb3QMM',
    youtubeId: 'P37FEyb3QMM',
    thumbnailUrl: 'https://i.ytimg.com/vi/P37FEyb3QMM/hqdefault.jpg',
    publishedDate: '2026-09-10',
    category: 'SHORT CLIPS',
    subtitles: ['TH', 'EN'],
    translatorNote: 'Short-form bilingual fan edit',
    duration: '03:18',
    isPublished: true,
    createdAt: '2026-09-10T10:00:00.000Z',
    updatedAt: '2026-09-10T10:00:00.000Z',
  },
  {
    id: 'fansub-short-soundcheck-moment',
    slug: 'dice-soundcheck-laugh-highlight-clip',
    title: 'DICE Soundcheck Moments — Candid Mic Check & Jokes',
    description:
      'รวมโมเมนต์สุดน่ารักช่วงซาวด์เช็กก่อนแฟนคลับเข้าฮอลล์กับมุกตลกแบบไม่ทันตั้งตัวของเมมเบอร์',
    youtubeUrl: 'https://www.youtube.com/watch?v=28IIlNRoJgU',
    youtubeId: '28IIlNRoJgU',
    thumbnailUrl: 'https://i.ytimg.com/vi/28IIlNRoJgU/hqdefault.jpg',
    publishedDate: '2026-09-02',
    category: 'SHORT CLIPS',
    subtitles: ['TH', 'EN'],
    translatorNote: 'Quick highlight cut',
    duration: '02:45',
    isPublished: true,
    createdAt: '2026-09-02T10:00:00.000Z',
    updatedAt: '2026-09-02T10:00:00.000Z',
  },
  {
    id: 'fansub-short-waiting-room-cam',
    slug: 'dice-waiting-room-selfie-cam-clip',
    title: 'DICE Waiting Room Cam — Pre-Stage Pep Talk',
    description:
      'กล้องเซลฟี่หน้าห้องแต่งตัวก่อนขึ้นสเตจใหญ่ของสมาชิก DICE พร้อมกำลังใจให้กันและกัน',
    youtubeUrl: 'https://www.youtube.com/watch?v=WumsLvZhHhk',
    youtubeId: 'WumsLvZhHhk',
    thumbnailUrl: 'https://i.ytimg.com/vi/WumsLvZhHhk/hqdefault.jpg',
    publishedDate: '2026-08-22',
    category: 'SHORT CLIPS',
    subtitles: ['EN'],
    translatorNote: 'English quick-cut fansub',
    duration: '04:02',
    isPublished: true,
    createdAt: '2026-08-22T10:00:00.000Z',
    updatedAt: '2026-08-22T10:00:00.000Z',
  },
];
