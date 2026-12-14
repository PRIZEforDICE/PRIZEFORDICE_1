import {
  Check,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  HelpCircle,
  Plus,
  RotateCcw,
  Search,
  Subtitles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ChangeEvent, FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import {
  extractYouTubeVideoId,
  FANSUB_CATEGORIES,
  FANSUB_SUB_LABEL,
  formatFansubDate,
  getYouTubeThumbnailUrl,
} from '../../data/fansubDefaults';
import {
  createFansubVideo,
  deleteFansubVideo,
  fetchAdminFansubVideos,
  resetFansubDefaults,
  updateFansubVideo,
} from '../../services/fansubApi';
import type { FansubCategory, FansubSubLang, FansubVideo, FansubVideoPayload } from '../../types/fansub';
import { resolveOptimizedImageUrl } from '../../utils/assetUrl';
import {
  buildSampleSrtTemplate,
  parseSubtitles,
  sanitizeSubtitleRawText,
} from '../../utils/subtitleParser';

function createEmptyFormState(): FansubVideoPayload {
  return {
    title: '',
    description: '',
    youtubeUrl: '',
    thumbnailUrl: '',
    publishedDate: new Date().toISOString().slice(0, 10),
    category: 'VARIETY',
    subtitles: ['TH', 'EN'],
    subtitleTracks: { th: '', en: '' },
    translatorNote: '',
    duration: '',
    isPublished: true,
  };
}

export function AdminFansubManager() {
  const { accessToken } = useAdminAuth();
  const [videos, setVideos] = useState<FansubVideo[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | FansubCategory>('ALL');

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formState, setFormState] = useState<FansubVideoPayload>(createEmptyFormState);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isResetting, setIsResetting] = useState(false);

  const loadVideos = useCallback(async () => {
    if (!accessToken) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const list = await fetchAdminFansubVideos(accessToken);
      setVideos(list);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูล FANSUB ได้');
    } finally {
      setIsLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void loadVideos();
  }, [loadVideos]);

  const parsedYoutubeId = useMemo(
    () => extractYouTubeVideoId(formState.youtubeUrl),
    [formState.youtubeUrl]
  );

  const suggestedThumbnailUrl = useMemo(
    () => (parsedYoutubeId ? getYouTubeThumbnailUrl(parsedYoutubeId, 'hqdefault') : ''),
    [parsedYoutubeId]
  );

  const previewThumbnailUrl = useMemo(() => {
    const custom = (formState.thumbnailUrl || '').trim();
    if (custom) return resolveOptimizedImageUrl(custom, 800);
    return suggestedThumbnailUrl;
  }, [formState.thumbnailUrl, suggestedThumbnailUrl]);

  const filteredVideos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return videos.filter((v) => {
      if (categoryFilter !== 'ALL' && v.category !== categoryFilter) return false;
      if (q) {
        const hay = `${v.title} ${v.description} ${v.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [videos, searchQuery, categoryFilter]);

  const [isGuideOpen, setIsGuideOpen] = useState(true);
  const [activeTrackTab, setActiveTrackTab] = useState<'th' | 'en'>('th');

  const parsedCueCounts = useMemo(
    () => ({
      th: formState.subtitleTracks?.th ? parseSubtitles(formState.subtitleTracks.th).length : 0,
      en: formState.subtitleTracks?.en ? parseSubtitles(formState.subtitleTracks.en).length : 0,
    }),
    [formState.subtitleTracks?.th, formState.subtitleTracks?.en]
  );

  const openCreateForm = () => {
    setEditingId(null);
    setFormState(createEmptyFormState());
    setActiveTrackTab('th');
    setErrorMsg(null);
    setNoticeMsg(null);
    setIsFormOpen(true);
  };

  const openEditForm = (video: FansubVideo) => {
    setEditingId(video.id);
    setFormState({
      title: video.title,
      description: video.description,
      youtubeUrl: video.youtubeUrl,
      thumbnailUrl: video.thumbnailUrl,
      publishedDate: video.publishedDate,
      category: video.category,
      subtitles: video.subtitles.length > 0 ? video.subtitles : ['TH'],
      subtitleTracks: {
        th: video.subtitleTracks?.th || '',
        en: video.subtitleTracks?.en || '',
      },
      translatorNote: video.translatorNote || '',
      duration: video.duration || '',
      isPublished: video.isPublished,
    });
    setActiveTrackTab(video.subtitleTracks?.th ? 'th' : video.subtitleTracks?.en ? 'en' : 'th');
    setErrorMsg(null);
    setNoticeMsg(null);
    setIsFormOpen(true);
  };

  const handleSubtitleFileUpload = async (
    langKey: 'th' | 'en',
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const cleaned = sanitizeSubtitleRawText(text, 240_000);
      const count = parseSubtitles(cleaned).length;
      const langCode: FansubSubLang = langKey === 'th' ? 'TH' : 'EN';
      setFormState((prev) => ({
        ...prev,
        subtitles: prev.subtitles.includes(langCode)
          ? prev.subtitles
          : [...prev.subtitles, langCode],
        subtitleTracks: {
          ...prev.subtitleTracks,
          [langKey]: cleaned,
        },
      }));
      setNoticeMsg(
        count > 0
          ? `นำเข้าไฟล์ซับ ${langCode} “${file.name}” สำเร็จ (ตรวจพบ ${count} บรรทัดซับ)`
          : `โหลดไฟล์ “${file.name}” แล้ว แต่ยังตรวจไม่พบ Timecode รูปแบบ .srt / .vtt`
      );
    } catch {
      setErrorMsg('ไม่สามารถอ่านไฟล์ซับไตเติลได้ กรุณาตรวจสอบว่าเป็นไฟล์ข้อความ .srt หรือ .vtt (UTF-8)');
    }
  };

  const updateTrackText = (langKey: 'th' | 'en', value: string) => {
    const langCode: FansubSubLang = langKey === 'th' ? 'TH' : 'EN';
    setFormState((prev) => ({
      ...prev,
      subtitles:
        value.trim() && !prev.subtitles.includes(langCode)
          ? [...prev.subtitles, langCode]
          : prev.subtitles,
      subtitleTracks: {
        ...prev.subtitleTracks,
        [langKey]: value,
      },
    }));
  };

  const toggleSubtitle = (lang: FansubSubLang) => {
    setFormState((prev) => {
      const exists = prev.subtitles.includes(lang);
      if (exists && prev.subtitles.length === 1) {
        return prev; // Keep at least one subtitle language selected
      }
      return {
        ...prev,
        subtitles: exists
          ? prev.subtitles.filter((item) => item !== lang)
          : [...prev.subtitles, lang],
      };
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    if (!formState.title.trim()) {
      setErrorMsg('กรุณากรอกชื่อวิดีโอ');
      return;
    }
    if (!parsedYoutubeId) {
      setErrorMsg('ลิงก์ YouTube ไม่ถูกต้อง กรุณากรอก URL ของ YouTube หรือ Video ID (11 ตัวอักษร)');
      return;
    }

    setIsSaving(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    try {
      const thTrack = sanitizeSubtitleRawText(formState.subtitleTracks?.th || '', 240_000);
      const enTrack = sanitizeSubtitleRawText(formState.subtitleTracks?.en || '', 240_000);
      const payload: FansubVideoPayload = {
        ...formState,
        title: formState.title.trim(),
        description: formState.description.trim(),
        youtubeUrl: formState.youtubeUrl.trim(),
        thumbnailUrl: formState.thumbnailUrl?.trim() || suggestedThumbnailUrl,
        subtitleTracks: {
          ...(thTrack ? { th: thTrack } : {}),
          ...(enTrack ? { en: enTrack } : {}),
        },
        translatorNote: formState.translatorNote?.trim() || undefined,
        duration: formState.duration?.trim() || undefined,
      };
      if (editingId) {
        const updated = await updateFansubVideo(accessToken, editingId, payload);
        setVideos((prev) => prev.map((v) => (v.id === editingId ? updated : v)));
        setNoticeMsg(`อัปเดตวิดีโอ “${updated.title}” เรียบร้อยแล้ว`);
      } else {
        const created = await createFansubVideo(accessToken, payload);
        setVideos((prev) => [created, ...prev]);
        setNoticeMsg(`เพิ่มวิดีโอ “${created.title}” ลงในคลัง FANSUB แล้ว`);
      }
      setIsFormOpen(false);
      setEditingId(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถบันทึกวิดีโอได้');
    } finally {
      setIsSaving(false);
    }
  };

  const handleTogglePublished = async (video: FansubVideo) => {
    if (!accessToken) return;
    try {
      const updated = await updateFansubVideo(accessToken, video.id, {
        title: video.title,
        description: video.description,
        youtubeUrl: video.youtubeUrl,
        thumbnailUrl: video.thumbnailUrl,
        publishedDate: video.publishedDate,
        category: video.category,
        subtitles: video.subtitles,
        subtitleTracks: video.subtitleTracks,
        translatorNote: video.translatorNote,
        duration: video.duration,
        isPublished: !video.isPublished,
      });
      setVideos((prev) => prev.map((v) => (v.id === video.id ? updated : v)));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'เปลี่ยนสถานะการเผยแพร่ไม่สำเร็จ');
    }
  };

  const handleDelete = async (id: string) => {
    if (!accessToken) return;
    try {
      await deleteFansubVideo(accessToken, id);
      setVideos((prev) => prev.filter((v) => v.id !== id));
      setConfirmDeleteId(null);
      setNoticeMsg('ลบวิดีโอออกจากระบบแล้ว');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ลบวิดีโอไม่สำเร็จ');
    }
  };

  const handleResetDefaults = async () => {
    if (!accessToken) return;
    setIsResetting(true);
    setErrorMsg(null);
    try {
      const resetList = await resetFansubDefaults(accessToken);
      setVideos(resetList);
      setNoticeMsg('รีเซ็ตข้อมูลตัวอย่าง FANSUB เรียบร้อยแล้ว');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'รีเซ็ตข้อมูลตัวอย่างไม่สำเร็จ');
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="rounded-2xl bg-white dark:bg-[#14121C] border border-[#E6E3EF] dark:border-[#282438] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Subtitles className="w-4 h-4 text-[#6D4AFF] dark:text-[#B9A7FF]" />
            <h2 className="text-base font-bold text-[#22212A] dark:text-[#F4F3F8]">
              คลังวิดีโอ FANSUB ({videos.length} รายการ)
            </h2>
          </div>
          <p className="text-xs text-[#777584] dark:text-[#A19DB2]">
            เพิ่ม แก้ไข หรือลบคลิปแฟนซับของ DICE ได้ทันที — วางลิงก์ YouTube เพื่อดึง Video ID และ Thumbnail อัตโนมัติ
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsGuideOpen((prev) => !prev)}
            className="h-9 px-3 rounded-lg border border-[#E6E3EF] dark:border-[#282438] text-xs font-medium text-[#5C586C] dark:text-[#AEA8C2] inline-flex items-center gap-1.5 hover:border-[#6D4AFF] transition-colors whitespace-nowrap cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5 text-[#6D4AFF]" />
            <span>วิธีเพิ่มซับ</span>
          </button>

          <a
            href="/fansub"
            target="_blank"
            rel="noreferrer"
            className="h-9 px-3.5 rounded-lg border border-[#E6E3EF] dark:border-[#282438] text-xs font-medium text-[#4930A8] dark:text-[#DFD5FF] inline-flex items-center gap-1.5 hover:border-[#6D4AFF] transition-colors whitespace-nowrap"
          >
            <span>ดูหน้า FANSUB</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          <button
            type="button"
            onClick={handleResetDefaults}
            disabled={isResetting}
            className="h-9 px-3.5 rounded-lg border border-[#E6E3EF] dark:border-[#282438] text-xs font-medium text-[#66617A] dark:text-[#A49EB8] inline-flex items-center gap-1.5 hover:border-[#6D4AFF] transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{isResetting ? 'กำลังรีเซ็ต...' : 'กู้คืนตัวอย่างเริ่มต้น'}</span>
          </button>

          <button
            type="button"
            onClick={openCreateForm}
            className="h-9 px-4 rounded-lg bg-[#6D4AFF] hover:bg-[#5635E0] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>เพิ่มวิดีโอ FANSUB</span>
          </button>
        </div>
      </div>

      {/* How to Add Subtitles Quick Guide */}
      {isGuideOpen && (
        <div className="rounded-2xl bg-[#FAF9FD] dark:bg-[#171423] border border-[#DFD8F5] dark:border-[#2E2748] p-4 sm:p-5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs sm:text-sm font-bold text-[#22212A] dark:text-[#F4F3F8] flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#6D4AFF] dark:text-[#B9A7FF]" />
              <span>วิธีเพิ่มคลิปและใส่ซับไตเติล (THAI SUB / ENG SUB) ทำได้ 2 แบบ</span>
            </h3>
            <button
              type="button"
              onClick={() => setIsGuideOpen(false)}
              className="text-[11px] font-medium text-[#777584] hover:text-[#22212A] dark:hover:text-white cursor-pointer"
            >
              ซ่อนคำแนะนำ
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-[#545066] dark:text-[#BEB8D0] pt-1">
            <div className="rounded-xl bg-white dark:bg-[#12101B] border border-[#ECE8F7] dark:border-[#26213B] p-3 space-y-1">
              <p className="font-bold text-[#4930A8] dark:text-[#D5C9FF]">
                แบบที่ 1: อัปโหลดไฟล์ซับ .SRT / .VTT ลงในเว็บ (แนะนำ)
              </p>
              <p className="leading-relaxed">
                เหมาะสำหรับคลิป YouTube ทั่วไปที่ยังไม่มีซับหรือทำซับแยกไว้ กด “เพิ่มวิดีโอ FANSUB” (หรือ “แก้ไข” คลิปเดิม) แล้วอัปโหลดไฟล์ <strong>.srt</strong> หรือ <strong>.vtt</strong> ของภาษาไทย/อังกฤษ — ผู้ชมจะเห็นซับซิงก์อัตโนมัติบนหน้าเว็บและสลับภาษา TH/EN ได้ทันที
              </p>
            </div>
            <div className="rounded-xl bg-white dark:bg-[#12101B] border border-[#ECE8F7] dark:border-[#26213B] p-3 space-y-1">
              <p className="font-bold text-[#22212A] dark:text-[#F4F3F8]">
                แบบที่ 2: คลิปที่ฝังซับหรือใส่ CC บน YouTube มาแล้ว
              </p>
              <p className="leading-relaxed">
                เพียงวางลิงก์ YouTube ที่มีซับฝัง (Hardsub) หรือ YouTube Closed Captions (CC) แล้วเลือกป้ายภาษา <strong>THAI SUB / ENG SUB</strong> โดยไม่ต้องอัปโหลดไฟล์เพิ่ม — หน้าเว็บจะแสดงตัวเลือก CC ให้ผู้ชมทันที
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Feedback Alerts */}
      {errorMsg && (
        <div className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-xs text-rose-700 dark:text-rose-200 flex items-center justify-between gap-3">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="font-semibold hover:underline cursor-pointer shrink-0"
          >
            ปิด
          </button>
        </div>
      )}
      {noticeMsg && (
        <div className="rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-3 text-xs text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-3">
          <span>{noticeMsg}</span>
          <button
            type="button"
            onClick={() => setNoticeMsg(null)}
            className="font-semibold hover:underline cursor-pointer shrink-0"
          >
            ปิด
          </button>
        </div>
      )}

      {/* Add / Edit Video Form */}
      {isFormOpen && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-white dark:bg-[#14121C] border border-[#6D4AFF]/40 dark:border-[#6D4AFF]/50 p-5 sm:p-6 space-y-5 shadow-sm"
        >
          <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#ECE9F4] dark:border-[#262236]">
            <h3 className="text-sm sm:text-base font-bold text-[#22212A] dark:text-[#F4F3F8]">
              {editingId ? 'แก้ไขข้อมูลวิดีโอ FANSUB' : 'เพิ่มวิดีโอ FANSUB ใหม่'}
            </h3>
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="w-8 h-8 rounded-lg border border-[#E6E3EF] dark:border-[#282438] inline-flex items-center justify-center text-[#777584] hover:text-[#22212A] dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#4C485C] dark:text-[#CEC9DE] mb-1.5">
                  ชื่อวิดีโอ (Video Title) *
                </label>
                <input
                  type="text"
                  required
                  value={formState.title}
                  onChange={(e) => setFormState((p) => ({ ...p, title: e.target.value }))}
                  placeholder="[TH/EN SUB] DICE ..."
                  className="w-full h-10 px-3.5 rounded-lg bg-[#F7F6FB] dark:bg-[#0F0E15] border border-[#E8E5F1] dark:border-[#242033] text-sm text-[#22212A] dark:text-[#F4F3F8] focus:outline-none focus:border-[#6D4AFF]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#4C485C] dark:text-[#CEC9DE] mb-1.5">
                    ลิงก์ YouTube (YouTube URL) *
                  </label>
                  <input
                    type="text"
                    required
                    value={formState.youtubeUrl}
                    onChange={(e) => setFormState((p) => ({ ...p, youtubeUrl: e.target.value }))}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="w-full h-10 px-3.5 rounded-lg bg-[#F7F6FB] dark:bg-[#0F0E15] border border-[#E8E5F1] dark:border-[#242033] text-sm text-[#22212A] dark:text-[#F4F3F8] focus:outline-none focus:border-[#6D4AFF]"
                  />
                  {formState.youtubeUrl.trim() && (
                    <p
                      className={`mt-1 text-[11px] ${
                        parsedYoutubeId
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {parsedYoutubeId
                        ? `ตรวจพบ YouTube ID: ${parsedYoutubeId}`
                        : 'ยังระบุ YouTube Video ID ไม่ได้'}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4C485C] dark:text-[#CEC9DE] mb-1.5">
                    ลิงก์รูปภาพ Thumbnail (เว้นว่างเพื่อใช้ภาพจาก YouTube อัตโนมัติ)
                  </label>
                  <input
                    type="text"
                    value={formState.thumbnailUrl || ''}
                    onChange={(e) => setFormState((p) => ({ ...p, thumbnailUrl: e.target.value }))}
                    placeholder={suggestedThumbnailUrl || 'https://i.ytimg.com/vi/.../hqdefault.jpg'}
                    className="w-full h-10 px-3.5 rounded-lg bg-[#F7F6FB] dark:bg-[#0F0E15] border border-[#E8E5F1] dark:border-[#242033] text-sm text-[#22212A] dark:text-[#F4F3F8] focus:outline-none focus:border-[#6D4AFF]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#4C485C] dark:text-[#CEC9DE] mb-1.5">
                    ประเภทคอนเทนต์
                  </label>
                  <select
                    value={formState.category}
                    onChange={(e) =>
                      setFormState((p) => ({
                        ...p,
                        category: e.target.value as FansubCategory,
                      }))
                    }
                    className="w-full h-10 px-3 rounded-lg bg-[#F7F6FB] dark:bg-[#0F0E15] border border-[#E8E5F1] dark:border-[#242033] text-sm text-[#22212A] dark:text-[#F4F3F8] focus:outline-none focus:border-[#6D4AFF]"
                  >
                    {FANSUB_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                    {!FANSUB_CATEGORIES.includes(formState.category) && (
                      <option value={formState.category}>{formState.category}</option>
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4C485C] dark:text-[#CEC9DE] mb-1.5">
                    วันที่เผยแพร่
                  </label>
                  <input
                    type="date"
                    value={formState.publishedDate}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, publishedDate: e.target.value }))
                    }
                    className="w-full h-10 px-3 rounded-lg bg-[#F7F6FB] dark:bg-[#0F0E15] border border-[#E8E5F1] dark:border-[#242033] text-sm text-[#22212A] dark:text-[#F4F3F8] focus:outline-none focus:border-[#6D4AFF]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4C485C] dark:text-[#CEC9DE] mb-1.5">
                    ความยาวคลิป (ไม่บังคับ)
                  </label>
                  <input
                    type="text"
                    value={formState.duration || ''}
                    onChange={(e) => setFormState((p) => ({ ...p, duration: e.target.value }))}
                    placeholder="เช่น 14:28"
                    className="w-full h-10 px-3 rounded-lg bg-[#F7F6FB] dark:bg-[#0F0E15] border border-[#E8E5F1] dark:border-[#242033] text-sm text-[#22212A] dark:text-[#F4F3F8] focus:outline-none focus:border-[#6D4AFF]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4C485C] dark:text-[#CEC9DE] mb-1.5">
                  รายละเอียดวิดีโอ
                </label>
                <textarea
                  rows={3}
                  value={formState.description}
                  onChange={(e) => setFormState((p) => ({ ...p, description: e.target.value }))}
                  placeholder="คำอธิบายเนื้อหาวิดีโอหรือช่วงไฮไลต์ในคลิป..."
                  className="w-full p-3.5 rounded-lg bg-[#F7F6FB] dark:bg-[#0F0E15] border border-[#E8E5F1] dark:border-[#242033] text-sm text-[#22212A] dark:text-[#F4F3F8] focus:outline-none focus:border-[#6D4AFF]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                <div>
                  <label className="block text-xs font-semibold text-[#4C485C] dark:text-[#CEC9DE] mb-1.5">
                    หมายเหตุผู้แปล / เครดิตซับ (ไม่บังคับ)
                  </label>
                  <input
                    type="text"
                    value={formState.translatorNote || ''}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, translatorNote: e.target.value }))
                    }
                    placeholder="Subtitled by PRIZE FOR DICE"
                    className="w-full h-10 px-3 rounded-lg bg-[#F7F6FB] dark:bg-[#0F0E15] border border-[#E8E5F1] dark:border-[#242033] text-sm text-[#22212A] dark:text-[#F4F3F8] focus:outline-none focus:border-[#6D4AFF]"
                  />
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs font-semibold text-[#4C485C] dark:text-[#CEC9DE]">
                    ภาษาซับไตเติลที่รองรับ *
                  </span>
                  <div className="flex items-center gap-2">
                    {(['TH', 'EN'] as const).map((code) => {
                      const active = formState.subtitles.includes(code);
                      return (
                        <button
                          key={code}
                          type="button"
                          onClick={() => toggleSubtitle(code)}
                          className={`h-9 px-3.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                            active
                              ? 'border-[#6D4AFF] bg-[#F1ECFF] dark:bg-[#241D3D] text-[#4930A8] dark:text-[#DFD5FF]'
                              : 'border-[#E8E5F1] dark:border-[#242033] text-[#777584] dark:text-[#A19DB2]'
                          }`}
                        >
                          {active && <Check className="w-3.5 h-3.5" />}
                          <span>{FANSUB_SUB_LABEL[code]}</span>
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() =>
                        setFormState((p) => ({ ...p, isPublished: !p.isPublished }))
                      }
                      className={`ml-auto h-9 px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                        formState.isPublished
                          ? 'border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/30'
                          : 'border-[#E8E5F1] dark:border-[#242033] text-[#777584]'
                      }`}
                    >
                      {formState.isPublished ? (
                        <>
                          <Eye className="w-3.5 h-3.5" />
                          <span>เผยแพร่</span>
                        </>
                      ) : (
                        <>
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>ซ่อน (Draft)</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Live Thumbnail Preview */}
            <div className="lg:col-span-4 space-y-2.5">
              <p className="text-xs font-semibold text-[#4C485C] dark:text-[#CEC9DE]">
                ตัวอย่างภาพหน้าปก (16:9)
              </p>
              <div className="aspect-video rounded-xl overflow-hidden bg-[#F4F3F8] dark:bg-[#0F0E15] border border-[#E6E3EF] dark:border-[#282438] flex items-center justify-center">
                {previewThumbnailUrl ? (
                  <img
                    src={previewThumbnailUrl}
                    alt="Thumbnail preview"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <p className="text-xs text-[#8E89A3] px-4 text-center">
                    วางลิงก์ YouTube เพื่อแสดงภาพตัวอย่าง
                  </p>
                )}
              </div>
              <p className="text-[11px] text-[#8E89A3] leading-relaxed">
                ระบบจะใช้ URL จาก YouTube ในการฝัง Player บนหน้าเว็บโดยอัตโนมัติ
              </p>
            </div>
          </div>

          {/* Subtitle Track Upload & Editor (.SRT / .VTT) */}
          <div className="pt-4 border-t border-[#ECE9F4] dark:border-[#262236] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="text-xs sm:text-sm font-bold text-[#22212A] dark:text-[#F4F3F8]">
                  ไฟล์ซับไตเติลแยกภาษา (.SRT / .VTT) — ไม่บังคับ
                </h4>
                <p className="text-[11px] text-[#777584] dark:text-[#A19DB2]">
                  อัปโหลดไฟล์ .srt / .vtt หรือวางข้อความซับพร้อม Timecode เพื่อให้เว็บซิงก์คำบรรยายบนหน้า Player อัตโนมัติ
                </p>
              </div>

              <div className="inline-flex items-center p-1 rounded-lg bg-[#F5F3FB] dark:bg-[#1B1729] border border-[#E6E3EF] dark:border-[#282438]">
                {(['th', 'en'] as const).map((langKey) => {
                  const active = activeTrackTab === langKey;
                  const cueCount = parsedCueCounts[langKey];
                  return (
                    <button
                      key={langKey}
                      type="button"
                      onClick={() => setActiveTrackTab(langKey)}
                      className={`h-7 px-3 rounded-md text-xs font-semibold cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
                        active
                          ? 'bg-[#6D4AFF] text-white'
                          : 'text-[#66617A] dark:text-[#AEA8C2]'
                      }`}
                    >
                      <span>{langKey === 'th' ? 'THAI SUB' : 'ENG SUB'}</span>
                      {cueCount > 0 && (
                        <span className={`text-[10px] tabular-nums ${active ? 'text-white/90' : 'text-[#6D4AFF] dark:text-[#B9A7FF]'}`}>
                          ({cueCount})
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {(['th', 'en'] as const).map((langKey) => {
              if (activeTrackTab !== langKey) return null;
              const rawValue = formState.subtitleTracks?.[langKey] || '';
              const cueCount = parsedCueCounts[langKey];
              return (
                <div
                  key={langKey}
                  className="rounded-xl border border-[#E6E3EF] dark:border-[#282438] bg-[#FBFBFD] dark:bg-[#0F0E15] p-3.5 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="h-8 px-3 rounded-lg bg-[#6D4AFF] hover:bg-[#5635E0] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors">
                        <Upload className="w-3.5 h-3.5" />
                        <span>อัปโหลดไฟล์ .SRT / .VTT ({langKey.toUpperCase()})</span>
                        <input
                          type="file"
                          accept=".srt,.vtt,.txt,text/vtt,application/x-subrip,text/plain"
                          onChange={(e) => void handleSubtitleFileUpload(langKey, e)}
                          className="sr-only"
                        />
                      </label>

                      <button
                        type="button"
                        onClick={() =>
                          updateTrackText(
                            langKey,
                            buildSampleSrtTemplate(langKey === 'th' ? 'TH' : 'EN')
                          )
                        }
                        className="h-8 px-3 rounded-lg border border-[#E6E3EF] dark:border-[#282438] bg-white dark:bg-[#171422] text-xs font-medium text-[#4930A8] dark:text-[#DFD5FF] hover:border-[#6D4AFF] cursor-pointer"
                      >
                        ใส่ตัวอย่างรูปแบบ .SRT
                      </button>

                      {rawValue.trim() && (
                        <button
                          type="button"
                          onClick={() => updateTrackText(langKey, '')}
                          className="h-8 px-2.5 rounded-lg border border-[#E6E3EF] dark:border-[#282438] text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                        >
                          ล้างซับ {langKey.toUpperCase()}
                        </button>
                      )}
                    </div>

                    <span
                      className={`text-[11px] font-semibold tabular-nums ${
                        cueCount > 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-[#8E89A3]'
                      }`}
                    >
                      {cueCount > 0
                        ? `พร้อมเล่นซับอัตโนมัติ (${cueCount} บรรทัด)`
                        : 'ยังไม่มีไฟล์ซับ (จะใช้ YouTube CC / Hardsub แทน)'}
                    </span>
                  </div>

                  <textarea
                    rows={5}
                    value={rawValue}
                    onChange={(e) => updateTrackText(langKey, e.target.value)}
                    placeholder={`1\n00:00:01,000 --> 00:00:04,500\n${
                      langKey === 'th'
                        ? 'พิมพ์หรือวางไฟล์ซับภาษาไทย (.srt / .vtt) ที่นี่...'
                        : 'Paste English .srt or .vtt subtitle track here...'
                    }`}
                    className="w-full p-3 rounded-lg bg-white dark:bg-[#14121C] border border-[#E8E5F1] dark:border-[#242033] font-mono text-xs text-[#22212A] dark:text-[#F4F3F8] focus:outline-none focus:border-[#6D4AFF]"
                  />
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#ECE9F4] dark:border-[#262236]">
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="h-9 px-4 rounded-lg border border-[#E6E3EF] dark:border-[#282438] text-xs font-medium text-[#5C586C] dark:text-[#AEA8C2] cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="h-9 px-5 rounded-lg bg-[#6D4AFF] hover:bg-[#5635E0] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {isSaving
                ? 'กำลังบันทึก...'
                : editingId
                  ? 'บันทึกการแก้ไข'
                  : 'เพิ่มลงคลัง FANSUB'}
            </button>
          </div>
        </form>
      )}

      {/* Search & Category Filter Row */}
      <div className="rounded-2xl bg-white dark:bg-[#14121C] border border-[#E6E3EF] dark:border-[#282438] p-4 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative w-full md:max-w-xs">
            <Search className="w-3.5 h-3.5 text-[#8E89A3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาวิดีโอ FANSUB..."
              className="w-full h-9 pl-8 pr-8 rounded-lg bg-[#F7F6FB] dark:bg-[#0F0E15] border border-[#E8E5F1] dark:border-[#242033] text-xs text-[#22212A] dark:text-[#F4F3F8] focus:outline-none focus:border-[#6D4AFF]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="w-6 h-6 inline-flex items-center justify-center text-[#8E89A3] hover:text-[#22212A] dark:hover:text-white absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto">
            {(['ALL', ...FANSUB_CATEGORIES] as const).map((cat) => {
              const active = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`h-8 px-3 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#6D4AFF] text-white'
                      : 'bg-[#F7F6FB] dark:bg-[#1B1729] text-[#66617A] dark:text-[#AEA8C2]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        {/* Video List */}
        {isLoading ? (
          <div className="py-12 text-center text-xs text-[#777584] dark:text-[#A19DB2]">
            กำลังโหลดรายการวิดีโอ FANSUB...
          </div>
        ) : filteredVideos.length === 0 ? (
          <div className="py-12 text-center text-xs text-[#777584] dark:text-[#A19DB2]">
            ไม่พบรายการวิดีโอที่ตรงกับคำค้นหา
          </div>
        ) : (
          <div className="divide-y divide-[#ECE9F4] dark:divide-[#262236]">
            {filteredVideos.map((video) => (
              <div
                key={video.id}
                className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-4 min-w-0">
                  <img
                    src={resolveOptimizedImageUrl(video.thumbnailUrl, 480)}
                    alt={video.title}
                    className="w-32 aspect-video rounded-lg object-cover bg-[#F4F3F8] dark:bg-[#0F0E15] border border-[#E6E3EF] dark:border-[#282438] shrink-0"
                  />
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#777584] dark:text-[#A19DB2]">
                      <span className="font-semibold text-[#22212A] dark:text-[#F4F3F8]">
                        {video.category}
                      </span>
                      <span>·</span>
                      <span className="tabular-nums">{formatFansubDate(video.publishedDate)}</span>
                      <span>·</span>
                      <span className="font-semibold text-[#6D4AFF] dark:text-[#B9A7FF]">
                        {video.subtitles.map((s) => FANSUB_SUB_LABEL[s]).join(' · ')}
                      </span>
                      {(video.subtitleTracks?.th || video.subtitleTracks?.en) && (
                        <>
                          <span>·</span>
                          <span className="font-medium text-emerald-600 dark:text-emerald-400">
                            แนบไฟล์ซับ {[
                              video.subtitleTracks?.th ? 'TH' : '',
                              video.subtitleTracks?.en ? 'EN' : '',
                            ]
                              .filter(Boolean)
                              .join('/')}
                          </span>
                        </>
                      )}
                      {!video.isPublished && (
                        <>
                          <span>·</span>
                          <span className="text-amber-600 dark:text-amber-400 font-semibold">
                            ซ่อนอยู่ (Draft)
                          </span>
                        </>
                      )}
                    </div>
                    <h4 className="text-sm font-semibold text-[#22212A] dark:text-[#F4F3F8] line-clamp-1">
                      {video.title}
                    </h4>
                    <p className="text-xs text-[#777584] dark:text-[#A19DB2] line-clamp-1">
                      {video.description || video.youtubeUrl}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleTogglePublished(video)}
                    title={video.isPublished ? 'ซ่อนวิดีโอ' : 'เผยแพร่วิดีโอ'}
                    className="h-8 px-2.5 rounded-lg border border-[#E6E3EF] dark:border-[#282438] text-xs text-[#66617A] dark:text-[#AEA8C2] hover:border-[#6D4AFF] inline-flex items-center gap-1 cursor-pointer"
                  >
                    {video.isPublished ? (
                      <Eye className="w-3.5 h-3.5" />
                    ) : (
                      <EyeOff className="w-3.5 h-3.5" />
                    )}
                    <span className="hidden md:inline">
                      {video.isPublished ? 'เผยแพร่' : 'ซ่อน'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openEditForm(video)}
                    className="h-8 px-3 rounded-lg border border-[#E6E3EF] dark:border-[#282438] text-xs font-medium text-[#4930A8] dark:text-[#DFD5FF] hover:border-[#6D4AFF] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>แก้ไข</span>
                  </button>

                  {confirmDeleteId === video.id ? (
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleDelete(video.id)}
                        className="h-8 px-2.5 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                      >
                        ยืนยันลบ
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="h-8 px-2 rounded-lg border border-[#E6E3EF] dark:border-[#282438] text-xs cursor-pointer"
                      >
                        ยกเลิก
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(video.id)}
                      aria-label={`ลบ ${video.title}`}
                      className="h-8 w-8 rounded-lg border border-[#E6E3EF] dark:border-[#282438] text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 inline-flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
