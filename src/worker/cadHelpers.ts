import type { CrossSection, Manifold, ManifoldToplevel } from 'manifold-3d';
import type { BoxParams, ComputedDimensions, ViewMode } from '../types/cad';

export function createBaseCrossSection(
  api: ManifoldToplevel,
  width: number,
  depth: number,
  cornerRadius: number,
  shape: 'rect' | 'round'
): CrossSection {
  const { CrossSection } = api;

  if (shape === 'round') {
    const segments = Math.max(48, Math.min(128, Math.round(width * 1.5)));
    return CrossSection.circle(width / 2, segments);
  }

  const maxR = Math.min(width, depth) / 2 - 0.05;
  const r = Math.max(0, Math.min(cornerRadius, maxR));

  if (r <= 0.01) {
    return CrossSection.square([width, depth], true);
  }

  const innerW = Math.max(0.02, width - 2 * r);
  const innerD = Math.max(0.02, depth - 2 * r);
  const baseRect = CrossSection.square([innerW, innerD], true);
  const rounded = baseRect.offset(r, 'Round', 2, 32).simplify(1e-4);
  baseRect.delete();
  return rounded;
}

export function extractMeshBuffers(
  manifold: Manifold
): { positions: Float32Array; indices: Uint32Array; volumeMm3: number; triangleCount: number } {
  const mesh = manifold.getMesh();
  const numVerts = mesh.vertProperties.length / mesh.numProp;
  const positions = new Float32Array(numVerts * 3);

  if (mesh.numProp === 3) {
    positions.set(mesh.vertProperties);
  } else {
    for (let i = 0; i < numVerts; i++) {
      const srcOffset = i * mesh.numProp;
      const dstOffset = i * 3;
      positions[dstOffset] = mesh.vertProperties[srcOffset];
      positions[dstOffset + 1] = mesh.vertProperties[srcOffset + 1];
      positions[dstOffset + 2] = mesh.vertProperties[srcOffset + 2];
    }
  }

  const indices = new Uint32Array(mesh.triVerts);
  const volumeMm3 = manifold.volume();
  const triangleCount = indices.length / 3;

  return { positions, indices, volumeMm3, triangleCount };
}

export function maskDividerStrips2D(
  api: ManifoldToplevel,
  region: CrossSection,
  spanLength: number,
  regionHeight: number,
  splits: number[],
  dividerThickness: number,
  ribWidth: number,
  centerY: number
): CrossSection {
  if (splits.length === 0) return region;
  const { CrossSection } = api;
  const maskW = dividerThickness + 2 * ribWidth;
  const masks: CrossSection[] = [];
  for (const frac of splits) {
    const x = -spanLength / 2 + frac * spanLength;
    masks.push(CrossSection.square([maskW, regionHeight + 2], true).translate([x, centerY]));
  }
  const combinedMask = CrossSection.union(masks);
  for (const m of masks) m.delete();
  const result = region.subtract(combinedMask);
  combinedMask.delete();
  region.delete();
  return result;
}

export function getLidSideAngle(side?: BoxParams['lidSide']): number {
  switch (side) {
    case 'back':
      return 180;
    case 'left':
      return -90;
    case 'right':
      return 90;
    default:
      return 0;
  }
}

