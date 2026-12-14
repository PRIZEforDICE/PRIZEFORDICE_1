import { Language } from '../context/LanguageContext';
import { FEATURE_FLAGS } from '../config/features';
import { megaMenuColumns } from '../data/navigation';

type EnTranslationsModule = typeof import('../data/enTranslations');
let enTranslationsCache: EnTranslationsModule | null = null;
let enTranslationsPromise: Promise<EnTranslationsModule> | null = null;

export function getLoadedEnTranslations(): EnTranslationsModule | null {
  return enTranslationsCache;
}

export async function loadEnTranslationsModule(): Promise<EnTranslationsModule> {
  if (enTranslationsCache) return enTranslationsCache;
  if (!enTranslationsPromise) {
    enTranslationsPromise = import('../data/enTranslations').then((mod) => {
      enTranslationsCache = mod;
      return mod;
    });
  }
  return enTranslationsPromise;
}
import {
  ArtistMember,
  EventType,
  FaqItem,
  GalleryItem,
  NewsCategory,
  NewsItem,
  ScheduleEvent,
  ScheduleTimeBucket,
  WorkItem,
  WorkSectionSlug,
} from '../types/cms';
import { cmsStore } from './cmsStore';

export interface SearchResultGroup {
  news: NewsItem[];
  schedules: ScheduleEvent[];
  works: WorkItem[];
  gallery: GalleryItem[];
  artists: ArtistMember[];
  faqs: FaqItem[];
}

