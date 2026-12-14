import { useCallback, useMemo, useState } from 'react';
import * as THREE from 'three';
import { BookOpen, Compass, Lock, Sparkles, CheckCircle2 } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { ThreeViewport, type SceneInteractable, type ThreeSceneContext } from '../three/ThreeViewport';

const TREASURE_SPOTS: Array<{ id: string; label: string; x: number; z: number }> = [
  { id: 'crystal-nw', label: 'Starlight Crystal (ทิศเหนือ)', x: -8.5, z: -7.5 },
  { id: 'crystal-ne', label: 'Echo Gem (ทิศตะวันออก)', x: 8.8, z: -5.8 },
  { id: 'crystal-sw', label: 'Harmony Prism (ทิศตะวันตก)', x: -7.2, z: 6.8 },
  { id: 'crystal-se', label: 'Memory Cube (ทิศใต้)', x: 7.4, z: 7.2 },
];

export function DiceAdventureZone() {
  const catalog = useGameStore((s) => s.catalog);
  const save = useGameStore((s) => s.save);
  const selectedMapId = useGameStore((s) => s.selectedAdventureMapId);
  const setSelectedAdventureMapId = useGameStore((s) => s.setSelectedAdventureMapId);
  const collectAdventureTreasure = useGameStore((s) => s.collectAdventureTreasure);
  const visitAdventureChapter = useGameStore((s) => s.visitAdventureChapter);
  const pushToast = useGameStore((s) => s.pushToast);

  const [storyOpen, setStoryOpen] = useState(false);

  const publishedMaps = useMemo(
    () => catalog.adventureMaps.filter((m) => m.published),
    [catalog.adventureMaps]
  );

  const activeMap = useMemo(
    () => publishedMaps.find((m) => m.id === selectedMapId) || publishedMaps[0],
    [publishedMaps, selectedMapId]
  );

  const mapId = activeMap?.id || 'map-starlight-meadow';
  const collectedInMap = useMemo(
    () =>
      TREASURE_SPOTS.filter((spot) =>
        save.adventure.collectedTreasureIds.includes(`${mapId}:${spot.id}`)
      ),
    [save.adventure.collectedTreasureIds, mapId]
  );

  const interactables: SceneInteractable[] = useMemo(() => {
    const spots: SceneInteractable[] = TREASURE_SPOTS.map((spot) => {
      const done = save.adventure.collectedTreasureIds.includes(`${mapId}:${spot.id}`);
      return {
        id: spot.id,
        label: done ? `${spot.label} (เก็บแล้ว)` : `เก็บสมบัติ: ${spot.label}`,
        subtitle: done ? 'สำรวจแล้ว' : 'แตะหรือกด E เพื่อรับ +35 XP และ +55 Points',
        x: spot.x,
        z: spot.z,
        radius: 2.6,
        color: done ? '#94A3B8' : activeMap?.accentColor || '#38BDF8',
        onInteract: () => {
          const collectedNow = collectAdventureTreasure(mapId, spot.id);
          if (!collectedNow) {
            pushToast({ title: 'เก็บคริสตัลจุดนี้ไปแล้ว', tone: 'sky' });
          }
        },
      };
    });

    spots.push({
      id: 'story-shrine',
      label: `แท่นศิลาเรื่องราว (${activeMap?.chapterLabel || 'Chapter'})`,
      subtitle: 'อ่านเรื่องราวประจำด่านผจญภัย',
      x: 0,
      z: -3.2,
      radius: 2.8,
      color: activeMap?.accentColor || '#7C5CFF',
      onInteract: () => {
        visitAdventureChapter(mapId);
        setStoryOpen(true);
      },
    });
    return spots;
  }, [
    save.adventure.collectedTreasureIds,
    mapId,
    activeMap,
    collectAdventureTreasure,
    visitAdventureChapter,
    pushToast,
  ]);

  const sceneKey = useMemo(
    () => `adv-${mapId}-${collectedInMap.length}`,
    [mapId, collectedInMap.length]
  );

  const buildScene = useCallback(
    (ctx: ThreeSceneContext) => {
      const { scene, interactableMeshes } = ctx;
      const accent = activeMap?.accentColor || '#7C5CFF';
      const groundHex = activeMap?.groundColor || '#DCE4FA';

      const terrain = new THREE.Mesh(
        new THREE.CylinderGeometry(24, 24, 0.4, 48),
        new THREE.MeshStandardMaterial({ color: groundHex, roughness: 0.85 })
      );
      terrain.position.y = -0.2;
      terrain.receiveShadow = true;
      scene.add(terrain);

      // Central story shrine
      const shrineGroup = new THREE.Group();
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(1.8, 2.2, 0.35, 16),
        new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.65 })
      );
      base.position.y = 0.175;
      const obelisk = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.9),
        new THREE.MeshStandardMaterial({
          color: accent,
          emissive: accent,
          emissiveIntensity: 0.35,
          roughness: 0.25,
        })
      );
      obelisk.position.y = 1.65;
      shrineGroup.add(base, obelisk);
      shrineGroup.position.set(0, 0, -3.2);
      shrineGroup.userData.interactId = 'story-shrine';
      scene.add(shrineGroup);
      interactableMeshes.push(shrineGroup);

      // Decorative rocks/pillars (InstancedMesh)
      const rockCoords: Array<[number, number]> = [
        [-11, -3],
        [-10, 4],
        [-4, -10],
        [4, -10],
        [10, -3],
        [11, 5],
        [-3, 10],
        [3, 10],
      ];
      const rockGeo = new THREE.DodecahedronGeometry(0.95);
      const rockMat = new THREE.MeshStandardMaterial({ color: '#ECE7FB', roughness: 0.82 });
      const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCoords.length);
      const dummy = new THREE.Object3D();
      rockCoords.forEach(([rx, rz], i) => {
        dummy.position.set(rx, 0.55, rz);
        dummy.rotation.set(i * 0.4, i * 0.8, 0);
        dummy.scale.setScalar(0.8 + (i % 3) * 0.25);
        dummy.updateMatrix();
        rocks.setMatrixAt(i, dummy.matrix);
      });
      rocks.castShadow = true;
      scene.add(rocks);

      // Treasure crystals
      const floatingMeshes: THREE.Mesh[] = [];
      for (const spot of TREASURE_SPOTS) {
        const done = save.adventure.collectedTreasureIds.includes(`${mapId}:${spot.id}`);
        const g = new THREE.Group();
        const ped = new THREE.Mesh(
          new THREE.CylinderGeometry(0.6, 0.72, 0.28, 12),
          new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.7 })
        );
        ped.position.y = 0.14;
        g.add(ped);

        const crystal = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.45),
          new THREE.MeshStandardMaterial({
            color: done ? '#CBD5E1' : accent,
            emissive: done ? '#94A3B8' : accent,
            emissiveIntensity: done ? 0.1 : 0.5,
            roughness: 0.2,
          })
        );
        crystal.position.y = 1.05;
        g.add(crystal);
        floatingMeshes.push(crystal);

        g.position.set(spot.x, 0, spot.z);
        g.userData.interactId = spot.id;
        scene.add(g);
        interactableMeshes.push(g);
      }

      ctx.onTick = (elapsed) => {
        obelisk.rotation.y = elapsed * 0.6;
        obelisk.position.y = 1.65 + Math.sin(elapsed * 2) * 0.12;
        floatingMeshes.forEach((m, i) => {
          m.rotation.y = elapsed * 1.1 + i;
          m.position.y = 1.05 + Math.sin(elapsed * 2.4 + i) * 0.12;
        });
      };
    },
    [activeMap, mapId, save.adventure.collectedTreasureIds]
  );

  return (
    <div className="flex flex-col gap-4 h-full">
      {/* Adventure Chapter Selector Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#161322] border border-[#E6E0F6] dark:border-[#2C2645] rounded-2xl px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#241F35] dark:text-white mr-1">
            <Compass className="w-4 h-4 text-sky-500" />
            <span>DICE ADVENTURE</span>
          </div>
          {publishedMaps.map((m) => {
            const unlocked = save.level >= m.unlockLevel || save.adventure.unlockedMapIds.includes(m.id);
            const active = m.id === mapId;
            return (
              <button
                key={m.id}
                type="button"
                disabled={!unlocked}
                onClick={() => setSelectedAdventureMapId(m.id)}
                className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#6D4AFF] text-white'
                    : unlocked
                      ? 'bg-[#F3EEFF] dark:bg-[#231C3D] text-[#4930A8] dark:text-[#D5C9FF]'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                }`}
              >
                {!unlocked && <Lock className="w-3 h-3" />}
                <span>{m.title}</span>
                {!unlocked && <span className="text-[10px]">(Lv.{m.unlockLevel})</span>}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-mono font-semibold text-[#6D4AFF] dark:text-[#B9A7FF] tabular-nums">
            สมบัติ {collectedInMap.length}/{TREASURE_SPOTS.length}
          </span>
          <button
            type="button"
            onClick={() => setStoryOpen(true)}
            className="h-8 px-3 rounded-lg bg-[#F0F9FF] dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>เนื้อเรื่องบทนี้</span>
          </button>
        </div>
      </div>

      {/* 3D Adventure Map Viewport */}
      <div className="relative flex-1 min-h-[430px]">
        <ThreeViewport
          sceneKey={sceneKey}
          settings={save.settings}
          avatarColor={save.avatarColor}
          avatarAccessory={save.avatarAccessory}
          boundsRadius={12.5}
          initialPlayerPos={{ x: 0, z: 5.5 }}
          skyColor={activeMap?.skyColor || '#E9E2FF'}
          fogColor={activeMap?.skyColor || '#E9E2FF'}
          interactables={interactables}
          buildScene={buildScene}
        />
      </div>

      {/* Story Modal */}
      {storyOpen && activeMap && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#171426] border border-[#DFD6FF] dark:border-[#342C54] p-5 space-y-4 shadow-2xl">
            <div className="space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                {activeMap.chapterLabel}
              </p>
              <h3 className="text-lg font-bold text-[#22212A] dark:text-white">{activeMap.title}</h3>
              <p className="text-xs text-[#777584] dark:text-[#A19DB2]">{activeMap.subtitle}</p>
            </div>
            <div className="space-y-2.5 rounded-xl bg-[#FAF8FF] dark:bg-[#201B34] p-4 border border-[#ECE7FA] dark:border-[#30284D]">
              {activeMap.storyLines.map((line, i) => (
                <p key={i} className="text-xs sm:text-sm text-[#352F4B] dark:text-[#E5E0F5] leading-relaxed">
                  {line}
                </p>
              ))}
            </div>
            <div className="flex items-center justify-between pt-1">
              <span className="inline-flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                เก็บคริสตัลแล้ว {collectedInMap.length}/{TREASURE_SPOTS.length}
              </span>
              <button
                type="button"
                onClick={() => setStoryOpen(false)}
                className="h-9 px-4 rounded-lg bg-[#6D4AFF] hover:bg-[#5B39EE] text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>ออกสำรวจต่อ</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
