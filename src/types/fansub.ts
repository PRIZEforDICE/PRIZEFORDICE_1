export type FansubCategory =
  | 'VARIETY'
  | 'BEHIND THE SCENES'
  | 'INTERVIEWS'
  | 'SPECIAL CONTENT'
  | 'SHORT CLIPS'
  | 'LIVE'
  | 'SPECIAL';

export type FansubSubLang = 'TH' | 'EN';

export interface FansubSubtitleTracks {
  th?: string;
  en?: string;
}

export interface FansubVideo {
  id: string;
  slug: string;
  title: string;
  description: string;
  youtubeUrl: string;
  youtubeId: string;
  thumbnailUrl: string;
  publishedDate: string; // YYYY-MM-DD
  category: FansubCategory;
  subtitles: FansubSubLang[];
  subtitleTracks?: FansubSubtitleTracks;
  translatorNote?: string;
  duration?: string;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FansubVideoPayload {
  title: string;
  description: string;
  youtubeUrl: string;
  thumbnailUrl?: string;
  publishedDate: string;
  category: FansubCategory;
  subtitles: FansubSubLang[];
  subtitleTracks?: FansubSubtitleTracks;
  translatorNote?: string;
  duration?: string;
  isPublished: boolean;
}
