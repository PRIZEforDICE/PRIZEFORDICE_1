import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { AlertTriangle, Compass, Monitor, Sparkles } from 'lucide-react';
import { buildPlayerAvatar } from './diceWorldModels';
import { TouchJoystick } from '../components/TouchJoystick';
import type { PlayerSettings } from '../types/gameWorld';

export interface SceneInteractable {
  id: string;
  label: string;
  subtitle?: string;
  x: number;
  z: number;
  radius?: number;
  color?: string;
  onInteract: () => void;
}

export interface ThreeSceneContext {
  scene: THREE.Scene;
  interactableMeshes: THREE.Object3D[];
  onTick?: (elapsedSec: number, deltaSec: number) => void;
}

interface ThreeViewportProps {
  sceneKey: string;
  settings: PlayerSettings;
  avatarColor: string;
  avatarAccessory: 'dice-cap' | 'star-pin' | 'headphones' | 'crown';
  boundsRadius?: number;
  initialPlayerPos?: { x: number; z: number };
  skyColor?: string;
  fogColor?: string;
  cameraOffset?: { x: number; y: number; z: number };
  disablePlayerWalk?: boolean;
  interactables: SceneInteractable[];
  buildScene: (ctx: ThreeSceneContext) => void | (() => void);
}

function disposeObjectTree(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const mat = mesh.material;
    if (Array.isArray(mat)) {
      mat.forEach((m) => {
        disposeMaterialTextures(m);
        m.dispose();
      });
    } else if (mat) {
      disposeMaterialTextures(mat);
      mat.dispose();
    }
  });
}

function disposeMaterialTextures(mat: THREE.Material) {
  const std = mat as THREE.MeshStandardMaterial;
  if (std.map) std.map.dispose();
  if (std.normalMap) std.normalMap.dispose();
  if (std.roughnessMap) std.roughnessMap.dispose();
}

