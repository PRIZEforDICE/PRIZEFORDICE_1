export type PublishStatus = 'published' | 'draft' | 'scheduled' | 'archived';

export type NewsCategory =
  | 'Official News'
  | 'Announcement'
  | 'Event News'
  | 'Update'
  | 'News'
  | 'Other';

export interface NewsItem {
  id: string;
  slug: string;
  title: string;
  category: NewsCategory;
  publishedAt: string;
  displayDate: string;
  readTime: string;
  description: string;
  content: string[];
  coverImage?: string;
  editorialPlateVariant?: 'typography' | 'prism' | 'broadcast';
  author: string;
  tags: string[];
  sourceName?: string;
  sourceUrl?: string;
  isFeatured: boolean;
  status: PublishStatus;
  likesCount?: number;
  viewsCount?: number;
  seoTitle?: string;
  seoDescription?: string;
}

export type EventType =
  | 'Online'
  | 'Onsite'
  | 'Concert'
  | 'Fan Meeting'
  | 'Event'
  | 'Broadcast'
  | 'Interview'
  | 'Performance'
  | 'Other';

export type ScheduleMode = 'Online' | 'Onsite';

export function normalizeScheduleMode(eventType?: string): ScheduleMode {
  if (!eventType) return 'Onsite';
  const normalized = eventType.trim().toLowerCase();
  if (normalized === 'online' || normalized === 'broadcast') return 'Online';
  return 'Onsite';
}

export type EventStatus =
  | 'Confirmed'
  | 'Upcoming'
  | 'Postponed'
  | 'Cancelled'
  | 'Completed'
  | 'TBA';

export type ScheduleTimeBucket = 'today' | 'this-week' | 'upcoming';

export interface ScheduleEvent {
  id: string;
  title: string;
  date: string;
  dayOfMonth: number;
  dayNumber: string;
  monthShort: string;
  weekdayShort: string;
  startTime: string;
  endTime?: string;
  timeDisplay: string;
  isUpdate?: boolean;
  timezone: string;
  location: string;
  eventType: EventType;
  accessType: 'Open Event' | 'Ticket / Closed' | 'Broadcast / Online';
  description: string;
  relatedArtist: string;
  artistTokens: string[];
  posterImage?: string;
  posterTheme?: 'purple' | 'midnight' | 'plum' | 'lilac';
  officialLink?: string;
  streamingLink?: string;
  ticketLink?: string;
  status: EventStatus;
  timeBucket: ScheduleTimeBucket;
  isPinned?: boolean;
  isFeatured?: boolean;
  seoTitle?: string;
  seoDescription?: string;
}

export type WorkSectionSlug = 'music' | 'albums';

export type WorkCategory =
  | 'All Song'
  | 'Album'
  | 'เพลง'
  | 'Songs'
  | 'อัลบั้ม'
  | 'Albums';

export type DiceSectionSlug = 'members' | 'about' | 'information' | 'gallery';

export interface DiceCategoryBlock {
  slug: DiceSectionSlug;
  label: string;
  englishLabel: string;
  description: string;
  href: string;
  coverImage?: string;
  images?: string[];
}

export const LOCKED_COPYRIGHT = 'Copyright © 2026 prizefordice.com. All Rights Reserved.';

export interface WorkCategoryBlock {
  slug: WorkSectionSlug;
  label: WorkCategory;
  englishLabel: string;
  description: string;
  href: string;
  accentCount: string;
  coverImage?: string;
  images?: string[];
}

export interface WorkTrackItem {
  number: number;
  title: string;
  linkUrl?: string;
  note?: string;
}

export interface WorkItem {
  id: string;
  title: string;
  subtitle: string;
  category: WorkCategory;
  categorySlug: WorkSectionSlug;
  releaseDate: string;
  durationOrFormat: string;
  description: string;
  relatedArtist: string;
  thumbnail?: string;
  images?: string[];
  visualVariant?: 'vinyl' | 'stage-schematic' | 'broadcast-frame' | 'editorial-score';
  accentNumber?: string;
  externalUrl: string;
  platformLabel: string;
  credits: string[];
  tracklist?: WorkTrackItem[];
  isFeatured: boolean;
  featuredOnHome?: boolean;
}

