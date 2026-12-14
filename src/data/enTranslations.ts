import { Language } from '../context/LanguageContext';
import { lookupCmsCustomTranslation } from '../services/cmsStore';
import {
  ArtistMember,
  DiceCategoryBlock,
  DiceChartEntry,
  DiceLiveCounterItem,
  DiceRollPick,
  ExtensionSlug,
  GalleryAlbum,
  GalleryItem,
  MegaMenuColumn,
  MegaMenuSpotlight,
  NavMenuItem,
  NewsItem,
  ScheduleEvent,
  SiteSettings,
  TodayUpdateItem,
  WorkCategory,
  WorkCategoryBlock,
  WorkItem,
} from '../types/cms';
import { navMenuItems as defaultNavMenuItems } from './navigation';
import { FANSUB_MAINTENANCE_ENABLED } from './fansubDefaults';
import { siteSettings as defaultSiteSettings } from './siteSettings';

const DEFAULT_NAV_LABELS_TH = new Map(defaultNavMenuItems.map((m) => [m.id, m.label]));

// ---------------------------------------------------------------------------
// 1. Navigation & Site Settings
// ---------------------------------------------------------------------------

const NAV_LABELS_EN: Record<string, string> = {
  'nav-home': 'Home',
  'nav-news': 'News',
  'nav-schedule': 'Schedule',
  'nav-prize-guide': "P'PRIZE Guide",
  'nav-works': 'Works',
  'nav-dice': 'DICE',
  'nav-extension': 'Extension',
  'nav-gallery': 'Gallery',
  'nav-little-galaxy': 'Little Galaxy',
  'nav-contact': 'Contact',
};

const MEGA_COLUMN_EN: Record<string, { heading: string; links: Record<string, string> }> = {
  'col-explore': {
    heading: 'Main & Updates',
    links: {
      'mm-exp-home': 'Home',
      'mm-exp-news': 'News',
      'mm-exp-schedule': 'Schedule',
      'mm-exp-roadmap': 'ROADMAP',
      'mm-exp-search': 'Search',
    },
  },
  'col-dice': {
    heading: 'DICE',
    links: {
      'mm-d-home': 'DICE Hub',
      'mm-d-members': 'Members',
      'mm-d-about': 'About DICE',
      'mm-d-info': 'Information',
      'mm-d-gallery': 'Gallery',
    },
  },
  'col-prize': {
    heading: 'PRIZE Space',
    links: {
      'mm-p-galaxy': 'Little Galaxy',
      'mm-p-guide': "P'PRIZE Guide",
      'mm-p-fanbase': 'Fanbase Info',
      'mm-p-fansub': 'FANSUB',
    },
  },
  'col-works': {
    heading: 'Works & Media',
    links: {
      'mm-w-all': 'All Works',
      'mm-w-music': 'All Song',
      'mm-w-albums': 'Album',
      'mm-w-dicetube': 'DICETUBE',
      'mm-w-documentary': 'DICE Documentary',
    },
  },
  'col-extension': {
    heading: 'Extension',
    links: {
      'mm-ext-chart': 'DICE CHART',
      'mm-ext-live': 'DICE LIVE COUNT',
    },
  },
};

const SPOTLIGHTS_EN: Record<string, { category: string; date: string; title: string }> = {
  'spot-1': {
    category: 'Schedule · 31 DEC',
    date: 'Dec 31, 2026',
    title: 'Amazing Thailand Countdown 2027 at River Park, ICONSIAM',
  },
  'spot-2': {
    category: 'Official News',
    date: 'Nov 25, 2026',
    title: 'DICEBLUE ALL MEMBERS at ELLE MEN Style Awards',
  },
  'spot-3': {
    category: 'Albums & Songs',
    date: 'SONRAY MUSIC',
    title: 'Explore hit singles Mona Lisa, Trap U & Possibilities Album',
  },
};

