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

function makeWaveStrip(
  api: ManifoldToplevel,
  width: number,
  thickness: number,
  waveLen: number,
  amp: number
): CrossSection {
  const { CrossSection } = api;
  const steps = Math.max(16, Math.min(96, Math.round((width / Math.max(4, waveLen)) * 12)));
  const topPts: Vec2[] = [];
  const botPts: Vec2[] = [];
  for (let i = 0; i <= steps; i++) {
    const x = -width / 2 + (i / steps) * width;
    const yMid = Math.sin((x / Math.max(4, waveLen)) * Math.PI * 2) * amp;
    topPts.push([x, yMid + thickness / 2]);
    botPts.push([x, yMid - thickness / 2]);
  }
  const pts: Vec2[] = [...topPts, ...botPts.reverse()];
  return new CrossSection([pts]);
}

function pseudoRandom01(row: number, col: number): number {
  const s = Math.sin(row * 12.9898 + col * 78.233) * 43758.5453;
  return s - Math.floor(s);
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
    patternZone,
    patternInvert,
    patternSoften,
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
  } else if (patternType === 'braid') {
    // Warkocz / plecionka jodełkowa (±45° przeplatane pasma)
    const barW = Math.max(1.0, effectiveCellSize * 0.42);
    const barL = effectiveCellSize * 1.45;
    const cap = makeCapsuleSlot(api, barW, barL);
    baseShape = cap.rotate(45);
    altShape = cap.rotate(-45);
    cap.delete();
    dx = effectiveCellSize + patternRibWidth;
    dy = (effectiveCellSize + patternRibWidth) * 0.68;
  } else if (patternType === 'waves') {
    const waveW = patternLayoutMode === 'count' ? regionWidth * 0.85 : diag;
    const thick = Math.max(1.0, effectiveCellSize * 0.45);
    const amp = Math.max(1.2, effectiveCellSize * 0.35);
    baseShape = makeWaveStrip(api, waveW, thick, effectiveCellSize * 2.4, amp);
    dx = patternLayoutMode === 'count' ? waveW + patternRibWidth : diag * 2;
    dy = thick + amp * 1.1 + patternRibWidth;
    singleCol = patternLayoutMode !== 'count';
  } else if (patternType === 'louvers') {
    const slatW = Math.max(1.0, effectiveCellSize * 0.36);
    const slatH =
      patternLayoutMode === 'count' ? effectiveCellSize * 2.5 : Math.max(effectiveCellSize, regionHeight);
    baseShape = CrossSection.square([slatW, slatH], true);
    dx = slatW + Math.max(1.2, patternRibWidth * 0.85);
    dy = patternLayoutMode === 'count' ? slatH + patternRibWidth : diag * 2;
    singleRow = patternLayoutMode !== 'count';
  } else if (patternType === 'bricks') {
    const bw = effectiveCellSize * 1.6;
    const bh = effectiveCellSize * 0.82;
    baseShape = CrossSection.square([bw, bh], true);
    dx = bw + patternRibWidth;
    dy = bh + patternRibWidth;
    staggerX = true;
  } else if (patternType === 'gradient_dots' || patternType === 'bubbles') {
    baseShape = CrossSection.circle(effectiveCellSize / 2, 20);
    dx = effectiveCellSize + patternRibWidth;
    dy = (effectiveCellSize + patternRibWidth) * 0.9;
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
        if (patternType === 'gradient_dots') {
          const t = Math.max(0, Math.min(1, (y + regionHeight / 2) / Math.max(1, regionHeight)));
          const r = Math.max(0.6, (effectiveCellSize / 2) * (0.28 + 0.72 * (1 - t)));
          cells.push(CrossSection.circle(r, 18).translate([x, y]));
        } else if (patternType === 'bubbles') {
          const rndR = pseudoRandom01(row, col);
          const rndX = (pseudoRandom01(row + 17, col - 9) - 0.5) * dx * 0.34;
          const rndY = (pseudoRandom01(row - 5, col + 31) - 0.5) * dy * 0.34;
          const r = Math.max(0.7, (effectiveCellSize / 2) * (0.42 + 0.62 * rndR));
          cells.push(CrossSection.circle(r, 18).translate([x + rndX, y + rndY]));
        } else if (altShape) {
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

  let zoneSafeRegion = safeRegion;
  let ownsZoneRegion = false;
  if (patternZone === 'top' || patternZone === 'bottom') {
    const zoneH = regionHeight * 0.55;
    const zoneShiftY =
      patternZone === 'top'
        ? centerOffset[1] + regionHeight / 2 - zoneH / 2
        : centerOffset[1] - regionHeight / 2 + zoneH / 2;
    const zoneBox = CrossSection.square([regionWidth + 2, zoneH], true).translate([
      centerOffset[0],
      zoneShiftY,
    ]);
    zoneSafeRegion = safeRegion.intersect(zoneBox);
    zoneBox.delete();
    ownsZoneRegion = true;
  }

  let clipped = shifted.intersect(zoneSafeRegion);
  shifted.delete();

  if (patternSoften && !clipped.isEmpty()) {
    const sr = Math.min(0.85, Math.max(0.25, effectiveCellSize * 0.14));
    const roundedOut = clipped.offset(sr, 'Round', 2, 8);
    const roundedIn = roundedOut.offset(-sr, 'Round', 2, 8).simplify(1e-4);
    clipped.delete();
    roundedOut.delete();
    clipped = roundedIn;
  }

  if (patternInvert) {
    const inverted = zoneSafeRegion.subtract(clipped);
    clipped.delete();
    clipped = inverted;
  }

  if (ownsZoneRegion) {
    zoneSafeRegion.delete();
  }

  if (clipped.isEmpty()) {
    clipped.delete();
    return null;
  }

  return clipped;
}