export interface GalleryAlbum {
  id: string;
  title: string;
  slug: string;
  date: string;
  photoCount: number;
}

export interface GalleryMediaAsset {
  url: string;
  mediaKind: 'image' | 'video';
}

export interface GalleryComment {
  id: string;
  galleryItemId: string;
  authorId: string;
  authorName: string;
  authorAvatar?: string;
  isVerifiedMember?: boolean;
  text: string;
  createdAt: number;
}

export interface GalleryItem {
  id: string;
  albumId: string;
  albumTitle: string;
  title: string;
  caption: string;
  date: string;
  category: string;
  relatedArtist: string;
  image?: string;
  mediaItems?: GalleryMediaAsset[];
  plateVariant?: 'monograph-frame' | 'contact-sheet' | 'program-plate';
  aspectClass: 'tall' | 'wide' | 'square';
  sourceCredit: string;
  sourceUrl?: string;
  exifMeta: string;
  mediaKind?: 'image' | 'video';
  tags?: string[];
  isFanUpload?: boolean;
  uploadedById?: string;
  uploadedByName?: string;
  uploadedByAvatar?: string;
  uploadedAt?: number;
  likesCount?: number;
  sharesCount?: number;
  commentsCount?: number;
}

export interface ArtistMember {
  id: string;
  stageName: string;
  fullName: string;
  thaiName: string;
  position: string;
  unit?: 'DICEBLUE' | 'DICERED' | 'DICE';
  hashtag?: string;
  photo?: string;
  trainingStartDate?: string;
  birthday: string;
  birthYear: string;
  weight?: string;
  height?: string;
  bloodType?: string;
  zodiac?: string;
  education?: string;
  xHandle?: string;
  igHandle?: string;
  tiktokHandle?: string;
  birthDateIso?: string;
  dataAsOf?: string;
  biography?: string;
  signatureNumber: number;
  officialLinks: { label: string; url: string }[];
}

export const OFFICIAL_DICE_TAGS = [
  '#DICE_SONRAY',
  '#DICERED',
  '#DICEBLUE',
] as const;

export const MEMBER_HASHTAGS: Record<string, string> = {
  'mem-min': '#MINthanakrit',
  'mem-alex': '#ALEXbuckland',
  'mem-jay': '#JAYkansopon',
  'mem-apo': '#APOwachirakon',
  'mem-jisang': '#JISANGakira',
  'mem-obo': '#OBOaphinat',
  'mem-cheese': '#CHEESEchayapol',
  'mem-maddoc': '#MADDOCdavies',
  'mem-otto': '#OTTOsippavitch',
  'mem-frame': '#FRAMEtanannat',
};

export const ALL_MEMBER_HASHTAGS = Object.values(MEMBER_HASHTAGS);

export interface FanMemberUser {
  id: string;
  displayName: string;
  email: string;
  provider?: 'email' | 'google' | 'x';
  googleEmail?: string;
  xUsername?: string;
  linkedProviders?: ('email' | 'google' | 'x')[];
  avatarUrl?: string;
  lastRenamedAt?: number;
  nextRenameAt?: number;
  hasRecoveryKey?: boolean;
  createdAt?: number;
}

/**
 * Pure image banner (no text overlay) linking directly to Admin-configured platform URL
 */
export interface HeroBannerItem {
  id: string;
  image: string;
  imageAlt: string;
  linkUrl: string;
  platformName: string;
  order: number;
  isActive: boolean;
}

/**
 * TODAY UPDATE card matching overlapping glass card + featured right visual layout
 */
export interface TodayUpdateItem {
  id: string;
  tags: string[];
  title: string;
  summary: string;
  authorName: string;
  authorAvatar: string;
  publishedDate: string;
  readTime: string;
  likesCount: number;
  viewsCount: number;
  image: string;
  imageAlt: string;
  linkUrl: string;
  videoUrl?: string;
  mediaType?: 'image' | 'video';
}

