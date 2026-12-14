import { Languages, Loader2, Sparkles } from 'lucide-react';
import { LANGUAGE_OPTIONS, Language } from '../../context/LanguageContext';
import { lookupUiTranslation } from '../../data/uiTranslations';
import { CmsTranslationsMap } from '../../types/cms';

export type TargetLanguage = Exclude<Language, 'th'>;

export const TARGET_LANGUAGE_OPTIONS = LANGUAGE_OPTIONS.filter(
  (opt): opt is (typeof LANGUAGE_OPTIONS)[number] & { code: TargetLanguage } => opt.code !== 'th'
);

export function getCustomTranslationValue(
  map: CmsTranslationsMap,
  lang: Language,
  sourceText: string
): string {
  if (lang === 'th') return sourceText;
  const trimmed = sourceText.trim();
  if (!trimmed) return '';
  return map?.[lang]?.[trimmed] ?? '';
}

export function setCustomTranslationEntry(
  map: CmsTranslationsMap,
  targetLang: TargetLanguage,
  sourceText: string,
  translatedValue: string
): CmsTranslationsMap {
  const trimmedKey = sourceText.trim();
  if (!trimmedKey) return map;
  const prevLangMap = { ...(map[targetLang] ?? {}) };
  if (translatedValue === '') {
    delete prevLangMap[trimmedKey];
  } else {
    prevLangMap[trimmedKey] = translatedValue;
  }
  const next: CmsTranslationsMap = { ...map };
  if (Object.keys(prevLangMap).length === 0) {
    delete next[targetLang];
  } else {
    next[targetLang] = prevLangMap;
  }
  return next;
}

export async function requestAutoTranslateBatch(
  targetLang: TargetLanguage,
  texts: string[]
): Promise<Record<string, string>> {
  const unique = Array.from(new Set(texts.map((t) => t.trim()).filter(Boolean)));
  if (unique.length === 0) return {};

  const out: Record<string, string> = {};
  const CHUNK = 25;
  for (let i = 0; i < unique.length; i += CHUNK) {
    const batch = unique.slice(i, i + CHUNK);
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timerId = controller ? window.setTimeout(() => controller.abort(), 14_000) : null;
      try {
        const res = await fetch('/api/translate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller?.signal,
          body: JSON.stringify({
            targetLang,
            texts: batch,
          }),
        });
        if (timerId !== null) window.clearTimeout(timerId);
        if (res.status === 429 || res.status === 503) {
          await new Promise((r) => window.setTimeout(r, 700 * (attempt + 1)));
          continue;
        }
        if (!res.ok) break;
        const data = (await res.json()) as { translations?: Record<string, string> };
        if (data?.translations && typeof data.translations === 'object') {
          for (const [src, translated] of Object.entries(data.translations)) {
            if (typeof translated === 'string' && translated.trim()) {
              out[src] = translated.trim();
            }
          }
        }
        break;
      } catch {
        if (timerId !== null) window.clearTimeout(timerId);
        if (attempt < 2) {
          await new Promise((r) => window.setTimeout(r, 600 * (attempt + 1)));
        }
      }
    }
  }
  return out;
}

export async function autoTranslateMissingForLang(
  map: CmsTranslationsMap,
  targetLang: TargetLanguage,
  sources: string[]
): Promise<Record<string, string>> {
  const uniqueSources = Array.from(new Set(sources.map((s) => s.trim()).filter(Boolean)));
  const missing = uniqueSources.filter(
    (src) => !getCustomTranslationValue(map, targetLang, src).trim()
  );
  if (missing.length === 0) return {};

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
  const apiHits = needApi.length > 0 ? await requestAutoTranslateBatch(targetLang, needApi) : {};
  return { ...uiHits, ...apiHits };
}

interface AdminMultiLangBarProps {
  activeLang: Language;
  onChangeLang: (lang: Language) => void;
  translations?: CmsTranslationsMap;
  sourceTexts?: string[];
  onAutoTranslate?: () => void | Promise<void>;
  onAutoTranslateAll?: () => void | Promise<void>;
  isTranslating?: boolean;
  translateProgress?: string;
  helperText?: string;
}

