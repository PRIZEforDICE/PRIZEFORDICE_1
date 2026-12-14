import { useEffect, useRef } from 'react';
import { Language, useLanguage } from '../context/LanguageContext';
import { lookupUiTranslation } from '../data/uiTranslations';
import { cmsStore } from '../services/cmsStore';

const SKIP_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'NOSCRIPT',
  'CODE',
  'PRE',
  'TEXTAREA',
  'INPUT',
  'SVG',
  'CANVAS',
  'MATH',
  'TEMPLATE',
]);

const PROTECTED_EXACT = new Set([
  'PRIZE FOR DICE',
  'PRIZEFORDICE.COM',
  'PRIZE',
  'DICE',
  'DICERED',
  'DICEBLUE',
  'SONRAY MUSIC',
  'TADA LABELS',
  'TADA ENTERTAINMENT',
  'DICETUBE',
  'DOCUMENTARY OF DICE',
  'TODAY UPDATE',
  'PRIZE GUIDE',
  'GALLERY',
  'WEBSITE',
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
  'X',
  'FACEBOOK',
  'TIKTOK',
  'INSTAGRAM',
  'IG',
  'YOUTUBE',
  'SPOTIFY',
  'APPLE MUSIC',
  'YOUTUBE MUSIC',
  'JOOX',
  'TH',
  'EN',
  'ZH',
  'JA',
  'KO',
  'ID',
  'VI',
  'MS',
]);

const CACHE_PREFIX = 'pfd_tr_v2_';
const MAX_LOCAL_CACHE_ENTRIES = 1600;
const GTX_LANG_CODE: Record<Exclude<Language, 'th'>, string> = {
  en: 'en',
  zh: 'zh-CN',
  ja: 'ja',
  ko: 'ko',
  id: 'id',
  vi: 'vi',
  ms: 'ms',
};

function hasThaiScript(text: string): boolean {
  return /[\u0E00-\u0E7F]/.test(text);
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'");
}

function isAlreadyTargetScript(text: string, targetLang: Language): boolean {
  if (hasThaiScript(text)) return false;
  if (targetLang === 'en') return true;
  if (targetLang === 'ja' && /[\u3040-\u30FF]/.test(text) && !/[A-Za-z]{4,}/.test(text)) {
    return true;
  }
  if (targetLang === 'ko' && /[\uAC00-\uD7AF\u1100-\u11FF]/.test(text) && !/[A-Za-z]{4,}/.test(text)) {
    return true;
  }
  if (targetLang === 'zh' && /[\u4E00-\u9FFF]/.test(text) && !/[A-Za-z]{4,}/.test(text)) {
    return true;
  }
  return false;
}

function isPoisonedIdentity(orig: string, translated: string, targetLang: Language): boolean {
  const a = orig.trim();
  const b = translated.trim();
  if (!b) return true;
  if (/MYMEMORY WARNING|QUERY LENGTH LIMIT|PLEASE SELECT TWO DISTINCT|NO QUERY SPECIFIED/i.test(b)) {
    return true;
  }
  if (a === b && targetLang !== 'th') {
    // Reject untranslated Thai script when target language is not Thai
    if (hasThaiScript(a)) return true;
  }
  return false;
}

