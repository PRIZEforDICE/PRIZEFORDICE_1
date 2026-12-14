import { Calendar, HelpCircle, Image as ImageIcon, Newspaper, PlayCircle, Search, User } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import {
  contentRepository,
  getLoadedEnTranslations,
  loadEnTranslationsModule,
} from '../services/contentRepository';
import { GalleryItem, NewsItem, ScheduleEvent, WorkItem } from '../types/cms';
import { DiceMark, DicePrismStrip } from './DiceMark';

interface SearchPageProps {
  onSelectNews: (item: NewsItem) => void;
  onSelectSchedule: (item: ScheduleEvent) => void;
  onSelectWork: (item: WorkItem) => void;
  onSelectGallery: (item: GalleryItem) => void;
  onNavigate: (path: string) => void;
}

type TabKey = 'all' | 'news' | 'schedules' | 'works' | 'gallery' | 'artists' | 'faqs';

export function SearchPage({
  onSelectNews,
  onSelectSchedule,
  onSelectWork,
  onSelectGallery,
  onNavigate,
}: SearchPageProps) {
  const { lang, isEn } = useLanguage();
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState<TabKey>('all');
  const [enReady, setEnReady] = useState(() => Boolean(getLoadedEnTranslations()));

  useEffect(() => {
    if (enReady) return;
    let active = true;
    void loadEnTranslationsModule().then(() => {
      if (active) setEnReady(true);
    });
    return () => {
      active = false;
    };
  }, [enReady]);

  const results = useMemo(() => {
    void enReady;
    return contentRepository.searchAll(query, lang);
  }, [query, lang, enReady]);

  const total =
    results.news.length +
    results.schedules.length +
    results.works.length +
    results.gallery.length +
    results.artists.length +
    results.faqs.length;

  const suggestions = ['#DICE_SONRAY', '#DICERED', '#DICEBLUE', '#MINthanakrit', '#MADDOCdavies', '#DICESCHEDULE'];

  const tabs: { id: TabKey; label: string; count: number }[] = [
    { id: 'all', label: isEn ? 'All' : 'ทั้งหมด', count: total },
    { id: 'news', label: isEn ? 'News' : 'ข่าวสาร', count: results.news.length },
    { id: 'schedules', label: isEn ? 'Schedule' : 'ตารางงาน', count: results.schedules.length },
    { id: 'works', label: isEn ? 'Works' : 'ผลงาน', count: results.works.length },
    { id: 'gallery', label: isEn ? 'Gallery' : 'คลังภาพ', count: results.gallery.length },
    { id: 'artists', label: isEn ? 'DICE Members' : 'สมาชิก DICE', count: results.artists.length },
    { id: 'faqs', label: isEn ? 'FAQ' : 'คำถามที่พบบ่อย', count: results.faqs.length },
  ];

  return (
    <section className="pt-20 sm:pt-28 pb-12 sm:pb-16">
      <div className="max-w-5xl mx-auto px-3.5 sm:px-6 space-y-5 sm:space-y-8">
        <div className="space-y-1.5 sm:space-y-2">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <p className="inline-flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-semibold tracking-wider text-fuchsia-600 dark:text-fuchsia-400">
              <DiceMark className="w-3.5 h-3.5 sm:w-4 sm:h-4" pips={4} colorful />
              <span>GLOBAL SEARCH</span>
            </p>
            <DicePrismStrip size="xs" />
          </div>
          <h1 className="text-xl sm:text-3xl font-bold tracking-tight">
            {isEn ? "Search Anything DICE with Nong Web-PRIZE" : 'อยากหาอะไรเกี่ยวกับน้องไดซ์ น้องเว็บไพรซ์ช่วยค้นหาให้ค้าบ'}
          </h1>
          <p className="text-xs sm:text-sm text-[#777584] dark:text-[#A19DB2]">
            {isEn
              ? 'Search news, #DICESCHEDULE events, songs, albums, shows, photo gallery, and all 10 members in one place.'
              : 'พิมพ์หาข่าวสาร ตารางงาน #DICESCHEDULE เพลง อัลบั้ม คลังภาพ หรือชื่อเมมเบอร์ทั้ง 10 คนได้เลยค้าบ'}
          </p>
        </div>

        {/* Search Box */}
        <div className="rounded-2xl sm:rounded-3xl bg-white/78 dark:bg-[#15131E]/78 backdrop-blur-xl border border-[#E6E3EF] dark:border-[#2C2645] p-3.5 sm:p-5 space-y-3.5 sm:space-y-4 shadow-[0_16px_44px_-24px_rgba(109,74,255,0.22)]">
          <div className="flex items-center gap-3 px-4 h-12 rounded-full bg-[#F5F2FF]/80 dark:bg-[#0D0C12]/80 border border-[#6D4AFF]/20 dark:border-[#9E87FF]/25 focus-within:border-[#6D4AFF] backdrop-blur-md transition-colors">
            <Search className="w-5 h-5 text-[#6D4AFF] shrink-0" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                isEn
                  ? 'Type a song title, show, venue, or member name...'
                  : 'พิมพ์คำค้นหา เช่น ชื่อเพลง, ชื่อรายการ, สถานที่, หรือชื่อสมาชิก...'
              }
              className="w-full bg-transparent text-sm sm:text-base focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-[#777584] dark:text-[#A19DB2]">
              {isEn ? 'Popular:' : 'คำค้นยอดนิยม:'}
            </span>
            {suggestions.map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => setQuery(term)}
                className="text-xs px-3 py-1.5 rounded-full bg-[#EFEAFF]/75 dark:bg-[#2A214B]/70 hover:bg-[#E2D8FF]/95 dark:hover:bg-[#372B63]/90 text-[#4930A8] dark:text-[#EFEAFF] border border-[#6D4AFF]/25 dark:border-[#9E87FF]/30 backdrop-blur-md font-medium transition-all cursor-pointer whitespace-nowrap"
              >
                {term}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pt-1">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-all backdrop-blur-md border ${
                  activeTab === tab.id
                    ? 'bg-[#6D4AFF]/88 text-white border-[#6D4AFF] shadow-xs'
                    : 'bg-[#EFEAFF]/65 dark:bg-[#241C40]/65 text-[#4930A8] dark:text-[#D5C9FF] border-[#6D4AFF]/20 hover:bg-[#E2D8FF]/90 dark:hover:bg-[#332758]'
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            ))}
          </div>
        </div>

        {/* Results */}
        <div className="space-y-6">
          {total === 0 ? (
            <div className="rounded-2xl border border-[#E6E3EF] dark:border-[#282438] p-12 text-center text-sm text-[#777584] dark:text-[#A19DB2]">
              {isEn ? `No results found for “${query}”` : `ไม่พบข้อมูลที่ตรงกับ “${query}”`}
            </div>
          ) : (
            <>
              {(activeTab === 'all' || activeTab === 'schedules') &&
                results.schedules.length > 0 && (
                  <div className="space-y-2.5">
                    <h2 className="text-xs font-semibold text-[#777584] dark:text-[#A19DB2]">
                      {isEn ? 'Schedule' : 'ตารางงาน'} ({results.schedules.length})
                    </h2>
                    <div className="rounded-2xl border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#15131E] divide-y divide-[#E6E3EF] dark:divide-[#282438]">
                      {results.schedules.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onSelectSchedule(item)}
                          className="w-full p-4 flex items-start gap-3 text-left hover:bg-[#F8F5FF] dark:hover:bg-[#1E1933] transition-colors cursor-pointer"
                        >
                          <Calendar className="w-4 h-4 text-[#6D4AFF] shrink-0 mt-0.5" />
                          <div>
                            <p className="text-sm font-semibold">{item.title}</p>
                            <p className="text-xs text-[#777584] dark:text-[#A19DB2] mt-0.5 tabular-nums">
                              {item.dayNumber} {item.monthShort} · {item.timeDisplay} · {item.relatedArtist}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

              {(activeTab === 'all' || activeTab === 'news') && results.news.length > 0 && (
                <div className="space-y-2.5">
                  <h2 className="text-xs font-semibold text-[#777584] dark:text-[#A19DB2]">
                    {isEn ? 'News' : 'ข่าวสาร'} ({results.news.length})
                  </h2>
                  <div className="rounded-2xl border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#15131E] divide-y divide-[#E6E3EF] dark:divide-[#282438]">
                    {results.news.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onSelectNews(item)}
                        className="w-full p-4 flex items-start gap-3 text-left hover:bg-[#F8F5FF] dark:hover:bg-[#1E1933] transition-colors cursor-pointer"
                      >
                        <Newspaper className="w-4 h-4 text-[#6D4AFF] shrink-0 mt-0.5" />
                        <div>
                          <p className="text-sm font-semibold">{item.title}</p>
                          <p className="text-xs text-[#777584] dark:text-[#A19DB2] mt-0.5">
                            {item.category} · {item.displayDate}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {(activeTab === 'all' || activeTab === 'works') && results.works.length > 0 && (
                <div className="space-y-2.5">
                  <h2 className="text-xs font-semibold text-[#777584] dark:text-[#A19DB2]">
                    {isEn ? 'Works' : 'ผลงาน'} ({results.works.length})
                  </h2>
                  <div className="rounded-2xl border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#15131E] divide-y divide-[#E6E3EF] dark:divide-[#282438]">
                    {results.works.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onSelectWork(item)}
                        className="w-full p-4 flex items-start gap-3 text-left hover:bg-[#F8F5FF] dark:hover:bg-[#1E1933] transition-colors cursor-pointer"
                      >
                        <PlayCircle className="w-4 h-4 text-[#6D4AFF] shrink-0 mt-0.5" />
                        <div>
                          <p className="text-sm font-semibold">{item.title}</p>
                          <p className="text-xs text-[#777584] dark:text-[#A19DB2] mt-0.5">
                            {item.category} · {item.durationOrFormat}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {(activeTab === 'all' || activeTab === 'artists') && results.artists.length > 0 && (
                <div className="space-y-2.5">
                  <h2 className="text-xs font-semibold text-[#777584] dark:text-[#A19DB2]">
                    {isEn ? 'DICE Members' : 'สมาชิก DICE'} ({results.artists.length})
                  </h2>
                  <div className="rounded-2xl border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#15131E] divide-y divide-[#E6E3EF] dark:divide-[#282438]">
                    {results.artists.map((member) => (
                      <button
                        key={member.id}
                        type="button"
                        onClick={() => onNavigate('/dice/members')}
                        className="w-full p-4 flex items-start gap-3 text-left hover:bg-[#F8F5FF] dark:hover:bg-[#1E1933] transition-colors cursor-pointer"
                      >
                        <User className="w-4 h-4 text-[#6D4AFF] shrink-0 mt-0.5" />
                        <div>
                          <p className="text-sm font-semibold">
                            {member.stageName} — {member.thaiName}
                          </p>
                          <p className="text-xs text-[#777584] dark:text-[#A19DB2] mt-0.5">
                            {member.position} · {isEn ? 'Birthday' : 'วันเกิด'} {member.birthday}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {(activeTab === 'all' || activeTab === 'gallery') && results.gallery.length > 0 && (
                <div className="space-y-2.5">
                  <h2 className="text-xs font-semibold text-[#777584] dark:text-[#A19DB2]">
                    {isEn ? 'Photo Gallery' : 'คลังภาพ'} ({results.gallery.length})
                  </h2>
                  <div className="rounded-2xl border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#15131E] divide-y divide-[#E6E3EF] dark:divide-[#282438]">
                    {results.gallery.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onSelectGallery(item)}
                        className="w-full p-4 flex items-start gap-3 text-left hover:bg-[#F8F5FF] dark:hover:bg-[#1E1933] transition-colors cursor-pointer"
                      >
                        <ImageIcon className="w-4 h-4 text-[#6D4AFF] shrink-0 mt-0.5" />
                        <div>
                          <p className="text-sm font-semibold">{item.title}</p>
                          <p className="text-xs text-[#777584] dark:text-[#A19DB2] mt-0.5">
                            {item.albumTitle} · {item.date}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {(activeTab === 'all' || activeTab === 'faqs') && results.faqs.length > 0 && (
                <div className="space-y-2.5">
                  <h2 className="text-xs font-semibold text-[#777584] dark:text-[#A19DB2]">
                    {isEn ? 'Help & FAQ' : 'คำถามที่พบบ่อย (FAQ)'} ({results.faqs.length})
                  </h2>
                  <div className="rounded-2xl border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#15131E] divide-y divide-[#E6E3EF] dark:divide-[#282438]">
                    {results.faqs.map((faq) => (
                      <button
                        key={faq.id}
                        type="button"
                        onClick={() => onNavigate('/help')}
                        className="w-full p-4 flex items-start gap-3 text-left hover:bg-[#F8F5FF] dark:hover:bg-[#1E1933] transition-colors cursor-pointer"
                      >
                        <HelpCircle className="w-4 h-4 text-[#6D4AFF] shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold">
                            {isEn ? faq.questionEn?.trim() || faq.question : faq.question}
                          </p>
                          <p className="text-xs text-[#777584] dark:text-[#A19DB2] mt-0.5 line-clamp-2">
                            {isEn ? faq.answerEn?.trim() || faq.answer : faq.answer}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
