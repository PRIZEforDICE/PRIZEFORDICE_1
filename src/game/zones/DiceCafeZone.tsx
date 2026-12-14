import { useCallback, useMemo, useState } from 'react';
import * as THREE from 'three';
import { Coffee, Palette, Sparkles, UtensilsCrossed } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { ThreeViewport, type SceneInteractable, type ThreeSceneContext } from '../three/ThreeViewport';
import { buildFurnitureMesh } from '../three/diceWorldModels';

const TABLE_DECORS = [
  { id: 'vase-lavender', label: 'แจกันดอกลาเวนเดอร์', color: '#A78BFA' },
  { id: 'mini-prism', label: 'คริสตัลตั้งโต๊ะ', color: '#38BDF8' },
  { id: 'candle-pink', label: 'เทียนหอม Soft Pink', color: '#F472B6' },
];

export function DiceCafeZone() {
  const catalog = useGameStore((s) => s.catalog);
  const save = useGameStore((s) => s.save);
  const setCafeTheme = useGameStore((s) => s.setCafeTheme);
  const toggleCafeMenuSelection = useGameStore((s) => s.toggleCafeMenuSelection);
  const setCafeTableDecor = useGameStore((s) => s.setCafeTableDecor);
  const serveCafeOrder = useGameStore((s) => s.serveCafeOrder);

  const [panelTab, setPanelTab] = useState<'orders' | 'menu' | 'theme'>('orders');
  const [orderSeed, setOrderSeed] = useState(0);

  const activeTheme = useMemo(
    () =>
      catalog.cafeThemes.find((t) => t.id === save.cafe.activeThemeId) ||
      catalog.cafeThemes[0],
    [catalog.cafeThemes, save.cafe.activeThemeId]
  );

  const activeMenuItems = useMemo(() => {
    const selected = catalog.cafeMenuDefaults.filter((m) =>
      save.cafe.selectedMenuIds.includes(m.id)
    );
    return selected.length > 0 ? selected : catalog.cafeMenuDefaults.slice(0, 3);
  }, [catalog.cafeMenuDefaults, save.cafe.selectedMenuIds]);

  const currentOrders = useMemo(() => {
    return [0, 1].map((slot) => {
      const item = activeMenuItems[(orderSeed + slot) % activeMenuItems.length];
      return {
        slotId: `order-${slot}`,
        guestName: slot === 0 ? 'PRIZE Guest #1' : 'PRIZE Guest #2',
        item,
      };
    });
  }, [activeMenuItems, orderSeed]);

  const interactables: SceneInteractable[] = useMemo(
    () => [
      {
        id: 'cafe-counter',
        label: 'เคาน์เตอร์บาริสต้า (เสิร์ฟออเดอร์)',
        subtitle: `พร้อมเสิร์ฟ: ${currentOrders[0]?.item?.name || 'Lavender Latte'}`,
        x: 0,
        z: -2.4,
        radius: 2.8,
        color: activeTheme?.accentColor || '#7C5CFF',
        onInteract: () => {
          if (currentOrders[0]?.item) {
            serveCafeOrder(currentOrders[0].item.id);
            setOrderSeed((n) => n + 1);
          }
        },
      },
      {
        id: 'cafe-table-left',
        label: 'โต๊ะบิสโทรฝั่งซ้าย',
        subtitle: `ของตกแต่งโต๊ะ: ${
          TABLE_DECORS.find((d) => d.id === save.cafe.tableDecorId)?.label || 'แจกันดอกไม้'
        }`,
        x: -2.6,
        z: 1.4,
        radius: 2.4,
        color: '#F472B6',
        onInteract: () => {
          if (currentOrders[1]?.item) {
            serveCafeOrder(currentOrders[1].item.id);
            setOrderSeed((n) => n + 1);
          }
        },
      },
      {
        id: 'cafe-table-right',
        label: 'โต๊ะบิสโทรฝั่งขวา',
        subtitle: 'ปรับแต่งธีมและของตกแต่งโต๊ะได้จากแผงด้านข้าง',
        x: 2.6,
        z: 1.4,
        radius: 2.4,
        color: '#38BDF8',
        onInteract: () => setPanelTab('theme'),
      },
    ],
    [activeTheme, currentOrders, save.cafe.tableDecorId, serveCafeOrder]
  );

  const sceneKey = useMemo(
    () => `cafe-${activeTheme?.id}-${save.cafe.tableDecorId}`,
    [activeTheme?.id, save.cafe.tableDecorId]
  );

  const buildScene = useCallback(
    (ctx: ThreeSceneContext) => {
      const { scene, interactableMeshes } = ctx;
      const wallHex = activeTheme?.wallColor || '#F5F0FF';
      const floorHex = activeTheme?.floorColor || '#EADFFE';
      const accentHex = activeTheme?.accentColor || '#7C5CFF';

      // Cafe floor & cutaway walls
      const floor = new THREE.Mesh(
        new THREE.BoxGeometry(11.5, 0.25, 10.5),
        new THREE.MeshStandardMaterial({ color: floorHex, roughness: 0.76 })
      );
      floor.position.y = -0.125;
      floor.receiveShadow = true;
      scene.add(floor);

      const wallMat = new THREE.MeshStandardMaterial({ color: wallHex, roughness: 0.84 });
      const backWall = new THREE.Mesh(new THREE.BoxGeometry(11.5, 4.4, 0.24), wallMat);
      backWall.position.set(0, 2.2, -5.1);
      backWall.receiveShadow = true;
      const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.24, 4.4, 10.5), wallMat);
      leftWall.position.set(-5.6, 2.2, 0);
      leftWall.receiveShadow = true;
      scene.add(backWall, leftWall);

      // Menu signboard on wall
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, 1.3, 0.1),
        new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.4 })
      );
      sign.position.set(0, 2.75, -4.92);
      scene.add(sign);

      // Barista Counter
      const counter = buildFurnitureMesh({
        id: 'cafe-counter-mesh',
        title: 'Counter',
        category: 'cafe',
        costPoints: 0,
        primaryColor: '#FFFFFF',
        accentColor: accentHex,
        modelType: 'cafe-counter',
        width: 2.4,
        depth: 0.9,
        description: '',
        published: true,
      });
      counter.position.set(0, 0, -2.4);
      counter.userData.interactId = 'cafe-counter';
      scene.add(counter);
      interactableMeshes.push(counter);

      // Pastry case beside counter
      const pastry = buildFurnitureMesh({
        id: 'pastry-mesh',
        title: 'Pastry Case',
        category: 'cafe',
        costPoints: 0,
        primaryColor: wallHex,
        accentColor: '#F472B6',
        modelType: 'pastry-case',
        width: 1.5,
        depth: 0.8,
        description: '',
        published: true,
      });
      pastry.position.set(-3.1, 0, -2.6);
      scene.add(pastry);

      // Two Bistro tables with customizable table centerpiece
      const decorColor =
        TABLE_DECORS.find((d) => d.id === save.cafe.tableDecorId)?.color || '#A78BFA';

      const tLeft = buildFurnitureMesh({
        id: 't-left',
        title: 'Table',
        category: 'cafe',
        costPoints: 0,
        primaryColor: '#FFFFFF',
        accentColor: decorColor,
        modelType: 'bistro-table',
        width: 1.1,
        depth: 1.1,
        description: '',
        published: true,
      });
      tLeft.position.set(-2.6, 0, 1.4);
      tLeft.userData.interactId = 'cafe-table-left';
      scene.add(tLeft);
      interactableMeshes.push(tLeft);

      const tRight = buildFurnitureMesh({
        id: 't-right',
        title: 'Table',
        category: 'cafe',
        costPoints: 0,
        primaryColor: '#FFFFFF',
        accentColor: decorColor,
        modelType: 'bistro-table',
        width: 1.1,
        depth: 1.1,
        description: '',
        published: true,
      });
      tRight.position.set(2.6, 0, 1.4);
      tRight.userData.interactId = 'cafe-table-right';
      scene.add(tRight);
      interactableMeshes.push(tRight);
    },
    [activeTheme, save.cafe.tableDecorId]
  );

  return (
    <div className="flex flex-col lg:flex-row gap-4 h-full">
      <div className="flex-1 flex flex-col gap-3 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-[#161322] border border-[#E6E0F6] dark:border-[#2C2645] rounded-2xl px-4 py-2.5">
          <div className="flex items-center gap-2 text-xs">
            <Coffee className="w-4 h-4 text-pink-500" />
            <span className="font-bold text-[#241F35] dark:text-white">DICE CAFE</span>
            <span className="text-[#7C7594] hidden sm:inline">
              · {activeTheme?.name} ({activeTheme?.seasonLabel})
            </span>
          </div>
          <span className="text-xs font-mono text-[#6D4AFF] dark:text-[#B9A7FF] tabular-nums">
            เสิร์ฟแล้ว {save.stats.cafeOrdersServed} ออเดอร์
          </span>
        </div>

        <div className="relative flex-1 min-h-[430px]">
          <ThreeViewport
            sceneKey={sceneKey}
            settings={save.settings}
            avatarColor={save.avatarColor}
            avatarAccessory={save.avatarAccessory}
            boundsRadius={4.6}
            initialPlayerPos={{ x: 0, z: 3.1 }}
            cameraOffset={{ x: 3.8, y: 6.2, z: 7.4 }}
            skyColor={activeTheme?.wallColor || '#F5F0FF'}
            fogColor={activeTheme?.wallColor || '#F5F0FF'}
            interactables={interactables}
            buildScene={buildScene}
          />
        </div>
      </div>

      {/* Cafe Operations Sidebar */}
      <aside className="w-full lg:w-88 shrink-0 bg-white dark:bg-[#161322] border border-[#E6E0F6] dark:border-[#2C2645] rounded-2xl p-4 flex flex-col gap-4">
        <div className="grid grid-cols-3 gap-1 bg-[#F5F2FC] dark:bg-[#211C35] p-1 rounded-xl text-[11px] font-semibold">
          {(
            [
              ['orders', 'เสิร์ฟออเดอร์'],
              ['menu', 'จัดเมนูร้าน'],
              ['theme', 'ธีม & โต๊ะ'],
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

        {panelTab === 'orders' && (
          <div className="space-y-3">
            <p className="text-xs text-[#6F6887] dark:text-[#A9A2C2]">
              รับออเดอร์จากแฟนคลับที่เข้ามาพักผ่อนในคาเฟ่ เพื่อสะสม XP และ DICE Points
            </p>
            {currentOrders.map((ord) => (
              <div
                key={ord.slotId}
                className="rounded-xl border border-[#ECE7FA] dark:border-[#2B2542] bg-[#FAF8FF] dark:bg-[#1E1A30] p-3.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-pink-600 dark:text-pink-300">
                    {ord.guestName}
                  </span>
                  <span className="text-[11px] font-mono text-[#6D4AFF] dark:text-[#B9A7FF] tabular-nums">
                    +{ord.item.rewardXp} XP · +{ord.item.rewardPoints} Pts
                  </span>
                </div>
                <p className="text-sm font-bold text-[#22212A] dark:text-white">{ord.item.name}</p>
                <button
                  type="button"
                  onClick={() => {
                    serveCafeOrder(ord.item.id);
                    setOrderSeed((n) => n + 1);
                  }}
                  className="w-full h-9 rounded-lg bg-[#6D4AFF] hover:bg-[#5B39EE] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>ชงและเสิร์ฟออเดอร์นี้</span>
                </button>
              </div>
            ))}
          </div>
        )}

        {panelTab === 'menu' && (
          <div className="space-y-2.5">
            <p className="text-xs text-[#6F6887] dark:text-[#A9A2C2] flex items-center gap-1.5">
              <UtensilsCrossed className="w-3.5 h-3.5 text-[#6D4AFF]" />
              <span>เลือกเมนูแนะนำประจำร้าน (สูงสุด 4 รายการ)</span>
            </p>
            {catalog.cafeMenuDefaults.map((item) => {
              const active = save.cafe.selectedMenuIds.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleCafeMenuSelection(item.id)}
                  className={`w-full rounded-xl border p-3 text-left flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                    active
                      ? 'border-[#6D4AFF] bg-[#F5F1FF] dark:bg-[#231C3E]'
                      : 'border-[#ECE7FA] dark:border-[#2B2542]'
                  }`}
                >
                  <div>
                    <p className="text-xs font-bold text-[#22212A] dark:text-white">{item.name}</p>
                    <p className="text-[10px] font-mono text-[#7C7594] tabular-nums">
                      +{item.rewardXp} XP · +{item.rewardPoints} Pts
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                      active
                        ? 'bg-[#6D4AFF] text-white'
                        : 'bg-[#F0ECF9] dark:bg-[#2A2344] text-[#6D6585]'
                    }`}
                  >
                    {active ? 'เปิดขาย' : 'เลือก'}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {panelTab === 'theme' && (
          <div className="space-y-4">
            <div className="space-y-2">
              <p className="text-xs font-bold text-[#22212A] dark:text-white flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5 text-[#6D4AFF]" />
                <span>ธีมบรรยากาศคาเฟ่ (Seasonal Themes)</span>
              </p>
              {catalog.cafeThemes.map((t) => {
                const active = t.id === activeTheme?.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setCafeTheme(t.id)}
                    className={`w-full rounded-xl border p-3 text-left flex items-center justify-between gap-2 cursor-pointer ${
                      active
                        ? 'border-[#6D4AFF] bg-[#F5F1FF] dark:bg-[#231C3E]'
                        : 'border-[#ECE7FA] dark:border-[#2B2542]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-5 h-5 rounded-md border border-black/10 shrink-0"
                        style={{ backgroundColor: t.accentColor }}
                      />
                      <div>
                        <p className="text-xs font-bold text-[#22212A] dark:text-white">{t.name}</p>
                        <p className="text-[10px] text-[#7C7594]">{t.seasonLabel}</p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold text-[#22212A] dark:text-white">ของตกแต่งบนโต๊ะ</p>
              <div className="space-y-1.5">
                {TABLE_DECORS.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setCafeTableDecor(d.id)}
                    className={`w-full rounded-xl border px-3 py-2 text-left text-xs flex items-center justify-between cursor-pointer ${
                      save.cafe.tableDecorId === d.id
                        ? 'border-[#6D4AFF] bg-[#F5F1FF] dark:bg-[#231C3E] font-semibold'
                        : 'border-[#ECE7FA] dark:border-[#2B2542]'
                    }`}
                  >
                    <span>{d.label}</span>
                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: d.color }} />
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