export function localizeSiteSettings(settings: SiteSettings, lang: Language): SiteSettings {
  if (lang === 'th') return settings;
  const customTagline = lookupCmsCustomTranslation(settings.tagline, lang);
  const customDesc = lookupCmsCustomTranslation(settings.description, lang);
  const isDefaultDesc = settings.description.trim() === defaultSiteSettings.description.trim();
  const nextAbout = settings.aboutWebsite
    ? {
        ...settings.aboutWebsite,
        eyebrow: lookupCmsCustomTranslation(settings.aboutWebsite.eyebrow, lang) ?? settings.aboutWebsite.eyebrow,
        heading: lookupCmsCustomTranslation(settings.aboutWebsite.heading, lang) ?? settings.aboutWebsite.heading,
        lead: lookupCmsCustomTranslation(settings.aboutWebsite.lead, lang) ?? settings.aboutWebsite.lead,
        story: lookupCmsCustomTranslation(settings.aboutWebsite.story, lang) ?? settings.aboutWebsite.story,
      }
    : undefined;
  const nextContact = settings.contactPage
    ? {
        ...settings.contactPage,
        heading: lookupCmsCustomTranslation(settings.contactPage.heading, lang) ?? settings.contactPage.heading,
        subtitle: lookupCmsCustomTranslation(settings.contactPage.subtitle, lang) ?? settings.contactPage.subtitle,
        note: lookupCmsCustomTranslation(settings.contactPage.note, lang) ?? settings.contactPage.note,
      }
    : undefined;

  const nextMaintenance = settings.maintenanceMode
    ? {
        ...settings.maintenanceMode,
        title:
          lookupCmsCustomTranslation(settings.maintenanceMode.title, lang) ??
          (lang === 'en' &&
          settings.maintenanceMode.title.trim() ===
            defaultSiteSettings.maintenanceMode!.title.trim()
            ? 'The website is temporarily under maintenance'
            : settings.maintenanceMode.title),
        message:
          lookupCmsCustomTranslation(settings.maintenanceMode.message, lang) ??
          (lang === 'en' &&
          settings.maintenanceMode.message.trim() ===
            defaultSiteSettings.maintenanceMode!.message.trim()
            ? "Hi P'PRIZE! Nong Web-PRIZE is tidying up the site and updating fresh content so you can browse news, schedules, and share photos smoothly. Be right back soon!"
            : settings.maintenanceMode.message),
        completionTimeText:
          lookupCmsCustomTranslation(settings.maintenanceMode.completionTimeText, lang) ??
          (lang === 'en' &&
          settings.maintenanceMode.completionTimeText.trim() ===
            defaultSiteSettings.maintenanceMode!.completionTimeText.trim()
            ? 'Expected completion at 20:00 (Thailand Time, UTC+7)'
            : settings.maintenanceMode.completionTimeText),
      }
    : undefined;

  return {
    ...settings,
    tagline: customTagline ?? settings.tagline,
    description:
      customDesc ??
      (isDefaultDesc
        ? 'A unified fan information hub organizing news, #DICESCHEDULE calendar, discography, shows, and official profiles of all 10 DICE members under SONRAY MUSIC for every PRIZE.'
        : settings.description),
    aboutWebsite: nextAbout,
    contactPage: nextContact,
    maintenanceMode: nextMaintenance,
  };
}

export function localizeMenuItems(items: NavMenuItem[], lang: Language): NavMenuItem[] {
  if (lang === 'th') return items;
  return items.map((item) => {
    const custom = lookupCmsCustomTranslation(item.label, lang);
    if (custom) return { ...item, label: custom };
    const isBuiltInDefault = DEFAULT_NAV_LABELS_TH.get(item.id) === item.label;
    return {
      ...item,
      label: isBuiltInDefault ? (NAV_LABELS_EN[item.id] ?? item.label) : item.label,
    };
  });
}

export function localizeMegaColumns(columns: MegaMenuColumn[], lang: Language): MegaMenuColumn[] {
  if (lang === 'th') return columns;
  return columns.map((col) => {
    const tr = MEGA_COLUMN_EN[col.id];
    const customHeading = lookupCmsCustomTranslation(col.heading, lang);
    return {
      ...col,
      heading: customHeading ?? tr?.heading ?? col.heading,
      links: col.links.map((link) => ({
        ...link,
        label: lookupCmsCustomTranslation(link.label, lang) ?? tr?.links[link.id] ?? link.label,
      })),
    };
  });
}

export function localizeSpotlights(spotlights: MegaMenuSpotlight[], lang: Language): MegaMenuSpotlight[] {
  if (lang === 'th') return spotlights;
  return spotlights.map((spot) => {
    const tr = SPOTLIGHTS_EN[spot.id];
    return {
      ...spot,
      category: lookupCmsCustomTranslation(spot.category, lang) ?? tr?.category ?? spot.category,
      date: lookupCmsCustomTranslation(spot.date, lang) ?? tr?.date ?? spot.date,
      title: lookupCmsCustomTranslation(spot.title, lang) ?? tr?.title ?? spot.title,
    };
  });
}

// ---------------------------------------------------------------------------
// 2. Today Updates & Dice Roll Picks
// ---------------------------------------------------------------------------

const TODAY_UPDATES_EN: Record<string, { title: string; summary: string }> = {
  'tu-1': {
    title: 'Happy Birthday MADDOC (Nov 28) — Monthly Highlights & Milestones',
    summary:
      'Send birthday wishes to MADDOC and follow DICE end-of-month appearances including ELLE MEN Style Awards and Workpoint 23 broadcasts.',
  },
  'tu-2': {
    title: 'DICE November 2026 Schedule Updated — All 13 Events in One Calendar',
    summary:
      'Check open events, closed shows, and TV broadcasts on Workpoint 23. Click any date for event posters and participating members.',
  },
  'tu-3': {
    title: 'Recap: DICE FANCON: The DICEcovery in Taipei at HANA SPACE',
    summary:
      'Relive unforgettable moments with all 10 DICE members from their Taipei fan concert stage along with high-resolution gallery photos.',
  },
};