export interface AnnouncementItem {
  id: string;
  label: string;
  message: string;
  date: string;
  targetSectionId: string;
  isPinned: boolean;
}

export type HomepageSectionType =
  | 'hero'
  | 'today-update'
  | 'little-galaxy'
  | 'dice-roll'
  | 'schedule'
  | 'news'
  | 'works'
  | 'information';

export interface HomepageSectionConfig {
  id: HomepageSectionType;
  title: string;
  description: string;
  visible: boolean;
  order: number;
}

export interface NavSubLink {
  id: string;
  label: string;
  description?: string;
  href: string;
  isVisible: boolean;
}

export interface MegaMenuColumn {
  id: string;
  heading: string;
  englishHeading: string;
  href: string;
  hasSubLinks: boolean;
  links: NavSubLink[];
}

export interface MegaMenuSpotlight {
  id: string;
  category: string;
  date: string;
  title: string;
  thumbnail?: string;
  targetSection: string;
  targetId?: string;
}

export interface NavMenuItem {
  id: string;
  label: string;
  href: string;
  order: number;
  isVisible: boolean;
  hasMegaMenu: boolean;
}

export interface AboutHighlightItem {
  id: string;
  title: string;
  detail: string;
}

export interface ContactChannelItem {
  id: string;
  label: string;
  value: string;
  href?: string;
}

export type EditablePageKey =
  | 'today-update'
  | 'little-galaxy'
  | 'dice-roll'
  | 'schedule'
  | 'news'
  | 'works'
  | 'dice'
  | 'information'
  | 'prize-guide'
  | 'gallery'
  | 'extension'
  | 'about'
  | 'contact'
  | 'help'
  | 'status'
  | 'disclaimer'
  | 'copyright'
  | 'roadmap'
  | 'letter-to-sonray';

export type CmsTranslationsMap = Record<string, Record<string, string>>;

export interface PageOverrideConfig {
  eyebrow?: string;
  heading?: string;
  subtitle?: string;
  description?: string;
  isHidden?: boolean;
}

export interface CustomPageBlock {
  id: string;
  pageKey: EditablePageKey;
  title: string;
  body: string;
  badge?: string;
  image?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  accent?: 'purple' | 'blue' | 'rose' | 'emerald' | 'amber';
  order: number;
  isVisible: boolean;
}

export interface MaintenanceModeConfig {
  enabled: boolean;
  title: string;
  message: string;
  completionTimeText: string;
  targetHourBkk: number;
  targetMinuteBkk: number;
}

export interface SiteSettings {
  websiteName: string;
  websiteLogo: string;
  artistLogo: string;
  artistGroupName: string;
  labelName: string;
  tagline: string;
  subtitle: string;
  description: string;
  copyright: string;
  contactEmail: string;
  socialLinks: { label: string; handle: string; url: string }[];
  aboutWebsite?: {
    eyebrow: string;
    heading: string;
    lead: string;
    story: string;
    highlights: AboutHighlightItem[];
  };
  contactPage?: {
    eyebrow: string;
    heading: string;
    subtitle: string;
    note: string;
    channels: ContactChannelItem[];
  };
  maintenanceMode?: MaintenanceModeConfig;
  pageOverrides?: Record<string, PageOverrideConfig>;
  customBlocks?: CustomPageBlock[];
}

export type ExtensionSlug =
  | 'dice-chart'
  | 'dice-live-count'
  | 'fansub';

export interface DiceChartEntry {
  id: string;
  rank: number;
  previousRank: number;
  peakRank: number;
  weeksOnChart: number;
  songTitle: string;
  albumOrEra: string;
  platform: 'T-POP Stage' | 'Spotify TH' | 'Apple Music TH' | 'YouTube Music';
  score: number;
  dailyStreamsLabel: string;
  releaseYear: string;
  externalUrl: string;
}

export interface DiceLiveCounterItem {
  id: string;
  title: string;
  platform: 'YouTube MV' | 'Spotify' | 'TikTok' | 'Instagram' | 'X (Twitter)';
  subtitle: string;
  baseCount: number;
  perSecondRate: number;
  nextMilestone: number;
  milestoneLabel: string;
  externalUrl: string;
}

