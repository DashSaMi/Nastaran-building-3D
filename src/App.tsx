/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createProceduralTextures } from './scene/textures';
import { createMaterials } from './scene/materials';
import { BuiltFloor, buildTypicalFloor } from './scene/buildFloor';
import { buildParkingFloor } from './scene/buildParking';
import { Collider } from './scene/furniture';
import { TouchControls, TouchLookDelta, TouchMoveInput } from './components/TouchControls';

type FloorId = 'main' | 'parking';

function isNearElevator(x: number, z: number, floorId: FloorId): boolean {
  if (floorId === 'parking') {
    return x >= 7.05 && x <= 12.65 && z >= 9.9 && z <= 12.6;
  }
  return x >= 7.15 && x <= 12.1 && z >= 10.0 && z <= 13.15;
}

const EYE_HEIGHT = 1.65;
const PLAYER_RADIUS = 0.24;
const WALK_SPEED = 2.9;
const SPRINT_SPEED = 4.6;

/** Pre-allocated math helpers for zero per-frame allocations */
const _moveDir = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

function detectSoftwareWebGL(): boolean {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(pointer: coarse)').matches ||
    navigator.maxTouchPoints > 0 ||
    'ontouchstart' in window
  );
}

function getResponsiveFov(width: number, height: number): number {
  return width < height ? 78 : 68;
}

/** Smooth circle-vs-AABB resolution pushing player out along shortest axis */
function resolveCollisions(pos: THREE.Vector3, colliders: Collider[], radius: number) {
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      const closestX = Math.max(c.minX, Math.min(pos.x, c.maxX));
      const closestZ = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        if (distSq > 0.000001) {
          const dist = Math.sqrt(distSq);
          const overlap = radius - dist;
          pos.x += (dx / dist) * overlap;
          pos.z += (dz / dist) * overlap;
        } else {
          // Inside AABB fallback: eject to nearest face
          const dLeft = Math.abs(pos.x - c.minX);
          const dRight = Math.abs(c.maxX - pos.x);
          const dTop = Math.abs(pos.z - c.minZ);
          const dBottom = Math.abs(c.maxZ - pos.z);
          const m = Math.min(dLeft, dRight, dTop, dBottom);
          if (m === dLeft) pos.x = c.minX - radius;
          else if (m === dRight) pos.x = c.maxX + radius;
          else if (m === dTop) pos.z = c.minZ - radius;
          else pos.z = c.maxZ + radius;
        }
      }
    }
  }
}

