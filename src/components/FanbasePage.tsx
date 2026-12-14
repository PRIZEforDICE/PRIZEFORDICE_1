import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  ExternalLink,
  Globe,
  Mail,
  MessageCircle,
  X,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { resolveAppAssetUrl, resolveOptimizedImageUrl } from '../utils/assetUrl';

interface FanbasePageProps {
  onNavigate: (path: string) => void;
}

type ChannelKind = 'x' | 'line' | 'instagram' | 'tiktok' | 'facebook' | 'youtube' | 'hub';

interface FanbaseLink {
  kind: ChannelKind;
  label: string;
  handle: string;
  url: string;
}

interface FanbaseEntry {
  id: string;
  subtitleTh: string;
  subtitleEn: string;
  unit?: 'DICERED' | 'DICEBLUE';
  fanbaseImage: string;
  memberFallbackPhoto?: string;
  fanbaseName: string;
  xLink: FanbaseLink;
  lineLink?: FanbaseLink;
  extraLinks: FanbaseLink[];
}

const MEMBER_FANBASES: FanbaseEntry[] = [
  {
    id: 'fb-min',
    subtitleTh: 'MIN (มิน)',
    subtitleEn: 'MIN',
    unit: 'DICERED',
    fanbaseImage: '/assets/aistudio/MINAREA_ddd8516f.jpg',
    memberFallbackPhoto: '/assets/aistudio/MIN_6a8944f1.png',
    fanbaseName: 'MINAREA FANCLUB 🙀💙',
    xLink: {
      kind: 'x',
      label: 'X',
      handle: '@MIN2AREA_FC',
      url: 'https://x.com/MIN2AREA_FC',
    },
    lineLink: {
      kind: 'line',
      label: 'LINE OpenChat',
      handle: 'OpenChat',
      url: 'https://line.me/ti/g2/mTI9iDWY3sSQCCMWsxKsIhn9vPoPEjJEoJm64A?utm_source=invitation&utm_medium=link_c',
    },
    extraLinks: [],
  },
  {
    id: 'fb-alex',
    subtitleTh: 'ALEX (อเล็กซ์)',
    subtitleEn: 'ALEX',
    unit: 'DICEBLUE',
    fanbaseImage: '/assets/aistudio/ALWAYS_ALEX_38a24e88.jpg',
    memberFallbackPhoto: '/assets/aistudio/ALEX_47ed7159.png',
    fanbaseName: 'ALWAYS ALEX 🦊',
    xLink: {
      kind: 'x',
      label: 'X',
      handle: '@Alexbuckland_th',
      url: 'https://x.com/Alexbuckland_th',
    },
    lineLink: {
      kind: 'line',
      label: 'LINE OpenChat',
      handle: 'OpenChat',
      url: 'https://line.me/ti/g2/6JFczo_8E_NTim6OxgUXoEiIYM5r-Pmv7c6qcQ?utm_source=invitation&utm_medium=link_copy&utm_campaign=default',
    },
    extraLinks: [],
  },
  {
    id: 'fb-jay',
    subtitleTh: 'JAY (เจย์)',
    subtitleEn: 'JAY',
    unit: 'DICEBLUE',
    fanbaseImage: '/assets/aistudio/JAYtopia_af8d820c.jpg',
    memberFallbackPhoto: '/assets/aistudio/JAY_e5dcc726.png',
    fanbaseName: 'JAYtopia 🦁',
    xLink: {
      kind: 'x',
      label: 'X',
      handle: '@JAYtopia_th',
      url: 'https://x.com/JAYtopia_th',
    },
    lineLink: {
      kind: 'line',
      label: 'LINE OpenChat',
      handle: 'OpenChat',
      url: 'https://line.me/ti/g2/x9FJo5iIgXpVDVdlQTrwg0FoUtUPVhmJI13qHA?utm_source=invitation&utm_medium=link_copy&utm_campaign=default',
    },
    extraLinks: [
      {
        kind: 'hub',
        label: 'Linktree',
        handle: 'linktr.ee/jay.topia2307',
        url: 'https://linktr.ee/jay.topia2307',
      },
      {
        kind: 'instagram',
        label: 'Instagram',
        handle: '@jaytopia_th',
        url: 'https://www.instagram.com/jaytopia_th',
      },
    ],
  },
  {
    id: 'fb-apo',
    subtitleTh: 'APO (อาโป)',
    subtitleEn: 'APO',
    unit: 'DICERED',
    fanbaseImage: '/assets/aistudio/___________e00977c6.jpg',
    memberFallbackPhoto: '/assets/aistudio/APO_7ea5e976.png',
    fanbaseName: '𝐀𝐏𝐎𝐰𝐜𝐫𝐤_𝐅𝐂',
    xLink: {
      kind: 'x',
      label: 'X',
      handle: '@APOwcrk_fc',
      url: 'https://x.com/APOwcrk_fc',
    },
    lineLink: {
      kind: 'line',
      label: 'LINE OpenChat',
      handle: 'OpenChat',
      url: 'https://line.me/ti/g2/hcw0pFt5Hn3LTOmyI4TF1WaMx_z35DE2wxe4Pw?utm_source=invitation&utm_medium=link_copy&utm_campaign=default',
    },
    extraLinks: [],
  },
  {
    id: 'fb-jisang',
    subtitleTh: 'JISANG (จีซัง)',
    subtitleEn: 'JISANG',
    unit: 'DICEBLUE',
    fanbaseImage: '/assets/aistudio/Jisang_family_1f1c25aa.jpg',
    memberFallbackPhoto: '/assets/aistudio/JISANG_a066692e.png',
    fanbaseName: 'Jisang family 🦭',
    xLink: {
      kind: 'x',
      label: 'X',
      handle: '@JISANG_FAMILY',
      url: 'https://x.com/JISANG_FAMILY',
    },
    lineLink: {
      kind: 'line',
      label: 'LINE OpenChat',
      handle: 'OpenChat',
      url: 'https://line.me/ti/g2/s6OnTi-5zW2sHfKMiDm_6K99KH0dec8ib2MCgA?utm_source=invitation&utm_medium=link_copy&utm_campaign=default',
    },
    extraLinks: [
      {
        kind: 'hub',
        label: 'OPL Link',
        handle: 'opl.to/jisang.akira',
        url: 'https://www.opl.to/jisang.akira',
      },
    ],
  },
  {
    id: 'fb-obo',
    subtitleTh: 'OBO (โอโบ)',
    subtitleEn: 'OBO',
    unit: 'DICEBLUE',
    fanbaseImage: '/assets/aistudio/OBO_Aphinat_Family_7a8733a6.jpg',
    memberFallbackPhoto: '/assets/aistudio/OBO_0e1036c2.png',
    fanbaseName: 'OBO Aphinat Family',
    xLink: {
      kind: 'x',
      label: 'X',
      handle: '@Oboaphinatfam',
      url: 'https://x.com/Oboaphinatfam',
    },
    lineLink: {
      kind: 'line',
      label: 'LINE OpenChat',
      handle: 'OpenChat',
      url: 'https://line.me/ti/g2/FVxMw-z1XEImtgUNAO2zHbleBoceJDB36g3amg?utm_source=invitation&utm_medium=link_copy&utm_campaign=default',
    },
    extraLinks: [
      {
        kind: 'hub',
        label: 'Linktree',
        handle: 'linktr.ee/oboaphinatfam',
        url: 'https://linktr.ee/oboaphinatfam',
      },
      {
        kind: 'instagram',
        label: 'Instagram',
        handle: '@oboaphinatfam',
        url: 'https://www.instagram.com/oboaphinatfam/',
      },
      {
        kind: 'facebook',
        label: 'Facebook',
        handle: 'OBO Aphinat Family',
        url: 'https://www.facebook.com/profile.php?id=61550565267776&mibextid=ZbWKwL',
      },
      {
        kind: 'tiktok',
        label: 'TikTok',
        handle: '@oboaphinatfam',
        url: 'https://www.tiktok.com/@oboaphinatfam',
      },
    ],
  },
  {
    id: 'fb-cheese',
    subtitleTh: 'CHEESE (ชีส)',
    subtitleEn: 'CHEESE',
    unit: 'DICEBLUE',
    fanbaseImage: '/assets/aistudio/Say_Cheese_For_CHEESE_743ae384.jpg',
    memberFallbackPhoto: '/assets/aistudio/CHEESE_78fd5ea5.png',
    fanbaseName: 'Say Cheese For CHEESE 🧀🎲💙🐶',
    xLink: {
      kind: 'x',
      label: 'X',
      handle: '@say4CHEESE',
      url: 'https://x.com/say4CHEESE',
    },
    lineLink: {
      kind: 'line',
      label: 'LINE OpenChat',
      handle: 'OpenChat',
      url: 'https://line.me/ti/g2/EPQmBF1RgW3gPD-NORqMu0d74Iau_pTn4wRBjg?utm_source=invitation&utm_medium=link_copy&utm_campaign=default',
    },
    extraLinks: [],
  },
  {
    id: 'fb-maddoc',
    subtitleTh: 'MADDOC (แมดดอค)',
    subtitleEn: 'MADDOC',
    unit: 'DICERED',
    fanbaseImage: '/assets/aistudio/i_maddoc_you_390dc9f3.jpg',
    memberFallbackPhoto: '/assets/aistudio/MADDOC_1dfb81b7.png',
    fanbaseName: 'i(maddoc)you',
    xLink: {
      kind: 'x',
      label: 'X',
      handle: '@imaddocyou',
      url: 'https://x.com/imaddocyou',
    },
    lineLink: {
      kind: 'line',
      label: 'LINE OpenChat',
      handle: 'OpenChat',
      url: 'https://line.me/ti/g2/w2riRK_K-jschS_XltxAIo9ruwCNiTtRp5no5w?utm_source=invitation&utm_medium=link_c',
    },
    extraLinks: [],
  },
  {
    id: 'fb-otto',
    subtitleTh: 'OTTO (อ๊อตโต้)',
    subtitleEn: 'OTTO',
    unit: 'DICERED',
    fanbaseImage: '/assets/aistudio/forOTTOsunshine_93e76d66.jpg',
    memberFallbackPhoto: '/assets/aistudio/OTTO_b37eaa80.png',
    fanbaseName: 'forOTTOsunshine ☀️',
    xLink: {
      kind: 'x',
      label: 'X',
      handle: '@forottosunshine',
      url: 'https://x.com/forottosunshine',
    },
    lineLink: {
      kind: 'line',
      label: 'LINE OpenChat',
      handle: 'OpenChat',
      url: 'https://line.me/ti/g2/DgU-UmxfqCHujcFpH-V73lTrKNhvaJn499gxAw?utm_source=invitation&utm_medium=link_copy&utm_campaign=default',
    },
    extraLinks: [
      {
        kind: 'hub',
        label: 'Carrd',
        handle: 'ottodice.carrd.co',
        url: 'https://ottodice.carrd.co/',
      },
      {
        kind: 'instagram',
        label: 'Instagram',
        handle: '@forottosunshine',
        url: 'https://www.instagram.com/forottosunshine',
      },
      {
        kind: 'tiktok',
        label: 'TikTok',
        handle: '@forottosunshine',
        url: 'https://www.tiktok.com/@forottosunshine',
      },
      {
        kind: 'facebook',
        label: 'Facebook',
        handle: 'forOTTOsunshine',
        url: 'https://www.facebook.com/profile.php?id=61579706956419',
      },
    ],
  },
  {
    id: 'fb-frame',
    subtitleTh: 'FRAME (เฟรม)',
    subtitleEn: 'FRAME',
    unit: 'DICERED',
    fanbaseImage: '/assets/aistudio/Crush_on_FRAME_0f360aac.jpg',
    memberFallbackPhoto: '/assets/aistudio/FRAME_77d21d59.png',
    fanbaseName: 'Crush on FRAME',
    xLink: {
      kind: 'x',
      label: 'X',
      handle: '@Crush_onFrameTH',
      url: 'https://x.com/Crush_onFrameTH',
    },
    lineLink: {
      kind: 'line',
      label: 'LINE OpenChat',
      handle: 'OpenChat',
      url: 'https://line.me/ti/g2/ovpDfD7dlVgelFXDIfpRXE0gRHY6YaP22M0vgQ?utm_source=invitation&utm_medium=link_copy&utm_campaign=default',
    },
    extraLinks: [
      {
        kind: 'hub',
        label: 'Openlink',
        handle: 'openlink.co/crushonframe',
        url: 'https://www.openlink.co/crushonframe',
      },
      {
        kind: 'instagram',
        label: 'Instagram',
        handle: '@crush_onframeth',
        url: 'https://www.instagram.com/crush_onframeth/',
      },
      {
        kind: 'tiktok',
        label: 'TikTok',
        handle: '@crush_onframeth',
        url: 'https://www.tiktok.com/@crush_onframeth',
      },
      {
        kind: 'youtube',
        label: 'YouTube',
        handle: '@CrushOnFRAME',
        url: 'https://www.youtube.com/@CrushOnFRAME',
      },
    ],
  },
];

