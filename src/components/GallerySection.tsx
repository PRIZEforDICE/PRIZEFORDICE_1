import {
  ArrowLeft,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FileText,
  Film,
  FolderHeart,
  Globe,
  Hash,
  Heart,
  HelpCircle,
  Home,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  Loader2,
  LogIn,
  Mail,
  Menu,
  MessageCircle,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  Plus,
  RefreshCw,
  Search,
  Send,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  FormEvent,
  PointerEvent as ReactPointerEvent,
  RefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useAdminAuth } from '../context/AdminAuthContext';
import { Language, LANGUAGE_OPTIONS, useLanguage } from '../context/LanguageContext';
import { useMemberAuth } from '../context/MemberAuthContext';
import { artistMembers } from '../data/artists';
import { cmsStore, resolveGalleryMediaAssets, resolveGalleryMediaKind } from '../services/cmsStore';
import { resolveAppAssetUrl, resolveOptimizedImageUrl } from '../utils/assetUrl';
import {
  GalleryAlbum,
  GalleryComment,
  GalleryItem,
  MEMBER_HASHTAGS,
  OFFICIAL_DICE_TAGS,
} from '../types/cms';
import { DiceBackgroundDecor } from './DiceBackgroundDecor';
import { DiceMark } from './DiceMark';
import { ModalPortal, useBodyScrollLock } from './ModalPortal';
import { PageCustomBlocks } from './PageCustomBlocks';
import { PrizeVerifiedBadge } from './PrizeVerifiedBadge';
import { SmartMedia } from './SmartMedia';

const LIGHTBOX_SLIDE_VARIANTS = {
  enter: (direction: number) => ({
    x: direction > 0 ? 48 : -48,
    opacity: 0,
    scale: 0.985,
  }),
  center: {
    x: 0,
    opacity: 1,
    scale: 1,
  },
  exit: (direction: number) => ({
    x: direction > 0 ? -48 : 48,
    opacity: 0,
    scale: 0.985,
  }),
};

function formatGalleryCommentTime(createdAt: number, isEn: boolean): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - createdAt) / 1000));
  if (diffSec < 60) return isEn ? 'Just now' : 'เมื่อสักครู่';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return isEn ? `${diffMin}m ago` : `${diffMin} นาทีที่แล้ว`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return isEn ? `${diffHr}h ago` : `${diffHr} ชม.ที่แล้ว`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return isEn ? `${diffDay}d ago` : `${diffDay} วันที่แล้ว`;
  return new Date(createdAt).toLocaleDateString(isEn ? 'en-US' : 'th-TH', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

interface GallerySectionProps {
  albums: GalleryAlbum[];
  items: GalleryItem[];
  selectedPhoto: GalleryItem | null;
  onSelectPhoto: (photo: GalleryItem | null) => void;
  isFullPage?: boolean;
  initialUploadMode?: boolean;
  uploaderKeyFromRoute?: string | null;
  isDark?: boolean;
  onToggleTheme?: () => void;
  onOpenFullPage?: () => void;
  onNavigate?: (path: string) => void;
}

const MAX_GALLERY_IMAGES = 10;
const MAX_GALLERY_VIDEOS = 5;

interface PendingUploadAsset {
  id: string;
  file: File;
  mimeType: string;
  previewUrl: string;
  mediaKind: 'image' | 'video';
  uploadedUrl?: string;
}

const ARTIST_OPTIONS = [
  'DICE',
  'MIN',
  'ALEX',
  'JAY',
  'APO',
  'JISANG',
  'OBO',
  'CHEESE',
  'MADDOC',
  'OTTO',
  'FRAME',
  'DICEBLUE',
  'DICERED',
];

const GROUP_TAG_FILTERS = [
  { id: 'ALL', label: 'ทั้งหมด', englishLabel: 'All', matchTokens: [] as string[] },
  { id: 'DICE', label: 'DICE', englishLabel: 'DICE', matchTokens: ['#DICE_SONRAY', 'DICE'] },
  { id: 'DICERED', label: 'DICERED', englishLabel: 'DICERED', matchTokens: ['#DICERED', 'DICERED'] },
  { id: 'DICEBLUE', label: 'DICEBLUE', englishLabel: 'DICEBLUE', matchTokens: ['#DICEBLUE', 'DICEBLUE'] },
];

const HOT_SEARCH_TAGS = [
  '#DICE_SONRAY',
  '#DICERED',
  '#DICEBLUE',
  '#MINthanakrit',
  '#ALEXbuckland',
  '#JAYkansopon',
  '#APOwachirakon',
  '#JISANGakira',
  '#OBOaphinat',
  '#CHEESEchayapol',
  '#MADDOCdavies',
  '#OTTOsippavitch',
  '#FRAMEtanannat',
];

function deterministicShuffleWeight(id: string, seed: number): number {
  let h = (seed ^ 0x9e3779b9) >>> 0;
  for (let i = 0; i < id.length; i += 1) {
    h = Math.imul(h ^ id.charCodeAt(i), 0x85ebca6b) >>> 0;
    h = (h ^ (h >>> 13)) >>> 0;
  }
  return h / 0xffffffff;
}

function getResponsiveColumnCount(containerWidth: number): number {
  if (containerWidth >= 1420) return 5;
  if (containerWidth >= 1060) return 4;
  if (containerWidth >= 680) return 3;
  return 2;
}

function useGalleryColumnCount(containerRef: RefObject<HTMLDivElement | null>): number {
  const [cols, setCols] = useState<number>(() =>
    typeof window !== 'undefined' ? getResponsiveColumnCount(window.innerWidth) : 4
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let rafId = 0;

    const measure = () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        const targetWidth =
          containerRef.current && containerRef.current.clientWidth > 0
            ? containerRef.current.clientWidth
            : window.innerWidth;
        const next = getResponsiveColumnCount(targetWidth);
        setCols((prev) => (prev === next ? prev : next));
      });
    };

    measure();
    window.addEventListener('resize', measure, { passive: true });

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
      ro = new ResizeObserver(measure);
      ro.observe(containerRef.current);
    }

    return () => {
      window.removeEventListener('resize', measure);
      if (ro) ro.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [containerRef]);

  return cols;
}

const MEMBER_TAG_CHIPS = artistMembers.map((member) => {
  const shortName = member.stageName.split(' ')[0].toUpperCase();
  const hashtag = member.hashtag || MEMBER_HASHTAGS[member.id] || `#${shortName}`;
  return {
    id: member.id,
    shortName,
    hashtag,
    photo: member.photo || '',
    unit: member.unit || 'DICE',
  };
});

