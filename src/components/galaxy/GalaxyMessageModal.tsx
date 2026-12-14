import { Flag, X } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { reportGalaxyMessage, translateGalaxyError } from '../../services/galaxyApi';
import type { GalaxyMessageStar } from '../../types/galaxy';

interface GalaxyMessageModalProps {
  star: GalaxyMessageStar;
  onClose: () => void;
}

const PIP_GRID_DOTS: Record<1 | 2 | 3 | 4 | 5 | 6, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

function formatGalaxyDate(iso: string, isEn: boolean): string {
  try {
    return new Date(iso).toLocaleDateString(isEn ? 'en-US' : 'th-TH', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

export function GalaxyMessageModal({ star, onClose }: GalaxyMessageModalProps) {
  const { isEn } = useLanguage();
  const [showReport, setShowReport] = useState(false);
  const [reason, setReason] = useState('');
  const [reportBusy, setReportBusy] = useState(false);
  const [reportMsg, setReportMsg] = useState<string | null>(null);

  const handleReport = async (e: FormEvent) => {
    e.preventDefault();
    if (reason.trim().length < 4) return;
    setReportBusy(true);
    setReportMsg(null);
    try {
      await reportGalaxyMessage({ messageId: star.id, reason: reason.trim() });
      setReportMsg(
        isEn
          ? 'Sent to moderators for review. Thank you.'
          : 'ส่งเรื่องให้ผู้ดูแลตรวจสอบแล้ว ขอบคุณนะคะ'
      );
      setShowReport(false);
      setReason('');
    } catch (err) {
      setReportMsg(translateGalaxyError((err as Error).message, isEn));
    } finally {
      setReportBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 sm:p-6 bg-[#050311]/38 transition-opacity duration-300"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="galaxy-star-bloom relative w-full max-w-[420px] max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-3xl border border-[#C4B5FD]/25 bg-[#100826]/92 px-5 py-5 sm:px-7 sm:py-7 text-[#F8F6FF] shadow-[0_18px_70px_rgba(6,3,20,0.68),0_0_52px_rgba(109,74,255,0.24)]"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-56 h-32 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(185,167,255,0.2)_0%,transparent_72%)]"
        />

        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="pointer-events-none absolute bottom-14 right-7 w-3.5 h-3.5 text-[#FBCFE8]/55 animate-pulse"
          fill="currentColor"
        >
          <path d="M12 2L14 10L22 12L14 14L12 22L10 14L2 12L10 10L12 2Z" />
        </svg>

        <button
          type="button"
          onClick={onClose}
          aria-label={isEn ? 'Close message window' : 'ปิดหน้าต่างข้อความ'}
          className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full border border-white/10 bg-white/[0.04] hover:bg-white/[0.14] flex items-center justify-center text-[#DDD6FE]/80 hover:text-white transition-all hover:rotate-90 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>

        <div className="flex items-center gap-2.5 mb-4">
          <div
            className="galaxy-soft-float w-7 h-7 rounded-xl border border-[#DDD6FE]/35 bg-gradient-to-br from-[#6D4AFF]/35 to-[#311C6E]/60 p-1 grid grid-cols-3 grid-rows-3 gap-[1.5px] shadow-[0_0_12px_rgba(185,167,255,0.3)]"
            aria-hidden="true"
          >
            {Array.from({ length: 9 }).map((_, idx) => (
              <span
                key={idx}
                className={`rounded-full ${
                  PIP_GRID_DOTS[star.diceFace].includes(idx) ? 'bg-white/95' : 'bg-transparent'
                }`}
              />
            ))}
          </div>
          <span className="text-[11px] tracking-[0.14em] text-[#C4B5FD]/72 font-normal">
            {isEn ? `Starlight Note · Face ${star.diceFace}` : `บันทึกแสงดาว · หน้า ${star.diceFace}`}
          </span>
        </div>

        {/* User-written fan message is always preserved in its original language */}
        <p className="text-[15px] sm:text-base leading-[1.85] text-[#F8F6FF]/95 font-normal whitespace-pre-line">
          {star.message}
        </p>

        <div className="mt-6 pt-3.5 border-t border-white/[0.08] flex flex-wrap items-end justify-between gap-3">
          <div>
            {/* Sender display name is always preserved as written */}
            <p className="text-[13px] font-medium text-[#EDE9FE]">{star.senderName}</p>
            <p className="text-[11px] text-[#C4B5FD]/60 mt-0.5 tabular-nums">
              {formatGalaxyDate(star.createdAt, isEn)}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowReport((v) => !v)}
            className="inline-flex items-center gap-1 text-[11px] text-[#C4B5FD]/45 hover:text-[#F8F6FF]/85 transition-colors cursor-pointer"
          >
            <Flag className="w-3 h-3" />
            <span>{isEn ? 'Report' : 'แจ้งตรวจสอบ'}</span>
          </button>
        </div>

        {reportMsg && (
          <p className="mt-3 text-xs text-[#DDD6FE]/90 bg-white/[0.06] rounded-xl px-3 py-2">
            {reportMsg}
          </p>
        )}

        {showReport && (
          <form onSubmit={handleReport} className="mt-3.5 space-y-2.5 pt-3 border-t border-white/[0.08]">
            <input
              type="text"
              required
              minLength={4}
              maxLength={240}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={
                isEn
                  ? 'Describe the issue for moderators to review...'
                  : 'ระบุเหตุผลที่ไม่เหมาะสมเพื่อให้ทีมงานตรวจสอบ...'
              }
              className="w-full rounded-xl border border-white/12 bg-white/[0.05] px-3 py-2 text-xs text-white placeholder:text-[#C4B5FD]/40 focus:outline-none focus:ring-1 focus:ring-[#B9A7FF]/60"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowReport(false)}
                className="px-3 py-1 text-xs text-[#C4B5FD]/70 hover:text-white cursor-pointer"
              >
                {isEn ? 'Cancel' : 'ยกเลิก'}
              </button>
              <button
                type="submit"
                disabled={reportBusy}
                className="px-3.5 py-1.5 rounded-full bg-[#6D4AFF]/75 hover:bg-[#7E5FFF]/90 text-xs font-medium text-white cursor-pointer disabled:opacity-60"
              >
                {reportBusy ? (isEn ? 'Sending...' : 'กำลังส่ง...') : isEn ? 'Submit Report' : 'ส่งรายงาน'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