const DICE_PICKS_EN: Record<string, { category: string; title: string; note: string; ctaLabel: string }> = {
  'pick-1': {
    category: 'Daily Track Spotlight',
    title: 'Mona Lisa — Debut Digital Single',
    note: 'The starting point of all 10 DICE members on March 19, 2024 under SONRAY MUSIC, featuring sharp choreography and signature visuals.',
    ctaLabel: 'Listen & View Details',
  },
  'pick-2': {
    category: 'Nov 2026 Schedule Highlight',
    title: 'Gravity Randomdance at Hua Lamphong Station',
    note: 'Meet 9 members at this open event on November 15 from 06:35 PM – 07:30 PM with up-close moments alongside PRIZE.',
    ctaLabel: 'Open Schedule Calendar',
  },
  'pick-3': {
    category: '1st Studio Album',
    title: 'Possibilities — 1st Studio Album',
    note: 'Includes hit singles Trap U, Bang!, Yes Man, Comeback No Comeback, and Why? collected in one complete 9-track studio album.',
    ctaLabel: 'Explore Albums',
  },
  'pick-4': {
    category: 'Group Meaning',
    title: 'Every Roll Moves Forward',
    note: 'Like dice rolled across the board, once thrown they only move forward toward exciting new chapters and endless possibilities.',
    ctaLabel: 'Read DICE Meaning',
  },
  'pick-5': {
    category: 'DICE Video Hub',
    title: 'DICETUBE',
    note: 'Explore DICE Music Videos, Vlogs, BTS, Documentaries & Variety shows at dicetube.prizefordice.com.',
    ctaLabel: 'Open DICETUBE',
  },
  'pick-6': {
    category: 'Extension Tools',
    title: 'Extension Tools for PRIZE',
    note: 'DICE CHART and DICE LIVE COUNT are now live for tracking DICE charts and MV views!',
    ctaLabel: 'Open Extension Hub',
  },
};

export function localizeTodayUpdates(items: TodayUpdateItem[], lang: Language): TodayUpdateItem[] {
  if (lang === 'th') return items;
  return items.map((item) => {
    const tr = TODAY_UPDATES_EN[item.id];
    return tr ? { ...item, ...tr } : item;
  });
}

export function localizeDicePicks(picks: DiceRollPick[], lang: Language): DiceRollPick[] {
  if (lang === 'th') return picks;
  return picks.map((pick) => {
    const tr = DICE_PICKS_EN[pick.id];
    return tr ? { ...pick, ...tr } : pick;
  });
}

// ---------------------------------------------------------------------------
// 3. News Items
// ---------------------------------------------------------------------------

const NEWS_EN: Record<
  string,
  {
    title: string;
    displayDate: string;
    readTime: string;
    description: string;
    content: string[];
  }
> = {
  'news-1': {
    title: 'DICE FANCON: The DICEcovery in Taipei Meets PRIZE at HANA SPACE',
    displayDate: 'Nov 21, 2026',
    readTime: '3 min read',
    description:
      'All 10 DICE members from SONRAY MUSIC head to Taipei for their fan concert on November 21, 2026 starting at 4:00 PM.',
    content: [
      '10-member T-POP boy group DICE under SONRAY MUSIC brought their overseas fan concert "DICE FANCON: The DICEcovery in Taipei" to HANA SPACE on Saturday, November 21, 2026 from 4:00 PM onwards.',
      'This closed-door ticketed show featured all 10 members — MIN, ALEX, JAY, APO, JISANG, OBO, CHEESE, MADDOC, OTTO, and FRAME — delivering special stages and close-up talk segments with fans.',
      'PRIZE can view stage highlights and official backstage updates via @DICE_SONRAY and inside the PRIZE FOR DICE Photo Gallery.',
    ],
  },
  'news-2': {
    title: 'ELLE MEN Style Awards Update: DICEBLUE ALL MEMBERS at Anantara Siam Bangkok',
    displayDate: 'Nov 25, 2026',
    readTime: '2 min read',
    description:
      'DICEBLUE ALL MEMBERS attend the ELLE MEN Style Awards on Nov 25 at 6:00 PM, featuring a Fan Zone lucky-draw activity.',
    content: [
      'Schedule update for the ELLE MEN Style Awards on Wednesday, November 25, 2026 at 6:00 PM at Anantara Siam Bangkok Hotel, featuring DICEBLUE ALL MEMBERS.',
      'Although the main ceremony is a closed event, lucky fans can win access to the dedicated Fan Zone. Check participation rules and winner announcements through official ELLE MEN THAILAND channels.',
    ],
  },
  'news-3': {
    title: 'November 2026 Open Events & Outdoor Fan Gathering Guide',
    displayDate: 'Nov 15, 2026',
    readTime: '3 min read',
    description:
      'A complete guide to open-access DICE events where PRIZE can cheer in person, including Siam Paragon, SWU Prasarnmit, and Hua Lamphong.',
    content: [
      'Throughout November 2026, DICE members appear across multiple open public schedules where PRIZE can cheer from the surrounding venue areas — highlighted by three back-to-back events on Sunday, November 15.',
      'The day begins with SWU OPEN HOUSE 2026: SWUTOPIA (CHEESE), followed by COSCI OPEN HOUSE 2026 (ALEX & CHEESE) at Srinakharinwirot University Prasarnmit, and concludes with 9 members performing at Gravity Randomdance at Hua Lamphong Railway Station.',
    ],
  },
  'news-4': {
    title: 'Happy Birthday MADDOC (Nov 28) — Birthday Wishes & Year Highlights',
    displayDate: 'Nov 28, 2026',
    readTime: '2 min read',
    description:
      'Celebrate the birthday of Maddoc Davies (MADDOC) with fan project hashtags, TV show moments, and memorable stages from the past year.',
    content: [
      'November 28 marks the birthday of Maddoc Davies (MADDOC), one of DICE’s powerhouse vocalists and performers who recently charmed fans on 6 Scenes (Hok Chak Khrap Chan) and at Gravity Randomdance.',
      'Fans can share birthday messages using the official celebration hashtag and explore every DICE release in the Works & Artist Information sections.',
    ],
  },
  'news-5': {
    title: 'November TV & Online Broadcast Guide: Workpoint 23 & HITZ THAILAND',
    displayDate: 'Nov 27, 2026',
    readTime: '2 min read',
    description:
      'Catch up on broadcast schedules for 6 Scenes, Who Is My Chef?, Wong Lao, and Katanyu Tonight along with appearing member lineups.',
    content: [
      'All month long in November 2026, fans can tune in to DICE on television and online platforms — including Hok Chak Khrap Chan (6 Scenes) every Tuesday at 8:15 PM on Workpoint 23, and Who Is My Chef? on November 27 at 8:05 PM.',
      'Online shows also include Katanyu Tonight (DICERED ALL MEMBERS) and Wong Lao on YouTube: HITZ THAILAND (ALEX, JAY, OBO, CHEESE) available for on-demand replay.',
    ],
  },
};

