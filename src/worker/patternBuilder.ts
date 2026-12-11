import type { CrossSection, ManifoldToplevel, Vec2 } from 'manifold-3d';
import type { BoxParams } from '../types/cad';

function makePointyHexagon(api: ManifoldToplevel, flatWidth: number): CrossSection {
  const { CrossSection } = api;
  const radius = flatWidth / Math.sqrt(3);
  const pts: Vec2[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = ((30 + i * 60) * Math.PI) / 180;
    pts.push([radius * Math.cos(angle), radius * Math.sin(angle)]);
  }
  return new CrossSection([pts]);
}

function makeEquilateralTriangle(api: ManifoldToplevel, size: number, pointUp: boolean): CrossSection {
  const { CrossSection } = api;
  const r = size / Math.sqrt(3);
  const baseAngle = pointUp ? 90 : 270;
  const pts: Vec2[] = [];
  for (let i = 0; i < 3; i++) {
    const angle = ((baseAngle + i * 120) * Math.PI) / 180;
    pts.push([r * Math.cos(angle), r * Math.sin(angle)]);
  }
  return new CrossSection([pts]);
}

function makeFivePointStar(api: ManifoldToplevel, outerDiameter: number): CrossSection {
  const { CrossSection } = api;
  const rOuter = outerDiameter / 2;
  const rInner = rOuter * 0.42;
  const pts: Vec2[] = [];
  for (let i = 0; i < 10; i++) {
    const angle = ((90 + i * 36) * Math.PI) / 180;
    const r = i % 2 === 0 ? rOuter : rInner;
    pts.push([r * Math.cos(angle), r * Math.sin(angle)]);
  }
  return new CrossSection([pts]);
}

function makeOctagon(api: ManifoldToplevel, flatWidth: number): CrossSection {
  const { CrossSection } = api;
  const r = flatWidth / (2 * Math.cos(Math.PI / 8));
  const pts: Vec2[] = [];
  for (let i = 0; i < 8; i++) {
    const angle = ((22.5 + i * 45) * Math.PI) / 180;
    pts.push([r * Math.cos(angle), r * Math.sin(angle)]);
  }
  return new CrossSection([pts]);
}

function makePlusSign(api: ManifoldToplevel, size: number): CrossSection {
  const { CrossSection } = api;
  const arm = Math.max(1.2, size * 0.36);
  const hBar = CrossSection.square([size, arm], true);
  const vBar = CrossSection.square([arm, size], true);
  const plus = hBar.add(vBar);
  hBar.delete();
  vBar.delete();
  return plus;
}

function makeChevron(api: ManifoldToplevel, size: number): CrossSection {
  const { CrossSection } = api;
  const hw = size / 2;
  const h = size * 0.36;
  const lift = hw * 0.65;
  const pts: Vec2[] = [
    [-hw, -lift / 2],
    [0, lift / 2],
    [hw, -lift / 2],
    [hw, -lift / 2 + h],
    [0, lift / 2 + h],
    [-hw, -lift / 2 + h],
  ];
  return new CrossSection([pts]);
}