function readLocalCache(lang: Language): Record<string, string> {
  if (lang === 'th') return {};
  try {
    const raw = window.localStorage.getItem(`${CACHE_PREFIX}${lang}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const cleaned: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof v === 'string') {
        const decoded = decodeHtmlEntities(v).trim();
        if (decoded && !isPoisonedIdentity(k, decoded, lang)) {
          cleaned[k] = decoded;
        }
      }
    }
    return cleaned;
  } catch {
    return {};
  }
}

function writeLocalCache(lang: Language, map: Record<string, string>) {
  if (lang === 'th') return;
  try {
    const entries = Object.entries(map).filter(([k, v]) => !isPoisonedIdentity(k, v, lang));
    const trimmed =
      entries.length > MAX_LOCAL_CACHE_ENTRIES
        ? Object.fromEntries(entries.slice(entries.length - MAX_LOCAL_CACHE_ENTRIES))
        : Object.fromEntries(entries);
    window.localStorage.setItem(`${CACHE_PREFIX}${lang}`, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors
  }
}

function shouldSkipText(raw: string, targetLang: Language): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length < 2) return true;
  if (PROTECTED_EXACT.has(trimmed.toUpperCase())) return true;
  // Pure numbers, symbols, punctuation, timestamps, or countdown values
  if (/^[\d\s:.,/%+\-—–•·()[\]{}#@!?|<>~=*&_°'"]+$/.test(trimmed)) return true;
  // URLs, handles, hashtags, emails
  if (/^(https?:\/\/|www\.|[@#][^\s]+|[^\s@]+@[^\s@]+\.[^\s@]+)$/i.test(trimmed)) return true;
  // Ignore copyright footer line
  if (/^Copyright\s+©/i.test(trimmed)) return true;
  // Skip text already written exclusively in the target script (and non-Thai text when English is active)
  if (isAlreadyTargetScript(trimmed, targetLang)) return true;
  return false;
}

function preserveEdgeWhitespace(original: string, translated: string): string {
  const lead = original.match(/^\s*/)?.[0] ?? '';
  const trail = original.match(/\s*$/)?.[0] ?? '';
  return `${lead}${translated.trim()}${trail}`;
}

function isNodeExcluded(node: Node): boolean {
  let el: Element | null = node.parentElement;
  while (el) {
    if (SKIP_TAGS.has(el.tagName)) return true;
    if (el.hasAttribute('data-no-translate') || el.getAttribute('translate') === 'no') return true;
    if (el.getAttribute('contenteditable') === 'true') return true;
    el = el.parentElement;
  }
  return false;
}

function isFieldExcluded(el: Element): boolean {
  let curr: Element | null = el;
  while (curr) {
    if (curr.hasAttribute('data-no-translate') || curr.getAttribute('translate') === 'no') {
      return true;
    }
    curr = curr.parentElement;
  }
  return false;
}

async function fetchWithTimeout(
  url: string,
  timeoutMs: number,
  init?: RequestInit
): Promise<Response> {
  if (typeof AbortController === 'undefined') {
    return fetch(url, init);
  }
  const controller = new AbortController();
  const timerId = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timerId);
  }
}

async function fetchSingleBrowserGtx(
  text: string,
  tl: string,
  targetLang: Exclude<Language, 'th'>
): Promise<{ translated?: string; rateLimited?: boolean }> {
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(
      tl
    )}&dt=t&q=${encodeURIComponent(text)}`;
    const resp = await fetchWithTimeout(url, 4500);
    if (resp.status === 429) return { rateLimited: true };
    if (!resp.ok) return {};
    const json = (await resp.json()) as unknown;
      if (Array.isArray(json) && Array.isArray(json[0])) {
        const translated = decodeHtmlEntities(
          (json[0] as unknown[])
            .map((part) => (Array.isArray(part) && typeof part[0] === 'string' ? part[0] : ''))
            .join('')
        ).trim();
        if (translated && !isPoisonedIdentity(text, translated, targetLang)) {
          return { translated };
        }
      }
    } catch {
      // Graceful skip
    }
    return {};
  }

async function fetchBrowserGtxFallback(
  texts: string[],
  targetLang: Exclude<Language, 'th'>
): Promise<{ results: Record<string, string>; rateLimited: boolean }> {
  const results: Record<string, string> = {};
  const tl = GTX_LANG_CODE[targetLang];
  if (!tl || texts.length === 0) return { results, rateLimited: false };

  let rateLimited = false;
  const BATCH_MARKER = '[[777]]';

  // Pack short strings into batches of up to 8 so visitor browser stays fast & well within rate limits
  const eligible = texts.filter((t) => Boolean(t) && t.length <= 600);
  const packs: string[][] = [];
  let currentPack: string[] = [];
  let currentEncodedLen = 0;

  for (const item of eligible) {
    const itemLen = encodeURIComponent(item).length;
    if (
      currentPack.length >= 8 ||
      (currentPack.length > 0 && currentEncodedLen + itemLen + 24 > 1200)
    ) {
      packs.push(currentPack);
      currentPack = [item];
      currentEncodedLen = itemLen;
    } else {
      currentPack.push(item);
      currentEncodedLen += itemLen + 24;
    }
  }
  if (currentPack.length > 0) {
    packs.push(currentPack);
  }

  for (const pack of packs) {
    if (rateLimited) break;
    if (pack.length === 1) {
      const res = await fetchSingleBrowserGtx(pack[0], tl, targetLang);
      if (res.rateLimited) {
        rateLimited = true;
        break;
      }
      if (res.translated) {
        results[pack[0]] = res.translated;
      }
      continue;
    }

    const joined = pack.join(`\n${BATCH_MARKER}\n`);
    try {
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(
        tl
      )}&dt=t&q=${encodeURIComponent(joined)}`;
      const resp = await fetchWithTimeout(url, 5500);
      if (resp.status === 429) {
        rateLimited = true;
        break;
      }
      if (resp.ok) {
        const json = (await resp.json()) as unknown;
        if (Array.isArray(json) && Array.isArray(json[0])) {
          const fullTranslated = (json[0] as unknown[])
            .map((part) => (Array.isArray(part) && typeof part[0] === 'string' ? part[0] : ''))
            .join('');
          const parts = fullTranslated.split(/\s*\[\s*\[+\s*777\s*\]+\s*\]\s*/g);
          if (parts.length === pack.length) {
            for (let i = 0; i < pack.length; i += 1) {
              const cand = decodeHtmlEntities(parts[i]).trim();
              if (cand && !isPoisonedIdentity(pack[i], cand, targetLang)) {
                results[pack[i]] = cand;
              }
            }
            continue;
          }
        }
      }
    } catch {
      // Fall through to per-item fallback for this pack
    }

    // Individual fallback for items if batched delimiter split did not align 1:1
    for (const item of pack) {
      if (rateLimited) break;
      const single = await fetchSingleBrowserGtx(item, tl, targetLang);
      if (single.rateLimited) {
        rateLimited = true;
        break;
      }
      if (single.translated) {
        results[item] = single.translated;
      }
    }
  }

  return { results, rateLimited };
}

export function AutoTranslateEngine() {
  const { lang, setTranslating } = useLanguage();
  const originalMapRef = useRef(new WeakMap<Text, string>());
  const lastTranslatedRef = useRef(new WeakMap<Text, string>());
  const placeholderOrigRef = useRef(new WeakMap<HTMLInputElement | HTMLTextAreaElement, string>());
  const placeholderLastRef = useRef(new WeakMap<HTMLInputElement | HTMLTextAreaElement, string>());
  const memCacheRef = useRef<Map<Language, Record<string, string>>>(new Map());
  const settledNoChangeRef = useRef<Set<string>>(new Set());
  const inFlightRef = useRef<Set<string>>(new Set());
  const gtxCooldownUntilRef = useRef<number>(0);
  const runIdRef = useRef(0);
  const isMutatingDomRef = useRef(false);

  useEffect(() => {
    runIdRef.current += 1;
    const currentRunId = runIdRef.current;

    const restoreAllToOriginal = () => {
      if (!document.body) return;
      isMutatingDomRef.current = true;
      try {
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        let node = walker.nextNode() as Text | null;
        while (node) {
          const orig = originalMapRef.current.get(node);
          const lastTr = lastTranslatedRef.current.get(node);
          if (orig !== undefined && lastTr !== undefined && node.nodeValue === lastTr) {
            node.nodeValue = orig;
            lastTranslatedRef.current.delete(node);
          }
          node = walker.nextNode() as Text | null;
        }

        const fields = document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
          'input[placeholder], textarea[placeholder]'
        );
        fields.forEach((field) => {
          const origPh = placeholderOrigRef.current.get(field);
          const lastPh = placeholderLastRef.current.get(field);
          if (origPh !== undefined && lastPh !== undefined && field.placeholder === lastPh) {
            field.placeholder = origPh;
            placeholderLastRef.current.delete(field);
          }
        });
      } finally {
        isMutatingDomRef.current = false;
      }
    };

    // Always restore DOM back to original source text whenever switching languages
    restoreAllToOriginal();

    if (lang === 'th') {
      setTranslating(false);
      return;
    }

    if (!memCacheRef.current.has(lang)) {
      memCacheRef.current.set(lang, readLocalCache(lang));
    }

    let debounceTimer: number | null = null;
    let idleCallbackId: number | null = null;
    let isDisposed = false;
    let isProcessing = false;
    let pendingRescan = false;

    const getCustomMap = () => {
      const allCustom = cmsStore.getCmsTranslations();
      const langMap = allCustom?.[lang];
      return langMap && typeof langMap === 'object' ? langMap : null;
    };

    const lookupCustom = (customMap: Record<string, string> | null, text: string): string | null => {
      if (!customMap) return null;
      const hit = customMap[text];
      return typeof hit === 'string' && hit.trim() ? hit.trim() : null;
    };

    const applyMapToNodes = (
      nodesToCheck: Array<{ node: Text; source: string; trimmed: string }>,
      fieldsToCheck: Array<{ field: HTMLInputElement | HTMLTextAreaElement; source: string; trimmed: string }>,
      lookupMap: Record<string, string>
    ) => {
      const customMap = getCustomMap();
      isMutatingDomRef.current = true;
      try {
        for (const entry of nodesToCheck) {
          if (!entry.node.isConnected) continue;
          const custom = lookupCustom(customMap, entry.trimmed);
          const instant = lookupUiTranslation(entry.trimmed, lang);
          const tr = custom || instant || lookupMap[entry.trimmed];
          if (tr && (Boolean(custom) || !isPoisonedIdentity(entry.trimmed, tr, lang))) {
            const nextValue = preserveEdgeWhitespace(entry.source, decodeHtmlEntities(tr));
            if (entry.node.nodeValue !== nextValue) {
              entry.node.nodeValue = nextValue;
            }
            lastTranslatedRef.current.set(entry.node, nextValue);
          }
        }

        for (const entry of fieldsToCheck) {
          if (!entry.field.isConnected) continue;
          const custom = lookupCustom(customMap, entry.trimmed);
          const instant = lookupUiTranslation(entry.trimmed, lang);
          const tr = custom || instant || lookupMap[entry.trimmed];
          if (tr && (Boolean(custom) || !isPoisonedIdentity(entry.trimmed, tr, lang))) {
            const cleanPh = decodeHtmlEntities(tr);
            if (entry.field.placeholder !== cleanPh) {
              entry.field.placeholder = cleanPh;
            }
            placeholderLastRef.current.set(entry.field, cleanPh);
          }
        }
      } finally {
        isMutatingDomRef.current = false;
      }
    };

    const processDomTree = async () => {
      if (isDisposed || currentRunId !== runIdRef.current) return;
      if (isProcessing) {
        pendingRescan = true;
        return;
      }
      isProcessing = true;
      pendingRescan = false;

      try {
        const cache = memCacheRef.current.get(lang) || {};
        const customMap = getCustomMap();
        const nodesToCheck: Array<{ node: Text; source: string; trimmed: string }> = [];
        const fieldsToCheck: Array<{
          field: HTMLInputElement | HTMLTextAreaElement;
          source: string;
          trimmed: string;
        }> = [];

        isMutatingDomRef.current = true;
        try {
          const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
          let node = walker.nextNode() as Text | null;
          while (node) {
            if (!isNodeExcluded(node) && typeof node.nodeValue === 'string') {
              const currentVal = node.nodeValue;
              const prevOrig = originalMapRef.current.get(node);
              const prevTr = lastTranslatedRef.current.get(node);

              let sourceText = currentVal;
              if (prevOrig !== undefined) {
                if (currentVal === prevTr || currentVal === prevOrig) {
                  sourceText = prevOrig;
                } else {
                  originalMapRef.current.set(node, currentVal);
                  lastTranslatedRef.current.delete(node);
                  sourceText = currentVal;
                }
              } else {
                originalMapRef.current.set(node, currentVal);
              }

              const trimmed = sourceText.trim();
              if (!shouldSkipText(sourceText, lang)) {
                nodesToCheck.push({ node, source: sourceText, trimmed });
              } else if (prevTr !== undefined && node.nodeValue === prevTr) {
                node.nodeValue = sourceText;
                lastTranslatedRef.current.delete(node);
              }
            }
            node = walker.nextNode() as Text | null;
          }

          const fields = document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
            'input[placeholder], textarea[placeholder]'
          );
          fields.forEach((field) => {
            if (isFieldExcluded(field)) return;
            const currentPh = field.placeholder || '';
            const prevOrig = placeholderOrigRef.current.get(field);
            const prevTr = placeholderLastRef.current.get(field);

            let sourcePh = currentPh;
            if (prevOrig !== undefined) {
              if (currentPh === prevTr || currentPh === prevOrig) {
                sourcePh = prevOrig;
              } else {
                placeholderOrigRef.current.set(field, currentPh);
                placeholderLastRef.current.delete(field);
                sourcePh = currentPh;
              }
            } else {
              placeholderOrigRef.current.set(field, currentPh);
            }

            const trimmed = sourcePh.trim();
            if (!shouldSkipText(sourcePh, lang)) {
              fieldsToCheck.push({ field, source: sourcePh, trimmed });
            }
          });
        } finally {
          isMutatingDomRef.current = false;
        }

        const missingSet = new Set<string>();
        isMutatingDomRef.current = true;
        try {
          for (const entry of nodesToCheck) {
            const custom = lookupCustom(customMap, entry.trimmed);
            const instant = lookupUiTranslation(entry.trimmed, lang);
            const cachedValue = custom || instant || cache[entry.trimmed];
            if (cachedValue && (Boolean(custom) || !isPoisonedIdentity(entry.trimmed, cachedValue, lang))) {
              const nextValue = preserveEdgeWhitespace(entry.source, decodeHtmlEntities(cachedValue));
              if (entry.node.nodeValue !== nextValue) {
                entry.node.nodeValue = nextValue;
              }
              lastTranslatedRef.current.set(entry.node, nextValue);
            } else if (
              !inFlightRef.current.has(`${lang}:${entry.trimmed}`) &&
              !settledNoChangeRef.current.has(`${lang}:${entry.trimmed}`)
            ) {
              missingSet.add(entry.trimmed);
            }
          }

          for (const entry of fieldsToCheck) {
            const custom = lookupCustom(customMap, entry.trimmed);
            const instant = lookupUiTranslation(entry.trimmed, lang);
            const cachedValue = custom || instant || cache[entry.trimmed];
            if (cachedValue && (Boolean(custom) || !isPoisonedIdentity(entry.trimmed, cachedValue, lang))) {
              const cleanPh = decodeHtmlEntities(cachedValue);
              if (entry.field.placeholder !== cleanPh) {
                entry.field.placeholder = cleanPh;
              }
              placeholderLastRef.current.set(entry.field, cleanPh);
            } else if (
              !inFlightRef.current.has(`${lang}:${entry.trimmed}`) &&
              !settledNoChangeRef.current.has(`${lang}:${entry.trimmed}`)
            ) {
              missingSet.add(entry.trimmed);
            }
          }
        } finally {
          isMutatingDomRef.current = false;
        }

        const missingList = Array.from(missingSet);
        if (missingList.length === 0) {
          setTranslating(false);
          return;
        }

        setTranslating(true);
        const CHUNK_SIZE = 25;
        const stillUntranslated: string[] = [];

        for (let i = 0; i < missingList.length; i += CHUNK_SIZE) {
          if (isDisposed || currentRunId !== runIdRef.current) break;
          const batch = missingList.slice(i, i + CHUNK_SIZE);
          batch.forEach((s) => inFlightRef.current.add(`${lang}:${s}`));

          try {
            let res = await fetchWithTimeout('/api/translate', 12_000, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ targetLang: lang, texts: batch }),
            });
            if ((res.status === 429 || res.status === 503) && !isDisposed) {
              await new Promise((r) => window.setTimeout(r, 750));
              if (!isDisposed && currentRunId === runIdRef.current) {
                res = await fetchWithTimeout('/api/translate', 12_000, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ targetLang: lang, texts: batch }),
                });
              }
            }
            if (res.ok) {
              const payload = (await res.json()) as {
                translations?: Record<string, string>;
                untranslated?: string[];
              };
              const map = payload.translations;
              const latestCache = memCacheRef.current.get(lang) || {};
              if (map && typeof map === 'object') {
                for (const [k, v] of Object.entries(map)) {
                  if (typeof v === 'string') {
                    const trimmedV = decodeHtmlEntities(v).trim();
                    if (trimmedV === k.trim() && !hasThaiScript(k)) {
                      settledNoChangeRef.current.add(`${lang}:${k}`);
                    } else if (!isPoisonedIdentity(k, trimmedV, lang)) {
                      latestCache[k] = trimmedV;
                    }
                  }
                }
                memCacheRef.current.set(lang, latestCache);
                writeLocalCache(lang, latestCache);
                if (!isDisposed && currentRunId === runIdRef.current) {
                  applyMapToNodes(nodesToCheck, fieldsToCheck, latestCache);
                }
              }
              if (Array.isArray(payload.untranslated)) {
                for (const item of payload.untranslated) {
                  if (
                    typeof item === 'string' &&
                    !latestCache[item] &&
                    !settledNoChangeRef.current.has(`${lang}:${item}`)
                  ) {
                    stillUntranslated.push(item);
                  }
                }
              } else {
                for (const orig of batch) {
                  if (!latestCache[orig] && !settledNoChangeRef.current.has(`${lang}:${orig}`)) {
                    stillUntranslated.push(orig);
                  }
                }
              }
            } else {
              stillUntranslated.push(...batch);
            }
          } catch {
            stillUntranslated.push(...batch);
          } finally {
            batch.forEach((s) => inFlightRef.current.delete(`${lang}:${s}`));
          }
        }

        // Batched visitor-IP GTX fallback for any remaining strings server could not resolve
        if (
          !isDisposed &&
          currentRunId === runIdRef.current &&
          stillUntranslated.length > 0 &&
          Date.now() >= gtxCooldownUntilRef.current
        ) {
          const uniqueFallback = Array.from(new Set(stillUntranslated));
          try {
            const { results: gtxMap, rateLimited } = await fetchBrowserGtxFallback(uniqueFallback, lang);
            if (rateLimited) {
              gtxCooldownUntilRef.current = Date.now() + 60_000;
            }
            const entries = Object.entries(gtxMap);
            const latestCache = memCacheRef.current.get(lang) || {};
            for (const [k, v] of entries) {
              if (v.trim() === k.trim() && !hasThaiScript(k)) {
                settledNoChangeRef.current.add(`${lang}:${k}`);
              } else {
                latestCache[k] = v;
              }
            }
            if (entries.length > 0) {
              memCacheRef.current.set(lang, latestCache);
              writeLocalCache(lang, latestCache);
              if (!isDisposed && currentRunId === runIdRef.current) {
                applyMapToNodes(nodesToCheck, fieldsToCheck, latestCache);
              }
            }
          } catch {
            gtxCooldownUntilRef.current = Date.now() + 60_000;
          }
        }
      } finally {
        isProcessing = false;
        if (!isDisposed && currentRunId === runIdRef.current) {
          setTranslating(false);
          if (pendingRescan) {
            pendingRescan = false;
            scheduleProcess();
          }
        }
      }
    };

    const scheduleProcess = () => {
      if (isDisposed) return;
      if (debounceTimer) window.clearTimeout(debounceTimer);
      if (idleCallbackId !== null && typeof window.cancelIdleCallback === 'function') {
        window.cancelIdleCallback(idleCallbackId);
        idleCallbackId = null;
      }
      debounceTimer = window.setTimeout(() => {
        if (typeof window.requestIdleCallback === 'function') {
          idleCallbackId = window.requestIdleCallback(
            () => {
              idleCallbackId = null;
              void processDomTree();
            },
            { timeout: 140 }
          );
        } else {
          void processDomTree();
        }
      }, 110);
    };

    void processDomTree();

    const onCmsUpdated = () => scheduleProcess();
    window.addEventListener('pfd-cms-updated', onCmsUpdated);

    const observer = new MutationObserver((mutations) => {
      if (isMutatingDomRef.current) return;
      const hasTranslatableMutation = mutations.some((m) => {
        if (m.type === 'characterData') {
          return !isNodeExcluded(m.target);
        }
        if (isNodeExcluded(m.target)) return false;
        if (m.addedNodes.length === 0) return false;
        for (let i = 0; i < m.addedNodes.length; i += 1) {
          const added = m.addedNodes[i];
          if (added.nodeType === Node.TEXT_NODE) {
            if (!isNodeExcluded(added)) return true;
          } else if (added.nodeType === Node.ELEMENT_NODE) {
            const el = added as Element;
            if (
              !SKIP_TAGS.has(el.tagName) &&
              !el.hasAttribute('data-no-translate') &&
              el.getAttribute('translate') !== 'no'
            ) {
              return true;
            }
          }
        }
        return false;
      });
      if (hasTranslatableMutation) {
        scheduleProcess();
      }
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    });

    return () => {
      isDisposed = true;
      window.removeEventListener('pfd-cms-updated', onCmsUpdated);
      if (debounceTimer) window.clearTimeout(debounceTimer);
      if (idleCallbackId !== null && typeof window.cancelIdleCallback === 'function') {
        window.cancelIdleCallback(idleCallbackId);
      }
      observer.disconnect();
      restoreAllToOriginal();
    };
  }, [lang, setTranslating]);

  return null;
}