export function localizeNewsItems(items: NewsItem[], lang: Language): NewsItem[] {
  if (lang === 'th') return items;
  return items.map((item) => {
    const tr = NEWS_EN[item.id];
    return tr ? { ...item, ...tr } : item;
  });
}

// ---------------------------------------------------------------------------
// 4. Schedules
// ---------------------------------------------------------------------------

const SCHEDULES_EN: Record<
  string,
  { title: string; location: string; description: string }
> = {
  'sch-2026-11-01': {
    title: 'Katanyu Tonight',
    location: 'Facebook, Instagram, X, YouTube : Katanyu Tonight',
    description: 'Watch Katanyu Tonight online via Facebook, Instagram, X, and YouTube : Katanyu Tonight.',
  },
  'sch-2026-11-03': {
    title: '6 Scenes (Hok Chak Khrap Chan)',
    location: 'Workpoint 23',
    description: 'Broadcast on Workpoint TV Channel 23 at 8:15 PM ICT.',
  },
  'sch-2026-11-06': {
    title: 'THE BLKGEM CONCERT',
    location: 'BHIRAJ HALL, BITEC BANGNA',
    description: 'Closed event for ticket holders only at BHIRAJ HALL, BITEC BANGNA.',
  },
  'sch-2026-11-14': {
    title: 'Frederic Malle x PEACEMINUSONE Launch Event',
    location: 'Frederic Malle Pop-Up, M Floor, Siam Paragon',
    description:
      'Open-area event for invited guests and press; fans may gather and support from the surrounding area (limited space).',
  },
  'sch-2026-11-15-1': {
    title: 'SWU OPEN HOUSE 2026 : SWUTOPIA',
    location: 'Main Stadium, Srinakharinwirot University (Prasarnmit)',
    description: 'Open public event — fans are welcome to cheer around the venue.',
  },
  'sch-2026-11-15-2': {
    title: 'COSCI OPEN HOUSE 2026 : CO:ASCEND - The Final Countdown',
    location: 'College of Social Communication Innovation, SWU Prasarnmit',
    description: 'Open public event — fans are welcome to cheer around the venue.',
  },
  'sch-2026-11-15-3': {
    title: 'Gravity Randomdance',
    location: 'Hua Lamphong Railway Station, Bangkok',
    description: 'Open public performance — fans are welcome to cheer around Hua Lamphong Railway Station.',
  },
  'sch-2026-11-16': {
    title: 'Wong Lao (HITZ THAILAND)',
    location: 'YouTube : HITZ THAILAND',
    description: 'Watch online on YouTube : HITZ THAILAND starting at 7:00 PM ICT.',
  },
  'sch-2026-11-17': {
    title: '6 Scenes (Hok Chak Khrap Chan)',
    location: 'Workpoint 23',
    description: 'Broadcast on Workpoint TV Channel 23 at 8:15 PM ICT.',
  },
  'sch-2026-11-21': {
    title: 'DICE FANCON: The DICEcovery in Taipei',
    location: 'HANA SPACE, Taipei',
    description: 'Closed ticketed fan concert at HANA SPACE, Taipei starting 4:00 PM onwards.',
  },
  'sch-2026-11-24': {
    title: '6 Scenes (Hok Chak Khrap Chan)',
    location: 'Workpoint 23',
    description: 'Broadcast on Workpoint TV Channel 23 at 8:15 PM ICT.',
  },
  'sch-2026-11-25': {
    title: 'ELLE MEN Style Awards',
    location: 'Anantara Siam Bangkok Hotel',
    description:
      'Closed ceremony with lucky-draw access for the Fan Zone. Follow ELLE MEN THAILAND for details.',
  },
  'sch-2026-11-27': {
    title: 'Who Is My Chef? (Toh Nee Mee Jong)',
    location: 'Workpoint 23',
    description: 'Broadcast on Workpoint TV Channel 23 at 8:05 PM ICT.',
  },
  'sch-2026-12-04-show': {
    title: '2026 Spotify Wrapped Live Thailand (Show)',
    location: 'One Bangkok Forum',
    description: 'Private Event : Ticket holders only at One Bangkok Forum.',
  },
  'sch-2026-12-04-carpet': {
    title: '2026 Spotify Wrapped Live Thailand (Carpet)',
    location: 'One Bangkok Forum',
    description: 'Private Event : Ticket holders only at One Bangkok Forum.',
  },
  'sch-2026-12-04-mall': {
    title: 'HAPPINESS HEADQUARTERS GRAND OPENING',
    location: 'M Grand Hall, G Floor, The Mall Lifestore Bangkapi',
    description:
      'Open public event — fans are welcome to cheer around the venue. Registration details on Facebook : The Mall Group / Live on Facebook, YouTube, TikTok : The Mall Group.',
  },
  'sch-2026-12-06-busday': {
    title: 'Happy BUSDAY 1 + 2 = 3',
    location: 'Queen Sirikit National Convention Center (QSNCC)',
    description: 'Private Event : Ticket holders only at QSNCC.',
  },
  'sch-2026-12-06-blkgem': {
    title: 'THE BLKGEM CONCERT',
    location: 'BHIRAJ HALL, BITEC BANGNA',
    description: 'Private Event : Ticket holders only at BHIRAJ HALL, BITEC BANGNA.',
  },
  'sch-2026-12-12': {
    title: 'Arai Ko Mai Ru (อะไรก็ไม่รู้)',
    location: 'YouTube, Facebook : Softpomz',
    description: 'Watch online on YouTube & Facebook : Softpomz at 8:00 AM ICT.',
  },
  'sch-2026-12-30-ctw': {
    title: 'THE COUNTDOWN UNFOLDS 10 days before centralwOrld Bangkok Countdown 2027 concert',
    location: 'Outdoor Square C Stage',
    description: 'Open public event — fans are welcome to cheer around Outdoor Square C Stage (centralwOrld).',
  },
  'sch-2026-12-30-tba': {
    title: 'TBA',
    location: 'TBA',
    description: 'To Be Announced (TBA).',
  },
  'sch-2026-12-31': {
    title: 'Amazing Thailand Countdown 2027',
    location: 'River Park, ICONSIAM',
    description:
      'Open public event — fans are welcome to cheer around River Park, ICONSIAM / Live on YouTube, Facebook : ICONSIAM.',
  },
};

