import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type {
  BedSize,
  ComputedDimensions,
  LidHandleSettings,
  LidType,
  MeshPartData,
  ViewMode,
} from '../types/cad';

interface Viewport3DProps {
  parts: MeshPartData[];
  dimensions: ComputedDimensions;
  hasLid: boolean;
  lidType: LidType;
  lidHandle: LidHandleSettings;
  onMoveHandle: (offsetX: number, offsetY: number) => void;
  viewMode: ViewMode;
  theme: 'dark' | 'light';
  onViewModeChange: (mode: ViewMode) => void;
  totalVolumeMm3: number;
  buildTimeMs: number;
  isBuilding: boolean;
  bedSize: BedSize;
  onBedSizeChange: (size: BedSize) => void;
  error?: string;
}

export const Viewport3D: React.FC<Viewport3DProps> = ({
  parts,
  dimensions,
  hasLid,
  lidType,
  lidHandle,
  onMoveHandle,
  viewMode,
  theme,
  onViewModeChange,
  totalVolumeMm3,
  buildTimeMs,
  isBuilding,
  bedSize,
  onBedSizeChange,
  error,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const modelGroupRef = useRef<THREE.Group | null>(null);
  const bedGroupRef = useRef<THREE.Group | null>(null);
  const dimsGroupRef = useRef<THREE.Group | null>(null);
  const snapGroupRef = useRef<THREE.Group | null>(null);
  const bboxHelperRef = useRef<THREE.Box3Helper | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);
  const draggingHandleRef = useRef(false);
  const handlePlaneZRef = useRef(0);

  const [xrayMode, setXrayMode] = useState(false);
  const [showDims3D, setShowDims3D] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(
      45,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.5,
      3000
    );
    camera.up.set(0, 0, 1);
    camera.position.set(170, -180, 145);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = false;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(0, 0, 25);
    controls.update();
    controlsRef.current = controls;

    // Wielopunktowe oświetlenie CAD — dobrze doświetla wnętrze pudełka i dno
    const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x334155, 0.85);
    hemiLight.position.set(0, 0, 200);
    scene.add(hemiLight);

    const topLight = new THREE.DirectionalLight(0xffffff, 0.85);
    topLight.position.set(40, -60, 320);
    scene.add(topLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 0.75);
    keyLight.position.set(180, -220, 200);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xbfdbfe, 0.5);
    fillLight.position.set(-200, 200, 150);
    scene.add(fillLight);

    const modelGroup = new THREE.Group();
    scene.add(modelGroup);
    modelGroupRef.current = modelGroup;

    const bedGroup = new THREE.Group();
    scene.add(bedGroup);
    bedGroupRef.current = bedGroup;

    const dimsGroup = new THREE.Group();
    scene.add(dimsGroup);
    dimsGroupRef.current = dimsGroup;

    const snapGroup = new THREE.Group();
    scene.add(snapGroup);
    snapGroupRef.current = snapGroup;

    let animId = 0;
    const animate = () => {
      animId = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    return () => {
      cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  useEffect(() => {
    const bedGroup = bedGroupRef.current;
    if (!bedGroup) return;

    while (bedGroup.children.length > 0) {
      const child = bedGroup.children.pop()!;
      if (child instanceof THREE.GridHelper) {
        child.geometry.dispose();
        if (Array.isArray(child.material)) {
          child.material.forEach((m) => m.dispose());
        } else {
          child.material.dispose();
        }
      }
    }

    const size = bedSize === 'none' ? 200 : Number(bedSize);
    const divisions = Math.max(10, Math.round(size / 10));
    const secondaryGrid = theme === 'light' ? 0xcbd5e1 : 0x1e293b;
    const grid = new THREE.GridHelper(
      size,
      divisions,
      bedSize === 'none' ? (theme === 'light' ? 0x94a3b8 : 0x334155) : 0x3b82f6,
      secondaryGrid
    );
    grid.rotation.x = Math.PI / 2;
    bedGroup.add(grid);
  }, [bedSize, theme]);

  useEffect(() => {
    const modelGroup = modelGroupRef.current;
    const scene = sceneRef.current;
    if (!modelGroup || !scene) return;

    while (modelGroup.children.length > 0) {
      const child = modelGroup.children.pop()!;
      if (child instanceof THREE.Mesh || child instanceof THREE.LineSegments) {
        child.geometry.dispose();
        if (Array.isArray(child.material)) {
          child.material.forEach((m) => m.dispose());
        } else {
          child.material.dispose();
        }
      }
    }

    if (bboxHelperRef.current) {
      scene.remove(bboxHelperRef.current);
      bboxHelperRef.current.dispose();
      bboxHelperRef.current = null;
    }

    if (parts.length === 0) return;

    for (const part of parts) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(part.positions, 3));
      geometry.setIndex(new THREE.BufferAttribute(part.indices, 1));
      geometry.computeVertexNormals();

      const material = new THREE.MeshStandardMaterial({
        color: new THREE.Color(part.color),
        roughness: 0.52,
        metalness: 0.05,
        transparent: xrayMode,
        opacity: xrayMode ? 0.58 : 1.0,
        depthWrite: !xrayMode,
      });

      const mesh = new THREE.Mesh(geometry, material);
      mesh.userData = { partName: part.name };
      modelGroup.add(mesh);

      // Wyraźne krawędzie CAD (zwiększają czytelność wnętrza, progu, przegród i wzorów)
      const edgesGeo = new THREE.EdgesGeometry(geometry, 26);
      const edgesMat = new THREE.LineBasicMaterial({
        color: 0x0f172a,
        transparent: true,
        opacity: xrayMode ? 0.65 : 0.42,
      });
      const edges = new THREE.LineSegments(edgesGeo, edgesMat);
      modelGroup.add(edges);
    }

    const box = new THREE.Box3().setFromObject(modelGroup);
    if (!box.isEmpty()) {
      const helper = new THREE.Box3Helper(box, new THREE.Color(0x64748b));
      scene.add(helper);
      bboxHelperRef.current = helper;
    }
  }, [parts, xrayMode]);

  // Opcjonalne linie i etykiety wymiarów bezpośrednio na modelu 3D
  useEffect(() => {
    const dimsGroup = dimsGroupRef.current;
    if (!dimsGroup) return;

    while (dimsGroup.children.length > 0) {
      const child = dimsGroup.children.pop()!;
      if (child instanceof THREE.Line) {
        child.geometry.dispose();
        if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
        else child.material.dispose();
      } else if (child instanceof THREE.Sprite) {
        child.material.map?.dispose();
        child.material.dispose();
      }
    }

    if (!showDims3D || parts.length === 0) return;

    const w = dimensions.outerWidth;
    const d = dimensions.outerDepth;
    const h = dimensions.outerHeight;
    const pad = 10;

    const addDimensionLine = (
      p1: [number, number, number],
      p2: [number, number, number],
      labelText: string,
      colorHex: number
    ) => {
      const pts = [new THREE.Vector3(...p1), new THREE.Vector3(...p2)];
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({ color: colorHex });
      dimsGroup.add(new THREE.Line(geo, mat));

      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 64;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.strokeStyle = '#' + colorHex.toString(16).padStart(6, '0');
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(8, 8, 240, 48, 12);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 24px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(labelText, 128, 33);
      }

      const texture = new THREE.CanvasTexture(canvas);
      const spriteMat = new THREE.SpriteMaterial({ map: texture, depthTest: false });
      const sprite = new THREE.Sprite(spriteMat);
      sprite.position.set((p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2, (p1[2] + p2[2]) / 2 + 4);
      sprite.scale.set(28, 7, 1);
      dimsGroup.add(sprite);
    };

    // Szerokość (X) z przodu
    addDimensionLine([-w / 2, -d / 2 - pad, 0.5], [w / 2, -d / 2 - pad, 0.5], `X: ${w} mm`, 0x60a5fa);
    // Głębokość (Y) z boku
    addDimensionLine([w / 2 + pad, -d / 2, 0.5], [w / 2 + pad, d / 2, 0.5], `Y: ${d} mm`, 0x34d399);
    // Wysokość (Z) na narożniku
    addDimensionLine([-w / 2 - pad, -d / 2 - pad, 0], [-w / 2 - pad, -d / 2 - pad, h], `Z: ${h} mm`, 0xfbbf24);
  }, [showDims3D, parts, dimensions]);

  const bedNum = bedSize === 'none' ? Infinity : Number(bedSize);
  const fitsBox =
    dimensions.outerWidth <= bedNum &&
    dimensions.outerDepth <= bedNum &&
    dimensions.outerHeight <= bedNum;
  const printFootprintW =
    hasLid && viewMode === 'print'
      ? dimensions.outerWidth + dimensions.lidOuterWidth + 15
      : dimensions.outerWidth;
  const fitsPrintAll = fitsBox && printFootprintW <= bedNum;

  const volumeCm3 = totalVolumeMm3 / 1000;
  const estGramsPla = volumeCm3 * 1.24;

  const clearSnapGuides = () => {
    const snapGroup = snapGroupRef.current;
    if (!snapGroup) return;
    while (snapGroup.children.length > 0) {
      const child = snapGroup.children.pop()!;
      if (child instanceof THREE.Line) {
        child.geometry.dispose();
        if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
        else child.material.dispose();
      }
    }
  };

  const drawSnapGuides = (snapX: boolean, snapY: boolean, z: number) => {
    clearSnapGuides();
    const snapGroup = snapGroupRef.current;
    if (!snapGroup) return;
    const hw = dimensions.lidOuterWidth / 2;
    const hd = dimensions.lidOuterDepth / 2;
    if (snapX) {
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, -hd, z + 0.3),
        new THREE.Vector3(0, hd, z + 0.3),
      ]);
      snapGroup.add(new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0x22c55e })));
    }
    if (snapY) {
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-hw, 0, z + 0.3),
        new THREE.Vector3(hw, 0, z + 0.3),
      ]);
      snapGroup.add(new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0x22c55e })));
    }
  };

  const getLidTopZ = () => {
    if (lidType === 'inset') return dimensions.outerHeight;
    if (lidType === 'sliding') return dimensions.outerHeight - 1.6;
    if (lidType === 'sliding_dovetail') return dimensions.outerHeight;
    if (lidType === 'overfit' || lidType === 'screw' || lidType === 'hinge') {
      return dimensions.outerHeight + 2;
    }
    return dimensions.outerHeight;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    pointerDownPosRef.current = { x: e.clientX, y: e.clientY };

    if (
      lidType !== 'none' &&
      lidHandle.enabled &&
      viewMode === 'assembled' &&
      cameraRef.current &&
      modelGroupRef.current &&
      containerRef.current
    ) {
      const rect = containerRef.current.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(ndc, cameraRef.current);
      const meshes = modelGroupRef.current.children.filter((c) => c instanceof THREE.Mesh);
      const hits = raycaster.intersectObjects(meshes, false);

      if (hits.length > 0 && hits[0].object.userData?.partName === 'Pokrywka') {
        const pt = hits[0].point;
        const hitNearHandle =
          Math.abs(pt.x - lidHandle.offsetX) <= Math.max(10, lidHandle.width / 2 + 4) &&
          Math.abs(pt.y - lidHandle.offsetY) <= Math.max(10, lidHandle.depth / 2 + 4);

        if (hitNearHandle) {
          draggingHandleRef.current = true;
          handlePlaneZRef.current = getLidTopZ();
          if (controlsRef.current) controlsRef.current.enabled = false;
          e.currentTarget.setPointerCapture(e.pointerId);
        }
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingHandleRef.current || !cameraRef.current || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(ndc, cameraRef.current);
    const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -handlePlaneZRef.current);
    const target = new THREE.Vector3();
    if (!raycaster.ray.intersectPlane(plane, target)) return;

    const maxX = Math.max(4, dimensions.lidOuterWidth / 2 - lidHandle.width / 2 - 3);
    const maxY = Math.max(4, dimensions.lidOuterDepth / 2 - lidHandle.depth / 2 - 3);

    let nx = Math.max(-maxX, Math.min(maxX, target.x));
    let ny = Math.max(-maxY, Math.min(maxY, target.y));

    const snapX = Math.abs(nx) < 4;
    const snapY = Math.abs(ny) < 4;
    if (snapX) nx = 0;
    if (snapY) ny = 0;

    drawSnapGuides(snapX, snapY, handlePlaneZRef.current);
    onMoveHandle(Math.round(nx), Math.round(ny));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingHandleRef.current) {
      draggingHandleRef.current = false;
      clearSnapGuides();
      if (controlsRef.current) controlsRef.current.enabled = true;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      pointerDownPosRef.current = null;
      return;
    }

    if (!hasLid || !pointerDownPosRef.current || !cameraRef.current || !modelGroupRef.current || !containerRef.current) {
      return;
    }
    const dx = e.clientX - pointerDownPosRef.current.x;
    const dy = e.clientY - pointerDownPosRef.current.y;
    pointerDownPosRef.current = null;
    if (Math.hypot(dx, dy) > 5) return; // To był obrót kamery, nie kliknięcie

    const rect = containerRef.current.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(ndc, cameraRef.current);
    const meshes = modelGroupRef.current.children.filter((c) => c instanceof THREE.Mesh);
    const hits = raycaster.intersectObjects(meshes, false);
    if (hits.length > 0 && hits[0].object.userData?.partName === 'Pokrywka') {
      onViewModeChange(viewMode === 'assembled' ? 'exploded' : 'assembled');
    }
  };

  return (
    <div className="viewport-container">
      <div
        ref={containerRef}
        className="viewport-canvas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
      />

      <div className="hud-top-left">
        <div className="hud-card">
          <div className="hud-dims">
            <span className="label">Gabaryt pudełka:</span>
            <span className="val">
              {dimensions.outerWidth} × {dimensions.outerDepth} × {dimensions.outerHeight} mm
            </span>
            <span className="label">Wnętrze:</span>
            <span className="val">
              {dimensions.innerWidth} × {dimensions.innerDepth} × {dimensions.innerHeight} mm
            </span>
            {hasLid && (
              <>
                <span className="label">Pokrywka:</span>
                <span className="val">
                  {dimensions.lidOuterWidth} × {dimensions.lidOuterDepth} × {dimensions.lidOuterHeight} mm
                </span>
              </>
            )}
            <span className="label">Objętość / PLA:</span>
            <span className="val">
              {volumeCm3.toFixed(1)} cm³ (~{estGramsPla.toFixed(0)} g)
            </span>
          </div>
        </div>

        {bedSize !== 'none' && !fitsBox && (
          <div className="hud-card" style={{ borderColor: '#ef4444', color: '#fca5a5' }}>
            Model przekracza stół {bedSize}×{bedSize} mm!
          </div>
        )}

        {bedSize !== 'none' && fitsBox && !fitsPrintAll && (
          <div className="hud-card" style={{ borderColor: '#f59e0b', color: '#fcd34d' }}>
            Pudełko z pokrywką obok siebie przekracza {bedSize} mm — wydrukuj części osobno.
          </div>
        )}

        {error && (
          <div className="hud-card" style={{ borderColor: '#ef4444', color: '#fca5a5' }}>
            {error}
          </div>
        )}
      </div>

      <div className="hud-top-right">
        <button
          type="button"
          className={`mini-btn ${showDims3D ? 'active-outline' : ''}`}
          style={{
            background: showDims3D
              ? 'rgba(59, 130, 246, 0.25)'
              : theme === 'light'
                ? 'rgba(255, 255, 255, 0.88)'
                : 'rgba(15, 23, 42, 0.88)',
            padding: '7px 10px',
            borderRadius: 8,
            fontWeight: 600,
          }}
          onClick={() => setShowDims3D(!showDims3D)}
          title="Pokaż linie wymiarowe bezpośrednio na modelu 3D"
        >
          {showDims3D ? 'Wymiary 3D: WŁ' : 'Wymiary 3D'}
        </button>

        <button
          type="button"
          className={`mini-btn ${xrayMode ? 'active-outline' : ''}`}
          style={{
            background: xrayMode
              ? 'rgba(59, 130, 246, 0.25)'
              : theme === 'light'
                ? 'rgba(255, 255, 255, 0.88)'
                : 'rgba(15, 23, 42, 0.88)',
            padding: '7px 10px',
            borderRadius: 8,
            fontWeight: 600,
          }}
          onClick={() => setXrayMode(!xrayMode)}
          title="Półprzezroczysty widok ułatwiający podgląd wnętrza"
        >
          {xrayMode ? 'Prześwit: WŁ' : 'Prześwit'}
        </button>

        {hasLid && (
          <div className="view-mode-pills">
            <button
              type="button"
              className={viewMode === 'assembled' ? 'active' : ''}
              onClick={() => onViewModeChange('assembled')}
            >
              Złożone
            </button>
            <button
              type="button"
              className={viewMode === 'exploded' ? 'active' : ''}
              onClick={() => onViewModeChange('exploded')}
            >
              Rozłożone
            </button>
            <button
              type="button"
              className={viewMode === 'print' ? 'active' : ''}
              onClick={() => onViewModeChange('print')}
            >
              Do druku
            </button>
          </div>
        )}

        <div className="hud-card status-pill">
          <span className={`status-dot ${isBuilding ? 'busy' : ''}`} />
          <span>{isBuilding ? 'Liczenie geometrii…' : `Gotowe (${buildTimeMs} ms)`}</span>
        </div>

        <select
          className="bed-select"
          value={bedSize}
          onChange={(e) => onBedSizeChange(e.target.value as BedSize)}
          title="Rozmiar stołu drukarki"
        >
          <option value="180">Stół 180 × 180 mm (A1 mini)</option>
          <option value="220">Stół 220 × 220 mm (Ender / Neptune)</option>
          <option value="256">Stół 256 × 256 mm (Elegoo Centauri Carbon 2)</option>
          <option value="none">Ukryj limit stołu</option>
        </select>
      </div>

      <div className="hud-bottom-left">
        Obrót: LPM • Przesuwanie: PPM • Zoom: rolka{hasLid ? ' • Kliknij pokrywkę, aby ją zdjąć' : ''}
        {lidHandle.enabled && lidType !== 'none' && viewMode === 'assembled'
          ? ' • Przeciągnij uchwyt po pokrywce (przyciąga do środka)'
          : ''}
      </div>
    </div>
  );
};
