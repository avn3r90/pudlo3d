import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { ArrowUpCircle, Download, Eye, FileArchive, FileBox, RotateCcw, Ruler } from 'lucide-react';
import pkg from '../../package.json';
import { checkLatestGitHubVersion, type UpdateInfo } from '../utils/versionCheck';
import type {
  BedSize,
  ComputedDimensions,
  LidHandleSettings,
  LidType,
  MeshPartData,
  PartOffsetMap,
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
  partOffsets: PartOffsetMap;
  onPartOffsetsChange: (next: PartOffsetMap) => void;
  totalVolumeMm3: number;
  buildTimeMs: number;
  isBuilding: boolean;
  bedSize: BedSize;
  onBedSizeChange: (size: BedSize) => void;
  isMobile?: boolean;
  projectName?: string;
  onProjectNameChange?: (name: string) => void;
  canExport?: boolean;
  exportBlockedReason?: string | null;
  wallThickness?: number;
  dividerThickness?: number;
  patternRibWidth?: number;
  onExportStl?: () => void;
  onExportStlZip?: () => void;
  onExport3mf?: () => void;
  error?: string;
}

function readSceneTokens() {
  const styles = getComputedStyle(document.documentElement);
  const get = (name: string, fallback: string) =>
    styles.getPropertyValue(name).trim() || fallback;
  return {
    panel: get('--panel', '#202322'),
    ink: get('--ink', '#E8EAE6'),
    inkSoft: get('--ink-soft', '#A5AEAA'),
    line: get('--line', '#444B49'),
    accent: get('--accent', '#4FBF95'),
    pei: get('--scene-pei', '#6A706E'),
    dimX: get('--scene-dim-x', '#4FBF95'),
    dimY: get('--scene-dim-y', '#E8EAE6'),
    dimZ: get('--scene-dim-z', '#D97706'),
    dfmOk: get('--dfm-ok', '#22C55E'),
    dfmOverhang: get('--dfm-overhang', '#F59E0B'),
  };
}

