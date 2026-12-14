import { useCallback, useMemo, useState } from 'react';
import * as THREE from 'three';
import {
  Check,
  Eye,
  EyeOff,
  Home,
  LayoutGrid,
  Move,
  Paintbrush,
  Plus,
  RotateCw,
  Save,
  Trash2,
} from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { ThreeViewport, type SceneInteractable, type ThreeSceneContext } from '../three/ThreeViewport';
import { buildFurnitureMesh } from '../three/diceWorldModels';

const WALLPAPER_SWATCHES = [
  { label: 'Lavender Cream', hex: '#F5F1FF' },
  { label: 'Soft Rose', hex: '#FFF0F6' },
  { label: 'Cloud Blue', hex: '#EFF8FF' },
  { label: 'Pure Ivory', hex: '#FAFAFA' },
];

const FLOOR_SWATCHES = [
  { label: 'Pastel Lilac', hex: '#EDE7FA' },
  { label: 'Warm Oak', hex: '#F1E8DC' },
  { label: 'Sky Mist', hex: '#E6F1FC' },
  { label: 'Rose Milk', hex: '#F9EBF2' },
];

export function MyFanSpaceZone() {
  const catalog = useGameStore((s) => s.catalog);
  const save = useGameStore((s) => s.save);
  const placeFurnitureInRoom = useGameStore((s) => s.placeFurnitureInRoom);
  const updatePlacedFurniture = useGameStore((s) => s.updatePlacedFurniture);
  const removePlacedFurniture = useGameStore((s) => s.removePlacedFurniture);
  const buyFurniture = useGameStore((s) => s.buyFurniture);
  const setRoomAppearance = useGameStore((s) => s.setRoomAppearance);
  const saveRoomLayoutPreset = useGameStore((s) => s.saveRoomLayoutPreset);
  const loadRoomLayoutPreset = useGameStore((s) => s.loadRoomLayoutPreset);
  const pushToast = useGameStore((s) => s.pushToast);

  const [editMode, setEditMode] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [selectedInstanceId, setSelectedInstanceId] = useState<string | null>(
    save.room.items[0]?.instanceId ?? null
  );
  const [panelTab, setPanelTab] = useState<'room' | 'shop' | 'decor' | 'layouts'>('room');
  const [layoutNameInput, setLayoutNameInput] = useState('');

  const furnitureById = useMemo(() => {
    const map = new Map(catalog.furniture.map((f) => [f.id, f]));
    return map;
  }, [catalog.furniture]);

  const cardById = useMemo(() => {
    const map = new Map(catalog.photocards.map((c) => [c.id, c]));
    return map;
  }, [catalog.photocards]);

  const ownedCardList = useMemo(
    () =>
      catalog.photocards.filter((c) => (save.ownedCards[c.id] || 0) > 0 && c.published),
    [catalog.photocards, save.ownedCards]
  );

  const selectedPlaced = useMemo(
    () => save.room.items.find((i) => i.instanceId === selectedInstanceId) || null,
    [save.room.items, selectedInstanceId]
  );

  const interactables: SceneInteractable[] = useMemo(
    () =>
      save.room.items.map((placed) => {
        const meta = furnitureById.get(placed.itemId);
        const card = placed.attachedCardId ? cardById.get(placed.attachedCardId) : undefined;
        return {
          id: placed.instanceId,
          label: meta?.title || 'Furniture',
          subtitle: card ? `กำลังจัดแสดงการ์ด: ${card.title}` : meta?.description,
          x: placed.x,
          z: placed.z,
          radius: 2.0,
          color: meta?.accentColor || '#6D4AFF',
          onInteract: () => {
            setSelectedInstanceId(placed.instanceId);
            if (!editMode && !previewMode) {
              pushToast({
                title: meta?.title || 'เฟอร์นิเจอร์',
                subtitle: card
                  ? `จัดแสดง: ${card.title} (${card.rarity})`
                  : 'เปิด Edit Mode เพื่อขยับ หมุน หรือเปลี่ยนของตกแต่งได้',
                tone: 'purple',
              });
            }
          },
        };
      }),
    [save.room.items, furnitureById, cardById, editMode, previewMode, pushToast]
  );

  const sceneKey = useMemo(
    () =>
      `fanspace-${save.room.wallpaperColor}-${save.room.floorTone}-${JSON.stringify(
        save.room.items
      )}`,
    [save.room.wallpaperColor, save.room.floorTone, save.room.items]
  );

  const buildScene = useCallback(
    (ctx: ThreeSceneContext) => {
      const { scene, interactableMeshes } = ctx;

      // Room floor
      const floor = new THREE.Mesh(
        new THREE.BoxGeometry(10.6, 0.25, 10.6),
        new THREE.MeshStandardMaterial({ color: save.room.floorTone, roughness: 0.78 })
      );
      floor.position.y = -0.125;
      floor.receiveShadow = true;
      scene.add(floor);

      // Back wall & left wall (cozy cutaway diorama style)
      const wallMat = new THREE.MeshStandardMaterial({
        color: save.room.wallpaperColor,
        roughness: 0.85,
      });
      const backWall = new THREE.Mesh(new THREE.BoxGeometry(10.6, 4.4, 0.24), wallMat);
      backWall.position.set(0, 2.2, -5.2);
      backWall.receiveShadow = true;
      scene.add(backWall);

      const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.24, 4.4, 10.6), wallMat);
      leftWall.position.set(-5.2, 2.2, 0);
      leftWall.receiveShadow = true;
      scene.add(leftWall);

      // Cozy sunlit window frame on back wall
      const winFrame = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 1.8, 0.12),
        new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.4 })
      );
      winFrame.position.set(0, 2.5, -5.06);
      const winGlass = new THREE.Mesh(
        new THREE.PlaneGeometry(2.3, 1.5),
        new THREE.MeshStandardMaterial({
          color: '#E0F2FE',
          emissive: '#BAE6FD',
          emissiveIntensity: 0.45,
        })
      );
      winGlass.position.set(0, 2.5, -4.98);
      scene.add(winFrame, winGlass);

      // Baseboard trim
      const trimMat = new THREE.MeshStandardMaterial({ color: '#DFD6FF', roughness: 0.6 });
      const backTrim = new THREE.Mesh(new THREE.BoxGeometry(10.4, 0.22, 0.08), trimMat);
      backTrim.position.set(0, 0.11, -5.04);
      const leftTrim = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 10.4), trimMat);
      leftTrim.position.set(-5.04, 0.11, 0);
      scene.add(backTrim, leftTrim);

      // Render placed furniture
      for (const placed of save.room.items) {
        const meta = furnitureById.get(placed.itemId);
        const card = placed.attachedCardId ? cardById.get(placed.attachedCardId) : undefined;
        const mesh = buildFurnitureMesh(meta, card);
        mesh.position.set(placed.x, 0, placed.z);
        mesh.rotation.y = placed.rotationY;
        mesh.userData.interactId = placed.instanceId;
        scene.add(mesh);
        interactableMeshes.push(mesh);
      }
    },
    [save.room.floorTone, save.room.wallpaperColor, save.room.items, furnitureById, cardById]
  );

  const nudgeSelected = (dx: number, dz: number) => {
    if (!selectedPlaced) return;
    updatePlacedFurniture(selectedPlaced.instanceId, {
      x: Number(Math.max(-4.1, Math.min(4.1, selectedPlaced.x + dx)).toFixed(2)),
      z: Number(Math.max(-4.1, Math.min(4.1, selectedPlaced.z + dz)).toFixed(2)),
    });
  };

  return (
    <div className="flex flex-col lg:flex-row gap-4 h-full">
      {/* 3D Room Canvas */}
      <div className="flex-1 flex flex-col gap-3 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-[#161322] border border-[#E6E0F6] dark:border-[#2C2645] rounded-2xl px-4 py-2.5">
          <div className="flex items-center gap-2 text-xs">
            <Home className="w-4 h-4 text-[#6D4AFF]" />
            <span className="font-bold text-[#241F35] dark:text-white">MY FAN SPACE</span>
            <span className="text-[#7C7594] hidden sm:inline">
              · {save.room.items.length} ชิ้นในห้อง
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setPreviewMode(false);
                setEditMode((v) => !v);
              }}
              className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                editMode && !previewMode
                  ? 'bg-[#6D4AFF] text-white'
                  : 'bg-[#F3EEFF] dark:bg-[#241D3D] text-[#4930A8] dark:text-[#D5C9FF]'
              }`}
            >
              <Paintbrush className="w-3.5 h-3.5" />
              <span>{editMode && !previewMode ? 'ปิดโหมดแก้ไข' : 'ตกแต่งห้อง (Edit)'}</span>
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode((v) => !v)}
              className="h-8 px-3 rounded-lg border border-[#E2DAF7] dark:border-[#322952] text-xs font-semibold text-[#5C5375] dark:text-[#CEC8E6] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {previewMode ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>{previewMode ? 'ออกจาก Preview' : 'Preview Mode'}</span>
            </button>
          </div>
        </div>

        <div className="relative flex-1 min-h-[430px]">
          <ThreeViewport
            sceneKey={sceneKey}
            settings={save.settings}
            avatarColor={save.avatarColor}
            avatarAccessory={save.avatarAccessory}
            boundsRadius={4.3}
            initialPlayerPos={{ x: 0, z: 2.6 }}
            cameraOffset={{ x: 4.5, y: 6.2, z: 7.5 }}
            skyColor="#F7F4FF"
            fogColor="#F2ECFF"
            disablePlayerWalk={editMode && !previewMode}
            interactables={interactables}
            buildScene={buildScene}
          />
        </div>
      </div>

      {/* Room Editor Sidebar */}
      {!previewMode && (
        <aside className="w-full lg:w-88 shrink-0 bg-white dark:bg-[#161322] border border-[#E6E0F6] dark:border-[#2C2645] rounded-2xl p-4 flex flex-col gap-4 max-h-[680px] overflow-y-auto">
          <div className="grid grid-cols-4 gap-1 bg-[#F5F2FC] dark:bg-[#211C35] p-1 rounded-xl text-[11px] font-semibold">
            {(
              [
                ['room', 'จัดวาง'],
                ['shop', 'ร้านเฟอร์'],
                ['decor', 'ผนัง/พื้น'],
                ['layouts', 'บันทึก'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setPanelTab(key)}
                className={`py-1.5 rounded-lg cursor-pointer transition-colors ${
                  panelTab === key
                    ? 'bg-white dark:bg-[#312854] text-[#6D4AFF] dark:text-white shadow-xs'
                    : 'text-[#6E6787] dark:text-[#A49DBD]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {panelTab === 'room' && (
            <div className="space-y-4">
              {selectedPlaced ? (
                <div className="rounded-xl bg-[#F8F5FF] dark:bg-[#1F1A33] border border-[#E4DDF8] dark:border-[#322952] p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-[#6D4AFF] dark:text-[#B9A7FF]">
                        กำลังเลือก
                      </p>
                      <p className="text-sm font-bold text-[#22212A] dark:text-white truncate">
                        {furnitureById.get(selectedPlaced.itemId)?.title}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        removePlacedFurniture(selectedPlaced.instanceId);
                        setSelectedInstanceId(null);
                      }}
                      className="w-8 h-8 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-300 flex items-center justify-center cursor-pointer"
                      aria-label="เก็บเข้าคลัง"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Move controls */}
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-medium text-[#6F6887] flex items-center gap-1">
                      <Move className="w-3 h-3" /> ขยับตำแหน่ง (X: {selectedPlaced.x}, Z: {selectedPlaced.z})
                    </p>
                    <div className="grid grid-cols-4 gap-1.5">
                      <button
                        type="button"
                        onClick={() => nudgeSelected(-0.5, 0)}
                        className="h-8 rounded-lg bg-white dark:bg-[#292242] border border-[#E0D8F6] dark:border-[#3A315C] text-xs font-semibold cursor-pointer"
                      >
                        ซ้าย
                      </button>
                      <button
                        type="button"
                        onClick={() => nudgeSelected(0.5, 0)}
                        className="h-8 rounded-lg bg-white dark:bg-[#292242] border border-[#E0D8F6] dark:border-[#3A315C] text-xs font-semibold cursor-pointer"
                      >
                        ขวา
                      </button>
                      <button
                        type="button"
                        onClick={() => nudgeSelected(0, -0.5)}
                        className="h-8 rounded-lg bg-white dark:bg-[#292242] border border-[#E0D8F6] dark:border-[#3A315C] text-xs font-semibold cursor-pointer"
                      >
                        หลัง
                      </button>
                      <button
                        type="button"
                        onClick={() => nudgeSelected(0, 0.5)}
                        className="h-8 rounded-lg bg-white dark:bg-[#292242] border border-[#E0D8F6] dark:border-[#3A315C] text-xs font-semibold cursor-pointer"
                      >
                        หน้า
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      updatePlacedFurniture(selectedPlaced.instanceId, {
                        rotationY: Number((selectedPlaced.rotationY + Math.PI / 4).toFixed(2)),
                      })
                    }
                    className="w-full h-8 rounded-lg bg-white dark:bg-[#292242] border border-[#E0D8F6] dark:border-[#3A315C] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    <span>หมุนเฟอร์นิเจอร์ 45°</span>
                  </button>

                  {furnitureById.get(selectedPlaced.itemId)?.supportsCardDisplay && (
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-[#5E5678] dark:text-[#C5BFDD]">
                        เลือก Photocard ที่วางแสดง
                      </label>
                      <select
                        value={selectedPlaced.attachedCardId || ''}
                        onChange={(e) =>
                          updatePlacedFurniture(selectedPlaced.instanceId, {
                            attachedCardId: e.target.value || undefined,
                          })
                        }
                        className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-[#161322] border border-[#DFD6FF] dark:border-[#342C54] text-xs"
                      >
                        {ownedCardList.map((card) => (
                          <option key={card.id} value={card.id}>
                            {card.title} ({card.rarity})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs text-[#777584] dark:text-[#A19DB2]">
                  แตะเฟอร์นิเจอร์ในห้อง 3 มิติ หรือเลือกจากคลังด้านล่างเพื่อวางเพิ่ม
                </p>
              )}

              <div className="space-y-2">
                <p className="text-xs font-bold text-[#241F35] dark:text-white">
                  วางจากคลังเฟอร์นิเจอร์ของคุณ
                </p>
                <div className="space-y-1.5">
                  {Object.entries(save.ownedFurniture).map(([itemId, qty]) => {
                    const item = furnitureById.get(itemId);
                    if (!item || qty <= 0) return null;
                    const placedCount = save.room.items.filter((i) => i.itemId === itemId).length;
                    return (
                      <div
                        key={itemId}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[#ECE7FA] dark:border-[#2B2542] px-3 py-2"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#22212A] dark:text-white truncate">
                            {item.title}
                          </p>
                          <p className="text-[10px] font-mono text-[#7C7594] tabular-nums">
                            วางอยู่ {placedCount} · มีในคลัง {qty}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={placedCount >= qty}
                          onClick={() => {
                            setEditMode(true);
                            placeFurnitureInRoom(itemId);
                          }}
                          className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                            placedCount >= qty
                              ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                              : 'bg-[#6D4AFF] hover:bg-[#5B39EE] text-white'
                          }`}
                        >
                          <Plus className="w-3 h-3" />
                          <span>วาง</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {panelTab === 'shop' && (
            <div className="space-y-2.5">
              <p className="text-xs text-[#6F6887] dark:text-[#A9A2C2]">
                ปลดล็อกเฟอร์นิเจอร์ใหม่ด้วย DICE Points (คงเหลือ{' '}
                <strong className="font-mono text-[#6D4AFF] dark:text-[#B9A7FF] tabular-nums">
                  {save.dicePoints}
                </strong>{' '}
                Pts)
              </p>
              {catalog.furniture
                .filter((f) => f.published && f.costPoints > 0)
                .map((item) => {
                  const owned = save.ownedFurniture[item.id] || 0;
                  return (
                    <div
                      key={item.id}
                      className="rounded-xl border border-[#ECE7FA] dark:border-[#2B2542] p-3 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-[#22212A] dark:text-white">
                          {item.title}
                        </p>
                        <span className="text-[11px] font-mono font-bold text-[#6D4AFF] dark:text-[#B9A7FF] tabular-nums">
                          {item.costPoints} Pts
                        </span>
                      </div>
                      <p className="text-[11px] text-[#777584] dark:text-[#A19DB2]">
                        {item.description}
                      </p>
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[10px] text-[#7C7594] tabular-nums">
                          มีในคลังแล้ว: {owned}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const res = buyFurniture(item.id);
                            if (!res.ok && res.error) {
                              pushToast({ title: res.error, tone: 'pink' });
                            }
                          }}
                          className="h-7 px-3 rounded-lg bg-[#6D4AFF] hover:bg-[#5B39EE] text-white text-[11px] font-semibold cursor-pointer"
                        >
                          ปลดล็อก
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>
          )}

          {panelTab === 'decor' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <p className="text-xs font-bold text-[#22212A] dark:text-white">สีวอลล์เปเปอร์ผนัง</p>
                <div className="grid grid-cols-2 gap-2">
                  {WALLPAPER_SWATCHES.map((sw) => (
                    <button
                      key={sw.hex}
                      type="button"
                      onClick={() => setRoomAppearance({ wallpaperColor: sw.hex })}
                      className={`p-2 rounded-xl border text-left text-xs flex items-center gap-2 cursor-pointer ${
                        save.room.wallpaperColor === sw.hex
                          ? 'border-[#6D4AFF] bg-[#F5F1FF] dark:bg-[#231C3E]'
                          : 'border-[#EAE5F7] dark:border-[#2C2545]'
                      }`}
                    >
                      <span
                        className="w-5 h-5 rounded-md border border-black/10 shrink-0"
                        style={{ backgroundColor: sw.hex }}
                      />
                      <span className="truncate">{sw.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold text-[#22212A] dark:text-white">โทนสีพื้นห้อง</p>
                <div className="grid grid-cols-2 gap-2">
                  {FLOOR_SWATCHES.map((sw) => (
                    <button
                      key={sw.hex}
                      type="button"
                      onClick={() => setRoomAppearance({ floorTone: sw.hex })}
                      className={`p-2 rounded-xl border text-left text-xs flex items-center gap-2 cursor-pointer ${
                        save.room.floorTone === sw.hex
                          ? 'border-[#6D4AFF] bg-[#F5F1FF] dark:bg-[#231C3E]'
                          : 'border-[#EAE5F7] dark:border-[#2C2545]'
                      }`}
                    >
                      <span
                        className="w-5 h-5 rounded-md border border-black/10 shrink-0"
                        style={{ backgroundColor: sw.hex }}
                      />
                      <span className="truncate">{sw.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {panelTab === 'layouts' && (
            <div className="space-y-3">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={layoutNameInput}
                  onChange={(e) => setLayoutNameInput(e.target.value)}
                  placeholder="ชื่อเลย์เอาต์ใหม่..."
                  className="flex-1 h-9 px-3 rounded-lg border border-[#E0D8F6] dark:border-[#342C54] bg-white dark:bg-[#131020] text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    saveRoomLayoutPreset(layoutNameInput || 'My Cozy Room');
                    setLayoutNameInput('');
                  }}
                  className="h-9 px-3 rounded-lg bg-[#6D4AFF] hover:bg-[#5B39EE] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>บันทึก</span>
                </button>
              </div>

              <div className="space-y-2">
                {save.room.savedLayouts.map((preset) => (
                  <div
                    key={preset.id}
                    className="rounded-xl border border-[#ECE7FA] dark:border-[#2B2542] p-3 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#22212A] dark:text-white truncate">
                        {preset.name}
                      </p>
                      <p className="text-[10px] text-[#7C7594]">
                        {preset.items.length} ชิ้น · {preset.updatedAt.slice(0, 10)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => loadRoomLayoutPreset(preset.id)}
                      className="h-7 px-2.5 rounded-lg bg-[#F1ECFF] dark:bg-[#272044] text-[#5B3DF5] dark:text-[#D5C9FF] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <LayoutGrid className="w-3 h-3" />
                      <span>โหลด</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </aside>
      )}
    </div>
  );
}
