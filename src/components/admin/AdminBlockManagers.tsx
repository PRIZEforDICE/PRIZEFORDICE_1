import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ExternalLink,
  Eye,
  EyeOff,
  Film,
  GripVertical,
  HelpCircle,
  Image as ImageIcon,
  LayoutList,
  Lock,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { Reorder, useDragControls } from 'motion/react';
import { FormEvent, ReactNode, useState } from 'react';
import { getLanguageOption, Language } from '../../context/LanguageContext';
import { defaultFaqs } from '../../data/faqs';
import { workCategoryBlocks as defaultWorkCategoryBlocks } from '../../data/works';
import { cmsStore } from '../../services/cmsStore';
import {
  ArtistMember,
  CmsTranslationsMap,
  CustomPageBlock,
  DiceCategoryBlock,
  DiceChartEntry,
  DiceLiveCounterItem,
  DiceRollPick,
  EditablePageKey,
  EventStatus,
  EventType,
  FaqCategory,
  FaqItem,
  GalleryItem,
  HeroBannerItem,
  HomepageSectionConfig,
  LOCKED_COPYRIGHT,
  MegaMenuSpotlight,
  NavMenuItem,
  NewsCategory,
  NewsItem,
  normalizeScheduleMode,
  PageOverrideConfig,
  ScheduleEvent,
  ScheduleMode,
  SiteSettings,
  TodayUpdateItem,
  WorkCategoryBlock,
  WorkItem,
  WorkSectionSlug,
} from '../../types/cms';
import { slugifySeoSlug, truncateSeoText } from '../../utils/seoMeta';
import { isAnyVideoUrl, SmartMedia } from '../SmartMedia';
import { AdminMediaUploader } from './AdminMediaUploader';
import {
  AdminMultiLangBar,
  autoTranslateMissingForLang,
  getCustomTranslationValue,
  requestAutoTranslateBatch,
  setCustomTranslationEntry,
  TARGET_LANGUAGE_OPTIONS,
} from './AdminMultiLangBar';
import {
  AdminConfirmDialog,
  AdminSaveBar,
  PendingConfirmAction,
  useAdminDirtySync,
  useAdminDraft,
} from './AdminSaveControls';

const inputCls =
  'h-9 px-3 rounded-lg bg-white dark:bg-[#0F0E15] border border-[#E6E3EF] dark:border-[#282438] text-xs font-normal text-[#22212A] dark:text-[#F4F3F8] placeholder:font-light placeholder:text-[#A39EB5] dark:placeholder:text-[#625C78] focus:outline-none focus:border-[#6D4AFF] w-full';
const textareaCls =
  'p-3 rounded-lg bg-white dark:bg-[#0F0E15] border border-[#E6E3EF] dark:border-[#282438] text-xs font-normal text-[#22212A] dark:text-[#F4F3F8] placeholder:font-light placeholder:text-[#A39EB5] dark:placeholder:text-[#625C78] focus:outline-none focus:border-[#6D4AFF] w-full';
const labelCls = 'block text-[11px] font-medium text-[#6F6B7E] dark:text-[#A19DB2] mb-1';

function mergeVisibleReorder<T extends { id: string }>(
  fullList: T[],
  reorderedVisible: T[]
): T[] {
  if (reorderedVisible.length === fullList.length) return reorderedVisible;
  const visibleIds = new Set(reorderedVisible.map((x) => x.id));
  let idx = 0;
  return fullList.map((item) => {
    if (visibleIds.has(item.id)) {
      const replacement = reorderedVisible[idx];
      idx += 1;
      return replacement;
    }
    return item;
  });
}

function ManagerHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E6E3EF] dark:border-[#262236]">
      <div>
        <h2 className="text-base font-semibold text-[#22212A] dark:text-[#F4F3F8]">{title}</h2>
        <p className="text-xs text-[#777584] dark:text-[#A19DB2] mt-0.5">{subtitle}</p>
      </div>
      {action}
    </div>
  );
}

function AddToggleButton({
  open,
  onToggle,
  label = 'เพิ่มรายการใหม่',
}: {
  open: boolean;
  onToggle: () => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className={`h-9 px-3.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
        open
          ? 'border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#14121C] text-[#777584] dark:text-[#A19DB2] hover:border-[#6D4AFF]'
          : 'bg-[#6D4AFF] hover:bg-[#5734E6] text-white'
      }`}
    >
      <Plus className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-45' : ''}`} />
      <span>{open ? 'ปิดฟอร์มเพิ่ม' : label}</span>
    </button>
  );
}

function DraggableRow<T>({
  item,
  onDragEnd,
  children,
}: {
  item: T;
  onDragEnd?: () => void;
  children: ReactNode;
}) {
  const dragControls = useDragControls();
  return (
    <Reorder.Item
      value={item}
      dragListener={false}
      dragControls={dragControls}
      onDragEnd={onDragEnd}
      whileDrag={{
        scale: 1.005,
        boxShadow: '0 14px 32px -12px rgba(109, 74, 255, 0.22)',
      }}
      className="rounded-xl bg-white dark:bg-[#14121C] border border-[#E6E3EF] dark:border-[#282438] flex items-stretch overflow-hidden"
    >
      <div
        onPointerDown={(e) => dragControls.start(e)}
        title="กดค้างแล้วลากเพื่อสลับลำดับ"
        aria-label="กดค้างแล้วลากเพื่อสลับลำดับ"
        className="w-10 sm:w-11 shrink-0 flex flex-col items-center justify-center gap-0.5 bg-[#FAF9FC] dark:bg-[#181523] border-r border-[#ECE9F4] dark:border-[#262236] text-[#9A95AC] hover:text-[#6D4AFF] hover:bg-[#F3EFFF] dark:hover:bg-[#221B3A] cursor-grab active:cursor-grabbing touch-none select-none transition-colors"
      >
        <GripVertical className="w-4 h-4" />
      </div>
      <div className="flex-1 min-w-0 p-3.5 sm:p-4">{children}</div>
    </Reorder.Item>
  );
}

/* ============================================================================
 * 1. HOMEPAGE BLOCK ORDER & VISIBILITY
 * ========================================================================== */
export function AdminHomepageSectionsManager() {
  const {
    draft: sections,
    setDraft: setSections,
    markSaved,
    discard,
    isDirty,
  } = useAdminDraft<HomepageSectionConfig[]>(() =>
    [...cmsStore.getHomepageSections()].sort((a, b) => a.order - b.order)
  );
  useAdminDirtySync(isDirty);

  const [isSaving, setIsSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const normalized = sections.map((s, idx) => ({ ...s, order: idx + 1 }));
      const saved = cmsStore.saveHomepageSections(normalized);
      await cmsStore.flushServerSync();
      markSaved(saved);
      setLastSavedAt(Date.now());
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-5 sm:p-6 space-y-4">
        <ManagerHeader
          title="จัดลำดับ & เปิด/ปิดบล็อกหน้าแรก"
          subtitle="กดค้างที่แถบจุดด้านซ้ายแล้วลากขึ้น-ลง จากนั้นกดเซฟยืนยันบันทึกลงเว็บไซต์"
        />

        <Reorder.Group
          axis="y"
          values={sections}
          onReorder={(next) => setSections(next.map((s, idx) => ({ ...s, order: idx + 1 })))}
          className="space-y-2.5"
        >
          {sections.map((sec, idx) => (
            <DraggableRow key={sec.id} item={sec}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span className="text-xs font-medium text-[#6D4AFF] dark:text-[#B9A7FF] tabular-nums w-6 shrink-0">
                    #{idx + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-[#22212A] dark:text-[#F4F3F8]">{sec.title}</p>
                    <p className="text-xs font-light text-[#777584] dark:text-[#A19DB2] mt-0.5">
                      {sec.description}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setSections((prev) =>
                      prev.map((s) => (s.id === sec.id ? { ...s, visible: !s.visible } : s))
                    )
                  }
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                    sec.visible
                      ? 'bg-[#F1ECFF] dark:bg-[#221B3A] text-[#5B3CE8] dark:text-[#D5C9FF]'
                      : 'bg-[#F4F3F7] dark:bg-[#1E1B29] text-[#777584]'
                  }`}
                >
                  {sec.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  <span>{sec.visible ? 'แสดงอยู่' : 'ซ่อนอยู่'}</span>
                </button>
              </div>
            </DraggableRow>
          ))}
        </Reorder.Group>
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

/* ============================================================================
 * 2. HERO BANNERS MANAGER (16:9)
 * ========================================================================== */
export function AdminHeroBannersManager() {
  const {
    draft: banners,
    setDraft: setBanners,
    markSaved,
    discard,
    isDirty,
  } = useAdminDraft<HeroBannerItem[]>(() => cmsStore.getHeroBanners());
  useAdminDirtySync(isDirty);

  const [showAdd, setShowAdd] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmAction | null>(null);

  const [newBanner, setNewBanner] = useState({
    image: '',
    linkUrl: '',
    platformName: '',
    imageAlt: '',
  });

  const persistBanners = async (list: HeroBannerItem[]) => {
    setIsSaving(true);
    try {
      const normalized = list.map((b, i) => ({ ...b, order: i + 1 }));
      const saved = cmsStore.saveHeroBanners(normalized);
      await cmsStore.flushServerSync();
      markSaved(saved);
      setLastSavedAt(Date.now());
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!newBanner.image.trim()) return;
    const item: HeroBannerItem = {
      id: `banner-${Date.now()}`,
      image: newBanner.image.trim(),
      imageAlt: newBanner.imageAlt.trim() || 'DICE Banner',
      linkUrl: newBanner.linkUrl.trim() || '/',
      platformName: newBanner.platformName.trim() || 'Link',
      order: 1,
      isActive: true,
    };
    const nextList = [item, ...banners].map((b, i) => ({ ...b, order: i + 1 }));
    const resetForm = () => {
      setNewBanner({ image: '', linkUrl: '', platformName: '', imageAlt: '' });
      setShowAdd(false);
      setPendingConfirm(null);
    };
    setPendingConfirm({
      mode: 'add',
      itemLabel: item.imageAlt || item.platformName,
      applyDraft: () => {
        setBanners(nextList);
        resetForm();
      },
      saveNow: async () => {
        await persistBanners(nextList);
        resetForm();
      },
    });
  };

  const requestDelete = (banner: HeroBannerItem) => {
    const nextList = banners
      .filter((x) => x.id !== banner.id)
      .map((b, i) => ({ ...b, order: i + 1 }));
    setPendingConfirm({
      mode: 'delete',
      itemLabel: banner.imageAlt || banner.platformName || 'แบรนเนอร์',
      applyDraft: () => {
        setBanners(nextList);
        setPendingConfirm(null);
      },
      saveNow: async () => {
        await persistBanners(nextList);
        setPendingConfirm(null);
      },
    });
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-5 sm:p-6 space-y-4">
        <ManagerHeader
          title="แบรนเนอร์หน้าแรก (16:9)"
          subtitle="กดค้างที่แถบจุดด้านซ้ายแล้วลากสลับลำดับแบรนเนอร์ และกดเซฟยืนยันบันทึกลงเว็บไซต์ทุกครั้ง"
          action={<AddToggleButton open={showAdd} onToggle={() => setShowAdd((v) => !v)} label="เพิ่มแบรนเนอร์" />}
        />

        {showAdd && (
          <form
            onSubmit={handleAddSubmit}
            className="space-y-3 rounded-xl bg-[#FAF9FC] dark:bg-[#110F18] p-4 border border-[#E6E3EF] dark:border-[#282438]"
          >
            <AdminMediaUploader
              label="อัปโหลดภาพหรือวิดีโอ (สัดส่วน 16:9)"
              value={newBanner.image}
              onChange={(url) => setNewBanner({ ...newBanner, image: url })}
            />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className={labelCls}>ลิงก์เมื่อคลิก</label>
                <input
                  className={inputCls}
                  value={newBanner.linkUrl}
                  onChange={(e) => setNewBanner({ ...newBanner, linkUrl: e.target.value })}
                  placeholder="ตัวอย่าง: https://www.youtube.com/..."
                />
              </div>
              <div>
                <label className={labelCls}>ชื่อแพลตฟอร์ม</label>
                <input
                  className={inputCls}
                  value={newBanner.platformName}
                  onChange={(e) => setNewBanner({ ...newBanner, platformName: e.target.value })}
                  placeholder="ตัวอย่าง: YouTube @DICE.SONRAY"
                />
              </div>
              <div>
                <label className={labelCls}>คำอธิบายภาพ</label>
                <div className="flex gap-2">
                  <input
                    className={inputCls}
                    value={newBanner.imageAlt}
                    onChange={(e) => setNewBanner({ ...newBanner, imageAlt: e.target.value })}
                    placeholder="ตัวอย่าง: DICE New Single"
                  />
                  <button
                    type="submit"
                    disabled={!newBanner.image.trim()}
                    className="h-9 px-4 rounded-xl bg-[#6D4AFF] hover:bg-[#5734E6] disabled:opacity-50 text-white text-xs font-medium shrink-0 cursor-pointer"
                  >
                    เพิ่มแบรนเนอร์
                  </button>
                </div>
              </div>
            </div>
          </form>
        )}

        <Reorder.Group
          axis="y"
          values={banners}
          onReorder={(next) => setBanners(next.map((b, i) => ({ ...b, order: i + 1 })))}
          className="space-y-2.5"
        >
          {banners.map((b, idx) => {
            const isExpanded = expandedId === b.id;
            return (
              <DraggableRow key={b.id} item={b}>
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="w-28 aspect-[16/9] rounded-lg overflow-hidden bg-[#171326] shrink-0 border border-[#E6E3EF] dark:border-[#282438]">
                      <SmartMedia src={b.image} alt={b.imageAlt} className="w-full h-full object-cover" />
                    </div>
                    <div className="flex-1 min-w-[180px]">
                      <p className="text-xs font-medium truncate">
                        <span className="text-[#6D4AFF] mr-1.5 tabular-nums">#{idx + 1}</span>
                        {b.imageAlt || 'DICE Banner'}
                      </p>
                      <p className="text-[11px] font-light text-[#777584] dark:text-[#A19DB2] truncate mt-0.5">
                        {b.platformName} · {b.linkUrl}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setBanners((prev) =>
                            prev.map((x) => (x.id === b.id ? { ...x, isActive: !x.isActive } : x))
                          )
                        }
                        className={`h-8 px-2.5 rounded-lg text-[11px] font-medium cursor-pointer ${
                          b.isActive
                            ? 'bg-[#F1ECFF] dark:bg-[#221B3A] text-[#5B3CE8] dark:text-[#D5C9FF]'
                            : 'bg-[#F4F3F7] dark:bg-[#1E1B29] text-[#777584]'
                        }`}
                      >
                        {b.isActive ? 'ใช้งานอยู่' : 'ปิดไว้'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : b.id)}
                        className="h-8 px-3 rounded-lg border border-[#E6E3EF] dark:border-[#282438] text-xs font-normal inline-flex items-center gap-1 hover:border-[#6D4AFF] cursor-pointer"
                      >
                        <span>แก้ไข</span>
                        {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => requestDelete(b)}
                        className="h-8 px-2.5 rounded-lg border border-red-200 dark:border-red-900/50 text-red-600 text-xs inline-flex items-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="pt-3 border-t border-[#ECE9F4] dark:border-[#262236] space-y-3">
                      <AdminMediaUploader
                        label="เปลี่ยนภาพหรือวิดีโอ"
                        compact
                        value={b.image}
                        onChange={(url) =>
                          setBanners((prev) =>
                            prev.map((x) => (x.id === b.id ? { ...x, image: url } : x))
                          )
                        }
                      />
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                        <input
                          className={inputCls}
                          value={b.linkUrl}
                          placeholder="ลิงก์ปลายทาง"
                          onChange={(e) =>
                            setBanners((prev) =>
                              prev.map((x) => (x.id === b.id ? { ...x, linkUrl: e.target.value } : x))
                            )
                          }
                        />
                        <input
                          className={inputCls}
                          value={b.platformName}
                          placeholder="ชื่อแพลตฟอร์ม"
                          onChange={(e) =>
                            setBanners((prev) =>
                              prev.map((x) => (x.id === b.id ? { ...x, platformName: e.target.value } : x))
                            )
                          }
                        />
                        <input
                          className={inputCls}
                          value={b.imageAlt}
                          placeholder="คำอธิบายภาพ"
                          onChange={(e) =>
                            setBanners((prev) =>
                              prev.map((x) => (x.id === b.id ? { ...x, imageAlt: e.target.value } : x))
                            )
                          }
                        />
                      </div>
                    </div>
                  )}
                </div>
              </DraggableRow>
            );
          })}
        </Reorder.Group>
      </div>

      <AdminSaveBar
        isDirty={isDirty}
        isSaving={isSaving}
        lastSavedAt={lastSavedAt}
        onSave={() => persistBanners(banners)}
        onDiscard={discard}
      />

      <AdminConfirmDialog
        pending={pendingConfirm}
        isSaving={isSaving}
        onCancel={() => setPendingConfirm(null)}
      />
    </div>
  );
}

/* ============================================================================
 * 3. TODAY UPDATE MANAGER
 * ========================================================================== */
export function AdminTodayUpdateManager() {
  const {
    draft: updates,
    setDraft: setUpdates,
    markSaved,
    discard,
    isDirty,
  } = useAdminDraft<TodayUpdateItem[]>(() => cmsStore.getTodayUpdates());
  useAdminDirtySync(isDirty);

  const [showAdd, setShowAdd] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmAction | null>(null);

  const [newUpdate, setNewUpdate] = useState({
    title: '',
    summary: '',
    tag: '',
    image: '',
    videoUrl: '',
    linkUrl: '',
  });

  const persistUpdates = async (list: TodayUpdateItem[]) => {
    setIsSaving(true);
    try {
      const saved = cmsStore.saveTodayUpdates(list);
      await cmsStore.flushServerSync();
      markSaved(saved);
      setLastSavedAt(Date.now());
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!newUpdate.title.trim()) return;
    const tags = newUpdate.tag
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const rawImage = newUpdate.image.trim();
    const rawVideo = newUpdate.videoUrl.trim();
    const hasVideo = Boolean(rawVideo) || isAnyVideoUrl(rawImage);
    const nextItem: TodayUpdateItem = {
      id: `tu-${Date.now()}`,
      tags: tags.length > 0 ? tags : ['TODAY UPDATE'],
      title: newUpdate.title.trim(),
      summary: newUpdate.summary.trim(),
      authorName: 'PRIZE FOR DICE',
      authorAvatar: '/assets/aistudio/PRIZEFORDICEBKnoBG_f582355f.png',
      publishedDate: new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: '2-digit',
        year: 'numeric',
      }),
      readTime: '2 min read',
      likesCount: 0,
      viewsCount: 1,
      image:
        rawImage ||
        (rawVideo ? '' : '/src/assets/images/news_lead_showcase_1795877650029.jpg'),
      imageAlt: newUpdate.title.trim(),
      linkUrl: newUpdate.linkUrl.trim() || '/news',
      videoUrl: rawVideo || undefined,
      mediaType: hasVideo ? 'video' : 'image',
    };
    const nextList = [nextItem, ...updates];
    const resetForm = () => {
      setNewUpdate({ title: '', summary: '', tag: '', image: '', videoUrl: '', linkUrl: '' });
      setShowAdd(false);
      setPendingConfirm(null);
    };
    setPendingConfirm({
      mode: 'add',
      itemLabel: nextItem.title,
      applyDraft: () => {
        setUpdates(nextList);
        resetForm();
      },
      saveNow: async () => {
        await persistUpdates(nextList);
        resetForm();
      },
    });
  };

  const requestDelete = (u: TodayUpdateItem) => {
    const nextList = updates.filter((x) => x.id !== u.id);
    setPendingConfirm({
      mode: 'delete',
      itemLabel: u.title,
      applyDraft: () => {
        setUpdates(nextList);
        setPendingConfirm(null);
      },
      saveNow: async () => {
        await persistUpdates(nextList);
        setPendingConfirm(null);
      },
    });
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-5 sm:p-6 space-y-4">
        <ManagerHeader
          title="TODAY UPDATE"
          subtitle="กดค้างที่แถบจุดด้านซ้ายแล้วลากสลับลำดับ จากนั้นกดเซฟยืนยันบันทึกลงเว็บไซต์"
          action={<AddToggleButton open={showAdd} onToggle={() => setShowAdd((v) => !v)} label="เพิ่มอัปเดต" />}
        />

        {showAdd && (
          <form
            onSubmit={handleAddSubmit}
            className="space-y-3 rounded-xl bg-[#FAF9FC] dark:bg-[#110F18] p-4 border border-[#E6E3EF] dark:border-[#282438]"
          >
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              <AdminMediaUploader
                label="รูปภาพปก / ภาพประกอบ (หรืออัปโหลดวิดีโอ)"
                value={newUpdate.image}
                onChange={(url) => setNewUpdate({ ...newUpdate, image: url })}
              />
              <AdminMediaUploader
                label="คลิปวิดีโอ (อัปโหลด .mp4/.webm/.mov หรือวาง URL / YouTube)"
                accept="video/mp4,video/webm,video/quicktime,video/x-m4v,video/m4v,video/ogg"
                helperText="อัปโหลดคลิปวิดีโอสูงสุด 50MB (.mp4, .webm, .mov, .m4v) หรือกดปุ่ม URL เพื่อวางลิงก์ YouTube / คลิปวิดีโอ"
                value={newUpdate.videoUrl}
                onChange={(url) => setNewUpdate({ ...newUpdate, videoUrl: url })}
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>หัวข้อ</label>
                <input
                  className={inputCls}
                  value={newUpdate.title}
                  onChange={(e) => setNewUpdate({ ...newUpdate, title: e.target.value })}
                  placeholder="ตัวอย่าง: อัปเดตตารางซ้อมและ VLOG ใหม่ล่าสุด"
                />
              </div>
              <div>
                <label className={labelCls}>แท็ก (คั่นด้วย ,)</label>
                <input
                  className={inputCls}
                  value={newUpdate.tag}
                  onChange={(e) => setNewUpdate({ ...newUpdate, tag: e.target.value })}
                  placeholder="ตัวอย่าง: TODAY UPDATE, Vlog"
                />
              </div>
              <div>
                <label className={labelCls}>คำบรรยายสั้น</label>
                <input
                  className={inputCls}
                  value={newUpdate.summary}
                  onChange={(e) => setNewUpdate({ ...newUpdate, summary: e.target.value })}
                  placeholder="ตัวอย่าง: สรุปบรรยากาศเบื้องหลังของวันนี้"
                />
              </div>
              <div>
                <label className={labelCls}>ลิงก์ปลายทาง</label>
                <div className="flex gap-2">
                  <input
                    className={inputCls}
                    value={newUpdate.linkUrl}
                    onChange={(e) => setNewUpdate({ ...newUpdate, linkUrl: e.target.value })}
                    placeholder="ตัวอย่าง: /news หรือ https://..."
                  />
                  <button
                    type="submit"
                    disabled={!newUpdate.title.trim()}
                    className="h-9 px-4 rounded-xl bg-[#6D4AFF] hover:bg-[#5734E6] disabled:opacity-50 text-white text-xs font-medium shrink-0 cursor-pointer"
                  >
                    เพิ่มอัปเดต
                  </button>
                </div>
              </div>
            </div>
          </form>
        )}

        <Reorder.Group axis="y" values={updates} onReorder={setUpdates} className="space-y-2.5">
          {updates.map((u, idx) => {
            const isExpanded = expandedId === u.id;
            const hasVideoClip = Boolean(u.videoUrl?.trim()) || isAnyVideoUrl(u.image);
            return (
              <DraggableRow key={u.id} item={u}>
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="relative w-16 h-12 rounded-lg overflow-hidden bg-[#171326] shrink-0">
                      <SmartMedia
                        src={u.videoUrl || u.image}
                        alt={u.imageAlt}
                        className="w-full h-full object-cover"
                      />
                      {hasVideoClip && (
                        <span className="absolute bottom-0.5 right-0.5 inline-flex items-center gap-0.5 px-1 py-0.5 rounded bg-black/75 text-white text-[9px] font-semibold">
                          <Film className="w-2.5 h-2.5 text-sky-300" />
                        </span>
                      )}
                    </div>
                    <div className="flex-1 min-w-[180px]">
                      <p className="text-xs font-medium line-clamp-1">
                        <span className="text-[#6D4AFF] mr-1.5 tabular-nums">#{idx + 1}</span>
                        {u.title}
                      </p>
                      <p className="text-[11px] font-light text-[#777584] dark:text-[#A19DB2]">
                        {u.publishedDate} · {u.tags.join(', ')}
                        {hasVideoClip ? ' · คลิปวิดีโอ' : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : u.id)}
                        className="h-8 px-3 rounded-lg border border-[#E6E3EF] dark:border-[#282438] text-xs font-normal inline-flex items-center gap-1 hover:border-[#6D4AFF] cursor-pointer"
                      >
                        <span>แก้ไข</span>
                        {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => requestDelete(u)}
                        className="h-8 px-2.5 rounded-lg border border-red-200 dark:border-red-900/50 text-red-600 text-xs inline-flex items-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="pt-3 border-t border-[#ECE9F4] dark:border-[#262236] space-y-3">
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                        <AdminMediaUploader
                          label="ภาพปก / ภาพประกอบ"
                          compact
                          value={u.image}
                          onChange={(url) =>
                            setUpdates((prev) =>
                              prev.map((x) =>
                                x.id === u.id
                                  ? {
                                      ...x,
                                      image: url,
                                      mediaType:
                                        Boolean(x.videoUrl?.trim()) || isAnyVideoUrl(url)
                                          ? 'video'
                                          : 'image',
                                    }
                                  : x
                              )
                            )
                          }
                        />
                        <AdminMediaUploader
                          label="คลิปวิดีโอ (MP4 / WebM / MOV หรือ YouTube URL)"
                          compact
                          accept="video/mp4,video/webm,video/quicktime,video/x-m4v,video/m4v,video/ogg"
                          value={u.videoUrl || ''}
                          onChange={(url) =>
                            setUpdates((prev) =>
                              prev.map((x) =>
                                x.id === u.id
                                  ? {
                                      ...x,
                                      videoUrl: url.trim() || undefined,
                                      mediaType:
                                        Boolean(url.trim()) || isAnyVideoUrl(x.image)
                                          ? 'video'
                                          : 'image',
                                    }
                                  : x
                              )
                            )
                          }
                        />
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        <input
                          className={inputCls}
                          value={u.title}
                          placeholder="หัวข้อ"
                          onChange={(e) =>
                            setUpdates((prev) =>
                              prev.map((x) => (x.id === u.id ? { ...x, title: e.target.value } : x))
                            )
                          }
                        />
                        <input
                          className={inputCls}
                          value={u.linkUrl}
                          placeholder="ลิงก์ปลายทาง"
                          onChange={(e) =>
                            setUpdates((prev) =>
                              prev.map((x) => (x.id === u.id ? { ...x, linkUrl: e.target.value } : x))
                            )
                          }
                        />
                        <input
                          className={inputCls}
                          value={u.tags.join(', ')}
                          placeholder="แท็ก (คั่นด้วย ,)"
                          onChange={(e) =>
                            setUpdates((prev) =>
                              prev.map((x) =>
                                x.id === u.id
                                  ? {
                                      ...x,
                                      tags: e.target.value
                                        .split(',')
                                        .map((t) => t.trim())
                                        .filter(Boolean),
                                    }
                                  : x
                              )
                            )
                          }
                        />
                        <input
                          className={inputCls}
                          value={u.publishedDate}
                          placeholder="วันที่แสดง"
                          onChange={(e) =>
                            setUpdates((prev) =>
                              prev.map((x) =>
                                x.id === u.id ? { ...x, publishedDate: e.target.value } : x
                              )
                            )
                          }
                        />
                      </div>
                      <textarea
                        rows={2}
                        className={textareaCls}
                        value={u.summary}
                        placeholder="คำบรรยายสั้น"
                        onChange={(e) =>
                          setUpdates((prev) =>
                            prev.map((x) => (x.id === u.id ? { ...x, summary: e.target.value } : x))
                          )
                        }
                      />
                    </div>
                  )}
                </div>
              </DraggableRow>
            );
          })}
        </Reorder.Group>
      </div>

      <AdminSaveBar
        isDirty={isDirty}
        isSaving={isSaving}
        lastSavedAt={lastSavedAt}
        onSave={() => persistUpdates(updates)}
        onDiscard={discard}
      />

      <AdminConfirmDialog
        pending={pendingConfirm}
        isSaving={isSaving}
        onCancel={() => setPendingConfirm(null)}
      />
    </div>
  );
}

/* ============================================================================
 * 4. INTERACTIVE DICE STAGE MANAGER
 * ========================================================================== */
export function AdminDiceStageManager() {
  const {
    draft: dicePicks,
    setDraft: setDicePicks,
    markSaved,
    discard,
    isDirty,
  } = useAdminDraft<DiceRollPick[]>(() => cmsStore.getDicePicks());
  useAdminDirtySync(isDirty);

  const [showAdd, setShowAdd] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmAction | null>(null);

  const [newPick, setNewPick] = useState({
    face: '',
    category: '',
    title: '',
    note: '',
    targetPath: '',
    ctaLabel: '',
    accentImage: '',
  });

  const persistDicePicks = async (list: DiceRollPick[]) => {
    setIsSaving(true);
    try {
      const saved = cmsStore.saveDicePicks(list);
      await cmsStore.flushServerSync();
      markSaved(saved);
      setLastSavedAt(Date.now());
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!newPick.title.trim()) return;
    const faceNum = Math.min(6, Math.max(1, Number(newPick.face) || ((dicePicks.length % 6) + 1)));
    const nextItem: DiceRollPick = {
      id: `pick-${Date.now()}`,
      face: faceNum,
      category: newPick.category.trim() || 'Highlight',
      title: newPick.title.trim(),
      note: newPick.note.trim(),
      targetPath: newPick.targetPath.trim() || '/',
      ctaLabel: newPick.ctaLabel.trim() || 'เปิดดูรายละเอียด',
      accentImage: newPick.accentImage.trim() || undefined,
    };
    const nextList = [nextItem, ...dicePicks];
    const resetForm = () => {
      setNewPick({
        face: '',
        category: '',
        title: '',
        note: '',
        targetPath: '',
        ctaLabel: '',
        accentImage: '',
      });
      setShowAdd(false);
      setPendingConfirm(null);
    };
    setPendingConfirm({
      mode: 'add',
      itemLabel: `หน้า #${nextItem.face} · ${nextItem.title}`,
      applyDraft: () => {
        setDicePicks(nextList);
        resetForm();
      },
      saveNow: async () => {
        await persistDicePicks(nextList);
        resetForm();
      },
    });
  };

  const requestDelete = (p: DiceRollPick) => {
    const nextList = dicePicks.filter((x) => x.id !== p.id);
    setPendingConfirm({
      mode: 'delete',
      itemLabel: `หน้า #${p.face} · ${p.title}`,
      applyDraft: () => {
        setDicePicks(nextList);
        setPendingConfirm(null);
      },
      saveNow: async () => {
        await persistDicePicks(nextList);
        setPendingConfirm(null);
      },
    });
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-5 sm:p-6 space-y-4">
        <ManagerHeader
          title={`ลูกเต๋า 3 มิติ (INTERACTIVE DICE STAGE · ${dicePicks.length} การ์ด)`}
          subtitle="เพิ่มการ์ดไฮไลต์ได้ไม่จำกัด (ระบบหน้าหลักจะทอยลูกเต๋าคู่ 3 มิติและสุ่มเปิดจากไฮไลต์ทั้งหมด) · แก้ไขแล้วกดเซฟยืนยันบันทึกลงเว็บไซต์"
          action={
            <AddToggleButton open={showAdd} onToggle={() => setShowAdd((v) => !v)} label="เพิ่มการ์ดลูกเต๋า" />
          }
        />

        {showAdd && (
          <form
            onSubmit={handleAddSubmit}
            className="space-y-3 rounded-xl bg-[#FAF9FC] dark:bg-[#110F18] p-4 border border-[#E6E3EF] dark:border-[#282438]"
          >
            <AdminMediaUploader
              label="อัปโหลดภาพหรือวิดีโอประกอบการ์ด"
              value={newPick.accentImage}
              onChange={(url) => setNewPick({ ...newPick, accentImage: url })}
            />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className={labelCls}>หน้าลูกเต๋า (1–6)</label>
                <input
                  type="number"
                  min={1}
                  max={6}
                  className={inputCls}
                  value={newPick.face}
                  onChange={(e) => setNewPick({ ...newPick, face: e.target.value })}
                  placeholder="ตัวอย่าง: 1"
                />
              </div>
              <div>
                <label className={labelCls}>หมวดหมู่</label>
                <input
                  className={inputCls}
                  value={newPick.category}
                  onChange={(e) => setNewPick({ ...newPick, category: e.target.value })}
                  placeholder="ตัวอย่าง: Music & MV"
                />
              </div>
              <div>
                <label className={labelCls}>หัวข้อหลัก</label>
                <input
                  className={inputCls}
                  value={newPick.title}
                  onChange={(e) => setNewPick({ ...newPick, title: e.target.value })}
                  placeholder="ตัวอย่าง: ซิงเกิลใหม่ของ DICE"
                />
              </div>
              <div>
                <label className={labelCls}>คำอธิบาย</label>
                <input
                  className={inputCls}
                  value={newPick.note}
                  onChange={(e) => setNewPick({ ...newPick, note: e.target.value })}
                  placeholder="ตัวอย่าง: ชม MV และเบื้องหลัง"
                />
              </div>
              <div>
                <label className={labelCls}>ลิงก์ปลายทาง</label>
                <input
                  className={inputCls}
                  value={newPick.targetPath}
                  onChange={(e) => setNewPick({ ...newPick, targetPath: e.target.value })}
                  placeholder="ตัวอย่าง: /works/music"
                />
              </div>
              <div>
                <label className={labelCls}>ข้อความปุ่ม</label>
                <div className="flex gap-2">
                  <input
                    className={inputCls}
                    value={newPick.ctaLabel}
                    onChange={(e) => setNewPick({ ...newPick, ctaLabel: e.target.value })}
                    placeholder="ตัวอย่าง: เปิดดูรายละเอียด"
                  />
                  <button
                    type="submit"
                    disabled={!newPick.title.trim()}
                    className="h-9 px-4 rounded-xl bg-[#6D4AFF] hover:bg-[#5734E6] disabled:opacity-50 text-white text-xs font-medium shrink-0 cursor-pointer"
                  >
                    เพิ่มการ์ด
                  </button>
                </div>
              </div>
            </div>
          </form>
        )}

        <Reorder.Group axis="y" values={dicePicks} onReorder={setDicePicks} className="space-y-2.5">
          {dicePicks.map((p) => {
            const isExpanded = expandedId === p.id;
            return (
              <DraggableRow key={p.id} item={p}>
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="w-16 h-12 rounded-lg overflow-hidden bg-[#171326] shrink-0">
                      {p.accentImage ? (
                        <SmartMedia src={p.accentImage} alt={p.title} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[11px] font-medium text-white">
                          #{p.face}
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-[180px]">
                      <p className="text-xs font-medium">
                        <span className="text-[#6D4AFF] mr-1.5">หน้า #{p.face}</span>
                        {p.title}
                      </p>
                      <p className="text-[11px] font-light text-[#777584] dark:text-[#A19DB2] truncate">
                        {p.category} · {p.targetPath}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : p.id)}
                        className="h-8 px-3 rounded-lg border border-[#E6E3EF] dark:border-[#282438] text-xs font-normal inline-flex items-center gap-1 hover:border-[#6D4AFF] cursor-pointer"
                      >
                        <span>แก้ไข & รูปภาพ</span>
                        {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => requestDelete(p)}
                        className="h-8 px-2.5 rounded-lg border border-red-200 dark:border-red-900/50 text-red-600 text-xs inline-flex items-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="pt-3 border-t border-[#ECE9F4] dark:border-[#262236] space-y-3">
                      <AdminMediaUploader
                        label="รูปภาพ / วิดีโอประกอบการ์ด"
                        compact
                        value={p.accentImage ?? ''}
                        onChange={(url) =>
                          setDicePicks((prev) =>
                            prev.map((x) =>
                              x.id === p.id ? { ...x, accentImage: url || undefined } : x
                            )
                          )
                        }
                      />
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                        <input
                          type="number"
                          min={1}
                          max={6}
                          className={inputCls}
                          value={p.face}
                          onChange={(e) =>
                            setDicePicks((prev) =>
                              prev.map((x) =>
                                x.id === p.id
                                  ? { ...x, face: Math.min(6, Math.max(1, Number(e.target.value) || 1)) }
                                  : x
                              )
                            )
                          }
                        />
                        <input
                          className={inputCls}
                          value={p.category}
                          placeholder="หมวดหมู่"
                          onChange={(e) =>
                            setDicePicks((prev) =>
                              prev.map((x) => (x.id === p.id ? { ...x, category: e.target.value } : x))
                            )
                          }
                        />
                        <input
                          className={inputCls}
                          value={p.title}
                          placeholder="หัวข้อ"
                          onChange={(e) =>
                            setDicePicks((prev) =>
                              prev.map((x) => (x.id === p.id ? { ...x, title: e.target.value } : x))
                            )
                          }
                        />
                        <input
                          className={inputCls}
                          value={p.targetPath}
                          placeholder="ลิงก์ปลายทาง"
                          onChange={(e) =>
                            setDicePicks((prev) =>
                              prev.map((x) => (x.id === p.id ? { ...x, targetPath: e.target.value } : x))
                            )
                          }
                        />
                        <input
                          className={inputCls}
                          value={p.ctaLabel}
                          placeholder="ข้อความปุ่ม"
                          onChange={(e) =>
                            setDicePicks((prev) =>
                              prev.map((x) => (x.id === p.id ? { ...x, ctaLabel: e.target.value } : x))
                            )
                          }
                        />
                        <input
                          className={inputCls}
                          value={p.note}
                          placeholder="คำอธิบาย"
                          onChange={(e) =>
                            setDicePicks((prev) =>
                              prev.map((x) => (x.id === p.id ? { ...x, note: e.target.value } : x))
                            )
                          }
                        />
                      </div>
                    </div>
                  )}
                </div>
              </DraggableRow>
            );
          })}
        </Reorder.Group>
      </div>

      <AdminSaveBar
        isDirty={isDirty}
        isSaving={isSaving}
        lastSavedAt={lastSavedAt}
        onSave={() => persistDicePicks(dicePicks)}
        onDiscard={discard}
      />

      <AdminConfirmDialog
        pending={pendingConfirm}
        isSaving={isSaving}
        onCancel={() => setPendingConfirm(null)}
      />
    </div>
  );
}