export function localizeSchedules(events: ScheduleEvent[], lang: Language): ScheduleEvent[] {
  if (lang === 'th') return events;
  return events.map((ev) => {
    const tr = SCHEDULES_EN[ev.id];
    return tr ? { ...ev, ...tr } : ev;
  });
}

// ---------------------------------------------------------------------------
// 5. Works & Category Blocks
// ---------------------------------------------------------------------------

const WORK_BLOCKS_EN: Record<string, { label: WorkCategory; description: string }> = {
  music: {
    label: 'All Song',
    description:
      'All official digital singles from DICE and sub-units DICEBLUE / DICERED with direct streaming links.',
  },
  albums: {
    label: 'Album',
    description:
      '1st Studio Album POSSIBILITIES (9 tracks), DICE 1st Single Album 2, and DICEBLUE / DICERED unit releases.',
  },
};

const WORK_ITEMS_EN: Record<
  string,
  {
    title?: string;
    subtitle: string;
    category: WorkCategory;
    durationOrFormat: string;
    description: string;
  }
> = {
  'work-album-possibilities': {
    subtitle: 'Full Studio Album · 9 Tracks (33 min 25 sec)',
    category: 'Albums',
    durationOrFormat: '9 Tracks · 33:25 min',
    description:
      'DICE’s first full studio album under SONRAY MUSIC, officially released on September 1, 2025 featuring 9 tracks from debut hits through new album singles.',
  },
  'work-album-single2': {
    subtitle: 'Single Album · 3 Tracks',
    category: 'Albums',
    durationOrFormat: '3 Tracks · All Streaming',
    description:
      'Follow-up single album packed with high-energy styles: SWIPE UP, Not That Bad, and SO DERN.',
  },
  'work-album-diceblue': {
    subtitle: 'Unit Single · Blue Flame Concept',
    category: 'Albums',
    durationOrFormat: '2 Tracks · DICEBLUE (5 Members)',
    description:
      'Unit debut single by DICEBLUE (ALEX, JAY, JISANG, OBO, CHEESE), embodying calm, refined intensity inspired by the Blue Flame concept.',
  },
  'work-album-dicered': {
    subtitle: 'Unit Single · Heartbeat Pulse Concept',
    category: 'Albums',
    durationOrFormat: '2 Tracks · DICERED (5 Members)',
    description:
      'Unit debut single by DICERED (MIN, APO, MADDOC, OTTO, FRAME), projecting bold confidence and adrenaline-driven stage energy.',
  },
  'work-song-1': {
    subtitle: 'DICE Debut Digital Single · POSSIBILITIES Track 01',
    category: 'Songs',
    durationOrFormat: 'Debut Single · All Streaming',
    description:
      'The debut single by all 10 DICE members — the first roll of the dice launching forward with DICE’s unmistakable style under SONRAY MUSIC.',
  },
  'work-song-2': {
    title: 'Hey! I Like You (โคตรชอบเลยอ่ะ)',
    subtitle: 'DICE 2nd Single · POSSIBILITIES Track 02',
    category: 'Songs',
    durationOrFormat: 'Single · All Streaming',
    description: 'OUT NOW EVERYWHERE! Bright, catchy upbeat pop single from the studio album POSSIBILITIES.',
  },
  'work-song-3': {
    subtitle: 'DICE 3rd Single · POSSIBILITIES Track 03',
    category: 'Songs',
    durationOrFormat: 'Single · All Streaming',
    description:
      'OUT NOW! A sharp, sleek dance-pop track from POSSIBILITIES and one of DICE’s signature live stage anthems.',
  },
  'work-song-4': {
    subtitle: 'DICE 4th Single · POSSIBILITIES Track 04',
    category: 'Songs',
    durationOrFormat: 'Single · All Streaming',
    description: 'OUT NOW on all streaming platforms — Track 04 from DICE’s 1st studio album POSSIBILITIES.',
  },
  'work-song-5': {
    title: 'Comeback No Comeback (พูดไม่ฟัง)',
    subtitle: 'DICE 5th Single · POSSIBILITIES Track 05',
    category: 'Songs',
    durationOrFormat: '5th Single · All Streaming',
    description: 'DICE 5TH SINGLE — Available on all streaming platforms from the POSSIBILITIES album.',
  },
  'work-song-6': {
    title: 'Why? (ยิ่งคบยิ่งไม่รัก)',
    subtitle: 'DICE Single · POSSIBILITIES Track 06',
    category: 'Songs',
    durationOrFormat: 'Single · MV OUT NOW',
    description: 'The longer we stay together, the more distant we feel — an emotional standout from POSSIBILITIES.',
  },
  'work-song-7': {
    subtitle: 'DICE Single · POSSIBILITIES Track 07',
    category: 'Songs',
    durationOrFormat: 'Single · MV Out Now 💥',
    description: 'Hard-hitting, high-impact performance track from the POSSIBILITIES studio album.',
  },
  'work-song-8': {
    title: 'y(our) song',
    subtitle: 'DICE 8th Single · POSSIBILITIES Track 08',
    category: 'Songs',
    durationOrFormat: '8th Single · All Streaming 🎧🩷',
    description: 'A heartfelt love song dedicated to every listener — Track 08 from POSSIBILITIES.',
  },
  'work-song-9': {
    subtitle: 'DICE 9th Single · POSSIBILITIES Track 09',
    category: 'Songs',
    durationOrFormat: '9th Single · All Streaming 💸🤑',
    description: "You're worth more than millions! Track 09 closing out the POSSIBILITIES studio album.",
  },
  'work-song-10': {
    subtitle: 'DICE 1st Single Album 2 · Track 01 📱🔥',
    category: 'Songs',
    durationOrFormat: 'Single · All Streaming',
    description: 'OUT NOW! High-energy opener from DICE 1st Single Album 2.',
  },
  'work-song-11': {
    title: 'Not That Bad (แค่อกยังไม่เท่าไหล่)',
    subtitle: 'DICE 1st Single Album 2 · Track 02 ❤️🩹',
    category: 'Songs',
    durationOrFormat: 'Single · All Streaming',
    description: 'A few tears won’t break us — Track 02 from DICE 1st Single Album 2.',
  },
  'work-song-12': {
    title: 'SO DERN (โซ๊ะ เดิ้น)',
    subtitle: 'DICE 1st Single Album 2 · Track 03 😜🚛💥',
    category: 'Songs',
    durationOrFormat: 'Single · All Streaming',
    description: "Let's make some noise! High-octane fun closing track from DICE 1st Single Album 2.",
  },
  'work-song-13': {
    title: 'smoke (ลองกอด)',
    subtitle: 'DICEBLUE Unit Debut Single · R&B Trap',
    category: 'Songs',
    durationOrFormat: 'Unit Debut Single · DICEBLUE',
    description: 'Unit debut R&B trap single by DICEBLUE (ALEX, JAY, JISANG, OBO, CHEESE).',
  },
  'work-song-14': {
    title: 'TER (รอ SIS)',
    subtitle: 'DICEBLUE Unit Single 🐶〰️',
    category: 'Songs',
    durationOrFormat: 'Unit Single · DICEBLUE',
    description: 'Playful fan-favorite unit track performed by DICEBLUE.',
  },
  'work-song-15': {
    title: 'LOCK PAO (ล็อกเป้า)',
    subtitle: 'DICERED Unit Debut Single',
    category: 'Songs',
    durationOrFormat: 'Unit Single · DICERED',
    description: 'Bold and fiery unit single performed by DICERED (MIN, APO, MADDOC, OTTO, FRAME).',
  },
  'work-song-16': {
    title: 'Teach Me (สอนที) ft. GALCHANIE',
    subtitle: 'DICERED Unit Collaboration Single 🌴🌺🌊',
    category: 'Songs',
    durationOrFormat: 'NEW SONG · DICERED',
    description: 'CAN YOU TEACH ME? Tropical upbeat collaboration by DICERED featuring GALCHANIE.',
  },
};