export function ThreeViewport({
  sceneKey,
  settings,
  avatarColor,
  avatarAccessory,
  boundsRadius = 15,
  initialPlayerPos = { x: 0, z: 5 },
  skyColor = '#F3EEFF',
  fogColor = '#EFE8FF',
  cameraOffset = { x: 0, y: 7.5, z: 10.5 },
  disablePlayerWalk = false,
  interactables,
  buildScene,
}: ThreeViewportProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [hoveredLabel, setHoveredLabel] = useState<string | null>(null);
  const [nearbyInteractable, setNearbyInteractable] = useState<SceneInteractable | null>(null);

  const joystickVecRef = useRef({ x: 0, y: 0 });
  const keysPressedRef = useRef<Set<string>>(new Set());
  const interactablesRef = useRef(interactables);
  interactablesRef.current = interactables;

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const nearIdRef = useRef<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const k = e.key.toLowerCase();
      keysPressedRef.current.add(k);
      if ((k === 'e' || k === 'enter' || k === ' ') && nearIdRef.current) {
        const match = interactablesRef.current.find((i) => i.id === nearIdRef.current);
        if (match) {
          e.preventDefault();
          match.onInteract();
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysPressedRef.current.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  useEffect(() => {
    if (settings.mode2DFallback) return;
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      const canvas = document.createElement('canvas');
      const glProbe =
        canvas.getContext('webgl2') ||
        canvas.getContext('webgl') ||
        canvas.getContext('experimental-webgl');
      if (!glProbe) {
        setWebglError('เบราว์เซอร์นี้ไม่รองรับ WebGL กำลังใช้โหมด 2D Interactive แทน');
        return;
      }

      let isSoftwareGl = false;
      try {
        const dbg = (glProbe as WebGLRenderingContext).getExtension('WEBGL_debug_renderer_info');
        const rendererStr = dbg
          ? String((glProbe as WebGLRenderingContext).getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '')
          : '';
        isSoftwareGl = /swiftshader|llvmpipe|software rasterizer|basic render driver/i.test(rendererStr);
      } catch {
        // Ignore probe errors
      }

      const quality = settingsRef.current.graphicsQuality;
      const lowMode = isSoftwareGl || quality === 'low';
      const maxDpr = lowMode ? 1 : quality === 'medium' ? 1.5 : 2;

      renderer = new THREE.WebGLRenderer({
        antialias: !lowMode,
        powerPreference: lowMode ? 'low-power' : 'high-performance',
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
      renderer.setSize(container.clientWidth || 800, container.clientHeight || 520);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.shadowMap.enabled = !lowMode;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const handleContextLost = (e: Event) => {
        e.preventDefault();
        setWebglError('การแสดงผล 3D ถูกพักชั่วคราว สามารถใช้งานต่อในโหมด 2D Interactive หรือโหลดหน้าใหม่ได้');
      };
      const handleContextRestored = () => {
        setWebglError(null);
      };
      renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(skyColor);
      scene.fog = new THREE.FogExp2(fogColor, 0.016);

      const pmrem = new THREE.PMREMGenerator(renderer);
      const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;

      const camera = new THREE.PerspectiveCamera(
        48,
        (container.clientWidth || 800) / Math.max(1, container.clientHeight || 520),
        0.1,
        140
      );
      camera.position.set(
        initialPlayerPos.x + cameraOffset.x,
        cameraOffset.y,
        initialPlayerPos.z + cameraOffset.z
      );

      // 3-point cozy lighting
      const hemi = new THREE.HemisphereLight('#FFF8FF', '#D9CCF7', 0.9);
      scene.add(hemi);

      const sun = new THREE.DirectionalLight('#FFF6EA', 1.45);
      sun.position.set(12, 19, 10);
      sun.castShadow = !lowMode;
      if (!lowMode) {
        sun.shadow.mapSize.set(1024, 1024);
        sun.shadow.camera.near = 2;
        sun.shadow.camera.far = 48;
        sun.shadow.camera.left = -18;
        sun.shadow.camera.right = 18;
        sun.shadow.camera.top = 18;
        sun.shadow.camera.bottom = -18;
        sun.shadow.bias = -0.0005;
      }
      scene.add(sun);

      const fill = new THREE.DirectionalLight('#C8D9FF', 0.45);
      fill.position.set(-10, 8, -12);
      scene.add(fill);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.08;
      controls.maxPolarAngle = Math.PI * 0.46;
      controls.minPolarAngle = 0.25;
      controls.minDistance = 4.5;
      controls.maxDistance = 26;
      controls.target.set(initialPlayerPos.x, 1.0, initialPlayerPos.z);

      const ctx: ThreeSceneContext = {
        scene,
        interactableMeshes: [],
      };
      const customCleanup = buildScene(ctx);

      const player = disablePlayerWalk
        ? null
        : buildPlayerAvatar(avatarColor, avatarAccessory);
      if (player) {
        player.position.set(initialPlayerPos.x, 0, initialPlayerPos.z);
        scene.add(player);
      }

      // Raycasting for hover & click
      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();
      let pointerDownPos = { x: 0, y: 0 };

      const findInteractableFromHits = (hits: THREE.Intersection[]) => {
        for (const hit of hits) {
          let curr: THREE.Object3D | null = hit.object;
          while (curr) {
            if (typeof curr.userData?.interactId === 'string') {
              return interactablesRef.current.find((i) => i.id === curr!.userData.interactId) || null;
            }
            curr = curr.parent;
          }
        }
        return null;
      };

      const updatePointer = (ev: PointerEvent) => {
        if (!renderer) return;
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((ev.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
        pointer.y = -((ev.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
      };

      const onPointerMove = (ev: PointerEvent) => {
        updatePointer(ev);
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(ctx.interactableMeshes, true);
        const found = findInteractableFromHits(hits);
        if (renderer) {
          renderer.domElement.style.cursor = found ? 'pointer' : 'grab';
        }
        setHoveredLabel(found ? found.label : null);
      };

      const onPointerDown = (ev: PointerEvent) => {
        pointerDownPos = { x: ev.clientX, y: ev.clientY };
      };

      const onPointerUp = (ev: PointerEvent) => {
        const moveDist = Math.hypot(ev.clientX - pointerDownPos.x, ev.clientY - pointerDownPos.y);
        if (moveDist > 8) return;
        updatePointer(ev);
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(ctx.interactableMeshes, true);
        const found = findInteractableFromHits(hits);
        if (found) {
          found.onInteract();
        }
      };

      renderer.domElement.addEventListener('pointermove', onPointerMove);
      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      renderer.domElement.addEventListener('pointerup', onPointerUp);

      const handleResize = () => {
        if (!renderer || !container) return;
        const w = container.clientWidth || 800;
        const h = container.clientHeight || 520;
        camera.aspect = w / Math.max(1, h);
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };
      window.addEventListener('resize', handleResize);
      const ro = new ResizeObserver(handleResize);
      ro.observe(container);

      const clock = new THREE.Clock();
      let rafId = 0;
      let disposed = false;
      const forward = new THREE.Vector3();
      const right = new THREE.Vector3();
      const moveVec = new THREE.Vector3();

      const animate = () => {
        if (disposed || !renderer) return;
        const delta = Math.min(0.05, clock.getDelta());
        const elapsed = clock.elapsedTime;

        controls.rotateSpeed = 0.75 * (settingsRef.current.cameraSensitivity || 1);

        if (player) {
          let inputX = joystickVecRef.current.x;
          let inputY = joystickVecRef.current.y;
          const keys = keysPressedRef.current;
          if (keys.has('a') || keys.has('arrowleft')) inputX -= 1;
          if (keys.has('d') || keys.has('arrowright')) inputX += 1;
          if (keys.has('w') || keys.has('arrowup')) inputY -= 1;
          if (keys.has('s') || keys.has('arrowdown')) inputY += 1;

          const mag = Math.hypot(inputX, inputY);
          if (mag > 0.05) {
            const nx = inputX / Math.max(1, mag);
            const ny = inputY / Math.max(1, mag);
            camera.getWorldDirection(forward);
            forward.y = 0;
            forward.normalize();
            right.crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();

            moveVec.set(0, 0, 0);
            moveVec.addScaledVector(right, nx);
            moveVec.addScaledVector(forward, -ny);
            moveVec.normalize();

            const speed = 6.2;
            const prevX = player.position.x;
            const prevZ = player.position.z;
            const nextX = Math.max(-boundsRadius, Math.min(boundsRadius, prevX + moveVec.x * speed * delta));
            const nextZ = Math.max(-boundsRadius, Math.min(boundsRadius, prevZ + moveVec.z * speed * delta));

            player.position.x = nextX;
            player.position.z = nextZ;
            player.rotation.y = Math.atan2(moveVec.x, moveVec.z);

            if (!settingsRef.current.reducedMotion) {
              player.position.y = Math.abs(Math.sin(elapsed * 12)) * 0.08;
            }

            const dx = nextX - prevX;
            const dz = nextZ - prevZ;
            camera.position.x += dx;
            camera.position.z += dz;
            controls.target.set(nextX, 1.0, nextZ);
          } else {
            player.position.y = 0;
          }

          // Proximity check for nearby interactable
          let closest: SceneInteractable | null = null;
          let closestDist = Infinity;
          for (const item of interactablesRef.current) {
            const r = item.radius ?? 2.8;
            const d = Math.hypot(player.position.x - item.x, player.position.z - item.z);
            if (d <= r && d < closestDist) {
              closest = item;
              closestDist = d;
            }
          }
          const nextId = closest?.id ?? null;
          if (nextId !== nearIdRef.current) {
            nearIdRef.current = nextId;
            setNearbyInteractable(closest);
          }
        }

        if (ctx.onTick && !settingsRef.current.reducedMotion) {
          ctx.onTick(elapsed, delta);
        }

        controls.update();
        renderer.render(scene, camera);

        if (isSoftwareGl) {
          setTimeout(() => {
            if (!disposed) rafId = requestAnimationFrame(animate);
          }, 32);
        } else {
          rafId = requestAnimationFrame(animate);
        }
      };

      setWebglError(null);
      rafId = requestAnimationFrame(animate);

      return () => {
        disposed = true;
        cancelAnimationFrame(rafId);
        ro.disconnect();
        window.removeEventListener('resize', handleResize);
        if (renderer) {
          renderer.domElement.removeEventListener('pointermove', onPointerMove);
          renderer.domElement.removeEventListener('pointerdown', onPointerDown);
          renderer.domElement.removeEventListener('pointerup', onPointerUp);
          renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
          renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
        }
        if (typeof customCleanup === 'function') customCleanup();
        controls.dispose();
        disposeObjectTree(scene);
        envTex.dispose();
        pmrem.dispose();
        renderer?.dispose();
        if (container) container.innerHTML = '';
      };
    } catch {
      setWebglError('ไม่สามารถเปิดใช้งาน 3D WebGL บนอุปกรณ์นี้ได้ กำลังสลับเป็นแผนที่ 2D Interactive');
      if (renderer) renderer.dispose();
    }
  }, [
    sceneKey,
    settings.mode2DFallback,
    settings.graphicsQuality,
    avatarColor,
    avatarAccessory,
    boundsRadius,
    skyColor,
    fogColor,
    disablePlayerWalk,
    buildScene,
  ]);

  if (settings.mode2DFallback || webglError) {
    return (
      <div className="relative w-full h-full min-h-[420px] rounded-2xl bg-[#F7F4FF] dark:bg-[#141122] border border-[#E5DFFF] dark:border-[#2C2645] p-5 flex flex-col justify-between overflow-y-auto">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#E7E1FA] dark:border-[#2C2645]">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#5A3DF0] dark:text-[#C4B5FD]">
            <Compass className="w-4 h-4" />
            <span>2D Interactive World View</span>
          </div>
          {webglError && (
            <span className="inline-flex items-center gap-1.5 text-[11px] text-amber-700 dark:text-amber-300">
              <AlertTriangle className="w-3.5 h-3.5" />
              {webglError}
            </span>
          )}
        </div>

        <div className="my-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {interactables.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={item.onInteract}
              className="text-left rounded-xl bg-white dark:bg-[#1B172C] border border-[#E4DDF8] dark:border-[#30284D] hover:border-[#6D4AFF] p-4 space-y-1.5 shadow-xs transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="w-3 h-3 rounded-full shrink-0"
                  style={{ backgroundColor: item.color || '#6D4AFF' }}
                />
                <span className="text-[11px] font-mono text-[#7C7594]">
                  ({Math.round(item.x)}, {Math.round(item.z)})
                </span>
              </div>
              <p className="text-sm font-bold text-[#22212A] dark:text-[#F4F3F8]">{item.label}</p>
              {item.subtitle && (
                <p className="text-xs text-[#777584] dark:text-[#A19DB2]">{item.subtitle}</p>
              )}
            </button>
          ))}
        </div>

        <div className="text-[11px] text-[#777584] dark:text-[#A19DB2] flex items-center gap-1.5">
          <Monitor className="w-3.5 h-3.5" />
          <span>เปิดปิดโหมด 2D/3D ได้ตลอดเวลาในหน้า Settings</span>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full min-h-[420px] rounded-2xl overflow-hidden bg-[#EFEAFF] dark:bg-[#131021] border border-[#E6E0F8] dark:border-[#2A2442]">
      <div ref={containerRef} className="w-full h-full min-h-[420px]" />

      {/* Subtle hover caption */}
      {hoveredLabel && (
        <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1.5 rounded-lg bg-white/95 dark:bg-[#191529]/95 border border-[#DFD6FF] dark:border-[#342C54] shadow-md text-xs font-semibold text-[#3C288F] dark:text-[#E4DBFF] whitespace-nowrap">
          คลิกเพื่อเปิด: {hoveredLabel}
        </div>
      )}

      {/* Nearby Keyboard Prompt (Desktop) */}
      {nearbyInteractable && (
        <div className="hidden lg:flex absolute bottom-4 left-1/2 -translate-x-1/2 z-20 items-center gap-2.5 px-4 py-2 rounded-xl bg-white/95 dark:bg-[#191529]/95 border border-[#DFD6FF] dark:border-[#342C54] shadow-lg">
          <button
            type="button"
            onClick={nearbyInteractable.onInteract}
            className="inline-flex items-center gap-2 text-xs font-bold text-[#4930A8] dark:text-[#E4DBFF] cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#6D4AFF]" />
            <span>{nearbyInteractable.label}</span>
            <kbd className="px-1.5 py-0.5 rounded bg-[#F1ECFF] dark:bg-[#2A2246] text-[10px] font-mono text-[#6D4AFF] dark:text-[#D5C9FF]">
              E / Enter
            </kbd>
          </button>
        </div>
      )}

      {/* Touch Joystick & Action button (Mobile/Tablet) */}
      {!disablePlayerWalk && (
        <TouchJoystick
          onVectorChange={(vec) => {
            joystickVecRef.current = vec;
          }}
          actionLabel={nearbyInteractable?.label}
          onActionPress={() => nearbyInteractable?.onInteract()}
        />
      )}
    </div>
  );
}
