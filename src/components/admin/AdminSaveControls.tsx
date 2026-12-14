import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  PlusCircle,
  RotateCcw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

interface AdminDirtyContextValue {
  isDirty: boolean;
  setDirty: (dirty: boolean) => void;
}

const AdminDirtyContext = createContext<AdminDirtyContextValue>({
  isDirty: false,
  setDirty: () => {},
});

export function AdminDirtyProvider({ children }: { children: ReactNode }) {
  const [isDirty, setIsDirty] = useState(false);
  const value = useMemo(() => ({ isDirty, setDirty: setIsDirty }), [isDirty]);
  return <AdminDirtyContext.Provider value={value}>{children}</AdminDirtyContext.Provider>;
}

export function useAdminDirtyStatus() {
  return useContext(AdminDirtyContext);
}

export function useAdminDirtySync(isDirty: boolean) {
  const { setDirty } = useAdminDirtyStatus();
  useEffect(() => {
    setDirty(isDirty);
    return () => setDirty(false);
  }, [isDirty, setDirty]);
}

export function useAdminDraft<T>(readCommitted: () => T) {
  const readRef = useRef(readCommitted);
  readRef.current = readCommitted;

  const [committed, setCommitted] = useState<T>(() => readCommitted());
  const [draft, setDraftState] = useState<T>(() => committed);
  const draftRef = useRef<T>(draft);

  const isDirty = useMemo(() => {
    try {
      return JSON.stringify(draft) !== JSON.stringify(committed);
    } catch {
      return draft !== committed;
    }
  }, [draft, committed]);

  const isDirtyRef = useRef(isDirty);
  isDirtyRef.current = isDirty;

  useEffect(() => {
    const handleExternalSync = () => {
      if (isDirtyRef.current) return;
      const latest = readRef.current();
      draftRef.current = latest;
      setCommitted(latest);
      setDraftState(latest);
    };
    window.addEventListener('pfd-cms-updated', handleExternalSync);
    return () => window.removeEventListener('pfd-cms-updated', handleExternalSync);
  }, []);

  const setDraft = useCallback((updater: T | ((prev: T) => T)) => {
    setDraftState((prev) => {
      const next =
        typeof updater === 'function' ? (updater as (p: T) => T)(prev) : updater;
      draftRef.current = next;
      return next;
    });
  }, []);

  const markSaved = useCallback((savedValue: T) => {
    draftRef.current = savedValue;
    setCommitted(savedValue);
    setDraftState(savedValue);
  }, []);

  const discard = useCallback(() => {
    draftRef.current = committed;
    setDraftState(committed);
  }, [committed]);

  return {
    committed,
    draft,
    draftRef,
    setDraft,
    markSaved,
    discard,
    isDirty,
  };
}

interface AdminSaveBarProps {
  isDirty: boolean;
  isSaving: boolean;
  lastSavedAt: number | null;
  onSave: () => void | Promise<void>;
  onDiscard: () => void;
  summaryText?: string;
}