export function positionLidManifold(
  lid: Manifold,
  params: BoxParams,
  dimensions: ComputedDimensions,
  viewMode: ViewMode
): Manifold {
  const { lidType, lidThickness, lidSkirtHeight, wallThickness, lidClearance } = params;
  const { outerWidth, outerDepth, innerWidth, innerDepth, lidOuterWidth } = dimensions;

  if (lidType === 'inset') {
    const z =
      viewMode === 'assembled'
        ? dimensions.outerHeight - lidThickness
        : viewMode === 'exploded'
          ? dimensions.outerHeight + 35
          : 0;
    const x = viewMode === 'print' ? outerWidth / 2 + lidOuterWidth / 2 + 15 : 0;
    if (x === 0 && z === 0) return lid;
    return lid.translate([x, 0, z]);
  }

  if (lidType === 'hinge') {
    const angleDeg = getLidSideAngle(params.lidSide);
    const isSideLR = params.lidSide === 'left' || params.lidSide === 'right';
    const pivotY = (isSideLR ? outerWidth : outerDepth) / 2 + 3.6;
    const pivotZ = dimensions.outerHeight - 2.0;
    if (viewMode === 'assembled') {
      return lid;
    }
    if (viewMode === 'exploded') {
      const canonical = angleDeg !== 0 ? lid.rotate([0, 0, -angleDeg]) : lid;
      const toOrigin = canonical.translate([0, -pivotY, -pivotZ]);
      if (angleDeg !== 0) canonical.delete();
      const rotated = toOrigin.rotate([-105, 0, 0]);
      const reopened = rotated.translate([0, pivotY, pivotZ]);
      toOrigin.delete();
      rotated.delete();
      if (angleDeg === 0) return reopened;
      const finalMesh = reopened.rotate([0, 0, angleDeg]);
      reopened.delete();
      return finalMesh;
    }
    const flipped = lid.rotate([180, 0, 0]);
    const extraPatternZ =
      params.patternType !== 'none' &&
      params.patternMode === 'emboss' &&
      params.patternFaces.lid
        ? params.patternDepth
        : 0;
    const extraHandleZ =
      params.lidHandle.enabled && params.lidHandle.shape !== 'recess'
        ? params.lidHandle.height
        : 0;
    const extraZ = Math.max(extraPatternZ, extraHandleZ);
    const moved = flipped.translate([
      outerWidth / 2 + lidOuterWidth / 2 + 16,
      0,
      dimensions.outerHeight + lidThickness + extraZ,
    ]);
    flipped.delete();
    return moved;
  }

  if (lidType === 'overfit' || lidType === 'screw') {
    if (viewMode === 'assembled') {
      return lid.translate([0, 0, dimensions.outerHeight - lidSkirtHeight]);
    }
    if (viewMode === 'exploded') {
      return lid.translate([0, 0, dimensions.outerHeight + 35]);
    }
    const flipped = lid.rotate([180, 0, 0]);
    const extraPatternZ =
      params.patternType !== 'none' &&
      params.patternMode === 'emboss' &&
      params.patternFaces.lid
        ? params.patternDepth
        : 0;
    const extraHandleZ =
      params.lidHandle.enabled && params.lidHandle.shape !== 'recess'
        ? params.lidHandle.height
        : 0;
    const extraZ = Math.max(extraPatternZ, extraHandleZ);
    const moved = flipped.translate([
      outerWidth / 2 + lidOuterWidth / 2 + 15,
      0,
      lidSkirtHeight + lidThickness + extraZ,
    ]);
    flipped.delete();
    return moved;
  }

  // sliding / sliding_dovetail
  const angleDeg = getLidSideAngle(params.lidSide);
  const isSideLR = params.lidSide === 'left' || params.lidSide === 'right';
  const sInnerW = isSideLR ? innerDepth : innerWidth;
  const sInnerD = isSideLR ? innerWidth : innerDepth;
  const sOuterD = isSideLR ? outerWidth : outerDepth;
  const rad = (angleDeg * Math.PI) / 180;

  if (lidType === 'sliding_dovetail') {
    const doveDepth = Math.min(lidThickness * 0.85, wallThickness * 0.55);
    const zLidBottom = dimensions.outerHeight - lidThickness;
    const lidD = sInnerD + doveDepth * 0.6 + wallThickness - lidClearance;
    const dy =
      viewMode === 'assembled'
        ? (lidD - sOuterD) / 2
        : (lidD - sOuterD) / 2 - sOuterD * 0.65;
    if (viewMode === 'assembled' || viewMode === 'exploded') {
      return lid.translate([-dy * Math.sin(rad), dy * Math.cos(rad), zLidBottom]);
    }
    const printSpanX = isSideLR ? lidD : lidOuterWidth;
    return lid.translate([outerWidth / 2 + printSpanX / 2 + 15, 0, 0]);
  }

  const topLip = 1.6;
  const grooveDepth = wallThickness * 0.5;
  const zLidBottom = dimensions.outerHeight - topLip - lidThickness;
  const lidW = sInnerW + 2 * (grooveDepth - lidClearance);
  const lidD = sInnerD + grooveDepth + wallThickness - lidClearance;

  if (viewMode === 'assembled' || viewMode === 'exploded') {
    const dy =
      viewMode === 'assembled'
        ? (lidD - sOuterD) / 2
        : (lidD - sOuterD) / 2 - sOuterD * 0.65;
    return lid.translate([-dy * Math.sin(rad), dy * Math.cos(rad), zLidBottom]);
  }
  const printSpanX = isSideLR ? lidD : lidW;
  return lid.translate([outerWidth / 2 + printSpanX / 2 + 15, 0, 0]);
}