/* ============================================================================
 * 5. NEWS MANAGER
 * ========================================================================== */
export function AdminNewsManager() {
  const {
    draft: items,
    setDraft: setItems,
    markSaved,
    discard,
    isDirty,
  } = useAdminDraft<NewsItem[]>(() => cmsStore.getNews());
  useAdminDirtySync(isDirty);

  const [showAdd, setShowAdd] = useState(false);
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState<'ALL' | NewsCategory>('ALL');
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'published' | 'draft'>('ALL');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmAction | null>(null);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<NewsCategory>('Official News');
  const [displayDate, setDisplayDate] = useState('');
  const [readTime, setReadTime] = useState('2 นาทีในการอ่าน');
  const [author, setAuthor] = useState('PRIZE FOR DICE Admin');
  const [status, setStatus] = useState<'published' | 'draft'>('published');
  const [description, setDescription] = useState('');
  const [contentText, setContentText] = useState('');
  const [coverImage, setCoverImage] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [sourceName, setSourceName] = useState('');
  const [isFeatured, setIsFeatured] = useState(false);
  const [seoSlug, setSeoSlug] = useState('');
  const [seoTitle, setSeoTitle] = useState('');
  const [seoDescription, setSeoDescription] = useState('');

  const persistNews = async (list: NewsItem[]) => {
    setIsSaving(true);
    try {
      const saved = cmsStore.saveNews(list);
      await cmsStore.flushServerSync();
      markSaved(saved);
      setLastSavedAt(Date.now());
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const paragraphs = contentText.trim()
      ? contentText.split('\n').map((l) => l.trim()).filter(Boolean)
      : description.trim()
        ? [description.trim()]
        : [title.trim()];
    const cleanId = `news-${Date.now()}`;
    const rawDesc = description.trim() || paragraphs[0] || title.trim();
    const resolvedSlug = seoSlug.trim()
      ? slugifySeoSlug(seoSlug.trim(), cleanId)
      : `${slugifySeoSlug(title.trim(), 'news')}-${cleanId.slice(-6)}`;
    const nextItem: NewsItem = {
      id: cleanId,
      slug: resolvedSlug,
      title: title.trim(),
      category,
      publishedAt: new Date().toISOString().slice(0, 10),
      displayDate: displayDate.trim() || new Date().toLocaleDateString('th-TH'),
      readTime: readTime.trim() || '2 นาทีในการอ่าน',
      description: rawDesc,
      content: paragraphs,
      coverImage: coverImage.trim() || undefined,
      author: author.trim() || 'PRIZE FOR DICE Admin',
      tags: ['DICE', 'Update'],
      sourceUrl: sourceUrl.trim() || undefined,
      sourceName: sourceName.trim() || undefined,
      isFeatured,
      status,
      seoTitle: seoTitle.trim() || undefined,
      seoDescription: seoDescription.trim() || truncateSeoText(rawDesc, 155),
    };
    const nextList = [nextItem, ...items];
    const resetForm = () => {
      setTitle('');
      setDisplayDate('');
      setReadTime('2 นาทีในการอ่าน');
      setAuthor('PRIZE FOR DICE Admin');
      setStatus('published');
      setDescription('');
      setContentText('');
      setCoverImage('');
      setSourceUrl('');
      setSourceName('');
      setIsFeatured(false);
      setSeoSlug('');
      setSeoTitle('');
      setSeoDescription('');
      setShowAdd(false);
      setPendingConfirm(null);
    };
    setPendingConfirm({
      mode: 'add',
      itemLabel: nextItem.title,
      applyDraft: () => {
        setItems(nextList);
        resetForm();
      },
      saveNow: async () => {
        await persistNews(nextList);
        resetForm();
      },
    });
  };

  const requestDelete = (item: NewsItem) => {
    const nextList = items.filter((x) => x.id !== item.id);
    setPendingConfirm({
      mode: 'delete',
      itemLabel: item.title,
      applyDraft: () => {
        setItems(nextList);
        setPendingConfirm(null);
      },
      saveNow: async () => {
        await persistNews(nextList);
        setPendingConfirm(null);
      },
    });
  };

  const filteredItems = items.filter((item) => {
    const matchCat = filterCat === 'ALL' || item.category === filterCat;
    const itemStatus = item.status === 'draft' ? 'draft' : 'published';
    const matchStatus = filterStatus === 'ALL' || itemStatus === filterStatus;
    const q = search.trim().toLowerCase();
    const matchQ =
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      (item.author ?? '').toLowerCase().includes(q) ||
      (item.sourceUrl ?? '').toLowerCase().includes(q);
    return matchCat && matchStatus && matchQ;
  });

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-5 sm:p-6 space-y-4">
        <ManagerHeader
          title="ข่าวสารและประกาศ (News)"
          subtitle="เพิ่ม แก้ไข ลบ จัดเรียง และกำหนดสถานะเผยแพร่/แบบร่าง พร้อมกดบันทึกทันทีในแต่ละการ์ดได้"
          action={<AddToggleButton open={showAdd} onToggle={() => setShowAdd((v) => !v)} label="เพิ่มข่าวสาร" />}
        />

        {showAdd && (
          <form
            onSubmit={handleAddSubmit}
            className="space-y-3 rounded-xl bg-[#FAF9FC] dark:bg-[#110F18] p-4 border border-[#E6E3EF] dark:border-[#282438]"
          >
            <AdminMediaUploader
              label="รูปปกข่าวหรือวิดีโอไม่มีเสียง"
              value={coverImage}
              onChange={setCoverImage}
            />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="md:col-span-2">
                <label className={labelCls}>หัวข้อข่าว</label>
                <input
                  className={inputCls}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="ตัวอย่าง: DICE ประกาศจัดงานแฟนคอนเสิร์ตใหญ่"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className={labelCls}>หมวดหมู่</label>
                  <select className={inputCls} value={category} onChange={(e) => setCategory(e.target.value as NewsCategory)}>
                    <option value="Official News">Official News</option>
                    <option value="Announcement">Announcement</option>
                    <option value="Event News">Event News</option>
                    <option value="Update">Update</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>วันที่แสดง</label>
                  <input
                    className={inputCls}
                    value={displayDate}
                    onChange={(e) => setDisplayDate(e.target.value)}
                    placeholder="ตัวอย่าง: 29 พ.ย. 2569"
                  />
                </div>
              </div>
              <div>
                <label className={labelCls}>ลิงก์ภายนอก (ถ้ามี)</label>
                <input
                  className={inputCls}
                  value={sourceUrl}
                  onChange={(e) => setSourceUrl(e.target.value)}
                  placeholder="ตัวอย่าง: https://..."
                />
              </div>
              <div>
                <label className={labelCls}>ชื่อแหล่งที่มา</label>
                <input
                  className={inputCls}
                  value={sourceName}
                  onChange={(e) => setSourceName(e.target.value)}
                  placeholder="ตัวอย่าง: YouTube, Official X"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className={labelCls}>สถานะเผยแพร่</label>
                  <select
                    className={inputCls}
                    value={status}
                    onChange={(e) => setStatus(e.target.value as 'published' | 'draft')}
                  >
                    <option value="published">เผยแพร่ทันที</option>
                    <option value="draft">ฉบับร่าง (ซ่อน)</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>เวลาในการอ่าน</label>
                  <input
                    className={inputCls}
                    value={readTime}
                    onChange={(e) => setReadTime(e.target.value)}
                    placeholder="2 นาทีในการอ่าน"
                  />
                </div>
              </div>
              <div className="md:col-span-2">
                <label className={labelCls}>ผู้เขียน / เครดิตผู้ลงข่าว</label>
                <input
                  className={inputCls}
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  placeholder="PRIZE FOR DICE Admin"
                />
              </div>
              <label className="flex items-center gap-2 text-xs font-normal px-2 pt-5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                  className="accent-[#6D4AFF]"
                />
                <span>ตั้งเป็นข่าวเด่น (Featured)</span>
              </label>
            </div>
            <div>
              <label className={labelCls}>สรุปข่าวสั้น</label>
              <input
                className={inputCls}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="ตัวอย่าง: สรุปรายละเอียดสำคัญสำหรับแสดงบนการ์ดข่าว"
              />
            </div>
            <div>
              <label className={labelCls}>เนื้อหาฉบับเต็ม</label>
              <textarea
                rows={3}
                className={textareaCls}
                value={contentText}
                onChange={(e) => setContentText(e.target.value)}
                placeholder="ตัวอย่าง: พิมพ์รายละเอียดข่าว (ขึ้นบรรทัดใหม่เพื่อแบ่งย่อหน้า)"
              />
            </div>
            <details className="rounded-xl border border-[#EAE4FC] dark:border-[#2C2642] bg-white/75 dark:bg-[#0F0E15]/75 p-3">
              <summary className="text-xs font-semibold text-[#4930A8] dark:text-[#C5B6FF] cursor-pointer select-none">
                SEO Metadata สำหรับ Google Search (สร้างให้อัตโนมัติ / แก้ไขเพิ่มเติมได้)
              </summary>
              <div className="pt-3 grid grid-cols-1 md:grid-cols-2 gap-2.5">
                <div>
                  <label className={labelCls}>URL Slug (เช่น dice-new-single)</label>
                  <input
                    className={inputCls}
                    value={seoSlug}
                    onChange={(e) => setSeoSlug(e.target.value)}
                    placeholder="เว้นว่างไว้เพื่อสร้างจากหัวข้อข่าวอัตโนมัติ"
                  />
                </div>
                <div>
                  <label className={labelCls}>SEO Title (ถ้าต้องการกำหนดเอง)</label>
                  <input
                    className={inputCls}
                    value={seoTitle}
                    onChange={(e) => setSeoTitle(e.target.value)}
                    placeholder="ค่าเริ่มต้น: [หัวข้อข่าว] | ข่าว DICE — PRIZE FOR DICE"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className={labelCls}>Meta Description (แนะนำไม่เกิน 160 ตัวอักษร)</label>
                  <input
                    className={inputCls}
                    value={seoDescription}
                    onChange={(e) => setSeoDescription(e.target.value)}
                    placeholder="ค่าเริ่มต้น: ใช้สรุปข่าวสั้นด้านบนโดยอัตโนมัติ"
                  />
                </div>
              </div>
            </details>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={!title.trim()}
                className="h-9 px-5 rounded-xl bg-[#6D4AFF] hover:bg-[#5734E6] disabled:opacity-50 text-white text-xs font-medium cursor-pointer"
              >
                เพิ่มข่าวสาร
              </button>
            </div>
          </form>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-[#777584] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              className={`${inputCls} pl-9`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหาหัวข้อข่าว ผู้เขียน หรือลิงก์..."
            />
          </div>
          <select
            className={`${inputCls} sm:w-44`}
            value={filterCat}
            onChange={(e) => setFilterCat(e.target.value as 'ALL' | NewsCategory)}
          >
            <option value="ALL">ทุกหมวดหมู่ ({items.length})</option>
            <option value="Official News">Official News</option>
            <option value="Announcement">Announcement</option>
            <option value="Event News">Event News</option>
            <option value="Update">Update</option>
          </select>
          <select
            className={`${inputCls} sm:w-40`}
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as 'ALL' | 'published' | 'draft')}
          >
            <option value="ALL">ทุกสถานะ</option>
            <option value="published">เผยแพร่แล้ว</option>
            <option value="draft">ฉบับร่าง (ซ่อน)</option>
          </select>
        </div>

        <Reorder.Group
          axis="y"
          values={filteredItems}
          onReorder={(reorderedVisible) => setItems((prev) => mergeVisibleReorder(prev, reorderedVisible))}
          className="space-y-2.5"
        >
          {filteredItems.map((item) => {
            const isExpanded = expandedId === item.id;
            const isDraft = item.status === 'draft';
            return (
              <DraggableRow key={item.id} item={item}>
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="w-16 h-12 rounded-lg overflow-hidden bg-[#171326] shrink-0">
                      {item.coverImage ? (
                        <SmartMedia src={item.coverImage} alt={item.title} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[10px] text-[#A19DB2]">
                          No Img
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-[180px]">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {item.isFeatured && (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#F1ECFF] dark:bg-[#241D3D] text-[#6D4AFF]">
                            ข่าวเด่น
                          </span>
                        )}
                        <span
                          className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                            isDraft
                              ? 'bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'
                              : 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                          }`}
                        >
                          {isDraft ? 'ฉบับร่าง' : 'เผยแพร่'}
                        </span>
                        <p className="text-xs font-medium line-clamp-1">{item.title}</p>
                      </div>
                      <p className="text-[11px] font-light text-[#777584] dark:text-[#A19DB2] truncate mt-0.5">
                        {item.category} · {item.displayDate}
                        {item.author ? ` · ${item.author}` : ''}
                        {item.sourceUrl ? ` · ${item.sourceName || item.sourceUrl}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setItems((prev) =>
                            prev.map((x) =>
                              x.id === item.id
                                ? { ...x, status: x.status === 'draft' ? 'published' : 'draft' }
                                : x
                            )
                          )
                        }
                        title={isDraft ? 'เปลี่ยนเป็นเผยแพร่' : 'เปลี่ยนเป็นฉบับร่าง (ซ่อน)'}
                        className="h-8 px-2.5 rounded-lg border border-[#E6E3EF] dark:border-[#282438] text-[#777584] hover:border-[#6D4AFF] text-xs inline-flex items-center gap-1 cursor-pointer"
                      >
                        {isDraft ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5 text-emerald-600" />}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setItems((prev) =>
                            prev.map((x) => (x.id === item.id ? { ...x, isFeatured: !x.isFeatured } : x))
                          )
                        }
                        title="ตั้งเป็นข่าวเด่น"
                        className={`h-8 px-2.5 rounded-lg border text-xs inline-flex items-center gap-1 cursor-pointer ${
                          item.isFeatured
                            ? 'border-[#6D4AFF] bg-[#F1ECFF] dark:bg-[#221B3A] text-[#6D4AFF]'
                            : 'border-[#E6E3EF] dark:border-[#282438] text-[#777584]'
                        }`}
                      >
                        <Star className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : item.id)}
                        className="h-8 px-3 rounded-lg border border-[#E6E3EF] dark:border-[#282438] text-xs font-normal inline-flex items-center gap-1 hover:border-[#6D4AFF] cursor-pointer"
                      >
                        <span>แก้ไข</span>
                        {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => requestDelete(item)}
                        className="h-8 px-2.5 rounded-lg border border-red-200 dark:border-red-900/50 text-red-600 text-xs inline-flex items-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="pt-3 border-t border-[#ECE9F4] dark:border-[#262236] space-y-3">
                      <AdminMediaUploader
                        label="รูปปกข่าว / วิดีโอไม่มีเสียง"
                        compact
                        value={item.coverImage ?? ''}
                        onChange={(url) =>
                          setItems((prev) =>
                            prev.map((x) =>
                              x.id === item.id ? { ...x, coverImage: url || undefined } : x
                            )
                          )
                        }
                      />
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                        <div className="md:col-span-2">
                          <label className={labelCls}>หัวข้อข่าว</label>
                          <input
                            className={inputCls}
                            value={item.title}
                            onChange={(e) =>
                              setItems((prev) =>
                                prev.map((x) => (x.id === item.id ? { ...x, title: e.target.value } : x))
                              )
                            }
                          />
                        </div>
                        <div>
                          <label className={labelCls}>วันที่แสดง</label>
                          <input
                            className={inputCls}
                            value={item.displayDate}
                            onChange={(e) =>
                              setItems((prev) =>
                                prev.map((x) =>
                                  x.id === item.id ? { ...x, displayDate: e.target.value } : x
                                )
                              )
                            }
                          />
                        </div>
                        <div>
                          <label className={labelCls}>หมวดหมู่</label>
                          <select
                            className={inputCls}
                            value={item.category}
                            onChange={(e) =>
                              setItems((prev) =>
                                prev.map((x) =>
                                  x.id === item.id
                                    ? { ...x, category: e.target.value as NewsCategory }
                                    : x
                                )
                              )
                            }
                          >
                            <option value="Official News">Official News</option>
                            <option value="Announcement">Announcement</option>
                            <option value="Event News">Event News</option>
                            <option value="Update">Update</option>
                          </select>
                        </div>
                        <div>
                          <label className={labelCls}>สถานะเผยแพร่</label>
                          <select
                            className={inputCls}
                            value={item.status === 'draft' ? 'draft' : 'published'}
                            onChange={(e) =>
                              setItems((prev) =>
                                prev.map((x) =>
                                  x.id === item.id
                                    ? { ...x, status: e.target.value as 'published' | 'draft' }
                                    : x
                                )
                              )
                            }
                          >
                            <option value="published">เผยแพร่บนเว็บ (Published)</option>
                            <option value="draft">ฉบับร่าง (ซ่อนจากสาธารณะ)</option>
                          </select>
                        </div>
                        <div>
                          <label className={labelCls}>เวลาในการอ่าน</label>
                          <input
                            className={inputCls}
                            value={item.readTime ?? ''}
                            placeholder="2 นาทีในการอ่าน"
                            onChange={(e) =>
                              setItems((prev) =>
                                prev.map((x) =>
                                  x.id === item.id ? { ...x, readTime: e.target.value } : x
                                )
                              )
                            }
                          />
                        </div>
                        <div>
                          <label className={labelCls}>ผู้เขียน / เครดิต</label>
                          <input
                            className={inputCls}
                            value={item.author ?? ''}
                            placeholder="PRIZE FOR DICE Admin"
                            onChange={(e) =>
                              setItems((prev) =>
                                prev.map((x) =>
                                  x.id === item.id ? { ...x, author: e.target.value } : x
                                )
                              )
                            }
                          />
                        </div>
                        <div>
                          <label className={labelCls}>ลิงก์ภายนอก (URL)</label>
                          <input
                            className={inputCls}
                            value={item.sourceUrl ?? ''}
                            placeholder="https://..."
                            onChange={(e) =>
                              setItems((prev) =>
                                prev.map((x) =>
                                  x.id === item.id
                                    ? { ...x, sourceUrl: e.target.value || undefined }
                                    : x
                                )
                              )
                            }
                          />
                        </div>
                        <div>
                          <label className={labelCls}>ชื่อแหล่งที่มา</label>
                          <input
                            className={inputCls}
                            value={item.sourceName ?? ''}
                            placeholder="ตัวอย่าง: Official X"
                            onChange={(e) =>
                              setItems((prev) =>
                                prev.map((x) =>
                                  x.id === item.id
                                    ? { ...x, sourceName: e.target.value || undefined }
                                    : x
                                )
                              )
                            }
                          />
                        </div>
                      </div>
                      <div>
                        <label className={labelCls}>สรุปย่อ</label>
                        <textarea
                          rows={2}
                          className={textareaCls}
                          value={item.description}
                          onChange={(e) =>
                            setItems((prev) =>
                              prev.map((x) =>
                                x.id === item.id ? { ...x, description: e.target.value } : x
                              )
                            )
                          }
                        />
                      </div>
                      <div>
                        <label className={labelCls}>เนื้อหาฉบับเต็ม</label>
                        <textarea
                          rows={4}
                          className={textareaCls}
                          value={item.content.join('\n')}
                          onChange={(e) =>
                            setItems((prev) =>
                              prev.map((x) =>
                                x.id === item.id
                                  ? {
                                      ...x,
                                      content: e.target.value
                                        .split('\n')
                                        .map((l) => l.trim())
                                        .filter(Boolean),
                                    }
                                  : x
                              )
                            )
                          }
                        />
                      </div>
                      <div>
                        <label className={labelCls}>แท็ก (คั่นด้วย ,)</label>
                        <input
                          className={inputCls}
                          value={item.tags.join(', ')}
                          onChange={(e) =>
                            setItems((prev) =>
                              prev.map((x) =>
                                x.id === item.id
                                  ? {
                                      ...x,
                                      tags: e.target.value
                                        .split(',')
                                        .map((t) => t.trim())
                                        .filter(Boolean),
                                    }
                                  : x
                              )
                            )
                          }
                        />
                      </div>
                      <details className="rounded-xl border border-[#EAE4FC] dark:border-[#2C2642] bg-[#FAF9FC] dark:bg-[#110F18] p-3">
                        <summary className="text-xs font-semibold text-[#4930A8] dark:text-[#C5B6FF] cursor-pointer select-none">
                          SEO Metadata · URL: /news/{item.slug || item.id}
                        </summary>
                        <div className="pt-3 grid grid-cols-1 md:grid-cols-2 gap-2.5">
                          <div>
                            <label className={labelCls}>URL Slug</label>
                            <input
                              className={inputCls}
                              value={item.slug ?? ''}
                              onChange={(e) =>
                                setItems((prev) =>
                                  prev.map((x) =>
                                    x.id === item.id
                                      ? { ...x, slug: e.target.value.replace(/\s+/g, '-') }
                                      : x
                                  )
                                )
                              }
                            />
                          </div>
                          <div>
                            <label className={labelCls}>SEO Title (ไม่เกิน 70 ตัวอักษรแนะนำ)</label>
                            <input
                              className={inputCls}
                              value={item.seoTitle ?? ''}
                              placeholder={`${truncateSeoText(item.title, 48)} | ข่าว DICE`}
                              onChange={(e) =>
                                setItems((prev) =>
                                  prev.map((x) =>
                                    x.id === item.id
                                      ? { ...x, seoTitle: e.target.value || undefined }
                                      : x
                                  )
                                )
                              }
                            />
                          </div>
                          <div className="md:col-span-2">
                            <label className={labelCls}>Meta Description (ไม่เกิน 160 ตัวอักษรแนะนำ)</label>
                            <input
                              className={inputCls}
                              value={item.seoDescription ?? ''}
                              placeholder={truncateSeoText(item.description || item.title, 155)}
                              onChange={(e) =>
                                setItems((prev) =>
                                  prev.map((x) =>
                                    x.id === item.id
                                      ? { ...x, seoDescription: e.target.value || undefined }
                                      : x
                                  )
                                )
                              }
                            />
                          </div>
                        </div>
                      </details>
                      <div className="flex justify-end pt-1">
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => void persistNews(items)}
                          className="h-8 px-4 rounded-xl bg-[#6D4AFF] hover:bg-[#5734E6] disabled:opacity-60 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{isSaving ? 'กำลังบันทึก...' : 'บันทึกทันที'}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </DraggableRow>
            );
          })}
        </Reorder.Group>
      </div>

      <AdminSaveBar
        isDirty={isDirty}
        isSaving={isSaving}
        lastSavedAt={lastSavedAt}
        onSave={() => persistNews(items)}
        onDiscard={discard}
      />

      <AdminConfirmDialog
        pending={pendingConfirm}
        isSaving={isSaving}
        onCancel={() => setPendingConfirm(null)}
      />
    </div>
  );
}

