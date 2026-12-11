import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { BedSize, ComputedDimensions, MeshPartData, ViewMode } from '../types/cad';

interface Viewport3DProps {
  parts: MeshPartData[];
  dimensions: ComputedDimensions;
  hasLid: boolean;
  viewMode: ViewMode;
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
  viewMode,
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
  const bboxHelperRef = useRef<THREE.Box3Helper | null>(null);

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
    camera.position.set(170, -180, 140);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = false;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(0, 0, 25);
    controls.update();

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.65);
    scene.add(ambientLight);

    const dirLight1 = new THREE.DirectionalLight(0xffffff, 0.9);
    dirLight1.position.set(150, -200, 280);
    scene.add(dirLight1);

    const dirLight2 = new THREE.DirectionalLight(0x93c5fd, 0.45);
    dirLight2.position.set(-180, 180, 120);
    scene.add(dirLight2);

    const modelGroup = new THREE.Group();
    scene.add(modelGroup);
    modelGroupRef.current = modelGroup;

    const bedGroup = new THREE.Group();
    scene.add(bedGroup);
    bedGroupRef.current = bedGroup;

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
    const grid = new THREE.GridHelper(
      size,
      divisions,
      bedSize === 'none' ? 0x334155 : 0x3b82f6,
      0x1e293b
    );
    grid.rotation.x = Math.PI / 2;
    bedGroup.add(grid);
  }, [bedSize]);

  useEffect(() => {
    const modelGroup = modelGroupRef.current;
    const scene = sceneRef.current;
    if (!modelGroup || !scene) return;

    while (modelGroup.children.length > 0) {
      const child = modelGroup.children.pop()!;
      if (child instanceof THREE.Mesh) {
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
        roughness: 0.45,
        metalness: 0.08,
      });

      const mesh = new THREE.Mesh(geometry, material);
      modelGroup.add(mesh);
    }

    const box = new THREE.Box3().setFromObject(modelGroup);
    if (!box.isEmpty()) {
      const helper = new THREE.Box3Helper(box, new THREE.Color(0x64748b));
      scene.add(helper);
      bboxHelperRef.current = helper;
    }
  }, [parts]);

  const bedNum = bedSize === 'none' ? Infinity : Number(bedSize);
  const printFootprintW =
    hasLid && viewMode === 'print'
      ? dimensions.outerWidth + dimensions.lidOuterWidth + 15
      : dimensions.outerWidth;
  const printFootprintD = Math.max(dimensions.outerDepth, dimensions.lidOuterDepth);
  const fitsBed = printFootprintW <= bedNum && printFootprintD <= bedNum;

  const volumeCm3 = totalVolumeMm3 / 1000;
  const estGramsPla = volumeCm3 * 1.24;

  return (
    <div className="viewport-container">
      <div ref={containerRef} className="viewport-canvas" />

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

        {bedSize !== 'none' && !fitsBed && (
          <div className="hud-card" style={{ borderColor: '#ef4444', color: '#fca5a5' }}>
            Model przekracza stół {bedSize}×{bedSize} mm!
          </div>
        )}

        {error && (
          <div className="hud-card" style={{ borderColor: '#ef4444', color: '#fca5a5' }}>
            {error}
          </div>
        )}
      </div>

      <div className="hud-top-right">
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
        Obrót: lewy przycisk myszy • Przesuwanie: prawy przycisk • Przybliżenie: rolka • Eksport zawsze w pozycji do druku
      </div>
    </div>
  );
};