export function localizeWorkBlocks(
  blocks: WorkCategoryBlock[],
  lang: Language
): WorkCategoryBlock[] {
  if (lang === 'th') return blocks;
  return blocks.map((block) => {
    const tr = WORK_BLOCKS_EN[block.slug];
    return tr ? { ...block, label: tr.label, description: tr.description } : block;
  });
}

export function localizeWorkItems(items: WorkItem[], lang: Language): WorkItem[] {
  if (lang === 'th') return items;
  return items.map((item) => {
    const tr = WORK_ITEMS_EN[item.id];
    if (!tr) return item;
    return {
      ...item,
      title: tr.title ?? item.title,
      subtitle: tr.subtitle,
      category: tr.category,
      durationOrFormat: tr.durationOrFormat,
      description: tr.description,
    };
  });
}

// ---------------------------------------------------------------------------
// 6. Gallery
// ---------------------------------------------------------------------------

const ALBUMS_EN: Record<string, { title: string; date: string }> = {
  'alb-all': { title: 'All', date: '2026' },
  'alb-image': { title: 'Image', date: '2026' },
  'alb-video': { title: 'Video', date: '2026' },
};

const GALLERY_ITEMS_EN: Record<string, { caption: string; date: string }> = {};

export function localizeGallery(
  gallery: { albums: GalleryAlbum[]; items: GalleryItem[] },
  lang: Language
): { albums: GalleryAlbum[]; items: GalleryItem[] } {
  if (lang === 'th') return gallery;
  return {
    albums: gallery.albums.map((a) => {
      const tr = ALBUMS_EN[a.id];
      return tr ? { ...a, ...tr } : a;
    }),
    items: gallery.items.map((item) => {
      const tr = GALLERY_ITEMS_EN[item.id];
      return tr ? { ...item, ...tr } : item;
    }),
  };
}

