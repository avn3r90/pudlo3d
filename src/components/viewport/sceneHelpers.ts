import * as THREE from 'three';
import type { BedSize, ComputedDimensions, MeshPartData, PartOffsetMap, ViewMode } from '../../types/cad';

export interface SceneTokens {
  panel: string;
  ink: string;
  inkSoft: string;
  line: string;
  accent: string;
  pei: string;
  dimX: string;
  dimY: string;
  dimZ: string;
  dfmOk: string;
  dfmOverhang: string;
}

export function readSceneTokens(): SceneTokens {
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

export function getPartGroupKey(partName: string, viewMode: ViewMode): string {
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

export function disposeGroupChildren(group: THREE.Group): void {
  while (group.children.length > 0) {
    const child = group.children.pop()!;
    if (
      child instanceof THREE.GridHelper ||
      child instanceof THREE.Mesh ||
      child instanceof THREE.LineSegments ||
      child instanceof THREE.Line
    ) {
      child.geometry.dispose();
      if (Array.isArray(child.material)) {
        child.material.forEach((m) => m.dispose());
      } else {
        child.material.dispose();
      }
    } else if (child instanceof THREE.Sprite) {
      child.material.map?.dispose();
      child.material.dispose();
    }
  }
}

export function rebuildPrinterBed(bedGroup: THREE.Group, bedSize: BedSize, tokens: SceneTokens): void {
  disposeGroupChildren(bedGroup);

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

  const minorVerts: number[] = [];
  const majorVerts: number[] = [];
  const maxStep = Math.floor(half / 10) * 10;

  for (let v = -maxStep; v <= maxStep; v += 10) {
    const target = v % 50 === 0 ? majorVerts : minorVerts;
    target.push(-half, v, 0.02, half, v, 0.02);
    target.push(v, -half, 0.02, v, half, 0.02);
  }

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
}

export function buildPartGeometryWithDfm(
  part: MeshPartData,
  dfmCheckMode: boolean,
  tokens: SceneTokens
): { geometry: THREE.BufferGeometry; triCount: number; overhangCount: number } {
  const indexedGeo = new THREE.BufferGeometry();
  indexedGeo.setAttribute('position', new THREE.BufferAttribute(part.positions, 3));
  indexedGeo.setIndex(new THREE.BufferAttribute(part.indices, 1));
  indexedGeo.computeVertexNormals();

  if (!dfmCheckMode) {
    return { geometry: indexedGeo, triCount: 0, overhangCount: 0 };
  }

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

  let triCount = 0;
  let overhangCount = 0;

  for (let i = 0; i < count; i += 3) {
    vA.fromBufferAttribute(posAttr, i);
    vB.fromBufferAttribute(posAttr, i + 1);
    vC.fromBufferAttribute(posAttr, i + 2);
    e1.subVectors(vB, vA);
    e2.subVectors(vC, vA);
    nrm.crossVectors(e1, e2).normalize();
    const minZ = Math.min(vA.z, vB.z, vC.z);
    const isOverhang = nrm.z < -0.707 && minZ > 0.25;
    triCount += 1;
    if (isOverhang) overhangCount += 1;
    const col = isOverhang ? warnCol : okCol;
    for (let k = 0; k < 3; k++) {
      colorsArr[(i + k) * 3] = col.r;
      colorsArr[(i + k) * 3 + 1] = col.g;
      colorsArr[(i + k) * 3 + 2] = col.b;
    }
  }

  nonIndexed.setAttribute('color', new THREE.BufferAttribute(colorsArr, 3));
  return { geometry: nonIndexed, triCount, overhangCount };
}

export function rebuildDimensions3D(
  dimsGroup: THREE.Group,
  showDims3D: boolean,
  partsCount: number,
  dimensions: ComputedDimensions,
  partOffsets: PartOffsetMap,
  tokens: SceneTokens
): void {
  disposeGroupChildren(dimsGroup);
  if (!showDims3D || partsCount === 0) return;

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
}