const SUPPORT_TH_FANBASES: FanbaseEntry[] = [
  {
    id: 'sup-dice-chart',
    subtitleTh: 'ชาร์ตเพลง & สถิติ',
    subtitleEn: 'Charts & Statistics',
    fanbaseImage: '/assets/aistudio/DICE_Chart_719f2832.jpg',
    fanbaseName: 'DICE Chart',
    xLink: {
      kind: 'x',
      label: 'X',
      handle: '@DICEcharts',
      url: 'https://x.com/DICEcharts',
    },
    extraLinks: [],
  },
  {
    id: 'sup-prize-project',
    subtitleTh: 'โปรเจกต์ซัพพอร์ตวง',
    subtitleEn: 'Fan Projects',
    fanbaseImage: '/assets/aistudio/PRIZE_PROJECT_8a6380c7.jpg',
    fanbaseName: 'PRIZE PROJECT',
    xLink: {
      kind: 'x',
      label: 'X',
      handle: '@PRIZE_Project',
      url: 'https://x.com/PRIZE_Project',
    },
    extraLinks: [],
  },
  {
    id: 'sup-vote-stream',
    subtitleTh: 'โหวต & สตรีมมิง',
    subtitleEn: 'Vote & Stream',
    fanbaseImage: '/assets/aistudio/VOTE___STREAM_for_DICE_e93e5910.jpg',
    fanbaseName: 'VOTE & STREAM for DICE',
    xLink: {
      kind: 'x',
      label: 'X',
      handle: '@VOTEFORDICETH',
      url: 'https://x.com/VOTEFORDICETH',
    },
    extraLinks: [],
  },
];