/* ============================================================================
 * 6. SCHEDULE MANAGER (#DICESCHEDULE)
 * ========================================================================== */
const ADMIN_THAI_MONTHS = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
];

const ADMIN_SHORT_MONTHS = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

const ADMIN_WEEKDAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

const ADMIN_MIN_SCHEDULE_YEAR = 2026;
const ADMIN_MIN_SCHEDULE_MONTH_INDEX = 10; // November 2026 (0-indexed)

function isAtOrAfterMinScheduleMonth(year: number, monthIndex: number) {
  return year * 12 + monthIndex >= ADMIN_MIN_SCHEDULE_YEAR * 12 + ADMIN_MIN_SCHEDULE_MONTH_INDEX;
}

function getInitialAdminCalendarYm(): string {
  const now = new Date();
  if (isAtOrAfterMinScheduleMonth(now.getFullYear(), now.getMonth())) {
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }
  return '2026-11';
}

function getAdminScheduleMonthOptions(extraYms: string[] = []) {
  const options: {
    ym: string;
    year: number;
    monthIndex: number;
    daysInMonth: number;
    monthShort: string;
    startWeekday: number;
    label: string;
  }[] = [];

  const startTotal = ADMIN_MIN_SCHEDULE_YEAR * 12 + ADMIN_MIN_SCHEDULE_MONTH_INDEX;
  const now = new Date();
  const maxYear = Math.max(now.getFullYear() + 2, 2028);
  const endTotal = maxYear * 12 + 11;

  for (let total = startTotal; total <= endTotal; total += 1) {
    const year = Math.floor(total / 12);
    const monthIndex = total % 12;
    const ym = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
    const startWeekday = new Date(year, monthIndex, 1).getDay();
    options.push({
      ym,
      year,
      monthIndex,
      daysInMonth,
      startWeekday,
      monthShort: ADMIN_SHORT_MONTHS[monthIndex],
      label: `${ADMIN_THAI_MONTHS[monthIndex]} ${year + 543}`,
    });
  }

  for (const rawYm of extraYms) {
    if (!/^\d{4}-\d{2}$/.test(rawYm) || options.some((o) => o.ym === rawYm)) continue;
    const [yStr, mStr] = rawYm.split('-');
    const year = Number(yStr);
    const monthIndex = Number(mStr) - 1;
    if (year < ADMIN_MIN_SCHEDULE_YEAR || (year === ADMIN_MIN_SCHEDULE_YEAR && monthIndex < ADMIN_MIN_SCHEDULE_MONTH_INDEX)) {
      continue;
    }
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
    const startWeekday = new Date(year, monthIndex, 1).getDay();
    options.push({
      ym: rawYm,
      year,
      monthIndex,
      daysInMonth,
      startWeekday,
      monthShort: ADMIN_SHORT_MONTHS[monthIndex],
      label: `${ADMIN_THAI_MONTHS[monthIndex]} ${year + 543}`,
    });
  }

  options.sort((a, b) => a.ym.localeCompare(b.ym));
  return options;
}

function stepAdminYm(ym: string, delta: number): string {
  const [yStr, mStr] = ym.split('-');
  const total = Number(yStr) * 12 + (Number(mStr) - 1) + delta;
  const minTotal = ADMIN_MIN_SCHEDULE_YEAR * 12 + ADMIN_MIN_SCHEDULE_MONTH_INDEX;
  const clamped = Math.max(minTotal, total);
  const year = Math.floor(clamped / 12);
  const monthIndex = clamped % 12;
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
}

function buildScheduleDateMeta(ym: string, rawDay: number) {
  const [yStr, mStr] = ym.split('-');
  const year = Number(yStr) || ADMIN_MIN_SCHEDULE_YEAR;
  const monthIndex = Math.max(0, Math.min(11, (Number(mStr) || 11) - 1));
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const dayOfMonth = Math.min(daysInMonth, Math.max(1, rawDay || 1));
  const dayNumber = String(dayOfMonth).padStart(2, '0');
  const mm = String(monthIndex + 1).padStart(2, '0');
  const weekdayShort = ADMIN_WEEKDAYS[new Date(year, monthIndex, dayOfMonth).getDay()];
  return {
    date: `${year}-${mm}-${dayNumber}`,
    dayOfMonth,
    dayNumber,
    monthShort: ADMIN_SHORT_MONTHS[monthIndex],
    weekdayShort,
    daysInMonth,
    startWeekday: new Date(year, monthIndex, 1).getDay(),
    label: `${ADMIN_THAI_MONTHS[monthIndex]} ${year + 543}`,
  };
}

const SCHEDULE_UNIT_CHIPS = ['ALL MEMBERS', 'DICERED', 'DICEBLUE'] as const;
const SCHEDULE_MEMBER_CHIPS = [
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
] as const;

const SCHEDULE_EVENT_TYPES: { value: EventType; label: string }[] = [
  { value: 'Onsite', label: 'Onsite — งานหน้างาน / อีเวนต์จริง' },
  { value: 'Online', label: 'Online — ไลฟ์สด / ออนไลน์' },
  { value: 'Concert', label: 'Concert — คอนเสิร์ต / เฟสติวัล' },
  { value: 'Fan Meeting', label: 'Fan Meeting — แฟนมีต / แฟนไซน์' },
  { value: 'Performance', label: 'Performance — แสดงโชว์ / สเตจ' },
  { value: 'Broadcast', label: 'Broadcast — รายการทีวี / ออกอากาศ' },
  { value: 'Interview', label: 'Interview — สัมภาษณ์ / สื่อ' },
  { value: 'Event', label: 'Event — กิจกรรมทั่วไป' },
  { value: 'Other', label: 'Other — อื่น ๆ' },
];

const SCHEDULE_STATUS_OPTIONS: { value: EventStatus; label: string }[] = [
  { value: 'Confirmed', label: 'Confirmed — ยืนยันกำหนดการแล้ว' },
  { value: 'Upcoming', label: 'Upcoming — กำลังจะมาถึง' },
  { value: 'TBA', label: 'TBA — รอประกาศเวลา/สถานที่' },
  { value: 'Completed', label: 'Completed — จบงานแล้ว' },
  { value: 'Postponed', label: 'Postponed — เลื่อนกำหนดการ' },
  { value: 'Cancelled', label: 'Cancelled — ยกเลิกงาน' },
];

const SCHEDULE_POSTER_THEMES: {
  value: NonNullable<ScheduleEvent['posterTheme']>;
  label: string;
  swatchClass: string;
}[] = [
  { value: 'purple', label: 'Purple (ม่วง DICE)', swatchClass: 'bg-[#6D4AFF]' },
  { value: 'midnight', label: 'Midnight (น้ำเงินเข้ม)', swatchClass: 'bg-[#1D1B4B]' },
  { value: 'plum', label: 'Plum (ม่วงอมแดง)', swatchClass: 'bg-[#702459]' },
  { value: 'lilac', label: 'Lilac (ม่วงพาสเทล)', swatchClass: 'bg-[#A78BFA]' },
];