export function AdminMultiLangBar({
  activeLang,
  onChangeLang,
  translations,
  sourceTexts,
  onAutoTranslate,
  onAutoTranslateAll,
  isTranslating = false,
  translateProgress,
  helperText,
}: AdminMultiLangBarProps) {
  const normalizedSources = (sourceTexts ?? []).map((s) => s.trim()).filter(Boolean);

  return (
    <div className="rounded-xl border border-[#DFD6FF] dark:border-[#342A5B] bg-[#FAF8FF] dark:bg-[#171326] p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#4930A8] dark:text-[#DFD5FF]">
          <Languages className="w-4 h-4 text-[#6D4AFF]" />
          <span>เลือกภาษาที่ต้องการกรอก / แก้ไขข้อมูล (8 ภาษา)</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {onAutoTranslateAll && (
            <button
              type="button"
              disabled={isTranslating || normalizedSources.length === 0}
              onClick={() => void onAutoTranslateAll()}
              className="h-8 px-3 rounded-lg bg-[#4930A8] hover:bg-[#3A248A] disabled:opacity-50 text-white text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {isTranslating && translateProgress ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Languages className="w-3.5 h-3.5" />
              )}
              <span>
                {isTranslating && translateProgress ? translateProgress : 'แปลทุกภาษา (7 ภาษา)'}
              </span>
            </button>
          )}

          {activeLang !== 'th' && onAutoTranslate && (
            <button
              type="button"
              disabled={isTranslating || normalizedSources.length === 0}
              onClick={() => void onAutoTranslate()}
              className="h-8 px-3 rounded-lg bg-[#6D4AFF] hover:bg-[#5734E6] disabled:opacity-50 text-white text-[11px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {isTranslating && !translateProgress ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>
                {isTranslating && !translateProgress ? 'กำลังแปลภาษา...' : 'แปลอัตโนมัติช่องที่ยังว่าง'}
              </span>
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5" data-no-translate>
        {LANGUAGE_OPTIONS.map((opt) => {
          const isActive = activeLang === opt.code;
          let filledCount = 0;
          if (opt.code !== 'th' && translations && normalizedSources.length > 0) {
            const langMap = translations[opt.code] ?? {};
            filledCount = normalizedSources.filter((src) => Boolean(langMap[src]?.trim())).length;
          }

          return (
            <button
              key={opt.code}
              type="button"
              onClick={() => onChangeLang(opt.code)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[#6D4AFF] border-[#6D4AFF] text-white shadow-xs'
                  : 'bg-white dark:bg-[#100E18] border-[#E6E3EF] dark:border-[#2C2645] text-[#5F5B70] dark:text-[#C4BED9] hover:border-[#6D4AFF]'
              }`}
            >
              <span className="font-mono font-semibold">{opt.shortLabel}</span>
              <span>{opt.code === 'th' ? 'ไทย (ต้นฉบับ)' : opt.label}</span>
              {opt.code !== 'th' && filledCount > 0 && (
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-semibold ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-[#EFEAFF] dark:bg-[#261E42] text-[#6D4AFF] dark:text-[#C5B6FF]'
                  }`}
                >
                  {filledCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <p className="text-[11px] font-light text-[#6F6B7E] dark:text-[#A19DB2]">
        {helperText ||
          (activeLang === 'th'
            ? 'โหมดภาษาไทย (ต้นฉบับ): กรอกข้อความหลักของระบบก่อน แล้วสลับแท็บภาษาด้านบนเพื่อคีย์คำแปลแต่ละภาษาได้ทันที'
            : `กำลังแก้ไขคำแปลภาษา ${LANGUAGE_OPTIONS.find((o) => o.code === activeLang)?.label ?? activeLang.toUpperCase()} — ข้อความที่คีย์ตรงนี้จะถูกใช้แสดงผลเป็นอันดับแรกแทนการแปลอัตโนมัติ`)}
      </p>
    </div>
  );
}