const INTERNATIONAL_FANBASES: FanbaseEntry[] = [
  {
    id: 'intl-mexico',
    subtitleTh: 'เม็กซิโก (Mexico)',
    subtitleEn: 'Mexico',
    fanbaseImage: '/assets/aistudio/Prize_Mexico_e9e62c8b.jpg',
    fanbaseName: 'Prize Mexico',
    xLink: {
      kind: 'x',
      label: 'X',
      handle: '@PrizeMexico',
      url: 'https://x.com/PrizeMexico',
    },
    extraLinks: [],
  },
  {
    id: 'intl-argentina',
    subtitleTh: 'อาร์เจนตินา (Argentina)',
    subtitleEn: 'Argentina',
    fanbaseImage: '/assets/aistudio/Dice_Argentina_bdf73258.jpg',
    fanbaseName: '🎲Dice Argentina🎲',
    xLink: {
      kind: 'x',
      label: 'X',
      handle: '@Dice_Argentina_',
      url: 'https://x.com/Dice_Argentina_',
    },
    extraLinks: [],
  },
  {
    id: 'intl-indonesia',
    subtitleTh: 'อินโดนีเซีย (Indonesia)',
    subtitleEn: 'Indonesia',
    fanbaseImage: '/assets/aistudio/ROLL_IN_A_DICE__PRIZE_Indonesia__811565e1.jpg',
    fanbaseName: 'PRIZE Indonesia',
    xLink: {
      kind: 'x',
      label: 'X',
      handle: '@ROLLINADICE',
      url: 'https://x.com/ROLLINADICE',
    },
    extraLinks: [
      {
        kind: 'hub',
        label: 'Linktree',
        handle: 'linktr.ee/rollinadice',
        url: 'https://linktr.ee/rollinadice',
      },
      {
        kind: 'instagram',
        label: 'Instagram',
        handle: '@rollinadice',
        url: 'https://www.instagram.com/rollinadice',
      },
      {
        kind: 'tiktok',
        label: 'TikTok',
        handle: '@rollinadice19',
        url: 'https://www.tiktok.com/@rollinadice19',
      },
    ],
  },
  {
    id: 'intl-philippines',
    subtitleTh: 'ฟิลิปปินส์ (Philippines)',
    subtitleEn: 'Philippines',
    fanbaseImage: '/assets/aistudio/DICE_Philippines_7e454c0f.jpg',
    fanbaseName: 'DICE Philippines',
    xLink: {
      kind: 'x',
      label: 'X',
      handle: '@PRIZEforDICEPH',
      url: 'https://x.com/PRIZEforDICEPH',
    },
    extraLinks: [
      {
        kind: 'instagram',
        label: 'Instagram',
        handle: '@PRIZEforDICEPH',
        url: 'https://www.instagram.com/PRIZEforDICEPH',
      },
    ],
  },
];