export default function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const touchMoveRef = useRef<TouchMoveInput>({ x: 0, y: 0 });
  const touchLookDeltaRef = useRef<TouchLookDelta>({ dx: 0, dy: 0 });
  const switchFloorRef = useRef<((target: FloorId) => void) | null>(null);
  const [isTouchDevice, setIsTouchDevice] = useState<boolean>(() => detectTouchDevice());
  const [activeFloor, setActiveFloor] = useState<FloorId>('main');
  const [nearElevator, setNearElevator] = useState<boolean>(false);
  const [transitioning, setTransitioning] = useState<boolean>(false);
  const [transitionLabel, setTransitionLabel] = useState<string>('');

  const handleSelectFloor = useCallback((target: FloorId) => {
    switchFloorRef.current?.(target);
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(pointer: coarse)');
    const sync = () => setIsTouchDevice(detectTouchDevice());
    mq.addEventListener?.('change', sync);
    window.addEventListener('touchstart', sync, { once: true, passive: true });
    return () => {
      mq.removeEventListener?.('change', sync);
      window.removeEventListener('touchstart', sync);
    };
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const touchCapable = detectTouchDevice();

    // --- Renderer ---
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl && !touchCapable,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : touchCapable ? Math.min(window.devicePixelRatio, 1.1) : Math.min(window.devicePixelRatio, 1.5)
    );
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = touchCapable ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    // Scene geometry & sun are static — bake shadows once instead of re-rendering 1000+ meshes every frame!
    renderer.shadowMap.autoUpdate = false;
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    // --- Scene & Daylight Sky Gradient ---
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xcce2f5);
    scene.fog = new THREE.Fog(0xd8e8f5, 28, 95);

    // Subtle procedural sky dome visible outside balconies & light wells
    const skyCanvas = document.createElement('canvas');
    skyCanvas.width = 4;
    skyCanvas.height = 256;
    const skyCtx = skyCanvas.getContext('2d')!;
    const skyGrad = skyCtx.createLinearGradient(0, 0, 0, 256);
    skyGrad.addColorStop(0.0, '#4f91d6');
    skyGrad.addColorStop(0.45, '#9ec9f0');
    skyGrad.addColorStop(0.55, '#eaf2fa');
    skyGrad.addColorStop(1.0, '#d8d4cc');
    skyCtx.fillStyle = skyGrad;
    skyCtx.fillRect(0, 0, 4, 256);
    const skyTex = new THREE.CanvasTexture(skyCanvas);
    skyTex.colorSpace = THREE.SRGBColorSpace;
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(90, 24, 16),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, depthWrite: false })
    );
    skyDome.position.set(9.6, 1.5, 12.6);
    scene.add(skyDome);

    // --- Studio Environment Reflection for crisp metals, chrome, mirrors & glass ---
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.92;
    pmremGenerator.dispose();

    // --- Bright Warm Daytime Lighting Rig (replaces 28 expensive per-room PointLights) ---
    const hemiLight = new THREE.HemisphereLight(0xebf4ff, 0xbaa892, 1.4);
    hemiLight.position.set(9.6, 18, 12.6);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff1d6, 2.35);
    sunLight.position.set(22, 26, 32); // Warm south-east sunlight pouring into balconies & terrace
    sunLight.target.position.set(9.6, 0, 12.6);
    sunLight.castShadow = !isSoftwareGl;
    const shadowSize = touchCapable ? 1024 : 2048;
    sunLight.shadow.mapSize.width = shadowSize;
    sunLight.shadow.mapSize.height = shadowSize;
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 75;
    sunLight.shadow.camera.left = -22;
    sunLight.shadow.camera.right = 22;
    sunLight.shadow.camera.top = 22;
    sunLight.shadow.camera.bottom = -22;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.02;
    scene.add(sunLight);
    scene.add(sunLight.target);

    const fillLight = new THREE.DirectionalLight(0xd7e8ff, 0.95);
    fillLight.position.set(-16, 18, -14); // Soft cool north-west sky bounce
    scene.add(fillLight);

    // --- Build Procedural Textures, PBR Materials & Full Typical Floor ---
    const maxAniso = touchCapable
      ? Math.min(renderer.capabilities.getMaxAnisotropy(), 4)
      : renderer.capabilities.getMaxAnisotropy();
    const textures = createProceduralTextures(maxAniso);
    const mats = createMaterials(textures, isSoftwareGl);
    const mainFloor = buildTypicalFloor(mats, textures, isSoftwareGl, touchCapable);
    let parkingFloor: BuiltFloor | null = null;
    let currentFloor: BuiltFloor = mainFloor;
    let currentFloorId: FloorId = 'main';
    let isSwitching = false;
    let switchTimer = 0;

    scene.add(mainFloor.group);
    if (!isSoftwareGl) {
      renderer.shadowMap.needsUpdate = true;
    }

    const applyLightingPreset = (floorId: FloorId) => {
      if (floorId === 'main') {
        skyDome.visible = true;
        (scene.background as THREE.Color).setHex(0xcce2f5);
        (scene.fog as THREE.Fog).color.setHex(0xd8e8f5);
        (scene.fog as THREE.Fog).near = 28;
        (scene.fog as THREE.Fog).far = 95;
        scene.environmentIntensity = 0.92;
        hemiLight.color.setHex(0xebf4ff);
        hemiLight.groundColor.setHex(0xbaa892);
        hemiLight.intensity = 1.4;
        sunLight.intensity = 2.35;
        sunLight.castShadow = !isSoftwareGl;
        fillLight.intensity = 0.95;
        if (!isSoftwareGl) {
          renderer.shadowMap.needsUpdate = true;
        }
      } else {
        skyDome.visible = false;
        (scene.background as THREE.Color).setHex(0x23272e);
        (scene.fog as THREE.Fog).color.setHex(0x23272e);
        (scene.fog as THREE.Fog).near = 26;
        (scene.fog as THREE.Fog).far = 68;
        scene.environmentIntensity = 0.85;
        hemiLight.color.setHex(0xedf4ff);
        hemiLight.groundColor.setHex(0x888f98);
        hemiLight.intensity = 1.65;
        sunLight.intensity = 0.65;
        sunLight.castShadow = false;
        fillLight.intensity = 1.05;
      }
    };

    // --- First-Person Camera ---
    const initW = container.clientWidth || window.innerWidth;
    const initH = container.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(
      getResponsiveFov(initW, initH),
      initW / initH,
      0.14,
      115
    );
    const playerPos = mainFloor.spawnPosition.clone();
    let yaw = mainFloor.spawnYaw; // Facing East directly at the open stainless Elevator doors
    let pitch = -0.02;
    let bobTime = 0;
    let lastNearElevator = isNearElevator(playerPos.x, playerPos.z, currentFloorId);
    setNearElevator(lastNearElevator);

    const switchToFloor = (target: FloorId) => {
      if (isSwitching || target === currentFloorId) return;
      isSwitching = true;
      setTransitionLabel(
        target === 'parking' ? '▼ پارکینگ · BASEMENT -1 (B1)' : '▲ طبقه تیپ (F1)'
      );
      setTransitioning(true);

      switchTimer = window.setTimeout(() => {
        if (disposed) return;
        scene.remove(currentFloor.group);

        if (target === 'parking') {
          if (!parkingFloor) {
            parkingFloor = buildParkingFloor(mats, isSoftwareGl);
          }
          currentFloor = parkingFloor;
          // Place player cleanly at Basement -1 Elevator Lobby facing the open North elevator door
          playerPos.copy(parkingFloor.spawnPosition);
          yaw = parkingFloor.spawnYaw;
        } else {
          currentFloor = mainFloor;
          // Place player cleanly in Typical Floor West Lobby facing the open West elevator door
          playerPos.copy(mainFloor.spawnPosition);
          yaw = mainFloor.spawnYaw;
        }
        currentFloorId = target;
        scene.add(currentFloor.group);
        applyLightingPreset(target);
        setActiveFloor(target);
        lastNearElevator = isNearElevator(playerPos.x, playerPos.z, currentFloorId);
        setNearElevator(lastNearElevator);

        if (!isSoftwareGl) {
          renderer.compile(scene, camera);
        }

        switchTimer = window.setTimeout(() => {
          if (disposed) return;
          setTransitioning(false);
          isSwitching = false;
        }, 260);
      }, 220);
    };
    switchFloorRef.current = switchToFloor;

    camera.position.copy(playerPos);
    _euler.set(pitch, yaw, 0, 'YXZ');
    camera.quaternion.setFromEuler(_euler);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // --- Input Handling (Silent Pointer Lock + WASD / Arrow Keys + E elevator toggle) ---
    const keys: Record<string, boolean> = {};
    const onKeyDown = (e: KeyboardEvent) => {
      keys[e.code] = true;
      if (e.code === 'KeyE' && !e.repeat && isNearElevator(playerPos.x, playerPos.z, currentFloorId)) {
        switchToFloor(currentFloorId === 'main' ? 'parking' : 'main');
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };
    const onMouseMove = (e: MouseEvent) => {
      if (document.pointerLockElement !== renderer.domElement) return;
      yaw -= (e.movementX || 0) * 0.0022;
      pitch -= (e.movementY || 0) * 0.0022;
      pitch = Math.max(-Math.PI * 0.46, Math.min(Math.PI * 0.46, pitch));
    };
    const onCanvasClick = () => {
      if (detectTouchDevice()) return;
      if (document.pointerLockElement !== renderer.domElement) {
        renderer.domElement.requestPointerLock?.();
      }
    };
    const onResize = () => {
      const w = container.clientWidth || window.visualViewport?.width || window.innerWidth;
      const h = container.clientHeight || window.visualViewport?.height || window.innerHeight;
      camera.fov = getResponsiveFov(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    document.addEventListener('mousemove', onMouseMove);
    renderer.domElement.addEventListener('click', onCanvasClick);
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    window.visualViewport?.addEventListener('resize', onResize);

    // --- Animation Loop with Software-WebGL pacing ---
    let frameId = 0;
    let lastTime = performance.now();
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;

      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.08);
      lastTime = now;

      // Apply accumulated touch look deltas from the right-side look zone
      const lookDelta = touchLookDeltaRef.current;
      if (lookDelta.dx !== 0 || lookDelta.dy !== 0) {
        yaw -= lookDelta.dx * 0.005;
        pitch -= lookDelta.dy * 0.0042;
        pitch = Math.max(-Math.PI * 0.46, Math.min(Math.PI * 0.46, pitch));
        lookDelta.dx = 0;
        lookDelta.dy = 0;
      }

      // Update camera orientation
      _euler.set(pitch, yaw, 0, 'YXZ');
      camera.quaternion.setFromEuler(_euler);

      // Compute horizontal movement vectors (keyboard + analog virtual joystick)
      let fInput = touchMoveRef.current.y;
      let sInput = touchMoveRef.current.x;
      if (keys['KeyW'] || keys['ArrowUp']) fInput += 1;
      if (keys['KeyS'] || keys['ArrowDown']) fInput -= 1;
      if (keys['KeyD'] || keys['ArrowRight']) sInput += 1;
      if (keys['KeyA'] || keys['ArrowLeft']) sInput -= 1;

      const inputLen = Math.hypot(fInput, sInput);
      const isMoving = inputLen > 0.001;

      if (isMoving) {
        _forward.set(-Math.sin(yaw), 0, -Math.cos(yaw));
        _right.crossVectors(_forward, _up).normalize();
        _moveDir
          .set(0, 0, 0)
          .addScaledVector(_forward, fInput)
          .addScaledVector(_right, sInput)
          .normalize();

        const moveFactor = Math.min(1, inputLen);
        const speed = (keys['ShiftLeft'] || keys['ShiftRight'] ? SPRINT_SPEED : WALK_SPEED) * moveFactor;
        playerPos.x += _moveDir.x * speed * dt;
        playerPos.z += _moveDir.z * speed * dt;

        // Smooth circle-vs-AABB sliding collision resolution
        resolveCollisions(playerPos, currentFloor.colliders, PLAYER_RADIUS);

        // Keep safely within active floor footprint
        const b = currentFloor.bounds;
        playerPos.x = Math.max(b.minX, Math.min(b.maxX, playerPos.x));
        playerPos.z = Math.max(b.minZ, Math.min(b.maxZ, playerPos.z));

        const nowNear = isNearElevator(playerPos.x, playerPos.z, currentFloorId);
        if (nowNear !== lastNearElevator) {
          lastNearElevator = nowNear;
          setNearElevator(nowNear);
        }

        bobTime += dt * (speed > WALK_SPEED ? 11.5 : 8.5 * Math.max(0.45, moveFactor));
      }

      const bobOffset = isMoving ? Math.sin(bobTime) * 0.026 : 0;
      camera.position.set(playerPos.x, EYE_HEIGHT + bobOffset, playerPos.z);

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      switchFloorRef.current = null;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      clearTimeout(switchTimer);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      document.removeEventListener('mousemove', onMouseMove);
      renderer.domElement.removeEventListener('click', onCanvasClick);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      window.visualViewport?.removeEventListener('resize', onResize);

      const disposeFloor = (f: BuiltFloor | null) => {
        if (!f) return;
        f.group.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (mesh.geometry) mesh.geometry.dispose();
        });
      };
      disposeFloor(mainFloor);
      disposeFloor(parkingFloor);
      skyTex.dispose();
      envTex.dispose();
      mats.dispose();
      textures.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-sky-200 select-none touch-none">
      <div ref={mountRef} className="h-full w-full" />

      {/* Compact Elevator Floor Panel — only shown near/inside the elevator */}
      {nearElevator && !transitioning && (
        <div
          style={{ top: 'max(1rem, calc(env(safe-area-inset-top) + 0.5rem))' }}
          className="pointer-events-auto fixed left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-2xl border border-amber-400/50 bg-zinc-900/90 px-3 py-2 text-white shadow-xl"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <span className="hidden pr-1 text-[11px] font-medium tracking-wide text-amber-300 sm:inline">
            آسانسور
          </span>
          <button
            type="button"
            onClick={() => handleSelectFloor('main')}
            className={`cursor-pointer rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
              activeFloor === 'main'
                ? 'bg-amber-400 text-zinc-950'
                : 'bg-zinc-800 text-zinc-200 hover:bg-zinc-700'
            }`}
          >
            F1 · طبقه تیپ
          </button>
          <button
            type="button"
            onClick={() => handleSelectFloor('parking')}
            className={`cursor-pointer rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
              activeFloor === 'parking'
                ? 'bg-amber-400 text-zinc-950'
                : 'bg-zinc-800 text-zinc-200 hover:bg-zinc-700'
            }`}
          >
            B1 · پارکینگ و انباری
          </button>
          {!isTouchDevice && (
            <kbd className="ml-0.5 rounded-md border border-zinc-600 bg-zinc-800 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">
              E
            </kbd>
          )}
        </div>
      )}

      {/* Smooth elevator ride fade transition */}
      <div
        className={`pointer-events-none fixed inset-0 z-40 flex items-center justify-center bg-zinc-950 transition-opacity duration-200 ${
          transitioning ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <div className="rounded-2xl border border-amber-400/40 bg-zinc-900 px-6 py-3 text-center text-sm font-semibold text-amber-300 shadow-2xl">
          {transitionLabel}
        </div>
      </div>

      {isTouchDevice && (
        <TouchControls moveRef={touchMoveRef} lookDeltaRef={touchLookDeltaRef} />
      )}
    </div>
  );
}