// ---------------------------------------------------------------------------
// 7. Artist Members & Facts
// ---------------------------------------------------------------------------

const MEMBERS_EN: Record<
  string,
  Partial<
    Pick<
      ArtistMember,
      | 'stageName'
      | 'position'
      | 'trainingStartDate'
      | 'birthday'
      | 'weight'
      | 'height'
      | 'zodiac'
      | 'education'
      | 'dataAsOf'
    >
  >
> = {
  'mem-min': {
    stageName: 'MIN',
    position: 'Member (Former 1st Leader)',
    trainingStartDate: 'Oct 7, 2022',
    birthday: 'May 9',
    weight: '57 kg',
    height: '173 cm',
    zodiac: 'Aries',
    education: 'B.A. Faculty of Mass Communication, Chiang Mai University',
    dataAsOf: 'As of March 17, 2024',
  },
  'mem-alex': {
    stageName: 'ALEX',
    position: 'Vocal & Variety',
    trainingStartDate: 'Aug 24, 2021',
    birthday: 'August 24',
    weight: '61 kg',
    height: '180 cm',
    zodiac: 'Leo',
    education:
      'College of Social Communication Innovation (Acting & Film Directing), Srinakharinwirot University',
    dataAsOf: 'As of March 17, 2024',
  },
  'mem-jay': {
    stageName: 'JAY',
    position: 'Leader · Vocal',
    trainingStartDate: 'Sep 5, 2021',
    birthday: 'July 23',
    weight: '55 kg',
    height: '172 cm',
    zodiac: 'Cancer',
    education: 'Faculty of Fine Arts, Srinakharinwirot University',
    dataAsOf: 'As of March 17, 2024',
  },
  'mem-apo': {
    stageName: 'APO',
    position: 'Performance',
    trainingStartDate: 'Oct 7, 2022',
    birthday: 'January 18',
    weight: '58 kg',
    height: '173 cm',
    zodiac: 'Capricorn',
    education:
      'School of Communication Arts (Broadcasting, TV & Streaming Media Production), Bangkok University',
    dataAsOf: 'As of March 17, 2024',
  },
  'mem-jisang': {
    stageName: 'JISANG',
    position: 'Dance & Vocal',
    trainingStartDate: 'Sep 5, 2021',
    birthday: 'October 3',
    weight: '63 kg',
    height: '181 cm',
    zodiac: 'Libra',
    education:
      'School of Communication Arts (Broadcasting, TV & Streaming Media Production), Bangkok University',
    dataAsOf: 'As of March 17, 2024',
  },
  'mem-obo': {
    stageName: 'OBO',
    position: 'Vocal & Rap',
    trainingStartDate: 'Sep 5, 2021',
    birthday: 'November 17',
    weight: '67 kg',
    height: '181 cm',
    zodiac: 'Scorpio',
    education:
      'School of Communication Arts (Broadcasting, TV & Streaming Media Production), Bangkok University',
    dataAsOf: 'As of March 17, 2024',
  },
  'mem-cheese': {
    stageName: 'CHEESE',
    position: 'Vocal & Stage',
    trainingStartDate: 'Oct 14, 2022',
    birthday: 'May 15',
    weight: '52 kg',
    height: '173 cm',
    zodiac: 'Taurus',
    education:
      'College of Social Communication Innovation (Acting & Film Directing), Srinakharinwirot University',
    dataAsOf: 'As of March 17, 2024',
  },
  'mem-maddoc': {
    stageName: 'MADDOC',
    position: 'Vocal & Performance',
    trainingStartDate: 'Nov 3, 2022',
    birthday: 'November 28',
    weight: '65 kg',
    height: '184 cm',
    zodiac: 'Scorpio',
    education:
      'Faculty of Communication Arts (Communication Management International Program), Chulalongkorn University',
    dataAsOf: 'As of March 17, 2024',
  },
  'mem-otto': {
    stageName: 'OTTO',
    position: 'Dance & Vocal',
    trainingStartDate: 'Jun 2, 2022',
    birthday: 'June 21',
    weight: '53 kg',
    height: '178 cm',
    zodiac: 'Gemini',
    education:
      'Faculty of Liberal Arts (Business Communication), Thammasat University',
    dataAsOf: 'As of March 17, 2024',
  },
  'mem-frame': {
    stageName: 'FRAME',
    position: 'Youngest (Maknae)',
    trainingStartDate: 'Apr 8, 2022',
    birthday: 'December 21',
    weight: '46 kg',
    height: '157 cm',
    zodiac: 'Sagittarius',
    education: 'Srinakharinwirot University Prasarnmit Demonstration School',
    dataAsOf: 'As of March 17, 2024',
  },
};

