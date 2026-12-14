import { Dices, Loader2, Sparkles, X } from 'lucide-react';
import { FormEvent, useRef, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { submitGalaxyMessage, translateGalaxyError } from '../../services/galaxyApi';
import type { GalaxyMessageStar } from '../../types/galaxy';

interface GalaxyComposeModalProps {
  defaultSenderName?: string;
  memberToken?: string | null;
  onClose: () => void;
  onStarCreated?: (star: GalaxyMessageStar) => void;
  onStarLaunched: (star: GalaxyMessageStar) => void;
}

export function GalaxyComposeModal({
  defaultSenderName = '',
  memberToken,
  onClose,
  onStarCreated,
  onStarLaunched,
}: GalaxyComposeModalProps) {
  const { isEn } = useLanguage();
  const [senderName, setSenderName] = useState(defaultSenderName);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [launchedStar, setLaunchedStar] = useState<GalaxyMessageStar | null>(null);
  const handedOffRef = useRef(false);

  const completeLaunch = (star: GalaxyMessageStar) => {
    if (handedOffRef.current) return;
    handedOffRef.current = true;
    onStarLaunched(star);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setErrorMsg(null);
    const cleanName = senderName.trim();
    const cleanMessage = message.trim();
    if (cleanName.length < 1 || cleanMessage.length < 3) {
      setErrorMsg(translateGalaxyError('INVALID_GALAXY_MESSAGE', isEn));
      return;
    }
    setBusy(true);
    try {
      const res = await submitGalaxyMessage(
        {
          senderName: cleanName,
          message: cleanMessage,
        },
        memberToken
      );
      setLaunchedStar(res.star);
      onStarCreated?.(res.star);
    } catch (err) {
      setErrorMsg(translateGalaxyError((err as Error).message, isEn));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 sm:p-6 bg-[#050311]/46 transition-opacity duration-300"
      onClick={() => {
        if (launchedStar) completeLaunch(launchedStar);
        else onClose();
      }}
    >
      <div className="relative w-full max-w-[430px] flex items-center justify-center">
        <div
          aria-hidden="true"
          className="galaxy-compose-halo pointer-events-none absolute -inset-6 sm:-inset-8 rounded-[42px] border border-[#C4B5FD]/28 bg-[radial-gradient(circle,rgba(139,92,246,0.22)_0%,rgba(109,74,255,0)_70%)]"
        />

        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => e.stopPropagation()}
          className="galaxy-compose-unfold relative w-full max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-3xl border border-[#C4B5FD]/25 bg-[#120A2A]/94 px-5 py-5 sm:px-7 sm:py-7 text-[#F8F6FF] shadow-[0_20px_76px_rgba(6,3,20,0.72),0_0_54px_rgba(109,74,255,0.24)]"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-56 h-32 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(185,167,255,0.2)_0%,transparent_72%)]"
          />

          <button
            type="button"
            onClick={() => {
              if (launchedStar) completeLaunch(launchedStar);
              else onClose();
            }}
            aria-label={isEn ? 'Close window' : 'ปิดหน้าต่าง'}
            className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full border border-white/10 bg-white/[0.04] hover:bg-white/[0.14] flex items-center justify-center text-[#DDD6FE]/80 hover:text-white transition-all hover:rotate-90 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>

          {launchedStar ? (
            <div className="py-4 sm:py-5 text-center space-y-5">
              {/* Levitating Glowing Dice Star waiting for manual launch */}
              <div className="relative mx-auto w-28 h-28 flex items-center justify-center">
                <div className="absolute inset-2 rounded-full bg-[radial-gradient(circle,rgba(139,92,246,0.34)_0%,transparent_70%)]" />
                <div className="absolute inset-3 rounded-full border border-[#DDD6FE]/25 border-dashed animate-[spin_14s_linear_infinite]" />
                <div className="galaxy-soft-float relative w-13 h-13 rounded-2xl border border-[#EDE9FE]/65 bg-gradient-to-br from-[#6D4AFF]/60 to-[#2D186B]/85 flex items-center justify-center shadow-[0_0_32px_rgba(185,167,255,0.75)]">
                  <Dices className="w-6 h-6 text-white" />
                </div>
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="absolute top-2 right-4 w-3.5 h-3.5 text-[#FDE68A] animate-pulse"
                  fill="currentColor"
                >
                  <path d="M12 2L14.2 9.8L22 12L14.2 14.2L12 22L9.8 14.2L2 12L9.8 9.8L12 2Z" />
                </svg>
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="absolute bottom-3 left-5 w-3 h-3 text-[#FBCFE8] animate-pulse"
                  fill="currentColor"
                >
                  <path d="M12 2L14 10L22 12L14 14L12 22L10 14L2 12L10 10L12 2Z" />
                </svg>
              </div>

              <div className="space-y-1.5 galaxy-stagger-1">
                <p className="text-[15px] sm:text-base font-medium leading-relaxed text-[#F8F6FF]">
                  {isEn
                    ? 'Your message has reached a star in the sky.'
                    : 'ข้อความของพี่ถูกส่งไปถึงดาวดวงหนึ่งแล้วนะ'}
                </p>
                <p className="text-xs sm:text-[13px] text-[#DDD6FE]/80">
                  {isEn
                    ? 'Thank you for leaving your warm feelings here.'
                    : 'ขอบคุณที่ฝากความรู้สึกดี ๆ ไว้ตรงนี้'}
                </p>
              </div>

              <div className="pt-1 galaxy-stagger-2">
                <button
                  type="button"
                  onClick={() => completeLaunch(launchedStar)}
                  className="group inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#6D4AFF]/75 hover:bg-[#7E5FFF]/95 border border-[#C4B5FD]/35 text-xs sm:text-[13px] font-medium text-white shadow-[0_0_26px_rgba(109,74,255,0.42)] transition-all hover:-translate-y-0.5 hover:scale-[1.03] active:scale-95 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 transition-transform duration-300 group-hover:rotate-12" />
                  <span>{isEn ? 'Launch Star into Orbit' : 'ส่งดาวขึ้นสู่วงโคจร'}</span>
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="pr-8 space-y-1.5 galaxy-stagger-1">
                <div className="inline-flex items-center gap-1.5 text-[11px] text-[#C4B5FD]/80">
                  <Dices className="w-3.5 h-3.5 galaxy-soft-float" />
                  <span>A Little Galaxy for DICE</span>
                </div>
                <h2 className="text-[15px] sm:text-base font-medium leading-relaxed text-[#F8F6FF]">
                  {isEn
                    ? 'If there is anything you would like to tell DICE, leave it upon this star.'
                    : 'ถ้ามีอะไรที่อยากบอกน้องไดซ์ ลองฝากมันไว้บนดาวดวงนี้ดูนะ'}
                </h2>
              </div>

              <div className="space-y-1.5 galaxy-stagger-2">
                <label className="block text-xs text-[#DDD6FE]/85">
                  {isEn ? 'Display Name' : 'ชื่อที่อยากให้แสดง'}
                </label>
                <input
                  type="text"
                  required
                  minLength={1}
                  maxLength={45}
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  placeholder={isEn ? 'e.g. A Prize passing by...' : 'เช่น พี่ไพรซ์คนหนึ่ง...'}
                  className="w-full rounded-xl border border-white/12 bg-white/[0.05] px-3.5 py-2 text-sm text-white placeholder:text-[#C4B5FD]/35 focus:outline-none focus:ring-1 focus:ring-[#9E87FF]/60 transition-shadow"
                />
              </div>

              <div className="space-y-1.5 galaxy-stagger-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs text-[#DDD6FE]/85">
                    {isEn ? 'Message for DICE' : 'ข้อความที่อยากฝากถึงน้องไดซ์'}
                  </label>
                  <span className="text-[11px] font-mono text-[#C4B5FD]/50 tabular-nums">
                    {message.length}/900
                  </span>
                </div>
                <textarea
                  rows={4}
                  required
                  minLength={3}
                  maxLength={900}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={isEn ? 'To all 10 members of DICE...' : 'ถึงน้องไดซ์ทั้ง 10 คน...'}
                  className="w-full rounded-xl border border-white/12 bg-white/[0.05] px-3.5 py-2.5 text-sm leading-relaxed text-white placeholder:text-[#C4B5FD]/35 focus:outline-none focus:ring-1 focus:ring-[#9E87FF]/60 transition-shadow"
                />
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-400/35 bg-rose-500/15 px-3 py-2 text-xs text-rose-100"
                >
                  {errorMsg}
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-1 galaxy-stagger-4">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-1.5 rounded-full text-xs text-[#C4B5FD]/70 hover:text-white cursor-pointer"
                >
                  {isEn ? 'Cancel' : 'ยกเลิก'}
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="group inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#6D4AFF]/75 hover:bg-[#7E5FFF]/95 border border-[#C4B5FD]/25 text-xs font-medium text-white shadow-[0_0_24px_rgba(109,74,255,0.38)] transition-all hover:-translate-y-0.5 hover:scale-[1.03] active:scale-95 cursor-pointer disabled:opacity-60"
                >
                  {busy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Dices className="w-3.5 h-3.5 transition-transform duration-300 group-hover:rotate-12" />
                  )}
                  <span>{isEn ? 'Leave Message on Star' : 'ฝากข้อความไว้บนดวงดาว'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
