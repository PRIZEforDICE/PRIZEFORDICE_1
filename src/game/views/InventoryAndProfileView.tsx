import { useRef, useState } from 'react';
import {
  Backpack,
  Cloud,
  Download,
  History,
  RotateCcw,
  Save,
  Settings,
  Sliders,
  Upload,
  User,
} from 'lucide-react';
import { useMemberAuth } from '../../context/MemberAuthContext';
import { importSaveJson, exportSaveJson } from '../storage/gameSaveStorage';
import { useGameStore, xpNeededForLevel } from '../store/useGameStore';
import { PhotocardArtwork } from '../components/PhotocardArtwork';

const AVATAR_COLORS = ['#7C5CFF', '#F472B6', '#38BDF8', '#A855F7', '#10B981'];
const ACCESSORIES: Array<{ id: 'dice-cap' | 'star-pin' | 'headphones' | 'crown'; label: string }> = [
  { id: 'dice-cap', label: 'หมวกลูกเต๋า' },
  { id: 'star-pin', label: 'เข็มกลัดดาว' },
  { id: 'headphones', label: 'หูฟังสตูดิโอ' },
  { id: 'crown', label: 'มงกุฎมินิ' },
];

export function InventoryAndProfileView({
  mode,
}: {
  mode: 'inventory' | 'profile' | 'settings';
}) {
  const { memberToken, memberUser } = useMemberAuth();
  const catalog = useGameStore((s) => s.catalog);
  const save = useGameStore((s) => s.save);
  const syncStatus = useGameStore((s) => s.syncStatus);
  const updateProfile = useGameStore((s) => s.updateProfile);
  const updateSettings = useGameStore((s) => s.updateSettings);
  const importSave = useGameStore((s) => s.importSave);
  const resetSave = useGameStore((s) => s.resetSave);
  const syncWithMemberAccount = useGameStore((s) => s.syncWithMemberAccount);
  const setActiveZone = useGameStore((s) => s.setActiveZone);
  const pushToast = useGameStore((s) => s.pushToast);

  const [invTab, setInvTab] = useState<'cards' | 'furniture' | 'cafe'>('cards');
  const [nicknameInput, setNicknameInput] = useState(save.nickname);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const nextLevelXp = xpNeededForLevel(save.level, catalog.settings.xpPerLevelBase);
  const xpPct = Math.min(100, Math.round((save.xp / nextLevelXp) * 100));

  const handleExport = () => {
    const json = exportSaveJson(save);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dice-game-world-save-${save.guestId}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast({ title: 'ดาวน์โหลดไฟล์เซฟ JSON แล้ว', tone: 'purple' });
  };

  const handleImportFile = async (file: File) => {
    try {
      const text = await file.text();
      const validated = importSaveJson(text);
      await importSave(validated);
      setNicknameInput(validated.nickname);
    } catch (err) {
      pushToast({
        title: err instanceof Error ? err.message : 'นำเข้าข้อมูลไม่สำเร็จ',
        tone: 'pink',
      });
    }
  };

  if (mode === 'inventory') {
    const ownedCards = catalog.photocards.filter((c) => (save.ownedCards[c.id] || 0) > 0);
    const ownedFurn = catalog.furniture.filter((f) => (save.ownedFurniture[f.id] || 0) > 0);

    return (
      <div className="space-y-5">
        <div className="bg-white dark:bg-[#161322] border border-[#E6E0F6] dark:border-[#2C2645] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#6D4AFF] dark:text-[#B9A7FF]">
              <Backpack className="w-4 h-4" />
              <span>INVENTORY</span>
            </div>
            <h2 className="text-xl font-bold text-[#22212A] dark:text-white">
              กระเป๋าไอเทมและของสะสมส่วนตัว
            </h2>
          </div>

          <div className="flex items-center gap-1.5">
            {(
              [
                ['cards', `Photocard (${ownedCards.length})`],
                ['furniture', `เฟอร์นิเจอร์ (${ownedFurn.length})`],
                ['cafe', 'ธีมคาเฟ่'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setInvTab(k)}
                className={`h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                  invTab === k
                    ? 'bg-[#6D4AFF] text-white'
                    : 'bg-[#F3EEFF] dark:bg-[#231C3E] text-[#4930A8] dark:text-[#D5C9FF]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {invTab === 'cards' && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {ownedCards.map((c) => (
              <PhotocardArtwork key={c.id} card={c} count={save.ownedCards[c.id]} />
            ))}
          </div>
        )}

        {invTab === 'furniture' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {ownedFurn.map((f) => (
              <div
                key={f.id}
                className="bg-white dark:bg-[#161322] border border-[#E6E0F6] dark:border-[#2C2645] rounded-2xl p-4 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase text-[#6D4AFF] dark:text-[#B9A7FF]">
                    {f.category}
                  </span>
                  <span className="font-mono text-xs font-bold tabular-nums">
                    x{save.ownedFurniture[f.id]}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-[#22212A] dark:text-white">{f.title}</h3>
                <p className="text-xs text-[#777584] dark:text-[#A19DB2]">{f.description}</p>
                <button
                  type="button"
                  onClick={() => setActiveZone('fan-space')}
                  className="h-8 px-3 rounded-lg bg-[#F3EEFF] dark:bg-[#231C3E] text-[#4930A8] dark:text-[#D5C9FF] text-xs font-semibold cursor-pointer"
                >
                  ไปจัดวางใน My Fan Space
                </button>
              </div>
            ))}
          </div>
        )}

        {invTab === 'cafe' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {catalog.cafeThemes.map((t) => (
              <div
                key={t.id}
                className="bg-white dark:bg-[#161322] border border-[#E6E0F6] dark:border-[#2C2645] rounded-2xl p-4 space-y-2"
              >
                <span
                  className="inline-block w-8 h-3 rounded-full"
                  style={{ backgroundColor: t.accentColor }}
                />
                <h3 className="text-sm font-bold text-[#22212A] dark:text-white">{t.name}</h3>
                <p className="text-xs text-[#777584] dark:text-[#A19DB2]">{t.seasonLabel}</p>
                <button
                  type="button"
                  onClick={() => setActiveZone('cafe')}
                  className="h-8 px-3 rounded-lg bg-[#F3EEFF] dark:bg-[#231C3E] text-[#4930A8] dark:text-[#D5C9FF] text-xs font-semibold cursor-pointer"
                >
                  ใช้งานใน DICE CAFE
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (mode === 'settings') {
    return (
      <div className="bg-white dark:bg-[#161322] border border-[#E6E0F6] dark:border-[#2C2645] rounded-2xl p-5 sm:p-6 max-w-2xl mx-auto space-y-6">
        <div className="flex items-center gap-2 pb-3 border-b border-[#ECE8F7] dark:border-[#2B2542]">
          <Settings className="w-5 h-5 text-[#6D4AFF]" />
          <h2 className="text-lg font-bold text-[#22212A] dark:text-white">
            ตั้งค่าการเล่นและกราฟิก (Settings & Controls)
          </h2>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-bold text-[#22212A] dark:text-white">เสียงเอฟเฟกต์และดนตรี</p>
              <p className="text-xs text-[#777584]">เปิด/ปิดเสียงปุ่มกด ทอยเต๋า และจังหวะเพลงในเกม</p>
            </div>
            <input
              type="checkbox"
              checked={save.settings.soundEnabled}
              onChange={(e) => updateSettings({ soundEnabled: e.target.checked })}
              className="w-5 h-5 accent-[#6D4AFF] cursor-pointer"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-semibold">
              <span>ระดับเสียง SFX</span>
              <span className="font-mono tabular-nums">{Math.round(save.settings.sfxVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={save.settings.sfxVolume}
              onChange={(e) => updateSettings({ sfxVolume: Number(e.target.value) })}
              className="w-full accent-[#6D4AFF]"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-semibold">
              <span>ความไวในการหมุนกล้อง (Camera Sensitivity)</span>
              <span className="font-mono tabular-nums">{save.settings.cameraSensitivity.toFixed(1)}x</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={2}
              step={0.1}
              value={save.settings.cameraSensitivity}
              onChange={(e) => updateSettings({ cameraSensitivity: Number(e.target.value) })}
              className="w-full accent-[#6D4AFF]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#22212A] dark:text-white">
              คุณภาพการแสดงผล 3 มิติ (Graphics Quality)
            </label>
            <select
              value={save.settings.graphicsQuality}
              onChange={(e) =>
                updateSettings({
                  graphicsQuality: e.target.value as typeof save.settings.graphicsQuality,
                })
              }
              className="w-full h-10 px-3 rounded-xl border border-[#E2DAF7] dark:border-[#322952] bg-white dark:bg-[#131020] text-xs"
            >
              <option value="auto">Auto (ปรับอัตโนมัติตามอุปกรณ์)</option>
              <option value="high">High (เงาและรายละเอียดเต็มรูปแบบ)</option>
              <option value="medium">Medium (สมดุลลื่นไหล)</option>
              <option value="low">Low (ประหยัดแบตเตอรี่และเครื่องรุ่นเก่า)</option>
            </select>
          </div>

          <div className="flex items-center justify-between gap-4 pt-2 border-t border-[#ECE8F7] dark:border-[#2B2542]">
            <div>
              <p className="text-sm font-bold text-[#22212A] dark:text-white">
                โหมด 2D Interactive สำรอง
              </p>
              <p className="text-xs text-[#777584]">
                เปลี่ยนฉาก 3 มิติเป็นแผนผังการ์ดที่กดโต้ตอบได้ทันทีสำหรับอุปกรณ์ที่ต้องการความเบาสูงสุด
              </p>
            </div>
            <input
              type="checkbox"
              checked={save.settings.mode2DFallback}
              onChange={(e) => updateSettings({ mode2DFallback: e.target.checked })}
              className="w-5 h-5 accent-[#6D4AFF] cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-bold text-[#22212A] dark:text-white">
                ลดการเคลื่อนไหว (Reduced Motion)
              </p>
              <p className="text-xs text-[#777584]">ลดแอนิเมชันลอยตัวของโมเดล 3 มิติ</p>
            </div>
            <input
              type="checkbox"
              checked={save.settings.reducedMotion}
              onChange={(e) => updateSettings({ reducedMotion: e.target.checked })}
              className="w-5 h-5 accent-[#6D4AFF] cursor-pointer"
            />
          </div>
        </div>

        <div className="rounded-xl bg-[#FAF8FF] dark:bg-[#1E1A30] border border-[#ECE7FA] dark:border-[#2E2748] p-4 space-y-2">
          <p className="text-xs font-bold text-[#4930A8] dark:text-[#D5C9FF] flex items-center gap-1.5">
            <Sliders className="w-3.5 h-3.5" />
            <span>คู่มือการควบคุม (Controls Guide)</span>
          </p>
          <ul className="text-xs text-[#6B6580] dark:text-[#A9A2C2] space-y-1">
            <li>• Desktop: เดินด้วย WASD หรือปุ่มลูกศร · ลากเมาส์เพื่อหมุนมุมกล้อง · กด E หรือคลิกที่วัตถุเพื่อโต้ตอบ</li>
            <li>• Mobile / Tablet: ใช้จอยสติ๊กซ้ายล่างเพื่อเดิน · ปัดหน้าจอเพื่อหมุนมุมกล้อง · แตะปุ่ม Action ขวาล่าง</li>
          </ul>
        </div>
      </div>
    );
  }

  // PROFILE & SAVE DATA MODE
  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <div className="bg-white dark:bg-[#161322] border border-[#E6E0F6] dark:border-[#2C2645] rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div
              className="w-14 h-14 rounded-2xl flex items-center justify-center text-white font-bold text-lg shadow-sm"
              style={{ backgroundColor: save.avatarColor }}
            >
              {save.nickname.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#22212A] dark:text-white">{save.nickname}</h2>
              <p className="text-xs font-mono text-[#7C7594] tabular-nums">
                Guest ID: {save.guestId} · Lv.{save.level} ({save.xp}/{nextLevelXp} XP)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => syncWithMemberAccount(memberToken)}
            className="h-9 px-4 rounded-xl bg-[#F3EEFF] dark:bg-[#231C3E] text-[#4930A8] dark:text-[#D5C9FF] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Cloud className="w-3.5 h-3.5" />
            <span>
              {syncStatus === 'syncing'
                ? 'กำลังซิงก์...'
                : memberUser
                  ? `ซิงก์กับบัญชี ${memberUser.displayName}`
                  : 'สำรองข้อมูลโปรไฟล์ขึ้นเซิร์ฟเวอร์'}
            </span>
          </button>
        </div>

        <div className="h-2.5 rounded-full bg-[#EFEAFF] dark:bg-[#262040] overflow-hidden">
          <div className="h-full rounded-full bg-[#6D4AFF]" style={{ width: `${xpPct}%` }} />
        </div>

        {/* Customize Profile */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#5E5678] dark:text-[#C5BFDD]">
              ชื่อตัวละคร (Nickname)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={nicknameInput}
                onChange={(e) => setNicknameInput(e.target.value)}
                maxLength={28}
                className="flex-1 h-9 px-3 rounded-lg border border-[#E2DAF7] dark:border-[#322952] bg-white dark:bg-[#131020] text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  updateProfile({ nickname: nicknameInput });
                  pushToast({ title: 'อัปเดตชื่อเล่นเรียบร้อย', tone: 'purple' });
                }}
                className="h-9 px-3 rounded-lg bg-[#6D4AFF] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#5E5678] dark:text-[#C5BFDD]">
              สีตัวละคร 3 มิติ
            </label>
            <div className="flex items-center gap-2 pt-1">
              {AVATAR_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => updateProfile({ avatarColor: hex })}
                  className={`w-7 h-7 rounded-lg border-2 cursor-pointer ${
                    save.avatarColor === hex ? 'border-[#22212A] dark:border-white scale-110' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: hex }}
                  aria-label={`Color ${hex}`}
                />
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#5E5678] dark:text-[#C5BFDD]">
              เครื่องประดับอวาตาร์
            </label>
            <select
              value={save.avatarAccessory}
              onChange={(e) =>
                updateProfile({
                  avatarAccessory: e.target.value as typeof save.avatarAccessory,
                })
              }
              className="w-full h-9 px-2.5 rounded-lg border border-[#E2DAF7] dark:border-[#322952] bg-white dark:bg-[#131020] text-xs"
            >
              {ACCESSORIES.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'DICE Points', val: save.dicePoints },
          { label: 'การ์ดไม่ซ้ำ', val: Object.keys(save.ownedCards).length },
          { label: 'สมบัติที่พบ', val: save.stats.treasuresFound },
          { label: 'เสิร์ฟคาเฟ่', val: save.stats.cafeOrdersServed },
        ].map((stat) => (
          <div
            key={stat.label}
            className="bg-white dark:bg-[#161322] border border-[#E6E0F6] dark:border-[#2C2645] rounded-2xl p-4"
          >
            <p className="text-[11px] text-[#777584] dark:text-[#A19DB2]">{stat.label}</p>
            <p className="text-xl font-bold font-mono text-[#22212A] dark:text-white tabular-nums mt-1">
              {stat.val}
            </p>
          </div>
        ))}
      </div>

      {/* Save Backup / Import / Reset */}
      <div className="bg-white dark:bg-[#161322] border border-[#E6E0F6] dark:border-[#2C2645] rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-[#22212A] dark:text-white">
          <User className="w-4 h-4 text-[#6D4AFF]" />
          <span>จัดการข้อมูลเซฟ (Save Data Persistence)</span>
        </div>
        <p className="text-xs text-[#777584] dark:text-[#A19DB2]">
          เกมบันทึกข้อมูลลงเบราว์เซอร์อัตโนมัติ (IndexedDB + Local Storage) คุณสามารถส่งออกไฟล์สำรองเพื่อนำไปเล่นต่อบนอุปกรณ์อื่นได้
        </p>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleExport}
            className="h-9 px-4 rounded-xl bg-[#6D4AFF] hover:bg-[#5B39EE] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>ส่งออก Save (.json)</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="h-9 px-4 rounded-xl bg-[#F3EEFF] dark:bg-[#231C3E] text-[#4930A8] dark:text-[#D5C9FF] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>นำเข้า Save (.json)</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleImportFile(f);
              e.target.value = '';
            }}
          />

          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="h-9 px-4 rounded-xl border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>รีเซ็ตข้อมูลเกม</span>
          </button>
        </div>
      </div>

      {/* Reward Ledger */}
      <div className="bg-white dark:bg-[#161322] border border-[#E6E0F6] dark:border-[#2C2645] rounded-2xl p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-bold text-[#22212A] dark:text-white">
          <History className="w-4 h-4 text-[#6D4AFF]" />
          <span>ประวัติการได้รับ XP & DICE Points ล่าสุด</span>
        </div>
        <div className="space-y-2 max-h-56 overflow-y-auto">
          {save.rewardHistory.map((tx) => (
            <div
              key={tx.id}
              className="flex items-center justify-between gap-2 text-xs py-2 border-b last:border-b-0 border-[#F0ECF9] dark:border-[#252038]"
            >
              <div className="min-w-0">
                <p className="font-semibold text-[#22212A] dark:text-white truncate">{tx.source}</p>
                <p className="text-[10px] text-[#7C7594] truncate">{tx.note}</p>
              </div>
              <span className="font-mono font-semibold text-[#6D4AFF] dark:text-[#B9A7FF] whitespace-nowrap tabular-nums">
                {tx.xpDelta > 0 ? `+${tx.xpDelta} XP ` : ''}
                {tx.pointsDelta >= 0 ? `+${tx.pointsDelta}` : tx.pointsDelta} Pts
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Confirm Reset Dialog */}
      {confirmResetOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#171426] border border-rose-200 dark:border-rose-900 p-5 space-y-4 shadow-2xl">
            <h3 className="text-base font-bold text-[#22212A] dark:text-white">
              ยืนยันการรีเซ็ตข้อมูลเกม?
            </h3>
            <p className="text-xs text-[#6B6580] dark:text-[#A9A2C2]">
              ข้อมูลเลเวล การ์ด เฟอร์นิเจอร์ และสถิติทั้งหมดในเครื่องนี้จะถูกล้างและเริ่มต้นใหม่ทั้งหมด
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="h-9 px-4 rounded-lg border border-[#E2DAF7] dark:border-[#322952] text-xs font-semibold cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() => {
                  void resetSave();
                  setConfirmResetOpen(false);
                }}
                className="h-9 px-4 rounded-lg bg-rose-600 text-white text-xs font-bold cursor-pointer"
              >
                ยืนยันรีเซ็ต
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
