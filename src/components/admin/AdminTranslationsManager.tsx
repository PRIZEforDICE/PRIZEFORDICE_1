import {
  CheckCircle2,
  Grid2X2,
  Languages,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { FormEvent, useMemo, useState } from 'react';
import { lookupUiTranslation } from '../../data/uiTranslations';
import { cmsStore } from '../../services/cmsStore';
import { CmsTranslationsMap } from '../../types/cms';
import {
  getCustomTranslationValue,
  requestAutoTranslateBatch,
  setCustomTranslationEntry,
  TARGET_LANGUAGE_OPTIONS,
  TargetLanguage,
} from './AdminMultiLangBar';
import { AdminSaveBar, useAdminDirtySync, useAdminDraft } from './AdminSaveControls';

type TranslationCategoryId =
  | 'all'
  | 'letter-to-sonray'
  | 'menus'
  | 'page-blocks'
  | 'today-dice'
  | 'news'
  | 'schedule'
  | 'works'
  | 'gallery-artists'
  | 'extensions'
  | 'site-settings'
  | 'custom';

interface TranslationSourceEntry {
  source: string;
  category: Exclude<TranslationCategoryId, 'all'>;
  context: string;
}

const CATEGORY_TABS: { id: TranslationCategoryId; label: string }[] = [
  { id: 'all', label: 'ทั้งหมด' },
  { id: 'letter-to-sonray', label: 'จดหมายถึงซันเรย์' },
  { id: 'menus', label: 'เมนู & ไฮไลท์' },
  { id: 'page-blocks', label: 'หัวข้อ & บล็อกทุกหน้า' },
  { id: 'today-dice', label: 'Today Update & Dice' },
  { id: 'news', label: 'ข่าวสาร' },
  { id: 'schedule', label: 'ตารางงาน' },
  { id: 'works', label: 'ผลงาน & อัลบั้ม' },
  { id: 'gallery-artists', label: 'คลังภาพ & ศิลปิน' },
  { id: 'extensions', label: 'Extension Tools' },
  { id: 'site-settings', label: 'ข้อมูลเว็บไซต์' },
  { id: 'custom', label: 'ข้อความที่เพิ่มเอง' },
];

const inputCls =
  'h-9 px-3 rounded-xl bg-white dark:bg-[#0F0E15] border border-[#E6E3EF] dark:border-[#282438] text-xs font-normal text-[#22212A] dark:text-[#F4F3F8] placeholder:font-light placeholder:text-[#A39EB5] dark:placeholder:text-[#625C78] focus:outline-none focus:border-[#6D4AFF] w-full';

export function AdminTranslationsManager() {
  const {
    draft: translations,
    setDraft: setTranslations,
    markSaved,
    discard,
    isDirty,
  } = useAdminDraft<CmsTranslationsMap>(() => cmsStore.getCmsTranslations());
  useAdminDirtySync(isDirty);

  const [category, setCategory] = useState<TranslationCategoryId>('all');
  const [targetLang, setTargetLang] = useState<TargetLanguage>('en');
  const [showAllLangs, setShowAllLangs] = useState(false);
  const [onlyMissing, setOnlyMissing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddCustom, setShowAddCustom] = useState(false);
  const [newSourceText, setNewSourceText] = useState('');
  const [newTargetText, setNewTargetText] = useState('');
  const [isTranslating, setIsTranslating] = useState(false);
  const [translateProgress, setTranslateProgress] = useState<string>('');
  const [translateNotice, setTranslateNotice] = useState<string>('');
  const [isSaving, setIsSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);

  const collectedEntries = useMemo<TranslationSourceEntry[]>(() => {
    const entries: TranslationSourceEntry[] = [];
    const seen = new Map<string, TranslationSourceEntry>();

    const push = (
      raw: string | undefined | null,
      cat: Exclude<TranslationCategoryId, 'all'>,
      context: string
    ) => {
      const trimmed = raw?.trim();
      if (!trimmed) return;
      if (seen.has(trimmed)) return;
      const entry: TranslationSourceEntry = { source: trimmed, category: cat, context };
      seen.set(trimmed, entry);
      entries.push(entry);
    };

    const settings = cmsStore.getSiteSettings();

    // 1. Letter to Sonray (defaults + override + custom blocks)
    push('LETTER TO SONRAY', 'letter-to-sonray', 'Eyebrow มาตรฐานหน้าจดหมายถึงซันเรย์');
    push('จดหมายถึงซันเรย์', 'letter-to-sonray', 'หัวข้อหลักหน้าจดหมายถึงซันเรย์');
    const letterOverride = settings.pageOverrides?.['letter-to-sonray'];
    if (letterOverride) {
      push(letterOverride.eyebrow, 'letter-to-sonray', 'Eyebrow (Override)');
      push(letterOverride.heading, 'letter-to-sonray', 'หัวข้อหลัก (Override)');
      push(letterOverride.subtitle, 'letter-to-sonray', 'หัวข้อรอง (Override)');
      push(letterOverride.description, 'letter-to-sonray', 'คำอธิบาย (Override)');
    }
    for (const blk of settings.customBlocks ?? []) {
      if (blk.pageKey === 'letter-to-sonray') {
        push(blk.badge, 'letter-to-sonray', `ป้ายกำกับบล็อก: ${blk.title || blk.id}`);
        push(blk.title, 'letter-to-sonray', 'หัวข้อบล็อกจดหมายถึงซันเรย์');
        push(blk.body, 'letter-to-sonray', `เนื้อหาบล็อก: ${blk.title || blk.id}`);
        push(blk.ctaLabel, 'letter-to-sonray', `ปุ่ม CTA: ${blk.title || blk.id}`);
      }
    }

    // 2. Menus & Spotlights
    for (const m of cmsStore.getMenus()) {
      push(m.label, 'menus', `เมนูหลัก (${m.href})`);
    }
    for (const sp of cmsStore.getSpotlights()) {
      push(sp.category, 'menus', `หมวดแนะนำ (${sp.targetSection})`);
      push(sp.date, 'menus', `วันที่แนะนำ (${sp.title})`);
      push(sp.title, 'menus', `หัวข้อแนะนำ (${sp.targetSection})`);
    }

    // 3. Page overrides & custom blocks (all other pages)
    for (const [pageKey, ov] of Object.entries(settings.pageOverrides ?? {})) {
      if (pageKey === 'letter-to-sonray' || !ov) continue;
      push(ov.eyebrow, 'page-blocks', `หน้า ${pageKey} · Eyebrow`);
      push(ov.heading, 'page-blocks', `หน้า ${pageKey} · หัวข้อหลัก`);
      push(ov.subtitle, 'page-blocks', `หน้า ${pageKey} · หัวข้อรอง`);
      push(ov.description, 'page-blocks', `หน้า ${pageKey} · คำอธิบาย`);
    }
    for (const blk of settings.customBlocks ?? []) {
      if (blk.pageKey === 'letter-to-sonray') continue;
      push(blk.badge, 'page-blocks', `หน้า ${blk.pageKey} · ป้ายกำกับ`);
      push(blk.title, 'page-blocks', `หน้า ${blk.pageKey} · หัวข้อบล็อก`);
      push(blk.body, 'page-blocks', `หน้า ${blk.pageKey} · เนื้อหาบล็อก`);
      push(blk.ctaLabel, 'page-blocks', `หน้า ${blk.pageKey} · ปุ่ม CTA`);
    }

    // 4. Today Update & Dice Roll
    for (const tu of cmsStore.getTodayUpdates()) {
      push(tu.title, 'today-dice', 'Today Update · หัวข้อ');
      push(tu.summary, 'today-dice', 'Today Update · สรุป');
      push(tu.readTime, 'today-dice', 'Today Update · เวลาอ่าน');
    }
    for (const pick of cmsStore.getDicePicks()) {
      push(pick.category, 'today-dice', `Dice หน้า ${pick.face} · หมวดหมู่`);
      push(pick.title, 'today-dice', `Dice หน้า ${pick.face} · หัวข้อ`);
      push(pick.note, 'today-dice', `Dice หน้า ${pick.face} · หมายเหตุ`);
      push(pick.ctaLabel, 'today-dice', `Dice หน้า ${pick.face} · ปุ่ม CTA`);
    }

    // 5. News
    for (const n of cmsStore.getNews()) {
      push(n.title, 'news', `ข่าวสาร · ${n.displayDate}`);
      push(n.description, 'news', `สรุปข่าว · ${n.title}`);
      push(n.displayDate, 'news', `วันที่ข่าว · ${n.title}`);
      push(n.readTime, 'news', `เวลาอ่าน · ${n.title}`);
      for (const p of n.content ?? []) {
        push(p, 'news', `ย่อหน้าข่าว · ${n.title}`);
      }
    }

    // 6. Schedule
    for (const ev of cmsStore.getSchedules()) {
      push(ev.title, 'schedule', `ตารางงาน · ${ev.date}`);
      push(ev.location, 'schedule', `สถานที่ · ${ev.title}`);
      push(ev.description, 'schedule', `รายละเอียด · ${ev.title}`);
    }

    // 7. Works & Categories
    for (const wb of cmsStore.getWorkCategoryBlocks()) {
      push(wb.label, 'works', `หมวดผลงาน (${wb.slug})`);
      push(wb.description, 'works', `คำอธิบายหมวดผลงาน (${wb.slug})`);
    }
    for (const w of cmsStore.getWorks()) {
      push(w.title, 'works', `ผลงาน · ${w.categorySlug}`);
      push(w.subtitle, 'works', `คำโปรยผลงาน · ${w.title}`);
      push(w.description, 'works', `รายละเอียดผลงาน · ${w.title}`);
      push(w.durationOrFormat, 'works', `รูปแบบ · ${w.title}`);
    }

    // 8. Gallery & Artists
    for (const g of cmsStore.getGalleryItems()) {
      push(g.title, 'gallery-artists', `คลังภาพ · ${g.albumTitle}`);
      push(g.caption, 'gallery-artists', `คำบรรยายภาพ · ${g.title}`);
      push(g.category, 'gallery-artists', `หมวดภาพ · ${g.title}`);
    }
    for (const a of cmsStore.getArtists()) {
      push(a.position, 'gallery-artists', `ตำแหน่ง · ${a.stageName}`);
      push(a.zodiac, 'gallery-artists', `ราศี · ${a.stageName}`);
      push(a.education, 'gallery-artists', `การศึกษา · ${a.stageName}`);
      push(a.biography, 'gallery-artists', `ประวัติ · ${a.stageName}`);
    }
    for (const f of cmsStore.getArtistFacts()) {
      push(f.label, 'gallery-artists', 'หัวข้อข้อมูลวง DICE');
      push(f.value, 'gallery-artists', `ค่าข้อมูล · ${f.label}`);
    }

    // 10. Extensions
    for (const c of cmsStore.getCharts()) {
      push(c.albumOrEra, 'extensions', `Chart · ${c.songTitle}`);
    }
    for (const lc of cmsStore.getLiveCounters()) {
      push(lc.title, 'extensions', `Live Count · ${lc.platform}`);
      push(lc.subtitle, 'extensions', `Live Count · ${lc.title}`);
      push(lc.milestoneLabel, 'extensions', `Milestone · ${lc.title}`);
    }

    // 11. Site Settings
    push(settings.tagline, 'site-settings', 'Tagline เว็บไซต์');
    push(settings.description, 'site-settings', 'คำอธิบาย Footer');
    if (settings.aboutWebsite) {
      push(settings.aboutWebsite.eyebrow, 'site-settings', 'หน้า About · Eyebrow');
      push(settings.aboutWebsite.heading, 'site-settings', 'หน้า About · หัวข้อ');
      push(settings.aboutWebsite.lead, 'site-settings', 'หน้า About · ข้อความนำ');
      push(settings.aboutWebsite.story, 'site-settings', 'หน้า About · รายละเอียด');
    }
    if (settings.contactPage) {
      push(settings.contactPage.heading, 'site-settings', 'หน้า Contact · หัวข้อ');
      push(settings.contactPage.subtitle, 'site-settings', 'หน้า Contact · คำอธิบาย');
      push(settings.contactPage.note, 'site-settings', 'หน้า Contact · หมายเหตุ');
    }

    // 12. Any custom keys already stored in translations draft
    for (const langMap of Object.values(translations)) {
      if (!langMap || typeof langMap !== 'object') continue;
      for (const src of Object.keys(langMap)) {
        push(src, 'custom', 'ข้อความที่เพิ่มเอง');
      }
    }

    return entries;
  }, [translations]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return collectedEntries.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (onlyMissing) {
        if (showAllLangs) {
          const hasMissing = TARGET_LANGUAGE_OPTIONS.some(
            (opt) => !getCustomTranslationValue(translations, opt.code, item.source).trim()
          );
          if (!hasMissing) return false;
        } else {
          if (getCustomTranslationValue(translations, targetLang, item.source).trim()) return false;
        }
      }
      if (!q) return true;
      if (item.source.toLowerCase().includes(q) || item.context.toLowerCase().includes(q)) {
        return true;
      }
      return TARGET_LANGUAGE_OPTIONS.some((opt) =>
        getCustomTranslationValue(translations, opt.code, item.source)
          .toLowerCase()
          .includes(q)
      );
    });
  }, [collectedEntries, category, onlyMissing, showAllLangs, targetLang, translations, searchQuery]);

  const filledCountForActiveLang = useMemo(() => {
    const langMap = translations[targetLang] ?? {};
    return collectedEntries.filter((item) => Boolean(langMap[item.source]?.trim())).length;
  }, [collectedEntries, targetLang, translations]);

  const handleFieldChange = (lang: TargetLanguage, source: string, value: string) => {
    setTranslations((prev) => setCustomTranslationEntry(prev, lang, source, value));
  };

  const handleRemoveCustomKey = (source: string) => {
    setTranslations((prev) => {
      let next = prev;
      for (const opt of TARGET_LANGUAGE_OPTIONS) {
        next = setCustomTranslationEntry(next, opt.code, source, '');
      }
      return next;
    });
  };

  const handleAddCustom = async (e: FormEvent) => {
    e.preventDefault();
    const src = newSourceText.trim();
    if (!src) return;
    if (newTargetText.trim()) {
      setTranslations((prev) =>
        setCustomTranslationEntry(prev, targetLang, src, newTargetText.trim())
      );
      setNewSourceText('');
      setNewTargetText('');
      setShowAddCustom(false);
      return;
    }
    setIsTranslating(true);
    try {
      const translatedMap = await requestAutoTranslateBatch(targetLang, [src]);
      const val = translatedMap[src] || lookupUiTranslation(src, targetLang) || '';
      setTranslations((prev) => setCustomTranslationEntry(prev, targetLang, src, val));
      setNewSourceText('');
      setNewTargetText('');
      setShowAddCustom(false);
    } finally {
      setIsTranslating(false);
    }
  };

  const handleAutoTranslateVisible = async () => {
    const sources = filteredEntries.map((e) => e.source);
    const missing = sources.filter(
      (src) => !getCustomTranslationValue(translations, targetLang, src).trim()
    );
    if (missing.length === 0) {
      setTranslateNotice(`ภาษา ${targetLang.toUpperCase()} มีคำแปลครบทุกช่องที่แสดงอยู่แล้ว`);
      return;
    }

    setIsTranslating(true);
    setTranslateNotice('');
    setTranslateProgress(`กำลังแปล ${targetLang.toUpperCase()}...`);
    try {
      const uiHits: Record<string, string> = {};
      const needApi: string[] = [];
      for (const src of missing) {
        const localHit = lookupUiTranslation(src, targetLang);
        if (localHit && localHit.trim()) {
          uiHits[src] = localHit.trim();
        } else {
          needApi.push(src);
        }
      }

      const apiHits =
        needApi.length > 0 ? await requestAutoTranslateBatch(targetLang, needApi) : {};
      const combined = { ...uiHits, ...apiHits };
      const addedCount = Object.keys(combined).length;

      if (addedCount > 0) {
        setTranslations((prev) => {
          let next = prev;
          for (const [src, val] of Object.entries(combined)) {
            next = setCustomTranslationEntry(next, targetLang, src, val);
          }
          return next;
        });
        setTranslateNotice(
          `แปลภาษา ${targetLang.toUpperCase()} เพิ่มแล้ว ${addedCount} ช่อง (กดเซฟด้านล่างเพื่อบันทึกลงเว็บไซต์)`
        );
      } else {
        setTranslateNotice('ยังไม่มีคำแปลใหม่เพิ่มเติมในรอบนี้');
      }
    } finally {
      setIsTranslating(false);
      setTranslateProgress('');
    }
  };

  const handleAutoTranslateAllLanguages = async () => {
    const sources = filteredEntries.map((e) => e.source);
    if (sources.length === 0) return;

    setIsTranslating(true);
    setTranslateNotice('');
    let totalFilled = 0;

    try {
      for (let i = 0; i < TARGET_LANGUAGE_OPTIONS.length; i += 1) {
        const opt = TARGET_LANGUAGE_OPTIONS[i];
        setTranslateProgress(
          `กำลังแปล ${opt.shortLabel} (${i + 1}/${TARGET_LANGUAGE_OPTIONS.length})...`
        );

        const missing = sources.filter(
          (src) => !getCustomTranslationValue(translations, opt.code, src).trim()
        );
        if (missing.length === 0) continue;

        const uiHits: Record<string, string> = {};
        const needApi: string[] = [];
        for (const src of missing) {
          const localHit = lookupUiTranslation(src, opt.code);
          if (localHit && localHit.trim()) {
            uiHits[src] = localHit.trim();
          } else {
            needApi.push(src);
          }
        }

        const apiHits =
          needApi.length > 0 ? await requestAutoTranslateBatch(opt.code, needApi) : {};
        const combined = { ...uiHits, ...apiHits };
        const entries = Object.entries(combined);
        if (entries.length > 0) {
          totalFilled += entries.length;
          setTranslations((prev) => {
            let next = prev;
            for (const [src, val] of entries) {
              if (!getCustomTranslationValue(next, opt.code, src).trim()) {
                next = setCustomTranslationEntry(next, opt.code, src, val);
              }
            }
            return next;
          });
        }
      }

      if (totalFilled > 0) {
        setTranslateNotice(
          `แปลครบทั้ง 7 ภาษาแล้ว (เติมเพิ่ม ${totalFilled} ช่อง) — กดปุ่ม “กดเซฟยืนยันบันทึกลงเว็บไซต์” ด้านล่างเพื่อเผยแพร่`
        );
      } else {
        setTranslateNotice('รายการที่แสดงอยู่มีคำแปลครบทั้ง 7 ภาษาแล้ว');
      }
    } finally {
      setIsTranslating(false);
      setTranslateProgress('');
    }
  };

  const handleAutoTranslateAll7ForSource = async (source: string) => {
    setIsTranslating(true);
    setTranslateNotice('');
    try {
      const results = await Promise.all(
        TARGET_LANGUAGE_OPTIONS.map(async (opt) => {
          const existing = getCustomTranslationValue(translations, opt.code, source).trim();
          if (existing) return [opt.code, existing] as const;
          const localHit = lookupUiTranslation(source, opt.code);
          if (localHit && localHit.trim()) return [opt.code, localHit.trim()] as const;
          const map = await requestAutoTranslateBatch(opt.code, [source]);
          const val = map[source] || '';
          return [opt.code, val] as const;
        })
      );
      setTranslations((prev) => {
        let next = prev;
        for (const [langCode, val] of results) {
          if (val) {
            next = setCustomTranslationEntry(next, langCode, source, val);
          }
        }
        return next;
      });
    } finally {
      setIsTranslating(false);
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const saved = cmsStore.saveCmsTranslations(translations);
      await cmsStore.flushServerSync();
      markSaved(saved);
      setLastSavedAt(Date.now());
    } finally {
      setIsSaving(false);
    }
  };

  const activeLangMeta =
    TARGET_LANGUAGE_OPTIONS.find((o) => o.code === targetLang) ?? TARGET_LANGUAGE_OPTIONS[0];

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#ECE9F4] dark:border-[#262236]">
          <div>
            <h2 className="text-base font-semibold text-[#22212A] dark:text-[#F4F3F8]">
              จัดการคำแปลและคีย์ทุกภาษาทั้งเว็บไซต์ (8 ภาษา)
            </h2>
            <p className="text-xs font-light text-[#777584] dark:text-[#A19DB2] mt-0.5">
              กำหนดคำแปลเฉพาะของทุกหน้า (รวมถึงจดหมายถึงซันเรย์, เมนู, ข่าว, ตารางงาน, ผลงาน) ด้วยตนเองครบ 7 ภาษาปลายทาง
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAddCustom((v) => !v)}
              className="h-9 px-3.5 rounded-xl bg-[#6D4AFF] hover:bg-[#5734E6] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>เพิ่มข้อความใหม่</span>
            </button>
          </div>
        </div>

        {/* Target Language Selector & View Mode */}
        <div className="rounded-xl border border-[#DFD6FF] dark:border-[#342A5B] bg-[#FAF8FF] dark:bg-[#171326] p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#4930A8] dark:text-[#DFD5FF]">
              <Languages className="w-4 h-4 text-[#6D4AFF]" />
              <span>
                ภาษาที่กำลังคีย์: {showAllLangs ? 'แสดงครบ 7 ภาษาพร้อมกัน' : `${activeLangMeta.label} (${filledCountForActiveLang}/${collectedEntries.length})`}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAllLangs((v) => !v)}
                className={`h-8 px-3 rounded-lg text-[11px] font-medium border inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  showAllLangs
                    ? 'bg-[#6D4AFF] border-[#6D4AFF] text-white'
                    : 'bg-white dark:bg-[#100E18] border-[#E6E3EF] dark:border-[#2C2645] text-[#4930A8] dark:text-[#DFD5FF]'
                }`}
              >
                <Grid2X2 className="w-3.5 h-3.5" />
                <span>{showAllLangs ? 'โหมดทีละภาษา' : 'แสดงครบ 7 ภาษาพร้อมกัน'}</span>
              </button>

              <button
                type="button"
                disabled={isTranslating || filteredEntries.length === 0}
                onClick={() => void handleAutoTranslateAllLanguages()}
                className="h-8 px-3 rounded-lg bg-[#4930A8] hover:bg-[#3A248A] disabled:opacity-50 text-white text-[11px] font-semibold inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
              >
                {isTranslating && translateProgress ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Languages className="w-3.5 h-3.5" />
                )}
                <span>
                  {isTranslating && translateProgress
                    ? translateProgress
                    : 'แปลทุกภาษา (7 ภาษา)'}
                </span>
              </button>

              {!showAllLangs && (
                <button
                  type="button"
                  disabled={isTranslating || filteredEntries.length === 0}
                  onClick={() => void handleAutoTranslateVisible()}
                  className="h-8 px-3 rounded-lg bg-[#6D4AFF] hover:bg-[#5734E6] disabled:opacity-50 text-white text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {isTranslating && !translateProgress ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {isTranslating && !translateProgress
                      ? 'กำลังแปล...'
                      : `แปล ${activeLangMeta.shortLabel} ช่องที่ว่าง`}
                  </span>
                </button>
              )}
            </div>
          </div>

          {translateNotice && (
            <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/25 px-3 py-2 text-[11px] text-emerald-700 dark:text-emerald-300 flex items-center justify-between gap-2">
              <span>{translateNotice}</span>
              <button
                type="button"
                onClick={() => setTranslateNotice('')}
                className="text-[10px] font-semibold hover:underline cursor-pointer shrink-0"
              >
                ปิด
              </button>
            </div>
          )}

          {!showAllLangs && (
            <div className="flex flex-wrap gap-1.5" data-no-translate>
              {TARGET_LANGUAGE_OPTIONS.map((opt) => {
                const isActive = targetLang === opt.code;
                const count = collectedEntries.filter((item) =>
                  Boolean(translations?.[opt.code]?.[item.source]?.trim())
                ).length;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => setTargetLang(opt.code)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#6D4AFF] border-[#6D4AFF] text-white'
                        : 'bg-white dark:bg-[#100E18] border-[#E6E3EF] dark:border-[#2C2645] text-[#5F5B70] dark:text-[#C4BED9] hover:border-[#6D4AFF]'
                    }`}
                  >
                    <span className="font-mono font-semibold">{opt.shortLabel}</span>
                    <span>{opt.label}</span>
                    {count > 0 && (
                      <span
                        className={`px-1.5 rounded-full text-[10px] font-semibold ${
                          isActive
                            ? 'bg-white/20 text-white'
                            : 'bg-[#EFEAFF] dark:bg-[#261E42] text-[#6D4AFF] dark:text-[#C5B6FF]'
                        }`}
                      >
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Add Custom Key Form */}
        {showAddCustom && (
          <form
            onSubmit={(e) => void handleAddCustom(e)}
            className="rounded-xl bg-[#FAF9FC] dark:bg-[#110F18] border border-[#E6E3EF] dark:border-[#282438] p-4 space-y-3"
          >
            <p className="text-xs font-semibold text-[#22212A] dark:text-[#F4F3F8]">
              เพิ่มข้อความที่ต้องการกำหนดคำแปลเอง
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <input
                className={inputCls}
                value={newSourceText}
                onChange={(e) => setNewSourceText(e.target.value)}
                placeholder="ข้อความต้นฉบับ (เช่น ภาษาไทยบนหน้าเว็บ)"
              />
              <input
                className={inputCls}
                value={newTargetText}
                onChange={(e) => setNewTargetText(e.target.value)}
                placeholder={`คำแปล (${activeLangMeta.shortLabel}) — เว้นว่างเพื่อให้ระบบช่วยแปลเริ่มต้น`}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddCustom(false)}
                className="h-8 px-3 rounded-lg border border-[#E6E3EF] dark:border-[#282438] text-xs cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={!newSourceText.trim() || isTranslating}
                className="h-8 px-4 rounded-lg bg-[#6D4AFF] hover:bg-[#5734E6] disabled:opacity-50 text-white text-xs font-medium cursor-pointer"
              >
                เพิ่มเข้ารายการ
              </button>
            </div>
          </form>
        )}

        {/* Filter & Search Bar */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-[#8B869E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              className={`${inputCls} pl-8`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาข้อความต้นฉบับ หรือคำแปล..."
            />
          </div>
          <label className="inline-flex items-center gap-2 px-3 h-9 rounded-xl border border-[#E6E3EF] dark:border-[#282438] bg-[#FAF9FC] dark:bg-[#110F18] text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={onlyMissing}
              onChange={(e) => setOnlyMissing(e.target.checked)}
              className="accent-[#6D4AFF]"
            />
            <span>แสดงเฉพาะช่องที่ยังไม่ได้คีย์</span>
          </label>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap gap-1.5">
          {CATEGORY_TABS.map((tab) => {
            const count =
              tab.id === 'all'
                ? collectedEntries.length
                : collectedEntries.filter((e) => e.category === tab.id).length;
            const active = category === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategory(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-medium border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#6D4AFF] border-[#6D4AFF] text-white'
                    : 'bg-[#FAF9FC] dark:bg-[#110F18] border-[#E6E3EF] dark:border-[#282438] text-[#5F5B70] dark:text-[#B5B0C9] hover:border-[#6D4AFF]'
                }`}
              >
                {tab.label} ({count})
              </button>
            );
          })}
        </div>

        {/* Translation Entries List */}
        {filteredEntries.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#DFD6FF] dark:border-[#342A5B] p-8 text-center text-xs text-[#777584] dark:text-[#A19DB2]">
            ไม่พบข้อความที่ตรงกับตัวกรอง
          </div>
        ) : (
          <div className="space-y-3">
            {filteredEntries.map((entry) => {
              const uiHint =
                !showAllLangs ? lookupUiTranslation(entry.source, targetLang) : null;
              const customVal = !showAllLangs
                ? getCustomTranslationValue(translations, targetLang, entry.source)
                : '';

              return (
                <div
                  key={entry.source}
                  className="rounded-xl border border-[#E6E3EF] dark:border-[#282438] bg-[#FAF9FC] dark:bg-[#110F18] p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-md bg-[#EFEAFF] dark:bg-[#241D3D] text-[#6D4AFF] dark:text-[#C5B6FF] text-[10px] font-medium">
                          {entry.context}
                        </span>
                        {!showAllLangs && customVal.trim() && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>คีย์คำแปลแล้ว</span>
                          </span>
                        )}
                      </div>
                      <p
                        className="text-xs font-medium text-[#22212A] dark:text-[#F4F3F8] break-words"
                        data-no-translate
                      >
                        {entry.source}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={isTranslating}
                        onClick={() => void handleAutoTranslateAll7ForSource(entry.source)}
                        className="h-7 px-2.5 rounded-lg border border-[#DFD6FF] dark:border-[#342A5B] text-[11px] font-medium text-[#6D4AFF] dark:text-[#C5B6FF] hover:bg-[#EFEAFF]/60 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>เติมครบ 7 ภาษา</span>
                      </button>
                      {entry.category === 'custom' && (
                        <button
                          type="button"
                          onClick={() => handleRemoveCustomKey(entry.source)}
                          aria-label="ลบข้อความนี้"
                          className="h-7 px-2 rounded-lg border border-red-200 dark:border-red-900/50 text-red-600 inline-flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {!showAllLangs ? (
                    <div className="space-y-1">
                      <input
                        className={inputCls}
                        value={customVal}
                        onChange={(e) =>
                          handleFieldChange(targetLang, entry.source, e.target.value)
                        }
                        placeholder={
                          uiHint
                            ? `คำแปลระบบ: ${uiHint} (พิมพ์เพื่อกำหนดเอง)`
                            : `พิมพ์คำแปลภาษา ${activeLangMeta.label} (${activeLangMeta.shortLabel})`
                        }
                      />
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1">
                      {TARGET_LANGUAGE_OPTIONS.map((opt) => {
                        const val = getCustomTranslationValue(
                          translations,
                          opt.code,
                          entry.source
                        );
                        const hint = lookupUiTranslation(entry.source, opt.code);
                        return (
                          <div key={opt.code} className="flex items-center gap-2">
                            <span
                              data-no-translate
                              className="w-10 h-9 rounded-lg bg-white dark:bg-[#161322] border border-[#E6E3EF] dark:border-[#282438] text-[11px] font-mono font-semibold text-[#6D4AFF] dark:text-[#C5B6FF] inline-flex items-center justify-center shrink-0"
                            >
                              {opt.shortLabel}
                            </span>
                            <input
                              className={inputCls}
                              value={val}
                              onChange={(e) =>
                                handleFieldChange(opt.code, entry.source, e.target.value)
                              }
                              placeholder={hint || opt.label}
                            />
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <AdminSaveBar
        isDirty={isDirty}
        isSaving={isSaving}
        lastSavedAt={lastSavedAt}
        onSave={handleSave}
        onDiscard={discard}
      />
    </div>
  );
}
