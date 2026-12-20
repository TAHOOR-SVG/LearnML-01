import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { LossSurfaceSpec } from '../algorithms/gradientDescent';

interface GradientSurface3DProps {
  surface: LossSurfaceSpec;
  trail: { x: number; y: number; loss: number }[];
  currentX: number;
  currentY: number;
  currentLoss: number;
  compareTrail?: { x: number; y: number; loss: number }[];
  onFallbackTo2D?: () => void;
}

function detectWebGLSupport(): { supported: boolean; isSoftwareGl: boolean } {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return { supported: false, isSoftwareGl: true };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return { supported: true, isSoftwareGl };
  } catch {
    return { supported: false, isSoftwareGl: true };
  }
}

export const GradientSurface3D: React.FC<GradientSurface3DProps> = ({
  surface,
  trail,
  currentX,
  currentY,
  currentLoss,
  compareTrail,
  onFallbackTo2D,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState(false);

  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const requestRenderRef = useRef<(() => void) | null>(null);
  const sceneObjectsRef = useRef<{
    scene: THREE.Scene;
    surfaceMesh?: THREE.Mesh;
    markerGroup?: THREE.Group;
    trailLine?: THREE.Line;
    compareLine?: THREE.Line;
  } | null>(null);

  const resetCamera = () => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    cam.position.set(5.2, 4.8, 5.4);
    ctrl.target.set(0, 0.8, 0);
    ctrl.update();
    requestRenderRef.current?.();
  };

  useEffect(() => {
    const mount = containerRef.current;
    if (!mount) return;
    const probe = detectWebGLSupport();
    if (!probe.supported) {
      setWebglError(true);
      onFallbackTo2D?.();
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !probe.isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      onFallbackTo2D?.();
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(
      probe.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    const width = mount.clientWidth || 560;
    const height = Math.max(280, Math.min(360, Math.round(width * 0.58)));
    renderer.setSize(width, height);
    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf9faf7);
    scene.fog = new THREE.Fog(0xf9faf7, 11, 24);

    let envRenderTarget: THREE.WebGLRenderTarget | null = null;
    if (!probe.isSoftwareGl) {
      const pmrem = new THREE.PMREMGenerator(renderer);
      envRenderTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = envRenderTarget.texture;
      pmrem.dispose();
    }

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 60);
    camera.position.set(5.2, 4.8, 5.4);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !probe.isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 3.5;
    controls.maxDistance = 14;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.target.set(0, 0.8, 0);
    controls.update();
    controlsRef.current = controls;

    // Warm/cool 3-point studio lighting rig
    const ambientLight = new THREE.AmbientLight(0xffffff, probe.isSoftwareGl ? 0.85 : 0.35);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.35);
    keyLight.position.set(5, 8, 6);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xd1fae5, probe.isSoftwareGl ? 0.65 : 0.35);
    fillLight.position.set(-5, 4, -4);
    scene.add(fillLight);

    const hemiLight = new THREE.HemisphereLight(0xe8f6f0, 0x94c66a, 0.85);
    scene.add(hemiLight);

    const grid = new THREE.GridHelper(6.6, 12, 0x94a3b8, 0xdce4df);
    grid.position.y = -0.02;
    scene.add(grid);

    // Composite 3-part marker group (no single primitive!)
    const markerGroup = new THREE.Group();
    const sphereMat = new THREE.MeshStandardMaterial({
      color: 0xc4ef91,
      roughness: 0.25,
      metalness: 0.1,
    });
    const collarMat = new THREE.MeshStandardMaterial({
      color: 0x086b57,
      roughness: 0.4,
      metalness: 0.55,
    });
    const pinMat = new THREE.MeshStandardMaterial({
      color: 0x14213d,
      roughness: 0.5,
      metalness: 0.3,
    });
    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 16), sphereMat);
    headMesh.position.y = 0.16;
    const collarMesh = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 10, 24), collarMat);
    collarMesh.rotation.x = Math.PI / 2;
    collarMesh.position.y = 0.06;
    const pinMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.015, 0.16, 12), pinMat);
    pinMesh.position.y = 0.08;
    markerGroup.add(headMesh, collarMesh, pinMesh);
    scene.add(markerGroup);

    sceneObjectsRef.current = { scene, markerGroup };

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = window.requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        controls.update();
        renderer.render(scene, camera);
        const done = () => {
          renderBusy = false;
          if (renderDirty && !disposed) requestRender();
        };
        if (probe.isSoftwareGl) frameId = window.setTimeout(done, 16);
        else done();
      });
    };
    requestRenderRef.current = requestRender;

    controls.addEventListener('change', requestRender);
    const onResize = () => {
      if (!mount || disposed) return;
      const w = mount.clientWidth || 560;
      const h = Math.max(280, Math.min(360, Math.round(w * 0.58)));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', onResize);

    // Synchronous initial frame so canvas has content immediately on mount
    renderer.render(scene, camera);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      controls.removeEventListener('change', requestRender);
      controls.dispose();
      envRenderTarget?.dispose();
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh || (obj as THREE.Line).isLine) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material?.dispose();
        }
      });
      renderer.dispose();
      mount.innerHTML = '';
    };
  }, []);

  // Update loss surface geometry + trail + marker whenever state updates
  useEffect(() => {
    const store = sceneObjectsRef.current;
    if (!store) return;
    const { scene, markerGroup } = store;

    if (store.surfaceMesh) {
      scene.remove(store.surfaceMesh);
      store.surfaceMesh.geometry.dispose();
      (store.surfaceMesh.material as THREE.Material).dispose();
    }

    const seg = 38;
    const size = 6;
    const geo = new THREE.PlaneGeometry(size, size, seg, seg);
    geo.rotateX(-Math.PI / 2);
    const posAttr = geo.attributes.position;
    const colors = new Float32Array(posAttr.count * 3);
    const lowColor = new THREE.Color(0xc4ef91);
    const midColor = new THREE.Color(0x086b57);
    const highColor = new THREE.Color(0x14213d);
    const tmpColor = new THREE.Color();

    const heightScale = 0.24;
    for (let i = 0; i < posAttr.count; i++) {
      const gx = posAttr.getX(i);
      const gz = posAttr.getZ(i);
      const rawLoss = surface.evaluate(gx, gz).loss;
      const clampedLoss = Math.max(0, Math.min(14, rawLoss));
      posAttr.setY(i, clampedLoss * heightScale);
      const t = Math.min(1, clampedLoss / 9);
      if (t < 0.45) tmpColor.copy(lowColor).lerp(midColor, t / 0.45);
      else tmpColor.copy(midColor).lerp(highColor, (t - 0.45) / 0.55);
      colors[i * 3] = tmpColor.r;
      colors[i * 3 + 1] = tmpColor.g;
      colors[i * 3 + 2] = tmpColor.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const surfMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.65,
      metalness: 0.08,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    });
    const surfMesh = new THREE.Mesh(geo, surfMat);
    scene.add(surfMesh);
    store.surfaceMesh = surfMesh;

    if (markerGroup) {
      const cx = Math.max(-3.2, Math.min(3.2, currentX));
      const cz = Math.max(-3.2, Math.min(3.2, currentY));
      const cy = Math.max(0, Math.min(14, currentLoss)) * heightScale;
      markerGroup.position.set(cx, cy, cz);
    }

    if (store.trailLine) {
      scene.remove(store.trailLine);
      store.trailLine.geometry.dispose();
      (store.trailLine.material as THREE.Material).dispose();
    }
    if (trail.length >= 2) {
      const pts = trail.map(
        (p) =>
          new THREE.Vector3(
            Math.max(-3.2, Math.min(3.2, p.x)),
            Math.max(0, Math.min(14, p.loss)) * heightScale + 0.04,
            Math.max(-3.2, Math.min(3.2, p.y)),
          ),
      );
      const tGeo = new THREE.BufferGeometry().setFromPoints(pts);
      const tMat = new THREE.LineBasicMaterial({ color: 0x14213d });
      const line = new THREE.Line(tGeo, tMat);
      scene.add(line);
      store.trailLine = line;
    }

    if (store.compareLine) {
      scene.remove(store.compareLine);
      store.compareLine.geometry.dispose();
      (store.compareLine.material as THREE.Material).dispose();
    }
    if (compareTrail && compareTrail.length >= 2) {
      const cPts = compareTrail.map(
        (p) =>
          new THREE.Vector3(
            Math.max(-3.2, Math.min(3.2, p.x)),
            Math.max(0, Math.min(14, p.loss)) * heightScale + 0.06,
            Math.max(-3.2, Math.min(3.2, p.y)),
          ),
      );
      const cGeo = new THREE.BufferGeometry().setFromPoints(cPts);
      const cMat = new THREE.LineBasicMaterial({ color: 0xb45309 });
      const cLine = new THREE.Line(cGeo, cMat);
      scene.add(cLine);
      store.compareLine = cLine;
    }

    requestRenderRef.current?.();
  }, [surface, trail, currentX, currentY, currentLoss, compareTrail]);

  if (webglError) {
    return (
      <div className="rounded-[12px] border border-[#E8C5AB] bg-[#FFF0E3] p-4 text-xs text-[#14213D]">
        WebGL 3D context unavailable on this browser—switch cleanly to the accessible 2D Contour Curve view above.
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#52615D]">
        <span>Drag canvas to orbit · Scroll/pinch to zoom</span>
        <button
          type="button"
          onClick={resetCamera}
          className="px-2.5 py-1 rounded-[7px] border border-[#DCE4DF] bg-white font-bold text-[#14213D] hover:border-[#086B57] cursor-pointer"
        >
          Reset Camera
        </button>
      </div>
      <div
        ref={containerRef}
        className="w-full min-h-[280px] rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] overflow-hidden"
        aria-label="Interactive Three.js 3D gradient descent loss surface"
      />
    </div>
  );
};
