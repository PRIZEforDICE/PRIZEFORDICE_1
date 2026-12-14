import { useCallback, useMemo, useState } from 'react';
import * as THREE from 'three';
import { Calendar, CheckCircle2, ClipboardList, Compass, Sparkles, X } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { ThreeViewport, type SceneInteractable, type ThreeSceneContext } from '../three/ThreeViewport';
import {
  buildNoticeBoard,
  buildPlazaFountain,
  buildZonePavilion,
} from '../three/diceWorldModels';
import { gameAudio } from '../utils/gameAudio';

export function DicePlazaZone() {
  const catalog = useGameStore((s) => s.catalog);
  const save = useGameStore((s) => s.save);
  const setActiveZone = useGameStore((s) => s.setActiveZone);
  const setActiveSubView = useGameStore((s) => s.setActiveSubView);
  const recordProgress = useGameStore((s) => s.recordProgress);
  const grantReward = useGameStore((s) => s.grantReward);
  const claimMissionReward = useGameStore((s) => s.claimMissionReward);
  const pushToast = useGameStore((s) => s.pushToast);

  const [modalMode, setModalMode] = useState<'events' | 'daily-missions' | null>(null);

  const publishedEvents = useMemo(
    () => catalog.events.filter((e) => e.published),
    [catalog.events]
  );
  const dailyMissions = useMemo(
    () => catalog.missions.filter((m) => m.published && m.type === 'daily'),
    [catalog.missions]
  );

  const handleFountainInteract = useCallback(() => {
    const today = new Date().toISOString().slice(0, 10);
    const ok = grantReward({
      claimKey: `plaza-fountain:${today}`,
      source: 'Plaza Fountain Wish',
      xp: 25,
      points: 35,
      note: 'Made a wish at the DICE Plaza Fountain',
    });
    recordProgress('plaza_interact', 1);
    gameAudio.playTreasure();
    pushToast({
      title: ok ? 'อธิษฐานที่น้ำพุ DICE สำเร็จ!' : 'น้ำพุ DICE ส่องแสงทักทายคุณ',
      subtitle: ok ? '+25 XP · +35 DICE Points (วันละ 1 ครั้ง)' : 'สามารถรับพรน้ำพุได้อีกครั้งในวันพรุ่งนี้',
      tone: 'purple',
    });
  }, [grantReward, recordProgress, pushToast]);

  const handleOrbInteract = useCallback(
    (orbKey: string) => {
      const today = new Date().toISOString().slice(0, 10);
      const ok = grantReward({
        claimKey: `plaza-orb:${orbKey}:${today}`,
        source: 'Plaza Starlight Orb',
        xp: 15,
        points: 20,
        note: `Collected Plaza Orb ${orbKey}`,
      });
      recordProgress('plaza_interact', 1);
      gameAudio.playCardFlip();
      pushToast({
        title: ok ? 'เก็บละอองดาวในลานกลางสำเร็จ!' : 'สำรวจจุดประกายดาวแล้ว',
        subtitle: ok ? '+15 XP · +20 DICE Points' : 'ลองเดินสำรวจอาคารรอบลาน Plaza ต่อได้เลย',
        tone: 'sky',
      });
    },
    [grantReward, recordProgress, pushToast]
  );

  const interactables: SceneInteractable[] = useMemo(
    () => [
      {
        id: 'plaza-fountain',
        label: 'น้ำพุลูกเต๋ากลางลาน (รับพรประจำวัน)',
        subtitle: 'อธิษฐานรับ +25 XP & +35 Points วันละครั้ง',
        x: 0,
        z: 0,
        radius: 4.2,
        color: '#6D4AFF',
        onInteract: handleFountainInteract,
      },
      {
        id: 'board-events',
        label: 'บอร์ดประกาศกิจกรรม (Event Board)',
        subtitle: `${publishedEvents.length} กิจกรรมที่กำลังเปิด`,
        x: -4.8,
        z: 3.4,
        radius: 2.8,
        color: '#F472B6',
        onInteract: () => {
          recordProgress('plaza_interact', 1);
          gameAudio.playClick();
          setModalMode('events');
        },
      },
      {
        id: 'board-missions',
        label: 'บอร์ดภารกิจรายวัน (Daily Missions)',
        subtitle: `${dailyMissions.length} ภารกิจประจำวัน`,
        x: 4.8,
        z: 3.4,
        radius: 2.8,
        color: '#38BDF8',
        onInteract: () => {
          recordProgress('plaza_interact', 1);
          gameAudio.playClick();
          setModalMode('daily-missions');
        },
      },
      {
        id: 'portal-fanspace',
        label: 'เข้าสู่ MY FAN SPACE (ห้องส่วนตัว 3 มิติ)',
        subtitle: 'แต่งห้อง วางเฟอร์นิเจอร์ โชว์ Photocard',
        x: -10.5,
        z: -3.5,
        radius: 3.2,
        color: '#8B5CF6',
        onInteract: () => setActiveZone('fan-space'),
      },
      {
        id: 'portal-collection',
        label: 'เข้าสู่ DICE COLLECTION (อัลบั้ม & เปิดซอง)',
        subtitle: 'สะสม Photocard และเปิดซองด้วย DICE Points',
        x: -5.8,
        z: -10.2,
        radius: 3.2,
        color: '#A855F7',
        onInteract: () => setActiveZone('collection'),
      },
      {
        id: 'portal-arcade',
        label: 'เข้าสู่ DICE ARCADE (ศูนย์รวม 5 มินิเกม)',
        subtitle: 'Memory · Quiz · Puzzle · Roll the Dice · Rhythm',
        x: 0,
        z: -11.5,
        radius: 3.2,
        color: '#6D4AFF',
        onInteract: () => setActiveZone('arcade'),
      },
      {
        id: 'portal-adventure',
        label: 'เข้าสู่ DICE ADVENTURE (ผจญภัยล่าสมบัติ)',
        subtitle: 'สำรวจแผนที่ 3 มิติ 3 บท ค้นหาคริสตัลลับ',
        x: 5.8,
        z: -10.2,
        radius: 3.2,
        color: '#0EA5E9',
        onInteract: () => setActiveZone('adventure'),
      },
      {
        id: 'portal-cafe',
        label: 'เข้าสู่ DICE CAFE (คาเฟ่แฟนคลับ)',
        subtitle: 'ตกแต่งบิสโทร จัดเมนู และเสิร์ฟออเดอร์',
        x: 10.5,
        z: -3.5,
        radius: 3.2,
        color: '#EC4899',
        onInteract: () => setActiveZone('cafe'),
      },
      {
        id: 'orb-west',
        label: 'จุดประกายดาวฝั่งตะวันตก',
        subtitle: 'แตะเพื่อรับโบนัสสำรวจลานกลาง',
        x: -7.5,
        z: 7.2,
        radius: 2.3,
        color: '#B9A7FF',
        onInteract: () => handleOrbInteract('west'),
      },
      {
        id: 'orb-east',
        label: 'จุดประกายดาวฝั่งตะวันออก',
        subtitle: 'แตะเพื่อรับโบนัสสำรวจลานกลาง',
        x: 7.5,
        z: 7.2,
        radius: 2.3,
        color: '#F472B6',
        onInteract: () => handleOrbInteract('east'),
      },
    ],
    [
      handleFountainInteract,
      handleOrbInteract,
      publishedEvents.length,
      dailyMissions.length,
      recordProgress,
      setActiveZone,
    ]
  );

  const buildScene = useCallback((ctx: ThreeSceneContext) => {
    const { scene, interactableMeshes } = ctx;

    // Ground plaza disc + walkways
    const grass = new THREE.Mesh(
      new THREE.CylinderGeometry(28, 28, 0.2, 48),
      new THREE.MeshStandardMaterial({ color: '#EAE5FA', roughness: 0.85 })
    );
    grass.position.y = -0.12;
    grass.receiveShadow = true;
    scene.add(grass);

    const centralTile = new THREE.Mesh(
      new THREE.CylinderGeometry(13.5, 13.5, 0.08, 40),
      new THREE.MeshStandardMaterial({ color: '#FAF8FF', roughness: 0.72 })
    );
    centralTile.position.y = -0.02;
    centralTile.receiveShadow = true;
    scene.add(centralTile);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(6.8, 7.25, 48),
      new THREE.MeshStandardMaterial({
        color: '#C7B8FF',
        roughness: 0.6,
        side: THREE.DoubleSide,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    scene.add(ring);

    // Fountain
    const fountain = buildPlazaFountain();
    fountain.userData.interactId = 'plaza-fountain';
    scene.add(fountain);
    interactableMeshes.push(fountain);

    // Notice boards
    const eventBoard = buildNoticeBoard('#F472B6');
    eventBoard.position.set(-4.8, 0, 3.4);
    eventBoard.rotation.y = 0.45;
    eventBoard.userData.interactId = 'board-events';
    scene.add(eventBoard);
    interactableMeshes.push(eventBoard);

    const missionBoard = buildNoticeBoard('#38BDF8');
    missionBoard.position.set(4.8, 0, 3.4);
    missionBoard.rotation.y = -0.45;
    missionBoard.userData.interactId = 'board-missions';
    scene.add(missionBoard);
    interactableMeshes.push(missionBoard);

    // 5 Zone Entrance Pavilions arranged in welcoming crescent
    const pavilions: Array<{
      id: string;
      x: number;
      z: number;
      rotY: number;
      color: string;
      roof: 'dome' | 'gable' | 'prism';
    }> = [
      { id: 'portal-fanspace', x: -10.5, z: -3.5, rotY: 0.9, color: '#8B5CF6', roof: 'gable' },
      { id: 'portal-collection', x: -5.8, z: -10.2, rotY: 0.45, color: '#A855F7', roof: 'prism' },
      { id: 'portal-arcade', x: 0, z: -11.5, rotY: 0, color: '#6D4AFF', roof: 'dome' },
      { id: 'portal-adventure', x: 5.8, z: -10.2, rotY: -0.45, color: '#0EA5E9', roof: 'prism' },
      { id: 'portal-cafe', x: 10.5, z: -3.5, rotY: -0.9, color: '#EC4899', roof: 'gable' },
    ];

    for (const p of pavilions) {
      const building = buildZonePavilion(p.color, p.roof);
      building.position.set(p.x, 0, p.z);
      building.rotation.y = p.rotY;
      building.userData.interactId = p.id;
      scene.add(building);
      interactableMeshes.push(building);
    }

    // Two floating collectible orbs
    const orbGeo = new THREE.OctahedronGeometry(0.45);
    const orbWest = new THREE.Mesh(
      orbGeo,
      new THREE.MeshStandardMaterial({
        color: '#B9A7FF',
        emissive: '#7C5CFF',
        emissiveIntensity: 0.45,
        roughness: 0.18,
      })
    );
    orbWest.position.set(-7.5, 1.0, 7.2);
    orbWest.userData.interactId = 'orb-west';
    scene.add(orbWest);
    interactableMeshes.push(orbWest);

    const orbEast = new THREE.Mesh(
      orbGeo,
      new THREE.MeshStandardMaterial({
        color: '#FBCFE8',
        emissive: '#F472B6',
        emissiveIntensity: 0.45,
        roughness: 0.18,
      })
    );
    orbEast.position.set(7.5, 1.0, 7.2);
    orbEast.userData.interactId = 'orb-east';
    scene.add(orbEast);
    interactableMeshes.push(orbEast);

    // Instanced perimeter pastel trees
    const treePositions: Array<[number, number, number]> = [
      [-14.5, 0, 4],
      [-13.5, 0, 9.5],
      [-10.2, 0, 12.8],
      [14.5, 0, 4],
      [13.5, 0, 9.5],
      [10.2, 0, 12.8],
      [-14.5, 0, -9.5],
      [14.5, 0, -9.5],
      [0, 0, 14.2],
    ];
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.24, 1.2, 8);
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#E4D8CC', roughness: 0.85 });
    const crownGeo = new THREE.ConeGeometry(0.95, 1.85, 8);
    const crownMat = new THREE.MeshStandardMaterial({ color: '#C7B8FF', roughness: 0.72 });

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treePositions.length);
    const dummy = new THREE.Object3D();
    treePositions.forEach(([tx, , tz], idx) => {
      dummy.position.set(tx, 0.6, tz);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      trunks.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(tx, 1.85, tz);
      dummy.scale.setScalar(1 + (idx % 2) * 0.14);
      dummy.updateMatrix();
      crowns.setMatrixAt(idx, dummy.matrix);
    });
    trunks.castShadow = true;
    crowns.castShadow = true;
    scene.add(trunks, crowns);

    const fountainDice = fountain.getObjectByName('fountain-dice');
    ctx.onTick = (elapsed) => {
      if (fountainDice) {
        fountainDice.rotation.y = elapsed * 0.45;
        fountainDice.position.y = 2.55 + Math.sin(elapsed * 1.8) * 0.1;
      }
      orbWest.rotation.y = elapsed * 1.2;
      orbWest.position.y = 1.05 + Math.sin(elapsed * 2.2) * 0.14;
      orbEast.rotation.y = -elapsed * 1.2;
      orbEast.position.y = 1.05 + Math.cos(elapsed * 2.2) * 0.14;
    };
  }, []);

  return (
    <div className="relative flex flex-col gap-4 h-full">
      {/* Compact Plaza Quick Zone Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 bg-white dark:bg-[#161322] border border-[#E6E0F6] dark:border-[#2C2645] rounded-2xl px-4 py-2.5">
        <div className="flex items-center gap-2 text-xs text-[#594F75] dark:text-[#CEC8E6]">
          <Compass className="w-4 h-4 text-[#6D4AFF]" />
          <span className="font-semibold text-[#241F35] dark:text-white">DICE PLAZA</span>
          <span className="hidden sm:inline text-[#7C7594]">
            · เดินด้วย WASD / ลูกศร หรือแตะอาคารเพื่อเข้าแต่ละโซนได้ทันที
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setModalMode('events')}
            className="h-8 px-3 rounded-lg bg-[#FDF2F8] dark:bg-pink-950/40 text-pink-700 dark:text-pink-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90 whitespace-nowrap"
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>ประกาศกิจกรรม ({publishedEvents.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setModalMode('daily-missions')}
            className="h-8 px-3 rounded-lg bg-[#F0F9FF] dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90 whitespace-nowrap"
          >
            <ClipboardList className="w-3.5 h-3.5" />
            <span>ภารกิจรายวัน ({dailyMissions.length})</span>
          </button>
        </div>
      </div>

      {/* Main 3D Plaza Viewport */}
      <div className="relative flex-1 min-h-[440px]">
        <ThreeViewport
          sceneKey="plaza-world"
          settings={save.settings}
          avatarColor={save.avatarColor}
          avatarAccessory={save.avatarAccessory}
          boundsRadius={14}
          initialPlayerPos={{ x: 0, z: 6.2 }}
          skyColor="#F4EFFF"
          fogColor="#EFE8FF"
          interactables={interactables}
          buildScene={buildScene}
        />
      </div>

      {/* Event / Mission Board Modal */}
      {modalMode && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#171426] border border-[#DFD6FF] dark:border-[#342C54] shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#ECE8F7] dark:border-[#2B2542] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#6D4AFF]" />
                <h3 className="text-base font-bold text-[#22212A] dark:text-white">
                  {modalMode === 'events'
                    ? 'Event Announcement Board'
                    : 'Daily Mission Board'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="w-8 h-8 rounded-lg hover:bg-[#F3EEFF] dark:hover:bg-[#251F3E] flex items-center justify-center cursor-pointer"
                aria-label="ปิด"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 max-h-[65vh] overflow-y-auto space-y-3">
              {modalMode === 'events' &&
                publishedEvents.map((evt) => (
                  <div
                    key={evt.id}
                    className="rounded-xl border border-[#ECE7FA] dark:border-[#2E2748] bg-[#FAF8FF] dark:bg-[#1E1A30] p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="text-[11px] font-bold uppercase tracking-wider"
                        style={{ color: evt.accentColor }}
                      >
                        {evt.bonusLabel}
                      </span>
                      <span className="text-[11px] font-mono text-[#7C7594]">
                        {evt.startDate} – {evt.endDate}
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-[#22212A] dark:text-white">
                      {evt.title}
                    </h4>
                    <p className="text-xs text-[#6B6580] dark:text-[#A9A2C2] leading-relaxed">
                      {evt.description}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setModalMode(null);
                        setActiveZone(evt.zoneTarget);
                      }}
                      className="mt-1 h-8 px-3 rounded-lg bg-[#6D4AFF] hover:bg-[#5B39EE] text-white text-xs font-semibold cursor-pointer"
                    >
                      ไปยังโซนกิจกรรม
                    </button>
                  </div>
                ))}

              {modalMode === 'daily-missions' && (
                <>
                  {dailyMissions.map((m) => {
                    const st = save.missionStates[m.id] || {
                      progress: 0,
                      completed: false,
                      claimed: false,
                    };
                    return (
                      <div
                        key={m.id}
                        className="rounded-xl border border-[#ECE7FA] dark:border-[#2E2748] bg-[#FAF8FF] dark:bg-[#1E1A30] p-4 flex items-center justify-between gap-3"
                      >
                        <div className="space-y-1 min-w-0">
                          <p className="text-sm font-bold text-[#22212A] dark:text-white">
                            {m.title}
                          </p>
                          <p className="text-xs text-[#6B6580] dark:text-[#A9A2C2]">
                            {m.description}
                          </p>
                          <p className="text-[11px] font-mono text-[#6D4AFF] dark:text-[#B9A7FF] tabular-nums">
                            ความคืบหน้า: {Math.min(st.progress, m.requirement)}/{m.requirement} · รางวัล +{m.rewardXp} XP, +{m.rewardPoints} Pts
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={!st.completed || st.claimed}
                          onClick={() => claimMissionReward(m)}
                          className={`h-8 px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                            st.claimed
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 cursor-default'
                              : st.completed
                                ? 'bg-[#6D4AFF] hover:bg-[#5B39EE] text-white'
                                : 'bg-[#EFEAFF] dark:bg-[#272142] text-[#8E86A8] cursor-not-allowed'
                          }`}
                        >
                          {st.claimed ? 'รับแล้ว' : st.completed ? 'รับรางวัล' : 'กำลังทำ'}
                        </button>
                      </div>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => {
                      setModalMode(null);
                      setActiveSubView('missions');
                    }}
                    className="w-full h-9 rounded-xl border border-[#DFD6FF] dark:border-[#342C54] text-xs font-semibold text-[#5B3DF5] dark:text-[#C4B5FD] hover:bg-[#F5F1FF] dark:hover:bg-[#221C3A] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>ดูภารกิจทั้งหมดทุกหมวด</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