function extractScheduleArtistTokens(raw: string): string[] {
  const upper = raw.toUpperCase();
  const hasAllMembers = /\bALL\s+MEMBERS\b/.test(upper);
  const cleaned = upper
    .replace(/\bALL\s+MEMBERS\b/g, ' ')
    .split(/[\s,]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  const tokens = Array.from(new Set(cleaned));
  if (hasAllMembers) {
    tokens.push('ALL MEMBERS');
  }
  return tokens.length > 0 ? tokens : ['ALL MEMBERS'];
}

function hasScheduleArtistChip(raw: string, chip: string): boolean {
  const tokens = extractScheduleArtistTokens(raw || '');
  if (!raw.trim()) return false;
  return tokens.includes(chip.toUpperCase());
}

function toggleScheduleArtistChip(current: string, chip: string): string {
  const normalizedChip = chip.toUpperCase();
  const currentTokens = current.trim() ? extractScheduleArtistTokens(current) : [];

  if (normalizedChip === 'ALL MEMBERS') {
    if (currentTokens.includes('ALL MEMBERS')) {
      const rest = currentTokens.filter((t) => t !== 'ALL MEMBERS');
      return rest.join(' ');
    }
    const rest = currentTokens.filter((t) => t !== 'ALL MEMBERS');
    return [...rest, 'ALL MEMBERS'].join(' ').trim();
  }

  const nextTokens = currentTokens.includes(normalizedChip)
    ? currentTokens.filter((t) => t !== normalizedChip)
    : [...currentTokens, normalizedChip];
  return nextTokens.join(' ').trim();
}

function formatTimeRangeSuggestion(startTime: string, endTime: string): string {
  const s = startTime.trim();
  const e = endTime.trim();
  if (!s && !e) return 'TBA';
  if (s && e) return `${s} – ${e} น.`;
  return s ? `${s} น.` : e;
}

export function AdminScheduleManager() {
  const {
    draft: items,
    setDraft: setItems,
    markSaved,
    discard,
    isDirty,
  } = useAdminDraft<ScheduleEvent[]>(() => cmsStore.getSchedules());
  useAdminDirtySync(isDirty);

  const initialYm = getInitialAdminCalendarYm();
  const [calendarYm, setCalendarYm] = useState(initialYm);
  const [selectedCalendarDay, setSelectedCalendarDay] = useState<number>(() => new Date().getDate());

  const monthOptions = getAdminScheduleMonthOptions([
    calendarYm,
    ...items.map((ev) => (ev.date ? ev.date.slice(0, 7) : initialYm)),
  ]);

  const [showAdd, setShowAdd] = useState(false);
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmAction | null>(null);

  // Add form state (structured across 4 clear groups)
  const [title, setTitle] = useState('');
  const [monthYm, setMonthYm] = useState(initialYm);
  const [dayOfMonth, setDayOfMonth] = useState(() => String(new Date().getDate()));
  const [startTime, setStartTime] = useState('18:00');
  const [endTime, setEndTime] = useState('');
  const [timeDisplay, setTimeDisplay] = useState('18:00 น.');
  const [timezone, setTimezone] = useState('ICT');
  const [status, setStatus] = useState<EventStatus>('Confirmed');
  const [isUpdate, setIsUpdate] = useState(false);
  const [isFeatured, setIsFeatured] = useState(false);

  const [relatedArtist, setRelatedArtist] = useState('ALL MEMBERS');
  const [eventType, setEventType] = useState<EventType>('Onsite');
  const [accessType, setAccessType] = useState<ScheduleEvent['accessType']>('Open Event');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');

  const [posterImage, setPosterImage] = useState('');
  const [posterTheme, setPosterTheme] = useState<NonNullable<ScheduleEvent['posterTheme']>>('purple');
  const [officialLink, setOfficialLink] = useState('');
  const [streamingLink, setStreamingLink] = useState('');
  const [ticketLink, setTicketLink] = useState('');
  const [scheduleSeoTitle, setScheduleSeoTitle] = useState('');
  const [scheduleSeoDescription, setScheduleSeoDescription] = useState('');

  const activeCalendarMeta = buildScheduleDateMeta(calendarYm, selectedCalendarDay);
  const selectedAddMonth = buildScheduleDateMeta(monthYm, Number(dayOfMonth) || 1);

  const activeCalendarMonthEvents = items
    .filter((ev) => (ev.date ? ev.date.slice(0, 7) : initialYm) === calendarYm)
    .sort((a, b) => a.dayOfMonth - b.dayOfMonth);
  const selectedDayEvents = activeCalendarMonthEvents.filter(
    (ev) => ev.dayOfMonth === activeCalendarMeta.dayOfMonth
  );

  const isAtMinMonth = calendarYm <= '2026-11';
  const trailingBlankCount = (() => {
    const rem = (activeCalendarMeta.startWeekday + activeCalendarMeta.daysInMonth) % 7;
    return rem === 0 ? 0 : 7 - rem;
  })();

  const handleSelectCalendarDate = (ym: string, day: number) => {
    setCalendarYm(ym);
    setSelectedCalendarDay(day);
    setMonthYm(ym);
    setDayOfMonth(String(day));
  };

  const handleOpenAddForSelectedDate = () => {
    setMonthYm(calendarYm);
    setDayOfMonth(String(activeCalendarMeta.dayOfMonth));
    setShowAdd(true);
  };

  const persistSchedules = async (list: ScheduleEvent[]) => {
    setIsSaving(true);
    try {
      const saved = cmsStore.saveSchedules(list);
      await cmsStore.flushServerSync();
      markSaved(saved);
      setLastSavedAt(Date.now());
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const meta = buildScheduleDateMeta(monthYm, Number(dayOfMonth) || 1);
    const artist = relatedArtist.trim() || 'ALL MEMBERS';
    const resolvedDesc = description.trim() || `${title.trim()} (${artist})`;
    const nextItem: ScheduleEvent = {
      id: `sch-${Date.now()}`,
      title: title.trim(),
      date: meta.date,
      dayOfMonth: meta.dayOfMonth,
      dayNumber: meta.dayNumber,
      monthShort: meta.monthShort,
      weekdayShort: meta.weekdayShort,
      startTime: startTime.trim() || '18:00',
      endTime: endTime.trim() || undefined,
      timeDisplay:
        status === 'TBA'
          ? 'TBA'
          : timeDisplay.trim() || formatTimeRangeSuggestion(startTime, endTime),
      isUpdate: isUpdate || undefined,
      timezone: timezone.trim() || 'ICT',
      location: location.trim() || '-',
      eventType,
      accessType,
      description: resolvedDesc,
      relatedArtist: artist,
      artistTokens: extractScheduleArtistTokens(artist),
      posterImage: posterImage.trim() || undefined,
      posterTheme,
      officialLink: officialLink.trim() || undefined,
      streamingLink: streamingLink.trim() || undefined,
      ticketLink: ticketLink.trim() || undefined,
      status,
      timeBucket: 'upcoming',
      isFeatured: isFeatured || undefined,
      seoTitle: scheduleSeoTitle.trim() || undefined,
      seoDescription: scheduleSeoDescription.trim() || truncateSeoText(resolvedDesc, 155),
    };
    const nextList = [nextItem, ...items];
    const resetForm = () => {
      setTitle('');
      setStartTime('18:00');
      setEndTime('');
      setTimeDisplay('18:00 น.');
      setTimezone('ICT');
      setStatus('Confirmed');
      setIsUpdate(false);
      setIsFeatured(false);
      setRelatedArtist('ALL MEMBERS');
      setEventType('Onsite');
      setAccessType('Open Event');
      setLocation('');
      setDescription('');
      setPosterImage('');
      setPosterTheme('purple');
      setOfficialLink('');
      setStreamingLink('');
      setTicketLink('');
      setScheduleSeoTitle('');
      setScheduleSeoDescription('');
      setShowAdd(false);
      setPendingConfirm(null);
      setCalendarYm(monthYm);
      setSelectedCalendarDay(meta.dayOfMonth);
    };
    setPendingConfirm({
      mode: 'add',
      itemLabel: `${nextItem.dayNumber} ${nextItem.monthShort} · ${nextItem.title}`,
      applyDraft: () => {
        setItems(nextList);
        resetForm();
      },
      saveNow: async () => {
        await persistSchedules(nextList);
        resetForm();
      },
    });
  };

  const requestDelete = (ev: ScheduleEvent) => {
    const nextList = items.filter((x) => x.id !== ev.id);
    setPendingConfirm({
      mode: 'delete',
      itemLabel: `${ev.dayNumber} ${ev.monthShort} · ${ev.title}`,
      applyDraft: () => {
        setItems(nextList);
        setPendingConfirm(null);
      },
      saveNow: async () => {
        await persistSchedules(nextList);
        setPendingConfirm(null);
      },
    });
  };

  const filtered = items.filter((ev) => {
    const q = search.trim().toLowerCase();
    return (
      !q ||
      ev.title.toLowerCase().includes(q) ||
      ev.relatedArtist.toLowerCase().includes(q) ||
      ev.location.toLowerCase().includes(q) ||
      ev.eventType.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-5 sm:p-6 space-y-5">
        <ManagerHeader
          title="ปฏิทินตารางงาน (#DICESCHEDULE)"
          subtitle="คลิกเลือกวันที่บนปฏิทิน หรือกดเพิ่มตารางงานเพื่อกรอกรายละเอียดครบทั้งวันเวลา สมาชิก ประเภทงาน สถานที่ และลิงก์ต่าง ๆ"
          action={<AddToggleButton open={showAdd} onToggle={() => setShowAdd((v) => !v)} label="เพิ่มตารางงาน" />}
        />

        {/* INTERACTIVE VISUAL CALENDAR PICKER (Nov 2026+) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-7 rounded-2xl border border-[#E6E3EF] dark:border-[#282438] bg-[#FAF9FC] dark:bg-[#110F18] overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E6E3EF] dark:border-[#282438] flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-[#15131E]">
              <div>
                <p className="text-xs font-bold text-[#22212A] dark:text-[#F4F3F8]">
                  {activeCalendarMeta.label}
                </p>
                <p className="text-[11px] text-[#777584] dark:text-[#A19DB2]">
                  {activeCalendarMonthEvents.length} ตารางงานในเดือนนี้
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={isAtMinMonth}
                  onClick={() => {
                    const prev = stepAdminYm(calendarYm, -1);
                    handleSelectCalendarDate(prev, 1);
                  }}
                  aria-label="เดือนก่อนหน้า"
                  className="h-8 w-8 rounded-lg border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#1A162B] inline-flex items-center justify-center disabled:opacity-35 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <select
                  value={calendarYm}
                  onChange={(e) => handleSelectCalendarDate(e.target.value, 1)}
                  className="h-8 px-2.5 rounded-lg border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#1A162B] text-xs font-medium text-[#22212A] dark:text-[#F4F3F8]"
                >
                  {monthOptions.map((m) => (
                    <option key={m.ym} value={m.ym}>
                      {m.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    const next = stepAdminYm(calendarYm, 1);
                    handleSelectCalendarDate(next, 1);
                  }}
                  aria-label="เดือนถัดไป"
                  className="h-8 w-8 rounded-lg border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#1A162B] inline-flex items-center justify-center hover:border-[#6D4AFF] cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 border-b border-[#E6E3EF] dark:border-[#282438] bg-[#F5F2FF] dark:bg-[#181429]">
              {ADMIN_WEEKDAYS.map((wd) => (
                <div key={wd} className="py-1.5 text-center text-[10px] font-semibold text-[#777584] dark:text-[#A19DB2]">
                  {wd}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1 p-2">
              {Array.from({ length: activeCalendarMeta.startWeekday }).map((_, idx) => (
                <div key={`blank-start-${idx}`} className="h-10 rounded-lg bg-white/40 dark:bg-[#15131E]/40" />
              ))}
              {Array.from({ length: activeCalendarMeta.daysInMonth }).map((_, idx) => {
                const dayNum = idx + 1;
                const dayEvents = activeCalendarMonthEvents.filter((ev) => ev.dayOfMonth === dayNum);
                const isSelected = activeCalendarMeta.dayOfMonth === dayNum;
                const hasEvents = dayEvents.length > 0;
                return (
                  <button
                    key={dayNum}
                    type="button"
                    onClick={() => handleSelectCalendarDate(calendarYm, dayNum)}
                    className={`h-10 rounded-lg p-1 flex flex-col items-center justify-between border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#6D4AFF] border-[#6D4AFF] text-white'
                        : hasEvents
                          ? 'bg-[#F1ECFF] dark:bg-[#221B3A] border-[#D7CCFF] dark:border-[#392E63] text-[#22212A] dark:text-[#F4F3F8] hover:border-[#6D4AFF]'
                          : 'bg-white dark:bg-[#15131E] border-[#E6E3EF] dark:border-[#282438] text-[#777584] dark:text-[#A19DB2] hover:border-[#6D4AFF]/50'
                    }`}
                  >
                    <span className="text-[11px] font-bold tabular-nums leading-none">{dayNum}</span>
                    {hasEvents ? (
                      <span
                        className={`text-[9px] font-semibold tabular-nums leading-none ${
                          isSelected ? 'text-white/95' : 'text-[#6D4AFF] dark:text-[#C5B6FF]'
                        }`}
                      >
                        {dayEvents.length} งาน
                      </span>
                    ) : (
                      <span className="h-1" />
                    )}
                  </button>
                );
              })}
              {Array.from({ length: trailingBlankCount }).map((_, idx) => (
                <div key={`blank-end-${idx}`} className="h-10 rounded-lg bg-white/40 dark:bg-[#15131E]/40" />
              ))}
            </div>
          </div>

          {/* RIGHT SIDE OF ADMIN CALENDAR: SELECTED DATE SUMMARY & QUICK ADD/EDIT */}
          <div className="lg:col-span-5 rounded-2xl border border-[#E6E3EF] dark:border-[#282438] bg-[#FAF9FC] dark:bg-[#110F18] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold text-[#6D4AFF] dark:text-[#B9A7FF]">
                  วันที่เลือก · {activeCalendarMeta.date}
                </p>
                <h4 className="text-sm font-bold text-[#22212A] dark:text-[#F4F3F8]">
                  {activeCalendarMeta.dayNumber} {activeCalendarMeta.label} ({selectedDayEvents.length} งาน)
                </h4>
              </div>
              <button
                type="button"
                onClick={handleOpenAddForSelectedDate}
                className="h-8 px-3 rounded-lg bg-[#6D4AFF] hover:bg-[#4930A8] text-white text-[11px] font-semibold cursor-pointer shrink-0 whitespace-nowrap"
              >
                + เพิ่มงานวันนี้
              </button>
            </div>

            {selectedDayEvents.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#D6D1E6] dark:border-[#2E2942] bg-white dark:bg-[#15131E] p-4 text-center space-y-2">
                <p className="text-xs text-[#777584] dark:text-[#A19DB2]">
                  ยังไม่มีตารางงานในวันที่ {activeCalendarMeta.dayNumber} {activeCalendarMeta.label}
                </p>
                <button
                  type="button"
                  onClick={handleOpenAddForSelectedDate}
                  className="text-xs font-semibold text-[#6D4AFF] hover:underline cursor-pointer"
                >
                  คลิกเพื่อเพิ่มงานลงวันที่นี้ →
                </button>
              </div>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto pr-0.5">
                {selectedDayEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-xl border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#15131E] p-3 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#22212A] dark:text-[#F4F3F8] truncate">
                        {ev.title}
                      </p>
                      <p className="text-[11px] text-[#777584] dark:text-[#A19DB2] truncate">
                        {ev.timeDisplay} · {ev.eventType} · {ev.relatedArtist}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setSearch('');
                          setExpandedId(ev.id);
                        }}
                        className="px-2.5 py-1 rounded-lg border border-[#E6E3EF] dark:border-[#282438] text-[11px] font-medium hover:border-[#6D4AFF] cursor-pointer"
                      >
                        แก้ไข
                      </button>
                      <button
                        type="button"
                        onClick={() => requestDelete(ev)}
                        className="p-1.5 rounded-lg border border-red-200 dark:border-red-900/50 text-red-600 cursor-pointer"
                        aria-label="ลบงาน"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* STRUCTURED ADD SCHEDULE FORM */}
        {showAdd && (
          <form
            onSubmit={handleAddSubmit}
            className="rounded-2xl bg-[#FAF9FC] dark:bg-[#110F18] p-5 border border-[#6D4AFF]/40 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E6E3EF] dark:border-[#282438]">
              <div>
                <p className="text-sm font-bold text-[#4930A8] dark:text-[#DFD5FF]">
                  เพิ่มตารางงานใหม่ · วันที่ {selectedAddMonth.dayNumber} {selectedAddMonth.label} ({selectedAddMonth.date})
                </p>
                <p className="text-[11px] text-[#777584] dark:text-[#A19DB2]">
                  กรอกแบ่งเป็น 4 ส่วนตามลำดับ ช่องที่ไม่ใช้สามารถเว้นว่างไว้ได้
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="h-8 px-3 rounded-lg border border-[#E6E3EF] dark:border-[#282438] text-xs text-[#777584] hover:border-[#6D4AFF] cursor-pointer"
              >
                ยกเลิก
              </button>
            </div>

            {/* Section 1: Main Info & Date/Time */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold text-[#6D4AFF] dark:text-[#B9A7FF]">
                ส่วนที่ 1 · ข้อมูลหลัก & วันเวลา
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                <div className="md:col-span-6">
                  <label className={labelCls}>ชื่องาน / รายการ *</label>
                  <input
                    required
                    className={inputCls}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="เช่น DICE Fan Sign Event หรือ DICE Special Stage"
                  />
                </div>
                <div className="md:col-span-3">
                  <label className={labelCls}>เดือน</label>
                  <select className={inputCls} value={monthYm} onChange={(e) => setMonthYm(e.target.value)}>
                    {monthOptions.map((m) => (
                      <option key={m.ym} value={m.ym}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-3">
                  <label className={labelCls}>วันที่ (1–{selectedAddMonth.daysInMonth})</label>
                  <input
                    type="number"
                    min={1}
                    max={selectedAddMonth.daysInMonth}
                    className={inputCls}
                    value={dayOfMonth}
                    onChange={(e) => setDayOfMonth(e.target.value)}
                  />
                </div>

                <div className="md:col-span-2">
                  <label className={labelCls}>เวลาเริ่ม</label>
                  <input
                    type="time"
                    className={inputCls}
                    value={startTime}
                    onChange={(e) => {
                      const nextStart = e.target.value;
                      setStartTime(nextStart);
                      setTimeDisplay(formatTimeRangeSuggestion(nextStart, endTime));
                    }}
                  />
                </div>
                <div className="md:col-span-2">
                  <label className={labelCls}>เวลาจบ (ถ้ามี)</label>
                  <input
                    type="time"
                    className={inputCls}
                    value={endTime}
                    onChange={(e) => {
                      const nextEnd = e.target.value;
                      setEndTime(nextEnd);
                      setTimeDisplay(formatTimeRangeSuggestion(startTime, nextEnd));
                    }}
                  />
                </div>
                <div className="md:col-span-3">
                  <label className={labelCls}>ข้อความเวลาที่แสดงบนปฏิทิน</label>
                  <input
                    className={inputCls}
                    value={timeDisplay}
                    onChange={(e) => setTimeDisplay(e.target.value)}
                    placeholder="เช่น 18:00 น. หรือ TBA"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className={labelCls}>เขตเวลา</label>
                  <select className={inputCls} value={timezone} onChange={(e) => setTimezone(e.target.value)}>
                    <option value="ICT">ICT (เวลาไทย +7)</option>
                    <option value="JST">JST (ญี่ปุ่น +9)</option>
                    <option value="KST">KST (เกาหลี +9)</option>
                    <option value="UTC">UTC</option>
                  </select>
                </div>
                <div className="md:col-span-3">
                  <label className={labelCls}>สถานะงาน</label>
                  <select
                    className={inputCls}
                    value={status}
                    onChange={(e) => setStatus(e.target.value as EventStatus)}
                  >
                    {SCHEDULE_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <label className="inline-flex items-center gap-2 text-xs text-[#22212A] dark:text-[#F4F3F8] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isUpdate}
                    onChange={(e) => setIsUpdate(e.target.checked)}
                    className="rounded accent-[#6D4AFF]"
                  />
                  <span>ติดป้าย UPDATE (ตารางงานที่เพิ่งอัปเดตใหม่)</span>
                </label>
                <label className="inline-flex items-center gap-2 text-xs text-[#22212A] dark:text-[#F4F3F8] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isFeatured}
                    onChange={(e) => setIsFeatured(e.target.checked)}
                    className="rounded accent-[#6D4AFF]"
                  />
                  <span>งานไฮไลท์เด่น (Featured)</span>
                </label>
              </div>
            </div>

            {/* Section 2: Participating Artists & Units */}
            <div className="pt-4 border-t border-[#E6E3EF] dark:border-[#282438] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-bold text-[#6D4AFF] dark:text-[#B9A7FF]">
                  ส่วนที่ 2 · ศิลปิน & ยูนิตที่เข้าร่วม (คลิกเลือกได้เลย)
                </h4>
                <button
                  type="button"
                  onClick={() => setRelatedArtist('ALL MEMBERS')}
                  className="text-[11px] font-medium text-[#6D4AFF] hover:underline cursor-pointer"
                >
                  รีเซ็ตเป็น ALL MEMBERS
                </button>
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  {SCHEDULE_UNIT_CHIPS.map((chip) => {
                    const active = hasScheduleArtistChip(relatedArtist, chip);
                    return (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => setRelatedArtist((prev) => toggleScheduleArtistChip(prev, chip))}
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? chip === 'DICERED'
                              ? 'bg-rose-500 border-rose-500 text-white'
                              : chip === 'DICEBLUE'
                                ? 'bg-sky-500 border-sky-500 text-white'
                                : 'bg-[#6D4AFF] border-[#6D4AFF] text-white'
                            : 'bg-white dark:bg-[#15131E] border-[#E6E3EF] dark:border-[#282438] text-[#4930A8] dark:text-[#D5C9FF] hover:border-[#6D4AFF]'
                        }`}
                      >
                        {chip}
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {SCHEDULE_MEMBER_CHIPS.map((member) => {
                    const active = hasScheduleArtistChip(relatedArtist, member);
                    return (
                      <button
                        key={member}
                        type="button"
                        onClick={() => setRelatedArtist((prev) => toggleScheduleArtistChip(prev, member))}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-[#6D4AFF] border-[#6D4AFF] text-white font-semibold'
                            : 'bg-white dark:bg-[#15131E] border-[#E6E3EF] dark:border-[#282438] text-[#5B566E] dark:text-[#BEB8D4] hover:border-[#6D4AFF]'
                        }`}
                      >
                        {member}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className={labelCls}>ข้อความชื่อศิลปิน / ยูนิต (แก้ไขเพิ่มเติมเองได้)</label>
                <input
                  className={inputCls}
                  value={relatedArtist}
                  onChange={(e) => setRelatedArtist(e.target.value)}
                  placeholder="เช่น ALL MEMBERS หรือ DICERED MIN ALEX"
                />
              </div>
            </div>

            {/* Section 3: Event Format, Location & Description */}
            <div className="pt-4 border-t border-[#E6E3EF] dark:border-[#282438] space-y-3">
              <h4 className="text-xs font-bold text-[#6D4AFF] dark:text-[#B9A7FF]">
                ส่วนที่ 3 · ประเภทงาน สถานที่ & รายละเอียด
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className={labelCls}>ประเภทงาน</label>
                  <select
                    className={inputCls}
                    value={eventType}
                    onChange={(e) => {
                      const nextType = e.target.value as EventType;
                      setEventType(nextType);
                      if (nextType === 'Online' || nextType === 'Broadcast') {
                        setAccessType('Broadcast / Online');
                      } else if (accessType === 'Broadcast / Online') {
                        setAccessType('Open Event');
                      }
                    }}
                  >
                    {SCHEDULE_EVENT_TYPES.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>รูปแบบการเข้าร่วม</label>
                  <select
                    className={inputCls}
                    value={accessType}
                    onChange={(e) => setAccessType(e.target.value as ScheduleEvent['accessType'])}
                  >
                    <option value="Open Event">Open Event — งานเปิด เข้าร่วม/ให้กำลังใจได้</option>
                    <option value="Ticket / Closed">Ticket / Closed — งานปิด / ต้องมีบัตร</option>
                    <option value="Broadcast / Online">Broadcast / Online — รับชมออนไลน์/ทีวี</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>สถานที่ / ช่องทางออกอากาศ</label>
                  <input
                    className={inputCls}
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="เช่น Siam Paragon หรือ YouTube: DICE"
                  />
                </div>
              </div>
              <div>
                <label className={labelCls}>รายละเอียดเพิ่มเติม (แสดงเมื่อคลิกดูรายละเอียดงาน)</label>
                <textarea
                  rows={2}
                  className={textareaCls}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="ระบุกติกา เวลาเข้าฮอลล์ ช่องทางไลฟ์ หรือหมายเหตุเพิ่มเติมสำหรับพี่ไพรซ์"
                />
              </div>
            </div>

            {/* Section 4: Links & Poster */}
            <div className="pt-4 border-t border-[#E6E3EF] dark:border-[#282438] space-y-3">
              <h4 className="text-xs font-bold text-[#6D4AFF] dark:text-[#B9A7FF]">
                ส่วนที่ 4 · ลิงก์ที่เกี่ยวข้อง & โปสเตอร์งาน
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className={labelCls}>ลิงก์ประกาศทางการ (Official Link)</label>
                  <input
                    className={inputCls}
                    value={officialLink}
                    onChange={(e) => setOfficialLink(e.target.value)}
                    placeholder="https://x.com/..."
                  />
                </div>
                <div>
                  <label className={labelCls}>ลิงก์รับชมออนไลน์ / Live (ถ้ามี)</label>
                  <input
                    className={inputCls}
                    value={streamingLink}
                    onChange={(e) => setStreamingLink(e.target.value)}
                    placeholder="https://youtube.com/..."
                  />
                </div>
                <div>
                  <label className={labelCls}>ลิงก์ซื้อบัตร / ลงทะเบียน (ถ้ามี)</label>
                  <input
                    className={inputCls}
                    value={ticketLink}
                    onChange={(e) => setTicketLink(e.target.value)}
                    placeholder="https://..."
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
                <div className="md:col-span-8">
                  <AdminMediaUploader
                    label="โปสเตอร์ตารางงาน (ถ้ามี)"
                    value={posterImage}
                    onChange={setPosterImage}
                  />
                </div>
                <div className="md:col-span-4">
                  <label className={labelCls}>ธีมสีการ์ด (กรณีไม่มีรูปโปสเตอร์)</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {SCHEDULE_POSTER_THEMES.map((themeOpt) => {
                      const active = posterTheme === themeOpt.value;
                      return (
                        <button
                          key={themeOpt.value}
                          type="button"
                          onClick={() => setPosterTheme(themeOpt.value)}
                          className={`px-2.5 py-2 rounded-xl border text-[11px] font-medium flex items-center gap-2 transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#F1ECFF] dark:bg-[#241D3D] border-[#6D4AFF] text-[#4930A8] dark:text-[#DFD5FF]'
                              : 'bg-white dark:bg-[#15131E] border-[#E6E3EF] dark:border-[#282438] text-[#5B566E] dark:text-[#BEB8D4]'
                          }`}
                        >
                          <span className={`w-3 h-3 rounded-full shrink-0 ${themeOpt.swatchClass}`} />
                          <span className="truncate">{themeOpt.label.split(' ')[0]}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            <details className="rounded-xl border border-[#EAE4FC] dark:border-[#2C2642] bg-white/75 dark:bg-[#0F0E15]/75 p-3">
              <summary className="text-xs font-semibold text-[#4930A8] dark:text-[#C5B6FF] cursor-pointer select-none">
                SEO Metadata สำหรับ Google Search (สร้างให้อัตโนมัติ / แก้ไขเพิ่มเติมได้)
              </summary>
              <div className="pt-3 grid grid-cols-1 md:grid-cols-2 gap-2.5">
                <div>
                  <label className={labelCls}>SEO Title (ไม่บังคับ)</label>
                  <input
                    className={inputCls}
                    value={scheduleSeoTitle}
                    onChange={(e) => setScheduleSeoTitle(e.target.value)}
                    placeholder="ค่าเริ่มต้น: [ชื่องาน] ([วันที่]) | ตารางงาน DICE"
                  />
                </div>
                <div>
                  <label className={labelCls}>Meta Description (ไม่บังคับ)</label>
                  <input
                    className={inputCls}
                    value={scheduleSeoDescription}
                    onChange={(e) => setScheduleSeoDescription(e.target.value)}
                    placeholder="ค่าเริ่มต้น: สร้างจากวันที่ เวลา สถานที่ และรายละเอียดงาน"
                  />
                </div>
              </div>
            </details>

            <div className="pt-2 flex justify-end gap-2 border-t border-[#E6E3EF] dark:border-[#282438]">
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="h-9 px-4 rounded-xl border border-[#E6E3EF] dark:border-[#282438] text-xs font-medium text-[#777584] cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={!title.trim()}
                className="h-9 px-5 rounded-xl bg-[#6D4AFF] hover:bg-[#5734E6] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
              >
                เพิ่มตารางงาน
              </button>
            </div>
          </form>
        )}

        <div className="relative">
          <Search className="w-4 h-4 text-[#777584] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            className={`${inputCls} pl-9`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ค้นหาชื่องาน สถานที่ ประเภท หรือชื่อสมาชิก..."
          />
        </div>

        <Reorder.Group
          axis="y"
          values={filtered}
          onReorder={(reorderedVisible) => setItems((prev) => mergeVisibleReorder(prev, reorderedVisible))}
          className="space-y-2.5"
        >
          {filtered.map((ev) => {
            const isExpanded = expandedId === ev.id;
            const currentMode = normalizeScheduleMode(ev.eventType);
            const evYm = ev.date ? ev.date.slice(0, 7) : monthOptions[0].ym;
            const evMonthOpt = monthOptions.find((m) => m.ym === evYm);
            const evMaxDay = evMonthOpt?.daysInMonth ?? buildScheduleDateMeta(evYm, ev.dayOfMonth).daysInMonth;
            const patchEvent = (patch: Partial<ScheduleEvent>) =>
              setItems((prev) => prev.map((x) => (x.id === ev.id ? { ...x, ...patch } : x)));

            return (
              <DraggableRow key={ev.id} item={ev}>
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="w-12 h-10 rounded-lg bg-[#F1ECFF] dark:bg-[#221B3A] text-[#6D4AFF] dark:text-[#D5C9FF] flex flex-col items-center justify-center text-xs font-semibold tabular-nums shrink-0">
                      {ev.dayNumber}
                      <span className="text-[9px] font-normal">{ev.monthShort}</span>
                    </span>
                    <div className="flex-1 min-w-[180px]">
                      <div className="flex items-center gap-1.5">
                        <p className="text-xs font-semibold line-clamp-1">{ev.title}</p>
                        {ev.isUpdate && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[9px] font-bold shrink-0">
                            UPDATE
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] font-light text-[#777584] dark:text-[#A19DB2] truncate">
                        <span className="text-[#6D4AFF] font-medium">{ev.eventType || currentMode}</span> · {ev.timeDisplay} · {ev.location} · {ev.relatedArtist}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : ev.id)}
                        className="h-8 px-3 rounded-lg border border-[#E6E3EF] dark:border-[#282438] text-xs font-medium inline-flex items-center gap-1 hover:border-[#6D4AFF] cursor-pointer"
                      >
                        <span>แก้ไข</span>
                        {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => requestDelete(ev)}
                        className="h-8 px-2.5 rounded-lg border border-red-200 dark:border-red-900/50 text-red-600 text-xs inline-flex items-center cursor-pointer"
                        aria-label="ลบตารางงาน"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="pt-4 border-t border-[#ECE9F4] dark:border-[#262236] space-y-5">
                      {/* Section 1: Main Info & Time */}
                      <div className="space-y-3">
                        <h5 className="text-xs font-bold text-[#6D4AFF] dark:text-[#B9A7FF]">
                          ส่วนที่ 1 · ข้อมูลหลัก & วันเวลา
                        </h5>
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                          <div className="sm:col-span-6">
                            <label className={labelCls}>ชื่องาน / รายการ</label>
                            <input
                              className={inputCls}
                              value={ev.title}
                              onChange={(e) => patchEvent({ title: e.target.value })}
                            />
                          </div>
                          <div className="sm:col-span-3">
                            <label className={labelCls}>เดือน</label>
                            <select
                              className={inputCls}
                              value={evYm}
                              onChange={(e) => {
                                const meta = buildScheduleDateMeta(e.target.value, ev.dayOfMonth);
                                patchEvent({
                                  date: meta.date,
                                  dayOfMonth: meta.dayOfMonth,
                                  dayNumber: meta.dayNumber,
                                  monthShort: meta.monthShort,
                                  weekdayShort: meta.weekdayShort,
                                });
                              }}
                            >
                              {!evMonthOpt && <option value={evYm}>{evYm}</option>}
                              {monthOptions.map((m) => (
                                <option key={m.ym} value={m.ym}>
                                  {m.label}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="sm:col-span-3">
                            <label className={labelCls}>วันที่ (1–{evMaxDay})</label>
                            <input
                              type="number"
                              min={1}
                              max={evMaxDay}
                              className={inputCls}
                              value={ev.dayOfMonth}
                              onChange={(e) => {
                                const meta = buildScheduleDateMeta(evYm, Number(e.target.value) || 1);
                                patchEvent({
                                  date: meta.date,
                                  dayOfMonth: meta.dayOfMonth,
                                  dayNumber: meta.dayNumber,
                                  monthShort: meta.monthShort,
                                  weekdayShort: meta.weekdayShort,
                                });
                              }}
                            />
                          </div>

                          <div className="sm:col-span-2">
                            <label className={labelCls}>เวลาเริ่ม</label>
                            <input
                              type="time"
                              className={inputCls}
                              value={ev.startTime || ''}
                              onChange={(e) =>
                                patchEvent({
                                  startTime: e.target.value,
                                  timeDisplay: formatTimeRangeSuggestion(e.target.value, ev.endTime || ''),
                                })
                              }
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className={labelCls}>เวลาจบ</label>
                            <input
                              type="time"
                              className={inputCls}
                              value={ev.endTime || ''}
                              onChange={(e) =>
                                patchEvent({
                                  endTime: e.target.value || undefined,
                                  timeDisplay: formatTimeRangeSuggestion(ev.startTime || '', e.target.value),
                                })
                              }
                            />
                          </div>
                          <div className="sm:col-span-3">
                            <label className={labelCls}>ข้อความเวลาที่แสดง</label>
                            <input
                              className={inputCls}
                              value={ev.timeDisplay}
                              onChange={(e) => patchEvent({ timeDisplay: e.target.value })}
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className={labelCls}>เขตเวลา</label>
                            <select
                              className={inputCls}
                              value={ev.timezone || 'ICT'}
                              onChange={(e) => patchEvent({ timezone: e.target.value })}
                            >
                              <option value="ICT">ICT (+7)</option>
                              <option value="JST">JST (+9)</option>
                              <option value="KST">KST (+9)</option>
                              <option value="UTC">UTC</option>
                            </select>
                          </div>
                          <div className="sm:col-span-3">
                            <label className={labelCls}>สถานะงาน</label>
                            <select
                              className={inputCls}
                              value={ev.status}
                              onChange={(e) => patchEvent({ status: e.target.value as EventStatus })}
                            >
                              {SCHEDULE_STATUS_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-4">
                          <label className="inline-flex items-center gap-2 text-xs text-[#22212A] dark:text-[#F4F3F8] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(ev.isUpdate)}
                              onChange={(e) => patchEvent({ isUpdate: e.target.checked || undefined })}
                              className="rounded accent-[#6D4AFF]"
                            />
                            <span>ติดป้าย UPDATE</span>
                          </label>
                          <label className="inline-flex items-center gap-2 text-xs text-[#22212A] dark:text-[#F4F3F8] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(ev.isFeatured)}
                              onChange={(e) => patchEvent({ isFeatured: e.target.checked || undefined })}
                              className="rounded accent-[#6D4AFF]"
                            />
                            <span>งานไฮไลท์เด่น (Featured)</span>
                          </label>
                        </div>
                      </div>

                      {/* Section 2: Participating Artists */}
                      <div className="pt-4 border-t border-[#ECE9F4] dark:border-[#262236] space-y-2.5">
                        <h5 className="text-xs font-bold text-[#6D4AFF] dark:text-[#B9A7FF]">
                          ส่วนที่ 2 · ศิลปิน & ยูนิตที่เข้าร่วม
                        </h5>
                        <div className="flex flex-wrap gap-1.5">
                          {SCHEDULE_UNIT_CHIPS.map((chip) => {
                            const active = hasScheduleArtistChip(ev.relatedArtist, chip);
                            return (
                              <button
                                key={chip}
                                type="button"
                                onClick={() => {
                                  const nextArtist = toggleScheduleArtistChip(ev.relatedArtist, chip) || 'ALL MEMBERS';
                                  patchEvent({
                                    relatedArtist: nextArtist,
                                    artistTokens: extractScheduleArtistTokens(nextArtist),
                                  });
                                }}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                                  active
                                    ? chip === 'DICERED'
                                      ? 'bg-rose-500 border-rose-500 text-white'
                                      : chip === 'DICEBLUE'
                                        ? 'bg-sky-500 border-sky-500 text-white'
                                        : 'bg-[#6D4AFF] border-[#6D4AFF] text-white'
                                    : 'bg-white dark:bg-[#0F0E15] border-[#E6E3EF] dark:border-[#282438] text-[#4930A8] dark:text-[#D5C9FF] hover:border-[#6D4AFF]'
                                }`}
                              >
                                {chip}
                              </button>
                            );
                          })}
                          {SCHEDULE_MEMBER_CHIPS.map((member) => {
                            const active = hasScheduleArtistChip(ev.relatedArtist, member);
                            return (
                              <button
                                key={member}
                                type="button"
                                onClick={() => {
                                  const nextArtist = toggleScheduleArtistChip(ev.relatedArtist, member) || 'ALL MEMBERS';
                                  patchEvent({
                                    relatedArtist: nextArtist,
                                    artistTokens: extractScheduleArtistTokens(nextArtist),
                                  });
                                }}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                                  active
                                    ? 'bg-[#6D4AFF] border-[#6D4AFF] text-white font-semibold'
                                    : 'bg-white dark:bg-[#0F0E15] border-[#E6E3EF] dark:border-[#282438] text-[#5B566E] dark:text-[#BEB8D4] hover:border-[#6D4AFF]'
                                }`}
                              >
                                {member}
                              </button>
                            );
                          })}
                        </div>
                        <div>
                          <label className={labelCls}>ข้อความชื่อสมาชิกที่แสดง</label>
                          <input
                            className={inputCls}
                            value={ev.relatedArtist}
                            onChange={(e) =>
                              patchEvent({
                                relatedArtist: e.target.value,
                                artistTokens: extractScheduleArtistTokens(e.target.value),
                              })
                            }
                          />
                        </div>
                      </div>

                      {/* Section 3: Format, Location & Description */}
                      <div className="pt-4 border-t border-[#ECE9F4] dark:border-[#262236] space-y-2.5">
                        <h5 className="text-xs font-bold text-[#6D4AFF] dark:text-[#B9A7FF]">
                          ส่วนที่ 3 · ประเภทงาน สถานที่ & รายละเอียด
                        </h5>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <div>
                            <label className={labelCls}>ประเภทงาน</label>
                            <select
                              className={inputCls}
                              value={ev.eventType}
                              onChange={(e) => {
                                const nextType = e.target.value as EventType;
                                patchEvent({
                                  eventType: nextType,
                                  accessType:
                                    nextType === 'Online' || nextType === 'Broadcast'
                                      ? 'Broadcast / Online'
                                      : ev.accessType === 'Broadcast / Online'
                                        ? 'Open Event'
                                        : ev.accessType,
                                });
                              }}
                            >
                              {SCHEDULE_EVENT_TYPES.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className={labelCls}>รูปแบบการเข้าร่วม</label>
                            <select
                              className={inputCls}
                              value={ev.accessType}
                              onChange={(e) =>
                                patchEvent({
                                  accessType: e.target.value as ScheduleEvent['accessType'],
                                })
                              }
                            >
                              <option value="Open Event">Open Event — งานเปิด</option>
                              <option value="Ticket / Closed">Ticket / Closed — งานปิด / มีบัตร</option>
                              <option value="Broadcast / Online">Broadcast / Online — ออนไลน์/ทีวี</option>
                            </select>
                          </div>
                          <div>
                            <label className={labelCls}>สถานที่ / ช่องทาง</label>
                            <input
                              className={inputCls}
                              value={ev.location}
                              onChange={(e) => patchEvent({ location: e.target.value })}
                            />
                          </div>
                        </div>
                        <div>
                          <label className={labelCls}>รายละเอียดเพิ่มเติม</label>
                          <textarea
                            rows={2}
                            className={textareaCls}
                            value={ev.description}
                            onChange={(e) => patchEvent({ description: e.target.value })}
                          />
                        </div>
                      </div>

                      {/* Section 4: Links & Poster */}
                      <div className="pt-4 border-t border-[#ECE9F4] dark:border-[#262236] space-y-2.5">
                        <h5 className="text-xs font-bold text-[#6D4AFF] dark:text-[#B9A7FF]">
                          ส่วนที่ 4 · ลิงก์ & โปสเตอร์งาน
                        </h5>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <div>
                            <label className={labelCls}>ลิงก์ประกาศทางการ</label>
                            <input
                              className={inputCls}
                              value={ev.officialLink ?? ''}
                              placeholder="https://..."
                              onChange={(e) => patchEvent({ officialLink: e.target.value || undefined })}
                            />
                          </div>
                          <div>
                            <label className={labelCls}>ลิงก์รับชม Live</label>
                            <input
                              className={inputCls}
                              value={ev.streamingLink ?? ''}
                              placeholder="https://..."
                              onChange={(e) => patchEvent({ streamingLink: e.target.value || undefined })}
                            />
                          </div>
                          <div>
                            <label className={labelCls}>ลิงก์ซื้อบัตร / ลงทะเบียน</label>
                            <input
                              className={inputCls}
                              value={ev.ticketLink ?? ''}
                              placeholder="https://..."
                              onChange={(e) => patchEvent({ ticketLink: e.target.value || undefined })}
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
                          <div className="sm:col-span-8">
                            <AdminMediaUploader
                              label="โปสเตอร์ประจำงาน"
                              compact
                              value={ev.posterImage ?? ''}
                              onChange={(url) => patchEvent({ posterImage: url || undefined })}
                            />
                          </div>
                          <div className="sm:col-span-4">
                            <label className={labelCls}>ธีมสีการ์ด (ถ้าไม่มีโปสเตอร์)</label>
                            <div className="grid grid-cols-2 gap-1.5">
                              {SCHEDULE_POSTER_THEMES.map((themeOpt) => {
                                const active = (ev.posterTheme || 'purple') === themeOpt.value;
                                return (
                                  <button
                                    key={themeOpt.value}
                                    type="button"
                                    onClick={() => patchEvent({ posterTheme: themeOpt.value })}
                                    className={`px-2 py-1.5 rounded-lg border text-[11px] font-medium flex items-center gap-1.5 cursor-pointer ${
                                      active
                                        ? 'bg-[#F1ECFF] dark:bg-[#241D3D] border-[#6D4AFF] text-[#4930A8] dark:text-[#DFD5FF]'
                                        : 'bg-white dark:bg-[#0F0E15] border-[#E6E3EF] dark:border-[#282438] text-[#5B566E] dark:text-[#BEB8D4]'
                                    }`}
                                  >
                                    <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${themeOpt.swatchClass}`} />
                                    <span className="truncate">{themeOpt.label.split(' ')[0]}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      </div>

                      <details className="rounded-xl border border-[#EAE4FC] dark:border-[#2C2642] bg-[#FAF9FC] dark:bg-[#110F18] p-3">
                        <summary className="text-xs font-semibold text-[#4930A8] dark:text-[#C5B6FF] cursor-pointer select-none">
                          SEO Metadata · URL: /schedule/{ev.id}
                        </summary>
                        <div className="pt-3 grid grid-cols-1 md:grid-cols-2 gap-2.5">
                          <div>
                            <label className={labelCls}>SEO Title (ไม่บังคับ)</label>
                            <input
                              className={inputCls}
                              value={ev.seoTitle ?? ''}
                              placeholder={`${truncateSeoText(ev.title, 44)} (${ev.date}) | ตารางงาน DICE`}
                              onChange={(e) =>
                                patchEvent({ seoTitle: e.target.value || undefined })
                              }
                            />
                          </div>
                          <div>
                            <label className={labelCls}>Meta Description (ไม่บังคับ)</label>
                            <input
                              className={inputCls}
                              value={ev.seoDescription ?? ''}
                              placeholder={truncateSeoText(ev.description || ev.title, 155)}
                              onChange={(e) =>
                                patchEvent({ seoDescription: e.target.value || undefined })
                              }
                            />
                          </div>
                        </div>
                      </details>
                    </div>
                  )}
                </div>
              </DraggableRow>
            );
          })}
        </Reorder.Group>
      </div>

      <AdminSaveBar
        isDirty={isDirty}
        isSaving={isSaving}
        lastSavedAt={lastSavedAt}
        onSave={() => persistSchedules(items)}
        onDiscard={discard}
      />

      <AdminConfirmDialog
        pending={pendingConfirm}
        isSaving={isSaving}
        onCancel={() => setPendingConfirm(null)}
      />
    </div>
  );
}

/* ============================================================================
 * 7. WORKS MANAGER (14 CATEGORIES)
 * ========================================================================== */
export function AdminWorksManager() {
  const {
    draft: items,
    setDraft: setItems,
    markSaved: markWorksSaved,
    discard: discardWorks,
    isDirty: worksDirty,
  } = useAdminDraft<WorkItem[]>(() => cmsStore.getWorks());

  const {
    draft: categoryBlocks,
    setDraft: setCategoryBlocks,
    markSaved: markBlocksSaved,
    discard: discardBlocks,
    isDirty: blocksDirty,
  } = useAdminDraft<WorkCategoryBlock[]>(() => cmsStore.getWorkCategoryBlocks());

  const combinedDirty = worksDirty || blocksDirty;
  useAdminDirtySync(combinedDirty);

  const [showAdd, setShowAdd] = useState(false);
  const [showCatMedia, setShowCatMedia] = useState(false);
  const [filterSlug, setFilterSlug] = useState<'ALL' | WorkSectionSlug>('ALL');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmAction | null>(null);

  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [slug, setSlug] = useState<WorkSectionSlug>('music');
  const [releaseDate, setReleaseDate] = useState('');
  const [thumbnail, setThumbnail] = useState('');
  const [newImages, setNewImages] = useState<string[]>([]);
  const [externalUrl, setExternalUrl] = useState('');
  const [description, setDescription] = useState('');
  const [featuredOnHome, setFeaturedOnHome] = useState(false);

  const persistAll = async (nextWorks: WorkItem[], nextBlocks: WorkCategoryBlock[]) => {
    setIsSaving(true);
    try {
      const savedWorks = cmsStore.saveWorks(nextWorks);
      const savedBlocks = cmsStore.saveWorkCategoryBlocks(nextBlocks);
      await cmsStore.flushServerSync();
      markWorksSaved(savedWorks);
      markBlocksSaved(savedBlocks);
      setLastSavedAt(Date.now());
    } finally {
      setIsSaving(false);
    }
  };

  const handleDiscardAll = () => {
    discardWorks();
    discardBlocks();
  };

  const handleAddSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const block = categoryBlocks.find((b) => b.slug === slug) ?? defaultWorkCategoryBlocks[0];
    const nextItem: WorkItem = {
      id: `work-${Date.now()}`,
      title: title.trim(),
      subtitle: subtitle.trim() || block.englishLabel,
      category: block.label,
      categorySlug: block.slug,
      releaseDate: releaseDate.trim() || '2026',
      durationOrFormat: block.label,
      description: description.trim() || subtitle.trim() || title.trim(),
      relatedArtist: 'DICE',
      thumbnail: thumbnail.trim() || undefined,
      images: newImages.length > 0 ? newImages : undefined,
      externalUrl: externalUrl.trim() || 'https://www.youtube.com/@DICE.SONRAY',
      platformLabel: 'YouTube',
      credits: ['SONRAY MUSIC'],
      isFeatured: featuredOnHome,
      featuredOnHome,
    };
    const nextList = [nextItem, ...items];
    const resetForm = () => {
      setTitle('');
      setSubtitle('');
      setReleaseDate('');
      setThumbnail('');
      setNewImages([]);
      setExternalUrl('');
      setDescription('');
      setFeaturedOnHome(false);
      setShowAdd(false);
      setPendingConfirm(null);
    };
    setPendingConfirm({
      mode: 'add',
      itemLabel: `${block.label} · ${nextItem.title}`,
      applyDraft: () => {
        setItems(nextList);
        resetForm();
      },
      saveNow: async () => {
        await persistAll(nextList, categoryBlocks);
        resetForm();
      },
    });
  };

  const requestDelete = (w: WorkItem) => {
    const nextList = items.filter((x) => x.id !== w.id);
    setPendingConfirm({
      mode: 'delete',
      itemLabel: `${w.category} · ${w.title}`,
      applyDraft: () => {
        setItems(nextList);
        setPendingConfirm(null);
      },
      saveNow: async () => {
        await persistAll(nextList, categoryBlocks);
        setPendingConfirm(null);
      },
    });
  };

  const filtered = items.filter((w) => {
    const matchCat = filterSlug === 'ALL' || w.categorySlug === filterSlug;
    const q = search.trim().toLowerCase();
    const matchQ =
      !q ||
      w.title.toLowerCase().includes(q) ||
      w.subtitle.toLowerCase().includes(q) ||
      w.category.toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  const homeFeaturedCount = items.filter((w) => w.featuredOnHome === true).length;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-5 sm:p-6 space-y-4">
        <ManagerHeader
          title={`ผลงานของ DICE (${categoryBlocks.length} หมวดหมู่ · ไฮไลต์หน้าแรก ${homeFeaturedCount} รายการ)`}
          subtitle="กดปุ่มดาวเพื่อเลือกผลงานขึ้นไฮไลต์หน้าแรก เพิ่มรูปประจำหมวดหมู่ รูปแกลเลอรี และกดเซฟยืนยันบันทึกลงเว็บไซต์"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowCatMedia((v) => !v)}
                className={`h-9 px-3.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  showCatMedia
                    ? 'bg-[#F1ECFF] dark:bg-[#221B3A] border-[#6D4AFF] text-[#6D4AFF] dark:text-[#D5C9FF]'
                    : 'border-[#E6E3EF] dark:border-[#282438] text-[#4C485C] dark:text-[#CEC9DE] hover:border-[#6D4AFF]'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>รูปภาพประจำหมวดหมู่ ({categoryBlocks.length} หมวด)</span>
              </button>
              <AddToggleButton open={showAdd} onToggle={() => setShowAdd((v) => !v)} label="เพิ่มผลงาน" />
            </div>
          }
        />

        {showCatMedia && (
          <div className="rounded-xl bg-[#FAF9FC] dark:bg-[#110F18] p-4 border border-[#E6E3EF] dark:border-[#282438] space-y-3">
            <div>
              <p className="text-xs font-medium text-[#1F1C2C] dark:text-[#F4F3F8]">
                รูปภาพปกและแกลเลอรีของแต่ละหมวดหมู่ ({categoryBlocks.length} หมวด)
              </p>
              <p className="text-[11px] font-light text-[#777584] dark:text-[#A19DB2]">
                รูปที่ใส่ในหมวดหมู่จะแสดงบนการ์ดหน้ารวมผลงาน (/works) และส่วนบนของหน้าหมวดหมู่นั้น
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {categoryBlocks.map((block) => {
                const blockImages = block.images ?? [];
                return (
                  <div
                    key={block.slug}
                    className="rounded-xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-medium">{block.label}</p>
                        <p className="text-[11px] text-[#777584] dark:text-[#A19DB2]">{block.englishLabel}</p>
                      </div>
                      {block.coverImage && (
                        <div className="w-12 h-9 rounded-lg overflow-hidden bg-[#171326] shrink-0">
                          <SmartMedia src={block.coverImage} alt={block.label} className="w-full h-full object-cover" />
                        </div>
                      )}
                    </div>
                    <AdminMediaUploader
                      label="รูปปกหมวดหมู่"
                      compact
                      value={block.coverImage ?? ''}
                      onChange={(url) =>
                        setCategoryBlocks((prev) =>
                          prev.map((b) =>
                            b.slug === block.slug ? { ...b, coverImage: url || undefined } : b
                          )
                        )
                      }
                    />
                    <div className="space-y-1.5">
                      <p className="text-[11px] text-[#6F6B7E] dark:text-[#A19DB2]">
                        รูปเพิ่มเติมในหมวดนี้ ({blockImages.length} รูป)
                      </p>
                      {blockImages.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {blockImages.map((imgUrl, idx) => (
                            <div
                              key={`${block.slug}-${idx}`}
                              className="relative w-14 h-10 rounded-lg overflow-hidden border border-[#E6E3EF] dark:border-[#282438]"
                            >
                              <SmartMedia src={imgUrl} alt="" className="w-full h-full object-cover" />
                              <button
                                type="button"
                                onClick={() =>
                                  setCategoryBlocks((prev) =>
                                    prev.map((b) =>
                                      b.slug === block.slug
                                        ? { ...b, images: blockImages.filter((_, i) => i !== idx) }
                                        : b
                                    )
                                  )
                                }
                                className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer"
                                aria-label="ลบรูป"
                              >
                                <X className="w-2.5 h-2.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                      <AdminMediaUploader
                        label="เพิ่มรูปเข้าแกลเลอรีหมวด"
                        compact
                        value=""
                        onChange={(url) => {
                          if (!url.trim()) return;
                          const nextList = blockImages.includes(url)
                            ? blockImages
                            : [...blockImages, url];
                          setCategoryBlocks((prev) =>
                            prev.map((b) =>
                              b.slug === block.slug ? { ...b, images: nextList } : b
                            )
                          );
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {showAdd && (
          <form
            onSubmit={handleAddSubmit}
            className="space-y-3 rounded-xl bg-[#FAF9FC] dark:bg-[#110F18] p-4 border border-[#E6E3EF] dark:border-[#282438]"
          >
            <AdminMediaUploader
              label="รูปปกผลงาน (ภาพหรือวิดีโอไม่มีเสียง)"
              value={thumbnail}
              onChange={setThumbnail}
            />
            <div className="space-y-2">
              <p className="text-[11px] text-[#6F6B7E] dark:text-[#A19DB2]">
                รูปภาพเพิ่มเติมในผลงานนี้ ({newImages.length} รูป)
              </p>
              {newImages.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {newImages.map((imgUrl, idx) => (
                    <div
                      key={`new-work-img-${idx}`}
                      className="relative w-16 h-12 rounded-lg overflow-hidden border border-[#E6E3EF] dark:border-[#282438]"
                    >
                      <SmartMedia src={imgUrl} alt="" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setNewImages((prev) => prev.filter((_, i) => i !== idx))}
                        className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer"
                        aria-label="ลบรูป"
                      >
                        <X className="w-2.5 h-2.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <AdminMediaUploader
                label="เพิ่มรูปแกลเลอรีของผลงาน (เพิ่มได้หลายรูป)"
                compact
                value=""
                onChange={(url) => {
                  if (!url.trim()) return;
                  setNewImages((prev) => (prev.includes(url) ? prev : [...prev, url]));
                }}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className={labelCls}>ชื่อผลงาน</label>
                <input
                  className={inputCls}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="ตัวอย่าง: Mona Lisa (MV)"
                />
              </div>
              <div>
                <label className={labelCls}>คำบรรยายสั้น</label>
                <input
                  className={inputCls}
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="ตัวอย่าง: Debut Digital Single"
                />
              </div>
              <div>
                <label className={labelCls}>หมวดหมู่</label>
                <select className={inputCls} value={slug} onChange={(e) => setSlug(e.target.value as WorkSectionSlug)}>
                  {categoryBlocks.map((b) => (
                    <option key={b.slug} value={b.slug}>
                      {b.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>วันที่ / ปี</label>
                <input
                  className={inputCls}
                  value={releaseDate}
                  onChange={(e) => setReleaseDate(e.target.value)}
                  placeholder="ตัวอย่าง: 2026"
                />
              </div>
              <div>
                <label className={labelCls}>ลิงก์ภายนอก</label>
                <input
                  className={inputCls}
                  value={externalUrl}
                  onChange={(e) => setExternalUrl(e.target.value)}
                  placeholder="ตัวอย่าง: https://www.youtube.com/..."
                />
              </div>
              <div className="flex items-end gap-2">
                <label className="h-9 px-3 rounded-xl border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#0F0E15] text-xs inline-flex items-center gap-2 cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={featuredOnHome}
                    onChange={(e) => setFeaturedOnHome(e.target.checked)}
                    className="accent-[#6D4AFF]"
                  />
                  <span>ไฮไลต์หน้าแรก</span>
                </label>
                <button
                  type="submit"
                  disabled={!title.trim()}
                  className="h-9 flex-1 px-4 rounded-xl bg-[#6D4AFF] hover:bg-[#5734E6] disabled:opacity-50 text-white text-xs font-medium cursor-pointer"
                >
                  เพิ่มผลงาน
                </button>
              </div>
            </div>
            <div>
              <label className={labelCls}>รายละเอียดผลงาน</label>
              <textarea
                rows={2}
                className={textareaCls}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="ตัวอย่าง: รายละเอียดเพิ่มเติมของผลงานชิ้นนี้"
              />
            </div>
          </form>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-[#777584] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              className={`${inputCls} pl-9`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหาชื่อผลงาน..."
            />
          </div>
          <select
            className={`${inputCls} sm:w-56`}
            value={filterSlug}
            onChange={(e) => setFilterSlug(e.target.value as 'ALL' | WorkSectionSlug)}
          >
            <option value="ALL">ทุกหมวดหมู่ ({items.length})</option>
            {categoryBlocks.map((b) => (
              <option key={b.slug} value={b.slug}>
                {b.label}
              </option>
            ))}
          </select>
        </div>

        <Reorder.Group
          axis="y"
          values={filtered}
          onReorder={(reorderedVisible) => setItems((prev) => mergeVisibleReorder(prev, reorderedVisible))}
          className="space-y-2.5"
        >
          {filtered.map((w) => {
            const isExpanded = expandedId === w.id;
            const isHomeHighlight = w.featuredOnHome === true;
            const itemImages = w.images ?? [];
            return (
              <DraggableRow key={w.id} item={w}>
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="w-16 h-12 rounded-lg overflow-hidden bg-[#171326] shrink-0">
                      {w.thumbnail ? (
                        <SmartMedia src={w.thumbnail} alt={w.title} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[10px] text-[#A19DB2]">
                          No Img
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-[180px]">
                      <p className="text-xs font-medium line-clamp-1">{w.title}</p>
                      <p className="text-[11px] font-light text-[#777584] dark:text-[#A19DB2] truncate">
                        <span className="text-[#6D4AFF] font-normal">{w.category}</span> · {w.subtitle} · {w.releaseDate}
                        {itemImages.length > 0 ? ` · รูปแกลเลอรี ${itemImages.length} รูป` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setItems((prev) =>
                            prev.map((x) =>
                              x.id === w.id ? { ...x, featuredOnHome: !isHomeHighlight } : x
                            )
                          )
                        }
                        title={isHomeHighlight ? 'นำออกจากไฮไลต์หน้าแรก' : 'เลือกเป็นไฮไลต์หน้าแรก'}
                        className={`h-8 px-2.5 rounded-lg border text-xs inline-flex items-center gap-1 cursor-pointer transition-colors ${
                          isHomeHighlight
                            ? 'bg-amber-50 dark:bg-amber-500/15 border-amber-300 dark:border-amber-500/40 text-amber-700 dark:text-amber-300'
                            : 'border-[#E6E3EF] dark:border-[#282438] text-[#777584] dark:text-[#A19DB2] hover:border-[#6D4AFF]'
                        }`}
                      >
                        <Star className={`w-3.5 h-3.5 ${isHomeHighlight ? 'fill-current' : ''}`} />
                        <span className="hidden sm:inline">{isHomeHighlight ? 'ไฮไลต์หน้าแรก' : 'ตั้งเป็นไฮไลต์'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : w.id)}
                        className="h-8 px-3 rounded-lg border border-[#E6E3EF] dark:border-[#282438] text-xs font-normal inline-flex items-center gap-1 hover:border-[#6D4AFF] cursor-pointer"
                      >
                        <span>แก้ไข</span>
                        {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => requestDelete(w)}
                        className="h-8 px-2.5 rounded-lg border border-red-200 dark:border-red-900/50 text-red-600 text-xs inline-flex items-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="pt-3 border-t border-[#ECE9F4] dark:border-[#262236] space-y-3">
                      <AdminMediaUploader
                        label="รูปภาพ / วิดีโอปกของผลงาน"
                        compact
                        value={w.thumbnail ?? ''}
                        onChange={(url) =>
                          setItems((prev) =>
                            prev.map((x) =>
                              x.id === w.id ? { ...x, thumbnail: url || undefined } : x
                            )
                          )
                        }
                      />

                      <div className="space-y-2 rounded-xl bg-[#FAF9FC] dark:bg-[#110F18] p-3 border border-[#E6E3EF] dark:border-[#282438]">
                        <p className="text-[11px] font-medium text-[#524E63] dark:text-[#CEC9DE]">
                          รูปภาพเพิ่มเติมในผลงานนี้ ({itemImages.length} รูป)
                        </p>
                        {itemImages.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {itemImages.map((imgUrl, idx) => (
                              <div
                                key={`${w.id}-img-${idx}`}
                                className="relative w-16 h-12 rounded-lg overflow-hidden border border-[#E6E3EF] dark:border-[#282438]"
                              >
                                <SmartMedia src={imgUrl} alt="" className="w-full h-full object-cover" />
                                <button
                                  type="button"
                                  onClick={() =>
                                    setItems((prev) =>
                                      prev.map((x) =>
                                        x.id === w.id
                                          ? { ...x, images: itemImages.filter((_, i) => i !== idx) }
                                          : x
                                      )
                                    )
                                  }
                                  className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer"
                                  aria-label="ลบรูป"
                                >
                                  <X className="w-2.5 h-2.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                        <AdminMediaUploader
                          label="เพิ่มรูปเข้าแกลเลอรีผลงานนี้"
                          compact
                          value=""
                          onChange={(url) => {
                            if (!url.trim()) return;
                            const nextList = itemImages.includes(url) ? itemImages : [...itemImages, url];
                            setItems((prev) =>
                              prev.map((x) => (x.id === w.id ? { ...x, images: nextList } : x))
                            );
                          }}
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div>
                          <label className={labelCls}>ชื่อผลงาน</label>
                          <input
                            className={inputCls}
                            value={w.title}
                            onChange={(e) =>
                              setItems((prev) =>
                                prev.map((x) => (x.id === w.id ? { ...x, title: e.target.value } : x))
                              )
                            }
                          />
                        </div>
                        <div>
                          <label className={labelCls}>คำบรรยายสั้น</label>
                          <input
                            className={inputCls}
                            value={w.subtitle}
                            onChange={(e) =>
                              setItems((prev) =>
                                prev.map((x) =>
                                  x.id === w.id ? { ...x, subtitle: e.target.value } : x
                                )
                              )
                            }
                          />
                        </div>
                        <div>
                          <label className={labelCls}>หมวดหมู่</label>
                          <select
                            className={inputCls}
                            value={w.categorySlug}
                            onChange={(e) => {
                              const nextSlug = e.target.value as WorkSectionSlug;
                              const block = categoryBlocks.find((b) => b.slug === nextSlug);
                              setItems((prev) =>
                                prev.map((x) =>
                                  x.id === w.id
                                    ? {
                                        ...x,
                                        categorySlug: nextSlug,
                                        category: block ? block.label : x.category,
                                      }
                                    : x
                                )
                              );
                            }}
                          >
                            {categoryBlocks.map((b) => (
                              <option key={b.slug} value={b.slug}>
                                {b.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className={labelCls}>วันที่วางจำหน่าย / ออกอากาศ</label>
                          <input
                            className={inputCls}
                            value={w.releaseDate}
                            onChange={(e) =>
                              setItems((prev) =>
                                prev.map((x) =>
                                  x.id === w.id ? { ...x, releaseDate: e.target.value } : x
                                )
                              )
                            }
                          />
                        </div>
                        <div>
                          <label className={labelCls}>แพลตฟอร์ม</label>
                          <input
                            className={inputCls}
                            value={w.platformLabel}
                            onChange={(e) =>
                              setItems((prev) =>
                                prev.map((x) =>
                                  x.id === w.id ? { ...x, platformLabel: e.target.value } : x
                                )
                              )
                            }
                          />
                        </div>
                        <div>
                          <label className={labelCls}>ลิงก์ภายนอก</label>
                          <input
                            className={inputCls}
                            value={w.externalUrl}
                            onChange={(e) =>
                              setItems((prev) =>
                                prev.map((x) =>
                                  x.id === w.id ? { ...x, externalUrl: e.target.value } : x
                                )
                              )
                            }
                          />
                        </div>
                      </div>
                      <div>
                        <label className={labelCls}>รายละเอียดผลงาน</label>
                        <textarea
                          rows={2}
                          className={textareaCls}
                          value={w.description}
                          onChange={(e) =>
                            setItems((prev) =>
                              prev.map((x) =>
                                x.id === w.id ? { ...x, description: e.target.value } : x
                              )
                            )
                          }
                        />
                      </div>
                    </div>
                  )}
                </div>
              </DraggableRow>
            );
          })}
        </Reorder.Group>
      </div>

      <AdminSaveBar
        isDirty={combinedDirty}
        isSaving={isSaving}
        lastSavedAt={lastSavedAt}
        onSave={() => persistAll(items, categoryBlocks)}
        onDiscard={handleDiscardAll}
      />

      <AdminConfirmDialog
        pending={pendingConfirm}
        isSaving={isSaving}
        onCancel={() => setPendingConfirm(null)}
      />
    </div>
  );
}

/* ============================================================================
 * 8. GALLERY MANAGER (ADMIN + FAN SHARE MODERATION)
 * ========================================================================== */
export function AdminGalleryManager() {
  const {
    draft: items,
    setDraft: setItems,
    markSaved,
    discard,
    isDirty,
  } = useAdminDraft<GalleryItem[]>(() => cmsStore.getGalleryItems());
  useAdminDirtySync(isDirty);

  const albums = cmsStore
    .getGalleryAlbums()
    .filter((a) => a.id === 'alb-image' || a.id === 'alb-video');
  const [showAdd, setShowAdd] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmAction | null>(null);

  const [title, setTitle] = useState('');
  const [image, setImage] = useState('');
  const [albumId, setAlbumId] = useState(albums[0]?.id ?? 'alb-image');

  const persistGallery = async (list: GalleryItem[]) => {
    setIsSaving(true);
    try {
      cmsStore.saveGalleryItems(list);
      await cmsStore.flushServerSync();
      markSaved(cmsStore.getGalleryItems());
      setLastSavedAt(Date.now());
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !image.trim()) return;
    const isVideo =
      albumId === 'alb-video' ||
      image.trim().toLowerCase().endsWith('.mp4') ||
      image.trim().toLowerCase().endsWith('.webm');
    const resolvedAlbumId = isVideo ? 'alb-video' : 'alb-image';
    const resolvedAlbumTitle = isVideo ? 'Video' : 'Image';
    const nextItem: GalleryItem = {
      id: `gal-${Date.now()}`,
      albumId: resolvedAlbumId,
      albumTitle: resolvedAlbumTitle,
      mediaKind: isVideo ? 'video' : 'image',
      title: title.trim(),
      caption: title.trim(),
      date: 'พฤศจิกายน 2569',
      category: resolvedAlbumTitle,
      relatedArtist: 'DICE',
      tags: ['#DICE_SONRAY'],
      image: image.trim(),
      aspectClass: 'wide',
      sourceCredit: 'PRIZE FOR DICE Archive',
      exifMeta: 'High-Resolution Archive',
    };
    const nextList = [nextItem, ...items];
    const resetForm = () => {
      setTitle('');
      setImage('');
      setShowAdd(false);
      setPendingConfirm(null);
    };
    setPendingConfirm({
      mode: 'add',
      itemLabel: nextItem.title,
      applyDraft: () => {
        setItems(nextList);
        resetForm();
      },
      saveNow: async () => {
        await persistGallery(nextList);
        resetForm();
      },
    });
  };

  const requestDelete = (g: GalleryItem) => {
    const nextList = items.filter((x) => x.id !== g.id);
    setPendingConfirm({
      mode: 'delete',
      itemLabel: g.title,
      applyDraft: () => {
        setItems(nextList);
        setPendingConfirm(null);
      },
      saveNow: async () => {
        await persistGallery(nextList);
        setPendingConfirm(null);
      },
    });
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-5 sm:p-6 space-y-4">
        <ManagerHeader
          title={`คลังสื่อ DICE (Gallery — ${items.length} รายการ)`}
          subtitle="หน้า Gallery เริ่มต้นแบบว่างเปล่า สมาชิกที่เข้าสู่ระบบและแอดมินสามารถเพิ่ม แก้ไข หรือลบสื่อได้ทันทีอย่างถาวร"
          action={<AddToggleButton open={showAdd} onToggle={() => setShowAdd((v) => !v)} label="เพิ่มสื่อใหม่" />}
        />

        {items.length === 0 && !showAdd && (
          <div className="rounded-xl border border-dashed border-[#DFD6FF] dark:border-[#342A5B] p-6 text-center text-xs text-[#777584] dark:text-[#A19DB2]">
            ยังไม่มีรูปภาพหรือวิดีโอในคลังสื่อ — กด “เพิ่มสื่อใหม่” ด้านบน หรือรอรับสื่อที่สมาชิก พี่ไพรซ์ แบ่งปันได้เลย
          </div>
        )}

        {showAdd && (
          <form
            onSubmit={handleAddSubmit}
            className="space-y-3 rounded-xl bg-[#FAF9FC] dark:bg-[#110F18] p-4 border border-[#E6E3EF] dark:border-[#282438]"
          >
            <AdminMediaUploader
              label="อัปโหลดรูปภาพหรือวิดีโอสำหรับคลังสื่อ"
              value={image}
              onChange={(url) => {
                setImage(url);
                const lower = url.toLowerCase();
                if (lower.endsWith('.mp4') || lower.endsWith('.webm') || lower.endsWith('.mov')) {
                  setAlbumId('alb-video');
                } else if (url) {
                  setAlbumId('alb-image');
                }
              }}
            />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className={labelCls}>ชื่อรายการ / คำอธิบาย</label>
                <input
                  className={inputCls}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="ตัวอย่าง: DICE Concert Stage Photo"
                />
              </div>
              <div>
                <label className={labelCls}>หมวดหมู่ (Image / Video)</label>
                <select className={inputCls} value={albumId} onChange={(e) => setAlbumId(e.target.value)}>
                  <option value="alb-image">Image</option>
                  <option value="alb-video">Video</option>
                </select>
              </div>
              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={!title.trim() || !image.trim()}
                  className="h-9 w-full px-4 rounded-xl bg-[#6D4AFF] hover:bg-[#5734E6] disabled:opacity-50 text-white text-xs font-medium cursor-pointer"
                >
                  เพิ่มสื่อเข้าคลัง
                </button>
              </div>
            </div>
          </form>
        )}

        <Reorder.Group axis="y" values={items} onReorder={setItems} className="space-y-2.5">
          {items.map((g) => (
            <DraggableRow key={g.id} item={g}>
              <div className="flex flex-col md:flex-row items-start md:items-center gap-3">
                <div className="w-20 h-14 rounded-lg overflow-hidden bg-[#171326] shrink-0">
                  {g.image && <SmartMedia src={g.image} alt={g.title} className="w-full h-full object-cover" />}
                </div>
                <div className="flex-1 w-full space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {g.isFanUpload && (
                      <span className="px-2 py-0.5 rounded-md bg-[#F1ECFF] dark:bg-[#241D3D] text-[#6D4AFF] dark:text-[#CBBFFF] text-[10px] font-semibold">
                        PRIZE Share · {g.uploadedByName || g.sourceCredit}
                      </span>
                    )}
                    <span className="text-[11px] text-[#8B869E]">{g.date}</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      className={inputCls}
                      value={g.title}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((x) => (x.id === g.id ? { ...x, title: e.target.value } : x))
                        )
                      }
                    />
                    <select
                      className={inputCls}
                      value={g.albumId === 'alb-video' || g.mediaKind === 'video' ? 'alb-video' : 'alb-image'}
                      onChange={(e) => {
                        const isVideo = e.target.value === 'alb-video';
                        setItems((prev) =>
                          prev.map((x) =>
                            x.id === g.id
                              ? {
                                  ...x,
                                  albumId: isVideo ? 'alb-video' : 'alb-image',
                                  albumTitle: isVideo ? 'Video' : 'Image',
                                  category: isVideo ? 'Video' : 'Image',
                                  mediaKind: isVideo ? 'video' : 'image',
                                }
                              : x
                          )
                        );
                      }}
                    >
                      <option value="alb-image">Image</option>
                      <option value="alb-video">Video</option>
                    </select>
                  </div>
                  <AdminMediaUploader
                    compact
                    value={g.image ?? ''}
                    onChange={(url) =>
                      setItems((prev) =>
                        prev.map((x) => (x.id === g.id ? { ...x, image: url } : x))
                      )
                    }
                  />
                </div>
                <button
                  type="button"
                  onClick={() => requestDelete(g)}
                  className="h-8 px-3 rounded-lg border border-red-200 dark:border-red-900/50 text-red-600 text-xs inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>ลบ</span>
                </button>
              </div>
            </DraggableRow>
          ))}
        </Reorder.Group>
      </div>

      <AdminSaveBar
        isDirty={isDirty}
        isSaving={isSaving}
        lastSavedAt={lastSavedAt}
        onSave={() => persistGallery(items)}
        onDiscard={discard}
      />

      <AdminConfirmDialog
        pending={pendingConfirm}
        isSaving={isSaving}
        onCancel={() => setPendingConfirm(null)}
      />
    </div>
  );
}

/* ============================================================================
 * 9. DICE MEMBERS & CATEGORY IMAGES MANAGER
 * ========================================================================== */
export function AdminArtistsManager() {
  const {
    draft: members,
    setDraft: setMembers,
    markSaved: markMembersSaved,
    discard: discardMembers,
    isDirty: membersDirty,
  } = useAdminDraft<ArtistMember[]>(() => cmsStore.getArtists());

  const {
    draft: diceBlocks,
    setDraft: setDiceBlocks,
    markSaved: markBlocksSaved,
    discard: discardBlocks,
    isDirty: blocksDirty,
  } = useAdminDraft<DiceCategoryBlock[]>(() => cmsStore.getDiceCategoryBlocks());

  const combinedDirty = membersDirty || blocksDirty;
  useAdminDirtySync(combinedDirty);

  const [showAdd, setShowAdd] = useState(false);
  const [showDiceCatMedia, setShowDiceCatMedia] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmAction | null>(null);

  const [stageName, setStageName] = useState('');
  const [thaiName, setThaiName] = useState('');
  const [position, setPosition] = useState('');
  const [photo, setPhoto] = useState('');
  const [birthday, setBirthday] = useState('');

  const persistAll = async (nextMembers: ArtistMember[], nextBlocks: DiceCategoryBlock[]) => {
    setIsSaving(true);
    try {
      const savedMembers = cmsStore.saveArtists(nextMembers);
      const savedBlocks = cmsStore.saveDiceCategoryBlocks(nextBlocks);
      await cmsStore.flushServerSync();
      markMembersSaved(savedMembers);
      markBlocksSaved(savedBlocks);
      setLastSavedAt(Date.now());
    } finally {
      setIsSaving(false);
    }
  };

  const handleDiscardAll = () => {
    discardMembers();
    discardBlocks();
  };

  const handleAddSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!stageName.trim()) return;
    const nextMember: ArtistMember = {
      id: `member-${Date.now()}`,
      stageName: stageName.trim().toUpperCase(),
      fullName: stageName.trim(),
      thaiName: thaiName.trim() || stageName.trim(),
      position: position.trim() || 'Member',
      photo: photo.trim() || undefined,
      birthday: birthday.trim() || 'TBA',
      birthYear: '',
      signatureNumber: members.length + 1,
      officialLinks: [],
    };
    const nextList = [...members, nextMember];
    const resetForm = () => {
      setStageName('');
      setThaiName('');
      setPosition('');
      setPhoto('');
      setBirthday('');
      setShowAdd(false);
      setPendingConfirm(null);
    };
    setPendingConfirm({
      mode: 'add',
      itemLabel: `${nextMember.stageName} (${nextMember.thaiName})`,
      applyDraft: () => {
        setMembers(nextList);
        resetForm();
      },
      saveNow: async () => {
        await persistAll(nextList, diceBlocks);
        resetForm();
      },
    });
  };

  const requestDelete = (m: ArtistMember) => {
    const nextList = members.filter((x) => x.id !== m.id);
    setPendingConfirm({
      mode: 'delete',
      itemLabel: `${m.stageName} (${m.thaiName})`,
      applyDraft: () => {
        setMembers(nextList);
        setPendingConfirm(null);
      },
      saveNow: async () => {
        await persistAll(nextList, diceBlocks);
        setPendingConfirm(null);
      },
    });
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-5 sm:p-6 space-y-4">
        <ManagerHeader
          title="ข้อมูลสมาชิก DICE & รูปภาพหมวดหมู่ DICE"
          subtitle="ใส่รูปประจำหมวด Members / About DICE / Information / Gallery แก้ไขโปรไฟล์สมาชิก แล้วกดเซฟยืนยันบันทึกลงเว็บไซต์"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowDiceCatMedia((v) => !v)}
                className={`h-9 px-3.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  showDiceCatMedia
                    ? 'bg-[#F1ECFF] dark:bg-[#221B3A] border-[#6D4AFF] text-[#6D4AFF] dark:text-[#D5C9FF]'
                    : 'border-[#E6E3EF] dark:border-[#282438] text-[#4C485C] dark:text-[#CEC9DE] hover:border-[#6D4AFF]'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>รูปหมวดหมู่ DICE ({diceBlocks.length} หมวด)</span>
              </button>
              <AddToggleButton open={showAdd} onToggle={() => setShowAdd((v) => !v)} label="เพิ่มสมาชิก" />
            </div>
          }
        />

        {showDiceCatMedia && (
          <div className="rounded-xl bg-[#FAF9FC] dark:bg-[#110F18] p-4 border border-[#E6E3EF] dark:border-[#282438] space-y-3">
            <div>
              <p className="text-xs font-medium text-[#1F1C2C] dark:text-[#F4F3F8]">
                รูปภาพประจำหมวดหมู่ DICE (Members / About DICE / Information / Gallery)
              </p>
              <p className="text-[11px] font-light text-[#777584] dark:text-[#A19DB2]">
                รูปปกและแกลเลอรีของแต่ละหมวดหมู่จะไปแสดงในหน้า /dice และหน้าย่อยของหมวดนั้นๆ
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {diceBlocks.map((block) => {
                const blockImages = block.images ?? [];
                return (
                  <div
                    key={block.slug}
                    className="rounded-xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-medium text-[#22212A] dark:text-[#F4F3F8]">
                          {block.label}
                        </p>
                        <p className="text-[11px] text-[#777584] dark:text-[#A19DB2]">
                          {block.englishLabel} · {block.href}
                        </p>
                      </div>
                      {block.coverImage && (
                        <div className="w-12 h-9 rounded-lg overflow-hidden bg-[#171326] shrink-0">
                          <SmartMedia src={block.coverImage} alt={block.label} className="w-full h-full object-cover" />
                        </div>
                      )}
                    </div>

                    <AdminMediaUploader
                      label="รูปปกหมวดหมู่"
                      compact
                      value={block.coverImage ?? ''}
                      onChange={(url) =>
                        setDiceBlocks((prev) =>
                          prev.map((b) =>
                            b.slug === block.slug ? { ...b, coverImage: url || undefined } : b
                          )
                        )
                      }
                    />

                    <div className="space-y-1.5">
                      <p className="text-[11px] text-[#6F6B7E] dark:text-[#A19DB2]">
                        รูปเพิ่มเติมในหมวดนี้ ({blockImages.length} รูป)
                      </p>
                      {blockImages.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {blockImages.map((imgUrl, idx) => (
                            <div
                              key={`${block.slug}-${idx}`}
                              className="relative w-14 h-10 rounded-lg overflow-hidden border border-[#E6E3EF] dark:border-[#282438]"
                            >
                              <SmartMedia src={imgUrl} alt="" className="w-full h-full object-cover" />
                              <button
                                type="button"
                                onClick={() =>
                                  setDiceBlocks((prev) =>
                                    prev.map((b) =>
                                      b.slug === block.slug
                                        ? { ...b, images: blockImages.filter((_, i) => i !== idx) }
                                        : b
                                    )
                                  )
                                }
                                className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer"
                                aria-label="ลบรูป"
                              >
                                <X className="w-2.5 h-2.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                      <AdminMediaUploader
                        label="เพิ่มรูปเข้าหมวดนี้"
                        compact
                        value=""
                        onChange={(url) => {
                          if (!url.trim()) return;
                          const nextList = blockImages.includes(url)
                            ? blockImages
                            : [...blockImages, url];
                          setDiceBlocks((prev) =>
                            prev.map((b) =>
                              b.slug === block.slug ? { ...b, images: nextList } : b
                            )
                          );
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {showAdd && (
          <form
            onSubmit={handleAddSubmit}
            className="space-y-3 rounded-xl bg-[#FAF9FC] dark:bg-[#110F18] p-4 border border-[#E6E3EF] dark:border-[#282438]"
          >
            <AdminMediaUploader label="รูปโปรไฟล์สมาชิกใหม่" value={photo} onChange={setPhoto} />
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <label className={labelCls}>Stage Name</label>
                <input
                  className={inputCls}
                  value={stageName}
                  onChange={(e) => setStageName(e.target.value)}
                  placeholder="ตัวอย่าง: ALEX"
                />
              </div>
              <div>
                <label className={labelCls}>ชื่อ-นามสกุลไทย</label>
                <input
                  className={inputCls}
                  value={thaiName}
                  onChange={(e) => setThaiName(e.target.value)}
                  placeholder="ตัวอย่าง: อเล็กซ์ ..."
                />
              </div>
              <div>
                <label className={labelCls}>ตำแหน่ง</label>
                <input
                  className={inputCls}
                  value={position}
                  onChange={(e) => setPosition(e.target.value)}
                  placeholder="ตัวอย่าง: Vocal & Performance"
                />
              </div>
              <div>
                <label className={labelCls}>วันเกิด</label>
                <div className="flex gap-2">
                  <input
                    className={inputCls}
                    value={birthday}
                    onChange={(e) => setBirthday(e.target.value)}
                    placeholder="ตัวอย่าง: 14 ก.พ."
                  />
                  <button
                    type="submit"
                    disabled={!stageName.trim()}
                    className="h-9 px-4 rounded-xl bg-[#6D4AFF] hover:bg-[#5734E6] disabled:opacity-50 text-white text-xs font-medium shrink-0 cursor-pointer"
                  >
                    เพิ่มสมาชิก
                  </button>
                </div>
              </div>
            </div>
          </form>
        )}

        <Reorder.Group axis="y" values={members} onReorder={setMembers} className="space-y-2.5">
          {members.map((m, idx) => {
            const isExpanded = expandedId === m.id;
            return (
              <DraggableRow key={m.id} item={m}>
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="w-12 h-12 rounded-xl overflow-hidden bg-[#171326] shrink-0">
                      {m.photo ? (
                        <SmartMedia src={m.photo} alt={m.stageName} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs font-semibold text-white">
                          {m.stageName.slice(0, 2)}
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-[180px]">
                      <p className="text-xs font-medium">
                        <span className="text-[#6D4AFF] mr-1.5 tabular-nums">#{idx + 1}</span>
                        {m.stageName} · {m.thaiName}
                      </p>
                      <p className="text-[11px] font-light text-[#777584] dark:text-[#A19DB2]">
                        {m.position} · วันเกิด {m.birthday}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : m.id)}
                        className="h-8 px-3 rounded-lg border border-[#E6E3EF] dark:border-[#282438] text-xs font-normal inline-flex items-center gap-1 hover:border-[#6D4AFF] cursor-pointer"
                      >
                        <span>แก้ไข</span>
                        {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => requestDelete(m)}
                        className="h-8 px-2.5 rounded-lg border border-red-200 dark:border-red-900/50 text-red-600 text-xs inline-flex items-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="pt-3 border-t border-[#ECE9F4] dark:border-[#262236] space-y-3">
                      <AdminMediaUploader
                        label="รูปภาพสมาชิก"
                        compact
                        value={m.photo ?? ''}
                        onChange={(url) =>
                          setMembers((prev) =>
                            prev.map((x) =>
                              x.id === m.id ? { ...x, photo: url || undefined } : x
                            )
                          )
                        }
                      />
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div>
                          <label className={labelCls}>Stage Name</label>
                          <input
                            className={inputCls}
                            value={m.stageName}
                            onChange={(e) =>
                              setMembers((prev) =>
                                prev.map((x) =>
                                  x.id === m.id ? { ...x, stageName: e.target.value } : x
                                )
                              )
                            }
                          />
                        </div>
                        <div>
                          <label className={labelCls}>ชื่อ-นามสกุลไทย</label>
                          <input
                            className={inputCls}
                            value={m.thaiName}
                            onChange={(e) =>
                              setMembers((prev) =>
                                prev.map((x) =>
                                  x.id === m.id ? { ...x, thaiName: e.target.value } : x
                                )
                              )
                            }
                          />
                        </div>
                        <div>
                          <label className={labelCls}>ตำแหน่ง</label>
                          <input
                            className={inputCls}
                            value={m.position}
                            onChange={(e) =>
                              setMembers((prev) =>
                                prev.map((x) =>
                                  x.id === m.id ? { ...x, position: e.target.value } : x
                                )
                              )
                            }
                          />
                        </div>
                        <div>
                          <label className={labelCls}>วันเกิด</label>
                          <input
                            className={inputCls}
                            value={m.birthday}
                            onChange={(e) =>
                              setMembers((prev) =>
                                prev.map((x) =>
                                  x.id === m.id ? { ...x, birthday: e.target.value } : x
                                )
                              )
                            }
                          />
                        </div>
                        <div>
                          <label className={labelCls}>ส่วนสูง</label>
                          <input
                            className={inputCls}
                            value={m.height ?? ''}
                            onChange={(e) =>
                              setMembers((prev) =>
                                prev.map((x) =>
                                  x.id === m.id ? { ...x, height: e.target.value } : x
                                )
                              )
                            }
                          />
                        </div>
                        <div>
                          <label className={labelCls}>กรุ๊ปเลือด / ราศี</label>
                          <input
                            className={inputCls}
                            value={m.bloodType ?? ''}
                            onChange={(e) =>
                              setMembers((prev) =>
                                prev.map((x) =>
                                  x.id === m.id ? { ...x, bloodType: e.target.value } : x
                                )
                              )
                            }
                          />
                        </div>
                        <div>
                          <label className={labelCls}>X Handle</label>
                          <input
                            className={inputCls}
                            value={m.xHandle ?? ''}
                            onChange={(e) =>
                              setMembers((prev) =>
                                prev.map((x) =>
                                  x.id === m.id ? { ...x, xHandle: e.target.value } : x
                                )
                              )
                            }
                          />
                        </div>
                        <div>
                          <label className={labelCls}>IG Handle</label>
                          <input
                            className={inputCls}
                            value={m.igHandle ?? ''}
                            onChange={(e) =>
                              setMembers((prev) =>
                                prev.map((x) =>
                                  x.id === m.id ? { ...x, igHandle: e.target.value } : x
                                )
                              )
                            }
                          />
                        </div>
                        <div>
                          <label className={labelCls}>สถานศึกษา</label>
                          <input
                            className={inputCls}
                            value={m.education ?? ''}
                            onChange={(e) =>
                              setMembers((prev) =>
                                prev.map((x) =>
                                  x.id === m.id ? { ...x, education: e.target.value } : x
                                )
                              )
                            }
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </DraggableRow>
            );
          })}
        </Reorder.Group>
      </div>

      <AdminSaveBar
        isDirty={combinedDirty}
        isSaving={isSaving}
        lastSavedAt={lastSavedAt}
        onSave={() => persistAll(members, diceBlocks)}
        onDiscard={handleDiscardAll}
      />

      <AdminConfirmDialog
        pending={pendingConfirm}
        isSaving={isSaving}
        onCancel={() => setPendingConfirm(null)}
      />
    </div>
  );
}

/* ============================================================================
 * 10. EXTENSION: DICE CHART
 * ========================================================================== */
export function AdminDiceChartManager() {
  const {
    draft: charts,
    setDraft: setCharts,
    markSaved,
    discard,
    isDirty,
  } = useAdminDraft<DiceChartEntry[]>(() => cmsStore.getCharts());
  useAdminDirtySync(isDirty);

  const [showAdd, setShowAdd] = useState(false);
  const [newSong, setNewSong] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmAction | null>(null);

  const persistCharts = async (list: DiceChartEntry[]) => {
    setIsSaving(true);
    try {
      const saved = cmsStore.saveCharts(list);
      await cmsStore.flushServerSync();
      markSaved(saved);
      setLastSavedAt(Date.now());
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!newSong.trim()) return;
    const nextItem: DiceChartEntry = {
      id: `chart-${Date.now()}`,
      rank: charts.length + 1,
      previousRank: charts.length + 1,
      peakRank: charts.length + 1,
      weeksOnChart: 1,
      songTitle: newSong.trim(),
      albumOrEra: 'Single Release',
      platform: 'T-POP Stage',
      score: 80,
      dailyStreamsLabel: '50,000 / วัน',
      releaseYear: '2026',
      externalUrl: 'https://www.youtube.com/@DICE.SONRAY',
    };
    const nextList = [...charts, nextItem];
    const resetForm = () => {
      setNewSong('');
      setShowAdd(false);
      setPendingConfirm(null);
    };
    setPendingConfirm({
      mode: 'add',
      itemLabel: nextItem.songTitle,
      applyDraft: () => {
        setCharts(nextList);
        resetForm();
      },
      saveNow: async () => {
        await persistCharts(nextList);
        resetForm();
      },
    });
  };

  const requestDelete = (c: DiceChartEntry) => {
    const nextList = charts.filter((x) => x.id !== c.id);
    setPendingConfirm({
      mode: 'delete',
      itemLabel: `#${c.rank} · ${c.songTitle}`,
      applyDraft: () => {
        setCharts(nextList);
        setPendingConfirm(null);
      },
      saveNow: async () => {
        await persistCharts(nextList);
        setPendingConfirm(null);
      },
    });
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-5 sm:p-6 space-y-4">
        <ManagerHeader
          title="DICE CHART"
          subtitle="กดค้างที่แถบจุดด้านซ้ายแล้วลากสลับลำดับ แก้ไขคะแนนเพลง และกดเซฟยืนยันบันทึกลงเว็บไซต์"
          action={<AddToggleButton open={showAdd} onToggle={() => setShowAdd((v) => !v)} label="เพิ่มเพลง" />}
        />

        {showAdd && (
          <form
            onSubmit={handleAddSubmit}
            className="flex gap-2 rounded-xl bg-[#FAF9FC] dark:bg-[#110F18] p-4 border border-[#E6E3EF] dark:border-[#282438]"
          >
            <input
              className={inputCls}
              value={newSong}
              onChange={(e) => setNewSong(e.target.value)}
              placeholder="ตัวอย่าง: ชื่อเพลงที่ต้องการเพิ่มเข้าสู่ชาร์ต"
            />
            <button
              type="submit"
              disabled={!newSong.trim()}
              className="h-9 px-4 rounded-xl bg-[#6D4AFF] hover:bg-[#5734E6] disabled:opacity-50 text-white text-xs font-medium shrink-0 cursor-pointer"
            >
              เพิ่มเพลง
            </button>
          </form>
        )}

        <Reorder.Group
          axis="y"
          values={charts}
          onReorder={(next) => setCharts(next.map((c, idx) => ({ ...c, rank: idx + 1 })))}
          className="space-y-2.5"
        >
          {charts.map((c) => (
            <DraggableRow key={c.id} item={c}>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                <div className="sm:col-span-2">
                  <input
                    type="number"
                    className={inputCls}
                    value={c.rank}
                    onChange={(e) =>
                      setCharts((prev) =>
                        prev.map((x) =>
                          x.id === c.id ? { ...x, rank: Number(e.target.value) || 1 } : x
                        )
                      )
                    }
                  />
                </div>
                <div className="sm:col-span-6">
                  <input
                    className={inputCls}
                    value={c.songTitle}
                    onChange={(e) =>
                      setCharts((prev) =>
                        prev.map((x) =>
                          x.id === c.id ? { ...x, songTitle: e.target.value } : x
                        )
                      )
                    }
                  />
                </div>
                <div className="sm:col-span-3">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    className={inputCls}
                    value={c.score}
                    onChange={(e) =>
                      setCharts((prev) =>
                        prev.map((x) =>
                          x.id === c.id ? { ...x, score: Number(e.target.value) || 0 } : x
                        )
                      )
                    }
                  />
                </div>
                <button
                  type="button"
                  onClick={() => requestDelete(c)}
                  className="sm:col-span-1 h-9 rounded-lg border border-red-200 dark:border-red-900/50 text-red-600 inline-flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </DraggableRow>
          ))}
        </Reorder.Group>
      </div>

      <AdminSaveBar
        isDirty={isDirty}
        isSaving={isSaving}
        lastSavedAt={lastSavedAt}
        onSave={() => persistCharts(charts)}
        onDiscard={discard}
      />

      <AdminConfirmDialog
        pending={pendingConfirm}
        isSaving={isSaving}
        onCancel={() => setPendingConfirm(null)}
      />
    </div>
  );
}

/* ============================================================================
 * 11. EXTENSION: DICE LIVE COUNT
 * ========================================================================== */
export function AdminDiceLiveCountManager() {
  const {
    draft: counters,
    setDraft: setCounters,
    markSaved,
    discard,
    isDirty,
  } = useAdminDraft<DiceLiveCounterItem[]>(() => cmsStore.getLiveCounters());
  useAdminDirtySync(isDirty);

  const [showAdd, setShowAdd] = useState(false);
  const [newCounterTitle, setNewCounterTitle] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmAction | null>(null);

  const persistCounters = async (list: DiceLiveCounterItem[]) => {
    setIsSaving(true);
    try {
      const saved = cmsStore.saveLiveCounters(list);
      await cmsStore.flushServerSync();
      markSaved(saved);
      setLastSavedAt(Date.now());
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!newCounterTitle.trim()) return;
    const nextItem: DiceLiveCounterItem = {
      id: `live-${Date.now()}`,
      title: newCounterTitle.trim(),
      platform: 'YouTube MV',
      subtitle: 'DICE Official Channel',
      baseCount: 1000000,
      perSecondRate: 1,
      nextMilestone: 2000000,
      milestoneLabel: '2,000,000 Views',
      externalUrl: 'https://www.youtube.com/@DICE.SONRAY',
    };
    const nextList = [...counters, nextItem];
    const resetForm = () => {
      setNewCounterTitle('');
      setShowAdd(false);
      setPendingConfirm(null);
    };
    setPendingConfirm({
      mode: 'add',
      itemLabel: nextItem.title,
      applyDraft: () => {
        setCounters(nextList);
        resetForm();
      },
      saveNow: async () => {
        await persistCounters(nextList);
        resetForm();
      },
    });
  };

  const requestDelete = (lc: DiceLiveCounterItem) => {
    const nextList = counters.filter((x) => x.id !== lc.id);
    setPendingConfirm({
      mode: 'delete',
      itemLabel: lc.title,
      applyDraft: () => {
        setCounters(nextList);
        setPendingConfirm(null);
      },
      saveNow: async () => {
        await persistCounters(nextList);
        setPendingConfirm(null);
      },
    });
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-5 sm:p-6 space-y-4">
        <ManagerHeader
          title="DICE LIVE COUNT"
          subtitle="กดค้างที่แถบจุดด้านซ้ายแล้วลากสลับลำดับ แก้ไขยอดตั้งต้นและกดเซฟยืนยันบันทึกลงเว็บไซต์"
          action={<AddToggleButton open={showAdd} onToggle={() => setShowAdd((v) => !v)} label="เพิ่มตัวนับ" />}
        />

        {showAdd && (
          <form
            onSubmit={handleAddSubmit}
            className="flex gap-2 rounded-xl bg-[#FAF9FC] dark:bg-[#110F18] p-4 border border-[#E6E3EF] dark:border-[#282438]"
          >
            <input
              className={inputCls}
              value={newCounterTitle}
              onChange={(e) => setNewCounterTitle(e.target.value)}
              placeholder="ตัวอย่าง: ชื่อเพลง / รายการนับยอดวิวใหม่"
            />
            <button
              type="submit"
              disabled={!newCounterTitle.trim()}
              className="h-9 px-4 rounded-xl bg-[#6D4AFF] hover:bg-[#5734E6] disabled:opacity-50 text-white text-xs font-medium shrink-0 cursor-pointer"
            >
              เพิ่มตัวนับ
            </button>
          </form>
        )}

        <Reorder.Group axis="y" values={counters} onReorder={setCounters} className="space-y-2.5">
          {counters.map((lc) => (
            <DraggableRow key={lc.id} item={lc}>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                <div className="sm:col-span-5">
                  <input
                    className={inputCls}
                    value={lc.title}
                    onChange={(e) =>
                      setCounters((prev) =>
                        prev.map((x) => (x.id === lc.id ? { ...x, title: e.target.value } : x))
                      )
                    }
                  />
                </div>
                <div className="sm:col-span-3">
                  <input
                    type="number"
                    className={inputCls}
                    value={lc.baseCount}
                    onChange={(e) =>
                      setCounters((prev) =>
                        prev.map((x) =>
                          x.id === lc.id ? { ...x, baseCount: Number(e.target.value) || 0 } : x
                        )
                      )
                    }
                  />
                </div>
                <div className="sm:col-span-3">
                  <input
                    type="number"
                    className={inputCls}
                    value={lc.nextMilestone}
                    onChange={(e) =>
                      setCounters((prev) =>
                        prev.map((x) =>
                          x.id === lc.id
                            ? { ...x, nextMilestone: Number(e.target.value) || 1 }
                            : x
                        )
                      )
                    }
                  />
                </div>
                <button
                  type="button"
                  onClick={() => requestDelete(lc)}
                  className="sm:col-span-1 h-9 rounded-lg border border-red-200 dark:border-red-900/50 text-red-600 inline-flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </DraggableRow>
          ))}
        </Reorder.Group>
      </div>

      <AdminSaveBar
        isDirty={isDirty}
        isSaving={isSaving}
        lastSavedAt={lastSavedAt}
        onSave={() => persistCounters(counters)}
        onDiscard={discard}
      />

      <AdminConfirmDialog
        pending={pendingConfirm}
        isSaving={isSaving}
        onCancel={() => setPendingConfirm(null)}
      />
    </div>
  );
}

/* ============================================================================
 * 13. TOP NAVIGATION MENUS MANAGER
 * ========================================================================== */
export function AdminMenusManager() {
  const {
    draft,
    setDraft,
    markSaved,
    discard,
    isDirty,
  } = useAdminDraft<{ menus: NavMenuItem[]; translations: CmsTranslationsMap }>(() => ({
    menus: cmsStore.getMenus(),
    translations: cmsStore.getCmsTranslations(),
  }));
  useAdminDirtySync(isDirty);

  const menus = draft.menus;
  const translations = draft.translations;
  const setMenus = (updater: NavMenuItem[] | ((prev: NavMenuItem[]) => NavMenuItem[])) => {
    setDraft((prev) => ({
      ...prev,
      menus: typeof updater === 'function' ? updater(prev.menus) : updater,
    }));
  };

  const [editLang, setEditLang] = useState<Language>('th');
  const [isTranslating, setIsTranslating] = useState(false);
  const [translateProgress, setTranslateProgress] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  const [newHref, setNewHref] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmAction | null>(null);

  const persistMenus = async (list: NavMenuItem[], nextTranslations: CmsTranslationsMap = translations) => {
    setIsSaving(true);
    try {
      const normalized = list.map((m, i) => ({ ...m, order: i + 1 }));
      const savedMenus = cmsStore.saveMenus(normalized);
      const savedTranslations = cmsStore.saveCmsTranslations(nextTranslations);
      await cmsStore.flushServerSync();
      markSaved({ menus: savedMenus, translations: savedTranslations });
      setLastSavedAt(Date.now());
    } finally {
      setIsSaving(false);
    }
  };

  const menuSourceTexts = menus.map((m) => m.label.trim()).filter(Boolean);

  const handleAutoTranslateMenus = async () => {
    if (editLang === 'th') return;
    const missing = menuSourceTexts.filter(
      (src) => !getCustomTranslationValue(translations, editLang, src).trim()
    );
    if (missing.length === 0) return;
    setIsTranslating(true);
    try {
      const translatedMap = await requestAutoTranslateBatch(editLang, missing);
      if (Object.keys(translatedMap).length === 0) return;
      setDraft((prev) => {
        let nextMap = prev.translations;
        for (const [src, val] of Object.entries(translatedMap)) {
          nextMap = setCustomTranslationEntry(nextMap, editLang, src, val);
        }
        return { ...prev, translations: nextMap };
      });
    } finally {
      setIsTranslating(false);
    }
  };

  const handleAutoTranslateAllMenus = async () => {
    if (menuSourceTexts.length === 0) return;
    setIsTranslating(true);
    try {
      for (let i = 0; i < TARGET_LANGUAGE_OPTIONS.length; i += 1) {
        const opt = TARGET_LANGUAGE_OPTIONS[i];
        setTranslateProgress(`แปล ${opt.shortLabel} (${i + 1}/${TARGET_LANGUAGE_OPTIONS.length})...`);
        const translatedMap = await autoTranslateMissingForLang(translations, opt.code, menuSourceTexts);
        if (Object.keys(translatedMap).length === 0) continue;
        setDraft((prev) => {
          let nextMap = prev.translations;
          for (const [src, val] of Object.entries(translatedMap)) {
            if (!getCustomTranslationValue(nextMap, opt.code, src).trim()) {
              nextMap = setCustomTranslationEntry(nextMap, opt.code, src, val);
            }
          }
          return { ...prev, translations: nextMap };
        });
      }
    } finally {
      setIsTranslating(false);
      setTranslateProgress('');
    }
  };

  const handleAddSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim()) return;
    const nextItem: NavMenuItem = {
      id: `nav-${Date.now()}`,
      label: newLabel.trim(),
      href: newHref.trim() || '/',
      order: menus.length + 1,
      isVisible: true,
      hasMegaMenu: false,
    };
    const nextList = [...menus, nextItem].map((m, i) => ({ ...m, order: i + 1 }));
    const resetForm = () => {
      setNewLabel('');
      setNewHref('');
      setShowAdd(false);
      setPendingConfirm(null);
    };
    setPendingConfirm({
      mode: 'add',
      itemLabel: `${nextItem.label} (${nextItem.href})`,
      applyDraft: () => {
        setMenus(nextList);
        resetForm();
      },
      saveNow: async () => {
        await persistMenus(nextList);
        resetForm();
      },
    });
  };

  const requestDelete = (m: NavMenuItem) => {
    const nextList = menus
      .filter((x) => x.id !== m.id)
      .map((item, i) => ({ ...item, order: i + 1 }));
    setPendingConfirm({
      mode: 'delete',
      itemLabel: `${m.label} (${m.href})`,
      applyDraft: () => {
        setMenus(nextList);
        setPendingConfirm(null);
      },
      saveNow: async () => {
        await persistMenus(nextList);
        setPendingConfirm(null);
      },
    });
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-5 sm:p-6 space-y-4">
        <ManagerHeader
          title="แถบเมนูหลักด้านบน"
          subtitle="กดค้างที่แถบจุดด้านซ้ายแล้วลากสลับลำดับเมนู แก้ชื่อ ลิงก์ คีย์คำแปลได้ครบทั้ง 8 ภาษา และกดเซฟยืนยันบันทึกลงเว็บไซต์"
          action={<AddToggleButton open={showAdd} onToggle={() => setShowAdd((v) => !v)} label="เพิ่มเมนู" />}
        />

        <AdminMultiLangBar
          activeLang={editLang}
          onChangeLang={setEditLang}
          translations={translations}
          sourceTexts={menuSourceTexts}
          onAutoTranslate={handleAutoTranslateMenus}
          onAutoTranslateAll={handleAutoTranslateAllMenus}
          isTranslating={isTranslating}
          translateProgress={translateProgress}
        />

        {showAdd && (
          <form
            onSubmit={handleAddSubmit}
            className="grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-xl bg-[#FAF9FC] dark:bg-[#110F18] p-4 border border-[#E6E3EF] dark:border-[#282438]"
          >
            <input
              className={inputCls}
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="ตัวอย่าง: ข่าวสาร"
            />
            <input
              className={inputCls}
              value={newHref}
              onChange={(e) => setNewHref(e.target.value)}
              placeholder="ตัวอย่าง: /news"
            />
            <button
              type="submit"
              disabled={!newLabel.trim()}
              className="h-9 px-4 rounded-xl bg-[#6D4AFF] hover:bg-[#5734E6] disabled:opacity-50 text-white text-xs font-medium cursor-pointer"
            >
              เพิ่มเมนู
            </button>
          </form>
        )}

        <Reorder.Group
          axis="y"
          values={menus}
          onReorder={(next) => setMenus(next.map((m, i) => ({ ...m, order: i + 1 })))}
          className="space-y-2.5"
        >
          {menus.map((m) => (
            <DraggableRow key={m.id} item={m}>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                <div className="sm:col-span-5">
                  {editLang === 'th' ? (
                    <input
                      className={inputCls}
                      value={m.label}
                      onChange={(e) =>
                        setMenus((prev) =>
                          prev.map((x) => (x.id === m.id ? { ...x, label: e.target.value } : x))
                        )
                      }
                    />
                  ) : (
                    <div className="space-y-1">
                      <input
                        className={inputCls}
                        value={getCustomTranslationValue(translations, editLang, m.label)}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            translations: setCustomTranslationEntry(
                              prev.translations,
                              editLang,
                              m.label,
                              e.target.value
                            ),
                          }))
                        }
                        placeholder={`คำแปล (${getLanguageOption(editLang).shortLabel}) ของ: ${m.label}`}
                      />
                      <p className="text-[10px] text-[#8B869E] dark:text-[#8E88A6] truncate" data-no-translate>
                        ต้นฉบับ: {m.label}
                      </p>
                    </div>
                  )}
                </div>
                <div className="sm:col-span-4">
                  <input
                    className={inputCls}
                    value={m.href}
                    onChange={(e) =>
                      setMenus((prev) =>
                        prev.map((x) => (x.id === m.id ? { ...x, href: e.target.value } : x))
                      )
                    }
                  />
                </div>
                <div className="sm:col-span-3 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setMenus((prev) =>
                        prev.map((x) =>
                          x.id === m.id ? { ...x, isVisible: !x.isVisible } : x
                        )
                      )
                    }
                    className={`flex-1 h-9 px-2 rounded-lg text-xs font-medium cursor-pointer ${
                      m.isVisible
                        ? 'bg-[#F1ECFF] dark:bg-[#221B3A] text-[#5B3CE8] dark:text-[#D5C9FF]'
                        : 'bg-[#F4F3F7] dark:bg-[#1E1B29] text-[#777584]'
                    }`}
                  >
                    {m.isVisible ? 'แสดง' : 'ซ่อน'}
                  </button>
                  <button
                    type="button"
                    onClick={() => requestDelete(m)}
                    className="h-9 px-2.5 rounded-lg border border-red-200 dark:border-red-900/50 text-red-600 inline-flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </DraggableRow>
          ))}
        </Reorder.Group>
      </div>

      <AdminSaveBar
        isDirty={isDirty}
        isSaving={isSaving}
        lastSavedAt={lastSavedAt}
        onSave={() => persistMenus(menus, translations)}
        onDiscard={discard}
      />

      <AdminConfirmDialog
        pending={pendingConfirm}
        isSaving={isSaving}
        onCancel={() => setPendingConfirm(null)}
      />
    </div>
  );
}

/* ============================================================================
 * 14. MEGA MENU SPOTLIGHTS MANAGER
 * ========================================================================== */
export function AdminSpotlightsManager() {
  const {
    draft: spotlights,
    setDraft: setSpotlights,
    markSaved,
    discard,
    isDirty,
  } = useAdminDraft<MegaMenuSpotlight[]>(() => cmsStore.getSpotlights());
  useAdminDirtySync(isDirty);

  const [showAdd, setShowAdd] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmAction | null>(null);

  const [newSpot, setNewSpot] = useState({
    category: '',
    date: '',
    title: '',
    thumbnail: '',
    targetSection: '/news',
  });

  const persistSpotlights = async (list: MegaMenuSpotlight[]) => {
    setIsSaving(true);
    try {
      const saved = cmsStore.saveSpotlights(list);
      await cmsStore.flushServerSync();
      markSaved(saved);
      setLastSavedAt(Date.now());
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!newSpot.title.trim()) return;
    const nextItem: MegaMenuSpotlight = {
      id: `spot-${Date.now()}`,
      category: newSpot.category.trim() || 'Recommended',
      date: newSpot.date.trim() || 'ล่าสุด',
      title: newSpot.title.trim(),
      thumbnail: newSpot.thumbnail.trim() || undefined,
      targetSection: newSpot.targetSection,
    };
    const nextList = [nextItem, ...spotlights];
    const resetForm = () => {
      setNewSpot({ category: '', date: '', title: '', thumbnail: '', targetSection: '/news' });
      setShowAdd(false);
      setPendingConfirm(null);
    };
    setPendingConfirm({
      mode: 'add',
      itemLabel: nextItem.title,
      applyDraft: () => {
        setSpotlights(nextList);
        resetForm();
      },
      saveNow: async () => {
        await persistSpotlights(nextList);
        resetForm();
      },
    });
  };

  const requestDelete = (sp: MegaMenuSpotlight) => {
    const nextList = spotlights.filter((x) => x.id !== sp.id);
    setPendingConfirm({
      mode: 'delete',
      itemLabel: sp.title,
      applyDraft: () => {
        setSpotlights(nextList);
        setPendingConfirm(null);
      },
      saveNow: async () => {
        await persistSpotlights(nextList);
        setPendingConfirm(null);
      },
    });
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-5 sm:p-6 space-y-4">
        <ManagerHeader
          title="รายการแนะนำ (Recommended for You)"
          subtitle="กดค้างที่แถบจุดด้านซ้ายแล้วลากสลับลำดับการ์ดแนะนำภายในเมนูทั้งหมด แล้วกดเซฟยืนยันบันทึกลงเว็บไซต์"
          action={<AddToggleButton open={showAdd} onToggle={() => setShowAdd((v) => !v)} label="เพิ่มรายการแนะนำ" />}
        />

        {showAdd && (
          <form
            onSubmit={handleAddSubmit}
            className="space-y-3 rounded-xl bg-[#FAF9FC] dark:bg-[#110F18] p-4 border border-[#E6E3EF] dark:border-[#282438]"
          >
            <AdminMediaUploader
              label="รูปภาพประกอบรายการแนะนำ"
              value={newSpot.thumbnail}
              onChange={(url) => setNewSpot({ ...newSpot, thumbnail: url })}
            />
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <input
                className={inputCls}
                value={newSpot.category}
                onChange={(e) => setNewSpot({ ...newSpot, category: e.target.value })}
                placeholder="ตัวอย่าง: Official News"
              />
              <input
                className={inputCls}
                value={newSpot.date}
                onChange={(e) => setNewSpot({ ...newSpot, date: e.target.value })}
                placeholder="ตัวอย่าง: พฤศจิกายน 2569"
              />
              <input
                className={inputCls}
                value={newSpot.title}
                onChange={(e) => setNewSpot({ ...newSpot, title: e.target.value })}
                placeholder="ตัวอย่าง: หัวข้อแนะนำ..."
              />
              <div className="flex gap-2">
                <select
                  className={inputCls}
                  value={newSpot.targetSection}
                  onChange={(e) => setNewSpot({ ...newSpot, targetSection: e.target.value })}
                >
                  <option value="/">/</option>
                  <option value="/search">/search</option>
                  <option value="/news">/news</option>
                  <option value="/schedule">/schedule</option>
                  <option value="/prize-guide">/prize-guide</option>
                  <option value="/works">/works</option>
                  {defaultWorkCategoryBlocks.map((b) => (
                    <option key={b.slug} value={`/works/${b.slug}`}>
                      /works/{b.slug} ({b.label})
                    </option>
                  ))}
                  <option value="/dice">/dice</option>
                  <option value="/dice/members">/dice/members</option>
                  <option value="/dice/about">/dice/about</option>
                  <option value="/dice/information">/dice/information</option>
                  <option value="/gallery">/gallery</option>
                  <option value="/roadmap">/roadmap</option>
                  <option value="/extension">/extension</option>
                  <option value="/about">/about</option>
                  <option value="/contact">/contact</option>
                </select>
                <button
                  type="submit"
                  disabled={!newSpot.title.trim()}
                  className="h-9 px-3 rounded-xl bg-[#6D4AFF] hover:bg-[#5734E6] disabled:opacity-50 text-white text-xs font-medium shrink-0 cursor-pointer"
                >
                  เพิ่มรายการ
                </button>
              </div>
            </div>
          </form>
        )}

        <Reorder.Group axis="y" values={spotlights} onReorder={setSpotlights} className="space-y-2.5">
          {spotlights.map((sp) => (
            <DraggableRow key={sp.id} item={sp}>
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="w-16 h-11 rounded-lg overflow-hidden bg-[#171326] shrink-0">
                    {sp.thumbnail && <SmartMedia src={sp.thumbnail} alt={sp.title} className="w-full h-full object-cover" />}
                  </div>
                  <div className="flex-1 min-w-[180px] grid grid-cols-1 sm:grid-cols-4 gap-2">
                    <input
                      className={inputCls}
                      value={sp.category}
                      onChange={(e) =>
                        setSpotlights((prev) =>
                          prev.map((x) =>
                            x.id === sp.id ? { ...x, category: e.target.value } : x
                          )
                        )
                      }
                    />
                    <input
                      className={inputCls}
                      value={sp.date}
                      onChange={(e) =>
                        setSpotlights((prev) =>
                          prev.map((x) => (x.id === sp.id ? { ...x, date: e.target.value } : x))
                        )
                      }
                    />
                    <input
                      className={inputCls}
                      value={sp.title}
                      onChange={(e) =>
                        setSpotlights((prev) =>
                          prev.map((x) => (x.id === sp.id ? { ...x, title: e.target.value } : x))
                        )
                      }
                    />
                    <div className="flex items-center gap-1.5">
                      <input
                        className={inputCls}
                        value={sp.targetSection}
                        onChange={(e) =>
                          setSpotlights((prev) =>
                            prev.map((x) =>
                              x.id === sp.id ? { ...x, targetSection: e.target.value } : x
                            )
                          )
                        }
                      />
                      <button
                        type="button"
                        onClick={() => requestDelete(sp)}
                        className="h-9 px-2.5 rounded-lg border border-red-200 dark:border-red-900/50 text-red-600 text-xs inline-flex items-center cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
                <AdminMediaUploader
                  compact
                  value={sp.thumbnail ?? ''}
                  onChange={(url) =>
                    setSpotlights((prev) =>
                      prev.map((x) =>
                        x.id === sp.id ? { ...x, thumbnail: url || undefined } : x
                      )
                    )
                  }
                />
              </div>
            </DraggableRow>
          ))}
        </Reorder.Group>
      </div>

      <AdminSaveBar
        isDirty={isDirty}
        isSaving={isSaving}
        lastSavedAt={lastSavedAt}
        onSave={() => persistSpotlights(spotlights)}
        onDiscard={discard}
      />

      <AdminConfirmDialog
        pending={pendingConfirm}
        isSaving={isSaving}
        onCancel={() => setPendingConfirm(null)}
      />
    </div>
  );
}

/* ============================================================================
 * 15. SITE SETTINGS, LOGOS, ABOUT & CONTACT
 * ========================================================================== */
export function AdminSiteSettingsManager() {
  const {
    draft,
    setDraft,
    markSaved,
    discard,
    isDirty,
  } = useAdminDraft<{ settings: SiteSettings; translations: CmsTranslationsMap }>(() => ({
    settings: cmsStore.getSiteSettings(),
    translations: cmsStore.getCmsTranslations(),
  }));
  useAdminDirtySync(isDirty);

  const settings = draft.settings;
  const translations = draft.translations;
  const setSettings = (updater: SiteSettings | ((prev: SiteSettings) => SiteSettings)) => {
    setDraft((prev) => ({
      ...prev,
      settings: typeof updater === 'function' ? updater(prev.settings) : updater,
    }));
  };

  const [editLang, setEditLang] = useState<Language>('th');
  const [isTranslating, setIsTranslating] = useState(false);
  const [translateProgress, setTranslateProgress] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);

  const siteSourceTexts = [
    settings.tagline,
    settings.description,
    settings.aboutWebsite?.eyebrow ?? '',
    settings.aboutWebsite?.heading ?? '',
    settings.aboutWebsite?.lead ?? '',
    settings.aboutWebsite?.story ?? '',
    settings.contactPage?.heading ?? '',
    settings.contactPage?.subtitle ?? '',
    settings.contactPage?.note ?? '',
  ]
    .map((s) => s.trim())
    .filter(Boolean);

  const handleAutoTranslateSite = async () => {
    if (editLang === 'th') return;
    const missing = siteSourceTexts.filter(
      (src) => !getCustomTranslationValue(translations, editLang, src).trim()
    );
    if (missing.length === 0) return;
    setIsTranslating(true);
    try {
      const translatedMap = await requestAutoTranslateBatch(editLang, missing);
      if (Object.keys(translatedMap).length === 0) return;
      setDraft((prev) => {
        let nextMap = prev.translations;
        for (const [src, val] of Object.entries(translatedMap)) {
          nextMap = setCustomTranslationEntry(nextMap, editLang, src, val);
        }
        return { ...prev, translations: nextMap };
      });
    } finally {
      setIsTranslating(false);
    }
  };

  const handleAutoTranslateAllSite = async () => {
    if (siteSourceTexts.length === 0) return;
    setIsTranslating(true);
    try {
      for (let i = 0; i < TARGET_LANGUAGE_OPTIONS.length; i += 1) {
        const opt = TARGET_LANGUAGE_OPTIONS[i];
        setTranslateProgress(`แปล ${opt.shortLabel} (${i + 1}/${TARGET_LANGUAGE_OPTIONS.length})...`);
        const translatedMap = await autoTranslateMissingForLang(translations, opt.code, siteSourceTexts);
        if (Object.keys(translatedMap).length === 0) continue;
        setDraft((prev) => {
          let nextMap = prev.translations;
          for (const [src, val] of Object.entries(translatedMap)) {
            if (!getCustomTranslationValue(nextMap, opt.code, src).trim()) {
              nextMap = setCustomTranslationEntry(nextMap, opt.code, src, val);
            }
          }
          return { ...prev, translations: nextMap };
        });
      }
    } finally {
      setIsTranslating(false);
      setTranslateProgress('');
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const savedSettings = cmsStore.saveSiteSettings({
        ...settings,
        copyright: LOCKED_COPYRIGHT,
      });
      const savedTranslations = cmsStore.saveCmsTranslations(translations);
      await cmsStore.flushServerSync();
      markSaved({ settings: savedSettings, translations: savedTranslations });
      setLastSavedAt(Date.now());
    } finally {
      setIsSaving(false);
    }
  };

  const updateAbout = (patch: Partial<NonNullable<SiteSettings['aboutWebsite']>>) => {
    setSettings((prev) => ({
      ...prev,
      aboutWebsite: {
        ...prev.aboutWebsite!,
        ...patch,
      },
    }));
  };

  const updateContact = (patch: Partial<NonNullable<SiteSettings['contactPage']>>) => {
    setSettings((prev) => ({
      ...prev,
      contactPage: {
        ...prev.contactPage!,
        ...patch,
      },
    }));
  };

  const setTranslatedField = (sourceText: string, value: string) => {
    if (editLang === 'th') return;
    setDraft((prev) => ({
      ...prev,
      translations: setCustomTranslationEntry(prev.translations, editLang, sourceText, value),
    }));
  };

  const updateMaintenance = (
    patch: Partial<NonNullable<SiteSettings['maintenanceMode']>>
  ) => {
    setSettings((prev) => ({
      ...prev,
      maintenanceMode: {
        enabled: prev.maintenanceMode?.enabled ?? false,
        title: prev.maintenanceMode?.title ?? 'ขณะนี้เว็บไซต์ปิดปรับปรุงชั่วคราว',
        message:
          prev.maintenanceMode?.message ??
          'สวัสดีพี่ไพรซ์ทุกคนค้าบ น้องเว็บไพรซ์กำลังช่วยดูแลและอัปเดตข้อมูลบนเว็บไซต์ให้ลื่นไหลและน่าใช้งานยิ่งขึ้น อดใจรออีกนิดนึงน้าค้าบ เสร็จแล้วจะรีบกลับมาให้พี่ ๆ ได้ดูข่าวสาร ตารางงาน และแบ่งปันรูปภาพน้องไดซ์กันต่อเลยค้าบ!',
        completionTimeText:
          prev.maintenanceMode?.completionTimeText ??
          'โดยจะแล้วเสร็จในเวลา 20:00 น. (ตามเวลาประเทศไทย)',
        targetHourBkk: prev.maintenanceMode?.targetHourBkk ?? 20,
        targetMinuteBkk: prev.maintenanceMode?.targetMinuteBkk ?? 0,
        ...patch,
      },
    }));
  };

  return (
    <div className="space-y-6">
      <AdminMultiLangBar
        activeLang={editLang}
        onChangeLang={setEditLang}
        translations={translations}
        sourceTexts={siteSourceTexts}
        onAutoTranslate={handleAutoTranslateSite}
        onAutoTranslateAll={handleAutoTranslateAllSite}
        isTranslating={isTranslating}
        translateProgress={translateProgress}
      />

      <div className="rounded-2xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <ManagerHeader
            title="โหมดปิดปรับปรุงเว็บไซต์ชั่วคราว (Maintenance Mode)"
            subtitle="เปิดใช้งานเพื่อแสดงหน้าแจ้งปิดปรับปรุงให้ผู้เยี่ยมชมทั่วไป โดยแอดมินที่เข้าสู่ระบบยังสามารถกดเข้าดูเว็บไซต์ก่อนได้"
          />
          <button
            type="button"
            onClick={() =>
              updateMaintenance({ enabled: !(settings.maintenanceMode?.enabled ?? false) })
            }
            className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              settings.maintenanceMode?.enabled
                ? 'bg-[#6D4AFF] text-white hover:bg-[#5734E6]'
                : 'bg-[#F4F3F7] dark:bg-[#1E1A2D] text-[#5E5B6B] dark:text-[#A19DB2] border border-[#E6E3EF] dark:border-[#282438]'
            }`}
          >
            {settings.maintenanceMode?.enabled ? 'กำลังปิดปรับปรุง (เปิดใช้งานอยู่)' : 'เว็บไซต์เปิดปกติ (ปิดโหมดปรับปรุง)'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>หัวข้อแจ้งเตือน</label>
            <input
              className={inputCls}
              value={settings.maintenanceMode?.title ?? 'ขณะนี้เว็บไซต์ปิดปรับปรุงชั่วคราว'}
              onChange={(e) => updateMaintenance({ title: e.target.value })}
            />
          </div>
          <div>
            <label className={labelCls}>ข้อความกำหนดแล้วเสร็จ</label>
            <input
              className={inputCls}
              value={
                settings.maintenanceMode?.completionTimeText ??
                'โดยจะแล้วเสร็จในเวลา 20:00 น. (ตามเวลาประเทศไทย)'
              }
              onChange={(e) => updateMaintenance({ completionTimeText: e.target.value })}
            />
          </div>
          <div className="md:col-span-2">
            <label className={labelCls}>คำอธิบายเพิ่มเติม</label>
            <textarea
              rows={2}
              className={textareaCls}
              value={settings.maintenanceMode?.message ?? ''}
              onChange={(e) => updateMaintenance({ message: e.target.value })}
            />
          </div>
          <div>
            <label className={labelCls}>ชั่วโมงที่แล้วเสร็จ (เวลาไทย 0-23)</label>
            <input
              type="number"
              min={0}
              max={23}
              className={inputCls}
              value={settings.maintenanceMode?.targetHourBkk ?? 20}
              onChange={(e) =>
                updateMaintenance({
                  targetHourBkk: Math.min(23, Math.max(0, Number(e.target.value) || 0)),
                })
              }
            />
          </div>
          <div>
            <label className={labelCls}>นาทีที่แล้วเสร็จ (0-59)</label>
            <input
              type="number"
              min={0}
              max={59}
              className={inputCls}
              value={settings.maintenanceMode?.targetMinuteBkk ?? 0}
              onChange={(e) =>
                updateMaintenance({
                  targetMinuteBkk: Math.min(59, Math.max(0, Number(e.target.value) || 0)),
                })
              }
            />
          </div>
        </div>
      </div>

      <div className="rounded-2xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-5 sm:p-6 space-y-4">
        <ManagerHeader
          title="ข้อมูลเว็บไซต์ โลโก้ และส่วนท้าย (Footer)"
          subtitle="เปลี่ยนโลโก้เว็บไซต์/วงศิลปิน ชื่อเว็บไซต์ แท็กไลน์ คำแปล 8 ภาษา แล้วกดเซฟยืนยันบันทึกลงเว็บไซต์"
        />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <AdminMediaUploader
            label="โลโก้เว็บไซต์ (Website Logo)"
            value={settings.websiteLogo}
            onChange={(url) => setSettings((prev) => ({ ...prev, websiteLogo: url }))}
          />
          <AdminMediaUploader
            label="โลโก้วงศิลปิน (Artist Logo)"
            value={settings.artistLogo}
            onChange={(url) => setSettings((prev) => ({ ...prev, artistLogo: url }))}
          />
          <div>
            <label className={labelCls}>ชื่อเว็บไซต์</label>
            <input
              className={inputCls}
              value={settings.websiteName}
              onChange={(e) => setSettings((prev) => ({ ...prev, websiteName: e.target.value }))}
            />
          </div>
          <div>
            <label className={labelCls}>แท็กไลน์ (Tagline)</label>
            {editLang === 'th' ? (
              <input
                className={inputCls}
                value={settings.tagline}
                onChange={(e) => setSettings((prev) => ({ ...prev, tagline: e.target.value }))}
              />
            ) : (
              <div className="space-y-1">
                <input
                  className={inputCls}
                  disabled={!settings.tagline.trim()}
                  value={getCustomTranslationValue(translations, editLang, settings.tagline)}
                  onChange={(e) => setTranslatedField(settings.tagline, e.target.value)}
                  placeholder={`คำแปล (${getLanguageOption(editLang).shortLabel}) ของ Tagline`}
                />
                {settings.tagline.trim() && (
                  <p className="text-[10px] text-[#8B869E] dark:text-[#8E88A6] truncate" data-no-translate>
                    ต้นฉบับ: {settings.tagline}
                  </p>
                )}
              </div>
            )}
          </div>
          <div className="md:col-span-2">
            <label className={labelCls}>คำอธิบายเว็บไซต์ (Footer Description)</label>
            {editLang === 'th' ? (
              <textarea
                rows={2}
                className={textareaCls}
                value={settings.description}
                onChange={(e) => setSettings((prev) => ({ ...prev, description: e.target.value }))}
              />
            ) : (
              <div className="space-y-1">
                <textarea
                  rows={2}
                  className={textareaCls}
                  disabled={!settings.description.trim()}
                  value={getCustomTranslationValue(translations, editLang, settings.description)}
                  onChange={(e) => setTranslatedField(settings.description, e.target.value)}
                  placeholder={`คำแปล (${getLanguageOption(editLang).shortLabel}) ของคำอธิบายเว็บไซต์`}
                />
                {settings.description.trim() && (
                  <p className="text-[10px] text-[#8B869E] dark:text-[#8E88A6]" data-no-translate>
                    ต้นฉบับ: {settings.description}
                  </p>
                )}
              </div>
            )}
          </div>
          <div>
            <label className={labelCls}>อีเมลติดต่อหลัก</label>
            <input
              className={inputCls}
              value={settings.contactEmail}
              onChange={(e) => setSettings((prev) => ({ ...prev, contactEmail: e.target.value }))}
            />
          </div>
          <div>
            <label className={labelCls}>
              <span className="inline-flex items-center gap-1">
                <Lock className="w-3 h-3 text-[#6D4AFF]" />
                <span>ข้อความลิขสิทธิ์ (ล็อกสำหรับ prizefordice.com)</span>
              </span>
            </label>
            <input
              className={`${inputCls} bg-[#F4F3F7] dark:bg-[#191625] text-[#777584] dark:text-[#9892AC] cursor-not-allowed`}
              value={LOCKED_COPYRIGHT}
              readOnly
              aria-readonly="true"
            />
            <p className="text-[10px] font-light text-[#8B869E] dark:text-[#8E88A6] mt-1">
              ข้อความ Copyright ถูกล็อกไว้สำหรับ prizefordice.com
            </p>
          </div>
        </div>
      </div>

      <div className="rounded-2xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-5 sm:p-6 space-y-5">
        <ManagerHeader
          title="ตั้งค่าหน้า About Website & Contact"
          subtitle="แก้ไขเนื้อหาแนะนำเว็บไซต์และช่องทางติดต่อที่แสดงบนหน้า /about และ /contact"
        />

        {settings.aboutWebsite && (
          <div className="space-y-3 p-4 rounded-xl bg-[#FAF9FC] dark:bg-[#110F18] border border-[#E6E3EF] dark:border-[#282438]">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-[#6D4AFF]">หน้า About Website (/about)</p>
              <a
                href="/about"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] text-[#6D4AFF] inline-flex items-center gap-1 hover:underline"
              >
                <span>เปิดดูหน้าจริง</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <div>
                <label className={labelCls}>Eyebrow</label>
                {editLang === 'th' ? (
                  <input
                    className={inputCls}
                    value={settings.aboutWebsite.eyebrow}
                    onChange={(e) => updateAbout({ eyebrow: e.target.value })}
                  />
                ) : (
                  <div className="space-y-1">
                    <input
                      className={inputCls}
                      disabled={!settings.aboutWebsite.eyebrow.trim()}
                      value={getCustomTranslationValue(translations, editLang, settings.aboutWebsite.eyebrow)}
                      onChange={(e) => setTranslatedField(settings.aboutWebsite!.eyebrow, e.target.value)}
                      placeholder={`คำแปล (${getLanguageOption(editLang).shortLabel})`}
                    />
                    {settings.aboutWebsite.eyebrow.trim() && (
                      <p className="text-[10px] text-[#8B869E] truncate" data-no-translate>
                        ต้นฉบับ: {settings.aboutWebsite.eyebrow}
                      </p>
                    )}
                  </div>
                )}
              </div>
              <div>
                <label className={labelCls}>หัวข้อหลัก</label>
                {editLang === 'th' ? (
                  <input
                    className={inputCls}
                    value={settings.aboutWebsite.heading}
                    onChange={(e) => updateAbout({ heading: e.target.value })}
                  />
                ) : (
                  <div className="space-y-1">
                    <input
                      className={inputCls}
                      disabled={!settings.aboutWebsite.heading.trim()}
                      value={getCustomTranslationValue(translations, editLang, settings.aboutWebsite.heading)}
                      onChange={(e) => setTranslatedField(settings.aboutWebsite!.heading, e.target.value)}
                      placeholder={`คำแปล (${getLanguageOption(editLang).shortLabel})`}
                    />
                    {settings.aboutWebsite.heading.trim() && (
                      <p className="text-[10px] text-[#8B869E] truncate" data-no-translate>
                        ต้นฉบับ: {settings.aboutWebsite.heading}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
            <div>
              <label className={labelCls}>ข้อความนำ (Lead)</label>
              {editLang === 'th' ? (
                <textarea
                  rows={2}
                  className={textareaCls}
                  value={settings.aboutWebsite.lead}
                  onChange={(e) => updateAbout({ lead: e.target.value })}
                />
              ) : (
                <div className="space-y-1">
                  <textarea
                    rows={2}
                    className={textareaCls}
                    disabled={!settings.aboutWebsite.lead.trim()}
                    value={getCustomTranslationValue(translations, editLang, settings.aboutWebsite.lead)}
                    onChange={(e) => setTranslatedField(settings.aboutWebsite!.lead, e.target.value)}
                    placeholder={`คำแปล (${getLanguageOption(editLang).shortLabel})`}
                  />
                  {settings.aboutWebsite.lead.trim() && (
                    <p className="text-[10px] text-[#8B869E]" data-no-translate>
                      ต้นฉบับ: {settings.aboutWebsite.lead}
                    </p>
                  )}
                </div>
              )}
            </div>
            <div>
              <label className={labelCls}>รายละเอียด</label>
              {editLang === 'th' ? (
                <textarea
                  rows={3}
                  className={textareaCls}
                  value={settings.aboutWebsite.story}
                  onChange={(e) => updateAbout({ story: e.target.value })}
                />
              ) : (
                <div className="space-y-1">
                  <textarea
                    rows={3}
                    className={textareaCls}
                    disabled={!settings.aboutWebsite.story.trim()}
                    value={getCustomTranslationValue(translations, editLang, settings.aboutWebsite.story)}
                    onChange={(e) => setTranslatedField(settings.aboutWebsite!.story, e.target.value)}
                    placeholder={`คำแปล (${getLanguageOption(editLang).shortLabel})`}
                  />
                  {settings.aboutWebsite.story.trim() && (
                    <p className="text-[10px] text-[#8B869E]" data-no-translate>
                      ต้นฉบับ: {settings.aboutWebsite.story}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {settings.contactPage && (
          <div className="space-y-3 p-4 rounded-xl bg-[#FAF9FC] dark:bg-[#110F18] border border-[#E6E3EF] dark:border-[#282438]">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-[#6D4AFF]">หน้า Contact (/contact)</p>
              <a
                href="/contact"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] text-[#6D4AFF] inline-flex items-center gap-1 hover:underline"
              >
                <span>เปิดดูหน้าจริง</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <div>
                <label className={labelCls}>หัวข้อหลักหน้า Contact</label>
                {editLang === 'th' ? (
                  <input
                    className={inputCls}
                    value={settings.contactPage.heading}
                    onChange={(e) => updateContact({ heading: e.target.value })}
                  />
                ) : (
                  <div className="space-y-1">
                    <input
                      className={inputCls}
                      disabled={!settings.contactPage.heading.trim()}
                      value={getCustomTranslationValue(translations, editLang, settings.contactPage.heading)}
                      onChange={(e) => setTranslatedField(settings.contactPage!.heading, e.target.value)}
                      placeholder={`คำแปล (${getLanguageOption(editLang).shortLabel})`}
                    />
                    {settings.contactPage.heading.trim() && (
                      <p className="text-[10px] text-[#8B869E] truncate" data-no-translate>
                        ต้นฉบับ: {settings.contactPage.heading}
                      </p>
                    )}
                  </div>
                )}
              </div>
              <div>
                <label className={labelCls}>คำอธิบายรอง</label>
                {editLang === 'th' ? (
                  <input
                    className={inputCls}
                    value={settings.contactPage.subtitle}
                    onChange={(e) => updateContact({ subtitle: e.target.value })}
                  />
                ) : (
                  <div className="space-y-1">
                    <input
                      className={inputCls}
                      disabled={!settings.contactPage.subtitle.trim()}
                      value={getCustomTranslationValue(translations, editLang, settings.contactPage.subtitle)}
                      onChange={(e) => setTranslatedField(settings.contactPage!.subtitle, e.target.value)}
                      placeholder={`คำแปล (${getLanguageOption(editLang).shortLabel})`}
                    />
                    {settings.contactPage.subtitle.trim() && (
                      <p className="text-[10px] text-[#8B869E] truncate" data-no-translate>
                        ต้นฉบับ: {settings.contactPage.subtitle}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
            <div>
              <label className={labelCls}>หมายเหตุ</label>
              {editLang === 'th' ? (
                <textarea
                  rows={2}
                  className={textareaCls}
                  value={settings.contactPage.note}
                  onChange={(e) => updateContact({ note: e.target.value })}
                />
              ) : (
                <div className="space-y-1">
                  <textarea
                    rows={2}
                    className={textareaCls}
                    disabled={!settings.contactPage.note.trim()}
                    value={getCustomTranslationValue(translations, editLang, settings.contactPage.note)}
                    onChange={(e) => setTranslatedField(settings.contactPage!.note, e.target.value)}
                    placeholder={`คำแปล (${getLanguageOption(editLang).shortLabel})`}
                  />
                  {settings.contactPage.note.trim() && (
                    <p className="text-[10px] text-[#8B869E]" data-no-translate>
                      ต้นฉบับ: {settings.contactPage.note}
                    </p>
                  )}
                </div>
              )}
            </div>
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

/* ============================================================================
 * 16. ALL PAGES & CUSTOM BLOCKS MANAGER (HEADINGS, SUBTITLES, CUSTOM BLOCKS)
 * ========================================================================== */
const EDITABLE_PAGE_OPTIONS: { key: EditablePageKey; label: string; route: string }[] = [
  { key: 'today-update', label: 'Today Update (หน้าหลัก)', route: '/' },
  { key: 'little-galaxy', label: 'A Little Galaxy for DICE (หน้าหลัก)', route: '/' },
  { key: 'dice-roll', label: 'Interactive Dice Stage (หน้าหลัก)', route: '/' },
  { key: 'schedule', label: 'ตารางงาน (#DICESCHEDULE)', route: '/schedule' },
  { key: 'news', label: 'ข่าวสารและประกาศ (News)', route: '/news' },
  { key: 'works', label: 'ผลงานเพลง & อัลบั้ม (Works)', route: '/works' },
  { key: 'dice', label: 'ข้อมูลวง DICE (/dice)', route: '/dice' },
  { key: 'information', label: 'ข้อมูลศิลปิน (Artist Profile)', route: '/information' },
  { key: 'gallery', label: 'คลังสื่อ (Gallery)', route: '/gallery' },
  { key: 'extension', label: 'เครื่องมือติดตาม (Extension)', route: '/extension' },
  { key: 'about', label: 'เกี่ยวกับเว็บไซต์ (About)', route: '/about' },
  { key: 'contact', label: 'ติดต่อเรา (Contact)', route: '/contact' },
  { key: 'help', label: 'ศูนย์ช่วยเหลือ (Help)', route: '/help' },
  { key: 'roadmap', label: 'DICE Roadmap', route: '/roadmap' },
  { key: 'letter-to-sonray', label: 'จดหมายถึงซันเรย์', route: '/letter-to-sonray' },
  { key: 'status', label: 'สถานะเว็บไซต์ (System Status)', route: '/status' },
  { key: 'disclaimer', label: 'ข้อจำกัดความรับผิดชอบ (Disclaimer)', route: '/disclaimer' },
];

export function AdminPageBlocksManager({
  fixedPageKey,
  initialPageKey,
}: {
  fixedPageKey?: EditablePageKey;
  initialPageKey?: EditablePageKey;
} = {}) {
  const {
    draft,
    setDraft,
    markSaved,
    discard,
    isDirty,
  } = useAdminDraft<{ settings: SiteSettings; translations: CmsTranslationsMap }>(() => ({
    settings: cmsStore.getSiteSettings(),
    translations: cmsStore.getCmsTranslations(),
  }));
  useAdminDirtySync(isDirty);

  const settings = draft.settings;
  const translations = draft.translations;
  const setSettings = (updater: SiteSettings | ((prev: SiteSettings) => SiteSettings)) => {
    setDraft((prev) => ({
      ...prev,
      settings: typeof updater === 'function' ? updater(prev.settings) : updater,
    }));
  };

  const [selectedPageState, setSelectedPage] = useState<EditablePageKey>(
    fixedPageKey || initialPageKey || 'news'
  );
  const selectedPage = fixedPageKey ?? selectedPageState;
  const [editLang, setEditLang] = useState<Language>('th');
  const [isTranslating, setIsTranslating] = useState(false);
  const [translateProgress, setTranslateProgress] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [showAddBlock, setShowAddBlock] = useState(false);

  const [blockTitle, setBlockTitle] = useState('');
  const [blockBadge, setBlockBadge] = useState('');
  const [blockBody, setBlockBody] = useState('');
  const [blockImage, setBlockImage] = useState('');
  const [blockCtaLabel, setBlockCtaLabel] = useState('');
  const [blockCtaUrl, setBlockCtaUrl] = useState('');
  const [blockAccent, setBlockAccent] = useState<NonNullable<CustomPageBlock['accent']>>('purple');

  const currentOverride: PageOverrideConfig = settings.pageOverrides?.[selectedPage] ?? {};
  const pageBlocks = (settings.customBlocks ?? [])
    .filter((b) => b.pageKey === selectedPage)
    .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));

  const effectiveEyebrowSource =
    currentOverride.eyebrow?.trim() || (selectedPage === 'letter-to-sonray' ? 'LETTER TO SONRAY' : '');
  const effectiveHeadingSource =
    currentOverride.heading?.trim() || (selectedPage === 'letter-to-sonray' ? 'จดหมายถึงซันเรย์' : '');
  const effectiveSubtitleSource = currentOverride.subtitle?.trim() || '';
  const effectiveDescriptionSource = currentOverride.description?.trim() || '';

  const pageSourceTexts = Array.from(
    new Set(
      [
        effectiveEyebrowSource,
        effectiveHeadingSource,
        effectiveSubtitleSource,
        effectiveDescriptionSource,
        ...pageBlocks.flatMap((b) => [b.title, b.badge ?? '', b.body, b.ctaLabel ?? '']),
      ]
        .map((s) => s.trim())
        .filter(Boolean)
    )
  );

  const setTranslatedField = (sourceText: string, value: string) => {
    if (editLang === 'th' || !sourceText.trim()) return;
    setDraft((prev) => ({
      ...prev,
      translations: setCustomTranslationEntry(prev.translations, editLang, sourceText, value),
    }));
  };

  const handleAutoTranslatePage = async () => {
    if (editLang === 'th') return;
    const missing = pageSourceTexts.filter(
      (src) => !getCustomTranslationValue(translations, editLang, src).trim()
    );
    if (missing.length === 0) return;
    setIsTranslating(true);
    try {
      const translatedMap = await requestAutoTranslateBatch(editLang, missing);
      if (Object.keys(translatedMap).length === 0) return;
      setDraft((prev) => {
        let nextMap = prev.translations;
        for (const [src, val] of Object.entries(translatedMap)) {
          nextMap = setCustomTranslationEntry(nextMap, editLang, src, val);
        }
        return { ...prev, translations: nextMap };
      });
    } finally {
      setIsTranslating(false);
    }
  };

  const handleAutoTranslateAllPage = async () => {
    if (pageSourceTexts.length === 0) return;
    setIsTranslating(true);
    try {
      for (let i = 0; i < TARGET_LANGUAGE_OPTIONS.length; i += 1) {
        const opt = TARGET_LANGUAGE_OPTIONS[i];
        setTranslateProgress(`แปล ${opt.shortLabel} (${i + 1}/${TARGET_LANGUAGE_OPTIONS.length})...`);
        const translatedMap = await autoTranslateMissingForLang(translations, opt.code, pageSourceTexts);
        if (Object.keys(translatedMap).length === 0) continue;
        setDraft((prev) => {
          let nextMap = prev.translations;
          for (const [src, val] of Object.entries(translatedMap)) {
            if (!getCustomTranslationValue(nextMap, opt.code, src).trim()) {
              nextMap = setCustomTranslationEntry(nextMap, opt.code, src, val);
            }
          }
          return { ...prev, translations: nextMap };
        });
      }
    } finally {
      setIsTranslating(false);
      setTranslateProgress('');
    }
  };

  const updateOverride = (patch: Partial<PageOverrideConfig>) => {
    setSettings((prev) => ({
      ...prev,
      pageOverrides: {
        ...(prev.pageOverrides ?? {}),
        [selectedPage]: {
          ...(prev.pageOverrides?.[selectedPage] ?? {}),
          ...patch,
        },
      },
    }));
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const savedSettings = cmsStore.saveSiteSettings(settings);
      const savedTranslations = cmsStore.saveCmsTranslations(translations);
      await cmsStore.flushServerSync();
      markSaved({ settings: savedSettings, translations: savedTranslations });
      setLastSavedAt(Date.now());
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddBlock = (e: FormEvent) => {
    e.preventDefault();
    if (!blockTitle.trim() && !blockBody.trim()) return;
    const nextBlock: CustomPageBlock = {
      id: `pblk-${Date.now()}`,
      pageKey: selectedPage,
      title: blockTitle.trim(),
      body: blockBody.trim(),
      badge: blockBadge.trim() || undefined,
      image: blockImage.trim() || undefined,
      ctaLabel: blockCtaLabel.trim() || undefined,
      ctaUrl: blockCtaUrl.trim() || undefined,
      accent: blockAccent,
      order: pageBlocks.length + 1,
      isVisible: true,
    };
    setSettings((prev) => ({
      ...prev,
      customBlocks: [...(prev.customBlocks ?? []), nextBlock],
    }));
    setBlockTitle('');
    setBlockBadge('');
    setBlockBody('');
    setBlockImage('');
    setBlockCtaLabel('');
    setBlockCtaUrl('');
    setShowAddBlock(false);
  };

  const updateBlock = (id: string, patch: Partial<CustomPageBlock>) => {
    setSettings((prev) => ({
      ...prev,
      customBlocks: (prev.customBlocks ?? []).map((b) => (b.id === id ? { ...b, ...patch } : b)),
    }));
  };

  const deleteBlock = (id: string) => {
    setSettings((prev) => ({
      ...prev,
      customBlocks: (prev.customBlocks ?? []).filter((b) => b.id !== id),
    }));
  };

  const selectedMeta = EDITABLE_PAGE_OPTIONS.find((o) => o.key === selectedPage);
  const targetLangShort = editLang === 'th' ? 'TH' : getLanguageOption(editLang).shortLabel;

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-5 sm:p-6 space-y-4">
        <ManagerHeader
          title={
            fixedPageKey && selectedMeta
              ? `จัดการหัวข้อและบล็อกหน้า ${selectedMeta.label}`
              : 'จัดการหัวข้อ คำอธิบาย และบล็อกเนื้อหาทุกหน้าเว็บไซต์'
          }
          subtitle={
            fixedPageKey
              ? 'กำหนดหัวข้อ คำอธิบาย เพิ่ม/แก้ไข/ลบบล็อก และคีย์คำแปลได้ครบทุก 8 ภาษา'
              : 'เลือกหน้าที่ต้องการเพื่อแก้ไขหัวข้อ คำโปรย บล็อกเนื้อหา และคีย์คำแปลได้ครบทุก 8 ภาษา'
          }
          action={
            selectedMeta && (
              <a
                href={selectedMeta.route}
                target="_blank"
                rel="noopener noreferrer"
                className="h-9 px-3.5 rounded-xl border border-[#E6E3EF] dark:border-[#282438] text-xs font-medium text-[#6D4AFF] dark:text-[#B9A7FF] inline-flex items-center gap-1.5 hover:border-[#6D4AFF]"
              >
                <span>เปิดหน้า {selectedMeta.route}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )
          }
        />

        {/* Page Selector Pills (hidden when fixed to a single dedicated page) */}
        {!fixedPageKey && (
          <div className="flex flex-wrap gap-1.5">
            {EDITABLE_PAGE_OPTIONS.map((opt) => {
              const count = (settings.customBlocks ?? []).filter((b) => b.pageKey === opt.key).length;
              const active = selectedPage === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setSelectedPage(opt.key)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#6D4AFF] border-[#6D4AFF] text-white'
                      : 'bg-[#FAF9FC] dark:bg-[#110F18] border-[#E6E3EF] dark:border-[#282438] text-[#5F5B70] dark:text-[#B5B0C9] hover:border-[#6D4AFF]'
                  }`}
                >
                  {opt.label}
                  {count > 0 && <span className="ml-1.5 opacity-80">({count})</span>}
                </button>
              );
            })}
          </div>
        )}

        <AdminMultiLangBar
          activeLang={editLang}
          onChangeLang={setEditLang}
          translations={translations}
          sourceTexts={pageSourceTexts}
          onAutoTranslate={handleAutoTranslatePage}
          onAutoTranslateAll={handleAutoTranslateAllPage}
          isTranslating={isTranslating}
          translateProgress={translateProgress}
        />

        {/* Heading & Copy Override Editor */}
        <div className="rounded-xl bg-[#FAF9FC] dark:bg-[#110F18] border border-[#E6E3EF] dark:border-[#282438] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#22212A] dark:text-[#F4F3F8]">
              <LayoutList className="w-4 h-4 text-[#6D4AFF]" />
              <span>แก้ไขหัวข้อและคำอธิบายของหน้า: {selectedMeta?.label}</span>
            </div>
            <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(currentOverride.isHidden)}
                onChange={(e) => updateOverride({ isHidden: e.target.checked })}
                className="accent-[#6D4AFF]"
              />
              <span>ซ่อนส่วนนี้ชั่วคราว (หน้าแรก)</span>
            </label>
          </div>
          <p className="text-[11px] text-[#777584] dark:text-[#A19DB2]">
            {editLang === 'th'
              ? 'เว้นว่างไว้หากต้องการใช้ข้อความมาตรฐานของระบบ หรือกรอกข้อความใหม่เพื่อแทนที่หัวข้อบนเว็บไซต์ทันที'
              : `กำลังกรอกคำแปล (${targetLangShort}) สำหรับหัวข้อและคำอธิบายหน้านี้ (ช่องที่ยังไม่มีข้อความต้นฉบับให้สลับไปกรอกที่แท็บ ไทย ก่อน)`}
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Eyebrow (ข้อความย่อยเหนือหัวข้อ)</label>
              {editLang === 'th' ? (
                <input
                  className={inputCls}
                  value={currentOverride.eyebrow ?? ''}
                  onChange={(e) => updateOverride({ eyebrow: e.target.value })}
                  placeholder={selectedPage === 'letter-to-sonray' ? 'LETTER TO SONRAY' : 'เช่น PRIZE FOR DICE · SPECIAL'}
                />
              ) : (
                <div className="space-y-1">
                  <input
                    className={inputCls}
                    disabled={!effectiveEyebrowSource}
                    value={getCustomTranslationValue(translations, editLang, effectiveEyebrowSource)}
                    onChange={(e) => setTranslatedField(effectiveEyebrowSource, e.target.value)}
                    placeholder={effectiveEyebrowSource ? `คำแปล (${targetLangShort})` : 'ยังไม่มีข้อความต้นฉบับ'}
                  />
                  {effectiveEyebrowSource && (
                    <p className="text-[10px] text-[#8B869E] truncate" data-no-translate>
                      ต้นฉบับ: {effectiveEyebrowSource}
                    </p>
                  )}
                </div>
              )}
            </div>
            <div>
              <label className={labelCls}>หัวข้อหลัก (Heading)</label>
              {editLang === 'th' ? (
                <input
                  className={inputCls}
                  value={currentOverride.heading ?? ''}
                  onChange={(e) => updateOverride({ heading: e.target.value })}
                  placeholder={selectedPage === 'letter-to-sonray' ? 'จดหมายถึงซันเรย์' : 'หัวข้อหลักของหน้า'}
                />
              ) : (
                <div className="space-y-1">
                  <input
                    className={inputCls}
                    disabled={!effectiveHeadingSource}
                    value={getCustomTranslationValue(translations, editLang, effectiveHeadingSource)}
                    onChange={(e) => setTranslatedField(effectiveHeadingSource, e.target.value)}
                    placeholder={effectiveHeadingSource ? `คำแปล (${targetLangShort})` : 'ยังไม่มีข้อความต้นฉบับ'}
                  />
                  {effectiveHeadingSource && (
                    <p className="text-[10px] text-[#8B869E] truncate" data-no-translate>
                      ต้นฉบับ: {effectiveHeadingSource}
                    </p>
                  )}
                </div>
              )}
            </div>
            <div>
              <label className={labelCls}>หัวข้อรอง (Subtitle)</label>
              {editLang === 'th' ? (
                <input
                  className={inputCls}
                  value={currentOverride.subtitle ?? ''}
                  onChange={(e) => updateOverride({ subtitle: e.target.value })}
                  placeholder="ข้อความโปรยสั้น"
                />
              ) : (
                <div className="space-y-1">
                  <input
                    className={inputCls}
                    disabled={!effectiveSubtitleSource}
                    value={getCustomTranslationValue(translations, editLang, effectiveSubtitleSource)}
                    onChange={(e) => setTranslatedField(effectiveSubtitleSource, e.target.value)}
                    placeholder={effectiveSubtitleSource ? `คำแปล (${targetLangShort})` : 'ยังไม่มีข้อความต้นฉบับ'}
                  />
                  {effectiveSubtitleSource && (
                    <p className="text-[10px] text-[#8B869E] truncate" data-no-translate>
                      ต้นฉบับ: {effectiveSubtitleSource}
                    </p>
                  )}
                </div>
              )}
            </div>
            <div>
              <label className={labelCls}>คำอธิบายเพิ่มเติม (Description)</label>
              {editLang === 'th' ? (
                <input
                  className={inputCls}
                  value={currentOverride.description ?? ''}
                  onChange={(e) => updateOverride({ description: e.target.value })}
                  placeholder="รายละเอียดแนะนำหน้า"
                />
              ) : (
                <div className="space-y-1">
                  <input
                    className={inputCls}
                    disabled={!effectiveDescriptionSource}
                    value={getCustomTranslationValue(translations, editLang, effectiveDescriptionSource)}
                    onChange={(e) => setTranslatedField(effectiveDescriptionSource, e.target.value)}
                    placeholder={effectiveDescriptionSource ? `คำแปล (${targetLangShort})` : 'ยังไม่มีข้อความต้นฉบับ'}
                  />
                  {effectiveDescriptionSource && (
                    <p className="text-[10px] text-[#8B869E] truncate" data-no-translate>
                      ต้นฉบับ: {effectiveDescriptionSource}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Custom Blocks on Selected Page */}
      <div className="rounded-2xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-5 sm:p-6 space-y-4">
        <ManagerHeader
          title={`บล็อกเนื้อหาพิเศษในหน้า ${selectedMeta?.label} (${pageBlocks.length})`}
          subtitle="เพิ่มการ์ดประกาศ ภาพประกอบ แบนเนอร์ หรือปุ่มลิงก์เพิ่มเติมบนหน้านี้"
          action={
            <AddToggleButton
              open={showAddBlock}
              onToggle={() => setShowAddBlock((v) => !v)}
              label="เพิ่มบล็อกใหม่"
            />
          }
        />

        {showAddBlock && (
          <form
            onSubmit={handleAddBlock}
            className="p-4 rounded-xl bg-[#FAF9FC] dark:bg-[#110F18] border border-[#E6E3EF] dark:border-[#282438] space-y-3"
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="md:col-span-2">
                <label className={labelCls}>หัวข้อบล็อก</label>
                <input
                  className={inputCls}
                  value={blockTitle}
                  onChange={(e) => setBlockTitle(e.target.value)}
                  placeholder="เช่น ประกาศกิจกรรมพิเศษหรือข้อมูลสำคัญ"
                />
              </div>
              <div>
                <label className={labelCls}>ป้ายกำกับ / สีเน้น</label>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    className={inputCls}
                    value={blockBadge}
                    onChange={(e) => setBlockBadge(e.target.value)}
                    placeholder="NOTICE"
                  />
                  <select
                    className={inputCls}
                    value={blockAccent}
                    onChange={(e) => setBlockAccent(e.target.value as NonNullable<CustomPageBlock['accent']>)}
                  >
                    <option value="purple">Purple</option>
                    <option value="blue">Blue</option>
                    <option value="rose">Rose</option>
                    <option value="emerald">Emerald</option>
                    <option value="amber">Amber</option>
                  </select>
                </div>
              </div>
            </div>
            <div>
              <label className={labelCls}>เนื้อหาข้อความ</label>
              <textarea
                rows={3}
                className={textareaCls}
                value={blockBody}
                onChange={(e) => setBlockBody(e.target.value)}
                placeholder="รายละเอียดข้อความที่จะแสดงในการ์ด..."
              />
            </div>
            <AdminMediaUploader
              label="รูปภาพหรือวิดีโอประกอบบล็อก (ถ้ามี)"
              compact
              value={blockImage}
              onChange={setBlockImage}
            />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>ข้อความปุ่ม CTA (ถ้ามี)</label>
                <input
                  className={inputCls}
                  value={blockCtaLabel}
                  onChange={(e) => setBlockCtaLabel(e.target.value)}
                  placeholder="เช่น อ่านรายละเอียด / เปิดลิงก์"
                />
              </div>
              <div>
                <label className={labelCls}>URL ปลายทางปุ่ม CTA</label>
                <input
                  className={inputCls}
                  value={blockCtaUrl}
                  onChange={(e) => setBlockCtaUrl(e.target.value)}
                  placeholder="/news หรือ https://..."
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddBlock(false)}
                className="h-9 px-4 rounded-xl border border-[#E6E3EF] dark:border-[#282438] text-xs cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                className="h-9 px-5 rounded-xl bg-[#6D4AFF] hover:bg-[#5734E6] text-white text-xs font-medium cursor-pointer"
              >
                เพิ่มบล็อกลงรายการ
              </button>
            </div>
          </form>
        )}

        {pageBlocks.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#DFD6FF] dark:border-[#342A5B] p-6 text-center text-xs text-[#777584] dark:text-[#A19DB2]">
            ยังไม่มีบล็อกเนื้อหาพิเศษในหน้านี้ — กด “เพิ่มบล็อกใหม่” เพื่อเพิ่มเนื้อหาได้ทันที
          </div>
        ) : (
          <div className="space-y-3">
            {pageBlocks.map((block) => (
              <div
                key={block.id}
                className="rounded-xl border border-[#E6E3EF] dark:border-[#282438] bg-[#FAF9FC] dark:bg-[#110F18] p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#6D4AFF]" />
                    <span className="text-xs font-semibold">{block.title || '(ไม่มีหัวข้อ)'}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateBlock(block.id, { isVisible: !block.isVisible })}
                      className={`h-8 px-2.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer ${
                        block.isVisible
                          ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                          : 'border-[#E6E3EF] dark:border-[#282438] text-[#777584]'
                      }`}
                    >
                      {block.isVisible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      <span>{block.isVisible ? 'แสดง' : 'ซ่อน'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteBlock(block.id)}
                      className="h-8 px-2.5 rounded-lg border border-red-200 dark:border-red-900/50 text-red-600 text-xs inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>ลบ</span>
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  <div className="md:col-span-2">
                    <label className={labelCls}>หัวข้อ</label>
                    {editLang === 'th' ? (
                      <input
                        className={inputCls}
                        value={block.title}
                        onChange={(e) => updateBlock(block.id, { title: e.target.value })}
                      />
                    ) : (
                      <div className="space-y-1">
                        <input
                          className={inputCls}
                          disabled={!block.title.trim()}
                          value={getCustomTranslationValue(translations, editLang, block.title)}
                          onChange={(e) => setTranslatedField(block.title, e.target.value)}
                          placeholder={block.title.trim() ? `คำแปล (${targetLangShort})` : 'ยังไม่มีหัวข้อต้นฉบับ'}
                        />
                        {block.title.trim() && (
                          <p className="text-[10px] text-[#8B869E] truncate" data-no-translate>
                            ต้นฉบับ: {block.title}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                  <div>
                    <label className={labelCls}>ป้ายกำกับ</label>
                    {editLang === 'th' ? (
                      <input
                        className={inputCls}
                        value={block.badge ?? ''}
                        onChange={(e) => updateBlock(block.id, { badge: e.target.value || undefined })}
                      />
                    ) : (
                      <div className="space-y-1">
                        <input
                          className={inputCls}
                          disabled={!block.badge?.trim()}
                          value={getCustomTranslationValue(translations, editLang, block.badge ?? '')}
                          onChange={(e) => setTranslatedField(block.badge ?? '', e.target.value)}
                          placeholder={block.badge?.trim() ? `คำแปล (${targetLangShort})` : 'ไม่มีป้ายกำกับ'}
                        />
                        {block.badge?.trim() && (
                          <p className="text-[10px] text-[#8B869E] truncate" data-no-translate>
                            ต้นฉบับ: {block.badge}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
                <div>
                  <label className={labelCls}>ข้อความ</label>
                  {editLang === 'th' ? (
                    <textarea
                      rows={2}
                      className={textareaCls}
                      value={block.body}
                      onChange={(e) => updateBlock(block.id, { body: e.target.value })}
                    />
                  ) : (
                    <div className="space-y-1">
                      <textarea
                        rows={2}
                        className={textareaCls}
                        disabled={!block.body.trim()}
                        value={getCustomTranslationValue(translations, editLang, block.body)}
                        onChange={(e) => setTranslatedField(block.body, e.target.value)}
                        placeholder={block.body.trim() ? `คำแปล (${targetLangShort})` : 'ยังไม่มีข้อความต้นฉบับ'}
                      />
                      {block.body.trim() && (
                        <p className="text-[10px] text-[#8B869E]" data-no-translate>
                          ต้นฉบับ: {block.body}
                        </p>
                      )}
                    </div>
                  )}
                </div>
                <AdminMediaUploader
                  compact
                  value={block.image ?? ''}
                  onChange={(url) => updateBlock(block.id, { image: url || undefined })}
                />
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  <div>
                    <label className={labelCls}>ปุ่ม CTA</label>
                    {editLang === 'th' ? (
                      <input
                        className={inputCls}
                        value={block.ctaLabel ?? ''}
                        onChange={(e) => updateBlock(block.id, { ctaLabel: e.target.value || undefined })}
                      />
                    ) : (
                      <div className="space-y-1">
                        <input
                          className={inputCls}
                          disabled={!block.ctaLabel?.trim()}
                          value={getCustomTranslationValue(translations, editLang, block.ctaLabel ?? '')}
                          onChange={(e) => setTranslatedField(block.ctaLabel ?? '', e.target.value)}
                          placeholder={block.ctaLabel?.trim() ? `คำแปล (${targetLangShort})` : 'ไม่มีปุ่ม CTA'}
                        />
                        {block.ctaLabel?.trim() && (
                          <p className="text-[10px] text-[#8B869E] truncate" data-no-translate>
                            ต้นฉบับ: {block.ctaLabel}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                  <div>
                    <label className={labelCls}>ลิงก์ปลายทาง</label>
                    <input
                      className={inputCls}
                      value={block.ctaUrl ?? ''}
                      onChange={(e) => updateBlock(block.id, { ctaUrl: e.target.value || undefined })}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>ลำดับ & สีเน้น</label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        type="number"
                        className={inputCls}
                        value={block.order}
                        onChange={(e) => updateBlock(block.id, { order: Number(e.target.value) || 1 })}
                      />
                      <select
                        className={inputCls}
                        value={block.accent || 'purple'}
                        onChange={(e) =>
                          updateBlock(block.id, {
                            accent: e.target.value as NonNullable<CustomPageBlock['accent']>,
                          })
                        }
                      >
                        <option value="purple">Purple</option>
                        <option value="blue">Blue</option>
                        <option value="rose">Rose</option>
                        <option value="emerald">Emerald</option>
                        <option value="amber">Amber</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>
            ))}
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

/* ============================================================================
 * 17. FAN FAQ & HELP MANAGER (/help)
 * ========================================================================== */
const FAQ_CATEGORY_OPTIONS: { value: FaqCategory; label: string }[] = [
  { value: 'general', label: 'ทั่วไป (General)' },
  { value: 'account', label: 'บัญชีผู้ใช้ (Account)' },
  { value: 'guide', label: 'คู่มือ & ติดตั้งแอป (Guide / PWA)' },
  { value: 'gallery', label: 'คลังภาพ (Gallery)' },
  { value: 'schedule', label: 'ตารางงาน (Schedule)' },
  { value: 'tools', label: 'เครื่องมือ (Extensions)' },
];

export function AdminFaqsManager() {
  const { draft, setDraft, markSaved, discard, isDirty } = useAdminDraft<FaqItem[]>(() =>
    cmsStore.getFaqs()
  );
  useAdminDirtySync(isDirty);

  const [isSaving, setIsSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmAction | null>(null);

  const [category, setCategory] = useState<FaqCategory>('general');
  const [question, setQuestion] = useState('');
  const [questionEn, setQuestionEn] = useState('');
  const [answer, setAnswer] = useState('');
  const [answerEn, setAnswerEn] = useState('');

  const persistFaqs = async (nextItems: FaqItem[]) => {
    setIsSaving(true);
    try {
      const normalized = nextItems.map((item, idx) => ({ ...item, order: idx + 1 }));
      const saved = cmsStore.saveFaqs(normalized);
      await cmsStore.flushServerSync();
      markSaved(saved);
      setLastSavedAt(Date.now());
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddFaq = (e: FormEvent) => {
    e.preventDefault();
    if (!question.trim() || !answer.trim()) return;
    const nextItem: FaqItem = {
      id: `faq-${Date.now()}`,
      category,
      question: question.trim(),
      questionEn: questionEn.trim() || undefined,
      answer: answer.trim(),
      answerEn: answerEn.trim() || undefined,
      order: draft.length + 1,
      isVisible: true,
    };
    setDraft((prev) => [...prev, nextItem]);
    setQuestion('');
    setQuestionEn('');
    setAnswer('');
    setAnswerEn('');
    setShowAdd(false);
  };

  const updateFaq = (id: string, patch: Partial<FaqItem>) => {
    setDraft((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const requestDeleteFaq = (item: FaqItem) => {
    const nextList = draft.filter((f) => f.id !== item.id);
    setPendingConfirm({
      mode: 'delete',
      itemLabel: `คำถาม "${item.question.slice(0, 48)}"`,
      applyDraft: () => setDraft(nextList),
      saveNow: () => persistFaqs(nextList),
    });
  };

  const requestResetDefaults = () => {
    const resetList = defaultFaqs.map((f, idx) => ({ ...f, order: idx + 1 }));
    setPendingConfirm({
      mode: 'add',
      itemLabel: 'รีเซ็ตคำถามที่พบบ่อยกลับเป็นค่าเริ่มต้นทั้งหมด',
      applyDraft: () => setDraft(resetList),
      saveNow: () => persistFaqs(resetList),
    });
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white dark:bg-[#15131E] border border-[#E6E3EF] dark:border-[#282438] p-5 sm:p-6 space-y-4">
        <ManagerHeader
          title={`คำถามที่พบบ่อย (FAQ · ${draft.length} ข้อ)`}
          subtitle="คำถาม-คำตอบที่แสดงบนหน้า /help และระบบค้นหา — ลากเพื่อจัดลำดับได้ทันที"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={requestResetDefaults}
                className="h-9 px-3 rounded-xl border border-[#E6E3EF] dark:border-[#282438] text-xs font-medium text-[#6F6B7E] dark:text-[#A19DB2] inline-flex items-center gap-1.5 hover:border-[#6D4AFF] hover:text-[#6D4AFF] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>คืนค่าเริ่มต้น</span>
              </button>
              <AddToggleButton
                open={showAdd}
                onToggle={() => setShowAdd((v) => !v)}
                label="เพิ่มคำถามใหม่"
              />
            </div>
          }
        />

        {showAdd && (
          <form
            onSubmit={handleAddFaq}
            className="p-4 rounded-xl bg-[#FAF9FC] dark:bg-[#110F18] border border-[#E6E3EF] dark:border-[#282438] space-y-3"
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className={labelCls}>หมวดหมู่</label>
                <select
                  className={inputCls}
                  value={category}
                  onChange={(e) => setCategory(e.target.value as FaqCategory)}
                >
                  {FAQ_CATEGORY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className={labelCls}>คำถาม (ภาษาไทย)</label>
                <input
                  required
                  className={inputCls}
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="เช่น วิธีค้นหาดาวของตัวเองใน A Little Galaxy"
                />
              </div>
            </div>
            <div>
              <label className={labelCls}>Question (English — optional)</label>
              <input
                className={inputCls}
                value={questionEn}
                onChange={(e) => setQuestionEn(e.target.value)}
                placeholder="English version of the question"
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>คำตอบ (ภาษาไทย)</label>
                <textarea
                  required
                  rows={3}
                  className={textareaCls}
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  placeholder="อธิบายขั้นตอนหรือข้อมูลที่ชัดเจน..."
                />
              </div>
              <div>
                <label className={labelCls}>Answer (English — optional)</label>
                <textarea
                  rows={3}
                  className={textareaCls}
                  value={answerEn}
                  onChange={(e) => setAnswerEn(e.target.value)}
                  placeholder="English answer..."
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="h-9 px-4 rounded-xl border border-[#E6E3EF] dark:border-[#282438] text-xs cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                className="h-9 px-5 rounded-xl bg-[#6D4AFF] hover:bg-[#5734E6] text-white text-xs font-medium cursor-pointer"
              >
                เพิ่มคำถามลงรายการ
              </button>
            </div>
          </form>
        )}

        {draft.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#DFD6FF] dark:border-[#342A5B] p-6 text-center text-xs text-[#777584] dark:text-[#A19DB2]">
            ยังไม่มีคำถาม FAQ — กด “เพิ่มคำถามใหม่” หรือ “คืนค่าเริ่มต้น”
          </div>
        ) : (
          <Reorder.Group
            axis="y"
            values={draft}
            onReorder={(next) => setDraft(next.map((item, idx) => ({ ...item, order: idx + 1 })))}
            className="space-y-3"
          >
            {draft.map((item) => (
              <DraggableRow key={item.id} item={item}>
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <HelpCircle className="w-4 h-4 text-[#6D4AFF] shrink-0" />
                      <span className="text-xs font-semibold truncate">{item.question}</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => updateFaq(item.id, { isVisible: item.isVisible === false })}
                        className={`h-8 px-2.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer ${
                          item.isVisible !== false
                            ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                            : 'border-[#E6E3EF] dark:border-[#282438] text-[#777584]'
                        }`}
                      >
                        {item.isVisible !== false ? (
                          <Eye className="w-3.5 h-3.5" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5" />
                        )}
                        <span>{item.isVisible !== false ? 'แสดง' : 'ซ่อน'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => requestDeleteFaq(item)}
                        className="h-8 px-2.5 rounded-lg border border-red-200 dark:border-red-900/50 text-red-600 text-xs inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>ลบ</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                    <div>
                      <label className={labelCls}>หมวดหมู่</label>
                      <select
                        className={inputCls}
                        value={item.category}
                        onChange={(e) =>
                          updateFaq(item.id, { category: e.target.value as FaqCategory })
                        }
                      >
                        {FAQ_CATEGORY_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="md:col-span-2">
                      <label className={labelCls}>คำถาม (TH)</label>
                      <input
                        className={inputCls}
                        value={item.question}
                        onChange={(e) => updateFaq(item.id, { question: e.target.value })}
                      />
                    </div>
                  </div>

                  <div>
                    <label className={labelCls}>Question (EN)</label>
                    <input
                      className={inputCls}
                      value={item.questionEn ?? ''}
                      onChange={(e) =>
                        updateFaq(item.id, { questionEn: e.target.value || undefined })
                      }
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    <div>
                      <label className={labelCls}>คำตอบ (TH)</label>
                      <textarea
                        rows={3}
                        className={textareaCls}
                        value={item.answer}
                        onChange={(e) => updateFaq(item.id, { answer: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Answer (EN)</label>
                      <textarea
                        rows={3}
                        className={textareaCls}
                        value={item.answerEn ?? ''}
                        onChange={(e) =>
                          updateFaq(item.id, { answerEn: e.target.value || undefined })
                        }
                      />
                    </div>
                  </div>
                </div>
              </DraggableRow>
            ))}
          </Reorder.Group>
        )}
      </div>

      <AdminConfirmDialog
        pending={pendingConfirm}
        isSaving={isSaving}
        onCancel={() => setPendingConfirm(null)}
      />

      <AdminSaveBar
        isDirty={isDirty}
        isSaving={isSaving}
        lastSavedAt={lastSavedAt}
        onSave={() => void persistFaqs(draft)}
        onDiscard={discard}
      />
    </div>
  );
}