function safeDecodeUri(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function getUploaderKey(item: GalleryItem): string {
  if (item.uploadedById) {
    return `member:${item.uploadedById}`;
  }
  const credit = (item.sourceCredit || item.uploadedByName || 'PRIZE FOR DICE Archive').trim();
  return `credit:${credit}`;
}

function getUploaderDisplayName(item: GalleryItem): string {
  return (item.uploadedByName || item.sourceCredit || 'PRIZE FOR DICE Archive').trim();
}

function itemMatchesTagOrMember(item: GalleryItem, selectedFilterId: string): boolean {
  if (selectedFilterId === 'ALL') return true;
  const tagsLower = (item.tags || []).map((t) => t.toLowerCase());
  const artistLower = (item.relatedArtist || '').toLowerCase();
  const titleLower = (item.title || '').toLowerCase();
  const captionLower = (item.caption || '').toLowerCase();

  const groupDef = GROUP_TAG_FILTERS.find((g) => g.id === selectedFilterId);
  if (groupDef) {
    return groupDef.matchTokens.some((tok) => {
      const low = tok.toLowerCase();
      return (
        tagsLower.some((t) => t === low || t.includes(low.replace('#', ''))) ||
        artistLower.includes(low.replace('#', ''))
      );
    });
  }

  const memberChip = MEMBER_TAG_CHIPS.find(
    (m) => m.id === selectedFilterId || m.hashtag.toLowerCase() === selectedFilterId.toLowerCase()
  );
  if (memberChip) {
    const hLow = memberChip.hashtag.toLowerCase();
    const sLow = memberChip.shortName.toLowerCase();
    return (
      tagsLower.some((t) => t === hLow || t.includes(sLow)) ||
      artistLower.includes(sLow) ||
      titleLower.includes(sLow) ||
      captionLower.includes(sLow)
    );
  }

  return true;
}

const GALLERY_INTEREST_STORAGE_KEY = 'pfd_gallery_interest_profile_v1';

interface GalleryInterestProfile {
  artists: Record<string, number>;
  tags: Record<string, number>;
  kinds: Record<'image' | 'video', number>;
  keywords: Record<string, number>;
  recentIds: string[];
}

const EMPTY_INTEREST_PROFILE: GalleryInterestProfile = {
  artists: {},
  tags: {},
  kinds: { image: 0, video: 0 },
  keywords: {},
  recentIds: [],
};

function readInterestProfile(): GalleryInterestProfile {
  try {
    const raw = window.localStorage.getItem(GALLERY_INTEREST_STORAGE_KEY);
    if (!raw) return EMPTY_INTEREST_PROFILE;
    const parsed = JSON.parse(raw) as Partial<GalleryInterestProfile>;
    return {
      artists: parsed.artists && typeof parsed.artists === 'object' ? parsed.artists : {},
      tags: parsed.tags && typeof parsed.tags === 'object' ? parsed.tags : {},
      kinds: {
        image: typeof parsed.kinds?.image === 'number' ? parsed.kinds.image : 0,
        video: typeof parsed.kinds?.video === 'number' ? parsed.kinds.video : 0,
      },
      keywords: parsed.keywords && typeof parsed.keywords === 'object' ? parsed.keywords : {},
      recentIds: Array.isArray(parsed.recentIds) ? parsed.recentIds.slice(0, 20) : [],
    };
  } catch {
    return EMPTY_INTEREST_PROFILE;
  }
}

function saveInterestProfile(profile: GalleryInterestProfile): void {
  try {
    window.localStorage.setItem(GALLERY_INTEREST_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}

function extractInterestKeywords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[#.,!?()[\]{}:;"'/\\|<>]+/g, ' ')
    .split(/\s+/)
    .filter((tok) => tok.length >= 2 && tok.length <= 28)
    .slice(0, 8);
}

function scoreRecommendedGalleryItems(
  activeItem: GalleryItem,
  allItems: GalleryItem[],
  profile: GalleryInterestProfile
): GalleryItem[] {
  const activeKind = resolveGalleryMediaKind(activeItem);
  const activeArtist = (activeItem.relatedArtist || '').toLowerCase();
  const activeTags = new Set((activeItem.tags || []).map((t) => t.toLowerCase()));
  const activeUploader = getUploaderKey(activeItem);
  const activeKeywords = new Set(
    extractInterestKeywords(`${activeItem.title || ''} ${activeItem.caption || ''}`)
  );

  return allItems
    .filter((candidate) => candidate.id !== activeItem.id && Boolean(candidate.image))
    .map((candidate, index) => {
      let score = 0;
      const candArtist = (candidate.relatedArtist || '').toLowerCase();
      const candKind = resolveGalleryMediaKind(candidate);
      const candTags = (candidate.tags || []).map((t) => t.toLowerCase());
      const candKeywords = extractInterestKeywords(
        `${candidate.title || ''} ${candidate.caption || ''}`
      );

      // Contextual similarity to currently open media
      if (candArtist && candArtist === activeArtist) score += 36;
      for (const t of candTags) {
        if (activeTags.has(t)) score += 24;
      }
      if (candKind === activeKind) score += 10;
      if (getUploaderKey(candidate) === activeUploader) score += 12;
      for (const kw of candKeywords) {
        if (activeKeywords.has(kw)) score += 6;
      }

      // Personal interest affinity learned from user views, filters, searches & downloads
      if (candArtist && profile.artists[candArtist]) {
        score += Math.min(28, profile.artists[candArtist] * 1.4);
      }
      for (const t of candTags) {
        if (profile.tags[t]) {
          score += Math.min(20, profile.tags[t] * 1.2);
        }
      }
      if (profile.kinds[candKind]) {
        score += Math.min(12, profile.kinds[candKind] * 0.8);
      }
      for (const kw of candKeywords) {
        if (profile.keywords[kw]) {
          score += Math.min(10, profile.keywords[kw] * 0.9);
        }
      }

      // Slight novelty boost so immediately previous item isn't pinned #1
      if (profile.recentIds[1] === candidate.id) {
        score -= 8;
      }

      return { item: candidate, score, index };
    })
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.index - b.index;
    })
    .slice(0, 15)
    .map((entry) => entry.item);
}

export function GallerySection({
  albums,
  items,
  selectedPhoto,
  onSelectPhoto,
  isFullPage = false,
  initialUploadMode = false,
  uploaderKeyFromRoute = null,
  isDark = false,
  onToggleTheme,
  onOpenFullPage,
  onNavigate,
}: GallerySectionProps) {
  const { lang, setLang, isEn } = useLanguage();
  const { memberUser, memberToken, openPortalModal, closePortalModal } = useMemberAuth();
  const { status: adminStatus, accessToken: adminAccessToken } = useAdminAuth();

  const [activeAlbumId, setActiveAlbumId] = useState<string>('alb-all');
  const [galleryViewMode, setGalleryViewMode] = useState<'home' | 'search'>('home');
  const [forYouMode, setForYouMode] = useState(false);
  const [shuffleSeed, setShuffleSeed] = useState<number>(
    () => Math.floor(Math.random() * 1_000_000) + Date.now()
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedArtistOrTag, setSelectedArtistOrTag] = useState<string>('ALL');
  const [activeUploaderKey, setActiveUploaderKey] = useState<string | null>(uploaderKeyFromRoute || null);
  const [showMyArchiveGuest, setShowMyArchiveGuest] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem('pfd_gallery_sidebar_collapsed') === '1';
    } catch {
      return false;
    }
  });
  const [visibleItemLimit, setVisibleItemLimit] = useState(40);
  const feedContainerRef = useRef<HTMLDivElement>(null);
  const masonryCols = useGalleryColumnCount(feedContainerRef);
  const loadMoreSentinelRef = useRef<HTMLDivElement>(null);

  const toggleDesktopSidebar = useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('pfd_gallery_sidebar_collapsed', next ? '1' : '0');
      } catch {
        // Ignore storage error
      }
      return next;
    });
  }, []);

  useEffect(() => {
    if (!mobileSidebarOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileSidebarOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileSidebarOpen]);

  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [pendingUploadAfterSignIn, setPendingUploadAfterSignIn] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  const [interestProfile, setInterestProfile] = useState<GalleryInterestProfile>(() =>
    readInterestProfile()
  );

  const searchInputRef = useRef<HTMLInputElement>(null);
  const lightboxScrollRef = useRef<HTMLDivElement>(null);
  const commentsPanelRef = useRef<HTMLDivElement>(null);
  const commentInputRef = useRef<HTMLTextAreaElement>(null);
  const lightboxSwipeStartX = useRef<number | null>(null);
  const lightboxSwipeStartY = useRef<number | null>(null);
  const lightboxSwipePointerId = useRef<number | null>(null);
  const lightboxSwipeTriggered = useRef(false);
  const [swipeDragOffset, setSwipeDragOffset] = useState(0);
  const [slideDirection, setSlideDirection] = useState<1 | -1>(1);

  const [likedGalleryIds, setLikedGalleryIds] = useState<Record<string, boolean>>(() =>
    cmsStore.getLikedIds('gallery')
  );
  const [shareCopiedId, setShareCopiedId] = useState<string | null>(null);
  const shareCopiedTimerRef = useRef<number | null>(null);

  const [comments, setComments] = useState<GalleryComment[]>([]);
  const [isLoadingComments, setIsLoadingComments] = useState(false);
  const [commentDraft, setCommentDraft] = useState('');
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);
  const [deletingCommentId, setDeletingCommentId] = useState<string | null>(null);

  useEffect(() => {
    setActiveUploaderKey(uploaderKeyFromRoute || null);
    if (uploaderKeyFromRoute) {
      setShowMyArchiveGuest(false);
    }
  }, [uploaderKeyFromRoute]);

  useEffect(() => {
    setVisibleItemLimit(40);
  }, [activeAlbumId, selectedArtistOrTag, searchQuery, activeUploaderKey, galleryViewMode, forYouMode]);

  useBodyScrollLock(Boolean(selectedPhoto) || (!initialUploadMode && isUploadOpen) || mobileSidebarOpen);

  // Fan upload form state (supports 1-10 images and/or 1-5 videos per post)
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadQueueRef = useRef<PendingUploadAsset[]>([]);
  const uploadSuccessTimerRef = useRef<number | null>(null);
  const focusSearchTimerRef = useRef<number | null>(null);
  const [uploadQueue, setUploadQueue] = useState<PendingUploadAsset[]>([]);
  const [uploadProgressText, setUploadProgressText] = useState<string | null>(null);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadArtist, setUploadArtist] = useState('DICE');
  const [uploadCaption, setUploadCaption] = useState('');
  const [uploadCredit, setUploadCredit] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>(['#DICE_SONRAY']);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);

  useEffect(() => {
    uploadQueueRef.current = uploadQueue;
  }, [uploadQueue]);

  useEffect(() => {
    return () => {
      if (uploadSuccessTimerRef.current !== null) {
        window.clearTimeout(uploadSuccessTimerRef.current);
      }
      if (focusSearchTimerRef.current !== null) {
        window.clearTimeout(focusSearchTimerRef.current);
      }
      if (shareCopiedTimerRef.current !== null) {
        window.clearTimeout(shareCopiedTimerRef.current);
      }
    };
  }, []);

  const queueImageCount = useMemo(
    () => uploadQueue.filter((item) => item.mediaKind === 'image').length,
    [uploadQueue]
  );
  const queueVideoCount = useMemo(
    () => uploadQueue.filter((item) => item.mediaKind === 'video').length,
    [uploadQueue]
  );

  const normalizedAlbums = useMemo(() => {
    const base =
      albums.length >= 3
        ? albums.filter((a) => a.id === 'alb-all' || a.id === 'alb-image' || a.id === 'alb-video')
        : [
            {
              id: 'alb-all',
              title: isEn ? 'All' : 'ทั้งหมด',
              slug: 'all',
              date: '2026',
              photoCount: items.length,
            },
            { id: 'alb-image', title: 'Image', slug: 'image', date: '2026', photoCount: 0 },
            { id: 'alb-video', title: 'Video', slug: 'video', date: '2026', photoCount: 0 },
          ];
    const imageCount = items.filter((i) =>
      resolveGalleryMediaAssets(i).some((m) => m.mediaKind === 'image')
    ).length;
    const videoCount = items.filter((i) =>
      resolveGalleryMediaAssets(i).some((m) => m.mediaKind === 'video')
    ).length;
    return base.map((alb) => ({
      ...alb,
      photoCount:
        alb.id === 'alb-all'
          ? items.length
          : alb.id === 'alb-video'
            ? videoCount
            : imageCount,
    }));
  }, [albums, items, isEn]);

  const uploaderProfileInfo = useMemo(() => {
    if (!activeUploaderKey) return null;
    const matching = items.filter((it) => getUploaderKey(it) === activeUploaderKey);
    const isCurrentUser = Boolean(memberUser && activeUploaderKey === `member:${memberUser.id}`);
    const displayName =
      (isCurrentUser && memberUser?.displayName) ||
      (matching[0]
        ? getUploaderDisplayName(matching[0])
        : safeDecodeUri(activeUploaderKey.replace(/^(member:|credit:)/, '')));
    const safeDisplayName = (displayName || 'PRIZE Member').trim();
    const imageCount = matching.filter((it) =>
      resolveGalleryMediaAssets(it).some((m) => m.mediaKind === 'image')
    ).length;
    const videoCount = matching.filter((it) =>
      resolveGalleryMediaAssets(it).some((m) => m.mediaKind === 'video')
    ).length;
    const avatarUrl =
      (isCurrentUser ? memberUser?.avatarUrl : undefined) ||
      matching.find((it) => Boolean(it.uploadedByAvatar))?.uploadedByAvatar;
    const isPrizeMember = Boolean(
      isCurrentUser ||
        activeUploaderKey.startsWith('member:') ||
        matching.some((it) => Boolean(it.isFanUpload || it.uploadedById || it.uploadedByName))
    );
    return {
      key: activeUploaderKey,
      displayName: safeDisplayName,
      isCurrentUser,
      isPrizeMember,
      avatarUrl,
      totalCount: matching.length,
      imageCount,
      videoCount,
      items: matching,
    };
  }, [activeUploaderKey, items, memberUser]);

  const filteredItems = useMemo(() => {
    const sourceList = activeUploaderKey ? items.filter((it) => getUploaderKey(it) === activeUploaderKey) : items;
    const q = searchQuery.trim().toLowerCase();

    const matched = sourceList.filter((item) => {
      const assets = resolveGalleryMediaAssets(item);
      if (activeAlbumId === 'alb-image' && !assets.some((m) => m.mediaKind === 'image')) return false;
      if (activeAlbumId === 'alb-video' && !assets.some((m) => m.mediaKind === 'video')) return false;

      if (selectedArtistOrTag !== 'ALL' && !itemMatchesTagOrMember(item, selectedArtistOrTag)) {
        return false;
      }

      if (q) {
        const hay = [
          item.title,
          item.caption,
          item.relatedArtist,
          item.sourceCredit,
          item.uploadedByName || '',
          ...(item.tags || []),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (activeUploaderKey || q) {
      return matched;
    }

    if (forYouMode) {
      return [...matched].sort((a, b) => {
        const scoreFor = (candidate: GalleryItem) => {
          let score = 0;
          const candArtist = (candidate.relatedArtist || '').toLowerCase();
          const candKind = resolveGalleryMediaKind(candidate);
          const candTags = (candidate.tags || []).map((t) => t.toLowerCase());
          const candKeywords = extractInterestKeywords(
            `${candidate.title || ''} ${candidate.caption || ''}`
          );
          if (candArtist && interestProfile.artists[candArtist]) {
            score += Math.min(35, interestProfile.artists[candArtist] * 1.6);
          }
          for (const t of candTags) {
            if (interestProfile.tags[t]) score += Math.min(24, interestProfile.tags[t] * 1.4);
          }
          if (interestProfile.kinds[candKind]) {
            score += Math.min(14, interestProfile.kinds[candKind] * 0.8);
          }
          for (const kw of candKeywords) {
            if (interestProfile.keywords[kw]) score += Math.min(12, interestProfile.keywords[kw]);
          }
          return score;
        };
        const diff = scoreFor(b) - scoreFor(a);
        if (Math.abs(diff) > 0.01) return diff;
        return (
          deterministicShuffleWeight(a.id, shuffleSeed) -
          deterministicShuffleWeight(b.id, shuffleSeed)
        );
      });
    }

    if (galleryViewMode === 'home') {
      return [...matched].sort(
        (a, b) =>
          deterministicShuffleWeight(a.id, shuffleSeed) -
          deterministicShuffleWeight(b.id, shuffleSeed)
      );
    }

    return matched;
  }, [
    items,
    activeUploaderKey,
    activeAlbumId,
    selectedArtistOrTag,
    searchQuery,
    forYouMode,
    interestProfile,
    galleryViewMode,
    shuffleSeed,
  ]);

  const currentIndex = selectedPhoto
    ? filteredItems.findIndex((item) => item.id === selectedPhoto.id)
    : -1;

  const visibleGalleryItems = useMemo(
    () => filteredItems.slice(0, visibleItemLimit),
    [filteredItems, visibleItemLimit]
  );

  useEffect(() => {
    const el = loadMoreSentinelRef.current;
    if (!el || visibleItemLimit >= filteredItems.length || typeof IntersectionObserver === 'undefined') {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleItemLimit((prev) => Math.min(filteredItems.length, prev + 30));
        }
      },
      { rootMargin: '320px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [visibleItemLimit, filteredItems.length]);

  const masonryColumnsData = useMemo(() => {
    const safeCols = Math.max(1, masonryCols);
    const buckets: GalleryItem[][] = Array.from({ length: safeCols }, () => []);
    visibleGalleryItems.forEach((item, idx) => {
      buckets[idx % safeCols].push(item);
    });
    return buckets;
  }, [visibleGalleryItems, masonryCols]);

  const recordInterestForItem = useCallback((item: GalleryItem, weight = 2) => {
    setInterestProfile((prev) => {
      const nextArtists = { ...prev.artists };
      const artistKey = (item.relatedArtist || '').trim().toLowerCase();
      if (artistKey) {
        nextArtists[artistKey] = Math.min(80, (nextArtists[artistKey] || 0) + weight * 1.5);
      }

      const nextTags = { ...prev.tags };
      for (const rawTag of item.tags || []) {
        const tagKey = rawTag.trim().toLowerCase();
        if (tagKey) {
          nextTags[tagKey] = Math.min(80, (nextTags[tagKey] || 0) + weight);
        }
      }

      const kind = resolveGalleryMediaKind(item);
      const nextKinds = {
        ...prev.kinds,
        [kind]: Math.min(120, (prev.kinds[kind] || 0) + weight),
      };

      const nextKeywords = { ...prev.keywords };
      for (const kw of extractInterestKeywords(`${item.title || ''} ${item.caption || ''}`)) {
        nextKeywords[kw] = Math.min(40, (nextKeywords[kw] || 0) + weight * 0.6);
      }

      const nextRecentIds = [item.id, ...prev.recentIds.filter((id) => id !== item.id)].slice(0, 20);
      const updated: GalleryInterestProfile = {
        artists: nextArtists,
        tags: nextTags,
        kinds: nextKinds,
        keywords: nextKeywords,
        recentIds: nextRecentIds,
      };
      saveInterestProfile(updated);
      return updated;
    });
  }, []);

  const recordFilterInterest = useCallback((filterId: string) => {
    if (!filterId || filterId === 'ALL') return;
    setInterestProfile((prev) => {
      const nextArtists = { ...prev.artists };
      const nextTags = { ...prev.tags };
      const memberChip = MEMBER_TAG_CHIPS.find((m) => m.id === filterId);
      if (memberChip) {
        const artistKey = memberChip.shortName.toLowerCase();
        const tagKey = memberChip.hashtag.toLowerCase();
        nextArtists[artistKey] = Math.min(80, (nextArtists[artistKey] || 0) + 2);
        nextTags[tagKey] = Math.min(80, (nextTags[tagKey] || 0) + 2);
      } else {
        const key = filterId.toLowerCase();
        nextArtists[key] = Math.min(80, (nextArtists[key] || 0) + 2);
      }
      const updated: GalleryInterestProfile = {
        ...prev,
        artists: nextArtists,
        tags: nextTags,
      };
      saveInterestProfile(updated);
      return updated;
    });
  }, []);

  // Reset lightbox slide index, drag offset, comment draft & fetch comments whenever selectedPhoto switches
  useEffect(() => {
    setActiveSlideIndex(0);
    setSwipeDragOffset(0);
    setCommentDraft('');
    setCommentError(null);
    if (!selectedPhoto) {
      setComments([]);
      return;
    }
    recordInterestForItem(selectedPhoto, 2);
    if (lightboxScrollRef.current) {
      lightboxScrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }

    const controller = new AbortController();
    setIsLoadingComments(true);
    fetch(`/api/gallery/items/${encodeURIComponent(selectedPhoto.id)}/comments`, {
      cache: 'no-store',
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { comments?: GalleryComment[] } | null) => {
        if (controller.signal.aborted) return;
        const loaded = Array.isArray(data?.comments) ? data.comments : [];
        setComments(loaded);
        if ((selectedPhoto.commentsCount ?? 0) !== loaded.length) {
          cmsStore.setGalleryCommentCount(selectedPhoto.id, loaded.length);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setComments([]);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingComments(false);
        }
      });

    return () => controller.abort();
  }, [selectedPhoto?.id, recordInterestForItem]);

  const activeMediaAssets = useMemo(
    () => (selectedPhoto ? resolveGalleryMediaAssets(selectedPhoto) : []),
    [selectedPhoto]
  );
  const safeSlideIndex =
    activeMediaAssets.length > 0
      ? Math.min(activeSlideIndex, activeMediaAssets.length - 1)
      : 0;
  const activeSlideAsset = activeMediaAssets[safeSlideIndex] ?? null;

  // Preload adjacent slides and adjacent gallery posts so switching media feels instant & fluid
  useEffect(() => {
    if (!selectedPhoto) return;
    const targetW = typeof window !== 'undefined' && window.innerWidth < 768 ? 800 : 1280;
    const urlsToPreload = new Set<string>();
    if (activeMediaAssets.length > 1) {
      const prevAsset = activeMediaAssets[(safeSlideIndex - 1 + activeMediaAssets.length) % activeMediaAssets.length];
      const nextAsset = activeMediaAssets[(safeSlideIndex + 1) % activeMediaAssets.length];
      if (prevAsset?.mediaKind === 'image') urlsToPreload.add(resolveOptimizedImageUrl(prevAsset.url, targetW));
      if (nextAsset?.mediaKind === 'image') urlsToPreload.add(resolveOptimizedImageUrl(nextAsset.url, targetW));
    }
    if (filteredItems.length > 1 && currentIndex >= 0) {
      const prevPost = filteredItems[(currentIndex - 1 + filteredItems.length) % filteredItems.length];
      const nextPost = filteredItems[(currentIndex + 1) % filteredItems.length];
      for (const candidate of [prevPost, nextPost]) {
        const firstAsset = candidate ? resolveGalleryMediaAssets(candidate)[0] : null;
        if (firstAsset?.mediaKind === 'image' && firstAsset.url) {
          urlsToPreload.add(resolveOptimizedImageUrl(firstAsset.url, targetW));
        }
      }
    }
    urlsToPreload.forEach((src) => {
      const img = new window.Image();
      img.decoding = 'async';
      img.src = src;
    });
  }, [selectedPhoto, activeMediaAssets, safeSlideIndex, filteredItems, currentIndex]);

  const recommendedItems = useMemo(() => {
    if (!selectedPhoto) return [];
    return scoreRecommendedGalleryItems(selectedPhoto, items, interestProfile);
  }, [selectedPhoto, items, interestProfile]);

  const handlePrevLightboxMedia = useCallback(() => {
    if (!selectedPhoto) return;
    setSlideDirection(-1);
    if (activeMediaAssets.length > 1 && safeSlideIndex > 0) {
      setActiveSlideIndex(safeSlideIndex - 1);
      return;
    }
    if (filteredItems.length > 1 && currentIndex >= 0) {
      const prevIdx = (currentIndex - 1 + filteredItems.length) % filteredItems.length;
      onSelectPhoto(filteredItems[prevIdx]);
      return;
    }
    if (activeMediaAssets.length > 1) {
      setActiveSlideIndex((safeSlideIndex - 1 + activeMediaAssets.length) % activeMediaAssets.length);
    }
  }, [selectedPhoto, activeMediaAssets.length, safeSlideIndex, filteredItems, currentIndex, onSelectPhoto]);

  const handleNextLightboxMedia = useCallback(() => {
    if (!selectedPhoto) return;
    setSlideDirection(1);
    if (activeMediaAssets.length > 1 && safeSlideIndex < activeMediaAssets.length - 1) {
      setActiveSlideIndex(safeSlideIndex + 1);
      return;
    }
    if (filteredItems.length > 1 && currentIndex >= 0) {
      const nextIdx = (currentIndex + 1) % filteredItems.length;
      onSelectPhoto(filteredItems[nextIdx]);
      return;
    }
    if (activeMediaAssets.length > 1) {
      setActiveSlideIndex((safeSlideIndex + 1) % activeMediaAssets.length);
    }
  }, [selectedPhoto, activeMediaAssets.length, safeSlideIndex, filteredItems, currentIndex, onSelectPhoto]);

  const handleToggleGalleryLike = useCallback((photo: GalleryItem) => {
    const nextLiked = cmsStore.toggleLikedLocal('gallery', photo.id);
    setLikedGalleryIds((prev) => ({ ...prev, [photo.id]: nextLiked }));
    void cmsStore.recordEngagement({
      scope: 'gallery',
      id: photo.id,
      action: nextLiked ? 'like' : 'unlike',
      baselineLikes: photo.likesCount ?? 0,
      baselineViews: 0,
      baselineShares: photo.sharesCount ?? 0,
      baselineComments: photo.commentsCount ?? comments.length,
    });
  }, [comments.length]);

  const handleShareGalleryPost = useCallback(
    async (photo: GalleryItem) => {
      const origin = window.location.origin;
      const shareUrl = `${origin}/gallery?item=${encodeURIComponent(photo.id)}`;
      let copied = false;

      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        try {
          await navigator.share({
            title: photo.title || 'PRIZE FOR DICE Gallery',
            text: `${photo.title || 'DICE Moment'} — PRIZE FOR DICE`,
            url: shareUrl,
          });
          copied = true;
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') {
            return;
          }
        }
      }

      if (!copied) {
        try {
          if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            await navigator.clipboard.writeText(shareUrl);
            copied = true;
          }
        } catch {
          copied = false;
        }
        if (!copied) {
          try {
            const ta = document.createElement('textarea');
            ta.value = shareUrl;
            ta.setAttribute('readonly', '');
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            copied = document.execCommand('copy');
            document.body.removeChild(ta);
          } catch {
            copied = false;
          }
        }
      }

      if (copied) {
        setShareCopiedId(photo.id);
        if (shareCopiedTimerRef.current !== null) {
          window.clearTimeout(shareCopiedTimerRef.current);
        }
        shareCopiedTimerRef.current = window.setTimeout(() => {
          shareCopiedTimerRef.current = null;
          setShareCopiedId(null);
        }, 2400);

        void cmsStore.recordEngagement({
          scope: 'gallery',
          id: photo.id,
          action: 'share',
          baselineLikes: photo.likesCount ?? 0,
          baselineViews: 0,
          baselineShares: photo.sharesCount ?? 0,
          baselineComments: photo.commentsCount ?? comments.length,
        });
      }
    },
    [comments.length]
  );

  const handleSubmitGalleryComment = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      if (!selectedPhoto || isSubmittingComment) return;
      const trimmed = commentDraft.trim();
      if (!trimmed) {
        setCommentError(isEn ? 'Please enter a comment.' : 'กรุณาพิมพ์ความคิดเห็นก่อนส่ง');
        return;
      }
      if (!memberUser) {
        setCommentError(
          isEn ? 'Please sign in as a PRIZE member to comment.' : 'กรุณาเข้าสู่ระบบพี่ไพรซ์ก่อนแสดงความคิดเห็น'
        );
        return;
      }

      setIsSubmittingComment(true);
      setCommentError(null);
      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (memberToken) {
          headers.Authorization = `Bearer ${memberToken}`;
        }
        const res = await fetch(
          `/api/gallery/items/${encodeURIComponent(selectedPhoto.id)}/comments`,
          {
            method: 'POST',
            credentials: 'include',
            headers,
            body: JSON.stringify({ text: trimmed }),
          }
        );
        const data = (await res.json().catch(() => ({}))) as {
          comment?: GalleryComment;
          commentsCount?: number;
          message?: string;
          error?: string;
        };
        if (!res.ok || !data.comment) {
          if (res.status === 401) {
            openPortalModal('signin');
          }
          throw new Error(
            data.message ||
              data.error ||
              (isEn ? 'Could not post comment.' : 'ไม่สามารถส่งความคิดเห็นได้')
          );
        }

        const nextComments = [data.comment, ...comments.filter((c) => c.id !== data.comment!.id)];
        setComments(nextComments);
        setCommentDraft('');
        cmsStore.setGalleryCommentCount(
          selectedPhoto.id,
          typeof data.commentsCount === 'number' ? data.commentsCount : nextComments.length
        );
      } catch (err) {
        setCommentError(
          err instanceof Error
            ? err.message
            : isEn
              ? 'Could not post comment.'
              : 'ไม่สามารถส่งความคิดเห็นได้'
        );
      } finally {
        setIsSubmittingComment(false);
      }
    },
    [selectedPhoto, isSubmittingComment, commentDraft, isEn, memberUser, memberToken, openPortalModal, comments]
  );

  const handleDeleteGalleryComment = useCallback(
    async (commentId: string) => {
      if (!selectedPhoto || deletingCommentId) return;
      setDeletingCommentId(commentId);
      setCommentError(null);
      try {
        const headers: Record<string, string> = {};
        if (adminStatus === 'authenticated' && adminAccessToken) {
          headers.Authorization = `Bearer ${adminAccessToken}`;
        } else if (memberToken) {
          headers.Authorization = `Bearer ${memberToken}`;
        }
        const res = await fetch(
          `/api/gallery/items/${encodeURIComponent(selectedPhoto.id)}/comments/${encodeURIComponent(commentId)}`,
          {
            method: 'DELETE',
            credentials: 'include',
            headers,
          }
        );
        const data = (await res.json().catch(() => ({}))) as {
          commentsCount?: number;
          message?: string;
          error?: string;
        };
        if (!res.ok) {
          throw new Error(
            data.message ||
              data.error ||
              (isEn ? 'Failed to delete comment.' : 'ไม่สามารถลบความคิดเห็นได้')
          );
        }
        const nextComments = comments.filter((c) => c.id !== commentId);
        setComments(nextComments);
        cmsStore.setGalleryCommentCount(
          selectedPhoto.id,
          typeof data.commentsCount === 'number' ? data.commentsCount : nextComments.length
        );
      } catch (err) {
        setCommentError(
          err instanceof Error
            ? err.message
            : isEn
              ? 'Failed to delete comment.'
              : 'ไม่สามารถลบความคิดเห็นได้'
        );
      } finally {
        setDeletingCommentId(null);
      }
    },
    [selectedPhoto, deletingCommentId, adminStatus, adminAccessToken, memberToken, isEn, comments]
  );

  useEffect(() => {
    if (!selectedPhoto) return;
    const handleKey = (e: KeyboardEvent) => {
      const targetEl = e.target as HTMLElement | null;
      const isTyping = Boolean(
        targetEl &&
          (targetEl.tagName === 'INPUT' ||
            targetEl.tagName === 'TEXTAREA' ||
            targetEl.isContentEditable)
      );
      if (e.key === 'Escape') {
        onSelectPhoto(null);
        return;
      }
      if (isTyping) return;
      if (e.key === 'ArrowRight') handleNextLightboxMedia();
      if (e.key === 'ArrowLeft') handlePrevLightboxMedia();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [selectedPhoto, onSelectPhoto, handleNextLightboxMedia, handlePrevLightboxMedia]);

  useEffect(() => {
    if (memberUser && pendingUploadAfterSignIn) {
      setPendingUploadAfterSignIn(false);
      if (initialUploadMode) {
        closePortalModal();
      } else {
        setIsUploadOpen(true);
      }
    }
  }, [memberUser, pendingUploadAfterSignIn, initialUploadMode, closePortalModal]);

  useEffect(() => {
    if (initialUploadMode) return;
    try {
      if (window.sessionStorage.getItem('pfd_gallery_upload_success') === '1') {
        window.sessionStorage.removeItem('pfd_gallery_upload_success');
        setUploadSuccess(
          isEn
            ? 'Your media passed safety checks and has been published to the PRIZE Community Gallery!'
            : 'สื่อของคุณผ่านการตรวจสอบความปลอดภัยและเผยแพร่ลงในคลังภาพ PRIZE เรียบร้อยแล้ว'
        );
        if (uploadSuccessTimerRef.current !== null) {
          window.clearTimeout(uploadSuccessTimerRef.current);
        }
        uploadSuccessTimerRef.current = window.setTimeout(() => {
          uploadSuccessTimerRef.current = null;
          setUploadSuccess(null);
        }, 5000);
      }
    } catch {
      // Ignore sessionStorage error
    }
  }, [initialUploadMode, isEn]);

  useEffect(() => {
    return () => {
      for (const item of uploadQueueRef.current) {
        URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, []);

  // Always hydrate fan community gallery directly from durable backup endpoint on mount
  useEffect(() => {
    void cmsStore.syncGalleryFromServer();
  }, []);

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) => {
      if (prev.includes(tag)) {
        return prev.length > 1 ? prev.filter((t) => t !== tag) : prev;
      }
      if (prev.length >= 8) return prev;
      return [...prev, tag];
    });
  };

  const handleSelectFiles = (fileList: FileList | null) => {
    setUploadError(null);
    if (!fileList || fileList.length === 0) return;

    const allowedImageTypes = ['image/png', 'image/jpeg', 'image/webp'];
    const allowedVideoTypes = ['video/mp4', 'video/webm'];
    const extMimeMap: Record<string, string> = {
      png: 'image/png',
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      webp: 'image/webp',
      mp4: 'video/mp4',
      webm: 'video/webm',
    };

    const resolveNormalizedMime = (f: File): string => {
      const raw = (f.type || '').trim().toLowerCase();
      if (raw === 'image/jpg') return 'image/jpeg';
      if (allowedImageTypes.includes(raw) || allowedVideoTypes.includes(raw)) return raw;
      const extMatch = f.name.toLowerCase().match(/\.([a-z0-9]{2,5})$/);
      const inferred = extMatch ? extMimeMap[extMatch[1]] : '';
      return inferred || raw;
    };

    let runningImages = uploadQueue.filter((item) => item.mediaKind === 'image').length;
    let runningVideos = uploadQueue.filter((item) => item.mediaKind === 'video').length;
    const nextAdditions: PendingUploadAsset[] = [];
    const warnings: string[] = [];

    for (const file of Array.from(fileList)) {
      const mimeType = resolveNormalizedMime(file);
      const isImage = allowedImageTypes.includes(mimeType);
      const isVideo = allowedVideoTypes.includes(mimeType);
      if (!isImage && !isVideo) {
        warnings.push(
          isEn
            ? `Unsupported file "${file.name}" (PNG, JPG, WEBP, MP4, WEBM only).`
            : `ไฟล์ "${file.name}" ไม่รองรับ (เฉพาะ PNG, JPG, WEBP, MP4, WEBM)`
        );
        continue;
      }

      if (isImage && file.size > 10 * 1024 * 1024) {
        warnings.push(
          isEn
            ? `Image "${file.name}" exceeds 10 MB.`
            : `รูปภาพ "${file.name}" มีขนาดเกิน 10 MB`
        );
        continue;
      }
      if (isVideo && file.size > 25 * 1024 * 1024) {
        warnings.push(
          isEn
            ? `Video "${file.name}" exceeds 25 MB.`
            : `วิดีโอ "${file.name}" มีขนาดเกิน 25 MB`
        );
        continue;
      }

      const duplicateInQueue = [...uploadQueue, ...nextAdditions].some(
        (q) =>
          q.file.name === file.name &&
          q.file.size === file.size &&
          q.file.lastModified === file.lastModified
      );
      if (duplicateInQueue) continue;

      if (isImage) {
        if (runningImages >= MAX_GALLERY_IMAGES) {
          warnings.push(
            isEn
              ? `Maximum ${MAX_GALLERY_IMAGES} images allowed per post.`
              : `ลงรูปภาพได้สูงสุดไม่เกิน ${MAX_GALLERY_IMAGES} รูปต่อโพสต์`
          );
          continue;
        }
        runningImages += 1;
      } else {
        if (runningVideos >= MAX_GALLERY_VIDEOS) {
          warnings.push(
            isEn
              ? `Maximum ${MAX_GALLERY_VIDEOS} videos allowed per post.`
              : `ลงวิดีโอได้สูงสุดไม่เกิน ${MAX_GALLERY_VIDEOS} คลิปต่อโพสต์`
          );
          continue;
        }
        runningVideos += 1;
      }

      nextAdditions.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        mimeType,
        previewUrl: URL.createObjectURL(file),
        mediaKind: isVideo ? 'video' : 'image',
      });
    }

    if (nextAdditions.length > 0) {
      setUploadQueue((prev) => [...prev, ...nextAdditions]);
    }
    if (warnings.length > 0) {
      setUploadError(warnings[0]);
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleRemoveQueuedAsset = (assetId: string) => {
    setUploadError(null);
    setUploadQueue((prev) => {
      const target = prev.find((item) => item.id === assetId);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((item) => item.id !== assetId);
    });
  };

  const handleMoveQueuedAsset = (assetId: string, direction: -1 | 1) => {
    setUploadQueue((prev) => {
      const idx = prev.findIndex((item) => item.id === assetId);
      if (idx < 0) return prev;
      const nextIdx = idx + direction;
      if (nextIdx < 0 || nextIdx >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, moved);
      return copy;
    });
  };

  const resetUploadForm = () => {
    setUploadQueue((prev) => {
      for (const item of prev) {
        URL.revokeObjectURL(item.previewUrl);
      }
      return [];
    });
    setUploadProgressText(null);
    setUploadTitle('');
    setUploadArtist('DICE');
    setUploadCaption('');
    setUploadCredit('');
    setSelectedTags(['#DICE_SONRAY']);
    setUploadError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleFanUploadSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setUploadError(null);

    if (!memberUser) {
      setUploadError(
        isEn
          ? 'Please sign in as a verified PRIZE member before uploading.'
          : 'กรุณาเข้าสู่ระบบยืนยันตัวตนสมาชิกพี่ไพรซ์ก่อนอัปโหลดสื่อ'
      );
      return;
    }

    if (uploadQueue.length === 0) {
      setUploadError(
        isEn
          ? 'Please select at least 1 image or video file.'
          : 'กรุณาเลือกไฟล์รูปภาพหรือวิดีโออย่างน้อย 1 รายการ'
      );
      return;
    }
    if (queueImageCount > MAX_GALLERY_IMAGES) {
      setUploadError(
        isEn
          ? `Maximum ${MAX_GALLERY_IMAGES} images allowed per post.`
          : `ลงรูปภาพได้ไม่เกิน ${MAX_GALLERY_IMAGES} รูปต่อโพสต์`
      );
      return;
    }
    if (queueVideoCount > MAX_GALLERY_VIDEOS) {
      setUploadError(
        isEn
          ? `Maximum ${MAX_GALLERY_VIDEOS} videos allowed per post.`
          : `ลงวิดีโอได้ไม่เกิน ${MAX_GALLERY_VIDEOS} คลิปต่อโพสต์`
      );
      return;
    }
    if (!uploadTitle.trim()) {
      setUploadError(
        isEn ? 'Please enter a title.' : 'กรุณากรอกชื่อรายการหรือเหตุการณ์'
      );
      return;
    }

    setIsUploading(true);
    try {
      const uploadedAssets: Array<{ url: string; mediaKind: 'image' | 'video' }> = [];
      const updatedQueue = [...uploadQueue];

      for (let i = 0; i < updatedQueue.length; i += 1) {
        const entry = updatedQueue[i];
        if (entry.uploadedUrl) {
          uploadedAssets.push({ url: entry.uploadedUrl, mediaKind: entry.mediaKind });
          continue;
        }

        setUploadProgressText(
          isEn
            ? `Verifying & uploading file ${i + 1} of ${updatedQueue.length}...`
            : `กำลังตรวจสอบและอัปโหลดไฟล์ที่ ${i + 1} / ${updatedQueue.length}...`
        );

        const uploadHeaders: Record<string, string> = {
          'Content-Type': entry.mimeType || entry.file.type || 'application/octet-stream',
          'x-file-name': encodeURIComponent(entry.file.name),
        };
        if (memberToken) {
          uploadHeaders.Authorization = `Bearer ${memberToken}`;
        }

        const uploadRes = await fetch('/api/gallery/upload', {
          method: 'POST',
          credentials: 'include',
          headers: uploadHeaders,
          body: entry.file,
        });

        const uploadJson = (await uploadRes.json().catch(() => ({}))) as {
          url?: string;
          mediaKind?: 'image' | 'video';
          message?: string;
          error?: string;
        };

        if (!uploadRes.ok || !uploadJson.url) {
          if (uploadRes.status === 401) {
            openPortalModal('signin');
          }
          throw new Error(
            uploadJson.message ||
              uploadJson.error ||
              (isEn
                ? `Failed to upload "${entry.file.name}".`
                : `อัปโหลดไฟล์ "${entry.file.name}" ไม่สำเร็จ`)
          );
        }

        const resolvedKind: 'image' | 'video' =
          uploadJson.mediaKind === 'video' || entry.mediaKind === 'video' ? 'video' : 'image';
        updatedQueue[i] = { ...entry, uploadedUrl: uploadJson.url, mediaKind: resolvedKind };
        setUploadQueue([...updatedQueue]);
        uploadedAssets.push({ url: uploadJson.url, mediaKind: resolvedKind });
      }

      setUploadProgressText(
        isEn ? 'Publishing to PRIZE Gallery...' : 'กำลังบันทึกลงคลังสื่อ PRIZE...'
      );

      const postImageCount = uploadedAssets.filter((a) => a.mediaKind === 'image').length;
      const postVideoCount = uploadedAssets.filter((a) => a.mediaKind === 'video').length;
      const detectedKind: 'image' | 'video' =
        postImageCount === 0 && postVideoCount > 0 ? 'video' : 'image';
      const targetAlbumId = detectedKind === 'video' ? 'alb-video' : 'alb-image';
      const targetAlbumTitle = detectedKind === 'video' ? 'Video' : 'Image';

      const itemHeaders: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (memberToken) {
        itemHeaders.Authorization = `Bearer ${memberToken}`;
      }

      const itemRes = await fetch('/api/gallery/items', {
        method: 'POST',
        credentials: 'include',
        headers: itemHeaders,
        body: JSON.stringify({
          albumId: targetAlbumId,
          albumTitle: targetAlbumTitle,
          mediaKind: detectedKind,
          title: uploadTitle.trim(),
          caption: uploadCaption.trim(),
          relatedArtist: uploadArtist,
          tags: selectedTags,
          image: uploadedAssets[0].url,
          mediaItems: uploadedAssets,
          sourceCredit: uploadCredit.trim() || memberUser.displayName,
        }),
      });

      const itemJson = (await itemRes.json().catch(() => ({}))) as {
        item?: GalleryItem;
        message?: string;
        error?: string;
      };

      if (!itemRes.ok || !itemJson.item) {
        if (itemRes.status === 401) {
          openPortalModal('signin');
        }
        throw new Error(itemJson.message || itemJson.error || 'ไม่สามารถบันทึกรายการได้');
      }

      cmsStore.addFanGalleryItem(itemJson.item);
      setActiveAlbumId(targetAlbumId);
      setIsUploadOpen(false);
      resetUploadForm();
      if (initialUploadMode && onNavigate) {
        try {
          window.sessionStorage.setItem('pfd_gallery_upload_success', '1');
        } catch {
          // Ignore
        }
        onNavigate('/gallery');
        return;
      }
      setUploadSuccess(
        isEn
          ? 'Your media passed safety checks and has been published to the PRIZE Community Gallery!'
          : 'สื่อของคุณผ่านการตรวจสอบความปลอดภัยและเผยแพร่ลงในคลังภาพ PRIZE เรียบร้อยแล้ว'
      );
      if (uploadSuccessTimerRef.current !== null) {
        window.clearTimeout(uploadSuccessTimerRef.current);
      }
      uploadSuccessTimerRef.current = window.setTimeout(() => {
        uploadSuccessTimerRef.current = null;
        setUploadSuccess(null);
      }, 5000);
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Upload failed. Please try again.'
            : 'อัปโหลดไม่สำเร็จ กรุณาลองใหม่อีกครั้ง'
      );
    } finally {
      setIsUploading(false);
      setUploadProgressText(null);
    }
  };

  const openUploadExperience = () => {
    setUploadError(null);
    setShowMyArchiveGuest(false);
    setMobileSidebarOpen(false);
    if (onNavigate) {
      onNavigate('/gallery/upload');
      return;
    }
    setIsUploadOpen(true);
  };

  const openUploaderProfile = (itemOrKey: GalleryItem | string) => {
    const key = typeof itemOrKey === 'string' ? itemOrKey : getUploaderKey(itemOrKey);
    onSelectPhoto(null);
    setShowMyArchiveGuest(false);
    setMobileSidebarOpen(false);
    setActiveUploaderKey(key);
    if (onNavigate) {
      onNavigate(`/gallery/uploader/${encodeURIComponent(key)}`);
    }
  };

  const goToLoginWithReturn = (modePath: '/login' | '/signup' | '/forgot-password', returnTo: string) => {
    try {
      window.sessionStorage.setItem('pfd_login_return', returnTo);
    } catch {
      // Ignore storage error
    }
    setMobileSidebarOpen(false);
    if (onNavigate) {
      onNavigate(modePath);
      return;
    }
    openPortalModal(modePath === '/signup' ? 'signup' : modePath === '/forgot-password' ? 'forgot' : 'signin');
  };

  const handleGoHomeInGallery = () => {
    setActiveUploaderKey(null);
    setShowMyArchiveGuest(false);
    setGalleryViewMode('home');
    setSearchQuery('');
    setSelectedArtistOrTag('ALL');
    setActiveAlbumId('alb-all');
    setShuffleSeed((prev) => prev + Math.floor(Math.random() * 997) + 1);
    setMobileSidebarOpen(false);
    if (isFullPage && onNavigate) {
      onNavigate('/gallery');
    }
  };

  const handleOpenGallerySearch = () => {
    setActiveUploaderKey(null);
    setShowMyArchiveGuest(false);
    setGalleryViewMode('search');
    setMobileSidebarOpen(false);
    if (initialUploadMode && onNavigate) {
      onNavigate('/gallery');
    }
    if (focusSearchTimerRef.current !== null) {
      window.clearTimeout(focusSearchTimerRef.current);
    }
    focusSearchTimerRef.current = window.setTimeout(() => {
      focusSearchTimerRef.current = null;
      searchInputRef.current?.focus();
    }, 80);
  };

  const handleSaveMediaToDevice = async (photo: GalleryItem, overrideUrl?: string, overrideKind?: 'image' | 'video') => {
    const targetUrl = overrideUrl || photo.image;
    if (!targetUrl || isDownloading) return;
    setIsDownloading(true);
    recordInterestForItem(photo, 4);
    const kind = overrideKind || resolveGalleryMediaKind(photo);
    const fallbackExt = kind === 'video' ? 'mp4' : 'jpg';
    const rawExtMatch = targetUrl.split('?')[0].match(/\.([a-z0-9]{2,5})$/i);
    const ext = rawExtMatch ? rawExtMatch[1].toLowerCase() : fallbackExt;
    const safeTitle = (photo.title || 'dice-gallery')
      .replace(/[^\w\u0E00-\u0E7F-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 48);
    const filename = `${safeTitle || 'prize-for-dice'}.${ext}`;

    const resolvedImageUrl = resolveAppAssetUrl(targetUrl);
    try {
      const response = await fetch(resolvedImageUrl);
      if (!response.ok) throw new Error('Fetch failed');
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = filename;
      link.rel = 'noopener';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 30_000);
    } catch {
      const link = document.createElement('a');
      link.href = resolvedImageUrl;
      link.download = filename;
      link.rel = 'noopener';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setIsDownloading(false);
    }
  };

  const openMemberDashboard = () => {
    setMobileSidebarOpen(false);
    if (onNavigate) {
      onNavigate('/dashboard');
      return;
    }
    openPortalModal('dashboard');
  };

  // Shared Separated Hashtag Selector UI (Group/Official vs Individual Member Portraits)
  const renderHashtagSelector = () => (
    <div className="space-y-3">
      <label className="inline-flex items-center gap-1 font-semibold text-[#22212A] dark:text-[#F4F3F8]">
        <Hash className="w-3.5 h-3.5 text-[#6D4AFF]" />
        <span>
          {isEn
            ? 'Select Group & Individual Member Tags (up to 8)'
            : 'เลือกแท็กวง / ยูนิต และแท็กศิลปินแต่ละคน (สูงสุด 8 แท็ก)'}
        </span>
      </label>

      <div className="rounded-xl bg-[#F7F7FA] dark:bg-[#1A162B] border border-[#E6E3EF] dark:border-[#282438] p-3 space-y-3">
        {/* Group & Official Tags */}
        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold text-[#6D4AFF] dark:text-[#B9A7FF]">
            {isEn ? 'Group & Official Units (DICE / DICERED / DICEBLUE)' : 'แท็กวง & ยูนิต (DICE / DICERED / DICEBLUE)'}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {OFFICIAL_DICE_TAGS.map((tag) => {
              const active = selectedTags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleTag(tag)}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#6D4AFF]/90 text-white shadow-xs'
                      : 'bg-[#F4F0FF]/80 dark:bg-[#231C3E]/75 text-[#4930A8] dark:text-[#D5C9FF] border border-[#DFD6FF]/80 dark:border-[#392E63] hover:bg-[#EAE3FF] dark:hover:bg-[#2E2552]'
                  }`}
                >
                  {active && <Check className="w-3 h-3" />}
                  <span>{tag}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Individual Member Tags with Circular Portraits */}
        <div className="space-y-1.5 pt-2 border-t border-[#E6E3EF] dark:border-[#282438]">
          <p className="text-[11px] font-semibold text-[#6D4AFF] dark:text-[#B9A7FF]">
            {isEn ? 'Individual Members (Select Artist Tags)' : 'แท็กศิลปินแต่ละคน (เลือกเมมเบอร์)'}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {MEMBER_TAG_CHIPS.map((member) => {
              const active = selectedTags.includes(member.hashtag);
              return (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => toggleTag(member.hashtag)}
                  className={`inline-flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#6D4AFF] text-white'
                      : 'bg-white dark:bg-[#15131E] text-[#454156] dark:text-[#C5C1D6] border border-[#E6E3EF] dark:border-[#282438] hover:border-[#6D4AFF]'
                  }`}
                >
                  {member.photo ? (
                    <img
                      src={resolveOptimizedImageUrl(member.photo, 160)}
                      alt={member.shortName}
                      loading="lazy"
                      decoding="async"
                      className="w-5 h-5 rounded-full object-cover object-top shrink-0"
                    />
                  ) : (
                    <span className="w-5 h-5 rounded-full bg-[#6D4AFF]/20 text-[9px] font-bold inline-flex items-center justify-center shrink-0">
                      {member.shortName.charAt(0)}
                    </span>
                  )}
                  <span>{member.hashtag}</span>
                  {active && <Check className="w-3 h-3 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );

  // Moderation & verification notice banner shown on upload form & active upload
  const renderModerationNotice = () => (
    <div className="rounded-xl border border-amber-300/80 dark:border-amber-700/60 bg-amber-50/85 dark:bg-amber-950/35 px-3.5 py-2.5 flex items-start gap-2.5 text-[11px] text-amber-900 dark:text-amber-200">
      <ShieldCheck className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
      <div className="space-y-0.5 leading-relaxed">
        <p className="font-bold">
          {isEn
            ? 'This may take a moment — our system is verifying your media.'
            : 'อาจใช้เวลาสักครู่ ระบบกำลังตรวจสอบสื่อของคุณ'}
        </p>
        <p className="opacity-90">
          {isEn
            ? `Upload up to ${MAX_GALLERY_IMAGES} images and ${MAX_GALLERY_VIDEOS} videos per post. Files are automatically screened against spam, duplicates, and inappropriate content.`
            : `ลงรูปภาพได้สูงสุด ${MAX_GALLERY_IMAGES} รูป และวิดีโอได้สูงสุด ${MAX_GALLERY_VIDEOS} คลิปต่อโพสต์ พร้อมคัดกรองสแปม ไฟล์ซ้ำ และความเหมาะสมอัตโนมัติ`}
        </p>
      </div>
    </div>
  );

  // Reusable multi-file selector & thumbnail grid (used by both /gallery/upload & upload modal)
  const renderMultiMediaPicker = (compact = false) => {
    const canAddMore = queueImageCount < MAX_GALLERY_IMAGES || queueVideoCount < MAX_GALLERY_VIDEOS;
    return (
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="font-semibold text-[#22212A] dark:text-[#F4F3F8]">
            {isEn
              ? `Select Images (up to ${MAX_GALLERY_IMAGES}, ≤10MB) / Videos (up to ${MAX_GALLERY_VIDEOS}, ≤25MB) *`
              : `เลือกไฟล์รูปภาพ (ไม่เกิน ${MAX_GALLERY_IMAGES} รูป, ≤10MB) / วิดีโอ (ไม่เกิน ${MAX_GALLERY_VIDEOS} คลิป, ≤25MB) *`}
          </label>
          <div className="flex items-center gap-2 text-[11px] font-semibold tabular-nums">
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border ${
                queueImageCount >= MAX_GALLERY_IMAGES
                  ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300'
                  : 'bg-[#F4F0FF] dark:bg-[#211A38] border-[#DFD6FF] dark:border-[#392E63] text-[#4930A8] dark:text-[#D5C9FF]'
              }`}
            >
              <ImageIcon className="w-3 h-3" />
              <span>
                {queueImageCount}/{MAX_GALLERY_IMAGES}
              </span>
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border ${
                queueVideoCount >= MAX_GALLERY_VIDEOS
                  ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300'
                  : 'bg-[#F4F0FF] dark:bg-[#211A38] border-[#DFD6FF] dark:border-[#392E63] text-[#4930A8] dark:text-[#D5C9FF]'
              }`}
            >
              <Film className="w-3 h-3" />
              <span>
                {queueVideoCount}/{MAX_GALLERY_VIDEOS}
              </span>
            </span>
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/png,image/jpeg,image/webp,video/mp4,video/webm"
          onChange={(e) => handleSelectFiles(e.target.files)}
          className="hidden"
        />

        {uploadQueue.length === 0 ? (
          <button
            type="button"
            disabled={isUploading}
            onClick={() => fileInputRef.current?.click()}
            className={`w-full ${compact ? 'py-7' : 'py-10'} px-4 rounded-2xl border-2 border-dashed border-[#D6D1E6] dark:border-[#302B45] hover:border-[#6D4AFF] bg-[#F8F5FF]/60 dark:bg-[#1A162B]/60 flex flex-col items-center justify-center gap-2 text-[#777584] dark:text-[#A19DB2] transition-colors cursor-pointer`}
          >
            <Upload className={`${compact ? 'w-6 h-6' : 'w-7 h-7'} text-[#6D4AFF]`} />
            <span className="font-semibold text-sm text-[#22212A] dark:text-[#F4F3F8]">
              {isEn
                ? 'Click to select multiple images or videos'
                : 'กดเพื่อเลือกรูปภาพหรือวิดีโอ (เลือกพร้อมกันได้หลายไฟล์)'}
            </span>
            <span className="text-[11px] opacity-80">
              {isEn
                ? `PNG / JPG / WEBP (max ${MAX_GALLERY_IMAGES}) · MP4 / WEBM (max ${MAX_GALLERY_VIDEOS})`
                : `PNG / JPG / WEBP สูงสุด ${MAX_GALLERY_IMAGES} รูป · MP4 / WEBM สูงสุด ${MAX_GALLERY_VIDEOS} คลิป`}
            </span>
          </button>
        ) : (
          <div className="space-y-2.5">
            <div
              className={`grid gap-2.5 ${
                compact
                  ? 'grid-cols-2 sm:grid-cols-3'
                  : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4'
              }`}
            >
              {uploadQueue.map((item, idx) => (
                <div
                  key={item.id}
                  className="group relative aspect-square rounded-xl overflow-hidden border border-[#DFD6FF] dark:border-[#342B59] bg-[#0D0C12]"
                >
                  {item.mediaKind === 'video' ? (
                    <video
                      src={item.previewUrl}
                      muted
                      playsInline
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <img
                      src={item.previewUrl}
                      alt={item.file.name}
                      className="w-full h-full object-cover"
                    />
                  )}
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/35" />

                  <span className="absolute top-1.5 left-1.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-black/75 text-white text-[10px] font-semibold">
                    {item.mediaKind === 'video' ? (
                      <Film className="w-2.5 h-2.5 text-sky-300" />
                    ) : (
                      <ImageIcon className="w-2.5 h-2.5 text-amber-300" />
                    )}
                    <span>{idx === 0 ? (isEn ? 'Cover' : 'หน้าปก') : `#${idx + 1}`}</span>
                  </span>

                  {!isUploading && (
                    <button
                      type="button"
                      onClick={() => handleRemoveQueuedAsset(item.id)}
                      aria-label={isEn ? 'Remove file' : 'ลบไฟล์'}
                      className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/75 hover:bg-rose-600 text-white inline-flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}

                  <div className="absolute inset-x-1.5 bottom-1.5 flex items-center justify-between gap-1">
                    {!isUploading && uploadQueue.length > 1 ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveQueuedAsset(item.id, -1)}
                          aria-label={isEn ? 'Move left' : 'เลื่อนซ้าย'}
                          className="w-5 h-5 rounded bg-black/75 hover:bg-[#6D4AFF] disabled:opacity-35 text-white inline-flex items-center justify-center cursor-pointer"
                        >
                          <ChevronLeft className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === uploadQueue.length - 1}
                          onClick={() => handleMoveQueuedAsset(item.id, 1)}
                          aria-label={isEn ? 'Move right' : 'เลื่อนขวา'}
                          className="w-5 h-5 rounded bg-black/75 hover:bg-[#6D4AFF] disabled:opacity-35 text-white inline-flex items-center justify-center cursor-pointer"
                        >
                          <ChevronRight className="w-3 h-3" />
                        </button>
                      </div>
                    ) : (
                      <span />
                    )}
                    {item.uploadedUrl && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-600/90 text-white text-[9px] font-bold">
                        <Check className="w-2.5 h-2.5" />
                      </span>
                    )}
                  </div>
                </div>
              ))}

              {canAddMore && !isUploading && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="aspect-square rounded-xl border-2 border-dashed border-[#D6D1E6] dark:border-[#342B59] hover:border-[#6D4AFF] bg-[#F8F5FF]/70 dark:bg-[#1A162B]/70 flex flex-col items-center justify-center gap-1 text-[#4930A8] dark:text-[#D5C9FF] transition-colors cursor-pointer p-2 text-center"
                >
                  <Plus className="w-5 h-5 text-[#6D4AFF]" />
                  <span className="text-[11px] font-semibold leading-tight">
                    {isEn ? 'Add More' : 'เพิ่มไฟล์'}
                  </span>
                </button>
              )}
            </div>

            {!isUploading && (
              <div className="flex items-center justify-between text-[11px] text-[#777584] dark:text-[#A19DB2]">
                <span>
                  {isEn
                    ? `Selected ${uploadQueue.length} item(s) · First item is the cover`
                    : `เลือกแล้ว ${uploadQueue.length} รายการ · รายการแรกจะเป็นภาพหน้าปก`}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setUploadQueue((prev) => {
                      for (const it of prev) URL.revokeObjectURL(it.previewUrl);
                      return [];
                    });
                    setUploadError(null);
                  }}
                  className="font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                >
                  {isEn ? 'Clear All' : 'ล้างทั้งหมด'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  // Standalone Upload Page Content (reused cleanly inside standalone sidebar shell)
  const renderUploadScreenContent = () => (
    <div className="max-w-3xl mx-auto py-4 sm:py-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onNavigate?.('/gallery')}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#EFEAFF]/75 dark:bg-[#261E42]/75 backdrop-blur-md border border-[#DFD6FF]/75 dark:border-[#3A2F63] text-xs font-semibold text-[#4930A8] dark:text-[#D5C9FF] hover:bg-[#E5DCFF] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{isEn ? 'Back to DICE Gallery' : 'กลับสู่คลังสื่อ DICE'}</span>
        </button>

        {memberUser && (
          <button
            type="button"
            onClick={openMemberDashboard}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#DFD6FF]/80 dark:border-[#392E63] bg-[#EFEAFF]/80 dark:bg-[#261E42]/80 backdrop-blur-md text-xs font-semibold text-[#4930A8] dark:text-[#D5C9FF] hover:border-[#6D4AFF] cursor-pointer"
          >
            <LayoutDashboard className="w-3.5 h-3.5" />
            <span>{isEn ? 'My Dashboard' : 'แดชบอร์ดของฉัน'}</span>
          </button>
        )}
      </div>

      <div className="rounded-3xl bg-white/78 dark:bg-[#15131E]/78 backdrop-blur-xl border border-white/70 dark:border-[#2D2744]/80 shadow-[0_24px_60px_-28px_rgba(109,74,255,0.22)] overflow-hidden">
        <div className="px-6 py-5 border-b border-[#E6E3EF]/70 dark:border-[#282438]/80 space-y-1">
          <p className="inline-flex items-center gap-2 text-xs font-semibold tracking-wider text-[#6D4AFF] dark:text-[#B9A7FF]">
            <Camera className="w-4 h-4" />
            <span>PRIZE COMMUNITY GALLERY UPLOAD</span>
          </p>
          <h1 className="text-xl sm:text-2xl font-bold text-[#22212A] dark:text-[#F4F3F8]">
            {!memberUser
              ? isEn
                ? 'Verify PRIZE Account to Upload Media'
                : 'ยืนยันตัวตน พี่ไพรซ์ ก่อนเพิ่มสื่อเข้าคลัง'
              : isEn
                ? 'Share DICE Image or Video'
                : 'แบ่งปันรูปภาพและวิดีโอ DICE'}
          </h1>
        </div>

        {!memberUser ? (
          <div className="p-6 sm:p-8 space-y-5 text-xs">
            <div className="rounded-2xl border border-[#DFD6FF]/80 dark:border-[#392E63] bg-[#F4F0FF]/80 dark:bg-[#1E1736]/80 p-5 flex items-start gap-3.5 text-[#4930A8] dark:text-[#D5C9FF]">
              <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5 text-[#6D4AFF]" />
              <div className="space-y-1.5 leading-relaxed">
                <p className="font-bold text-sm">
                  {isEn
                    ? 'PRIZE Account Verification & Safety Screening'
                    : 'ระบบยืนยันตัวตนสมาชิก พี่ไพรซ์ & ตรวจคัดกรองความปลอดภัย'}
                </p>
                <p className="text-xs opacity-90">
                  {isEn
                    ? 'Sign in with Email, Google, or X before sharing photos or videos. Automated screening blocks spam, duplicate files, and explicit content.'
                    : 'กรุณาเข้าสู่ระบบหรือสมัครสมาชิกบัญชี พี่ไพรซ์ (รองรับอีเมล, Google และ X) ก่อนอัปโหลดรูปภาพหรือวิดีโอ ระบบจะคัดกรองสแปม ไฟล์ซ้ำ และภาพอนาจารอัตโนมัติ'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => goToLoginWithReturn('/login', '/gallery/upload')}
                className="inline-flex items-center justify-center gap-2 py-3 px-5 rounded-full bg-[#6D4AFF] hover:bg-[#5B35F0] text-white font-semibold shadow-[0_12px_26px_-10px_rgba(109,74,255,0.65)] transition-colors cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>{isEn ? 'Sign In (Email / Google / X)' : 'เข้าสู่ระบบ (Email / Google / X)'}</span>
              </button>

              <button
                type="button"
                onClick={() => goToLoginWithReturn('/signup', '/gallery/upload')}
                className="inline-flex items-center justify-center gap-2 py-3 px-5 rounded-full border border-[#DFD6FF]/80 dark:border-[#392E63] bg-[#EFEAFF]/78 dark:bg-[#261E42]/78 hover:bg-[#E4DBFF] dark:hover:bg-[#312755] text-[#4930A8] dark:text-[#EFEAFF] font-semibold transition-colors cursor-pointer"
              >
                <UserPlus className="w-4 h-4 text-[#6D4AFF] dark:text-[#C5B6FF]" />
                <span>{isEn ? 'Create PRIZE Account' : 'สมัครสมาชิกพี่ไพรซ์ใหม่'}</span>
              </button>
            </div>

            <div className="flex items-center justify-end pt-2 border-t border-[#ECE9F4]/70 dark:border-[#262236]">
              <button
                type="button"
                onClick={() => onNavigate?.('/gallery')}
                className="px-4 py-2 rounded-full bg-[#EFEAFF]/75 dark:bg-[#241D3D]/75 border border-[#DFD6FF]/75 dark:border-[#382D60] text-[#4930A8] dark:text-[#D5C9FF] font-semibold cursor-pointer"
              >
                {isEn ? 'Back to Gallery' : 'กลับคลังสื่อ'}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleFanUploadSubmit} className="p-6 sm:p-8 space-y-5 text-xs">
            <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/30 px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0 text-emerald-800 dark:text-emerald-200">
                <UserCheck className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <div className="min-w-0">
                  <p className="font-bold flex items-center gap-1 min-w-0">
                    <span className="truncate">{memberUser.displayName}</span>
                    <PrizeVerifiedBadge size="xs" />
                  </p>
                  <p className="text-[11px] opacity-80 truncate">{memberUser.email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={openMemberDashboard}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-emerald-300 dark:border-emerald-700 text-[11px] font-semibold text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 cursor-pointer shrink-0"
              >
                <span>{isEn ? 'Manage My Posts' : 'จัดการโพสต์ / บัญชี'}</span>
              </button>
            </div>

            {renderModerationNotice()}

            {renderMultiMediaPicker(false)}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold text-[#22212A] dark:text-[#F4F3F8] mb-1.5">
                  {isEn ? 'Title / Moment *' : 'ชื่อภาพ / เหตุการณ์ *'}
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                  placeholder={
                    isEn ? 'e.g. DICE Soundcheck Moment' : 'เช่น บรรยากาศงาน DICE Event'
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7FA] dark:bg-[#1E1933] border border-[#E6E3EF] dark:border-[#282438] text-[#22212A] dark:text-[#F4F3F8] focus:outline-none focus:border-[#6D4AFF]"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#22212A] dark:text-[#F4F3F8] mb-1.5">
                  {isEn ? 'Member / Group' : 'ศิลปิน / เมมเบอร์'}
                </label>
                <select
                  value={uploadArtist}
                  onChange={(e) => setUploadArtist(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7FA] dark:bg-[#1E1933] border border-[#E6E3EF] dark:border-[#282438] text-[#22212A] dark:text-[#F4F3F8] focus:outline-none focus:border-[#6D4AFF]"
                >
                  {ARTIST_OPTIONS.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-[#22212A] dark:text-[#F4F3F8] mb-1.5">
                {isEn ? 'Credit / Your Handle' : 'เครดิตผู้ถ่าย / ชื่อของคุณ'}
              </label>
              <input
                type="text"
                maxLength={80}
                value={uploadCredit}
                onChange={(e) => setUploadCredit(e.target.value)}
                placeholder={memberUser.displayName}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7FA] dark:bg-[#1E1933] border border-[#E6E3EF] dark:border-[#282438] text-[#22212A] dark:text-[#F4F3F8] focus:outline-none focus:border-[#6D4AFF]"
              />
            </div>

            {renderHashtagSelector()}

            <div>
              <label className="block font-semibold text-[#22212A] dark:text-[#F4F3F8] mb-1.5">
                {isEn ? 'Caption / Story' : 'คำบรรยายเพิ่มเติม'}
              </label>
              <textarea
                rows={3}
                maxLength={280}
                value={uploadCaption}
                onChange={(e) => setUploadCaption(e.target.value)}
                placeholder={
                  isEn
                    ? 'Share a short memory about this moment...'
                    : 'เล่าความประทับใจสั้น ๆ เกี่ยวกับภาพหรือวิดีโอนี้...'
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7FA] dark:bg-[#1E1933] border border-[#E6E3EF] dark:border-[#282438] text-[#22212A] dark:text-[#F4F3F8] focus:outline-none focus:border-[#6D4AFF]"
              />
            </div>

            {isUploading && (
              <div className="rounded-xl border border-[#6D4AFF]/40 bg-[#F4F1FF] dark:bg-[#221B3D] px-4 py-3 flex items-center gap-2.5 text-[#4930A8] dark:text-[#D5C9FF] font-semibold">
                <Loader2 className="w-4 h-4 animate-spin shrink-0 text-[#6D4AFF]" />
                <span>
                  {uploadProgressText ||
                    (isEn
                      ? 'This may take a moment — our system is verifying your media...'
                      : 'อาจใช้เวลาสักครู่ ระบบกำลังตรวจสอบสื่อของคุณ...')}
                </span>
              </div>
            )}

            {uploadError && (
              <p className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-3.5 py-2.5 text-rose-600 dark:text-rose-300 font-medium">
                {uploadError}
              </p>
            )}

            <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-[#EFEBF7]/80 dark:border-[#242034]">
              <button
                type="button"
                disabled={isUploading}
                onClick={() => onNavigate?.('/gallery')}
                className="px-5 py-2.5 rounded-full bg-[#EFEAFF]/75 dark:bg-[#261E42]/75 border border-[#DFD6FF]/80 dark:border-[#392E63] text-[#4930A8] dark:text-[#D5C9FF] font-semibold cursor-pointer"
              >
                {isEn ? 'Cancel' : 'ยกเลิก'}
              </button>
              <button
                type="submit"
                disabled={isUploading || uploadQueue.length === 0}
                className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-full bg-[#6D4AFF]/90 hover:bg-[#5B35F0] disabled:opacity-60 text-white font-semibold shadow-[0_12px_26px_-10px_rgba(109,74,255,0.6)] cursor-pointer"
              >
                {isUploading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{uploadProgressText || (isEn ? 'Verifying media...' : 'กำลังตรวจสอบสื่อ...')}</span>
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4" />
                    <span>
                      {isEn
                        ? uploadQueue.length > 1
                          ? `Publish ${uploadQueue.length} Items`
                          : 'Publish Media'
                        : uploadQueue.length > 1
                          ? `เผยแพร่ ${uploadQueue.length} รายการ`
                          : 'เผยแพร่ลงคลังสื่อ'}
                    </span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );

  // Frameless Pinterest-style Masonry Grid (pure rounded media + uploader name only, no card borders/frames)
  const renderMasonryGrid = () => {
    if (filteredItems.length === 0) {
      const isLibraryEmpty = items.length === 0;
      return (
        <div className="rounded-3xl border border-dashed border-[#DFD6FF]/80 dark:border-[#342A5B] bg-white/92 dark:bg-[#15131E]/92 p-12 text-center space-y-3">
          <Camera className="w-8 h-8 mx-auto text-[#6D4AFF]" />
          <p className="text-sm font-semibold text-[#22212A] dark:text-[#F4F3F8]">
            {isLibraryEmpty
              ? isEn
                ? 'Gallery is ready for your first DICE moment'
                : 'คลังภาพและวิดีโอยังว่างอยู่'
              : isEn
                ? 'No matching images or videos yet'
                : 'ยังไม่มีสื่อที่ตรงกับตัวกรองในขณะนี้'}
          </p>
          <p className="text-xs text-[#777584] dark:text-[#A19DB2]">
            {isLibraryEmpty
              ? isEn
                ? 'Sign in with a PRIZE member account to upload and share your favorite DICE photos & videos anytime.'
                : 'สามารถเข้าสู่ระบบด้วยบัญชี PRIZE เพื่อเพิ่มรูปภาพหรือวิดีโอของน้อง ๆ DICE แบ่งปันให้พี่ไพรซ์ด้วยกันได้ตลอดเวลา'
              : isEn
                ? 'Try another member tag, reset your filter, or upload your own DICE moment!'
                : 'ลองสลับแท็กเมมเบอร์ รีเซ็ตตัวกรอง หรืออัปโหลดภาพและวิดีโอของ DICE เพิ่มเติมได้เลย'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {(searchQuery || selectedArtistOrTag !== 'ALL' || activeAlbumId !== 'alb-all') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedArtistOrTag('ALL');
                  setActiveAlbumId('alb-all');
                }}
                className="px-4 py-2 rounded-full border border-[#DFD6FF]/80 dark:border-[#382D60] bg-[#EFEAFF]/75 dark:bg-[#261E42]/75 text-xs font-semibold text-[#4930A8] dark:text-[#D5C9FF] hover:bg-[#E4DBFF] cursor-pointer"
              >
                {isEn ? 'Reset Filters' : 'ล้างตัวกรอง'}
              </button>
            )}
            <button
              type="button"
              onClick={openUploadExperience}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#6D4AFF]/90 hover:bg-[#5B35F0] text-white text-xs font-semibold shadow-sm cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{isEn ? 'Upload Image / Video' : 'เพิ่มรูปภาพ / วิดีโอ'}</span>
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-6">
        <div className="flex items-start gap-3 sm:gap-4">
          {masonryColumnsData.map((colItems, colIdx) => (
            <div key={`gal-col-${colIdx}`} className="flex-1 min-w-0 flex flex-col gap-4 sm:gap-5">
              {colItems.map((photo, itemIdx) => {
                const assets = resolveGalleryMediaAssets(photo);
                const kind = assets[0]?.mediaKind ?? resolveGalleryMediaKind(photo);
                const coverSrc = assets[0]?.url || photo.image;
                const uploaderName = getUploaderDisplayName(photo);
                const isTopPriority = itemIdx < 2;

                return (
                  <figure key={photo.id} className="pfd-cv-card group flex flex-col gap-1.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => onSelectPhoto(photo)}
                      aria-label={photo.title || uploaderName}
                      className="relative w-full rounded-2xl overflow-hidden bg-[#EAE6F8] dark:bg-[#191529] cursor-pointer block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D4AFF]"
                    >
                      {coverSrc ? (
                        <SmartMedia
                          src={coverSrc}
                          alt={photo.title || uploaderName}
                          optWidth={480}
                          sizes="(max-width: 640px) 48vw, (max-width: 1024px) 32vw, 24vw"
                          loading={isTopPriority ? 'eager' : 'lazy'}
                          fetchPriority={isTopPriority ? 'high' : 'auto'}
                          autoPlayVideo={false}
                          className={`w-full block transition-[filter] duration-200 group-hover:brightness-[0.94] ${
                            kind === 'video' ? 'aspect-[3/4] object-cover' : 'h-auto object-cover'
                          }`}
                        />
                      ) : (
                        <div className="aspect-[3/4] w-full flex items-center justify-center text-[#777584] dark:text-[#A19DB2]">
                          <ImageIcon className="w-6 h-6" />
                        </div>
                      )}

                      {(kind === 'video' || assets.length > 1) && (
                        <div className="pointer-events-none absolute top-2.5 right-2.5 flex items-center gap-1">
                          {kind === 'video' && (
                            <span className="w-7 h-7 rounded-full bg-black/55 text-white inline-flex items-center justify-center">
                              <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                            </span>
                          )}
                          {assets.length > 1 && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/55 text-white text-[10px] font-semibold tabular-nums">
                              <Layers className="w-2.5 h-2.5" />
                              <span>{assets.length}</span>
                            </span>
                          )}
                        </div>
                      )}
                    </button>

                    <figcaption className="px-1 min-w-0">
                      <button
                        type="button"
                        onClick={() => openUploaderProfile(photo)}
                        title={
                          isEn
                            ? `View uploads by ${uploaderName}`
                            : `ดูคลังรูปภาพของ ${uploaderName}`
                        }
                        className="max-w-full inline-flex items-center gap-1 text-left text-xs font-medium text-[#545066] dark:text-[#B9B4CC] hover:text-[#6D4AFF] dark:hover:text-[#D5C9FF] cursor-pointer transition-colors"
                      >
                        <span className="truncate">{uploaderName}</span>
                        {Boolean(photo.uploadedById || photo.isFanUpload || photo.uploadedByName) && (
                          <PrizeVerifiedBadge size="xs" />
                        )}
                      </button>
                    </figcaption>
                  </figure>
                );
              })}
            </div>
          ))}
        </div>

        {visibleItemLimit < filteredItems.length && (
          <div ref={loadMoreSentinelRef} className="py-4 flex justify-center">
            <button
              type="button"
              onClick={() =>
                setVisibleItemLimit((prev) => Math.min(filteredItems.length, prev + 30))
              }
              className="px-5 py-2 rounded-full border border-[#DFD6FF] dark:border-[#392E63] bg-[#EFEAFF]/70 dark:bg-[#231C3E]/70 text-xs font-semibold text-[#4930A8] dark:text-[#D5C9FF] hover:bg-[#E4DBFF] cursor-pointer"
            >
              {isEn ? 'Load more' : 'แสดงเพิ่มเติม'}
            </button>
          </div>
        )}
      </div>
    );
  };

  // Lightbox + Upload Fallback Modal (shared across standalone & embedded modes)
  const renderModals = () => (
    <>
      {isUploadOpen && (
        <ModalPortal isLocked={isUploadOpen}>
          <div
            className="fixed inset-0 z-[120] bg-[#0D0C12]/70 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => !isUploading && setIsUploadOpen(false)}
            role="dialog"
            aria-modal="true"
            aria-label={isEn ? 'Community Media Upload' : 'อัปโหลดสื่อเข้าสู่คลัง'}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] shadow-2xl overflow-hidden"
            >
              <div className="px-6 py-4 border-b border-[#E6E3EF] dark:border-[#282438] flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2">
                  <Camera className="w-4 h-4 text-[#6D4AFF]" />
                  <h2 className="text-base font-bold text-[#22212A] dark:text-[#F4F3F8]">
                    {!memberUser
                      ? isEn
                        ? 'PRIZE Member Verification'
                        : 'ยืนยันตัวตนพี่ไพรซ์ก่อนเพิ่มสื่อ'
                      : isEn
                        ? 'Share Artist Media (Image & Video)'
                        : 'อัปโหลดรูปภาพและวิดีโอศิลปิน'}
                  </h2>
                </div>
                <button
                  type="button"
                  disabled={isUploading}
                  onClick={() => setIsUploadOpen(false)}
                  className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[#777584] hover:text-[#22212A] dark:hover:text-[#F4F3F8] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {!memberUser ? (
                <div className="p-6 space-y-5 overflow-y-auto text-xs">
                  <div className="rounded-xl border border-[#E0D9FF] dark:border-[#342A5B] bg-[#F8F5FF] dark:bg-[#1D1733] p-4 flex items-start gap-3 text-[#4930A8] dark:text-[#D5C9FF]">
                    <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5 text-[#6D4AFF]" />
                    <div className="space-y-1 leading-relaxed">
                      <p className="font-bold text-sm">
                        {isEn
                          ? 'PRIZE Account Verification & Safety Screening'
                          : 'ระบบยืนยันตัวตนบัญชีพี่ไพรซ์ & คัดกรองความปลอดภัย'}
                      </p>
                      <p className="text-[11px] opacity-90">
                        {isEn
                          ? 'Sign in with Email, Google, or X before uploading images or videos. Automated screening protects the gallery from spam and inappropriate content.'
                          : 'กรุณาเข้าสู่ระบบหรือสมัครสมาชิกบัญชีพี่ไพรซ์ (รองรับอีเมล, Google และ X รวมถึงปุ่มลืมรหัสผ่าน) ก่อนแบ่งปันรูปภาพและวิดีโอ เพื่อป้องกันสแปมและเนื้อหาไม่เหมาะสม'}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setIsUploadOpen(false);
                        goToLoginWithReturn('/login', '/gallery/upload');
                      }}
                      className="inline-flex items-center justify-center gap-2 py-3 px-4 rounded-full bg-[#6D4AFF]/90 hover:bg-[#5B35F0] text-white font-semibold transition-colors cursor-pointer"
                    >
                      <LogIn className="w-4 h-4" />
                      <span>{isEn ? 'Sign In (Email / Google / X)' : 'เข้าสู่ระบบ (Email / Google / X)'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsUploadOpen(false);
                        goToLoginWithReturn('/signup', '/gallery/upload');
                      }}
                      className="inline-flex items-center justify-center gap-2 py-3 px-4 rounded-full border border-[#DFD6FF]/80 dark:border-[#392E63] bg-[#EFEAFF]/80 dark:bg-[#261E42]/80 hover:bg-[#E4DBFF] text-[#4930A8] dark:text-[#EFEAFF] font-semibold transition-colors cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4 text-[#6D4AFF] dark:text-[#C5B6FF]" />
                      <span>{isEn ? 'Create PRIZE Account' : 'สมัครสมาชิกพี่ไพรซ์ใหม่'}</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-end pt-2 border-t border-[#ECE9F4] dark:border-[#262236]">
                    <button
                      type="button"
                      onClick={() => setIsUploadOpen(false)}
                      className="px-4 py-2 rounded-full bg-[#EFEAFF]/75 dark:bg-[#261E42]/75 border border-[#DFD6FF]/75 dark:border-[#392E63] text-[#4930A8] dark:text-[#D5C9FF] font-semibold cursor-pointer"
                    >
                      {isEn ? 'Cancel' : 'ปิดหน้าต่าง'}
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleFanUploadSubmit} className="p-6 space-y-4 overflow-y-auto text-xs">
                  {renderModerationNotice()}

                  {renderMultiMediaPicker(true)}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-[#22212A] dark:text-[#F4F3F8] mb-1">
                        {isEn ? 'Title / Moment *' : 'ชื่อภาพ / เหตุการณ์ *'}
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={120}
                        value={uploadTitle}
                        onChange={(e) => setUploadTitle(e.target.value)}
                        placeholder={isEn ? 'e.g. DICE Soundcheck Moment' : 'เช่น บรรยากาศงาน DICE Event'}
                        className="w-full px-3 py-2 rounded-xl bg-[#F7F7FA] dark:bg-[#1E1933] border border-[#E6E3EF] dark:border-[#282438] text-[#22212A] dark:text-[#F4F3F8] focus:outline-none focus:border-[#6D4AFF]"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#22212A] dark:text-[#F4F3F8] mb-1">
                        {isEn ? 'Member / Group' : 'ศิลปิน / เมมเบอร์'}
                      </label>
                      <select
                        value={uploadArtist}
                        onChange={(e) => setUploadArtist(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-[#F7F7FA] dark:bg-[#1E1933] border border-[#E6E3EF] dark:border-[#282438] text-[#22212A] dark:text-[#F4F3F8] focus:outline-none focus:border-[#6D4AFF]"
                      >
                        {ARTIST_OPTIONS.map((name) => (
                          <option key={name} value={name}>
                            {name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {renderHashtagSelector()}

                  {isUploading && (
                    <div className="rounded-xl border border-[#6D4AFF]/40 bg-[#F4F1FF] dark:bg-[#221B3D] px-3 py-2.5 flex items-center gap-2 text-[#4930A8] dark:text-[#D5C9FF] font-semibold">
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0 text-[#6D4AFF]" />
                      <span>
                        {uploadProgressText ||
                          (isEn ? 'Verifying media...' : 'กำลังตรวจสอบและอัปโหลดสื่อ...')}
                      </span>
                    </div>
                  )}

                  {uploadError && (
                    <p className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-3 py-2 text-rose-600 dark:text-rose-300 font-medium">
                      {uploadError}
                    </p>
                  )}

                  <div className="pt-2 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={isUploading}
                      onClick={() => setIsUploadOpen(false)}
                      className="px-4 py-2 rounded-xl border border-[#E6E3EF] dark:border-[#282438] text-[#777584] dark:text-[#A19DB2] font-semibold cursor-pointer"
                    >
                      {isEn ? 'Cancel' : 'ยกเลิก'}
                    </button>
                    <button
                      type="submit"
                      disabled={isUploading || uploadQueue.length === 0}
                      className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#6D4AFF] hover:bg-[#4930A8] disabled:opacity-60 text-white font-semibold cursor-pointer"
                    >
                      {isUploading ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>{uploadProgressText || (isEn ? 'Verifying...' : 'กำลังตรวจสอบสื่อ...')}</span>
                        </>
                      ) : (
                        <>
                          <Upload className="w-3.5 h-3.5" />
                          <span>
                            {isEn
                              ? uploadQueue.length > 1
                                ? `Publish ${uploadQueue.length} Items`
                                : 'Publish Media'
                              : uploadQueue.length > 1
                                ? `เผยแพร่ ${uploadQueue.length} รายการ`
                                : 'เผยแพร่ลงคลังสื่อ'}
                          </span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </ModalPortal>
      )}

      {/* Scrollable Lightbox Viewer with Save/Download, Clickable Uploader Profile & Interest-Based Recommended Feed */}
      <ModalPortal isLocked={Boolean(selectedPhoto)}>
        <AnimatePresence>
          {selectedPhoto && (
            <motion.div
              key="gallery-lightbox-modal"
              ref={lightboxScrollRef}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-[120] bg-black/40 dark:bg-[#0D0C12]/50 backdrop-blur-md overflow-y-auto"
              onClick={() => onSelectPhoto(null)}
              role="dialog"
              aria-modal="true"
              aria-label={selectedPhoto.title}
            >
              {/* Floating Top-Right Controls Only (No Top Bar) */}
              <div className="sticky top-0 z-30 pointer-events-none px-4 sm:px-6 pt-4 flex items-center justify-end gap-2">
                {(activeSlideAsset?.url || selectedPhoto.image) && (
                  <button
                    type="button"
                    disabled={isDownloading}
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleSaveMediaToDevice(
                        selectedPhoto,
                        activeSlideAsset?.url,
                        activeSlideAsset?.mediaKind
                      );
                    }}
                    className="pointer-events-auto inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-black/45 hover:bg-[#6D4AFF] backdrop-blur-md border border-white/20 disabled:opacity-60 text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
                  >
                    {isDownloading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Download className="w-4 h-4" />
                    )}
                    <span>{isEn ? 'Save to Device' : 'บันทึกลงอุปกรณ์'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectPhoto(null);
                  }}
                  aria-label={isEn ? 'Close lightbox' : 'ปิด Lightbox'}
                  className="pointer-events-auto w-10 h-10 rounded-full bg-black/45 hover:bg-black/70 backdrop-blur-md border border-white/20 text-white inline-flex items-center justify-center cursor-pointer transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Active Media Showcase + Smooth Swipe/Slide Transitions + Like/Share/Comments */}
              <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-2 pb-14 space-y-8">
                <div
                  onClick={(e) => {
                    e.stopPropagation();
                    if (lightboxSwipeTriggered.current) {
                      lightboxSwipeTriggered.current = false;
                    }
                  }}
                  className="space-y-4"
                >
                  <div
                    onPointerDown={(e: ReactPointerEvent<HTMLDivElement>) => {
                      if ((e.target as HTMLElement).closest('button, video') || !e.isPrimary) {
                        lightboxSwipeStartX.current = null;
                        lightboxSwipeStartY.current = null;
                        lightboxSwipePointerId.current = null;
                        setSwipeDragOffset(0);
                        return;
                      }
                      lightboxSwipePointerId.current = e.pointerId;
                      lightboxSwipeStartX.current = e.clientX;
                      lightboxSwipeStartY.current = e.clientY;
                      lightboxSwipeTriggered.current = false;
                    }}
                    onPointerMove={(e: ReactPointerEvent<HTMLDivElement>) => {
                      if (
                        lightboxSwipePointerId.current !== e.pointerId ||
                        lightboxSwipeStartX.current === null ||
                        lightboxSwipeStartY.current === null
                      ) {
                        return;
                      }
                      const rawDx = e.clientX - lightboxSwipeStartX.current;
                      const rawDy = e.clientY - lightboxSwipeStartY.current;
                      if (Math.abs(rawDy) > Math.abs(rawDx) * 1.15 && Math.abs(rawDy) > 10) {
                        lightboxSwipeStartX.current = null;
                        lightboxSwipeStartY.current = null;
                        lightboxSwipePointerId.current = null;
                        setSwipeDragOffset(0);
                        return;
                      }
                      const clamped = Math.max(-72, Math.min(72, rawDx * 0.45));
                      setSwipeDragOffset(clamped);
                    }}
                    onPointerCancel={() => {
                      lightboxSwipeStartX.current = null;
                      lightboxSwipeStartY.current = null;
                      lightboxSwipePointerId.current = null;
                      setSwipeDragOffset(0);
                    }}
                    onPointerUp={(e: ReactPointerEvent<HTMLDivElement>) => {
                      if (
                        lightboxSwipePointerId.current !== e.pointerId ||
                        lightboxSwipeStartX.current === null ||
                        lightboxSwipeStartY.current === null
                      ) {
                        lightboxSwipeStartX.current = null;
                        lightboxSwipeStartY.current = null;
                        lightboxSwipePointerId.current = null;
                        setSwipeDragOffset(0);
                        return;
                      }
                      const deltaX = e.clientX - lightboxSwipeStartX.current;
                      const deltaY = e.clientY - lightboxSwipeStartY.current;
                      lightboxSwipeStartX.current = null;
                      lightboxSwipeStartY.current = null;
                      lightboxSwipePointerId.current = null;
                      setSwipeDragOffset(0);
                      if (Math.abs(deltaX) > 42 && Math.abs(deltaX) > Math.abs(deltaY) * 1.1) {
                        lightboxSwipeTriggered.current = true;
                        if (deltaX < 0) handleNextLightboxMedia();
                        else handlePrevLightboxMedia();
                      }
                    }}
                    className="relative max-w-5xl w-full mx-auto flex items-center justify-center gap-2 sm:gap-5 touch-pan-y select-none"
                  >
                    {(filteredItems.length > 1 || activeMediaAssets.length > 1) && (
                      <button
                        type="button"
                        onClick={handlePrevLightboxMedia}
                        aria-label={isEn ? 'Previous image' : 'รูปก่อนหน้า'}
                        className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-black/35 hover:bg-black/65 backdrop-blur-md border border-white/20 text-white inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                    )}

                    <div
                      style={
                        swipeDragOffset !== 0
                          ? { transform: `translate3d(${swipeDragOffset}px, 0, 0)` }
                          : undefined
                      }
                      className="relative flex-1 min-w-0 flex items-center justify-center min-h-[240px] sm:min-h-[320px] max-h-[78vh] overflow-hidden rounded-2xl transition-transform duration-150 ease-out"
                    >
                      <AnimatePresence mode="popLayout" initial={false} custom={slideDirection}>
                        {activeSlideAsset && (
                          <motion.div
                            key={`${selectedPhoto.id}::${safeSlideIndex}::${activeSlideAsset.url}`}
                            custom={slideDirection}
                            variants={LIGHTBOX_SLIDE_VARIANTS}
                            initial="enter"
                            animate="center"
                            exit="exit"
                            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                            className="relative inline-flex items-center justify-center max-w-full max-h-[78vh] rounded-2xl overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.45)] will-change-transform"
                          >
                            {activeSlideAsset.mediaKind === 'video' ? (
                              <video
                                src={resolveAppAssetUrl(activeSlideAsset.url)}
                                controls
                                autoPlay
                                playsInline
                                preload="auto"
                                className="max-h-[78vh] max-w-full w-auto object-contain mx-auto rounded-2xl bg-black/75"
                              />
                            ) : (
                              <SmartMedia
                                src={activeSlideAsset.url}
                                optWidth={1280}
                                alt={`${selectedPhoto.title} (${safeSlideIndex + 1})`}
                                loading="eager"
                                fetchPriority="high"
                                className="max-h-[78vh] max-w-full w-auto object-contain mx-auto rounded-2xl"
                              />
                            )}

                            {activeMediaAssets.length > 1 && (
                              <span className="pointer-events-none absolute bottom-3 right-3 px-2.5 py-0.5 rounded-full bg-black/55 backdrop-blur-md text-white text-[11px] font-semibold tabular-nums">
                                {safeSlideIndex + 1} / {activeMediaAssets.length}
                              </span>
                            )}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                    {(filteredItems.length > 1 || activeMediaAssets.length > 1) && (
                      <button
                        type="button"
                        onClick={handleNextLightboxMedia}
                        aria-label={isEn ? 'Next image' : 'รูปถัดไป'}
                        className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-black/35 hover:bg-black/65 backdrop-blur-md border border-white/20 text-white inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>
                    )}
                  </div>

                  {/* Multi-Media Carousel Thumbnail Strip */}
                  {activeMediaAssets.length > 1 && (
                    <div className="max-w-4xl mx-auto flex items-center justify-center gap-2 flex-wrap px-2">
                      {activeMediaAssets.map((asset, sIdx) => {
                        const isActiveSlide = sIdx === safeSlideIndex;
                        return (
                          <button
                            key={`${asset.url}-${sIdx}`}
                            type="button"
                            onClick={() => {
                              setSlideDirection(sIdx >= safeSlideIndex ? 1 : -1);
                              setActiveSlideIndex(sIdx);
                            }}
                            className={`relative w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden border-2 transition-[transform,opacity,border-color] duration-200 cursor-pointer shrink-0 bg-black/40 ${
                              isActiveSlide
                                ? 'border-[#8D72FF] scale-105 shadow-[0_0_0_2px_rgba(109,74,255,0.45)]'
                                : 'border-white/25 opacity-70 hover:opacity-100'
                            }`}
                          >
                            <SmartMedia
                              src={asset.url}
                              alt={`${selectedPhoto.title} #${sIdx + 1}`}
                              optWidth={160}
                              autoPlayVideo={false}
                              className="w-full h-full object-cover"
                            />
                            {asset.mediaKind === 'video' && (
                              <span className="absolute bottom-1 right-1 w-4 h-4 rounded bg-black/75 text-sky-300 inline-flex items-center justify-center">
                                <Film className="w-2.5 h-2.5" />
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Minimal Subtle Action Strip: Title, Uploader, Like, Share & Comment Controls */}
                  {(() => {
                    const isLiked = Boolean(likedGalleryIds[selectedPhoto.id]);
                    const likesCount = selectedPhoto.likesCount ?? 0;
                    const sharesCount = selectedPhoto.sharesCount ?? 0;
                    const displayCommentCount =
                      comments.length > 0 || !isLoadingComments
                        ? comments.length
                        : selectedPhoto.commentsCount ?? 0;
                    const isSharedRecently = shareCopiedId === selectedPhoto.id;
                    const uploaderAvatar = selectedPhoto.uploadedByAvatar;
                    const uploaderDisplayName = getUploaderDisplayName(selectedPhoto);

                    return (
                      <div className="max-w-3xl w-full mx-auto space-y-2.5">
                        <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-white/90">
                          <span className="font-semibold text-white drop-shadow-xs">
                            {selectedPhoto.title}
                          </span>
                          <span aria-hidden="true" className="text-white/40">
                            ·
                          </span>
                          <button
                            type="button"
                            onClick={() => openUploaderProfile(selectedPhoto)}
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/35 hover:bg-black/55 backdrop-blur-md border border-white/15 text-[#E5DDFF] hover:text-white font-semibold transition-colors cursor-pointer"
                          >
                            {uploaderAvatar ? (
                              <img
                                src={resolveOptimizedImageUrl(uploaderAvatar, 80)}
                                alt={uploaderDisplayName}
                                loading="lazy"
                                decoding="async"
                                className="w-4 h-4 rounded-full object-cover shrink-0"
                              />
                            ) : (
                              <Users className="w-3.5 h-3.5" />
                            )}
                            <span>{uploaderDisplayName}</span>
                            {Boolean(
                              selectedPhoto.uploadedById ||
                                selectedPhoto.isFanUpload ||
                                selectedPhoto.uploadedByName
                            ) && <PrizeVerifiedBadge size="xs" />}
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center justify-center gap-2">
                          <motion.button
                            whileTap={{ scale: 0.92 }}
                            type="button"
                            onClick={() => handleToggleGalleryLike(selectedPhoto)}
                            aria-pressed={isLiked}
                            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full backdrop-blur-md border text-xs font-semibold transition-colors cursor-pointer tabular-nums ${
                              isLiked
                                ? 'bg-rose-500/85 border-rose-300/60 text-white shadow-[0_8px_20px_-6px_rgba(244,63,94,0.6)]'
                                : 'bg-black/40 hover:bg-black/60 border-white/20 text-white/90 hover:text-white'
                            }`}
                          >
                            <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
                            <span>{isEn ? 'Like' : 'ถูกใจ'}</span>
                            <span className="opacity-85">({likesCount.toLocaleString()})</span>
                          </motion.button>

                          <motion.button
                            whileTap={{ scale: 0.94 }}
                            type="button"
                            onClick={() => void handleShareGalleryPost(selectedPhoto)}
                            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full backdrop-blur-md border text-xs font-semibold transition-colors cursor-pointer tabular-nums ${
                              isSharedRecently
                                ? 'bg-emerald-500/85 border-emerald-300/60 text-white'
                                : 'bg-black/40 hover:bg-black/60 border-white/20 text-white/90 hover:text-white'
                            }`}
                          >
                            {isSharedRecently ? (
                              <Check className="w-4 h-4" />
                            ) : (
                              <Share2 className="w-4 h-4" />
                            )}
                            <span>
                              {isSharedRecently
                                ? isEn
                                  ? 'Link Copied'
                                  : 'คัดลอกลิงก์แล้ว'
                                : isEn
                                  ? 'Share'
                                  : 'แชร์'}
                            </span>
                            {sharesCount > 0 && !isSharedRecently && (
                              <span className="opacity-85">({sharesCount.toLocaleString()})</span>
                            )}
                          </motion.button>

                          <motion.button
                            whileTap={{ scale: 0.94 }}
                            type="button"
                            onClick={() => {
                              commentsPanelRef.current?.scrollIntoView({
                                behavior: 'smooth',
                                block: 'nearest',
                              });
                              window.setTimeout(() => commentInputRef.current?.focus(), 220);
                            }}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-black/40 hover:bg-black/60 backdrop-blur-md border border-white/20 text-white/90 hover:text-white text-xs font-semibold transition-colors cursor-pointer tabular-nums"
                          >
                            <MessageCircle className="w-4 h-4" />
                            <span>{isEn ? 'Comments' : 'ความคิดเห็น'}</span>
                            <span className="opacity-85">({displayCommentCount.toLocaleString()})</span>
                          </motion.button>
                        </div>

                        {selectedPhoto.caption &&
                          selectedPhoto.caption.trim() !== selectedPhoto.title.trim() && (
                            <p className="text-center text-xs text-white/75 max-w-xl mx-auto leading-relaxed">
                              {selectedPhoto.caption}
                            </p>
                          )}
                      </div>
                    );
                  })()}

                  {/* Translucent Comments Section */}
                  <div
                    ref={commentsPanelRef}
                    className="max-w-2xl w-full mx-auto rounded-2xl bg-black/38 backdrop-blur-md border border-white/15 p-4 sm:p-5 space-y-4 text-white"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-white">
                        <MessageCircle className="w-4 h-4 text-[#B9A7FF]" />
                        <span>
                          {isEn
                            ? `Comments (${comments.length})`
                            : `ความคิดเห็น (${comments.length})`}
                        </span>
                      </h3>
                      {isLoadingComments && (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#B9A7FF]" />
                      )}
                    </div>

                    {memberUser ? (
                      <form onSubmit={handleSubmitGalleryComment} className="space-y-2">
                        <div className="flex items-start gap-2.5">
                          {memberUser.avatarUrl ? (
                            <img
                              src={resolveOptimizedImageUrl(memberUser.avatarUrl, 80)}
                              alt={memberUser.displayName}
                              loading="lazy"
                              decoding="async"
                              className="w-8 h-8 rounded-full object-cover shrink-0 border border-white/20 mt-0.5"
                            />
                          ) : (
                            <span className="w-8 h-8 rounded-full bg-[#6D4AFF]/80 text-white text-xs font-bold inline-flex items-center justify-center shrink-0 mt-0.5">
                              {memberUser.displayName.charAt(0).toUpperCase()}
                            </span>
                          )}
                          <div className="flex-1 min-w-0 space-y-2">
                            <textarea
                              ref={commentInputRef}
                              rows={2}
                              maxLength={500}
                              value={commentDraft}
                              onChange={(e) => setCommentDraft(e.target.value)}
                              onKeyDown={(e) => {
                                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                                  e.preventDefault();
                                  void handleSubmitGalleryComment(e as unknown as FormEvent);
                                }
                              }}
                              placeholder={
                                isEn
                                  ? `Write a comment as ${memberUser.displayName}...`
                                  : `แสดงความคิดเห็นในชื่อ ${memberUser.displayName}...`
                              }
                              className="w-full px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/20 text-xs sm:text-sm text-white placeholder:text-white/45 focus:outline-none focus:border-[#9B82FF] resize-none"
                            />
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] text-white/55 inline-flex items-center gap-1 min-w-0">
                                <span className="truncate">{memberUser.displayName}</span>
                                <PrizeVerifiedBadge size="xs" />
                              </span>
                              <button
                                type="submit"
                                disabled={isSubmittingComment || !commentDraft.trim()}
                                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#6D4AFF] hover:bg-[#5B35F0] disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
                              >
                                {isSubmittingComment ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Send className="w-3.5 h-3.5" />
                                )}
                                <span>{isEn ? 'Post' : 'ส่งคอมเมนต์'}</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      </form>
                    ) : (
                      <div className="rounded-xl bg-white/8 border border-white/15 px-3.5 py-3 flex flex-wrap items-center justify-between gap-2.5 text-xs">
                        <span className="text-white/80">
                          {isEn
                            ? 'Sign in with a PRIZE account to leave a comment.'
                            : 'เข้าสู่ระบบบัญชีพี่ไพรซ์เพื่อแสดงความคิดเห็นบนโพสต์นี้'}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const returnPath = `/gallery?item=${encodeURIComponent(selectedPhoto.id)}`;
                            onSelectPhoto(null);
                            goToLoginWithReturn('/login', returnPath);
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#6D4AFF] hover:bg-[#5B35F0] text-white font-semibold transition-colors cursor-pointer"
                        >
                          <LogIn className="w-3.5 h-3.5" />
                          <span>{isEn ? 'Sign In' : 'เข้าสู่ระบบ'}</span>
                        </button>
                      </div>
                    )}

                    {commentError && (
                      <p className="rounded-xl bg-rose-500/20 border border-rose-400/40 px-3 py-2 text-xs text-rose-200">
                        {commentError}
                      </p>
                    )}

                    {comments.length > 0 ? (
                      <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                        {comments.map((cmt) => {
                          const canDelete =
                            adminStatus === 'authenticated' ||
                            Boolean(
                              memberUser &&
                                (cmt.authorId === memberUser.id ||
                                  selectedPhoto.uploadedById === memberUser.id)
                            );
                          return (
                            <div
                              key={cmt.id}
                              className="flex items-start gap-2.5 rounded-xl bg-white/6 border border-white/10 px-3 py-2.5"
                            >
                              {cmt.authorAvatar ? (
                                <img
                                  src={resolveOptimizedImageUrl(cmt.authorAvatar, 80)}
                                  alt={cmt.authorName}
                                  loading="lazy"
                                  decoding="async"
                                  className="w-7 h-7 rounded-full object-cover shrink-0 mt-0.5 border border-white/20"
                                />
                              ) : (
                                <span className="w-7 h-7 rounded-full bg-[#6D4AFF]/70 text-white text-[11px] font-bold inline-flex items-center justify-center shrink-0 mt-0.5">
                                  {cmt.authorName.charAt(0).toUpperCase()}
                                </span>
                              )}

                              <div className="flex-1 min-w-0 space-y-0.5">
                                <div className="flex items-center justify-between gap-2">
                                  <div className="inline-flex items-center gap-1.5 min-w-0">
                                    <span className="text-xs font-semibold text-white truncate">
                                      {cmt.authorName}
                                    </span>
                                    {cmt.isVerifiedMember !== false && <PrizeVerifiedBadge size="xs" />}
                                    <span className="text-[10px] text-white/50 shrink-0">
                                      · {formatGalleryCommentTime(cmt.createdAt, isEn)}
                                    </span>
                                  </div>

                                  {canDelete && (
                                    <button
                                      type="button"
                                      disabled={deletingCommentId === cmt.id}
                                      onClick={() => void handleDeleteGalleryComment(cmt.id)}
                                      aria-label={isEn ? 'Delete comment' : 'ลบความคิดเห็น'}
                                      className="p-1 rounded-lg text-white/50 hover:text-rose-300 hover:bg-rose-500/15 transition-colors cursor-pointer shrink-0 disabled:opacity-40"
                                    >
                                      {deletingCommentId === cmt.id ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                      ) : (
                                        <Trash2 className="w-3.5 h-3.5" />
                                      )}
                                    </button>
                                  )}
                                </div>
                                <p className="text-xs text-white/90 whitespace-pre-wrap break-words leading-relaxed">
                                  {cmt.text}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : !isLoadingComments ? (
                      <p className="text-center text-xs text-white/55 py-2">
                        {isEn
                          ? 'No comments yet — be the first to share a thought!'
                          : 'ยังไม่มีความคิดเห็น — มาร่วมคอมเมนต์คนแรกกันได้เลย'}
                      </p>
                    ) : null}
                  </div>
                </div>

                {/* Scroll Down Discovery Cue + Interest-Based Recommended Feed */}
                {recommendedItems.length > 0 && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="pt-8 border-t border-white/15 space-y-5"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 text-white">
                      <div className="space-y-1">
                        <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-[#B9A7FF] uppercase">
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>
                            {isEn
                              ? 'Picked From Your Interests'
                              : 'คัดสรรจากความสนใจของคุณ'}
                          </span>
                        </p>
                        <h4 className="text-base sm:text-lg font-bold">
                          {isEn
                            ? 'More DICE Photos & Videos You Might Like'
                            : 'สื่อแนะนำเพิ่มเติมที่ตรงกับความสนใจของคุณ'}
                        </h4>
                      </div>

                      <div className="inline-flex items-center gap-1.5 text-xs text-white/75">
                        <ChevronDown className="w-4 h-4 animate-bounce text-[#B9A7FF]" />
                        <span>
                          {isEn
                            ? 'Click any card to explore'
                            : 'กดที่การ์ดเพื่อเปิดดูต่อทันที'}
                        </span>
                      </div>
                    </div>

                    <div className="columns-2 sm:columns-3 md:columns-4 lg:columns-5 gap-3.5 space-y-3.5">
                      {recommendedItems.map((rec) => {
                        const recKind = resolveGalleryMediaKind(rec);
                        const recUploader = getUploaderDisplayName(rec);
                        return (
                          <figure
                            key={rec.id}
                            className="break-inside-avoid group flex flex-col gap-1.5"
                          >
                            <button
                              type="button"
                              onClick={() => onSelectPhoto(rec)}
                              className="relative w-full rounded-2xl overflow-hidden bg-[#181523]/60 cursor-pointer block"
                            >
                              {rec.image && (
                                <SmartMedia
                                  src={rec.image}
                                  alt={rec.title || recUploader}
                                  optWidth={480}
                                  autoPlayVideo={false}
                                  className={`w-full block group-hover:brightness-[0.94] transition-[filter] duration-200 ${
                                    recKind === 'video' ? 'aspect-[3/4] object-cover' : 'h-auto object-cover'
                                  }`}
                                />
                              )}
                              {recKind === 'video' && (
                                <span className="pointer-events-none absolute top-2 right-2 w-6 h-6 rounded-full bg-black/55 text-white inline-flex items-center justify-center">
                                  <Play className="w-3 h-3 fill-current ml-0.5" />
                                </span>
                              )}
                            </button>

                            <figcaption className="px-1">
                              <button
                                type="button"
                                onClick={() => openUploaderProfile(rec)}
                                className="max-w-full inline-flex items-center gap-1 text-left text-[11px] font-medium text-white/85 hover:text-[#D5C9FF] cursor-pointer transition-colors"
                              >
                                <span className="truncate">{recUploader}</span>
                                {Boolean(rec.uploadedById || rec.isFanUpload || rec.uploadedByName) && (
                                  <PrizeVerifiedBadge size="xs" />
                                )}
                              </button>
                            </figcaption>
                          </figure>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </ModalPortal>
    </>
  );

  // STANDALONE FULL-PAGE GALLERY SHELL (NO GLOBAL TOP NAV / NO FOOTER)
  if (isFullPage) {
    const isHomeNavActive =
      !initialUploadMode && !activeUploaderKey && !showMyArchiveGuest && galleryViewMode === 'home';
    const isSearchNavActive =
      !initialUploadMode && !activeUploaderKey && !showMyArchiveGuest && galleryViewMode === 'search';
    const isMyArchiveNavActive =
      showMyArchiveGuest || Boolean(memberUser && activeUploaderKey === `member:${memberUser.id}`);

    const renderSidebarContent = (compact: boolean) => {
      const navButtonClass = (active: boolean) =>
        compact
          ? `w-11 h-11 mx-auto flex items-center justify-center rounded-xl font-semibold transition-all cursor-pointer ${
              active
                ? 'bg-[#EFEAFF] dark:bg-[#2A214B] text-[#4930A8] dark:text-[#EFEAFF] border border-[#DFD6FF] dark:border-[#3D316B] shadow-xs'
                : 'text-[#5A566B] dark:text-[#A19DB2] hover:bg-[#EFEAFF]/70 dark:hover:bg-[#1D1831]/80 hover:text-[#4930A8] dark:hover:text-[#EFEAFF]'
            }`
          : `w-full h-10 flex items-center gap-2.5 px-3 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
              active
                ? 'bg-[#EFEAFF] dark:bg-[#2A214B] text-[#4930A8] dark:text-[#EFEAFF] border border-[#DFD6FF] dark:border-[#3D316B] shadow-xs'
                : 'text-[#5A566B] dark:text-[#A19DB2] hover:bg-[#EFEAFF]/65 dark:hover:bg-[#1D1831]/75 hover:text-[#22212A] dark:hover:text-[#F4F3F8]'
            }`;

      const utilityButtonClass = compact
        ? 'w-11 h-10 mx-auto flex items-center justify-center rounded-xl text-[#5A566B] dark:text-[#A19DB2] hover:bg-[#EFEAFF]/70 dark:hover:bg-[#1D1831]/80 hover:text-[#4930A8] dark:hover:text-[#EFEAFF] transition-colors cursor-pointer'
        : 'w-full h-9.5 flex items-center gap-2.5 px-3 rounded-xl text-xs font-medium text-[#5A566B] dark:text-[#A19DB2] hover:bg-[#EFEAFF]/65 dark:hover:bg-[#1D1831]/75 hover:text-[#22212A] dark:hover:text-[#F4F3F8] transition-colors cursor-pointer whitespace-nowrap';

      return (
        <div
          className={`flex flex-col h-full justify-between pb-[max(1rem,env(safe-area-inset-bottom))] ${
            compact ? 'px-2.5 py-3.5' : 'p-4'
          }`}
        >
          <div className="space-y-4">
            {/* Brand Header + Collapse/Close Control */}
            <div
              className={`flex items-center ${
                compact ? 'flex-col gap-2.5 pt-0.5' : 'justify-between gap-2 pt-0.5 px-0.5'
              }`}
            >
              {compact ? (
                <>
                  <button
                    type="button"
                    onClick={handleGoHomeInGallery}
                    title="PRIZE FOR DICE | GALLERY"
                    aria-label="PRIZE FOR DICE GALLERY"
                    className="w-11 h-11 rounded-2xl bg-[#EFEAFF] dark:bg-[#241D3D] border border-[#DFD6FF] dark:border-[#3A2F63] flex items-center justify-center text-[#6D4AFF] dark:text-[#C5B6FF] hover:scale-[1.03] transition-transform cursor-pointer"
                  >
                    <DiceMark className="w-5 h-5" pips={5} colorful />
                  </button>
                  <button
                    type="button"
                    onClick={toggleDesktopSidebar}
                    title={isEn ? 'Expand sidebar' : 'กางแถบเมนู'}
                    aria-label={isEn ? 'Expand sidebar' : 'กางแถบเมนู'}
                    className="hidden lg:inline-flex w-11 h-9 rounded-xl border border-[#E6E3EF] dark:border-[#282438] bg-[#F7F7FA] dark:bg-[#1B172B] items-center justify-center text-[#5A566B] dark:text-[#B9B4CC] hover:text-[#6D4AFF] hover:border-[#6D4AFF]/50 transition-colors cursor-pointer"
                  >
                    <PanelLeftOpen className="w-4 h-4" />
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleGoHomeInGallery}
                    className="text-left cursor-pointer focus:outline-none group flex-1 min-w-0"
                    aria-label="PRIZE FOR DICE GALLERY"
                  >
                    <div className="relative h-9.5 xl:h-10.5 w-full max-w-[158px] overflow-hidden flex items-center justify-start">
                      <img
                        src={resolveOptimizedImageUrl('/assets/aistudio/PRIZEGALLERYBK-Photoroom_61b5153e.png', 480)}
                        alt="PRIZE FOR DICE | GALLERY"
                        decoding="async"
                        onError={(e) => {
                          const el = e.currentTarget;
                          const direct = resolveAppAssetUrl('/assets/aistudio/PRIZEGALLERYBK-Photoroom_61b5153e.png');
                          if (el.dataset.fb !== '1' && direct && el.src !== direct) {
                            el.dataset.fb = '1';
                            el.src = direct;
                          }
                        }}
                        className="block dark:hidden h-full w-full object-contain object-left transition-transform duration-200 group-hover:scale-[1.03]"
                      />
                      <img
                        src={resolveOptimizedImageUrl('/assets/aistudio/PRIZEGALLERYWT-Photoroom_35bede9d.png', 480)}
                        alt="PRIZE FOR DICE | GALLERY"
                        decoding="async"
                        onError={(e) => {
                          const el = e.currentTarget;
                          const direct = resolveAppAssetUrl('/assets/aistudio/PRIZEGALLERYWT-Photoroom_35bede9d.png');
                          if (el.dataset.fb !== '1' && direct && el.src !== direct) {
                            el.dataset.fb = '1';
                            el.src = direct;
                          }
                        }}
                        className="hidden dark:block h-full w-full object-contain object-left transition-transform duration-200 group-hover:scale-[1.03]"
                      />
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={toggleDesktopSidebar}
                    title={isEn ? 'Collapse sidebar' : 'พับแถบเมนู'}
                    aria-label={isEn ? 'Collapse sidebar' : 'พับแถบเมนู'}
                    className="hidden lg:inline-flex w-8 h-8 rounded-xl border border-[#E6E3EF] dark:border-[#282438] bg-[#F7F7FA] dark:bg-[#1B172B] items-center justify-center text-[#5A566B] dark:text-[#B9B4CC] hover:text-[#6D4AFF] hover:border-[#6D4AFF]/50 transition-colors cursor-pointer shrink-0"
                  >
                    <PanelLeftClose className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileSidebarOpen(false)}
                    className="lg:hidden w-9 h-9 rounded-xl border border-[#E6E3EF] dark:border-[#282438] inline-flex items-center justify-center text-[#777584] hover:text-[#22212A] dark:hover:text-white cursor-pointer shrink-0"
                    aria-label={isEn ? 'Close menu' : 'ปิดเมนู'}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>

            {/* Primary Upload CTA */}
            <button
              type="button"
              onClick={openUploadExperience}
              title={isEn ? 'Upload Media' : 'เพิ่มรูปภาพ / วิดีโอ'}
              aria-label={isEn ? 'Upload Media' : 'เพิ่มรูปภาพ / วิดีโอ'}
              className={
                compact
                  ? 'w-11 h-11 mx-auto rounded-xl bg-[#6D4AFF] hover:bg-[#5A34EC] text-white flex items-center justify-center shadow-[0_10px_22px_-8px_rgba(109,74,255,0.65)] transition-colors cursor-pointer'
                  : 'w-full h-10 px-3.5 rounded-xl bg-[#6D4AFF] hover:bg-[#5A34EC] text-white text-xs font-bold inline-flex items-center justify-center gap-2 shadow-[0_12px_26px_-10px_rgba(109,74,255,0.65)] transition-colors cursor-pointer whitespace-nowrap'
              }
            >
              <Plus className="w-4 h-4 shrink-0" />
              {!compact && <span>{isEn ? 'Upload Media' : 'เพิ่มรูปภาพ / วิดีโอ'}</span>}
            </button>

            {/* Primary Sidebar Navigation */}
            <nav className="space-y-1 pt-1 border-t border-[#ECE8F6]/85 dark:border-[#252039]" aria-label="Gallery navigation">
              <button
                type="button"
                onClick={handleGoHomeInGallery}
                title={isEn ? 'Home' : 'หน้าแรก'}
                aria-label={isEn ? 'Home' : 'หน้าแรก'}
                aria-current={isHomeNavActive ? 'page' : undefined}
                className={navButtonClass(isHomeNavActive)}
              >
                <Home className="w-4 h-4 shrink-0" />
                {!compact && <span className="truncate">{isEn ? 'Home' : 'หน้าแรก'}</span>}
              </button>

              <button
                type="button"
                onClick={handleOpenGallerySearch}
                title={isEn ? 'Search' : 'ค้นหา'}
                aria-label={isEn ? 'Search' : 'ค้นหา'}
                aria-current={isSearchNavActive ? 'page' : undefined}
                className={navButtonClass(isSearchNavActive)}
              >
                <Search className="w-4 h-4 shrink-0" />
                {!compact && <span className="truncate">{isEn ? 'Search' : 'ค้นหา'}</span>}
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileSidebarOpen(false);
                  if (memberUser) {
                    openUploaderProfile(`member:${memberUser.id}`);
                  } else {
                    setActiveUploaderKey(null);
                    setGalleryViewMode('home');
                    setShowMyArchiveGuest(true);
                    if (initialUploadMode && onNavigate) {
                      onNavigate('/gallery');
                    }
                  }
                }}
                title={isEn ? 'My Archive' : 'คลังของฉัน'}
                aria-label={isEn ? 'My Archive' : 'คลังของฉัน'}
                aria-current={isMyArchiveNavActive ? 'page' : undefined}
                className={navButtonClass(isMyArchiveNavActive)}
              >
                <FolderHeart className="w-4 h-4 shrink-0" />
                {!compact && <span className="truncate">{isEn ? 'My Archive' : 'คลังของฉัน'}</span>}
              </button>
            </nav>
          </div>

          {/* Bottom Unified Utility Links */}
          <div className="space-y-1.5 pt-3 border-t border-[#ECE8F6]/90 dark:border-[#252039]">
            {memberUser ? (
              <button
                type="button"
                onClick={openMemberDashboard}
                title={`${memberUser.displayName} · ${isEn ? 'My Dashboard' : 'แดชบอร์ด'}`}
                aria-label={memberUser.displayName}
                className={
                  compact
                    ? 'w-11 h-11 mx-auto flex items-center justify-center rounded-xl bg-[#EFEAFF] dark:bg-[#241D3D] border border-[#DFD6FF] dark:border-[#382D60] text-[#4930A8] dark:text-[#D5C9FF] cursor-pointer'
                    : 'w-full h-10 flex items-center gap-2.5 px-3 rounded-xl bg-[#EFEAFF]/85 dark:bg-[#241D3D]/85 border border-[#DFD6FF]/80 dark:border-[#382D60] text-xs text-[#4930A8] dark:text-[#D5C9FF] font-semibold cursor-pointer hover:border-[#6D4AFF]'
                }
              >
                {memberUser.avatarUrl ? (
                  <img
                    src={resolveOptimizedImageUrl(memberUser.avatarUrl, 160)}
                    alt={memberUser.displayName}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      const img = e.currentTarget;
                      const direct = resolveAppAssetUrl(memberUser.avatarUrl || '');
                      if (img.dataset.fallbackApplied !== '1' && direct && img.src !== direct) {
                        img.dataset.fallbackApplied = '1';
                        img.src = direct;
                      }
                    }}
                    className="w-5 h-5 rounded-full object-cover shrink-0"
                  />
                ) : (
                  <UserCheck className="w-4 h-4 shrink-0 text-[#6D4AFF]" />
                )}
                {!compact && (
                  <>
                    <span className="truncate flex-1 text-left">{memberUser.displayName}</span>
                    <PrizeVerifiedBadge size="xs" />
                  </>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => goToLoginWithReturn('/login', '/gallery')}
                title={isEn ? 'Sign In' : 'เข้าสู่ระบบ'}
                aria-label={isEn ? 'Sign In' : 'เข้าสู่ระบบ'}
                className={
                  compact
                    ? 'w-11 h-10 mx-auto flex items-center justify-center rounded-xl bg-[#EFEAFF]/80 dark:bg-[#241D3D]/80 border border-[#DFD6FF]/75 dark:border-[#382D60] text-[#4930A8] dark:text-[#D5C9FF] hover:bg-[#E4DBFF] transition-colors cursor-pointer'
                    : 'w-full h-10 flex items-center gap-2.5 px-3 rounded-xl bg-[#EFEAFF]/75 dark:bg-[#241D3D]/75 border border-[#DFD6FF]/75 dark:border-[#382D60] text-xs text-[#4930A8] dark:text-[#D5C9FF] hover:bg-[#E4DBFF] dark:hover:bg-[#2F2552] font-semibold transition-colors cursor-pointer whitespace-nowrap'
                }
              >
                <LogIn className="w-4 h-4 shrink-0" />
                {!compact && <span>{isEn ? 'Sign In' : 'เข้าสู่ระบบ'}</span>}
              </button>
            )}

            <div className="space-y-0.5 pt-0.5">
              <button
                type="button"
                onClick={() => {
                  setMobileSidebarOpen(false);
                  onNavigate?.('/terms');
                }}
                title={isEn ? 'Terms of Service' : 'เงื่อนไขการใช้งาน'}
                aria-label={isEn ? 'Terms of Service' : 'เงื่อนไขการใช้งาน'}
                className={utilityButtonClass}
              >
                <FileText className="w-4 h-4 shrink-0" />
                {!compact && <span className="truncate">{isEn ? 'Terms of Service' : 'เงื่อนไขการใช้งาน'}</span>}
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileSidebarOpen(false);
                  onNavigate?.('/help');
                }}
                title={isEn ? 'Help' : 'ช่วยเหลือ'}
                aria-label={isEn ? 'Help' : 'ช่วยเหลือ'}
                className={utilityButtonClass}
              >
                <HelpCircle className="w-4 h-4 shrink-0" />
                {!compact && <span className="truncate">{isEn ? 'Help' : 'ช่วยเหลือ'}</span>}
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileSidebarOpen(false);
                  onNavigate?.('/letter-to-sonray');
                }}
                title={isEn ? 'Letter to Sonray' : 'จดหมายถึงซันเรย์'}
                aria-label={isEn ? 'Letter to Sonray' : 'จดหมายถึงซันเรย์'}
                className={utilityButtonClass}
              >
                <Mail className="w-4 h-4 shrink-0" />
                {!compact && <span className="truncate">{isEn ? 'Letter to Sonray' : 'จดหมายถึงซันเรย์'}</span>}
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileSidebarOpen(false);
                  onNavigate?.('/');
                }}
                title={isEn ? 'Back to Main Site' : 'กลับสู่เว็บไซต์หลัก'}
                aria-label={isEn ? 'Back to Main Site' : 'กลับสู่เว็บไซต์หลัก'}
                className={utilityButtonClass}
              >
                <ExternalLink className="w-4 h-4 shrink-0" />
                {!compact && <span className="truncate">{isEn ? 'Back to Main Site' : 'กลับสู่เว็บไซต์หลัก'}</span>}
              </button>
            </div>

            {compact ? (
              <div className="flex flex-col items-center gap-1.5 pt-1.5 border-t border-[#ECE8F6]/85 dark:border-[#252039]">
                <label
                  title={isEn ? 'Select language' : 'เลือกภาษา'}
                  className="relative w-11 h-9 rounded-xl bg-[#EFEAFF]/75 dark:bg-[#231C3E]/75 border border-[#DFD6FF]/80 dark:border-[#392E63] text-[10px] font-bold text-[#4930A8] dark:text-[#D5C9FF] flex items-center justify-center cursor-pointer"
                >
                  <span>{lang.toUpperCase()}</span>
                  <select
                    value={lang}
                    onChange={(e) => setLang(e.target.value as Language)}
                    aria-label={isEn ? 'Select language' : 'เลือกภาษา'}
                    className="absolute inset-0 opacity-0 cursor-pointer"
                  >
                    {LANGUAGE_OPTIONS.map((opt) => (
                      <option key={opt.code} value={opt.code} className="bg-white dark:bg-[#191529] text-[#22212A] dark:text-[#F4F3F8]">
                        {opt.shortLabel} · {opt.nativeLabel}
                      </option>
                    ))}
                  </select>
                </label>
                {onToggleTheme && (
                  <button
                    type="button"
                    onClick={onToggleTheme}
                    title={isDark ? (isEn ? 'Light mode' : 'โหมดสว่าง') : (isEn ? 'Dark mode' : 'โหมดมืด')}
                    aria-label={isDark ? 'โหมดสว่าง' : 'โหมดมืด'}
                    className="w-11 h-9 rounded-xl bg-[#EFEAFF]/75 dark:bg-[#231C3E]/75 border border-[#DFD6FF]/80 dark:border-[#392E63] text-[#4930A8] dark:text-[#D5C9FF] hover:border-[#6D4AFF] flex items-center justify-center cursor-pointer"
                  >
                    {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-[#ECE8F6]/85 dark:border-[#252039]">
                <label className="h-9 inline-flex items-center justify-center gap-1 px-2 rounded-xl bg-[#EFEAFF]/75 dark:bg-[#231C3E]/75 border border-[#DFD6FF]/80 dark:border-[#392E63] text-[11px] font-semibold text-[#4930A8] dark:text-[#D5C9FF] min-w-0 cursor-pointer">
                  <Globe className="w-3.5 h-3.5 shrink-0" />
                  <select
                    value={lang}
                    onChange={(e) => setLang(e.target.value as Language)}
                    aria-label={isEn ? 'Select language' : 'เลือกภาษา'}
                    className="bg-transparent text-[11px] font-semibold focus:outline-none cursor-pointer min-w-0 truncate"
                  >
                    {LANGUAGE_OPTIONS.map((opt) => (
                      <option key={opt.code} value={opt.code} className="bg-white dark:bg-[#191529] text-[#22212A] dark:text-[#F4F3F8]">
                        {opt.shortLabel}
                      </option>
                    ))}
                  </select>
                </label>
                {onToggleTheme && (
                  <button
                    type="button"
                    onClick={onToggleTheme}
                    aria-label={isDark ? 'โหมดสว่าง' : 'โหมดมืด'}
                    className="h-9 inline-flex items-center justify-center gap-1.5 px-2.5 rounded-xl bg-[#EFEAFF]/75 dark:bg-[#231C3E]/75 border border-[#DFD6FF]/80 dark:border-[#392E63] text-[11px] font-semibold text-[#4930A8] dark:text-[#D5C9FF] hover:border-[#6D4AFF] cursor-pointer whitespace-nowrap"
                  >
                    {isDark ? <Sun className="w-3.5 h-3.5 shrink-0" /> : <Moon className="w-3.5 h-3.5 shrink-0" />}
                    <span>{isDark ? 'Light' : 'Dark'}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      );
    };

    return (
      <div className="relative min-h-screen bg-[#FFFFFF] dark:bg-[#0D0C12] text-[#22212A] dark:text-[#F4F3F8] flex overflow-x-clip">
        {/* Shared Site Ambient Background */}
        <DiceBackgroundDecor />

        {/* Desktop Left Sidebar (Collapsible Rail <-> Full Sidebar) */}
        <aside
          aria-label="Gallery sidebar"
          className={`hidden lg:block shrink-0 bg-white/90 dark:bg-[#15131E]/92 backdrop-blur-xl border-r border-[#E6E3EF] dark:border-[#282438] sticky top-0 h-screen overflow-y-auto overflow-x-hidden z-20 transition-[width] duration-200 ease-out ${
            sidebarCollapsed ? 'w-[76px]' : 'w-64 xl:w-[272px]'
          }`}
        >
          {renderSidebarContent(sidebarCollapsed)}
        </aside>

        {/* Mobile & Tablet Slide-Out Drawer Sidebar */}
        <AnimatePresence>
          {mobileSidebarOpen && (
            <motion.div
              key="gallery-mobile-sidebar"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 z-[110] bg-black/45 backdrop-blur-sm lg:hidden"
              onClick={() => setMobileSidebarOpen(false)}
            >
              <motion.aside
                initial={{ x: '-100%' }}
                animate={{ x: 0 }}
                exit={{ x: '-100%' }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                onClick={(e) => e.stopPropagation()}
                className="w-[min(288px,86vw)] h-full bg-white/95 dark:bg-[#15131E]/95 backdrop-blur-xl border-r border-[#E6E3EF] dark:border-[#282438] shadow-2xl overflow-y-auto"
              >
                {renderSidebarContent(false)}
              </motion.aside>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Right Main Content Area */}
        <div className="relative z-10 flex-1 min-w-0 flex flex-col">
          {/* Mobile & Tablet Top Bar */}
          <header className="lg:hidden sticky top-0 z-30 bg-white/92 dark:bg-[#15131E]/92 backdrop-blur-xl border-b border-[#E6E3EF] dark:border-[#282438] px-3 sm:px-5 pt-[env(safe-area-inset-top)]">
            <div className="h-14 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileSidebarOpen(true)}
                  aria-label={isEn ? 'Open Gallery menu' : 'เปิดเมนู Gallery'}
                  className="w-10 h-10 rounded-xl bg-[#EFEAFF]/75 dark:bg-[#231C3E]/75 border border-[#DFD6FF]/80 dark:border-[#392E63] text-[#4930A8] dark:text-[#D5C9FF] inline-flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <Menu className="w-4 h-4" />
                </button>
                <button type="button" onClick={handleGoHomeInGallery} className="cursor-pointer min-w-0">
                  <div className="relative h-7 sm:h-8 w-[108px] sm:w-[140px] overflow-hidden flex items-center justify-start">
                    <img
                      src={resolveOptimizedImageUrl('/assets/aistudio/PRIZEGALLERYBK-Photoroom_61b5153e.png', 480)}
                      alt="PRIZE FOR DICE | GALLERY"
                      decoding="async"
                      onError={(e) => {
                        const el = e.currentTarget;
                        const direct = resolveAppAssetUrl('/assets/aistudio/PRIZEGALLERYBK-Photoroom_61b5153e.png');
                        if (el.dataset.fb !== '1' && direct && el.src !== direct) {
                          el.dataset.fb = '1';
                          el.src = direct;
                        }
                      }}
                      className="block dark:hidden h-full w-full object-contain object-left"
                    />
                    <img
                      src={resolveOptimizedImageUrl('/assets/aistudio/PRIZEGALLERYWT-Photoroom_35bede9d.png', 480)}
                      alt="PRIZE FOR DICE | GALLERY"
                      decoding="async"
                      onError={(e) => {
                        const el = e.currentTarget;
                        const direct = resolveAppAssetUrl('/assets/aistudio/PRIZEGALLERYWT-Photoroom_35bede9d.png');
                        if (el.dataset.fb !== '1' && direct && el.src !== direct) {
                          el.dataset.fb = '1';
                          el.src = direct;
                        }
                      }}
                      className="hidden dark:block h-full w-full object-contain object-left"
                    />
                  </div>
                </button>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleOpenGallerySearch}
                  aria-label={isEn ? 'Search' : 'ค้นหา'}
                  className="w-9 h-9 rounded-xl bg-[#EFEAFF]/75 dark:bg-[#231C3E]/75 border border-[#DFD6FF]/80 dark:border-[#392E63] text-[#4930A8] dark:text-[#D5C9FF] inline-flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <Search className="w-4 h-4" />
                </button>
                <label className="inline-flex items-center gap-1 h-9 px-2 rounded-xl bg-[#EFEAFF]/75 dark:bg-[#231C3E]/75 border border-[#DFD6FF]/80 dark:border-[#392E63] text-[#4930A8] dark:text-[#D5C9FF] text-[11px] font-semibold shrink-0">
                  <Globe className="w-3.5 h-3.5 shrink-0 hidden sm:inline" />
                  <select
                    value={lang}
                    onChange={(e) => setLang(e.target.value as Language)}
                    aria-label={isEn ? 'Switch language' : 'สลับภาษา'}
                    className="bg-transparent text-[11px] font-semibold focus:outline-none cursor-pointer"
                  >
                    {LANGUAGE_OPTIONS.map((opt) => (
                      <option key={opt.code} value={opt.code} className="bg-white dark:bg-[#191529] text-[#22212A] dark:text-[#F4F3F8]">
                        {opt.shortLabel}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  onClick={openUploadExperience}
                  aria-label={isEn ? 'Upload' : 'เพิ่มรูป'}
                  className="inline-flex items-center gap-1 h-9 px-3 rounded-xl bg-[#6D4AFF] hover:bg-[#5A34EC] text-white text-xs font-bold shadow-xs cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden xs:inline sm:inline">{isEn ? 'Upload' : 'เพิ่มรูป'}</span>
                </button>
              </div>
            </div>
          </header>

          <div
            ref={feedContainerRef}
            className="flex-1 p-3 sm:p-5 lg:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-4 sm:space-y-5 min-w-0"
          >
            {initialUploadMode ? (
              renderUploadScreenContent()
            ) : showMyArchiveGuest && !memberUser ? (
              /* IN-GALLERY MY ARCHIVE PROMPT (AVOIDS BLANK WHITE ROUTE TRANSITIONS) */
              <motion.div
                key="my-archive-guest"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22 }}
                className="max-w-xl mx-auto py-8 sm:py-12"
              >
                <div className="rounded-3xl bg-white/80 dark:bg-[#15131E]/85 backdrop-blur-xl border border-white/75 dark:border-[#322B4A] shadow-[0_24px_56px_-22px_rgba(109,74,255,0.25)] p-6 sm:p-8 text-center space-y-5">
                  <div className="w-16 h-16 rounded-full bg-[#EFEAFF] dark:bg-[#261E42] text-[#6D4AFF] dark:text-[#C5B6FF] mx-auto flex items-center justify-center">
                    <FolderHeart className="w-8 h-8" />
                  </div>
                  <div className="space-y-2">
                    <h2 className="text-xl sm:text-2xl font-bold text-[#22212A] dark:text-[#F4F3F8]">
                      {isEn ? 'My Archive (PRIZE Profile)' : 'คลังของฉัน (PRIZE Profile)'}
                    </h2>
                    <p className="text-xs sm:text-sm text-[#777584] dark:text-[#A19DB2] leading-relaxed">
                      {isEn
                        ? 'Sign in with your PRIZE account to view all photos & videos you have shared in the Gallery.'
                        : 'เข้าสู่ระบบบัญชี พี่ไพรซ์ เพื่อเปิดดูคลังรูปภาพและวิดีโอทั้งหมดที่คุณเคยแบ่งปันไว้ในแกลเลอรี'}
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => goToLoginWithReturn('/login', '/gallery')}
                      className="w-full py-3 px-4 rounded-full bg-[#6D4AFF]/90 hover:bg-[#5B35F0] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-colors"
                    >
                      <LogIn className="w-4 h-4" />
                      <span>{isEn ? 'Sign In' : 'เข้าสู่ระบบ'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => goToLoginWithReturn('/signup', '/gallery')}
                      className="w-full py-3 px-4 rounded-full border border-[#DFD6FF] dark:border-[#392E63] bg-[#EFEAFF]/80 dark:bg-[#251D40]/80 text-[#4930A8] dark:text-[#EFEAFF] hover:bg-[#E4DBFF] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>{isEn ? 'Sign Up' : 'สมัครสมาชิก'}</span>
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={handleGoHomeInGallery}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6D4AFF] dark:text-[#B9A7FF] hover:underline cursor-pointer pt-1"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Back to Gallery Feed' : 'กลับไปดูฟีดรูปภาพทั้งหมด'}</span>
                  </button>
                </div>
              </motion.div>
            ) : uploaderProfileInfo ? (
              /* PINTEREST-STYLE UPLOADER & OWN PROFILE PAGE */
              <motion.div
                key={uploaderProfileInfo.key}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-6"
              >
                {/* Top-Left Circular Back Button + Optional Dashboard Shortcut */}
                <div className="flex items-center justify-between gap-3">
                  <motion.button
                    whileHover={{ scale: 1.06 }}
                    whileTap={{ scale: 0.94 }}
                    type="button"
                    onClick={handleGoHomeInGallery}
                    aria-label={isEn ? 'Back to Gallery' : 'กลับสู่คลังสื่อหลัก'}
                    className="w-10 h-10 rounded-full bg-white/80 dark:bg-[#15131E]/80 backdrop-blur-md border border-[#DFD6FF]/80 dark:border-[#382D60] shadow-xs hover:border-[#6D4AFF] text-[#4930A8] dark:text-[#EFEAFF] inline-flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </motion.button>

                  {uploaderProfileInfo.isCurrentUser && (
                    <button
                      type="button"
                      onClick={openMemberDashboard}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#EFEAFF]/85 dark:bg-[#261E42]/85 backdrop-blur-md border border-[#DFD6FF]/80 dark:border-[#392E63] hover:border-[#6D4AFF] text-xs font-semibold text-[#4930A8] dark:text-[#D5C9FF] transition-colors cursor-pointer"
                    >
                      <LayoutDashboard className="w-3.5 h-3.5 text-[#6D4AFF]" />
                      <span>{isEn ? 'Manage Account & Posts' : 'จัดการบัญชี / โพสต์'}</span>
                    </button>
                  )}
                </div>

                {/* Centered Pinterest Profile Identity Header */}
                <div className="flex flex-col items-center text-center space-y-2.5 pt-1 pb-2">
                  {uploaderProfileInfo.avatarUrl ? (
                    <motion.img
                      initial={{ scale: 0.9, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ duration: 0.25 }}
                      src={resolveOptimizedImageUrl(uploaderProfileInfo.avatarUrl, 160)}
                      alt={uploaderProfileInfo.displayName}
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        const img = e.currentTarget;
                        const direct = resolveAppAssetUrl(uploaderProfileInfo.avatarUrl || '');
                        if (img.dataset.fallbackApplied !== '1' && direct && img.src !== direct) {
                          img.dataset.fallbackApplied = '1';
                          img.src = direct;
                        }
                      }}
                      className="w-24 h-24 sm:w-28 sm:h-28 rounded-full object-cover border-4 border-white/85 dark:border-[#1E1A2E] shadow-md"
                    />
                  ) : (
                    <motion.div
                      initial={{ scale: 0.9, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ duration: 0.25 }}
                      className="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-gradient-to-br from-[#6D4AFF] to-[#987CFF] text-white text-3xl sm:text-4xl font-bold flex items-center justify-center border-4 border-white/85 dark:border-[#1E1A2E] shadow-md"
                    >
                      {uploaderProfileInfo.displayName.charAt(0).toUpperCase()}
                    </motion.div>
                  )}

                  <div className="space-y-1">
                    <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#22212A] dark:text-[#F4F3F8] inline-flex items-center justify-center gap-2 flex-wrap">
                      <span>{uploaderProfileInfo.displayName}</span>
                      {uploaderProfileInfo.isPrizeMember && <PrizeVerifiedBadge size="md" />}
                    </h1>
                    <p className="inline-flex items-center justify-center gap-1.5 text-xs sm:text-sm text-[#777584] dark:text-[#A19DB2] tabular-nums">
                      <ImageIcon className="w-3.5 h-3.5 text-[#8E89A3]" />
                      <span>
                        {isEn
                          ? `${uploaderProfileInfo.totalCount} items`
                          : `${uploaderProfileInfo.totalCount} รายการ`}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {isEn
                          ? `${uploaderProfileInfo.imageCount} Images · ${uploaderProfileInfo.videoCount} Videos`
                          : `รูปภาพ ${uploaderProfileInfo.imageCount} · วิดีโอ ${uploaderProfileInfo.videoCount}`}
                      </span>
                    </p>
                  </div>
                </div>

                {/* Centered Underlined Pinterest Navigation Tabs */}
                <div className="border-b border-[#E6E3EF]/75 dark:border-[#282438]">
                  <div
                    role="tablist"
                    aria-label={isEn ? 'Profile media tabs' : 'แท็บสื่อในโปรไฟล์'}
                    className="flex items-center justify-center gap-6 sm:gap-10"
                  >
                    {[
                      {
                        id: 'alb-all',
                        label: isEn ? 'All' : 'ทั้งหมด',
                        count: uploaderProfileInfo.totalCount,
                        icon: <LayoutGrid className="w-4 h-4" />,
                      },
                      {
                        id: 'alb-image',
                        label: isEn ? 'Images' : 'รูปภาพ',
                        count: uploaderProfileInfo.imageCount,
                        icon: <ImageIcon className="w-4 h-4" />,
                      },
                      {
                        id: 'alb-video',
                        label: isEn ? 'Videos' : 'วิดีโอ',
                        count: uploaderProfileInfo.videoCount,
                        icon: <Film className="w-4 h-4" />,
                      },
                    ].map((tab) => {
                      const active = activeAlbumId === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setActiveAlbumId(tab.id)}
                          className={`relative pb-3.5 inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                            active
                              ? 'text-[#6D4AFF] dark:text-[#B9A7FF]'
                              : 'text-[#777584] dark:text-[#A19DB2] hover:text-[#22212A] dark:hover:text-[#F4F3F8]'
                          }`}
                        >
                          {tab.icon}
                          <span>{tab.label}</span>
                          <span className="text-[11px] opacity-75 tabular-nums">({tab.count})</span>
                          {active && (
                            <motion.span
                              layoutId="pinterest-profile-tab-underline"
                              className="absolute inset-x-0 bottom-0 h-[2.5px] rounded-full bg-[#6D4AFF] dark:bg-[#B9A7FF]"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {renderMasonryGrid()}
              </motion.div>
            ) : galleryViewMode === 'search' ? (
              /* DEDICATED TRANSLUCENT GALLERY SEARCH PAGE */
              <motion.div
                key="gallery-search-view"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-5"
              >
                <div className="rounded-3xl bg-white/92 dark:bg-[#14111E]/92 border border-white/75 dark:border-[#2F284A]/80 p-5 sm:p-6 shadow-[0_18px_45px_-22px_rgba(109,74,255,0.2)] space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6D4AFF] dark:text-[#C5B6FF]">
                        <Search className="w-3.5 h-3.5" />
                        <span>PRIZE GALLERY SEARCH</span>
                      </p>
                      <h1 className="text-xl sm:text-2xl font-bold text-[#22212A] dark:text-[#F4F3F8]">
                        {isEn ? 'Search DICE Photos & Videos' : 'ค้นหารูปภาพและวิดีโอ DICE'}
                      </h1>
                    </div>
                    <button
                      type="button"
                      onClick={handleGoHomeInGallery}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#EFEAFF]/70 dark:bg-[#261E42]/70 border border-[#DFD6FF]/80 dark:border-[#392E63] text-xs font-semibold text-[#4930A8] dark:text-[#D5C9FF] hover:bg-[#E4DBFF] transition-colors cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Back to Home Feed' : 'กลับหน้าแรก Gallery'}</span>
                    </button>
                  </div>

                  <div className="relative">
                    <Search className="w-4 h-4 text-[#6D4AFF] absolute left-4 top-1/2 -translate-y-1/2" />
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={
                        isEn
                          ? 'Type member name, event title, hashtag, or photographer...'
                          : 'พิมพ์ชื่อเมมเบอร์ ชื่องาน แฮชแท็ก หรือชื่อผู้ถ่าย...'
                      }
                      className="w-full h-12 pl-11 pr-10 rounded-full bg-white/70 dark:bg-[#1B172B]/70 border border-[#DFD6FF] dark:border-[#392E63] text-sm text-[#22212A] dark:text-[#F4F3F8] focus:outline-none focus:border-[#6D4AFF] shadow-xs"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="ล้างคำค้นหา"
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#8E89A3] hover:text-[#22212A] dark:hover:text-white cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {HOT_SEARCH_TAGS.map((tag) => {
                        const active = searchQuery.trim().toLowerCase() === tag.toLowerCase();
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => {
                              setSearchQuery(active ? '' : tag);
                              recordFilterInterest(tag);
                            }}
                            className={`px-3 py-1.5 rounded-full text-[11px] font-semibold transition-colors cursor-pointer border ${
                              active
                                ? 'bg-[#6D4AFF]/90 border-[#6D4AFF] text-white'
                                : 'bg-[#EFEAFF]/70 dark:bg-[#231C3E]/70 border-[#DFD6FF]/80 dark:border-[#392E63] text-[#4930A8] dark:text-[#D5C9FF] hover:bg-[#E4DBFF]'
                            }`}
                          >
                            {tag}
                          </button>
                        );
                      })}
                    </div>

                    <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[#EFEAFF]/65 dark:bg-[#1F1A36]/65 border border-[#DFD6FF]/75 dark:border-[#382D60]">
                      {normalizedAlbums.map((album) => {
                        const active = activeAlbumId === album.id;
                        return (
                          <button
                            key={album.id}
                            type="button"
                            onClick={() => setActiveAlbumId(album.id)}
                            className={`px-3 py-1.5 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#6D4AFF] text-white shadow-xs'
                                : 'text-[#4930A8] dark:text-[#D5C9FF]'
                            }`}
                          >
                            {album.title}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <p className="text-xs text-[#777584] dark:text-[#A19DB2] tabular-nums">
                    {isEn
                      ? `Showing ${filteredItems.length} matching items`
                      : `พบสื่อที่ตรงกัน ${filteredItems.length} รายการ`}
                  </p>
                </div>

                {renderMasonryGrid()}
              </motion.div>
            ) : (
              <>
                {/* Search + "สำหรับคุณ" Pill + Member Circular Chips */}
                <div className="lg:sticky lg:top-3 z-20 rounded-2xl sm:rounded-3xl bg-white/94 dark:bg-[#14111E]/94 border border-[#E4DFF3]/90 dark:border-[#322B4A]/85 p-3 sm:p-4 shadow-[0_14px_38px_-20px_rgba(109,74,255,0.2)] space-y-3">
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                    <div className="relative flex-1 min-w-0">
                      <Search className="w-4 h-4 text-[#6D4AFF] absolute left-4 top-1/2 -translate-y-1/2" />
                      <input
                        ref={searchInputRef}
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={
                          isEn
                            ? 'Search members, events, tags, or uploader credits...'
                            : 'ค้นหาเมมเบอร์ งาน แท็ก หรือคำอธิบาย...'
                        }
                        className="w-full h-11 pl-10 pr-9 rounded-full bg-white/62 dark:bg-[#1B172B]/65 border border-[#E4DDFB] dark:border-[#342B59] text-sm text-[#22212A] dark:text-[#F4F3F8] focus:outline-none focus:border-[#6D4AFF]"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          aria-label="ล้างคำค้นหา"
                          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#8E89A3] hover:text-[#22212A] dark:hover:text-white cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    <div className="flex items-center justify-between sm:justify-start gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setForYouMode((prev) => !prev)}
                        className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 h-10 sm:h-11 px-4 rounded-full text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                          forYouMode
                            ? 'bg-[#6D4AFF]/90 border-[#6D4AFF] text-white shadow-[0_10px_24px_-10px_rgba(109,74,255,0.65)]'
                            : 'bg-[#EFEAFF]/80 dark:bg-[#251D40]/80 border-[#DFD6FF]/85 dark:border-[#3B3066] text-[#4930A8] dark:text-[#EFEAFF] hover:bg-[#E4DBFF]'
                        }`}
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                        <span>{isEn ? 'For You' : 'สำหรับคุณ'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setShuffleSeed((prev) => prev + Math.floor(Math.random() * 997) + 1)
                        }
                        title={isEn ? 'Refresh gallery feed' : 'รีเฟรชรูปภาพหน้าแรก'}
                        aria-label={isEn ? 'Refresh gallery feed' : 'รีเฟรชรูปภาพหน้าแรก'}
                        className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#EFEAFF]/80 dark:bg-[#251D40]/80 border border-[#DFD6FF]/85 dark:border-[#3B3066] text-[#4930A8] dark:text-[#EFEAFF] hover:bg-[#E4DBFF] inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
                      >
                        <RefreshCw className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Filter Rows Below Search — Compact Horizontal Scroll on Narrow Phones, Wrapped on Tablet/Desktop */}
                  <div className="space-y-2 pt-0.5">
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0 sm:flex-wrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                      {normalizedAlbums.map((album) => {
                        const active = activeAlbumId === album.id;
                        return (
                          <button
                            key={album.id}
                            type="button"
                            onClick={() => setActiveAlbumId(album.id)}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                              active
                                ? 'bg-[#6D4AFF]/90 border-[#6D4AFF] text-white shadow-xs'
                                : 'bg-[#EFEAFF]/75 dark:bg-[#231C3E]/75 border-[#DFD6FF]/80 dark:border-[#392E63] text-[#4930A8] dark:text-[#D5C9FF] hover:bg-[#E4DBFF]'
                            }`}
                          >
                            {album.id === 'alb-video' && <Film className="w-3.5 h-3.5" />}
                            {album.id === 'alb-image' && <ImageIcon className="w-3.5 h-3.5" />}
                            <span>{album.title}</span>
                            <span className="tabular-nums opacity-80">({album.photoCount})</span>
                          </button>
                        );
                      })}

                      <span className="hidden sm:inline-block h-5 w-px bg-[#DFDCEB] dark:bg-[#2E2945] mx-0.5 shrink-0" />

                      {GROUP_TAG_FILTERS.map((grp) => {
                        const active = selectedArtistOrTag === grp.id;
                        return (
                          <button
                            key={grp.id}
                            type="button"
                            onClick={() => {
                              setSelectedArtistOrTag(grp.id);
                              recordFilterInterest(grp.id);
                            }}
                            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                              active
                                ? 'bg-[#6D4AFF]/90 border-[#6D4AFF] text-white shadow-xs'
                                : 'bg-[#EFEAFF]/75 dark:bg-[#231C3E]/75 border-[#DFD6FF]/80 dark:border-[#392E63] text-[#4930A8] dark:text-[#D5C9FF] hover:bg-[#E4DBFF]'
                            }`}
                          >
                            {isEn ? grp.englishLabel : grp.label}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0 sm:flex-wrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                      {MEMBER_TAG_CHIPS.map((member) => {
                        const active = selectedArtistOrTag === member.id;
                        return (
                          <button
                            key={member.id}
                            type="button"
                            onClick={() => {
                              const nextId = selectedArtistOrTag === member.id ? 'ALL' : member.id;
                              setSelectedArtistOrTag(nextId);
                              if (nextId !== 'ALL') recordFilterInterest(nextId);
                            }}
                            className={`inline-flex items-center gap-1.5 pl-1 pr-3 py-1 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                              active
                                ? 'bg-[#6D4AFF]/90 border-[#6D4AFF] text-white shadow-xs'
                                : 'bg-white/75 dark:bg-[#1B172C]/75 border-[#DFD6FF]/80 dark:border-[#392E63] text-[#4930A8] dark:text-[#D5C9FF] hover:border-[#6D4AFF]'
                            }`}
                          >
                            {member.photo ? (
                              <img
                                src={resolveOptimizedImageUrl(member.photo, 160)}
                                alt={member.shortName}
                                loading="lazy"
                                decoding="async"
                                className="w-5 h-5 rounded-full object-cover object-top shrink-0"
                              />
                            ) : (
                              <span className="w-5 h-5 rounded-full bg-[#6D4AFF]/15 text-[10px] font-bold inline-flex items-center justify-center shrink-0">
                                {member.shortName.charAt(0)}
                              </span>
                            )}
                            <span>{member.shortName}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <AnimatePresence>
                  {uploadSuccess && (
                    <motion.div
                      key="gallery-upload-success-banner"
                      initial={{ opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      className="rounded-2xl border border-emerald-300/80 dark:border-emerald-800 bg-emerald-50/92 dark:bg-emerald-950/65 px-4 py-3 text-xs font-medium text-emerald-700 dark:text-emerald-300 flex items-center justify-between gap-3"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Sparkles className="w-4 h-4 shrink-0" />
                        <span>{uploadSuccess}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setUploadSuccess(null)}
                        className="text-emerald-700 dark:text-emerald-300 hover:opacity-70 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>

                {renderMasonryGrid()}
                <PageCustomBlocks pageKey="gallery" onNavigate={onNavigate} />
              </>
            )}
          </div>
        </div>

        {renderModals()}
      </div>
    );
  }

  // EMBEDDED HOMEPAGE SECTION PREVIEW MODE (fallback)
  return (
    <section
      id="gallery"
      className="py-9 sm:py-16 border-t border-[#E6E3EF] dark:border-[#282438] bg-[#F7F7FA] dark:bg-[#110F19]"
    >
      <div className="max-w-7xl mx-auto px-3.5 sm:px-6 space-y-6 sm:space-y-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 sm:gap-5">
          <div className="space-y-1.5 max-w-2xl">
            <p className="inline-flex items-center gap-2 text-[11px] sm:text-xs font-semibold tracking-wider text-amber-600 dark:text-amber-400">
              <DiceMark className="w-3.5 h-3.5 sm:w-4 sm:h-4" pips={5} colorful />
              <span>VISUAL ARCHIVE &amp; PRIZE COMMUNITY GALLERY</span>
            </p>
            <h1 className="text-xl sm:text-3xl font-bold tracking-tight text-[#22212A] dark:text-[#F4F3F8]">
              {isEn ? "Share & Explore DICE Moments Together" : 'มาแบ่งปันโมเมนต์น่ารัก ๆ ของน้องไดซ์กันค้าบ'}
            </h1>
            <p className="text-xs sm:text-sm text-[#777584] dark:text-[#A19DB2]">
              {isEn
                ? "Nong Web-PRIZE collected live photos and short clips shared by P'PRIZE across the community."
                : 'น้องเว็บไพรซ์รวมรูปภาพและคลิปโมเมนต์ที่พี่ไพรซ์แบ่งปันไว้มาให้เซฟและรับชมกันครบทั้ง Image & Video เลยค้าบ'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            <button
              type="button"
              onClick={openUploadExperience}
              className="inline-flex items-center gap-1.5 px-4 py-2 sm:px-5 sm:py-2.5 rounded-full bg-[#6D4AFF] hover:bg-[#5B35F0] text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{isEn ? 'Upload Media' : 'เพิ่มรูปภาพ / วิดีโอ'}</span>
            </button>
            {onOpenFullPage && (
              <button
                type="button"
                onClick={onOpenFullPage}
                className="px-4 py-2 sm:px-5 sm:py-2.5 rounded-full border border-[#DFD6FF]/85 dark:border-[#392E63] bg-[#EFEAFF]/80 dark:bg-[#251D40]/80 text-xs font-semibold text-[#4930A8] dark:text-[#EFEAFF] hover:bg-[#E4DBFF] transition-colors cursor-pointer whitespace-nowrap"
              >
                {isEn ? 'Open Full Gallery →' : 'เปิดหน้าต่างแกลเลอรีเต็ม →'}
              </button>
            )}
          </div>
        </div>

        {renderMasonryGrid()}
      </div>

      {renderModals()}
    </section>
  );
}
