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
  let dx = patternCellSize + patternRibWidth;
  let dy = patternCellSize + patternRibWidth;
  let staggerX = false;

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
  } else {
    // 'slots': pionowe szczeliny
    const slotH = Math.max(patternCellSize, regionHeight);
    baseShape = makeCapsuleSlot(api, patternCellSize, slotH);
    dx = patternCellSize + patternRibWidth;
    dy = diag * 2; // tylko 1 rząd szczelin w pionie
  }

  const cells: CrossSection[] = [];
  const maxCols = Math.ceil(halfSpan / dx) + 1;
  const maxRows = patternType === 'slots' ? 0 : Math.ceil(halfSpan / dy) + 1;

  // Limit bezpieczeństwa chroniący przed zawieszeniem przy ekstremalnie małych oczkach
  const maxTotalCells = 900;
  let count = 0;

  for (let row = -maxRows; row <= maxRows && count < maxTotalCells; row++) {
    const y = row * dy;
    const xShift = staggerX && Math.abs(row) % 2 === 1 ? dx / 2 : 0;
    for (let col = -maxCols; col <= maxCols && count < maxTotalCells; col++) {
      const x = col * dx + xShift;
      cells.push(baseShape.translate([x, y]));
      count++;
    }
  }

  baseShape.delete();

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
