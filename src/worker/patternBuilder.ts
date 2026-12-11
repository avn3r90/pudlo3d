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
  params: BoxParams
): CrossSection | null {
  const { CrossSection } = api;
  const { patternType, patternCellSize, patternRibWidth, patternRotation } = params;

  if (patternType === 'none' || regionWidth < 3 || regionHeight < 3) {
    return null;
  }

  const diag = Math.hypot(regionWidth, regionHeight) + patternCellSize * 2;
  const halfSpan = diag / 2;

  let baseShape: CrossSection;
  let altShape: CrossSection | null = null;
  let dx = patternCellSize + patternRibWidth;
  let dy = patternCellSize + patternRibWidth;
  let staggerX = false;
  let singleRow = false;
  let singleCol = false;

  if (patternType === 'honeycomb') {
    baseShape = makePointyHexagon(api, patternCellSize);
    dx = patternCellSize + patternRibWidth;
    dy = (patternCellSize + patternRibWidth) * (Math.sqrt(3) / 2);
    staggerX = true;
  } else if (patternType === 'squares') {
    baseShape = CrossSection.square([patternCellSize, patternCellSize], true);
  } else if (patternType === 'diamonds') {
    const side = patternCellSize / Math.SQRT2;
    const sq = CrossSection.square([side, side], true);
    baseShape = sq.rotate(45);
    sq.delete();
    const step = patternCellSize + patternRibWidth * Math.SQRT2;
    dx = step;
    dy = step / 2;
    staggerX = true;
  } else if (patternType === 'circles') {
    baseShape = CrossSection.circle(patternCellSize / 2, 24);
    dx = patternCellSize + patternRibWidth;
    dy = (patternCellSize + patternRibWidth) * (Math.sqrt(3) / 2);
    staggerX = true;
  } else if (patternType === 'dots') {
    // Proste oczka w równej siatce prostokątnej
    baseShape = CrossSection.circle(patternCellSize / 2, 20);
  } else if (patternType === 'slots') {
    const slotH = Math.max(patternCellSize, regionHeight);
    baseShape = makeCapsuleSlot(api, patternCellSize, slotH);
    dx = patternCellSize + patternRibWidth;
    dy = diag * 2;
    singleRow = true;
  } else if (patternType === 'stripes') {
    // Paski na całą szerokość (można je obracać kątem obrotu np. 45°)
    baseShape = CrossSection.square([diag, patternCellSize], true);
    dx = diag * 2;
    dy = patternCellSize + patternRibWidth;
    singleCol = true;
  } else if (patternType === 'triangles') {
    baseShape = makeEquilateralTriangle(api, patternCellSize, true);
    altShape = makeEquilateralTriangle(api, patternCellSize, false);
    dx = (patternCellSize + patternRibWidth) * 0.55;
    dy = (patternCellSize + patternRibWidth) * (Math.sqrt(3) / 2);
  } else {
    // 'stars'
    baseShape = makeFivePointStar(api, patternCellSize);
    dx = patternCellSize + patternRibWidth;
    dy = (patternCellSize + patternRibWidth) * 0.92;
    staggerX = true;
  }

  const cells: CrossSection[] = [];
  const maxCols = singleCol ? 0 : Math.ceil(halfSpan / dx) + 1;
  const maxRows = singleRow ? 0 : Math.ceil(halfSpan / dy) + 1;

  const maxTotalCells = 900;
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

  const shifted = unioned.translate(centerOffset);
  unioned.delete();

  const clipped = shifted.intersect(safeRegion);
  shifted.delete();

  if (clipped.isEmpty()) {
    clipped.delete();
    return null;
  }

  return clipped;
}