function ChannelIcon({ kind }: { kind: ChannelKind }) {
  if (kind === 'line') return <MessageCircle className="w-4 h-4 shrink-0" />;
  if (kind === 'hub') return <Globe className="w-3.5 h-3.5 shrink-0" />;
  return <ExternalLink className="w-3.5 h-3.5 shrink-0" />;
}

export function FanbasePage({ onNavigate }: FanbasePageProps) {
  const { isEn } = useLanguage();
  const [selectedEntry, setSelectedEntry] = useState<FanbaseEntry | null>(null);

  useEffect(() => {
    if (!selectedEntry) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedEntry(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedEntry]);

  const renderCard = (entry: FanbaseEntry) => {
    const optimizedLogo = resolveOptimizedImageUrl(entry.fanbaseImage, 400);
    const directLogo = resolveAppAssetUrl(entry.fanbaseImage);
    const fallbackMember = entry.memberFallbackPhoto
      ? resolveAppAssetUrl(entry.memberFallbackPhoto)
      : '';

    return (
      <article
        key={entry.id}
        className="rounded-2xl bg-white dark:bg-[#15131E] border border-[#E7E3F0] dark:border-[#272338] p-4 sm:p-5 flex flex-col gap-3.5"
      >
        {/* Photo + Name */}
        <div className="flex items-center gap-3.5">
          <button
            type="button"
            onClick={() => setSelectedEntry(entry)}
            aria-label={`${isEn ? 'View image' : 'ดูรูป'} ${entry.fanbaseName}`}
            className="w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-2xl overflow-hidden bg-[#F5F3FA] dark:bg-[#1E1A2E] border border-[#E7E3F0] dark:border-[#2F2947] shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#6D4AFF]"
          >
            <img
              src={optimizedLogo}
              alt={entry.fanbaseName}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={(e) => {
                const img = e.currentTarget;
                if (img.dataset.step === undefined && directLogo && img.src !== directLogo) {
                  img.dataset.step = '1';
                  img.src = directLogo;
                } else if (img.dataset.step !== '2' && fallbackMember) {
                  img.dataset.step = '2';
                  img.src = fallbackMember;
                }
              }}
              className="w-full h-full object-cover"
            />
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-xs text-[#6B677B] dark:text-[#A49FB8]">
              <span className="font-medium">{isEn ? entry.subtitleEn : entry.subtitleTh}</span>
              {entry.unit && (
                <>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      entry.unit === 'DICERED'
                        ? 'font-semibold text-rose-600 dark:text-rose-300'
                        : 'font-semibold text-sky-600 dark:text-sky-300'
                    }
                  >
                    {entry.unit}
                  </span>
                </>
              )}
            </div>
            <h3 className="text-base sm:text-lg font-bold text-[#181620] dark:text-[#F4F3F8] leading-snug break-words mt-0.5">
              {entry.fanbaseName}
            </h3>
          </div>
        </div>

        {/* Primary Links */}
        <div className={`grid gap-2 ${entry.lineLink ? 'grid-cols-2' : 'grid-cols-1'}`}>
          <a
            href={entry.xLink.url}
            target="_blank"
            rel="noopener noreferrer"
            className="h-10 px-3 rounded-xl bg-[#181620] hover:bg-[#2C293B] dark:bg-[#EFEAFF] dark:hover:bg-white text-white dark:text-[#16141F] flex items-center justify-between gap-1.5 text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <span className="flex items-center gap-1.5 min-w-0">
              <span className="font-bold shrink-0">𝕏</span>
              <span className="truncate">{entry.xLink.handle}</span>
            </span>
            <ArrowUpRight className="w-3.5 h-3.5 shrink-0 opacity-75" />
          </a>

          {entry.lineLink && (
            <a
              href={entry.lineLink.url}
              target="_blank"
              rel="noopener noreferrer"
              className="h-10 px-3 rounded-xl bg-[#EFFCF3] hover:bg-[#E1F9E9] dark:bg-[#112B1C] dark:hover:bg-[#163825] border border-[#BBEFD0] dark:border-[#1E5635] text-[#057A3B] dark:text-[#7EF0AE] flex items-center justify-between gap-1.5 text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <span className="flex items-center gap-1.5 min-w-0">
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span className="truncate">OpenChat</span>
              </span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0 opacity-75" />
            </a>
          )}
        </div>

        {/* Extra Links (only shown when present) */}
        {entry.extraLinks.length > 0 && (
          <div className="pt-2.5 border-t border-[#F0EDF6] dark:border-[#242034] flex flex-wrap gap-x-4 gap-y-1.5">
            {entry.extraLinks.map((link) => (
              <a
                key={link.url}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 py-1 text-xs font-medium text-[#55506A] dark:text-[#C4BFD6] hover:text-[#5B3DF5] dark:hover:text-[#B9A7FF] transition-colors"
              >
                <ChannelIcon kind={link.kind} />
                <span>{link.label}</span>
                <ArrowUpRight className="w-3 h-3 opacity-60 shrink-0" />
              </a>
            ))}
          </div>
        )}
      </article>
    );
  };

  return (
    <div className="w-full min-h-screen bg-[#FAF9FC] dark:bg-[#0D0C12] text-[#1D1B24] dark:text-[#F4F3F8]">
      {/* Simple Header */}
      <header className="pt-20 sm:pt-28 pb-7 sm:pb-9 bg-white dark:bg-[#12101A] border-b border-[#E9E5F3] dark:border-[#241F36]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-2">
          <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-[#181620] dark:text-[#F4F3F8] [text-wrap:balance]">
            {isEn ? 'DICE Fanbase Directory' : 'ทำเนียบบ้านแฟนเบส DICE'}
          </h1>
          <p className="text-sm sm:text-base text-[#59556C] dark:text-[#C5C0D8]">
            {isEn
              ? 'Official fanbases for all 10 DICE members, Thai fan support teams, and international fanbases.'
              : 'รวมช่องทางติดตามบ้านแฟนเบสสมาชิกทั้ง 10 คน ทีมซัพพอร์ตในไทย และบ้านแฟนเบสต่างประเทศ'}
          </p>
        </div>
      </header>

      {/* Clean Single-Flow Directory (No filters / No toggles) */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-11 space-y-12">
        {/* Section 1: 10 Member Fanbases */}
        <section className="space-y-4">
          <h2 className="text-lg sm:text-xl font-bold text-[#181620] dark:text-[#F4F3F8] pb-2 border-b border-[#ECE8F4] dark:border-[#241F36]">
            {isEn ? 'DICE Member Fanbases' : 'บ้านแฟนเบสสมาชิกทั้ง 10 คน'}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {MEMBER_FANBASES.map(renderCard)}
          </div>
        </section>

        {/* Section 2: Other DICE FAN SUPPORT TH */}
        <section className="space-y-4">
          <h2 className="text-lg sm:text-xl font-bold text-[#181620] dark:text-[#F4F3F8] pb-2 border-b border-[#ECE8F4] dark:border-[#241F36]">
            Other DICE FAN SUPPORT TH
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {SUPPORT_TH_FANBASES.map(renderCard)}
          </div>
        </section>

        {/* Section 3: DICE FANBASE INTERNATIONAL */}
        <section className="space-y-4">
          <h2 className="text-lg sm:text-xl font-bold text-[#181620] dark:text-[#F4F3F8] pb-2 border-b border-[#ECE8F4] dark:border-[#241F36]">
            DICE FANBASE INTERNATIONAL
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {INTERNATIONAL_FANBASES.map(renderCard)}
          </div>
        </section>

        {/* Simple Footer Actions */}
        <section className="pt-4 border-t border-[#ECE8F4] dark:border-[#241F36] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-xs sm:text-sm text-[#59556C] dark:text-[#C5C0D8]">
            {isEn
              ? 'Want to add or update a fanbase link? Contact our team anytime.'
              : 'ต้องการเพิ่มหรืออัปเดตข้อมูลบ้านแฟนเบส สามารถแจ้งทีมงานได้เลยครับ'}
          </p>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('/contact')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#5B3DF5] hover:bg-[#4930A8] text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Mail className="w-4 h-4 shrink-0" />
              <span>{isEn ? 'Contact Team' : 'ติดต่อส่งข้อมูล'}</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('/prize-guide')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white dark:bg-[#1A1628] border border-[#E2DDF0] dark:border-[#322B4E] text-xs sm:text-sm font-semibold text-[#3B3849] dark:text-[#E5E2F2] hover:border-[#6D4AFF] transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>{isEn ? "Back to P'PRIZE Guide" : 'กลับไปคู่มือพี่ไพรซ์'}</span>
            </button>
          </div>
        </section>
      </main>

      {/* Clean Image Lightbox Preview */}
      {selectedEntry && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={selectedEntry.fanbaseName}
          onClick={() => setSelectedEntry(null)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#15131E] border border-[#E6E2F0] dark:border-[#2C2742] overflow-hidden shadow-2xl"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#ECE8F4] dark:border-[#242034]">
              <div className="min-w-0 pr-3">
                <p className="text-sm font-bold text-[#181620] dark:text-[#F4F3F8] truncate">
                  {selectedEntry.fanbaseName}
                </p>
                <p className="text-xs text-[#6B677B] dark:text-[#A49FB8]">
                  {isEn ? selectedEntry.subtitleEn : selectedEntry.subtitleTh}
                  {selectedEntry.unit ? ` · ${selectedEntry.unit}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEntry(null)}
                aria-label={isEn ? 'Close preview' : 'ปิดหน้าต่าง'}
                className="p-2 rounded-lg text-[#6B677B] hover:text-[#181620] dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="aspect-square w-full bg-[#F4F1FC] dark:bg-[#1F1A33]">
              <img
                src={resolveAppAssetUrl(selectedEntry.fanbaseImage)}
                alt={selectedEntry.fanbaseName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