const FACTS_EN: Record<string, { label: string; value: string }> = {
  วันเดบิวต์: { label: 'Debut Date', value: 'Mar 19, 2024' },
  ต้นสังกัด: { label: 'Label', value: 'SONRAY MUSIC' },
  สมาชิก: { label: 'Members', value: '10 Members' },
  ชื่อแฟนคลับ: { label: 'Fandom', value: 'PRIZE' },
};

export function localizeMembers(members: ArtistMember[], lang: Language): ArtistMember[] {
  if (lang === 'th') return members;
  return members.map((m) => {
    const tr = MEMBERS_EN[m.id];
    return tr ? { ...m, ...tr } : m;
  });
}

export function localizeFacts(
  facts: { label: string; value: string }[],
  lang: Language
): { label: string; value: string }[] {
  if (lang === 'th') return facts;
  return facts.map((f) => FACTS_EN[f.label] ?? f);
}

const DICE_BLOCKS_EN: Record<string, { description: string }> = {
  members: {
    description: 'Official profiles of all 10 DICE members (MIN, ALEX, JAY, APO, JISANG, OBO, CHEESE, MADDOC, OTTO, FRAME) with links.',
  },
  about: {
    description: 'Group concept, symbolism of the 6-sided dice, DICEBLUE / DICERED sub-units, and the PRIZE fandom name.',
  },
  information: {
    description: 'Journey from 789 SURVIVAL through March 19, 2024 debut and key milestones under SONRAY MUSIC.',
  },
  gallery: {
    description: 'Stage photography, backstage highlights, editorial sets, and community photo sharing for every PRIZE.',
  },
};

export function localizeDiceBlocks(
  blocks: DiceCategoryBlock[],
  lang: Language
): DiceCategoryBlock[] {
  if (lang === 'th') return blocks;
  return blocks.map((b) => {
    const tr = DICE_BLOCKS_EN[b.slug];
    return tr ? { ...b, description: tr.description } : b;
  });
}

// ---------------------------------------------------------------------------
// 8. Extensions (Cards, Chart, Live Count, TrendsX, Poster Presets)
// ---------------------------------------------------------------------------

const EXT_CARDS_EN: Record<ExtensionSlug, string> = {
  'dice-chart':
    'Track DICE music rankings, YouTube views, and Spotify streaming analytics in one unified tracker.',
  'dice-live-count':
    'Automatic YouTube Data API v3 view counter for official DICE Music Videos with 60-second sync and growth charts.',
  fansub:
    'Watch DICE fan-subtitled videos with THAI SUB & ENG SUB support, including synced .SRT/.VTT caption tracks.',
};

export function localizeExtensionCards<
  T extends { slug: ExtensionSlug; description: string; badge?: string }
>(cards: T[], lang: Language): T[] {
  if (lang === 'th') return cards;
  return cards.map((c) => ({
    ...c,
    description:
      c.slug === 'fansub' && FANSUB_MAINTENANCE_ENABLED
        ? 'FANSUB is currently under maintenance and temporarily restricted to administrators.'
        : EXT_CARDS_EN[c.slug] ?? c.description,
    badge:
      c.slug === 'fansub' && FANSUB_MAINTENANCE_ENABLED
        ? 'Maintenance (Admin Only)'
        : 'Live',
  }));
}

const CHART_EN: Record<string, { songTitle?: string; dailyStreamsLabel: string }> = {
  'chart-1': {
    songTitle: 'Why? (ยิ่งคบยิ่งไม่รัก)',
    dailyStreamsLabel: '148,500 / day',
  },
  'chart-2': { dailyStreamsLabel: '112,400 / day' },
  'chart-3': { dailyStreamsLabel: '98,200 / day' },
  'chart-4': { dailyStreamsLabel: '82,900 / day' },
  'chart-5': { dailyStreamsLabel: '69,400 / day' },
  'chart-6': {
    songTitle: 'Comeback No Comeback (พูดไม่ฟัง)',
    dailyStreamsLabel: '54,100 / day',
  },
};

export function localizeChartEntries(entries: DiceChartEntry[], lang: Language): DiceChartEntry[] {
  if (lang === 'th') return entries;
  return entries.map((e) => {
    const tr = CHART_EN[e.id];
    if (!tr) return e;
    return {
      ...e,
      songTitle: tr.songTitle ?? e.songTitle,
      dailyStreamsLabel: tr.dailyStreamsLabel,
    };
  });
}

const LIVE_COUNT_EN: Record<string, { title?: string; subtitle: string }> = {
  'live-monalisa': { subtitle: 'DICE Debut Digital Single · SONRAY MUSIC' },
  'live-why': {
    title: 'DICE — Why? (ยิ่งคบยิ่งไม่รัก) MV',
    subtitle: 'Title track from 1st Studio Album Possibilities',
  },
  'live-trapu': { subtitle: '2nd Digital Single' },
  'live-spotify': { subtitle: 'Spotify Monthly Listeners' },
  'live-ig': { subtitle: 'Official DICE Instagram Account' },
  'live-x': { subtitle: 'Official DICE X Account' },
};

export function localizeLiveCounters(
  items: DiceLiveCounterItem[],
  lang: Language
): DiceLiveCounterItem[] {
  if (lang === 'th') return items;
  return items.map((item) => {
    const tr = LIVE_COUNT_EN[item.id];
    if (!tr) return item;
    return {
      ...item,
      title: tr.title ?? item.title,
      subtitle: tr.subtitle,
    };
  });
}