function makeHeart(api: ManifoldToplevel, size: number): CrossSection {
  const { CrossSection } = api;
  const s = size / 34;
  const pts: Vec2[] = [];
  for (let i = 0; i < 28; i++) {
    const t = (i / 28) * Math.PI * 2;
    const x = 16 * Math.pow(Math.sin(t), 3) * s;
    const y =
      (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * s;
    pts.push([x, y]);
  }
  // Kolejność CCW wymagana przez Manifold/Clipper2
  pts.reverse();
  return new CrossSection([pts]);
}

function makeCapsuleSlot(api: ManifoldToplevel, width: number, height: number): CrossSection {
  const { CrossSection } = api;
  const r = width / 2;
  if (height <= width) {
    return CrossSection.circle(r, 20);
  }
  const rectH = height - width;
  const rect = CrossSection.square([width, rectH], true);
  const topCap = CrossSection.circle(r, 20).translate([0, rectH / 2]);
  const botCap = CrossSection.circle(r, 20).translate([0, -rectH / 2]);
  const slot = CrossSection.union([rect, topCap, botCap]);
  rect.delete();
  topCap.delete();
  botCap.delete();
  return slot;
}

/**
 * Tworzy 2D CrossSection oczek wzoru przycięty do `safeRegion` (współrzędne wycentrowane wokół 0,0).
 */
export function buildPattern2D(
  api: ManifoldToplevel,
  safeRegion: CrossSection,
  regionWidth: number,
  regionHeight: number,
  centerOffset: [number, number],
  params: BoxParams,
  forcedCellSize?: number
): CrossSection | null {
  const { CrossSection } = api;
  const {
    patternType,
    patternLayoutMode,
    patternCountX,
    patternCountY,
    patternOffsetX,
    patternOffsetY,
    patternCellSize,
    patternRibWidth,
    patternRotation,
  } = params;

  if (patternType === 'none' || regionWidth < 3 || regionHeight < 3) {
    return null;
  }

  const diag = Math.hypot(regionWidth, regionHeight) + patternCellSize * 2;
  const halfSpan = diag / 2;

  let effectiveCellSize = forcedCellSize ?? patternCellSize;
  if (forcedCellSize === undefined && patternLayoutMode === 'count') {
    const cx = Math.max(1, patternCountX);
    const cy = Math.max(1, patternCountY);
    const maxW = (regionWidth - (cx - 1) * patternRibWidth) / cx;
    const maxH = (regionHeight - (cy - 1) * patternRibWidth) / cy;
    effectiveCellSize = Math.max(1, Math.min(Math.max(patternCellSize, 18), maxW, maxH));
  }

  let baseShape: CrossSection;
  let altShape: CrossSection | null = null;
  let dx = effectiveCellSize + patternRibWidth;
  let dy = effectiveCellSize + patternRibWidth;
  let staggerX = false;
  let singleRow = false;
  let singleCol = false;

  if (patternType === 'honeycomb') {
    baseShape = makePointyHexagon(api, effectiveCellSize);
    dx = effectiveCellSize + patternRibWidth;
    dy = (effectiveCellSize + patternRibWidth) * (Math.sqrt(3) / 2);
    staggerX = true;
  } else if (patternType === 'squares') {
    baseShape = CrossSection.square([effectiveCellSize, effectiveCellSize], true);
  } else if (patternType === 'diamonds') {
    const side = effectiveCellSize / Math.SQRT2;
    const sq = CrossSection.square([side, side], true);
    baseShape = sq.rotate(45);
    sq.delete();
    const step = effectiveCellSize + patternRibWidth * Math.SQRT2;
    dx = step;
    dy = step / 2;
    staggerX = true;
  } else if (patternType === 'circles') {
    baseShape = CrossSection.circle(effectiveCellSize / 2, 24);
    dx = effectiveCellSize + patternRibWidth;
    dy = (effectiveCellSize + patternRibWidth) * (Math.sqrt(3) / 2);
    staggerX = true;
  } else if (patternType === 'dots') {
    baseShape = CrossSection.circle(effectiveCellSize / 2, 20);
  } else if (patternType === 'slots') {
    const slotH =
      patternLayoutMode === 'count' ? effectiveCellSize * 2.2 : Math.max(effectiveCellSize, regionHeight);
    baseShape = makeCapsuleSlot(api, effectiveCellSize, slotH);
    dx = effectiveCellSize + patternRibWidth;
    dy = patternLayoutMode === 'count' ? slotH + patternRibWidth : diag * 2;
    singleRow = patternLayoutMode !== 'count';
  } else if (patternType === 'stripes') {
    const stripeW = patternLayoutMode === 'count' ? regionWidth * 0.85 : diag;
    baseShape = CrossSection.square([stripeW, effectiveCellSize], true);
    dx = patternLayoutMode === 'count' ? stripeW + patternRibWidth : diag * 2;
    dy = effectiveCellSize + patternRibWidth;
    singleCol = patternLayoutMode !== 'count';
  } else if (patternType === 'triangles') {
    baseShape = makeEquilateralTriangle(api, effectiveCellSize, true);
    altShape = makeEquilateralTriangle(api, effectiveCellSize, false);
    dx = (effectiveCellSize + patternRibWidth) * 0.55;
    dy = (effectiveCellSize + patternRibWidth) * (Math.sqrt(3) / 2);
  } else if (patternType === 'stars') {
    baseShape = makeFivePointStar(api, effectiveCellSize);
    dx = effectiveCellSize + patternRibWidth;
    dy = (effectiveCellSize + patternRibWidth) * 0.92;
    staggerX = true;
  } else if (patternType === 'chevron') {
    baseShape = makeChevron(api, effectiveCellSize);
    dx = effectiveCellSize + patternRibWidth;
    dy = effectiveCellSize * 0.36 + patternRibWidth;
  } else if (patternType === 'plus') {
    baseShape = makePlusSign(api, effectiveCellSize);
    dx = effectiveCellSize + patternRibWidth;
    dy = effectiveCellSize + patternRibWidth;
    staggerX = true;
  } else if (patternType === 'octagons') {
    baseShape = makeOctagon(api, effectiveCellSize);
    dx = effectiveCellSize + patternRibWidth;
    dy = effectiveCellSize + patternRibWidth;
  } else if (patternType === 'knurl') {
    // Radełkowanie diamentowe (krzyżujące się paski ±45°)
    const barW = Math.max(0.8, effectiveCellSize * 0.35);
    const barL = effectiveCellSize * 1.4;
    const b1 = CrossSection.square([barL, barW], true).rotate(45);
    const b2 = CrossSection.square([barL, barW], true).rotate(-45);
    baseShape = b1.add(b2);
    b1.delete();
    b2.delete();
    dx = effectiveCellSize + patternRibWidth;
    dy = effectiveCellSize + patternRibWidth;
    staggerX = true;
  } else if (patternType === 'basket_mesh') {
    // Drobna plecionka koszykowa (naprzemienne pionowe kapsułki)
    const slotH = effectiveCellSize * 2.1;
    baseShape = makeCapsuleSlot(api, effectiveCellSize, slotH);
    dx = effectiveCellSize + patternRibWidth;
    dy = slotH + patternRibWidth;
    staggerX = true;
  } else {
    baseShape = makeHeart(api, effectiveCellSize);
    dx = effectiveCellSize + patternRibWidth;
    dy = effectiveCellSize + patternRibWidth;
    staggerX = patternLayoutMode === 'fill';
  }

  const cells: CrossSection[] = [];

  if (patternLayoutMode === 'count') {
    const cx = Math.max(1, Math.min(12, Math.round(patternCountX)));
    const cy = Math.max(1, Math.min(12, Math.round(patternCountY)));
    const totalW = (cx - 1) * dx;
    const totalH = (cy - 1) * dy;

    for (let r = 0; r < cy; r++) {
      const y = -totalH / 2 + r * dy;
      for (let c = 0; c < cx; c++) {
        const x = -totalW / 2 + c * dx;
        if (altShape) {
          const useAlt = (r + c) % 2 === 1;
          cells.push((useAlt ? altShape : baseShape).translate([x, y]));
        } else {
          cells.push(baseShape.translate([x, y]));
        }
      }
    }
  } else {
    const useFastBounds = Math.abs(patternRotation) < 0.01;
    const spanX = useFastBounds ? regionWidth / 2 + dx : halfSpan;
    const spanY = useFastBounds ? regionHeight / 2 + dy : halfSpan;
    const maxCols = singleCol ? 0 : Math.ceil(spanX / dx) + 1;
    const maxRows = singleRow ? 0 : Math.ceil(spanY / dy) + 1;

    const maxTotalCells = 2800;
    let count = 0;

    for (let row = -maxRows; row <= maxRows && count < maxTotalCells; row++) {
      const y = row * dy;
      const xShift = staggerX && Math.abs(row) % 2 === 1 ? dx / 2 : 0;
      for (let col = -maxCols; col <= maxCols && count < maxTotalCells; col++) {
        const x = col * dx + xShift;
        if (altShape) {
          const useAlt = Math.abs(row + col) % 2 === 1;
          cells.push((useAlt ? altShape : baseShape).translate([x, y]));
        } else {
          cells.push(baseShape.translate([x, y]));
        }
        count++;
      }
    }
  }

  baseShape.delete();
  altShape?.delete();

  if (cells.length === 0) {
    return null;
  }

  let unioned = CrossSection.union(cells);
  for (const c of cells) {
    c.delete();
  }

  if (Math.abs(patternRotation) > 0.01) {
    const rotated = unioned.rotate(patternRotation);
    unioned.delete();
    unioned = rotated;
  }

  const finalOffset: [number, number] =
    patternLayoutMode === 'count'
      ? [centerOffset[0] + patternOffsetX, centerOffset[1] + patternOffsetY]
      : centerOffset;

  const shifted = unioned.translate(finalOffset);
  unioned.delete();

  const clipped = shifted.intersect(safeRegion);
  shifted.delete();

  if (clipped.isEmpty()) {
    clipped.delete();
    return null;
  }

  return clipped;
}