export interface DiceRollPick {
  id: string;
  face: number;
  category: string;
  title: string;
  note: string;
  targetPath: string;
  ctaLabel: string;
  accentImage?: string;
}

export type PrizeGuideAccentTheme =
  | 'purple'
  | 'blue'
  | 'rose'
  | 'violet'
  | 'amber'
  | 'emerald';

export interface PrizeGuideBannerItem {
  id: string;
  title: string;
  titleEn?: string;
  cta: string;
  ctaEn?: string;
  href: string;
  image: string;
  accentTheme: PrizeGuideAccentTheme;
  isVisible: boolean;
}

export interface PrizeGuideDirectoryLink {
  id: string;
  label: string;
  handle: string;
  url: string;
  platform?: string;
}

export interface PrizeGuideEmailEntry {
  id: string;
  department: string;
  email: string;
  note?: string;
}

export interface PrizeGuideDirectoryConfig {
  showDirectory?: boolean;
  membersHeading?: string;
  channelsHeading?: string;
  sonrayHeading?: string;
  groupSocials?: PrizeGuideDirectoryLink[];
  youtubeChannels: PrizeGuideDirectoryLink[];
  streamingPlatforms: PrizeGuideDirectoryLink[];
  sonrayEmails: PrizeGuideEmailEntry[];
}

export interface PrizeGuideConfig {
  heroBannerImage: string;
  heroBannerAlt: string;
  banners: PrizeGuideBannerItem[];
  showDocumentary: boolean;
  documentaryButtonLabel: string;
  documentaryUrl: string;
  documentaryMembersImage: string;
  directory?: PrizeGuideDirectoryConfig;
}

export type FaqCategory =
  | 'general'
  | 'account'
  | 'schedule'
  | 'gallery'
  | 'guide'
  | 'tools';

export interface FaqItem {
  id: string;
  category?: FaqCategory | string;
  question: string;
  questionEn?: string;
  answer: string;
  answerEn?: string;
  order: number;
  isVisible: boolean;
}

export type SystemNoticeType =
  | 'announcement'
  | 'update'
  | 'incident'
  | 'maintenance'
  | 'reopened';

export type SystemNoticeSeverity = 'info' | 'success' | 'warning' | 'critical';

export interface SystemNoticeItem {
  id: string;
  type: SystemNoticeType;
  severity: SystemNoticeSeverity;
  title: string;
  titleEn?: string;
  summary: string;
  summaryEn?: string;
  date: string;
  isPinned?: boolean;
  isVisible: boolean;
}

export type ChangelogCategory = 'release' | 'feature' | 'fix' | 'security';

export interface ChangelogEntry {
  id: string;
  version: string;
  date: string;
  title: string;
  titleEn?: string;
  category: ChangelogCategory;
  items: string[];
  itemsEn?: string[];
  isVisible: boolean;
}

export interface CustomNotificationItem {
  id: string;
  badge: string;
  badgeEn?: string;
  title: string;
  titleEn?: string;
  meta: string;
  metaEn?: string;
  href: string;
  isPinned?: boolean;
  isVisible: boolean;
  createdAt?: string;
}

export interface NotificationItemOverride {
  badge?: string;
  badgeEn?: string;
  title?: string;
  titleEn?: string;
  meta?: string;
  metaEn?: string;
  href?: string;
  isPinned?: boolean;
}

export interface NotificationCenterConfig {
  enabled: boolean;
  headerTitle: string;
  headerTitleEn?: string;
  showTodayUpdates: boolean;
  maxTodayUpdates: number;
  showSchedules: boolean;
  maxSchedules: number;
  showNews: boolean;
  maxNews: number;
  showSystemNotices: boolean;
  maxSystemNotices: number;
  excludedAutoIds: string[];
  customItems: CustomNotificationItem[];
  autoOverrides?: Record<string, NotificationItemOverride>;
  lastUpdatedOverride?: string;
}