export function AdminSaveBar({
  isDirty,
  isSaving,
  lastSavedAt,
  onSave,
  onDiscard,
  summaryText,
}: AdminSaveBarProps) {
  const savedLabel = useMemo(() => {
    if (!lastSavedAt) return '';
    return new Date(lastSavedAt).toLocaleTimeString('th-TH', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  }, [lastSavedAt]);

  return (
    <div
      className={`sticky bottom-4 z-20 rounded-xl border px-4 py-3 backdrop-blur-md transition-colors flex flex-wrap items-center justify-between gap-3 ${
        isDirty
          ? 'bg-[#FDFBFF]/95 dark:bg-[#191528]/95 border-[#6D4AFF]/70 shadow-[0_12px_32px_-12px_rgba(109,74,255,0.28)]'
          : 'bg-white/95 dark:bg-[#14121C]/95 border-[#E6E3EF] dark:border-[#282438] shadow-[0_8px_24px_-12px_rgba(20,18,28,0.12)]'
      }`}
    >
      <div className="flex items-center gap-3 min-w-0">
        {isDirty ? (
          <>
            <div className="w-8 h-8 rounded-lg bg-[#F1ECFF] dark:bg-[#261E42] text-[#6D4AFF] dark:text-[#C5B6FF] flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#22212A] dark:text-[#F4F3F8]">
                มีการแก้ไขในฉบับร่างที่ยังไม่ได้เผยแพร่
              </p>
              <p className="text-[11px] text-[#6F6B7E] dark:text-[#A19DB2] truncate">
                {summaryText || 'กดปุ่ม “กดเซฟยืนยันบันทึกลงเว็บไซต์” เพื่ออัปเดตหน้าเว็บจริง'}
              </p>
            </div>
          </>
        ) : (
          <>
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <p className="text-xs text-[#6F6B7E] dark:text-[#A19DB2] tabular-nums">
              {savedLabel
                ? `บันทึกลงเว็บไซต์ล่าสุดเมื่อ ${savedLabel} น.`
                : 'ข้อมูลทั้งหมดตรงกับหน้าเว็บไซต์ปัจจุบันแล้ว'}
            </p>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {isDirty && (
          <button
            type="button"
            disabled={isSaving}
            onClick={onDiscard}
            className="h-9 px-3.5 rounded-lg border border-[#E6E3EF] dark:border-[#2E2942] bg-white dark:bg-[#110F18] text-xs font-medium text-[#6A6778] dark:text-[#B8B3CA] hover:border-red-400 hover:text-red-500 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>ยกเลิกการเปลี่ยนแปลง</span>
          </button>
        )}

        <button
          type="button"
          disabled={!isDirty || isSaving}
          onClick={() => void onSave()}
          className={`h-9 px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            isDirty
              ? 'bg-[#6D4AFF] hover:bg-[#5734E6] text-white'
              : 'bg-[#ECE9F4] dark:bg-[#242033] text-[#8E89A3] dark:text-[#6F6A85] cursor-not-allowed'
          } disabled:opacity-75`}
        >
          {isSaving ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Save className="w-3.5 h-3.5" />
          )}
          <span>{isSaving ? 'กำลังบันทึก...' : 'กดเซฟยืนยันบันทึกลงเว็บไซต์'}</span>
        </button>
      </div>
    </div>
  );
}

export interface PendingConfirmAction {
  mode: 'add' | 'delete';
  itemLabel: string;
  applyDraft: () => void;
  saveNow: () => void | Promise<void>;
}

interface AdminConfirmDialogProps {
  pending: PendingConfirmAction | null;
  isSaving?: boolean;
  onCancel: () => void;
}

export function AdminConfirmDialog({
  pending,
  isSaving = false,
  onCancel,
}: AdminConfirmDialogProps) {
  if (!pending) return null;

  const isDelete = pending.mode === 'delete';

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onCancel}
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-confirm-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-white dark:bg-[#161322] border border-[#E6E3EF] dark:border-[#2C2640] shadow-2xl p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                isDelete
                  ? 'bg-red-50 dark:bg-red-500/15 text-red-600 dark:text-red-400'
                  : 'bg-[#F1ECFF] dark:bg-[#241D3D] text-[#6D4AFF] dark:text-[#C5B6FF]'
              }`}
            >
              {isDelete ? (
                <Trash2 className="w-4 h-4" />
              ) : (
                <PlusCircle className="w-4 h-4" />
              )}
            </div>
            <div>
              <h3
                id="admin-confirm-title"
                className="text-sm font-semibold text-[#22212A] dark:text-[#F4F3F8]"
              >
                {isDelete ? 'ยืนยันการลบข้อมูล' : 'ยืนยันเพิ่มรายการลงเว็บไซต์'}
              </h3>
              <p className="text-[11px] font-light text-[#777584] dark:text-[#A19DB2] mt-0.5">
                {isDelete
                  ? 'ตรวจสอบชื่อรายการก่อนยืนยันการลบและบันทึกลงเว็บไซต์'
                  : 'เลือกบันทึกลงเว็บไซต์ทันที หรือเก็บไว้ในฉบับร่างก่อนกดเซฟ'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="ปิดหน้าต่างยืนยัน"
            className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-[#777584] hover:text-[#22212A] dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-xl bg-[#FAF9FC] dark:bg-[#100E18] border border-[#E6E3EF] dark:border-[#282438] px-3.5 py-2.5">
          <p className="text-[11px] font-light text-[#777584] dark:text-[#A19DB2]">รายการที่เลือก</p>
          <p className="text-xs font-semibold text-[#22212A] dark:text-[#F4F3F8] mt-0.5 break-words">
            {pending.itemLabel || 'รายการที่ไม่มีชื่อ'}
          </p>
        </div>

        <div className="flex flex-col gap-2 pt-1">
          <button
            type="button"
            disabled={isSaving}
            onClick={() => void pending.saveNow()}
            className={`h-10 px-4 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-65 ${
              isDelete
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-[#6D4AFF] hover:bg-[#5734E6]'
            }`}
          >
            {isSaving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            <span>
              {isDelete
                ? 'ยืนยันลบและบันทึกลงเว็บไซต์'
                : 'กดเซฟยืนยันบันทึกลงเว็บไซต์'}
            </span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={isSaving}
              onClick={pending.applyDraft}
              className="h-9 px-3 rounded-xl border border-[#E6E3EF] dark:border-[#2C2640] text-xs font-medium text-[#4C485C] dark:text-[#CEC9DE] hover:border-[#6D4AFF] cursor-pointer"
            >
              {isDelete ? 'ลบไว้ในฉบับร่างก่อน' : 'เพิ่มเข้าฉบับร่างไว้ก่อน'}
            </button>
            <button
              type="button"
              disabled={isSaving}
              onClick={onCancel}
              className="h-9 px-3 rounded-xl border border-[#E6E3EF] dark:border-[#2C2640] text-xs font-normal text-[#777584] dark:text-[#A19DB2] hover:text-[#22212A] dark:hover:text-white cursor-pointer"
            >
              ยกเลิก
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface AdminUnsavedLeaveDialogProps {
  open: boolean;
  onStay: () => void;
  onDiscardAndSwitch: () => void;
}

export function AdminUnsavedLeaveDialog({
  open,
  onStay,
  onDiscardAndSwitch,
}: AdminUnsavedLeaveDialogProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[75] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onStay}
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-unsaved-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-white dark:bg-[#161322] border border-[#E6E3EF] dark:border-[#2C2640] shadow-2xl p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-4 h-4" />
          </div>
          <div>
            <h3
              id="admin-unsaved-title"
              className="text-sm font-semibold text-[#22212A] dark:text-[#F4F3F8]"
            >
              มีการเปลี่ยนแปลงที่ยังไม่ได้กดเซฟ
            </h3>
            <p className="text-xs font-light text-[#6F6B7E] dark:text-[#A19DB2] mt-1 leading-relaxed">
              คุณแก้ไขหรืออัปโหลดรูปภาพไว้ในฉบับร่างแต่ยังไม่ได้กดปุ่ม “กดเซฟยืนยันบันทึกลงเว็บไซต์”
              หากเปลี่ยนหน้าหรือออกตอนนี้ การแก้ไขที่ยังไม่เซฟจะถูกยกเลิก
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={onStay}
            className="h-9 px-3 rounded-xl bg-[#6D4AFF] hover:bg-[#5734E6] text-white text-xs font-semibold cursor-pointer"
          >
            อยู่หน้านี้ต่อเพื่อกดเซฟ
          </button>
          <button
            type="button"
            onClick={onDiscardAndSwitch}
            className="h-9 px-3 rounded-xl border border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 text-xs font-medium hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
          >
            ทิ้งการแก้ไขแล้วดำเนินการต่อ
          </button>
        </div>
      </div>
    </div>
  );
}