export const contentRepository = {
  getSiteSettings() {
    return cmsStore.getSiteSettings();
  },

  getNavigation() {
    const filteredMegaColumns = megaMenuColumns.map((col) => ({
      ...col,
      links: col.links.filter((l) => l.isVisible),
    }));
    return {
      menuItems: [...cmsStore.getMenus()]
        .filter((item) => item.isVisible)
        .sort((a, b) => a.order - b.order),
      megaMenuColumns: filteredMegaColumns,
      megaMenuSpotlights: cmsStore.getSpotlights(),
    };
  },

  getHomepageConfig() {
    return {
      sections: [...cmsStore.getHomepageSections()]
        .filter((section) => section.visible)
        .sort((a, b) => a.order - b.order),
      heroBanners: cmsStore.getHeroBanners().filter((b) => b.isActive),
      todayUpdates: cmsStore.getTodayUpdates(),
      dicePicks: cmsStore.getDicePicks(),
    };
  },

  getPrizeGuideConfig() {
    return cmsStore.getPrizeGuideConfig();
  },

  getPublishedNews(category?: NewsCategory | 'All') {
    const published = cmsStore.getNews().filter((item) => item.status === 'published');
    if (!category || category === 'All') {
      return published;
    }
    return published.filter((item) => item.category === category);
  },

  getSchedules(options?: {
    bucket?: ScheduleTimeBucket | 'all';
    eventType?: EventType | 'All';
    artistToken?: string;
  }) {
    let result = [...cmsStore.getSchedules()];
    if (options?.bucket && options.bucket !== 'all') {
      result = result.filter((ev) => ev.timeBucket === options.bucket);
    }
    if (options?.eventType && options.eventType !== 'All') {
      result = result.filter((ev) => ev.eventType === options.eventType);
    }
    if (options?.artistToken && options.artistToken !== 'ALL') {
      result = result.filter((ev) => ev.artistTokens.includes(options.artistToken!));
    }
    return result;
  },

  getWorkCategoryBlocks() {
    return cmsStore.getWorkCategoryBlocks();
  },

  getWorks(categorySlug?: WorkSectionSlug | 'all') {
    const allWorks = cmsStore.getWorks();
    if (!categorySlug || categorySlug === 'all') {
      return allWorks;
    }
    return allWorks.filter((work) => work.categorySlug === categorySlug);
  },

  getGallery(albumId?: string) {
    const allItems = cmsStore.getGalleryItems();
    const rawAlbums = cmsStore.getGalleryAlbums();
    const albums = rawAlbums.map((alb) => ({
      ...alb,
      photoCount:
        alb.id === 'alb-all'
          ? allItems.length
          : allItems.filter((item) => item.albumId === alb.id).length,
    }));
    const items =
      !albumId || albumId === 'alb-all'
        ? allItems
        : allItems.filter((item) => item.albumId === albumId);
    return {
      albums,
      items,
    };
  },

  getArtistInformation() {
    return {
      members: cmsStore.getArtists(),
      facts: cmsStore.getArtistFacts(),
    };
  },

  getDiceCategoryBlocks() {
    return cmsStore.getDiceCategoryBlocks();
  },

  getChartEntries() {
    return cmsStore.getCharts();
  },

  getLiveCounters() {
    return cmsStore.getLiveCounters();
  },

  getFaqs(includeHidden = false): FaqItem[] {
    const list = cmsStore.getFaqs();
    return includeHidden ? list : list.filter((item) => item.isVisible !== false);
  },

  searchAll(query: string, lang: Language = 'th'): SearchResultGroup {
    const rawNews = cmsStore.getNews().filter((n) => n.status === 'published');
    const rawSchedules = cmsStore.getSchedules();
    const rawWorks = cmsStore.getWorks();
    const rawGallery = FEATURE_FLAGS.galleryEnabled ? cmsStore.getGalleryItems() : [];
    const rawArtists = cmsStore.getArtists();
    const rawFaqs = cmsStore.getFaqs().filter((f) => f.isVisible !== false);

    const tr = enTranslationsCache;
    const enNews = tr ? tr.localizeNewsItems(rawNews, 'en') : rawNews;
    const enSchedules = tr ? tr.localizeSchedules(rawSchedules, 'en') : rawSchedules;
    const enWorks = tr ? tr.localizeWorkItems(rawWorks, 'en') : rawWorks;
    const enGallery = tr
      ? tr.localizeGallery({ albums: [], items: rawGallery }, 'en').items
      : rawGallery;
    const enArtists = tr ? tr.localizeMembers(rawArtists, 'en') : rawArtists;

    const newsList = lang !== 'th' ? enNews : rawNews;
    const schedulesList = lang !== 'th' ? enSchedules : rawSchedules;
    const worksList = lang !== 'th' ? enWorks : rawWorks;
    const galleryList = lang !== 'th' ? enGallery : rawGallery;
    const artistsList = lang !== 'th' ? enArtists : rawArtists;

    const q = query.trim().toLowerCase();
    if (!q) {
      return {
        news: newsList.slice(0, 2),
        schedules: schedulesList.slice(0, 3),
        works: worksList.slice(0, 2),
        gallery: galleryList.slice(0, 2),
        artists: artistsList.slice(0, 3),
        faqs: rawFaqs.slice(0, 2),
      };
    }

    return {
      news: newsList.filter((_, idx) => {
        const th = rawNews[idx];
        const en = enNews[idx];
        return [th, en].some(
          (item) =>
            item.title.toLowerCase().includes(q) ||
            item.description.toLowerCase().includes(q) ||
            item.category.toLowerCase().includes(q) ||
            item.tags.some((t) => t.toLowerCase().includes(q))
        );
      }),
      schedules: schedulesList.filter((_, idx) => {
        const th = rawSchedules[idx];
        const en = enSchedules[idx];
        return [th, en].some(
          (item) =>
            item.title.toLowerCase().includes(q) ||
            item.location.toLowerCase().includes(q) ||
            item.eventType.toLowerCase().includes(q) ||
            item.relatedArtist.toLowerCase().includes(q) ||
            item.description.toLowerCase().includes(q)
        );
      }),
      works: worksList.filter((_, idx) => {
        const th = rawWorks[idx];
        const en = enWorks[idx];
        return [th, en].some(
          (item) =>
            item.title.toLowerCase().includes(q) ||
            item.subtitle.toLowerCase().includes(q) ||
            item.category.toLowerCase().includes(q) ||
            item.description.toLowerCase().includes(q) ||
            (item.tracklist?.some((t) => t.title.toLowerCase().includes(q)) ?? false)
        );
      }),
      gallery: galleryList.filter((_, idx) => {
        const th = rawGallery[idx];
        const en = enGallery[idx];
        return [th, en].some(
          (item) =>
            item.title.toLowerCase().includes(q) ||
            item.caption.toLowerCase().includes(q) ||
            item.albumTitle.toLowerCase().includes(q) ||
            item.relatedArtist.toLowerCase().includes(q) ||
            (item.tags?.some((t) => t.toLowerCase().includes(q)) ?? false)
        );
      }),
      artists: artistsList.filter((_, idx) => {
        const th = rawArtists[idx];
        const en = enArtists[idx];
        return [th, en].some(
          (item) =>
            item.stageName.toLowerCase().includes(q) ||
            item.fullName.toLowerCase().includes(q) ||
            item.thaiName.toLowerCase().includes(q) ||
            item.position.toLowerCase().includes(q) ||
            (item.hashtag?.toLowerCase().includes(q) ?? false) ||
            (item.unit?.toLowerCase().includes(q) ?? false) ||
            (item.education?.toLowerCase().includes(q) ?? false)
        );
      }),
      faqs: rawFaqs.filter(
        (faq) =>
          faq.question.toLowerCase().includes(q) ||
          faq.answer.toLowerCase().includes(q) ||
          (faq.questionEn?.toLowerCase().includes(q) ?? false) ||
          (faq.answerEn?.toLowerCase().includes(q) ?? false) ||
          (faq.category?.toLowerCase().includes(q) ?? false)
      ),
    };
  },
};