function getPartGroupKey(partName: string, viewMode: ViewMode): string {
  if (viewMode !== 'print') {
    if (partName === 'Pokrywka' || partName === 'Wzór pokrywki') return 'Pokrywka';
    if (partName === 'Zaczepy Skadis') return 'Zaczepy Skadis';
    return 'Korpus';
  }
  if (partName === 'Dno' || partName === 'Pasek' || partName === 'Wzór') return 'Korpus';
  if (partName === 'Wzór pokrywki') return 'Pokrywka';
  if (partName === 'Przegrody') return 'Wkładka wewnętrzna';
  return partName;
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
  partOffsets,
  onPartOffsetsChange,
  totalVolumeMm3,
  buildTimeMs,
  isBuilding,
  bedSize,
  onBedSizeChange,
  isMobile = false,
  projectName = '',
  onProjectNameChange,
  canExport = false,
  exportBlockedReason = null,
  wallThickness = 2,
  dividerThickness,
  patternRibWidth,
  onExportStl,
  onExportStlZip,
  onExport3mf,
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
  const fitCameraRef = useRef<() => void>(() => {});
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);
  const draggingHandleRef = useRef(false);
  const draggingPartGroupRef = useRef<string | null>(null);
  const dragStartHitRef = useRef<THREE.Vector3 | null>(null);
  const dragStartOffsetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const handlePlaneZRef = useRef(0);

  const [xrayMode, setXrayMode] = useState(false);
  const [showDims3D, setShowDims3D] = useState(false);
  const [moveMode, setMoveMode] = useState(false);
  const [inspectMode, setInspectMode] = useState(false);
  const [inspectedGroup, setInspectedGroup] = useState<string | null>(null);
  const [dfmCheckMode, setDfmCheckMode] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null);
  const [showUpdatePopup, setShowUpdatePopup] = useState(false);

  useEffect(() => {
    let active = true;
    checkLatestGitHubVersion(pkg.version).then((info) => {
      if (!active || !info) return;
      setUpdateInfo(info);
      try {
        const seenKey = 'pudlo3d:seen_update_version';
        if (localStorage.getItem(seenKey) !== info.latestVersion) {
          localStorage.setItem(seenKey, info.latestVersion);
          setShowUpdatePopup(true);
        }
      } catch {
        setShowUpdatePopup(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);
  const [nozzleMm, setNozzleMm] = useState(0.4);
  const [overhangPercent, setOverhangPercent] = useState(0);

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

    const bottomLight = new THREE.DirectionalLight(0xe2e8f0, 0.45);
    bottomLight.position.set(0, 0, -250);
    scene.add(bottomLight);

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

    const fitCameraToBounds = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      const box = new THREE.Box3();
      if (modelGroup.children.length > 0) {
        box.setFromObject(modelGroup);
      }
      if (box.isEmpty()) {
        box.setFromCenterAndSize(
          new THREE.Vector3(0, 0, 25),
          new THREE.Vector3(120, 90, 55)
        );
      }
      const sphere = new THREE.Sphere();
      box.getBoundingSphere(sphere);
      const vFov = (camera.fov * Math.PI) / 180;
      const aspect = w / h;
      const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
      const minFov = Math.min(vFov, hFov);
      const dist = (sphere.radius / Math.sin(minFov / 2)) * 1.12;
      const dir = new THREE.Vector3()
        .subVectors(camera.position, controls.target)
        .normalize();
      if (dir.lengthSq() < 0.0001) dir.set(0.6, -0.65, 0.45).normalize();
      controls.target.copy(sphere.center);
      camera.position.copy(sphere.center).addScaledVector(dir, dist);
      controls.update();
    };
    fitCameraRef.current = fitCameraToBounds;

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (w <= 600) {
        fitCameraToBounds();
      }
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
      if (
        child instanceof THREE.GridHelper ||
        child instanceof THREE.Mesh ||
        child instanceof THREE.LineSegments
      ) {
        child.geometry.dispose();
        if (Array.isArray(child.material)) {
          child.material.forEach((m) => m.dispose());
        } else {
          child.material.dispose();
        }
      }
    }

    const tokens = readSceneTokens();
    const size = bedSize === 'none' ? 200 : Number(bedSize);
    const half = size / 2;

    // Matte gray build plate under the 1 cm grid (FrontSide only = transparent when viewed from below)
    const plateGeo = new THREE.PlaneGeometry(size, size);
    const plateMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(tokens.pei),
      roughness: 0.92,
      metalness: 0.08,
      side: THREE.FrontSide,
    });
    const plate = new THREE.Mesh(plateGeo, plateMat);
    plate.position.set(0, 0, -0.15);
    bedGroup.add(plate);

    // Exact 10 mm (1 cm) minor grid + 50 mm (5 cm) major grid + outer border
    const minorVerts: number[] = [];
    const majorVerts: number[] = [];
    const maxStep = Math.floor(half / 10) * 10;

    for (let v = -maxStep; v <= maxStep; v += 10) {
      const target = v % 50 === 0 ? majorVerts : minorVerts;
      target.push(-half, v, 0.02, half, v, 0.02);
      target.push(v, -half, 0.02, v, half, 0.02);
    }

    // Outer bed border
    majorVerts.push(
      -half, -half, 0.03, half, -half, 0.03,
      half, -half, 0.03, half, half, 0.03,
      half, half, 0.03, -half, half, 0.03,
      -half, half, 0.03, -half, -half, 0.03
    );

    if (minorVerts.length > 0) {
      const minorGeo = new THREE.BufferGeometry();
      minorGeo.setAttribute('position', new THREE.Float32BufferAttribute(minorVerts, 3));
      const minorMat = new THREE.LineBasicMaterial({
        color: new THREE.Color(tokens.ink),
        transparent: true,
        opacity: 0.24,
      });
      bedGroup.add(new THREE.LineSegments(minorGeo, minorMat));
    }

    if (majorVerts.length > 0) {
      const majorGeo = new THREE.BufferGeometry();
      majorGeo.setAttribute('position', new THREE.Float32BufferAttribute(majorVerts, 3));
      const majorMat = new THREE.LineBasicMaterial({
        color: new THREE.Color(tokens.ink),
        transparent: true,
        opacity: 0.52,
      });
      bedGroup.add(new THREE.LineSegments(majorGeo, majorMat));
    }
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

    const tokens = readSceneTokens();
    const inspectedBox = new THREE.Box3();
    let totalTriCount = 0;
    let overhangTriCount = 0;

    if (bedGroupRef.current) {
      bedGroupRef.current.visible = inspectedGroup === null;
    }

    for (const part of parts) {
      const groupKey = getPartGroupKey(part.name, viewMode);
      const isInspected = inspectedGroup !== null && groupKey === inspectedGroup;
      const isDimmed = inspectedGroup !== null && groupKey !== inspectedGroup;
      if (isDimmed) continue;

      const indexedGeo = new THREE.BufferGeometry();
      indexedGeo.setAttribute('position', new THREE.BufferAttribute(part.positions, 3));
      indexedGeo.setIndex(new THREE.BufferAttribute(part.indices, 1));
      indexedGeo.computeVertexNormals();

      let geometry: THREE.BufferGeometry = indexedGeo;
      if (dfmCheckMode) {
        const nonIndexed = indexedGeo.toNonIndexed();
        indexedGeo.dispose();
        nonIndexed.computeVertexNormals();
        const posAttr = nonIndexed.getAttribute('position') as THREE.BufferAttribute;
        const count = posAttr.count;
        const colorsArr = new Float32Array(count * 3);
        const okCol = new THREE.Color(tokens.dfmOk);
        const warnCol = new THREE.Color(tokens.dfmOverhang);
        const vA = new THREE.Vector3();
        const vB = new THREE.Vector3();
        const vC = new THREE.Vector3();
        const e1 = new THREE.Vector3();
        const e2 = new THREE.Vector3();
        const nrm = new THREE.Vector3();

        for (let i = 0; i < count; i += 3) {
          vA.fromBufferAttribute(posAttr, i);
          vB.fromBufferAttribute(posAttr, i + 1);
          vC.fromBufferAttribute(posAttr, i + 2);
          e1.subVectors(vB, vA);
          e2.subVectors(vC, vA);
          nrm.crossVectors(e1, e2).normalize();
          const minZ = Math.min(vA.z, vB.z, vC.z);
          const isOverhang = nrm.z < -0.707 && minZ > 0.25;
          totalTriCount += 1;
          if (isOverhang) overhangTriCount += 1;
          const col = isOverhang ? warnCol : okCol;
          for (let k = 0; k < 3; k++) {
            colorsArr[(i + k) * 3] = col.r;
            colorsArr[(i + k) * 3 + 1] = col.g;
            colorsArr[(i + k) * 3 + 2] = col.b;
          }
        }
        nonIndexed.setAttribute('color', new THREE.BufferAttribute(colorsArr, 3));
        geometry = nonIndexed;
      }

      const offset = partOffsets[groupKey] ?? { x: 0, y: 0 };
      const liftZ = isInspected ? 55 : 0;

      const material = new THREE.MeshStandardMaterial({
        color: dfmCheckMode ? new THREE.Color(0xffffff) : new THREE.Color(part.color),
        vertexColors: dfmCheckMode,
        roughness: 0.52,
        metalness: 0.05,
        transparent: xrayMode || isDimmed || isBuilding,
        opacity: isDimmed ? 0.14 : isBuilding ? 0.6 : xrayMode ? 0.58 : 1.0,
        depthWrite: !xrayMode && !isDimmed && !isBuilding,
      });

      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(offset.x, offset.y, liftZ);
      mesh.userData = { partName: part.name, groupKey };
      modelGroup.add(mesh);

      if (isInspected) {
        inspectedBox.expandByObject(mesh);
      }

      if (!isDimmed) {
        const edgesGeo = new THREE.EdgesGeometry(geometry, 26);
        const edgesMat = new THREE.LineBasicMaterial({
          color: new THREE.Color(tokens.ink),
          transparent: true,
          opacity: xrayMode ? 0.45 : 0.25,
        });
        const edges = new THREE.LineSegments(edgesGeo, edgesMat);
        edges.position.set(offset.x, offset.y, liftZ);
        modelGroup.add(edges);
      }
    }

    if (inspectedGroup && !inspectedBox.isEmpty() && controlsRef.current) {
      const center = new THREE.Vector3();
      inspectedBox.getCenter(center);
      controlsRef.current.target.copy(center);
      controlsRef.current.update();
    } else if (!inspectedGroup && controlsRef.current) {
      controlsRef.current.target.set(0, 0, 25);
      controlsRef.current.update();
    }

    const box = new THREE.Box3().setFromObject(modelGroup);
    if (!box.isEmpty() && !inspectedGroup) {
      const helper = new THREE.Box3Helper(box, new THREE.Color(tokens.line));
      scene.add(helper);
      bboxHelperRef.current = helper;
    }

    if (isMobile && !inspectedGroup) {
      fitCameraRef.current();
    }

    setOverhangPercent(
      dfmCheckMode && totalTriCount > 0 ? (overhangTriCount / totalTriCount) * 100 : 0
    );
  }, [parts, xrayMode, partOffsets, viewMode, inspectedGroup, theme, dfmCheckMode]);

  useEffect(() => {
    const modelGroup = modelGroupRef.current;
    if (!modelGroup) return;
    for (const child of modelGroup.children) {
      if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshStandardMaterial) {
        const isDimmed =
          inspectedGroup !== null && child.userData?.groupKey !== inspectedGroup;
        child.material.transparent = xrayMode || isDimmed || isBuilding;
        child.material.opacity = isDimmed ? 0.14 : isBuilding ? 0.6 : xrayMode ? 0.58 : 1.0;
        child.material.depthWrite = !xrayMode && !isDimmed && !isBuilding;
        child.material.needsUpdate = true;
      }
    }
  }, [isBuilding, xrayMode, inspectedGroup]);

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

    const tokens = readSceneTokens();
    const w = dimensions.outerWidth;
    const d = dimensions.outerDepth;
    const h = dimensions.outerHeight;
    const pad = 10;
    const boxOff = partOffsets['Korpus'] ?? { x: 0, y: 0 };

    const addDimensionLine = (
      p1: [number, number, number],
      p2: [number, number, number],
      labelText: string,
      colorCss: string
    ) => {
      const pts = [
        new THREE.Vector3(p1[0] + boxOff.x, p1[1] + boxOff.y, p1[2]),
        new THREE.Vector3(p2[0] + boxOff.x, p2[1] + boxOff.y, p2[2]),
      ];
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({ color: new THREE.Color(colorCss) });
      dimsGroup.add(new THREE.Line(geo, mat));

      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 64;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = tokens.panel;
        ctx.strokeStyle = colorCss;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(8, 8, 240, 48, 4);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = tokens.ink;
        ctx.font = '600 22px "IBM Plex Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(labelText, 128, 33);
      }

      const texture = new THREE.CanvasTexture(canvas);
      const spriteMat = new THREE.SpriteMaterial({ map: texture, depthTest: false });
      const sprite = new THREE.Sprite(spriteMat);
      sprite.position.set(
        (p1[0] + p2[0]) / 2 + boxOff.x,
        (p1[1] + p2[1]) / 2 + boxOff.y,
        (p1[2] + p2[2]) / 2 + 4
      );
      sprite.scale.set(28, 7, 1);
      dimsGroup.add(sprite);
    };

    addDimensionLine([-w / 2, -d / 2 - pad, 0.5], [w / 2, -d / 2 - pad, 0.5], `X: ${w} mm`, tokens.dimX);
    addDimensionLine([w / 2 + pad, -d / 2, 0.5], [w / 2 + pad, d / 2, 0.5], `Y: ${d} mm`, tokens.dimY);
    addDimensionLine([-w / 2 - pad, -d / 2 - pad, 0], [-w / 2 - pad, -d / 2 - pad, h], `Z: ${h} mm`, tokens.dimZ);
  }, [showDims3D, parts, dimensions, partOffsets, theme]);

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
    const tokens = readSceneTokens();
    const off = partOffsets['Pokrywka'] ?? { x: 0, y: 0 };
    const hw = dimensions.lidOuterWidth / 2;
    const hd = dimensions.lidOuterDepth / 2;
    if (snapX) {
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(off.x, -hd + off.y, z + 0.3),
        new THREE.Vector3(off.x, hd + off.y, z + 0.3),
      ]);
      snapGroup.add(new THREE.Line(geo, new THREE.LineBasicMaterial({ color: new THREE.Color(tokens.accent) })));
    }
    if (snapY) {
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-hw + off.x, off.y, z + 0.3),
        new THREE.Vector3(hw + off.x, off.y, z + 0.3),
      ]);
      snapGroup.add(new THREE.Line(geo, new THREE.LineBasicMaterial({ color: new THREE.Color(tokens.accent) })));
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

  const raycastMeshes = (clientX: number, clientY: number) => {
    if (!cameraRef.current || !modelGroupRef.current || !containerRef.current) return [];
    const rect = containerRef.current.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(ndc, cameraRef.current);
    const meshes = modelGroupRef.current.children.filter((c) => c instanceof THREE.Mesh);
    return { hits: raycaster.intersectObjects(meshes, false), raycaster };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    pointerDownPosRef.current = { x: e.clientX, y: e.clientY };

    const res = raycastMeshes(e.clientX, e.clientY);
    if (Array.isArray(res) || res.hits.length === 0) return;

    const hit = res.hits[0];
    const partName = hit.object.userData?.partName as string | undefined;
    const groupKey = hit.object.userData?.groupKey as string | undefined;

    if (moveMode && groupKey && !inspectMode) {
      const planeHit = new THREE.Vector3();
      const bedPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
      if (res.raycaster.ray.intersectPlane(bedPlane, planeHit)) {
        draggingPartGroupRef.current = groupKey;
        dragStartHitRef.current = planeHit;
        dragStartOffsetRef.current = partOffsets[groupKey] ?? { x: 0, y: 0 };
        if (controlsRef.current) controlsRef.current.enabled = false;
        e.currentTarget.setPointerCapture(e.pointerId);
      }
      return;
    }

    if (
      !inspectMode &&
      lidType !== 'none' &&
      lidHandle.enabled &&
      viewMode === 'assembled' &&
      partName === 'Pokrywka'
    ) {
      const off = partOffsets['Pokrywka'] ?? { x: 0, y: 0 };
      const pt = hit.point;
      const hitNearHandle =
        Math.abs(pt.x - off.x - lidHandle.offsetX) <= Math.max(10, lidHandle.width / 2 + 4) &&
        Math.abs(pt.y - off.y - lidHandle.offsetY) <= Math.max(10, lidHandle.depth / 2 + 4);

      if (hitNearHandle) {
        draggingHandleRef.current = true;
        handlePlaneZRef.current = getLidTopZ();
        if (controlsRef.current) controlsRef.current.enabled = false;
        e.currentTarget.setPointerCapture(e.pointerId);
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingPartGroupRef.current && dragStartHitRef.current && cameraRef.current && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(ndc, cameraRef.current);
      const bedPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
      const curHit = new THREE.Vector3();
      if (!raycaster.ray.intersectPlane(bedPlane, curHit)) return;

      const dx = curHit.x - dragStartHitRef.current.x;
      const dy = curHit.y - dragStartHitRef.current.y;
      const newX = Math.round(dragStartOffsetRef.current.x + dx);
      const newY = Math.round(dragStartOffsetRef.current.y + dy);
      const key = draggingPartGroupRef.current;

      onPartOffsetsChange({
        ...partOffsets,
        [key]: { x: newX, y: newY },
      });
      return;
    }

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

    const lidOff = partOffsets['Pokrywka'] ?? { x: 0, y: 0 };
    const maxX = Math.max(4, dimensions.lidOuterWidth / 2 - lidHandle.width / 2 - 3);
    const maxY = Math.max(4, dimensions.lidOuterDepth / 2 - lidHandle.depth / 2 - 3);

    let nx = Math.max(-maxX, Math.min(maxX, target.x - lidOff.x));
    let ny = Math.max(-maxY, Math.min(maxY, target.y - lidOff.y));

    const snapX = Math.abs(nx) < 4;
    const snapY = Math.abs(ny) < 4;
    if (snapX) nx = 0;
    if (snapY) ny = 0;

    drawSnapGuides(snapX, snapY, handlePlaneZRef.current);
    onMoveHandle(Math.round(nx), Math.round(ny));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingPartGroupRef.current) {
      draggingPartGroupRef.current = null;
      dragStartHitRef.current = null;
      if (controlsRef.current) controlsRef.current.enabled = true;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      pointerDownPosRef.current = null;
      return;
    }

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

    if (!pointerDownPosRef.current) return;
    const dx = e.clientX - pointerDownPosRef.current.x;
    const dy = e.clientY - pointerDownPosRef.current.y;
    pointerDownPosRef.current = null;
    if (Math.hypot(dx, dy) > 5) return;

    const res = raycastMeshes(e.clientX, e.clientY);
    if (Array.isArray(res) || res.hits.length === 0) return;

    const hit = res.hits[0];
    const partName = hit.object.userData?.partName as string | undefined;
    const groupKey = hit.object.userData?.groupKey as string | undefined;

    if (inspectMode && groupKey) {
      setInspectedGroup((prev) => (prev === groupKey ? null : groupKey));
      return;
    }

    if (
      !moveMode &&
      ((hasLid && partName === 'Pokrywka') ||
        partName === 'Szufladka uchylna Skadis' ||
        partName === 'Skadis gotowiec (szufladka)')
    ) {
      onViewModeChange(viewMode === 'assembled' ? 'exploded' : 'assembled');
    }
  };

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
  const hasCustomOffsets = Object.values(partOffsets).some((o) => o.x !== 0 || o.y !== 0);
  const minTwoWalls = nozzleMm * 2;
  const thinWarnings: string[] = [];
  if (wallThickness < minTwoWalls) {
    thinWarnings.push(`Ścianka (${wallThickness} mm) < ${minTwoWalls.toFixed(1)} mm`);
  }
  if (dividerThickness !== undefined && dividerThickness < minTwoWalls) {
    thinWarnings.push(`Przegrody (${dividerThickness} mm) < ${minTwoWalls.toFixed(1)} mm`);
  }
  if (patternRibWidth !== undefined && patternRibWidth < minTwoWalls) {
    thinWarnings.push(`Żeberko wzoru (${patternRibWidth} mm) < ${minTwoWalls.toFixed(1)} mm`);
  }

  return (
    <div className="viewport-container">
      <div
        ref={containerRef}
        className={`viewport-canvas${moveMode ? ' mode-move' : inspectMode ? ' mode-inspect' : ''}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
      />

      <div className="viewport-topbar">
        <div className="viewport-topbar-left">
          {hasLid && (
            <div className="view-mode-pills" role="group" aria-label="Tryb widoku 3D">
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
            <span>{`${buildTimeMs} ms`}</span>
          </div>
        </div>

        <div className="viewport-topbar-right">
          <div className="toolbar-group" role="group" aria-label="Narzędzia pracy">
            <button
              type="button"
              className={`hud-btn tool-btn${moveMode ? ' active' : ''}`}
              aria-pressed={moveMode}
              onClick={() => {
                setMoveMode((m) => !m);
                setInspectMode(false);
                setInspectedGroup(null);
              }}
              title="Przeciągaj pudełko lub rozłożone części po stole drukarki"
            >
              {moveMode && <span className="tool-dot" aria-hidden="true" />}
              <span>Przesuwaj</span>
            </button>

            {hasCustomOffsets && (
              <button
                type="button"
                className="hud-btn hud-icon-btn"
                onClick={() => onPartOffsetsChange({})}
                title="Przywróć domyślny układ na środku stołu"
                aria-label="Resetuj układ"
              >
                <RotateCcw size={14} />
              </button>
            )}

            <button
              type="button"
              className={`hud-btn tool-btn${inspectMode ? ' active' : ''}`}
              aria-pressed={inspectMode}
              onClick={() => {
                const next = !inspectMode;
                setInspectMode(next);
                setMoveMode(false);
                if (!next) setInspectedGroup(null);
              }}
              title="Wybierz obiekt, aby unieść go nad stół i obejrzeć z każdej strony (także od spodu)"
            >
              {inspectMode && <span className="tool-dot" aria-hidden="true" />}
              <span>Obejrzyj obiekt</span>
            </button>

            <button
              type="button"
              className={`hud-btn tool-btn${dfmCheckMode ? ' active' : ''}`}
              aria-pressed={dfmCheckMode}
              onClick={() => setDfmCheckMode((v) => !v)}
              title="Sprawdź, czy model ma trudne nawisy (>45°) lub za cienkie ścianki dla wybranej dyszy"
            >
              {dfmCheckMode && <span className="tool-dot" aria-hidden="true" />}
              <span>Sprawdź wydruk</span>
            </button>
          </div>

          <div className="toolbar-group" role="group" aria-label="Przełączniki wyglądu">
            <button
              type="button"
              className={`hud-btn hud-icon-btn${showDims3D ? ' active' : ''}`}
              aria-pressed={showDims3D}
              onClick={() => setShowDims3D(!showDims3D)}
              title="Wymiary 3D — pokaż linie wymiarowe bezpośrednio na modelu"
              aria-label="Wymiary 3D"
            >
              <Ruler size={14} />
            </button>

            <button
              type="button"
              className={`hud-btn hud-icon-btn${xrayMode ? ' active' : ''}`}
              aria-pressed={xrayMode}
              onClick={() => setXrayMode(!xrayMode)}
              title="Prześwit — półprzezroczysty widok ułatwiający podgląd wnętrza"
              aria-label="Prześwit"
            >
              <Eye size={14} />
            </button>

            {updateInfo && (
              <a
                href={updateInfo.url}
                target="_blank"
                rel="noopener noreferrer"
                className="hud-btn hud-icon-btn update-badge-btn"
                title={`Dostępna nowa wersja v${updateInfo.latestVersion} na GitHubie (obecna: v${pkg.version}) — kliknij, aby otworzyć`}
                aria-label={`Dostępna nowa wersja v${updateInfo.latestVersion}`}
              >
                <ArrowUpCircle size={14} />
              </a>
            )}
          </div>
        </div>
      </div>

      {isBuilding && (
        <div className="viewport-progress-bar" role="progressbar" aria-label="Aktualizacja geometrii">
          <div className="viewport-progress-fill" />
        </div>
      )}

      {showUpdatePopup && updateInfo && (
        <div
          className="update-popup-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="update-popup-title"
          onClick={() => setShowUpdatePopup(false)}
        >
          <div className="update-popup-card" onClick={(e) => e.stopPropagation()}>
            <div className="update-popup-header">
              <ArrowUpCircle size={18} />
              <h3 id="update-popup-title">Dostępna nowa wersja v{updateInfo.latestVersion}</h3>
            </div>
            <p className="update-popup-body">
              Na GitHubie (<code>avn3r90/pudlo3d</code>) pojawiło się nowsze wydanie.
              Aktualnie używasz wersji <strong>v{pkg.version}</strong>.
            </p>
            <div className="update-popup-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setShowUpdatePopup(false)}
              >
                Zamknij
              </button>
              <a
                href={updateInfo.url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-primary update-popup-link"
                onClick={() => setShowUpdatePopup(false)}
              >
                Otwórz na GitHubie
              </a>
            </div>
          </div>
        </div>
      )}

      <div className="viewport-alerts">
        {bedSize !== 'none' && !fitsBox && (
          <div className="hud-card hud-alert-error">
            Model przekracza stół {bedSize}×{bedSize} mm!
          </div>
        )}

        {bedSize !== 'none' && fitsBox && !fitsPrintAll && (
          <div className="hud-card hud-alert-warn">
            Pudełko z pokrywką obok siebie przekracza {bedSize} mm — wydrukuj części osobno.
          </div>
        )}

        {inspectMode && (
          <div className="hud-card hud-alert-info">
            {inspectedGroup
              ? `Oglądasz nad stołem: ${inspectedGroup} (obracaj kamerę także od spodu)`
              : 'Kliknij wybrany element modelu, aby unieść go nad stół i obejrzeć z każdej strony.'}
          </div>
        )}

        {dfmCheckMode && (
          <div className="hud-card dfm-legend-card" role="region" aria-label="Kontrola druku">
            <div className="dfm-legend-header">
              <strong>Sprawdź przed drukiem</strong>
              <select
                className="dfm-nozzle-select"
                value={nozzleMm}
                onChange={(e) => setNozzleMm(Number(e.target.value))}
                aria-label="Średnica dyszy"
              >
                <option value={0.2}>Dysza 0,2 mm</option>
                <option value={0.4}>Dysza 0,4 mm</option>
                <option value={0.6}>Dysza 0,6 mm</option>
                <option value={0.8}>Dysza 0,8 mm</option>
              </select>
            </div>
            <div className="dfm-swatch-row">
              <span className="dfm-swatch dfm-swatch-ok" aria-hidden="true" />
              <span>Zielony — drukuje się czysto</span>
            </div>
            <div className="dfm-swatch-row">
              <span className="dfm-swatch dfm-swatch-overhang" aria-hidden="true" />
              <span>
                Pomarańczowy — nawis &gt;45° ({overhangPercent.toFixed(1)}%): mogą być
                potrzebne podpory
              </span>
            </div>
            {thinWarnings.length > 0 && (
              <div className="dfm-thin-warn">
                Za cienkie dla 2 obrysów: {thinWarnings.join(', ')}
              </div>
            )}
          </div>
        )}

        {error && <div className="hud-card hud-alert-error">{error}</div>}
      </div>

      <div className="hud-bottom-left">
        Obrót: LPM • Przesuwanie: PPM • Zoom: rolka
        {moveMode
          ? ' • Tryb Przesuwaj: złap element i przesuń po stole'
          : inspectMode
            ? ' • Tryb Obejrzyj: kliknij element, aby unieść nad stół'
            : hasLid
              ? ' • Kliknij pokrywkę, aby ją zdjąć'
              : ''}
      </div>

      <div className="viewport-drawing-dock">
        <table className="drawing-table" aria-label="Tabelka wymiarowa projektu">
          <tbody>
            {onProjectNameChange && (
              <tr>
                <th>Projekt</th>
                <td>
                  <input
                    type="text"
                    className="table-project-input"
                    placeholder={`pudlo3d_${dimensions.outerWidth}x${dimensions.outerDepth}x${dimensions.outerHeight}`}
                    value={projectName}
                    onChange={(e) => onProjectNameChange(e.target.value)}
                    aria-label="Nazwa projektu"
                  />
                </td>
              </tr>
            )}
            <tr>
              <th>Gabaryt</th>
              <td>
                {dimensions.outerWidth} × {dimensions.outerDepth} × {dimensions.outerHeight} mm
              </td>
            </tr>
            <tr>
              <th>Wnętrze</th>
              <td>
                {dimensions.innerWidth} × {dimensions.innerDepth} × {dimensions.innerHeight} mm
              </td>
            </tr>
            {hasLid && (
              <tr>
                <th>Pokrywka</th>
                <td>
                  {dimensions.lidOuterWidth} × {dimensions.lidOuterDepth} ×{' '}
                  {dimensions.lidOuterHeight} mm
                </td>
              </tr>
            )}
            <tr>
              <th>Objętość / PLA</th>
              <td>
                {volumeCm3.toFixed(1)} cm³ (~{estGramsPla.toFixed(0)} g)
              </td>
            </tr>
            <tr>
              <th>Stół</th>
              <td>
                <select
                  className="bed-select table-bed-select"
                  value={bedSize}
                  onChange={(e) => onBedSizeChange(e.target.value as BedSize)}
                  title="Rozmiar stołu drukarki"
                  aria-label="Rozmiar stołu drukarki"
                >
                  <option value="180">180 × 180 mm (A1 mini)</option>
                  <option value="220">220 × 220 mm (Ender / Neptune)</option>
                  <option value="256">256 × 256 mm (Centauri Carbon 2)</option>
                  <option value="none">Bez limitu</option>
                </select>
              </td>
            </tr>
          </tbody>
        </table>

        {!isMobile && onExportStl && onExportStlZip && onExport3mf && (
          <div className="drawing-export-bar">
            <button
              type="button"
              className="btn-secondary"
              disabled={!canExport}
              title={exportBlockedReason ?? 'Pobierz jeden plik STL'}
              onClick={onExportStl}
            >
              <Download size={14} />
              <span>STL</span>
            </button>
            <button
              type="button"
              className="btn-secondary"
              disabled={!canExport}
              title={
                exportBlockedReason ?? 'Pobierz archiwum ZIP z plikami STL per kolor'
              }
              onClick={onExportStlZip}
            >
              <FileArchive size={14} />
              <span>STL ZIP</span>
            </button>
            <button
              type="button"
              className="btn-primary"
              disabled={!canExport}
              title={
                exportBlockedReason ?? 'Pobierz wielokolorowy plik 3MF do slicera'
              }
              onClick={onExport3mf}
            >
              <FileBox size={14} />
              <span>3MF</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
