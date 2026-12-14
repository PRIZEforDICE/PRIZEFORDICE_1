import { AnimatePresence, motion } from 'motion/react';
import { Calendar, HelpCircle, Image as ImageIcon, Newspaper, PlayCircle, Search, User, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import {
  contentRepository,
  getLoadedEnTranslations,
  loadEnTranslationsModule,
} from '../services/contentRepository';
import { GalleryItem, NewsItem, ScheduleEvent, WorkItem } from '../types/cms';
import { ModalPortal, useBodyScrollLock } from './ModalPortal';

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectNews: (item: NewsItem) => void;
  onSelectSchedule: (item: ScheduleEvent) => void;
  onSelectWork: (item: WorkItem) => void;
  onSelectGallery: (item: GalleryItem) => void;
  onJumpToSection: (sectionId: string) => void;
}

type SearchFilterTab = 'all' | 'news' | 'schedules' | 'works' | 'gallery' | 'artists' | 'faqs';

export function SearchModal({
  isOpen,
  onClose,
  onSelectNews,
  onSelectSchedule,
  onSelectWork,
  onSelectGallery,
  onJumpToSection,
}: SearchModalProps) {
  const { lang, isEn } = useLanguage();
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState<SearchFilterTab>('all');
  const inputRef = useRef<HTMLInputElement>(null);

  useBodyScrollLock(isOpen);

  useEffect(() => {
    if (isOpen) {
      const timer = window.setTimeout(() => inputRef.current?.focus(), 60);
      return () => window.clearTimeout(timer);
    }
    setQuery('');
    setActiveTab('all');
    return undefined;
  }, [isOpen]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (isOpen) onClose();
      }
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const [enReady, setEnReady] = useState(() => Boolean(getLoadedEnTranslations()));

  useEffect(() => {
    if (!isOpen || enReady) return;
    let active = true;
    void loadEnTranslationsModule().then(() => {
      if (active) setEnReady(true);
    });
    return () => {
      active = false;
    };
  }, [isOpen, enReady]);

  const results = useMemo(() => {
    void enReady;
    return contentRepository.searchAll(query, lang);
  }, [query, lang, enReady]);

  const totalMatches =
    results.news.length +
    results.schedules.length +
    results.works.length +
    results.gallery.length +
    results.artists.length +
    results.faqs.length;

  const suggestions = isEn
    ? ['#DICE_SONRAY', '#DICERED', '#DICEBLUE', '#MINthanakrit', '#ALEXbuckland', 'Mona Lisa']
    : ['#DICE_SONRAY', '#DICERED', '#DICEBLUE', '#MINthanakrit', '#ALEXbuckland', 'หกฉากครับจารย์'];

  const tabs: { id: SearchFilterTab; label: string; count: number }[] = [
    { id: 'all', label: isEn ? 'All' : 'ทั้งหมด', count: totalMatches },
    { id: 'news', label: isEn ? 'News' : 'ข่าวสาร', count: results.news.length },
    { id: 'schedules', label: isEn ? 'Schedule' : 'ตารางงาน', count: results.schedules.length },
    { id: 'works', label: isEn ? 'Works' : 'ผลงาน', count: results.works.length },
    { id: 'gallery', label: isEn ? 'Gallery' : 'คลังภาพ', count: results.gallery.length },
    { id: 'artists', label: isEn ? 'Members' : 'ศิลปิน', count: results.artists.length },
    { id: 'faqs', label: isEn ? 'FAQ' : 'FAQ', count: results.faqs.length },
  ];

  return (
    <ModalPortal isLocked={isOpen}>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            key="search-modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-[120] flex items-start justify-center pt-16 sm:pt-24 px-4 bg-[#22212A]/45 dark:bg-black/70 backdrop-blur-sm"
            onClick={onClose}
            role="dialog"
            aria-modal="true"
            aria-label={isEn ? 'Search site content' : 'ค้นหาข้อมูลภายในเว็บไซต์'}
          >
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-2xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] shadow-2xl overflow-hidden"
          >
            {/* Search Input Header */}
            <div className="flex items-center gap-3 px-5 py-4 border-b border-[#E6E3EF] dark:border-[#282438]">
              <Search className="w-5 h-5 text-[#6D4AFF] dark:text-[#B9A7FF] shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  isEn
                    ? 'Search news, #DICESCHEDULE, songs, works, or members...'
                    : 'ค้นหาข่าวสาร ตารางงาน DICE ผลงาน หรือสมาชิก...'
                }
                className="w-full bg-transparent text-sm sm:text-base text-[#22212A] dark:text-[#F4F3F8] placeholder:text-[#777584] dark:placeholder:text-[#A19DB2] focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="text-xs text-[#777584] hover:text-[#22212A] dark:hover:text-[#F4F3F8] px-2 py-1 cursor-pointer"
                >
                  {isEn ? 'Clear' : 'ล้าง'}
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label={isEn ? 'Close search dialog' : 'ปิดหน้าต่างค้นหา'}
                className="w-8 h-8 rounded-full inline-flex items-center justify-center bg-[#EFEAFF]/80 dark:bg-[#251D40]/80 text-[#4930A8] dark:text-[#EFEAFF] hover:bg-[#E4DBFF]/90 cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Suggestions & Category Filter */}
            <div className="px-5 py-3 bg-[#F7F7FA] dark:bg-[#110F19] border-b border-[#E6E3EF] dark:border-[#282438] space-y-2.5">
              {!query && (
                <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                  <span className="text-xs text-[#777584] dark:text-[#A19DB2] shrink-0">
                    {isEn ? 'Suggested:' : 'คำค้นแนะนำ:'}
                  </span>
                  {suggestions.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => setQuery(term)}
                      className="text-xs px-3 py-1 rounded-full bg-[#EFEAFF] dark:bg-[#251D40] border border-[#DFD6FF]/85 dark:border-[#392E63] text-[#4930A8] dark:text-[#EFEAFF] hover:bg-[#E4DBFF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              )}

              <div className="flex items-center gap-1.5 overflow-x-auto">
                {tabs.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      activeTab === tab.id
                        ? 'bg-[#6D4AFF] border-[#8E73FF]/50 text-white'
                        : 'bg-[#EFEAFF] dark:bg-[#251D40] border-[#DFD6FF]/85 dark:border-[#392E63] text-[#4930A8] dark:text-[#EFEAFF] hover:bg-[#E4DBFF] dark:hover:bg-[#2E2450]'
                    }`}
                  >
                    {tab.label} <span className="tabular-nums opacity-80">({tab.count})</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Search Results */}
            <div className="max-h-[55vh] overflow-y-auto p-4 space-y-5">
              {totalMatches === 0 ? (
                <div className="py-12 text-center space-y-2">
                  <p className="text-sm font-medium text-[#22212A] dark:text-[#F4F3F8]">
                    {isEn ? `No results found for “${query}”` : `ไม่พบข้อมูลที่ตรงกับ “${query}”`}
                  </p>
                  <p className="text-xs text-[#777584] dark:text-[#A19DB2]">
                    {isEn
                      ? 'Try searching by song title, event venue, or a DICE member name.'
                      : 'ลองค้นหาด้วยชื่อเพลง สถานที่จัดงาน หรือชื่อสมาชิก DICE'}
                  </p>
                </div>
              ) : (
                <>
                  {(activeTab === 'all' || activeTab === 'news') && results.news.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-medium text-[#777584] dark:text-[#A19DB2] px-2">
                        {isEn ? 'News & Announcements' : 'ข่าวสารและประกาศ'}
                      </p>
                      {results.news.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            onClose();
                            onSelectNews(item);
                          }}
                          className="w-full flex items-start gap-3 p-2.5 rounded-xl hover:bg-[#F8F5FF] dark:hover:bg-[#221B3A] text-left transition-colors cursor-pointer"
                        >
                          <Newspaper className="w-4 h-4 text-[#6D4AFF] dark:text-[#B9A7FF] shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[#22212A] dark:text-[#F4F3F8] line-clamp-1">
                              {item.title}
                            </p>
                            <p className="text-xs text-[#777584] dark:text-[#A19DB2] mt-0.5">
                              {item.category} · {item.displayDate}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  {(activeTab === 'all' || activeTab === 'schedules') &&
                    results.schedules.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-xs font-medium text-[#777584] dark:text-[#A19DB2] px-2">
                          {isEn ? 'Schedule' : 'ตารางงาน'}
                        </p>
                        {results.schedules.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              onClose();
                              onSelectSchedule(item);
                            }}
                            className="w-full flex items-start gap-3 p-2.5 rounded-xl hover:bg-[#F8F5FF] dark:hover:bg-[#221B3A] text-left transition-colors cursor-pointer"
                          >
                            <Calendar className="w-4 h-4 text-[#6D4AFF] dark:text-[#B9A7FF] shrink-0 mt-0.5" />
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-[#22212A] dark:text-[#F4F3F8] line-clamp-1">
                                {item.title}
                              </p>
                              <p className="text-xs text-[#777584] dark:text-[#A19DB2] mt-0.5 tabular-nums">
                                {item.dayNumber} {item.monthShort} · {item.timeDisplay} · {item.relatedArtist}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}

                  {(activeTab === 'all' || activeTab === 'works') && results.works.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-medium text-[#777584] dark:text-[#A19DB2] px-2">
                        {isEn ? 'Works & Media' : 'ผลงานและสื่อ'}
                      </p>
                      {results.works.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            onClose();
                            onSelectWork(item);
                          }}
                          className="w-full flex items-start gap-3 p-2.5 rounded-xl hover:bg-[#F8F5FF] dark:hover:bg-[#221B3A] text-left transition-colors cursor-pointer"
                        >
                          <PlayCircle className="w-4 h-4 text-[#6D4AFF] dark:text-[#B9A7FF] shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[#22212A] dark:text-[#F4F3F8] line-clamp-1">
                              {item.title}
                            </p>
                            <p className="text-xs text-[#777584] dark:text-[#A19DB2] mt-0.5">
                              {item.category} · {item.durationOrFormat}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  {(activeTab === 'all' || activeTab === 'gallery') &&
                    results.gallery.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-xs font-medium text-[#777584] dark:text-[#A19DB2] px-2">
                          {isEn ? 'Photo Gallery' : 'คลังภาพ'}
                        </p>
                        {results.gallery.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              onClose();
                              onSelectGallery(item);
                            }}
                            className="w-full flex items-start gap-3 p-2.5 rounded-xl hover:bg-[#F8F5FF] dark:hover:bg-[#221B3A] text-left transition-colors cursor-pointer"
                          >
                            <ImageIcon className="w-4 h-4 text-[#6D4AFF] dark:text-[#B9A7FF] shrink-0 mt-0.5" />
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-[#22212A] dark:text-[#F4F3F8] line-clamp-1">
                                {item.title}
                              </p>
                              <p className="text-xs text-[#777584] dark:text-[#A19DB2] mt-0.5">
                                {item.albumTitle} · {item.date}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}

                  {(activeTab === 'all' || activeTab === 'artists') &&
                    results.artists.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-xs font-medium text-[#777584] dark:text-[#A19DB2] px-2">
                          {isEn ? 'Artist Members' : 'ข้อมูลศิลปิน'}
                        </p>
                        {results.artists.map((member) => (
                          <button
                            key={member.id}
                            type="button"
                            onClick={() => {
                              onClose();
                              onJumpToSection('/dice/members');
                            }}
                            className="w-full flex items-start gap-3 p-2.5 rounded-xl hover:bg-[#F8F5FF] dark:hover:bg-[#221B3A] text-left transition-colors cursor-pointer"
                          >
                            <User className="w-4 h-4 text-[#6D4AFF] dark:text-[#B9A7FF] shrink-0 mt-0.5" />
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-[#22212A] dark:text-[#F4F3F8]">
                                {member.stageName} ({member.thaiName})
                              </p>
                              <p className="text-xs text-[#777584] dark:text-[#A19DB2] mt-0.5">
                                {member.position} · {isEn ? 'Birthday' : 'วันเกิด'} {member.birthday}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}

                  {(activeTab === 'all' || activeTab === 'faqs') && results.faqs.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-medium text-[#777584] dark:text-[#A19DB2] px-2">
                        {isEn ? 'Help & FAQ' : 'คำถามที่พบบ่อย (FAQ)'}
                      </p>
                      {results.faqs.map((faq) => (
                        <button
                          key={faq.id}
                          type="button"
                          onClick={() => {
                            onClose();
                            onJumpToSection('/help');
                          }}
                          className="w-full flex items-start gap-3 p-2.5 rounded-xl hover:bg-[#F8F5FF] dark:hover:bg-[#221B3A] text-left transition-colors cursor-pointer"
                        >
                          <HelpCircle className="w-4 h-4 text-[#6D4AFF] dark:text-[#B9A7FF] shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[#22212A] dark:text-[#F4F3F8] line-clamp-1">
                              {isEn ? faq.questionEn?.trim() || faq.question : faq.question}
                            </p>
                            <p className="text-xs text-[#777584] dark:text-[#A19DB2] mt-0.5 line-clamp-1">
                              {isEn ? faq.answerEn?.trim() || faq.answer : faq.answer}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="px-5 py-3 bg-[#F7F7FA] dark:bg-[#110F19] border-t border-[#E6E3EF] dark:border-[#282438] flex items-center justify-between text-xs">
              <span className="text-[#777584] dark:text-[#A19DB2]">
                {isEn ? (
                  <>
                    Press <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-[#1C182B] border border-[#E6E3EF] dark:border-[#282438]">Esc</kbd> to close
                  </>
                ) : (
                  <>
                    กด <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-[#1C182B] border border-[#E6E3EF] dark:border-[#282438]">Esc</kbd> เพื่อปิด
                  </>
                )}
              </span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onJumpToSection('/search');
                }}
                className="font-semibold text-[#6D4AFF] dark:text-[#B9A7FF] hover:underline cursor-pointer"
              >
                {isEn ? 'Open Full Search Page →' : 'เปิดหน้าค้นหาเต็มรูปแบบ →'}
              </button>
            </div>
          </motion.div>
        </motion.div>
        )}
      </AnimatePresence>
    </ModalPortal>
  );
}
